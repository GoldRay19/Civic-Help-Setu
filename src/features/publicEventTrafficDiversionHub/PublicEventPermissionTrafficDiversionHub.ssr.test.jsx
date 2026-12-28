import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/public-event-permission-traffic-diversion-hub.js';
import PublicEventPermissionTrafficDiversionHub from './PublicEventPermissionTrafficDiversionHub.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('public event permission & traffic diversion hub route & SSR', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('public-event-permission-traffic-diversion-hub');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((r) => r.path),
    );
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders clean SSR markup with single H1, scope disclaimer, and emergency numbers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicEventPermissionTrafficDiversionHub />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Event Permission and Temporary Traffic Diversion Information Hub');
    expect(html).toContain('NOT a Government Service');
    expect(html).toContain('112');
    expect(html).toContain('101');
    expect(html).toContain('108');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
