import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictHealthEquipmentPortal from './DistrictHealthEquipmentPortal.jsx';
import { createInitialEquipmentDataset } from './dataset.js';
import routeEntries from '../../learn/routes/district-health-equipment-portal.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DistrictHealthEquipmentPortal SSR & LearnRoutes auto-discovery (#5609)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter((p) => p === 'district-health-equipment-portal');
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with distinct states, stale/missing/conflict banners, and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictHealthEquipmentPortal initialDataset={createInitialEquipmentDataset()} />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Operational');
    expect(html).toContain('Installed');
    expect(html).toContain('Under Maintenance');
    expect(html).toContain('Unverified');
    expect(html).toContain('Conflicting Official Disclosures');
    expect(html).toContain('Stale Data Visible');
    expect(html).toContain('NO automatic approval');
  });
});
