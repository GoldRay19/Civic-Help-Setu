import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyFoodWaterVerificationDirectory from './EmergencyFoodWaterVerificationDirectory.jsx';

describe('EmergencyFoodWaterVerificationDirectory SSR', () => {
  it('renders cleanly on the server with one h1, official links, and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyFoodWaterVerificationDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Food &amp; Drinking-Water Distribution Verification Directory');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://www.osdma.org/emergency-contacts/');
    expect(html).toContain('https://nfsa.gov.in/');
    expect(html).toContain('https://jaljeevanmission.gov.in/');
    expect(html).toContain('NOT live disaster food or drinking-water availability');
  });
});
