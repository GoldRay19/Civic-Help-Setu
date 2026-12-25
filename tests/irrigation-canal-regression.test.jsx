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

describe('Civic Help Setu routes, navigation & service record regression (#4343)', () => {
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

  it('registers irrigation canal routes alongside existing core routes', () => {
    for (const expected of [
      '/',
      '/services',
      '/eligibility',
      '/track',
      '/rera-dispute-workspace',
      '/irrigation-canal',
      '/canal-rotation-schedule',
      '/tail-end-water-grievance',
    ]) {
      expect(ROUTE_PATTERNS).toContain(expected);
      expect(routeOf(expected)).toBe(expected);
    }

    expect(resolveRouteMetadata('/irrigation-canal').title).toContain('Irrigation Canal');
    expect(resolveRouteMetadata('/services').title).toBe('Service Directory | Civic Help Setu');
  });

  it('includes irrigation canal link in Navbar drawer while preserving existing links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/irrigation-canal']}>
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

    expect(html).toContain('href="/irrigation-canal"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/services"');
    expect(html).toContain('href="/eligibility"');
  });

  it('wires App.jsx, Services.jsx, and API dispatcher routes without disturbing existing routes', () => {
    const appSource = readFileSync(path.resolve('src/App.jsx'), 'utf8');
    expect(appSource).toContain('IrrigationCanalWorkspace');
    expect(appSource).toContain('path="/irrigation-canal"');
    expect(appSource).toContain('path="/rera-dispute-workspace"');

    const servicesSource = readFileSync(path.resolve('src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain('to="/irrigation-canal"');

    const apiSource = readFileSync(path.resolve('api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"irrigation-canal"');
    expect(apiSource).toContain('"water-meter-dispute"');
  });

  it('registers storage allowlist, RBAC permissions, multilingual dictionaries, and preserves MOCK_SERVICES', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_irrigation_canal_v1']).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_irrigation_canal_v1'].consentRequired).toBe(true);

    expect(PERMISSIONS['irrigationCanal.review'].roles).toEqual(['admin']);
    expect(PERMISSIONS['irrigationCanal.audit'].roles).toEqual(['admin']);

    for (const lang of ['en', 'hi', 'bn', 'ta']) {
      expect(DICTIONARIES[lang].nav.irrigationCanal).toBeTruthy();
      expect(DICTIONARIES[lang].irrigationCanal.title).toBeTruthy();
    }

    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(20);
    expect(MOCK_SERVICES.some((s) => s.id === 'birth-certificate')).toBe(true);
  });
});
