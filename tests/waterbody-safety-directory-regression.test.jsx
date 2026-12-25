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
  useOptionalAuth: () => ({ user: null, logout: vi.fn() }),
  AuthProvider: ({ children }) => children,
}));

describe('Civic Help Setu routes, navigation & service record regression (#4903)', () => {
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

  it('registers waterbody safety directory routes alongside existing routes', () => {
    for (const expected of [
      '/',
      '/services',
      '/eligibility',
      '/track',
      '/waterbody-safety-directory',
      '/waterbody-recreation-notices',
      '/waterbody-access-restrictions',
    ]) {
      expect(ROUTE_PATTERNS).toContain(expected);
      expect(routeOf(expected)).toBe(expected);
    }

    expect(resolveRouteMetadata('/waterbody-safety-directory').title).toContain('Waterbody Recreation Safety');
    expect(resolveRouteMetadata('/services').title).toBe('Service Directory | Civic Help Setu');
  });

  it('includes waterbody safety directory link in Navbar drawer while preserving existing links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/waterbody-safety-directory']}>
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

    expect(html).toContain('href="/waterbody-safety-directory"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/water-quality"');
    expect(html).toContain('href="/services"');
  });

  it('wires App.jsx, Services.jsx, and API dispatcher routes without disturbing existing routes', () => {
    const appSource = readFileSync(path.resolve('src/App.jsx'), 'utf8');
    expect(appSource).toContain('WaterbodySafetyDirectoryWorkspace');
    expect(appSource).toContain('path="/waterbody-safety-directory"');
    expect(appSource).toContain('path="/waterbody-restoration"');

    const servicesSource = readFileSync(path.resolve('src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain('to="/waterbody-safety-directory"');

    const apiSource = readFileSync(path.resolve('api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"waterbody-safety-directory"');
    expect(apiSource).toContain('"waterbody-restoration"');
  });

  it('registers storage allowlist, RBAC permissions, multilingual dictionaries, and preserves MOCK_SERVICES', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_waterbody_safety_directory_v1']).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_waterbody_safety_directory_v1'].consentRequired).toBe(true);

    expect(PERMISSIONS['waterbodySafetyDirectory.review'].roles).toEqual(['admin']);
    expect(PERMISSIONS['waterbodySafetyDirectory.audit'].roles).toEqual(['admin']);

    for (const lang of ['en', 'hi', 'bn', 'ta']) {
      expect(DICTIONARIES[lang].nav.waterbodySafetyDirectory).toBeTruthy();
      expect(DICTIONARIES[lang].waterbodySafetyDirectory.title).toBeTruthy();
    }

    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(20);
  });
});
