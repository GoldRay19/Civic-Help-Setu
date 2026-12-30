import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyHelpDeskMultilingualDirectory from './EmergencyHelpDeskMultilingualDirectory.jsx';

describe('EmergencyHelpDeskMultilingualDirectory SSR', () => {
  it('renders cleanly on the server with one h1, official links, and safety/provenance disclosures', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyHelpDeskMultilingualDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Help Desk Multilingual Interpretation Access Directory');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://www.osdma.org/emergency-contacts/');
    expect(html).toContain('Unconfirmed interpretation');
    expect(html).toContain('does <strong>not</strong> dispatch emergency help');
  });
});
