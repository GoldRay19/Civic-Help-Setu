import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/streetlight-energy-audit-explorer.js';
import StreetlightEnergyAuditExplorer from './StreetlightEnergyAuditExplorer.jsx';
import { CATALOG_REFERENCE_DATE } from './catalog.js';

describe('StreetlightEnergyAuditExplorer SSR & route registry (#6230)', () => {
  it('registers a valid auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('streetlight-energy-audit-explorer');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with provenance, single h1, and separated energy metrics', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StreetlightEnergyAuditExplorer referenceDate={CATALOG_REFERENCE_DATE} />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Streetlight Energy Audit and Repair Contract Disclosure Explorer');
    expect(html).toContain('illustrative demonstration records');
    expect(html).toContain('ESTIMATED (Modeled / Projected)');
    expect(html).toContain('MEASURED (Metered / Billed)');
    expect(html).toContain('https://www.chennaicorporation.gov.in/gcc/complaints/');
  });
});
