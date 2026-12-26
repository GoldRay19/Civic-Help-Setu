import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import DegreeCertificateTracker from './DegreeCertificateTracker.jsx';

describe('DegreeCertificateTracker SSR safety (#5503)', () => {
  it('renders static markup cleanly without browser globals or storage side effects', () => {
    const html = renderToStaticMarkup(<DegreeCertificateTracker />);
    expect(html).toContain(
      'Public University Degree Certificate Dispatch &amp; Duplicate Issuance Escalation Tracker'
    );
    expect(html).toContain('No guaranteed timelines:');
    expect(html).toContain('Official payment channels only:');
    expect(html).toContain('Privacy &amp; no credentials:');
    expect(html).toContain('Printable follow-up packet');
  });
});
