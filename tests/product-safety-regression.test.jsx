import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROUTE_PATTERNS, routeOf } from '../src/utils/diagnostics.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';
import { PERMISSIONS } from '../src/services/accessControl.js';
import { DICTIONARIES } from '../src/utils/translationCoverage.js';
import { MOCK_SERVICES } from '../src/data/services.js';
import Navbar from '../src/components/Navbar.jsx';
import { LanguageProvider } from '../src/context/LanguageContext.jsx';
import { ThemeProvider } from '../src/context/ThemeContext.jsx';
import { NetworkProvider } from '../src/context/NetworkContext.jsx';
import { ToastProvider } from '../src/context/ToastContext.jsx';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: null, logout: vi.fn() }),
  AuthProvider: ({ children }) => children,
}));

describe('Civic Help Setu routes, navigation & service record regression (#4902)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
      clear: () => {},
    });
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))
    );
  });

  it('registers product safety routes alongside existing core routes', () => {
    for (const expected of [
      '/',
      '/services',
      '/eligibility',
      '/track',
      '/cooperative-housing',
      '/product-safety-workspace',
      '/product-safety-routing',
      '/consumer-product-incident-prep',
    ]) {
      expect(ROUTE_PATTERNS).toContain(expected);
      expect(routeOf(expected)).toBe(expected);
    }

    expect(resolveRouteMetadata('/product-safety-workspace').title).toContain('Product Safety');
  });

  it('includes product safety workspace link in Navbar drawer while preserving existing links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/product-safety-workspace']}>
        <ToastProvider>
          <ThemeProvider>
            <NetworkProvider>
              <LanguageProvider>
                <Navbar initialOpen />
              </LanguageProvider>
            </NetworkProvider>
          </ThemeProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    expect(html).toContain('href="/product-safety-workspace"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/services"');
    expect(html).toContain('href="/cooperative-housing"');
  });

  it('wires App.jsx, Services.jsx, and API dispatcher routes without disturbing existing routes', () => {
    const appSource = readFileSync(path.resolve('src/App.jsx'), 'utf8');
    expect(appSource).toContain('ProductSafetyWorkspace');
    expect(appSource).toContain('path="/product-safety-workspace"');
    expect(appSource).toContain('path="/cooperative-housing"');

    const servicesSource = readFileSync(path.resolve('src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain('to="/product-safety-workspace"');

    const apiSource = readFileSync(path.resolve('api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"product-safety"');
    expect(apiSource).toContain('"cooperative-housing"');
  });

  it('registers storage allowlist, RBAC permissions, multilingual dictionaries, and preserves MOCK_SERVICES', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_product_safety_v1']).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_product_safety_v1'].consentRequired).toBe(true);

    expect(PERMISSIONS['productSafety.review'].roles).toEqual(['admin']);
    expect(PERMISSIONS['productSafety.audit'].roles).toEqual(['admin']);

    for (const lang of ['en', 'hi', 'bn', 'ta']) {
      expect(DICTIONARIES[lang].nav.productSafety).toBeTruthy();
      expect(DICTIONARIES[lang].productSafety.title).toBeTruthy();
    }

    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(20);
  });
});
