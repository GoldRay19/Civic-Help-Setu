import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicMaternityHospitalHub from './PublicMaternityHospitalHub.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PublicMaternityHospitalHub SSR & LearnRoutes registration', () => {
  it('registers a unique slash-free route in LearnRoutes auto-discovery', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'public-maternity-hospital-appointment-referral-hub',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].path.startsWith('/')).toBe(false);
    expect(matches[0].title).toBe(
      'Public Maternity Hospital Appointment and Referral Information Hub',
    );
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicMaternityHospitalHub />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Maternity Hospital Appointment and Referral Information Hub');
    expect(html).toContain('Emergency obstetric care comes first');
    expect(html).toContain('https://ors.gov.in/');
    expect(html).toContain('https://esanjeevani.mohfw.gov.in/');
    expect(html).toContain('https://www.myscheme.gov.in/schemes/jssk');
    expect(html).toContain('https://qps.nhsrcindia.org/laqshya');
    expect(html).toContain('2026-12-30');
    expect(html).toContain('Not yet verified');
    expect(html).toContain('tel:112');
    expect(html).toContain('tel:108');
  });
});
