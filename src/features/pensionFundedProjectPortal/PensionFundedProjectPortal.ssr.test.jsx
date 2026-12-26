import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PensionFundedProjectPortal from './PensionFundedProjectPortal.jsx';

describe('PensionFundedProjectPortal SSR', () => {
  it('renders cleanly without window or localStorage', () => {
    const html = renderToStaticMarkup(<PensionFundedProjectPortal />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Government Pension Funded Project Disclosure');
    expect(html).toContain('NOT proof of misuse');
    expect(html).toContain('Official');
    expect(html).toContain('Derived');
    expect(html).toContain('Community');
  });
});
