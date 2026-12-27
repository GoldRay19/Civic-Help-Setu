import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/renewable-energy-land-lease-explorer.js';
import RenewableEnergyExplorer from './RenewableEnergyExplorer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('RenewableEnergyExplorer SSR & route registration (#6209)', () => {
  it('registers a unique learn route and renders static markup safely without browser globals', () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path)
    );
    expect(
      allPaths.filter((p) => p === 'renewable-energy-land-lease-explorer')
    ).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);
    expect(route).toHaveLength(1);
    expect(route[0].path.startsWith('/')).toBe(false);

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RenewableEnergyExplorer />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Source Record Metadata');
    expect(html).toContain('Editorial Explanation (Separate from Source)');
    expect(html).toContain('Stale-Data Warning');
    expect(html).toContain('Unavailable Source Notice');
    expect(html).not.toContain('href="javascript:');
  });
});
