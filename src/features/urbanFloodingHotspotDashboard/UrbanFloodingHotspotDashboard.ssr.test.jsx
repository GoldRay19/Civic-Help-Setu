import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/urban-flooding-hotspot-drainage-dashboard.js';
import UrbanFloodingHotspotDashboard from './UrbanFloodingHotspotDashboard.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('UrbanFloodingHotspotDashboard SSR & route registry (#6895)', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('urban-flooding-hotspot-drainage-dashboard');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.title).toBe('string');
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path),
    );
    const matching = allPaths.filter((p) => p === entry.path);
    expect(matching).toHaveLength(1);
  });

  it('renders cleanly on the server with non-implication, privacy, and provenance notices', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <UrbanFloodingHotspotDashboard referenceDate="2026-12-30" />
      </MemoryRouter>,
    );
    expect(html).toContain('Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard');
    expect(html).toContain('Non-government information aid');
    expect(html).toContain('Never enter passwords, OTPs, Aadhaar');
    expect(html).toContain('https://portal.mcgm.gov.in/');
    expect(html).toContain('Last verified');
  });
});
