import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/property-registration-stamp-duty-defect-navigator.js';
import PropertyRegistrationNavigator from './PropertyRegistrationNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PropertyRegistrationNavigator SSR & LearnRoutes auto-discovery (#6454)', () => {
  it('registers a unique slash-free route with zero collisions in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    const matching = allPaths.filter(
      (p) => p === 'property-registration-stamp-duty-defect-navigator'
    );
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR without window/localStorage errors and preserves non-submission safeguards', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PropertyRegistrationNavigator />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Property Registration Appointment, Stamp Duty Reference');
    expect(html).toContain('Independent Preparation Tool — Not a Government Portal');
    expect(html).toContain('State-Aware Authority &amp; Appointment Preparation');
    expect(html).toContain('2026-12-29');
  });
});
