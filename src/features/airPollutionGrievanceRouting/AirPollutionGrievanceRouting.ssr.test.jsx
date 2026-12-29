import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/air-pollution-grievance-routing.js';
import AirPollutionGrievanceRouting from './AirPollutionGrievanceRouting.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('AirPollutionGrievanceRouting SSR and route registration', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const [route] = routeDefs;
    expect(route.path).toBe('air-pollution-grievance-routing');
    expect(route.path.startsWith('/')).toBe(false);
    expect(typeof route.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    expect(allPaths.filter((p) => p === route.path)).toHaveLength(1);
  });

  it('renders cleanly on the server with a single h1, disclaimers, and official source links', () => {
    const html = renderToStaticMarkup(
      <AirPollutionGrievanceRouting initialTab="sources" referenceDate="2026-12-28" />
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Independent navigation aid');
    expect(html).toContain('In-memory browser session state only');
    expect(html).toContain('https://cpcb.gov.in/');
    expect(html).toContain('https://caqm.nic.in/');
    expect(html).toContain('https://www.mpcb.gov.in/');
  });
});
