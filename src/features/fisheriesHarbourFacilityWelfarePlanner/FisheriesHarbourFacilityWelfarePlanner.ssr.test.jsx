import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import FisheriesHarbourFacilityWelfarePlanner from './FisheriesHarbourFacilityWelfarePlanner.jsx';

describe('FisheriesHarbourFacilityWelfarePlanner SSR smoke test', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <FisheriesHarbourFacilityWelfarePlanner />
      </MemoryRouter>
    );
    expect(html).toContain('Fisheries Harbour Facility Access');
    expect(html).toContain('Informational Planning Aid Only');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Five-Stage Traceable Citizen Workflow');
    expect(html).toContain('Community Reports (Unverified)');
  });
});
