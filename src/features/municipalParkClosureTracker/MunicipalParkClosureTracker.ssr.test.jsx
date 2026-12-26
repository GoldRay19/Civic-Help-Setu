import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/municipal-park-closure-tracker.js';
import MunicipalParkClosureTracker from './MunicipalParkClosureTracker.jsx';
import ReportOutdatedRoute from './ReportOutdatedRoute.jsx';

describe('MunicipalParkClosureTracker SSR & route registry (#5511)', () => {
  it('registers both the main tracker route and dedicated outdated-record reporting route', () => {
    expect(routes).toHaveLength(2);
    expect(routes[0].path).toBe('municipal-park-closure-tracker');
    expect(routes[1].path).toBe('municipal-park-closure-tracker/report-outdated');
    for (const def of routes) {
      expect(def.path.startsWith('/')).toBe(false);
      expect(typeof def.load).toBe('function');
    }
  });

  it('renders cleanly on SSR with policy guards, official links, unpublished reopening state, and layer separation', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalParkClosureTracker />
      </MemoryRouter>,
    );

    expect(html).toContain('Public Municipal Park Facility Closure, Maintenance Contract');
    expect(html).toContain('No Contractor Breach or Misappropriation Inference');
    expect(html).toContain('Official Records Separated from Citizen Observations');
    expect(html).toContain('Child Safety, Identity &amp; Security Minimization');
    expect(html).toContain('Not officially published');
    expect(html).toContain('https://bbmp.gov.in/horticulture/notices/2026-118');
    expect(html).toContain('/learn/municipal-park-closure-tracker/report-outdated');
  });

  it('renders the dedicated outdated-record reporting route cleanly on SSR', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/municipal-park-closure-tracker/report-outdated?park=park-cubbon-west']}>
        <ReportOutdatedRoute />
      </MemoryRouter>,
    );

    expect(html).toContain('Report an Outdated Park Closure, Contract or Reopening Record');
    expect(html).toContain('Back to Municipal Park Closure');
  });
});
