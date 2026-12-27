import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DomesticViolenceRouteNavigator from './DomesticViolenceRouteNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DomesticViolenceRouteNavigator SSR & LearnRoutes registration (#3302)', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'domestic-violence-protection-officer-route-navigator',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toBe(
      'Domestic-Violence Protection Officer and Protection-Order Route Navigator',
    );
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DomesticViolenceRouteNavigator />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'Domestic-Violence Protection Officer and Protection-Order Route Navigator',
    );
    expect(html).toContain('Quick Exit (Clear &amp; Leave)');
    expect(html).toContain('NO SHARED RECORDS OR AUTO-NOTIFICATIONS');
    expect(html).toContain('PWDVA, 2005 Sections 8 &amp; 9');
    expect(html).toContain('tel:181');
    expect(html).toContain('tel:112');
    expect(html).toContain('tel:15100');
  });
});
