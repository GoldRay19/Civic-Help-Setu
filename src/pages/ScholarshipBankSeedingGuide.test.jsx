import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ScholarshipBankSeedingGuide from './ScholarshipBankSeedingGuide';

describe('ScholarshipBankSeedingGuide', () => {
  it('renders the issue-specific authority, steps, checklist, source freshness and privacy guidance', () => {
    const html = renderToStaticMarkup(<ScholarshipBankSeedingGuide />);
    expect(html).toContain("Public School Scholarship Disbursement Bank Seeding Status Enquiry Guide");
    expect(html).toContain('Who makes the decision?');
    expect(html).toContain('Preparation checklist');
    expect(html).toContain('Last verified locally: not yet verified');
    expect(html).toContain('never disclose OTPs or passwords');
    expect(html).toContain('Live source status is not connected');
    expect(html).toContain('Print this guide');
    expect(html).toContain('role="status"');
  });

  it('includes the expected official source links', () => {
    const html = renderToStaticMarkup(<ScholarshipBankSeedingGuide />);
    expect(html).toContain("https://scholarships.gov.in/");
    expect(html).toContain("https://pfms.nic.in/");
  });
});
