import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyMigrantSupportNavigator from './EmergencyMigrantSupportNavigator.jsx';
import routeDefs from '../../learn/routes/emergency-migrant-worker-shelter-wage-travel-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('EmergencyMigrantSupportNavigator SSR & route registration', () => {
  it('renders valid static markup on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyMigrantSupportNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Emergency Migrant-Worker Shelter, Wage Support');
    expect(html).toContain('NOT a government department');
  });

  it('registers a unique slash-free auto-discovered route under src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const targetPath = routeDefs[0].path;
    expect(targetPath.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((m) => m.default || [])
      .map((d) => d.path);
    expect(allPaths.filter((p) => p === targetPath)).toHaveLength(1);
  });
});
