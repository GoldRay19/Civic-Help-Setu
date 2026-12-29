import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MswFacilityComplianceExplorer from '../MswFacilityComplianceExplorer.jsx';
import routes from '../../../learn/routes/msw-facility-compliance-explorer.js';

describe('MswFacilityComplianceExplorer SSR & LearnRoutes metadata (#5234)', () => {
  it('registers clean LearnRoutes definition without leading slash', () => {
    expect(routes[0].path).toBe('msw-facility-compliance-explorer');
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly during SSR without window or browser storage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MswFacilityComplianceExplorer loadSnapshot={null} />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Municipal Solid Waste Processing Facility Compliance Disclosure Explorer');
    expect(html).toContain('NOT a government portal');
    expect(html).toContain('Missing Disclosures');
  });
});
