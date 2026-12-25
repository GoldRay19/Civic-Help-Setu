import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PublicCemeteryRecordsGuide from './PublicCemeteryRecordsGuide';

describe('PublicCemeteryRecordsGuide', () => {
  it('renders the cemetery record workflow, privacy safeguards and source-state feedback', () => {
    const html = renderToStaticMarkup(<PublicCemeteryRecordsGuide />);
    expect(html).toContain("Public Cemetery Burial Record Enquiry and Maintenance Complaint Guide");
    expect(html).toContain('Who makes the decision?');
    expect(html).toContain('Preparation checklist');
    expect(html).toContain('Last verified locally: not yet verified');
    expect(html).toContain('never disclose OTPs or passwords');
    expect(html).toContain('role="status"');
  });
});
