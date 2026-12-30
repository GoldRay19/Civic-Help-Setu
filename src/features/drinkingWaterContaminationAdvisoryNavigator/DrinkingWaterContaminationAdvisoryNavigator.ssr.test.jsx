import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DrinkingWaterContaminationAdvisoryNavigator from './DrinkingWaterContaminationAdvisoryNavigator.jsx';
import routeDefs from '../../learn/routes/drinking-water-contamination-advisory-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DrinkingWaterContaminationAdvisoryNavigator SSR & route registration', () => {
  it('renders cleanly on the server without window/storage/DOM errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DrinkingWaterContaminationAdvisoryNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Drinking Water Contamination Advisory');
    expect(html).toContain('Independent Informational Guide');
    expect(html).toContain('Illustrative Scenario Records');
    expect(html).toContain('Withdrawn');
    expect(html).toContain('Missing locality');
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('drinking-water-contamination-advisory-navigator');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((item) => item.path);
    const occurrences = allPaths.filter((p) => p === entry.path).length;
    expect(occurrences).toBe(1);
  });
});
