import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LearnIndex } from '../../learn/LearnRoutes.jsx';
import routeDefs from '../../learn/routes/grievance-transfer-continuity-graph.js';
import GrievanceTransferContinuityGraph from './GrievanceTransferContinuityGraph.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('GrievanceTransferContinuityGraph SSR & route safety (#5598)', () => {
  it('renders static markup without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GrievanceTransferContinuityGraph />
      </MemoryRouter>
    );
    expect(html).toContain('Inter-Department Public Grievance Transfer');
    expect(html).toContain('No Government Case System Access');
    expect(html).toContain('GRV-REF-MH-PUNE-104');
  });

  it('registers a unique auto-discovered learn route and appears on LearnIndex', () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    expect(allPaths.filter((p) => p === 'grievance-transfer-continuity-graph')).toHaveLength(1);
    const indexHtml = renderToStaticMarkup(
      <MemoryRouter>
        <LearnIndex items={routeDefs} />
      </MemoryRouter>
    );
    expect(indexHtml).toContain('href="/learn/grievance-transfer-continuity-graph"');
  });
});
