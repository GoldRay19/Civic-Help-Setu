import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyDonationVerificationNavigator from './EmergencyDonationVerificationNavigator.jsx';
import routeDefs from '../../learn/routes/emergency-donation-relief-fund-verification.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('emergency donation verification navigator SSR & route registry', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [route] = routeDefs;
    expect(route.path).toBe('emergency-donation-relief-fund-verification');
    expect(route.path.startsWith('/')).toBe(false);
    expect(typeof route.title).toBe('string');
    expect(typeof route.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === route.path)).toHaveLength(1);
  });

  it('renders valid static markup with a single h1 and safety disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyDonationVerificationNavigator />
      </MemoryRouter>,
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Civic Help Setu is an independent civic-information platform');
    expect(html).toContain('Lookalike Link Check');
    expect(html).toContain('https://pmnrf.gov.in');
  });
});
