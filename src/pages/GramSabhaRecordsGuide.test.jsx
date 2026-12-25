import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GramSabhaRecordsGuide from './GramSabhaRecordsGuide';

describe('GramSabhaRecordsGuide', () => {
  it('renders the issue-specific authority, steps, checklist, source freshness and privacy guidance', () => {
    const html = renderToStaticMarkup(<GramSabhaRecordsGuide />);
    expect(html).toContain("Gram Sabha Meeting Notice and Resolution Record Access Guide");
    expect(html).toContain('Who makes the decision?');
    expect(html).toContain('Preparation checklist');
    expect(html).toContain('Last verified locally: not yet verified');
    expect(html).toContain('never disclose OTPs or passwords');
    expect(html).toContain('Live source status is not connected');
    expect(html).toContain('Print this guide');
    expect(html).toContain('role="status"');
  });

  it('includes the expected official source links', () => {
    const html = renderToStaticMarkup(<GramSabhaRecordsGuide />);
    expect(html).toContain("https://egramswaraj.gov.in/");
    expect(html).toContain("https://panchayat.gov.in/");
  });
});
