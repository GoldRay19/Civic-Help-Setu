import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/forest-produce-transit-pass-community-rights-guide.js';
import ForestProduceTransitGuide from './ForestProduceTransitGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('ForestProduceTransitGuide SSR & LearnRoutes auto-discovery (#6452)', () => {
  it('registers a unique slash-free route without collisions in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    const matching = allPaths.filter(
      (p) => p === 'forest-produce-transit-pass-community-rights-guide'
    );
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR without window/localStorage errors and keeps single H1 + safeguards', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ForestProduceTransitGuide />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'Public Forest Produce Transit Pass and Community Collection Rights Guide'
    );
    expect(html).toContain('Does Not Submit Applications or Verify Eligibility');
    expect(html).toContain('Do Not Assume Uniform Rules');
    expect(html).toContain('2026-12-29');
  });
});
