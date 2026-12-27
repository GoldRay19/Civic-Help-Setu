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
import { OFFICIAL_SOURCE_RECORDS } from '../src/data/pdsWeighingScaleData.js';
import Navbar from '../src/components/Navbar.jsx';
import PdsWeighingScaleTrackerPage from '../src/pages/PdsWeighingScaleTrackerPage.jsx';
import { LanguageProvider } from '../src/context/LanguageContext.jsx';
import { ThemeProvider } from '../src/context/ThemeContext.jsx';
import { NetworkProvider } from '../src/context/NetworkContext.jsx';
import { ToastProvider } from '../src/context/ToastContext.jsx';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: null, logout: vi.fn() }),
  useOptionalAuth: () => ({ user: null, logout: vi.fn() }),
  AuthProvider: ({ children }) => children,
}));

describe('PDS Weighing Scale Verification Tracker regression & discovery (#6122)', () => {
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

  it('registers routes and metadata while preserving existing PDS and weighbridge routes', () => {
    for (const expected of [
      '/pds-shops',
      '/weighbridge-calibration-guide',
      '/pds-weighing-scale-tracker',
      '/ration-scale-verification',
      '/fps-scale-complaint-tracker',
    ]) {
      expect(ROUTE_PATTERNS).toContain(expected);
      expect(routeOf(expected)).toBe(expected);
    }
    expect(resolveRouteMetadata('/pds-weighing-scale-tracker').title).toContain('PDS Weighing Scale Verification');
  });

  it('renders discoverable Navbar link alongside existing PDS and weighbridge links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/pds-weighing-scale-tracker']}>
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

    expect(html).toContain('href="/pds-weighing-scale-tracker"');
    expect(html).toContain('href="/pds-shops"');
    expect(html).toContain('aria-current="page"');
  });

  it('wires App.jsx and Services.jsx cleanly, allowlists storage, sets RBAC, and keeps HTTPS URLs', () => {
    const appSource = readFileSync(path.resolve('src/App.jsx'), 'utf8');
    expect(appSource).toContain('PdsWeighingScaleTrackerPage');
    expect(appSource).toContain('path="/pds-weighing-scale-tracker"');
    expect(appSource).toContain('path="/pds-shops"');
    expect(appSource).toContain('path="/pds-epos-case-builder"');
    expect(appSource).toContain('path="/pds-inspection-disclosure"');
    expect(appSource).toContain('path="/weighbridge-calibration-guide"');

    const servicesSource = readFileSync(path.resolve('src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain('to="/pds-weighing-scale-tracker"');

    expect(STORAGE_INVENTORY_ALLOWLIST['chs_pds_weighing_scale_v1'].consentRequired).toBe(true);
    expect(PERMISSIONS['pdsWeighingScale.review'].roles).toEqual(['admin']);
    expect(PERMISSIONS['pdsWeighingScale.audit'].roles).toEqual(['admin']);

    for (const lang of ['en', 'hi', 'bn', 'ta']) {
      expect(DICTIONARIES[lang].nav.pdsWeighingScaleTracker).toBeTruthy();
      expect(DICTIONARIES[lang].pdsWeighingScale.title).toBeTruthy();
    }

    for (const rec of OFFICIAL_SOURCE_RECORDS) {
      if (rec.url) {
        expect(rec.url.startsWith('https://'), rec.id).toBe(true);
      }
    }
  });

  it('renders all 5 tracker tabs plus loading and error states cleanly via SSR', () => {
    for (const tab of ['guided', 'authorities', 'chronology', 'summary', 'review']) {
      const html = renderToStaticMarkup(
        <LanguageProvider>
          <PdsWeighingScaleTrackerPage initialTab={tab} />
        </LanguageProvider>
      );
      expect(html).toContain('Not a Government Authority');
      expect(html).toContain(`id="pds-ws-panel-${tab}"`);
      if (tab === 'authorities') {
        expect(html).toContain('National / Central');
        expect(html).toContain('Stale — review due');
        expect(html).toContain('Conflicting guidance');
        expect(html).toContain('Source unavailable');
        expect(html).toContain('Incomplete metadata');
      }
      if (tab === 'chronology') {
        expect(html).toContain('NOT official case status');
      }
      if (tab === 'summary') {
        expect(html).toContain('Plain-language glossary');
      }
      if (tab === 'review') {
        expect(html).toContain('pdsWeighingScale.review');
      }
    }

    expect(
      renderToStaticMarkup(
        <LanguageProvider>
          <PdsWeighingScaleTrackerPage initialLoading />
        </LanguageProvider>
      )
    ).toContain('Loading published weighing-scale rules');
    expect(
      renderToStaticMarkup(
        <LanguageProvider>
          <PdsWeighingScaleTrackerPage initialError="Simulated offline error" />
        </LanguageProvider>
      )
    ).toContain('Simulated offline error');
  });
});
