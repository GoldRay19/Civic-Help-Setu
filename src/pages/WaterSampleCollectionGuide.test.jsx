import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import WaterSampleCollectionGuide from './WaterSampleCollectionGuide';

describe('WaterSampleCollectionGuide', () => {
  it('renders the issue-specific authority, steps, checklist, source freshness and privacy guidance', () => {
    const html = renderToStaticMarkup(<WaterSampleCollectionGuide />);
    expect(html).toContain("Public Drinking Water Supply Complaint Sample Collection Request Guide");
    expect(html).toContain('Who makes the decision?');
    expect(html).toContain('Preparation checklist');
    expect(html).toContain('Last verified locally: not yet verified');
    expect(html).toContain('never disclose OTPs or passwords');
    expect(html).toContain('Live source status is not connected');
    expect(html).toContain('Print this guide');
    expect(html).toContain('role="status"');
  });

  it('includes the expected official source links', () => {
    const html = renderToStaticMarkup(<WaterSampleCollectionGuide />);
    expect(html).toContain("https://jaljeevanmission.gov.in/");
    expect(html).toContain("https://www.india.gov.in/official-website-states-and-union-territories");
  });
});
