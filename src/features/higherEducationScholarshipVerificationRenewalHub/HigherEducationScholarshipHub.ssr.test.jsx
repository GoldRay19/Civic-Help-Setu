import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HigherEducationScholarshipHub from './HigherEducationScholarshipHub.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('HigherEducationScholarshipHub SSR & route registration', () => {
  it('renders cleanly during server-side rendering without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HigherEducationScholarshipHub />
      </MemoryRouter>,
    );
    expect(html).toContain('Scholarship Institute Verification &amp; Renewal Hub');
    expect(html).toContain('independent informational platform');
  });

  it('is auto-discovered via src/learn/routes/*.js', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const match = defs.find((d) => d.path === 'higher-education-scholarship-verification-renewal-hub');
    expect(match).toBeDefined();
    expect(typeof match.load).toBe('function');
  });
});
