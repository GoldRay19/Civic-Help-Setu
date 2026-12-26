import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PrisonLegalAidNavigator from './PrisonLegalAidNavigator.jsx';
import routes from '../../learn/routes/prison-legal-aid-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PrisonLegalAidNavigator SSR & route registry (#6239)', () => {
  it('registers a valid, unique auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('prison-legal-aid-navigator');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');

    const paths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((entry) => entry.path);
    expect(paths.filter((p) => p === routes[0].path)).toHaveLength(1);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('renders semantic HTML, privacy banner, guidance split, checklist, and non-disclosure rules in English', () => {
    const html = renderToStaticMarkup(<PrisonLegalAidNavigator asOfDate="2026-12-26" />);

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Prison Legal Aid, Visit Rules &amp; Family Information Navigator');
    expect(html).toContain('Privacy &amp; Non-Exposure Notice');
    expect(html).toContain('Separate General Guidance from Emergency or Case-Specific Enquiries');
    expect(html).toContain('Checklist for Preparing a Lawful Information Request');
    expect(html).toContain('What Information Cannot Be Disclosed Publicly');
    expect(html).toContain('href="#pla-guidance"');
    expect(html).toContain('href="#pla-sources"');
    expect(html).toContain('href="#pla-checklist"');
    expect(html).toContain('href="#pla-privacy"');
    expect(html).toContain('Loading verified public reference records');
  });

  it('renders localized plain-language headings for hi, bn, and ta', () => {
    const hiHtml = renderToStaticMarkup(<PrisonLegalAidNavigator initialLanguage="hi" asOfDate="2026-12-26" />);
    expect(hiHtml).toContain('lang="hi"');
    expect(hiHtml).toContain('कारागार विधिक सहायता');

    const bnHtml = renderToStaticMarkup(<PrisonLegalAidNavigator initialLanguage="bn" asOfDate="2026-12-26" />);
    expect(bnHtml).toContain('lang="bn"');
    expect(bnHtml).toContain('কারাগার আইনি সহায়তা');

    const taHtml = renderToStaticMarkup(<PrisonLegalAidNavigator initialLanguage="ta" asOfDate="2026-12-26" />);
    expect(taHtml).toContain('lang="ta"');
    expect(taHtml).toContain('சிறை சட்ட உதவி');
  });
});
