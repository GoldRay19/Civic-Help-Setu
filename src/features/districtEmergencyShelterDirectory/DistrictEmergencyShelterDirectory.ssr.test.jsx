import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictEmergencyShelterDirectory from './DistrictEmergencyShelterDirectory.jsx';

describe('DistrictEmergencyShelterDirectory SSR', () => {
  it('renders cleanly on the server with one h1, official links, and provenance disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictEmergencyShelterDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Emergency Shelter Status, Service &amp; Accessibility Directory');
    expect(html).toContain('Community reports stay unverified');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://www.osdma.org/shelter-locations/');
    expect(html).toContain('does not confirm live bed availability');
  });
});
