import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/road-excavation-utility-restoration-explorer.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('RoadExcavationExplorer route registry & SSR render (#6109)', () => {
  it('registers a unique learn route and renders required disclosures safely without browser globals', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    expect(allPaths.filter((p) => p === 'road-excavation-utility-restoration-explorer')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('road-excavation-utility-restoration-explorer');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: RoadExcavationExplorer } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RoadExcavationExplorer initialAsOf="2026-12-27T12:00:00Z" />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Independent civic-information tool');
    expect(html).toContain('Illustrative Demo Record');
    expect(html).toContain('National');
    expect(html).toContain('State');
    expect(html).toContain('District');
    expect(html).toContain('Municipal');
    expect(html).toContain('Agency-Specific');
    expect(html).toContain('Active Conflicting Disclosures');
    expect(html).toContain('https://morth.nic.in/');
    expect(html).toContain('https://mohua.gov.in/');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="data:');
  });
});
