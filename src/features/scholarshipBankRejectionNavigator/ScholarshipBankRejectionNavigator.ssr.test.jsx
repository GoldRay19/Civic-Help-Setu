import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/scholarship-bank-rejection-correction-navigator.js';
import ScholarshipBankRejectionNavigator from './ScholarshipBankRejectionNavigator.jsx';

describe('ScholarshipBankRejectionNavigator SSR & route registry (#6098)', () => {
  it('registers a valid conflict-free learn route entry', () => {
    expect(Array.isArray(routes)).toBe(true);
    expect(routes[0].path).toBe('scholarship-bank-rejection-correction-navigator');
    expect(routes[0].title).toContain('Scholarship');
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders safely to static markup without window/localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ScholarshipBankRejectionNavigator workspaceKey="ssr-test" />
      </MemoryRouter>
    );
    expect(html).toContain('Government Scholarship Bank Rejection');
    expect(html).toContain('independent civic-information platform');
    expect(html).toContain('role="tablist"');
  });

  it('renders loading, error, offline, and all feature tabs safely in SSR', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ScholarshipBankRejectionNavigator workspaceKey="ssr-loading" initialLoading />
      </MemoryRouter>
    );
    expect(loadingHtml).toContain('Loading scholarship guidance records');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ScholarshipBankRejectionNavigator workspaceKey="ssr-error" initialError="Catalog load failed" />
      </MemoryRouter>
    );
    expect(errorHtml).toContain('Catalog load failed');
    expect(errorHtml).toContain('Retry loading');

    const offlineHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ScholarshipBankRejectionNavigator workspaceKey="ssr-offline" initialOffline />
      </MemoryRouter>
    );
    expect(offlineHtml).toContain('Offline mode');

    for (const tab of ['triage', 'rules', 'evidence', 'glossary', 'governance', 'summary']) {
      const tabHtml = renderToStaticMarkup(
        <MemoryRouter>
          <ScholarshipBankRejectionNavigator workspaceKey={`ssr-${tab}`} initialTab={tab} />
        </MemoryRouter>
      );
      expect(tabHtml).toContain(`id="sbrn-panel-${tab}"`);
    }
  });
});
