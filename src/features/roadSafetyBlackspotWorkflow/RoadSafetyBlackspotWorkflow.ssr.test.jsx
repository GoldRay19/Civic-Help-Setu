import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/road-safety-blackspot-reporting-workflow.js';
import RoadSafetyBlackspotWorkflow from './RoadSafetyBlackspotWorkflow.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('roadSafetyBlackspotWorkflow SSR & route registration', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('road-safety-blackspot-reporting-workflow');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    const occurrences = allPaths.filter((p) => p === routeDefs[0].path);
    expect(occurrences).toHaveLength(1);
  });

  it('renders cleanly via SSR without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RoadSafetyBlackspotWorkflow />
      </MemoryRouter>
    );
    expect(html).toContain('Road Safety Blackspot Reporting');
    expect(html).toContain('Independent Informational Tool');
    expect(html).toContain('Offline Location Capture Grid');
  });
});
