import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ConstructionWorkerBenefitClaimTracker from './ConstructionWorkerBenefitClaimTracker.jsx';

describe('ConstructionWorkerBenefitClaimTracker SSR (#6944)', () => {
  it('renders cleanly during SSR with single h1, disclaimer, and zero file inputs', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ConstructionWorkerBenefitClaimTracker />
      </MemoryRouter>,
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Construction Worker Welfare Board Registration');
    expect(html).toContain('independent information and navigation aid');
    expect(html).toContain('cwb-skip-link');
    expect(html).not.toContain('type="file"');
  });
});
