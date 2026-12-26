import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routes from '../../learn/routes/disaster-compensation-orders.js';
import Explorer from './Explorer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('disaster-compensation-orders route & SSR', () => {
  it('registers a unique learn route without leading slash or collision', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('disaster-compensation-orders');
    expect(routes[0].path.startsWith('/')).toBe(false);

    const allPaths = Object.values(allRouteModules)
      .flatMap((m) => m.default || [])
      .map((d) => d.path);
    const occurrences = allPaths.filter((p) => p === 'disaster-compensation-orders');
    expect(occurrences).toHaveLength(1);
  });

  it('renders cleanly during SSR with single h1 and legal disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Explorer />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Disaster Compensation Government Order');
    expect(html).toContain('No guarantee of eligibility or payment');
  });
});
