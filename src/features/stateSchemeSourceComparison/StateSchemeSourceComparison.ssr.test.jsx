import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import StateSchemeSourceComparison from './StateSchemeSourceComparison.jsx';
import routeDefs from '../../learn/routes/state-scheme-eligibility-source-comparison-change-log.js';

describe('StateSchemeSourceComparison SSR & learn route (#7898)', () => {
  it('renders cleanly during SSR with single h1 and safeguard notices', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StateSchemeSourceComparison />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('State Scheme Eligibility Source Comparison');
    expect(html).toContain('No eligibility conclusion issued');
    expect(html).toContain('Maharashtra · State scheme');
  });

  it('registers the auto-discovered learn route cleanly', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('state-scheme-eligibility-source-comparison-change-log');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');
  });
});
