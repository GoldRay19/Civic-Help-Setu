import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/river-sand-mining-permit-explorer.js';
import RiverSandMiningPermitExplorer from './RiverSandMiningPermitExplorer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('RiverSandMiningPermitExplorer SSR & route registration (#6223)', () => {
  it('registers a unique learn route and renders static markup safely without browser globals', () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path)
    );
    expect(allPaths.filter((p) => p === 'river-sand-mining-permit-explorer')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);
    expect(route).toHaveLength(1);
    expect(route[0].path.startsWith('/')).toBe(false);

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RiverSandMiningPermitExplorer />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('MH-RSM-2026-001');
    expect(html).toContain('UP-RSM-2026-004');
    expect(html).toContain('Illustrative Reference Notice');
    expect(html).not.toContain('href="javascript:');
  });
});
