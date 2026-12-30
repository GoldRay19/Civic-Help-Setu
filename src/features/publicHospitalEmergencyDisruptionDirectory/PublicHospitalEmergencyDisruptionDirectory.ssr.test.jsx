import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicHospitalEmergencyDisruptionDirectory from './PublicHospitalEmergencyDisruptionDirectory.jsx';

describe('PublicHospitalEmergencyDisruptionDirectory SSR', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicHospitalEmergencyDisruptionDirectory />
      </MemoryRouter>,
    );
    expect(html).toContain(
      'Public Hospital Emergency Service Disruption &amp; Alternate Facility Notice Directory',
    );
    expect(html).toContain('tel:112');
    expect(html).toContain('Never inferred by this directory');
    expect(html).not.toContain('unavailable-sample-notice-404');
  });
});
