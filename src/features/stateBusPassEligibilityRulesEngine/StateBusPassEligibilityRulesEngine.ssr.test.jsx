import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import StateBusPassEligibilityRulesEngine from './StateBusPassEligibilityRulesEngine.jsx';

const routeFiles = import.meta.glob('../../learn/routes/*.js', { eager: true });
const defs = Object.values(routeFiles).flatMap((m) => m.default || []);

describe('StateBusPassEligibilityRulesEngine SSR & route registry', () => {
  it('registers a unique slash-free route in src/learn/routes with no collisions', () => {
    const matches = defs.filter((d) => d.path === 'state-bus-pass-eligibility-rules-engine');
    expect(matches.length).toBe(1);
    expect(matches[0].path.startsWith('/')).toBe(false);
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders statically without window/localStorage with single h1 and safeguards', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StateBusPassEligibilityRulesEngine />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('State Bus Pass Eligibility and Renewal Rules Engine');
    expect(html).toContain('Not a Government Portal');
    expect(html).toContain('Indian Railways');
  });
});
