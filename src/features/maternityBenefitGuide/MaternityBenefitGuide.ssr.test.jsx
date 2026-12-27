import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MaternityBenefitGuide from './MaternityBenefitGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('MaternityBenefitGuide SSR & LearnRoutes registration', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'maternity-benefit-claim-employer-compliance-guide',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toContain(
      'Maternity Benefit Claim and Employer-Compliance Preparation Guide',
    );
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MaternityBenefitGuide />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Maternity Benefit Claim and Employer-Compliance Preparation Guide');
    expect(html).toContain('NO FINAL LEGAL ELIGIBILITY DETERMINATION');
    expect(html).toContain('POSH Act, 2013');
    expect(html).toContain('https://www.indiacode.nic.in/');
    expect(html).toContain('https://www.esic.gov.in/');
    expect(html).toContain('https://shebox.wcd.gov.in/');
  });
});
