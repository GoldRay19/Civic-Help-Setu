import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ResearchFellowshipCertificateGuide from './ResearchFellowshipCertificateGuide';

describe('ResearchFellowshipCertificateGuide', () => {
  it('renders the fellowship request workflow, distinct authority roles and official sources', () => {
    const html = renderToStaticMarkup(<ResearchFellowshipCertificateGuide />);
    expect(html).toContain('Who verifies and who issues?');
    expect(html).toContain('Request preparation checklist');
    expect(html).toContain('supervisor');
    expect(html).toContain('funding agency');
    expect(html).toContain('https://www.ugc.gov.in/');
    expect(html).toContain('https://dst.gov.in/');
    expect(html).toContain('https://www.csir.res.in/');
    expect(html).toContain('Last verified: not yet verified');
    expect(html).toContain('Live source verification is not connected');
  });
});
