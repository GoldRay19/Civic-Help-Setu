import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/district-veterinary-coverage-hub.js';
import DistrictVeterinaryCoverageHub from './DistrictVeterinaryCoverageHub.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DistrictVeterinaryCoverageHub SSR & route registry (#5457)', () => {
  it('registers a valid, unique Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('district-veterinary-coverage-hub');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(new Set(allPaths).size).toBe(allPaths.length);
  });

  it('renders cleanly on the server with safeguards, official URLs, and stale/unavailable warnings', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictVeterinaryCoverageHub />
      </MemoryRouter>,
    );

    expect(html).toContain(
      'District Public Veterinary Service Coverage &amp; Mobile Camp Notice Coordination Hub',
    );
    expect(html).toContain('It does NOT diagnose animals');
    expect(html).toContain('Never enter passwords, OTPs, full identity numbers');
    expect(html).toContain('https://dahd.gov.in/');
    expect(html).toContain('https://surguja.gov.in/');
    expect(html).toContain('https://awbi.gov.in/');
    expect(html).toContain('Unavailable source link');
    expect(html).toContain('Community Observation (Unverified)');
    expect(html).toContain('Private User Note');
  });
});
