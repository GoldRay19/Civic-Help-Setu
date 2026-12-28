import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ForestRightsClaimStatusNavigator from './ForestRightsClaimStatusNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('ForestRightsClaimStatusNavigator SSR & route registration', () => {
  it('renders safely on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ForestRightsClaimStatusNavigator />
      </MemoryRouter>
    );
    expect(html).toContain('Forest Rights Claim Status');
    expect(html).toContain('NOT a government portal');
    expect(html).toContain('Privacy &amp; Safety');
  });

  it('registers cleanly in the auto-discovered learn route registry', () => {
    const allRoutes = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const entry = allRoutes.find((r) => r.path === 'forest-rights-claim-status-navigator');
    expect(entry).toBeTruthy();
    expect(typeof entry.load).toBe('function');
  });
});
