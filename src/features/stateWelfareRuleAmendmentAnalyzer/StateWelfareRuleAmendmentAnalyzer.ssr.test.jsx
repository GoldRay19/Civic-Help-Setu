import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/state-welfare-rule-amendment-analyzer.js';
import StateWelfareRuleAmendmentAnalyzer from './StateWelfareRuleAmendmentAnalyzer.jsx';
import { createInitialAnalyzerDataset } from './dataset.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('StateWelfareRuleAmendmentAnalyzer SSR & route registry (#5600)', () => {
  it('registers a valid, collision-free auto-discovered Learn route', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('state-welfare-rule-amendment-analyzer');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    const occurrences = allPaths.filter((p) => p === routes[0].path);
    expect(occurrences).toHaveLength(1);
  });

  it('renders cleanly on the server with out-of-scope notice, citations, and explicit conflict/stale/unavailable states', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StateWelfareRuleAmendmentAnalyzer initialDataset={createInitialAnalyzerDataset()} />
      </MemoryRouter>,
    );

    expect(html).toContain('State Welfare Scheme Rule Amendment Impact');
    expect(html).toContain('NO automatic government submissions');
    expect(html).toContain('Conflicting Notices Detected');
    expect(html).toContain('Source Unavailable');
    expect(html).toContain('Stale Data');
    expect(html).toContain('https://sjsa.maharashtra.gov.in/en/scheme-category/special-assistance');
  });
});
