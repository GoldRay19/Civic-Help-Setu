import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/seed-fertilizer-dealer-verification-workflow.js';
import SeedFertilizerDealerVerification from './SeedFertilizerDealerVerification.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('SeedFertilizerDealerVerification SSR & route registry (#6449)', () => {
  it('registers a valid, unique auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('seed-fertilizer-dealer-verification-workflow');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(new Set(allPaths).size).toBe(allPaths.length);
  });

  it('renders cleanly on the server with safeguards, official URLs, dates, and freshness warnings', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SeedFertilizerDealerVerification />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Seed &amp; Fertilizer Dealer Licence Verification');
    expect(html).toContain('does NOT submit or legally verify');
    expect(html).toContain('Never enter passwords, OTPs');
    expect(html).toContain('https://seedtrace.gov.in/');
    expect(html).toContain('https://urvarak.nic.in/');
    expect(html).toContain('https://dbtagriculture.bihar.gov.in/Licence/');
    expect(html).toContain('https://agriolms.telangana.gov.in/');
    expect(html).toContain('NOT A LIVE GOVERNMENT REGISTRY');
    expect(html).toContain('stale/overdue');
    expect(html).toContain('unavailable/legacy');
    expect(html).toContain('2026-12-29');
  });
});
