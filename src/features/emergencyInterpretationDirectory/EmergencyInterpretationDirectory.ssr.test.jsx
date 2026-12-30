import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyInterpretationDirectory from './EmergencyInterpretationDirectory.jsx';

describe('EmergencyInterpretationDirectory SSR', () => {
  it('renders cleanly on the server with one h1, official links, and honest disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyInterpretationDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Help Desk Multilingual Interpretation Access Directory');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://islrtc.nic.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('does not guarantee live interpreter staffing');
  });
});
