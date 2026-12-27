import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/monument-conservation-tracker.js';
import MonumentConservationTracker from './MonumentConservationTracker.jsx';

describe('MonumentConservationTracker SSR & route registry (#6212)', () => {
  it('registers a unique learn route with a lazy loader function', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('monument-conservation-tracker');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on SSR with separated layers, emergency advisories, stale/unavailable warnings, and tender links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MonumentConservationTracker />
      </MemoryRouter>,
    );

    expect(html).toContain('Archaeological Monument Conservation Notice');
    expect(html).toContain('Emergency Structural Advisories');
    expect(html).toContain('Official Source Record');
    expect(html).toContain('Plain-Language Editorial Guide');
    expect(html).toContain('Duplicate Name');
    expect(html).toContain('Not officially published');
    expect(html).toContain('No public tender/work-order link published');
    expect(html).toContain('Conflicting active notice');
    expect(html).toContain('Source Unavailable');
    expect(html).toContain('https://asi.nic.in/conservation-notices/2026-bng-041');
    expect(html).toContain('https://eprocure.gov.in/eprocure/app?ref=2026-asi-bng-19');
  });
});
