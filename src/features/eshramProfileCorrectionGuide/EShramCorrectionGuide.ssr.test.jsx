import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EShramCorrectionGuide from './EShramCorrectionGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('EShramCorrectionGuide SSR & LearnRoutes registration', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'eshram-profile-correction-record-safety-guide',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toContain(
      'Unorganised-Worker eShram Profile Correction and Record-Safety Guide',
    );
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EShramCorrectionGuide />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Unorganised-Worker eShram Profile Correction and Record-Safety Guide');
    expect(html).toContain('NO GUARANTEE OF SPECIFIC BENEFITS');
    expect(html).toContain('https://register.eshram.gov.in/');
    expect(html).toContain('https://gms.eshram.gov.in/');
    expect(html).toContain('14434 / 1800-889-6811');
  });
});
