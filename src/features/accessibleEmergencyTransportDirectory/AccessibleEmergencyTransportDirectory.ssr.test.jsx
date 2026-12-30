import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import AccessibleEmergencyTransportDirectory from './AccessibleEmergencyTransportDirectory.jsx';

describe('AccessibleEmergencyTransportDirectory SSR', () => {
  it('renders cleanly on the server with one h1, official links, and non-dispatch disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <AccessibleEmergencyTransportDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Accessible Emergency Transport');
    expect(html).toContain('cannot dispatch vehicles');
    expect(html).toContain('https://www.osdma.org/emergency-contacts/');
    expect(html).toContain('https://depwd.gov.in/en/creation-of-barrier-free-environment/');
  });
});
