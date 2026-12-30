import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import RuralRationShopNavigator from './RuralRationShopNavigator.jsx';

const routeModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('RuralRationShopNavigator SSR safety & route registration (#7858)', () => {
  it('registers a single unique auto-discovered Learn route', () => {
    const defs = Object.values(routeModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'rural-ration-shop-stock-disclosure-grievance-navigator',
    );
    expect(matches).toHaveLength(1);
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders single h1, disclaimers, stale/unavailable warnings, and official links safely in SSR', () => {
    const html = renderToStaticMarkup(<RuralRationShopNavigator referenceDate="2026-12-30" />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('No Live Stock Feed');
    expect(html).toContain('Memory-only session');
    expect(html).toContain('does not file an official grievance');

    const staleHtml = renderToStaticMarkup(
      <RuralRationShopNavigator
        referenceDate="2026-12-30"
        initialStateCode="UP"
        initialDistrict="Lucknow"
        initialShopId="up-lko-sarojini-401"
      />,
    );
    expect(staleHtml).toContain('Stale (563d old)');

    const errorHtml = renderToStaticMarkup(
      <RuralRationShopNavigator referenceDate="2026-12-30" simulateLoadError />,
    );
    expect(errorHtml).toContain('Unable to load shop disclosure snapshots');

    const loadingHtml = renderToStaticMarkup(
      <RuralRationShopNavigator referenceDate="2026-12-30" simulateLoading />,
    );
    expect(loadingHtml).toContain('Loading fair-price-shop directory snapshots');

    const sourcesHtml = renderToStaticMarkup(
      <RuralRationShopNavigator referenceDate="2026-12-30" initialTab="sources" />,
    );
    expect(sourcesHtml).toContain('https://nfsa.gov.in/');
    expect(sourcesHtml).toContain('https://epos.bihar.gov.in/');
    expect(sourcesHtml).toContain('https://smartpds.odisha.gov.in/');
    expect(sourcesHtml).toContain('Last verified:');
  });
});
