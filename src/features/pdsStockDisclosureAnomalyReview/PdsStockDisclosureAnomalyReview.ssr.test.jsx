import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PdsStockDisclosureAnomalyReview from './PdsStockDisclosureAnomalyReview.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <PdsStockDisclosureAnomalyReview {...props} />
    </MemoryRouter>,
  );
}

describe('PdsStockDisclosureAnomalyReview SSR safety & route discovery (#7489)', () => {
  it('registers its conflict-free auto-discovered Learn route', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'public-distribution-stock-disclosure-entitlement-anomaly-review',
    );
    expect(matches).toHaveLength(1);
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders single h1, disclaimers, provenance, and authority ladder in SSR', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Distribution Stock Disclosure and Entitlement Anomaly Review');
    expect(html).toContain('Not a Government Portal or Live Stock Feed');
    expect(html).toContain('Strict Data Minimization');
    expect(html).toContain('Rule version:');
    expect(html).toContain('Authority Escalation Ladder');
  });

  it('renders sources, register, community separation, offline, loading, and error states safely', () => {
    const sourcesHtml = renderStatic({ initialTab: 'sources' });
    expect(sourcesHtml).toContain('Conflicting');
    expect(sourcesHtml).toContain('Unavailable');
    expect(sourcesHtml).toContain('Stale (&gt;180 days)');
    expect(sourcesHtml).toContain('https://nfsa.gov.in/');

    const registerHtml = renderStatic({ initialTab: 'register' });
    expect(registerHtml).toContain('Privacy-Safe Local Anomaly Review Register');
    expect(registerHtml).toContain('Not officially confirmed');

    const commHtml = renderStatic({ initialTab: 'community' });
    expect(commHtml).toContain('Strict Separation: Unverified Community Observations');
    expect(commHtml).toContain('href="/pds-shops"');
    expect(commHtml).toContain('href="/pds-inspection-disclosure"');
    expect(commHtml).toContain('href="/learn/fair-price-shop-stock-entitlement-verification"');

    expect(renderStatic({ simulateOffline: true })).toContain('You are currently offline');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading PDS review workspace');
    expect(renderStatic({ simulateLoadError: true })).toContain('Could not load PDS review catalog');
  });
});
