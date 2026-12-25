import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROUTE_PATTERNS, routeOf } from '../src/utils/diagnostics.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';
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

describe('Apprenticeship Compliance Explorer routes, nav, storage & API integration (#4904)', () => {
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

  it('registers routes in ROUTE_PATTERNS and RouteMetadata', () => {
    for (const expected of [
      '/apprenticeship-compliance-explorer',
      '/apprenticeship-evidence-explorer',
      '/services/apprenticeship-compliance-explorer',
    ]) {
      expect(ROUTE_PATTERNS).toContain(expected);
    }
    expect(routeOf('/apprenticeship-compliance-explorer')).toBe('/apprenticeship-compliance-explorer');
    expect(routeOf('/apprenticeship-evidence-explorer')).toBe('/apprenticeship-evidence-explorer');
    expect(['/services/apprenticeship-compliance-explorer', '/services/:id']).toContain(
      routeOf('/services/apprenticeship-compliance-explorer')
    );

    expect(resolveRouteMetadata('/apprenticeship-compliance-explorer').title).toContain(
      'Public Apprenticeship Employer Compliance'
    );
  });

  it('renders active Navbar link for apprenticeship explorer while keeping existing links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/apprenticeship-compliance-explorer']}>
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

    expect(html).toContain('href="/apprenticeship-compliance-explorer"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/services"');
  });

  it('wires App.jsx, Services.jsx, Admin.jsx, api/[...path].js, and storage allowlist without disturbing MOCK_SERVICES', () => {
    const appSource = readFileSync(path.resolve('src/App.jsx'), 'utf8');
    expect(appSource).toContain('ApprenticeshipComplianceExplorerPage');
    expect(appSource).toContain('path="/apprenticeship-compliance-explorer"');

    const servicesSource = readFileSync(path.resolve('src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain('to="/apprenticeship-compliance-explorer"');

    const adminSource = readFileSync(path.resolve('src/pages/Admin.jsx'), 'utf8');
    expect(adminSource).toContain('ApprenticeshipComplianceReviewQueue');

    const apiSource = readFileSync(path.resolve('api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"apprenticeship-compliance-reports"');

    expect(STORAGE_INVENTORY_ALLOWLIST['chs_apprenticeship_compliance_explorer_v1']).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_apprenticeship_compliance_explorer_v1'].consentRequired).toBe(true);

    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(20);
  });
});
