import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/state-scholarship-renewal-attendance-workbench.js';
import StateScholarshipRenewalWorkbench from './StateScholarshipRenewalWorkbench.jsx';

describe('StateScholarshipRenewalWorkbench SSR & route registry (#6440)', () => {
  it('registers a valid conflict-free learn route entry', () => {
    expect(Array.isArray(routes)).toBe(true);
    expect(routes[0].path).toBe('state-scholarship-renewal-attendance-workbench');
    expect(routes[0].title).toContain('Scholarship');
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders safely to static markup without window/localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StateScholarshipRenewalWorkbench workspaceKey="ssr-test" />
      </MemoryRouter>
    );
    expect(html).toContain('State Scholarship Renewal, Attendance Exception');
    expect(html).toContain('does not submit scholarship applications');
    expect(html).toContain('role="tablist"');
  });

  it('renders loading, error, offline, and all six tabs safely in SSR', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <StateScholarshipRenewalWorkbench workspaceKey="ssr-loading" initialLoading />
      </MemoryRouter>
    );
    expect(loadingHtml).toContain('Loading scholarship workflow records');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <StateScholarshipRenewalWorkbench
          workspaceKey="ssr-error"
          initialError="Unable to load scholarship catalog"
        />
      </MemoryRouter>
    );
    expect(errorHtml).toContain('Unable to load scholarship catalog');
    expect(errorHtml).toContain('Retry loading');

    const offlineHtml = renderToStaticMarkup(
      <MemoryRouter>
        <StateScholarshipRenewalWorkbench workspaceKey="ssr-offline" initialOffline />
      </MemoryRouter>
    );
    expect(offlineHtml).toContain('Offline mode');

    for (const tab of ['overview', 'deadlines', 'attendance', 'institution', 'correction', 'sources']) {
      const tabHtml = renderToStaticMarkup(
        <MemoryRouter>
          <StateScholarshipRenewalWorkbench workspaceKey={`ssr-${tab}`} initialTab={tab} />
        </MemoryRouter>
      );
      expect(tabHtml).toContain(`id="ssrw-panel-${tab}"`);
    }
  });
});
