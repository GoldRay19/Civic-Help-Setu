import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import MarketInfrastructurePortal from './MarketInfrastructurePortal.jsx';
import routes from '../../learn/routes/district-market-infrastructure-portal.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('MarketInfrastructurePortal SSR & route registration (#5641)', () => {
  it('renders valid static markup server-side without browser globals', () => {
    const html = renderToStaticMarkup(<MarketInfrastructurePortal />);
    expect(html).toContain('Public District Agricultural Market Infrastructure');
    expect(html).toContain('Funding ≠ Completion');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });

  it('registers a unique learn route path with no collisions across src/learn/routes', () => {
    expect(Array.isArray(routes)).toBe(true);
    expect(routes).toHaveLength(1);
    const targetPath = routes[0].path;
    expect(targetPath).toBe('district-market-infrastructure-portal');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);

    const matches = allPaths.filter((p) => p === targetPath);
    expect(matches).toHaveLength(1);
  });
});
