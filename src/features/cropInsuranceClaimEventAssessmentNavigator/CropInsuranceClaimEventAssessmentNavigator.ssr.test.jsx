import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CropInsuranceClaimEventAssessmentNavigator from './CropInsuranceClaimEventAssessmentNavigator.jsx';

describe('CropInsuranceClaimEventAssessmentNavigator SSR', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CropInsuranceClaimEventAssessmentNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Crop Insurance Claim Event &amp; Assessment Navigator');
    expect(html).toContain('Independent Citizen Aid');
    expect(html).toContain('Workflow Navigator');
  });
});
