import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictHealthReferralNetwork from './DistrictHealthReferralNetwork.jsx';
import routeDefs from '../../learn/routes/district-health-referral-network.js';

const allRouteFiles = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DistrictHealthReferralNetwork SSR & route registry', () => {
  it('renders safely via SSR with a single h1 and guardrail notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictHealthReferralNetwork />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Official Process Only');
    expect(html).toContain('District Government Health Programme Referral');
  });

  it('registers a unique route path without colliding with any other learn route', () => {
    const myPath = routeDefs[0].path;
    const allPaths = Object.values(allRouteFiles)
      .flatMap((mod) => mod.default || [])
      .map((entry) => entry.path);
    expect(allPaths.filter((p) => p === myPath)).toHaveLength(1);
  });
});
