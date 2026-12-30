import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/disability-certificate-renewal-document-readiness-planner.js';
import DisabilityCertificateRenewalReadinessPlanner from './DisabilityCertificateRenewalReadinessPlanner.jsx';

describe('DisabilityCertificateRenewalReadinessPlanner SSR & route registration (#7859)', () => {
  it('exposes a valid conflict-free learn route definition', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('disability-certificate-renewal-document-readiness-planner');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');
    expect(routeDefs[0].title).toBeTruthy();
  });

  it('renders cleanly during SSR with disclaimers and single h1', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DisabilityCertificateRenewalReadinessPlanner asOfDate="2026-12-30" />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('not a medical determination');
    expect(html).toContain('2026-12-30');
  });
});
