import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import BusDepotFitnessPortal from './BusDepotFitnessPortal.jsx';
import { SOURCE_FEED_STATES } from '../data/busDepotFitnessModels.js';
import { ROUTE_PATTERNS } from '../utils/diagnostics.js';
import { resolveRouteMetadata } from '../components/RouteMetadata.jsx';

describe('BusDepotFitnessPortal SSR & state verification (#6232)', () => {
  it('registers routes and metadata cleanly', () => {
    expect(ROUTE_PATTERNS).toContain('/bus-depot-fitness');
    expect(ROUTE_PATTERNS).toContain('/services/bus-depot-fitness');
    expect(ROUTE_PATTERNS).toContain('/bus-depot-maintenance');
    expect(resolveRouteMetadata('/bus-depot-fitness').title).toContain('City Bus Depot');
  });

  it('renders accessible directory with stale, conflicting, unavailable, renamed, and transfer indicators', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BusDepotFitnessPortal todayIso="2026-12-26" />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('for="bdf-search"');
    expect(html).toContain('DTC South Depot Annex (Legacy Label)');
    expect(html).toContain('Stale record:');
    expect(html).toContain('Conflicting official notices:');
    expect(html).toContain('Source unavailable:');
    expect(html).toContain('Fleet Transfer Notice:');
    expect(html).toContain('Superseded');
    expect(html).toContain('https://dtc.delhi.gov.in/');
    expect(html).toContain('https://mybmtc.karnataka.gov.in/');
  });

  it('renders loading, error, empty, and unavailable feed states with recovery guidance', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BusDepotFitnessPortal todayIso="2026-12-26" initialFeedMode={SOURCE_FEED_STATES.LOADING} />
      </MemoryRouter>
    );
    expect(loadingHtml).toContain('Loading depot disclosures');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BusDepotFitnessPortal todayIso="2026-12-26" initialFeedMode={SOURCE_FEED_STATES.ERROR} />
      </MemoryRouter>
    );
    expect(errorHtml).toContain('SOURCE_RETRIEVAL_FAILED');
    expect(errorHtml).toContain('Retry Loading');
    expect(errorHtml).toContain('https://parivahan.gov.in/');

    const unavailableHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BusDepotFitnessPortal
          todayIso="2026-12-26"
          initialFeedMode={SOURCE_FEED_STATES.UNAVAILABLE}
        />
      </MemoryRouter>
    );
    expect(unavailableHtml).toContain('LIVE_FEED_UNAVAILABLE');

    const emptyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BusDepotFitnessPortal todayIso="2026-12-26" initialDepots={[]} />
      </MemoryRouter>
    );
    expect(emptyHtml).toContain('No matching depots found');
  });
});
