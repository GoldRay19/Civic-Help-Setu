import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ChildWelfareReferralGovernance from './ChildWelfareReferralGovernance.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <ChildWelfareReferralGovernance {...props} />
    </MemoryRouter>,
  );
}

describe('ChildWelfareReferralGovernance SSR safety & route discovery (#7503)', () => {
  it('registers its conflict-free auto-discovered route under LearnRoutes', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const matches = defs.filter(
      (d) => d.path === 'child-welfare-service-referral-directory-governance-system',
    );
    expect(matches).toHaveLength(1);
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders valid static markup with single h1, disclaimers, emergency numbers, and official HTTPS links', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Child Welfare Service Referral Directory Governance System');
    expect(html).toContain('Informational Guidance Only');
    expect(html).toContain('1098');
    expect(html).toContain('112');
    expect(html).toContain('https://missionvatsalya.wcd.gov.in/');
    expect(html).toContain('Rule version:');
    expect(html).toContain('Stale (&gt;180 days)');
    expect(html).toContain('Conflicting Sources');
    expect(html).toContain('Dates Incomplete');
    expect(html).toContain('Source Unavailable');
  });

  it('renders offline, loading, error, policy, versions, and intake tabs safely in SSR', () => {
    expect(renderStatic({ simulateOffline: true })).toContain('You are currently offline');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain(
      'Loading child welfare referral governance workspace',
    );
    expect(renderStatic({ simulateLoadError: true })).toContain(
      'Could not load referral governance workspace',
    );
    expect(renderStatic({ initialTab: 'policy' })).toContain(
      'Statutory Authority Relationships',
    );
    expect(renderStatic({ initialTab: 'versions' })).toContain(
      'Local Safe Export Preview',
    );
    expect(renderStatic({ initialTab: 'intake' })).toContain(
      'Section 74 Privacy Intake',
    );
  });
});
