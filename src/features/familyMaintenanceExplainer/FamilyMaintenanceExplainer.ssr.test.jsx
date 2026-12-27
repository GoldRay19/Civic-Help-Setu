import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import FamilyMaintenanceExplainer from './FamilyMaintenanceExplainer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('FamilyMaintenanceExplainer SSR & LearnRoutes registration (#3303)', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'family-maintenance-application-route-explainer',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toBe(
      'Family Maintenance Application Route and Document Preparation Explainer',
    );
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <FamilyMaintenanceExplainer />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Family Maintenance Application Route and Document Preparation Explainer');
    expect(html).toContain('SAFETY NOTICE: COERCION, THREATS, OR URGENT PROTECTION NEEDS');
    expect(html).toContain('NO AMOUNT OR OUTCOME PREDICTION');
    expect(html).toContain('Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS)');
    expect(html).toContain('https://www.indiacode.nic.in/');
  });
});
