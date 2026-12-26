import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/public-school-scholarship-fee-waiver-comparison.js';
import ScholarshipFeeWaiverComparison from './ScholarshipFeeWaiverComparison.jsx';

describe('ScholarshipFeeWaiverComparison SSR & route registry (#5456)', () => {
  it('registers a valid unique auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('public-school-scholarship-fee-waiver-comparison');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(typeof routes[0].load).toBe('function');

    const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });
    const allPaths = Object.values(allRouteModules)
      .flatMap((m) => m.default || [])
      .map((d) => d.path);
    const matchingCount = allPaths.filter((p) => p === routes[0].path).length;
    expect(matchingCount).toBe(1);
  });

  it('renders official sources, notices, and data-separation lanes cleanly on the server', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ScholarshipFeeWaiverComparison workspaceKey="ssr-test" />
      </MemoryRouter>,
    );

    expect(html).toContain('Public School Scholarship &amp; Fee Waiver Rule Comparison');
    expect(html).toContain('Does not replace the responsible authority:');
    expect(html).toContain('No fabricated figures:');
    expect(html).toContain('Lane A · Verified Official Disclosures (Read-only)');
    expect(html).toContain('Lane B · Unverified User Observations (Not Official)');
    expect(html).toContain('Lane C · Private Notes');
    expect(html).toContain('https://dsel.education.gov.in/rte');
    expect(html).toContain('https://scholarships.gov.in/All-Scholarships');
    expect(html).toContain('https://www.cbse.gov.in');
  });

  it('supports rendering explicit loading and error states on the server', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ScholarshipFeeWaiverComparison initialLoading workspaceKey="ssr-loading" />
      </MemoryRouter>,
    );
    expect(loadingHtml).toContain('Loading education board disclosures');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ScholarshipFeeWaiverComparison
          initialError="Storage error occurred."
          workspaceKey="ssr-error"
        />
      </MemoryRouter>,
    );
    expect(errorHtml).toContain('Storage error occurred.');
  });
});
