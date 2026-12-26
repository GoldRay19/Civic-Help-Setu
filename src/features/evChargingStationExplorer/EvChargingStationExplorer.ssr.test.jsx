import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/ev-charging-station-explorer.js';
import { REFERENCE_AS_OF } from './catalog.js';
import EvChargingStationExplorer from './EvChargingStationExplorer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('EvChargingStationExplorer SSR & route contract (#5508)', () => {
  it('registers a unique auto-discovered learn route without colliding with other routes', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('ev-charging-station-explorer');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    expect(
      allPaths.filter((p) => p === 'ev-charging-station-explorer')
    ).toHaveLength(1);
  });

  it('renders cleanly to static markup without browser globals and includes required disclosures', () => {
    const html = renderToStaticMarkup(
      <EvChargingStationExplorer initialAsOf={REFERENCE_AS_OF} />
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Electric Vehicle Charging Station Tariff, Uptime');
    expect(html).toContain('Real-time charger availability is never inferred');
    expect(html).toContain('GST/taxes, parking charges');
    expect(html).toContain('does not collect payment credentials, vehicle registration numbers');
  });
});
