import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/public-school-repair-traceability-portal.js';
import PublicSchoolRepairTraceabilityPortal from './PublicSchoolRepairTraceabilityPortal.jsx';
import { createInitialTraceabilityDataset } from './dataset.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PublicSchoolRepairTraceabilityPortal SSR & route registry (#5601)', () => {
  it('registers a valid, collision-free auto-discovered Learn route', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('public-school-repair-traceability-portal');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path),
    );
    expect(allPaths.filter((p) => p === routes[0].path)).toHaveLength(1);
  });

  it('renders cleanly on the server with out-of-scope notice, provenance links, and conflict/stale/unavailable states', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicSchoolRepairTraceabilityPortal
          initialDataset={createInitialTraceabilityDataset()}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('Public School Infrastructure Repair Budget');
    expect(html).toContain('NO automatic government submissions');
    expect(html).toContain('Data Conflict Detected');
    expect(html).toContain('Source Unavailable');
    expect(html).toContain('Stale Data');
    expect(html).toContain('27250401911');
  });
});
