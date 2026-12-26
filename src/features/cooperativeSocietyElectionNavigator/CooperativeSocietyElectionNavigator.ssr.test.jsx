import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/cooperative-society-election-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('CooperativeSocietyElectionNavigator route registry & SSR render (#6220)', () => {
  it('registers a unique learn route and renders required disclosures safely', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path),
    );
    expect(allPaths.filter((p) => p === 'cooperative-society-election-navigator')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('cooperative-society-election-navigator');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: CooperativeSocietyElectionNavigator } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CooperativeSocietyElectionNavigator />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Illustrative demo record');
    expect(html).toContain('Not legal advice or an official filing');
    expect(html).toContain('Local-only privacy guarantee');
    expect(html).toContain('https://scea.maharashtra.gov.in/');
    expect(html).toContain('https://crcs.gov.in');
    expect(html).toContain('https://rcs.delhi.gov.in');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="ftp:');
    expect(html).not.toContain('href="data:');

    // Verify overlapping name alert, separate draft/final roll dates, officer change,
    // unreadable/missing attachments, stale data, and unavailable source render in SSR.
    expect(html).toContain('Overlapping society name alert');
    expect(html).toContain('Draft (Provisional) Voter List Date');
    expect(html).toContain('Final Voter List Date');
    expect(html).toContain('Officer change detected');
    expect(html).toContain('Unreadable / low-resolution scan');
    expect(html).toContain('Missing voter list attachment');
    expect(html).toContain('Stale data warning');
    expect(html).toContain('Upstream source unavailable');
  });

  it('renders loading, error, and empty recovery states safely during SSR', async () => {
    const { default: CooperativeSocietyElectionNavigator } = await route[0].load();

    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CooperativeSocietyElectionNavigator initialSourceState="loading" />
      </MemoryRouter>,
    );
    expect(loadingHtml).toContain('role="status"');
    expect(loadingHtml).toContain('Loading election notices');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CooperativeSocietyElectionNavigator initialSourceState="error" />
      </MemoryRouter>,
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('Unable to retrieve election notice feed');
    expect(errorHtml).toContain('Retry loading notices');

    const emptyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CooperativeSocietyElectionNavigator notices={[]} />
      </MemoryRouter>,
    );
    expect(emptyHtml).toContain('No election notices match your current filters');
    expect(emptyHtml).toContain('Reset all filters');
  });
});
