import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import DistrictFactorySafetyGuide from './DistrictFactorySafetyGuide.jsx';

describe('DistrictFactorySafetyGuide SSR', () => {
  it('renders cleanly to static markup without window/localStorage errors', () => {
    const html = renderToStaticMarkup(<DistrictFactorySafetyGuide />);
    expect(html).toContain('District Factory Safety Inspection Notice');
    expect(html).toContain('No Official Submission or Eligibility Check');
    expect(html).toContain('tel:112');
    expect(html).toContain('role="tablist"');
  });
});
