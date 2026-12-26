import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/civil-aviation-noise-monitoring-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('CivilAviationNoiseNavigator route registry & SSR render (#6226)', () => {
  it('registers a unique learn route and renders required disclosures safely', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    expect(allPaths.filter((p) => p === 'civil-aviation-noise-monitoring-navigator')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('civil-aviation-noise-monitoring-navigator');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: CivilAviationNoiseNavigator } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CivilAviationNoiseNavigator />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Non-compliance disclaimer');
    expect(html).toContain('Illustrative demo records');
    expect(html).toContain('DEL-2026-Q2-v2');
    expect(html).toContain('2026-12-26');
    expect(html).toContain('https://airsewa.gov.in');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="ftp:');
    expect(html).not.toContain('href="data:');
  });
});
