import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ConstructionWorkerBenefitApplicationTracker from './ConstructionWorkerBenefitApplicationTracker.jsx';

describe('ConstructionWorkerBenefitApplicationTracker SSR', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ConstructionWorkerBenefitApplicationTracker />
      </MemoryRouter>
    );
    expect(html).toContain('Construction Worker Welfare Board Benefit Application Tracker');
    expect(html).toContain('Independent Informational Guide');
    expect(html).toContain('Board-Specific Eligibility');
  });
});
