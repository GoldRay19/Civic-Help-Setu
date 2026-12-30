import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RuralRoadDamageReportingGuide from './RuralRoadDamageReportingGuide.jsx';
import routeDefs from '../../learn/routes/rural-road-damage-reporting-guide.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('RuralRoadDamageReportingGuide SSR & route registration (#7863)', () => {
  it('renders clean SSR markup with single h1, non-government notice, source URL, and last-verified date', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RuralRoadDamageReportingGuide referenceDate="2026-12-30" />
      </MemoryRouter>,
    );

    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a government portal or filing service');
    expect(html).toContain('https://pmgsy.nic.in/');
    expect(html).toContain('Last verified:');
    expect(html).toContain('RRDR-2026.12.1');
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('rural-road-damage-reporting-guide');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((entry) => entry.path);
    const occurrences = allPaths.filter((p) => p === routeDefs[0].path);
    expect(occurrences).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);
  });
});
