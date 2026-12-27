import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PublicBicycleSharingMap from './PublicBicycleSharingMap.jsx';
import routeDefs from '../../learn/routes/public-bicycle-sharing-dock-map.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('public bicycle sharing map SSR & route registry', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [route] = routeDefs;
    expect(route.path).toBe('public-bicycle-sharing-dock-map');
    expect(route.path.startsWith('/')).toBe(false);
    expect(typeof route.title).toBe('string');
    expect(typeof route.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matches = allPaths.filter((p) => p === route.path);
    expect(matches).toHaveLength(1);
  });

  it('renders valid static markup with a single h1 and independent platform disclaimer', () => {
    const html = renderToStaticMarkup(<PublicBicycleSharingMap />);
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Civic Help Setu is an independent civic-information platform');
    expect(html).toContain('Schematic Dock Map');
  });
});
