import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/government-school-transfer-interstate-continuity.js';
import GovtSchoolTransferContinuity from './GovtSchoolTransferContinuity.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('GovtSchoolTransferContinuity SSR & LearnRoutes registration (#6898)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter(
      (p) => p === 'government-school-transfer-interstate-continuity',
    );
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly on the server with single H1, disclaimer, and freshness summary', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GovtSchoolTransferContinuity />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Government School Transfer &amp; Inter-State Student Record Continuity');
    expect(html).toContain('NOT a government authority');
    expect(html).toContain('Outdated / Stale');
    expect(html).toContain('Conflicting Notices');
    expect(html).toContain('Source Unavailable');
  });
});
