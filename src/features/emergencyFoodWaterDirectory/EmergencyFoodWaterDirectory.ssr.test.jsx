import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyFoodWaterDirectory from './EmergencyFoodWaterDirectory.jsx';

describe('EmergencyFoodWaterDirectory SSR', () => {
  it('renders cleanly on the server with one h1, official links, and scope disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyFoodWaterDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Food &amp; Drinking-Water Distribution Directory');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://jaljeevanmission.gov.in/');
    expect(html).toContain('illustrative demo framework records');
  });
});
