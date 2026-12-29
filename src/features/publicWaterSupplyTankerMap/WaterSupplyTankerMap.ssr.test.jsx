import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import WaterSupplyTankerMap from './WaterSupplyTankerMap.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('WaterSupplyTankerMap SSR safety & route discovery', () => {
  it('registers a unique auto-discovered learn route without leading slash', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'public-water-supply-interruption-tanker-map'
    );
    expect(matches.length).toBe(1);
    expect(typeof matches[0].load).toBe('function');
    expect(matches[0].path.startsWith('/')).toBe(false);
  });

  it('renders cleanly under SSR with single h1, disclaimer, layer separation, and dated provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WaterSupplyTankerMap />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'Public Water Supply Interruption Notice and Tanker Deployment Accountability Map'
    );
    expect(html).toContain('Independent Civic Guide');
    expect(html).toContain('NO LIVE GPS OR ETA');
    expect(html).toContain('2026-12-29');
    expect(html).toContain('Official Notices Layer');
    expect(html).toContain('Unverified Citizen Reports Layer');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <WaterSupplyTankerMap initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading water supply accountability map');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <WaterSupplyTankerMap initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No water supply notices loaded');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <WaterSupplyTankerMap initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to load water supply source feed');
  });
});
