import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/rera-quarterly-disclosure-workbench.js';
import ReraQuarterlyDisclosureWorkbench from './ReraQuarterlyDisclosureWorkbench.jsx';

describe('ReraQuarterlyDisclosureWorkbench SSR & route discovery (#6129)', () => {
  it('auto-registers a valid LearnRoutes entry without leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('rera-quarterly-disclosure-workbench');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toContain('RERA');
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with independence notice, jurisdiction layers, and privacy reminder', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ReraQuarterlyDisclosureWorkbench asOfDate="2026-10-20" />
      </MemoryRouter>,
    );

    expect(html).toContain('RERA Project Quarterly Disclosure Completeness');
    expect(html).toContain('Not a Government Authority or Official Case Status');
    expect(html).toContain('National Framework');
    expect(html).toContain('State / UT Authority');
    expect(html).toContain('District Level');
    expect(html).toContain('Municipal / Local Body');
    expect(html).toContain('Sector / Utility Agency');
    expect(html).toContain('https://maharera.mahaonline.gov.in/');
    expect(html).toContain('Minimal Personal Data');
    expect(html).toContain('P518****901');
  });

  it('renders accessible loading, error, and offline states on demand', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ReraQuarterlyDisclosureWorkbench initialStatus="loading" />
      </MemoryRouter>,
    );
    expect(loadingHtml).toContain('aria-busy="true"');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ReraQuarterlyDisclosureWorkbench initialStatus="error" />
      </MemoryRouter>,
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('Retry');

    const offlineHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ReraQuarterlyDisclosureWorkbench initialOffline />
      </MemoryRouter>,
    );
    expect(offlineHtml).toContain('Offline mode active');
  });
});
