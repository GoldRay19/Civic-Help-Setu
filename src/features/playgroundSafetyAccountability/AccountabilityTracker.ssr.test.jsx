import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeDefs from '../../learn/routes/public-playground-safety-accountability-tracker.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('AccountabilityTracker route registry & SSR render (#6089)', () => {
  it('registers a unique slash-free route and renders safe SSR HTML', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path)
    );
    expect(
      allPaths.filter((p) => p === 'public-playground-safety-accountability-tracker')
    ).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const { default: Component } = await routeDefs[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Component />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('https://bbmp.gov.in/');
    expect(html).toContain('Independent civic-information tool');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="data:');
  });
});
