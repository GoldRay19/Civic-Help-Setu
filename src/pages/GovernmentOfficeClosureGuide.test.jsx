import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GovernmentOfficeClosureGuide from './GovernmentOfficeClosureGuide';

describe('GovernmentOfficeClosureGuide', () => {
  it('renders the issue-specific authority, steps, checklist, source freshness and privacy guidance', () => {
    const html = renderToStaticMarkup(<GovernmentOfficeClosureGuide />);
    expect(html).toContain("Government Office Public Holiday and Citizen Service Closure Notice Guide");
    expect(html).toContain('Who makes the decision?');
    expect(html).toContain('Preparation checklist');
    expect(html).toContain('Last verified locally: not yet verified');
    expect(html).toContain('never disclose OTPs or passwords');
    expect(html).toContain('Live source status is not connected');
    expect(html).toContain('Print this guide');
    expect(html).toContain('role="status"');
  });

  it('includes the expected official source links', () => {
    const html = renderToStaticMarkup(<GovernmentOfficeClosureGuide />);
    expect(html).toContain("https://dopt.gov.in/notifications/om");
    expect(html).toContain("https://www.india.gov.in/official-website-states-and-union-territories");
  });
});
