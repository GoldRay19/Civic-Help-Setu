import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import TelecomTowerPermissionRegister from './TelecomTowerPermissionRegister.jsx';
import routes from '../../learn/routes/telecom-tower-permission-register.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('TelecomTowerPermissionRegister SSR & route registration', () => {
  it('renders cleanly during SSR with zero browser globals required', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TelecomTowerPermissionRegister />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Telecom Tower Permission Notice');
    expect(html).toContain('https://dot.gov.in');
    expect(html).toContain('not a government authority');
  });

  it('registers a unique non-colliding path in src/learn/routes', () => {
    expect(routes[0].path).toBe('telecom-tower-permission-register');
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const occurrences = allPaths.filter((p) => p === 'telecom-tower-permission-register');
    expect(occurrences.length).toBe(1);
  });
});
