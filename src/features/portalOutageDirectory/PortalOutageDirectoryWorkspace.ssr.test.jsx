import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../context/LanguageContext';
import { NetworkProvider } from '../../context/NetworkContext';
import PortalOutageDirectoryWorkspace from './PortalOutageDirectoryWorkspace';
import { SEED_OUTAGE_RECORDS } from './catalog';

const mockAuthState = {
  user: null,
  logout: vi.fn(),
};

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
  AuthProvider: ({ children }) => children,
}));

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

const EVAL_NOW = '2026-12-26T06:00:00.000Z';

function renderSsr(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <NetworkProvider>
        <LanguageProvider>
          <PortalOutageDirectoryWorkspace
            evaluationNow={EVAL_NOW}
            customStorage={makeMemoryStorage()}
            {...props}
          />
        </LanguageProvider>
      </NetworkProvider>
    </MemoryRouter>
  );
}

describe('PortalOutageDirectoryWorkspace SSR & accessibility baseline', () => {
  beforeEach(() => {
    mockAuthState.user = null;
    vi.stubGlobal('localStorage', makeMemoryStorage());
  });

  it('renders accessible landmarks, disclaimers, glossary, and tablist', () => {
    const html = renderSsr({ initialRecords: SEED_OUTAGE_RECORDS });
    expect(html).toContain('Official Portal Outage Notice &amp; Alternate Service Channel Directory');
    expect(html).toContain('Reference Directory — Not Live Monitoring');
    expect(html).toContain('Guidance, not an official decision.');
    expect(html).toContain('Official terminology explained in plain language');
    expect(html).toContain('Skip to directory content');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('role="search"');
  });

  it('renders separated jurisdiction labels, status badges, and review flags', () => {
    const html = renderSsr({ initialRecords: SEED_OUTAGE_RECORDS });
    expect(html).toContain('National: All India (Central Framework)');
    expect(html).toContain('Agency: UIDAI (Statutory Agency)');
    expect(html).toContain('State / UT: Maharashtra');
    expect(html).toContain('District: Uttar Pradesh (District e-District Centres)');
    expect(html).toContain('Municipal: Delhi Municipal Area (MCD)');
    expect(html).toContain('Municipal: Pune City (Municipal)');
    expect(html).toContain('Illustrative Reference Sample');
    expect(html).toContain('Stale');
    expect(html).toContain('Conflicting');
    expect(html).toContain('Unavailable');
    expect(html).toContain('Incomplete');
  });

  it('renders empty, loading, and error states with proper ARIA roles', () => {
    const emptyHtml = renderSsr({ initialRecords: [] });
    expect(emptyHtml).toContain('No matching notices found');
    expect(emptyHtml).toContain('Reset filters');

    const loadingHtml = renderSsr({ initialLoading: true });
    expect(loadingHtml).toContain('Loading portal outage notices and alternate service channels');

    const errorHtml = renderSsr({ initialError: 'Archive unavailable' });
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('Archive unavailable');
    expect(errorHtml).toContain('Retry');
  });
});
