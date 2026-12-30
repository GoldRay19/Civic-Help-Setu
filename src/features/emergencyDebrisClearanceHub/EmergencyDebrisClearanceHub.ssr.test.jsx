import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyDebrisClearanceHub from './EmergencyDebrisClearanceHub.jsx';

describe('EmergencyDebrisClearanceHub SSR', () => {
  it('renders cleanly on the server with one h1, official sources, and scope disclaimers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyDebrisClearanceHub />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Debris Clearance');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://www.osdma.org/emergency-contacts/');
    expect(html).toContain('guarantee clearance timelines');
    expect(html).toContain('operational route details are withheld');
  });
});
