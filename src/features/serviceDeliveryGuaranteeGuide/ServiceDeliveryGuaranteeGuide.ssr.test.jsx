import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ServiceDeliveryGuaranteeGuide from './ServiceDeliveryGuaranteeGuide.jsx';

describe('ServiceDeliveryGuaranteeGuide SSR (#6949)', () => {
  it('renders safely on the server with one h1, scope warning, and provenance metadata', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ServiceDeliveryGuaranteeGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Government Service Delivery Guarantee Deadline and Compensation Guide');
    expect(html).toContain('information and navigation aid only');
    expect(html).toContain('https://aaplesarkar.mahaonline.gov.in/');
    expect(html).toContain('Last Verified');
    expect(html).toContain('Rule Version');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders offline notice cleanly when initialOffline is true', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ServiceDeliveryGuaranteeGuide initialOffline />
      </MemoryRouter>,
    );
    expect(html).toContain('[OFFLINE]');
  });
});
