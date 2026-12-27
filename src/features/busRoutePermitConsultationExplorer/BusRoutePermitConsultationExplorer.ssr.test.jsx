import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import BusRoutePermitConsultationExplorer from './BusRoutePermitConsultationExplorer.jsx';
import routeDefs from '../../learn/routes/bus-route-permit-consultation-explorer.js';
import { REFERENCE_CLOCK_MS } from './catalog.js';

describe('BusRoutePermitConsultationExplorer SSR & route registration', () => {
  it('exposes a valid LearnRoutes auto-discovery definition', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('bus-route-permit-consultation-explorer');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(routeDefs[0].title).toMatch(/Public Bus Route Permit/i);
    expect(typeof routeDefs[0].load).toBe('function');
  });

  it('renders cleanly to static markup with exactly one h1 landmark', () => {
    const html = renderToStaticMarkup(
      <BusRoutePermitConsultationExplorer referenceNow={REFERENCE_CLOCK_MS} />,
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Independent Platform');
    expect(html).toContain('Verified Official Source Metadata');
  });
});
