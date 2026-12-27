import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import GratuityPlanner from './GratuityPlanner.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('GratuityPlanner SSR & LearnRoutes registration', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'gratuity-eligibility-calculation-complaint-planner',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toContain(
      'Gratuity Eligibility, Calculation Inputs and Non-Payment Complaint Planner',
    );
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GratuityPlanner />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'Gratuity Eligibility, Calculation Inputs and Non-Payment Complaint Planner',
    );
    expect(html).toContain('Code on Social Security, 2020');
    expect(html).toContain('https://samadhan.labour.gov.in/');
    expect(html).toContain('https://nalsa.gov.in/');
  });
});
