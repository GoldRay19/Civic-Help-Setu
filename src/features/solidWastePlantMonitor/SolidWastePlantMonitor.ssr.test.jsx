import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import SolidWastePlantMonitor from './SolidWastePlantMonitor.jsx';
import routeDefs from '../../learn/routes/district-solid-waste-plant-remediation-monitor.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('solidWastePlantMonitor SSR & route registry', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [route] = routeDefs;
    expect(route.path).toBe('district-solid-waste-plant-remediation-monitor');
    expect(route.path.startsWith('/')).toBe(false);
    expect(typeof route.title).toBe('string');
    expect(typeof route.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === route.path)).toHaveLength(1);
  });

  it('renders valid static markup with a single h1 and non-submission disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SolidWastePlantMonitor />
      </MemoryRouter>,
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('District Solid Waste Processing Plant Capacity');
    expect(html).toContain('does NOT submit grievances');
    expect(html).toContain('https://www.pmc.gov.in/');
    expect(html).toContain('Primary source URL unavailable');
    expect(html).toContain('Conflicting disclosure notice');
    expect(html).toContain('role="tablist"');
  });

  it('renders accessible loading and error states via SSR', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <SolidWastePlantMonitor initialLoadState="loading" />
      </MemoryRouter>,
    );
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain('Loading facility disclosures');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <SolidWastePlantMonitor initialLoadState="error" />
      </MemoryRouter>,
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('SWM_LOCAL_DATA_ERR');
  });
});
