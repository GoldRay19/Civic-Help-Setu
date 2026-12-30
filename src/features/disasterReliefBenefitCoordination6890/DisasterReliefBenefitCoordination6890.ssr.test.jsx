// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/disaster-relief-benefit-coordination-6890.js';
import DisasterReliefBenefitCoordination6890 from './DisasterReliefBenefitCoordination6890.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #6890 route registry and SSR safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('disaster-relief-benefit-coordination-6890');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    const occurrences = allPaths.filter((p) => p === entry.path).length;
    expect(occurrences).toBe(1);
  });

  it('renders cleanly on the server with one h1, non-government notice, and official HTTPS links', () => {
    const html = renderToStaticMarkup(
      <DisasterReliefBenefitCoordination6890 referenceDate="2026-12-30" />
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://ndmindia.mha.gov.in/');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
