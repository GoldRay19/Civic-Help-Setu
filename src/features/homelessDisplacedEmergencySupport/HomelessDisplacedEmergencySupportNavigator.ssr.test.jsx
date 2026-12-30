import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HomelessDisplacedEmergencySupportNavigator from './HomelessDisplacedEmergencySupportNavigator.jsx';

describe('HomelessDisplacedEmergencySupportNavigator SSR', () => {
  it('renders cleanly on the server with one h1, official links, and no-proof notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HomelessDisplacedEmergencySupportNavigator />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Homeless and Displaced Resident Emergency Support Navigator');
    expect(html).toContain('No proof required to browse');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://nulm.gov.in/PDF/NULM_Mission/NULM-SUH-Guidelines.pdf');
    expect(html).toContain('Duplicate shelter alert');
  });
});
