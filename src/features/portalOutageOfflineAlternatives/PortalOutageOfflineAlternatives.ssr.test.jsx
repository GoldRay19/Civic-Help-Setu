import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PortalOutageOfflineAlternatives from './PortalOutageOfflineAlternatives.jsx';
import routeDefs from '../../learn/routes/portal-outage-offline-alternatives.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PortalOutageOfflineAlternatives SSR & route registration', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PortalOutageOfflineAlternatives />
      </MemoryRouter>
    );
    expect(html).toContain('Government Service Portal Outage');
    expect(html).toContain('Independent Reference');
    expect(html).toContain('No live portal monitoring or government affiliation');
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const targetPath = routeDefs[0].path;
    expect(targetPath).toBe('portal-outage-offline-alternatives');
    expect(targetPath).not.toContain('/');

    const occurrences = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .filter((def) => def.path === targetPath);
    expect(occurrences).toHaveLength(1);
  });
});
