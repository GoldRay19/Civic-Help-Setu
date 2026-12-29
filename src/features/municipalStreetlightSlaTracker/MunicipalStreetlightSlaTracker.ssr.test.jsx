import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MunicipalStreetlightSlaTracker from './MunicipalStreetlightSlaTracker.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('MunicipalStreetlightSlaTracker SSR safety & route registration', () => {
  it('registers a unique auto-discovered learn route without leading slash', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'municipal-streetlight-sla-repeat-outage-tracker'
    );
    expect(matches.length).toBe(1);
    expect(typeof matches[0].load).toBe('function');
    expect(matches[0].path.startsWith('/')).toBe(false);
  });

  it('renders cleanly under SSR with single h1, disclaimer, and dated provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalStreetlightSlaTracker />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'Municipal Streetlight Asset Failure, Repair SLA and Repeat-Outage Tracker'
    );
    expect(html).toContain('Independent Civic Guide');
    expect(html).toContain('NO LIVE STATUS');
    expect(html).toContain('2026-12-25');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <MunicipalStreetlightSlaTracker initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading streetlight SLA tracker');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <MunicipalStreetlightSlaTracker initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No streetlight records loaded');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <MunicipalStreetlightSlaTracker initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display tracker data');
  });
});
