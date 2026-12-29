import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MunicipalTradeBulkWasteComplianceNavigator from './MunicipalTradeBulkWasteComplianceNavigator.jsx';
import routeDefs from '../../learn/routes/municipal-trade-waste-bulk-waste-generator-compliance-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('MunicipalTradeBulkWasteComplianceNavigator SSR & route safety', () => {
  it('registers a unique slash-free Learn route with no collisions', () => {
    expect(routeDefs).toHaveLength(1);
    const route = routeDefs[0];
    expect(route.path).toBe('municipal-trade-waste-bulk-waste-generator-compliance-navigator');
    expect(route.path.startsWith('/')).toBe(false);
    expect(route.path.includes('/')).toBe(false);
    expect(typeof route.load).toBe('function');

    const matches = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .filter((def) => def.path === route.path);
    expect(matches).toHaveLength(1);
  });

  it('renders cleanly under SSR with single h1, disclaimer, and official provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalTradeBulkWasteComplianceNavigator />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Bulk Waste Generator Compliance Navigator');
    expect(html).toContain('not a government service');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://swmp.cpcb.gov.in/');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <MunicipalTradeBulkWasteComplianceNavigator initialLoadState="loading" />
        </MemoryRouter>,
      ),
    ).toContain('Loading compliance navigator');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <MunicipalTradeBulkWasteComplianceNavigator initialLoadState="empty" />
        </MemoryRouter>,
      ),
    ).toContain('No matching city profiles');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <MunicipalTradeBulkWasteComplianceNavigator initialLoadState="error" />
        </MemoryRouter>,
      ),
    ).toContain('Unable to display compliance navigator');
  });
});
