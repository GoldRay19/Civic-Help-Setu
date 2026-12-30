import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HostelMaintenanceDisclosureDashboard from './HostelMaintenanceDisclosureDashboard.jsx';
import { createInitialHostelDataset } from './dataset.js';
import routeEntries from '../../learn/routes/government-hostel-maintenance-occupancy-disclosure.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('HostelMaintenanceDisclosureDashboard SSR & LearnRoutes auto-discovery (#5618)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter(
      (p) => p === 'government-hostel-maintenance-occupancy-disclosure',
    );
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with explicit non-live, conflict, stale, unavailable, and disclaimer states', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HostelMaintenanceDisclosureDashboard initialDataset={createInitialHostelDataset()} />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Not Live');
    expect(html).toContain('Conflicting Official Disclosures Detected');
    expect(html).toContain('Stale');
    expect(html).toContain('Unavailable');
    expect(html).toContain('NOT decide legal rights');
    expect(html).toContain('certify compliance');
  });
});
