import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictLegalAidTransparencyPortal from './DistrictLegalAidTransparencyPortal.jsx';
import routeDefs from '../../learn/routes/district-legal-aid-transparency-portal.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('districtLegalAidTransparencyPortal — SSR & route registry', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs.length).toBe(1);
    const target = routeDefs[0];
    expect(target.path).toBe('district-legal-aid-transparency-portal');
    expect(target.path.startsWith('/')).toBe(false);
    expect(typeof target.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const occurrences = allPaths.filter((p) => p === target.path).length;
    expect(occurrences).toBe(1);
  });

  it('renders cleanly via SSR without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictLegalAidTransparencyPortal />
      </MemoryRouter>,
    );
    expect(html).toContain('District Legal Aid Eligibility');
    expect(html).toContain('does NOT submit applications');
    expect(html).toContain('https://nalsa.gov.in/');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
