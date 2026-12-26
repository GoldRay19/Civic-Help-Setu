import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/slum-rehab-transit-rent-tracker.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('SlumRehabTransitRentTracker route & SSR render (#6132)', () => {
  it('registers a unique learn route and renders safe HTML with required disclosures', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    expect(allPaths.filter((p) => p === 'slum-rehab-transit-rent-tracker')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('slum-rehab-transit-rent-tracker');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: SlumRehabTransitRentTracker } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SlumRehabTransitRentTracker />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('NOT a government authority');
    expect(html).toContain('/nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference');
    expect(html).toContain('Required');
    expect(html).toContain('Optional');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="http://');
  });
});
