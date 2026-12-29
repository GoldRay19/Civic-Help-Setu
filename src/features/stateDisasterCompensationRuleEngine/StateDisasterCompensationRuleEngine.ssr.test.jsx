import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/state-disaster-compensation-rule-engine.js';
import StateDisasterCompensationRuleEngine from './StateDisasterCompensationRuleEngine.jsx';
import { createInitialDataset } from './dataset.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('StateDisasterCompensationRuleEngine SSR & LearnRoutes auto-discovery (#5625)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter((p) => p === 'state-disaster-compensation-rule-engine');
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with single H1, explicit health alerts, and non-determination notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StateDisasterCompensationRuleEngine initialDataset={createInitialDataset()} />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('does NOT determine individual entitlement');
    expect(html).toContain('Conflicting Official Orders Visible');
    expect(html).toContain('Stale Data Visible');
    expect(html).toContain('Unavailable (1) or Missing Provenance (1)');
  });
});
