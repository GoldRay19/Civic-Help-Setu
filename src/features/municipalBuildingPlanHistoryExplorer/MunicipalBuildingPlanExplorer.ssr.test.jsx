import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MunicipalBuildingPlanExplorer from './MunicipalBuildingPlanExplorer.jsx';
import { createInitialBuildingPlanDataset } from './dataset.js';
import routeEntries from '../../learn/routes/municipal-building-plan-approval-notice-explorer.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('MunicipalBuildingPlanExplorer SSR & LearnRoutes auto-discovery (#5611)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter(
      (p) => p === 'municipal-building-plan-approval-notice-explorer',
    );
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with single H1, superseded notices, stale/missing/conflict alerts, and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalBuildingPlanExplorer initialDataset={createInitialBuildingPlanDataset()} />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Superseded by PMC/BP/2025/R1-0184');
    expect(html).toContain('Conflicting Official Disclosures');
    expect(html).toContain('Source Unavailable / Missing Notice');
    expect(html).toContain('Stale Data / Expired Effective Period');
    expect(html).toContain('Publication Restricted (Summary Metadata Only)');
    expect(html).toContain('NO automatic approval');
  });
});
