import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import SocialAuditFollowUpRegister from './SocialAuditFollowUpRegister.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <SocialAuditFollowUpRegister {...props} />
    </MemoryRouter>,
  );
}

describe('SocialAuditFollowUpRegister SSR safety & route discovery (#6952)', () => {
  it('registers its conflict-free auto-discovered route under LearnRoutes', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const match = defs.find(
      (d) => d.path === 'social-audit-finding-follow-up-corrective-action-register',
    );
    expect(match).toBeTruthy();
    expect(typeof match.load).toBe('function');
  });

  it('renders valid static markup with single h1, disclaimers, and official HTTPS links', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Social Audit Finding Follow-Up and Corrective Action Register');
    expect(html).toContain('Not a Government Service, Legal Determination, or Guarantee of Outcome');
    expect(html).toContain('Urgent Safety or Retaliation Warning');
    expect(html).toContain('https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng');
    expect(html).toContain('Rule version:');
  });

  it('renders sources tab showing stale, incomplete, conflicting, and unavailable flags', () => {
    const html = renderStatic({ initialTab: 'sources' });
    expect(html).toContain('Stale (&gt;180 days)');
    expect(html).toContain('Incomplete');
    expect(html).toContain('Conflicting');
    expect(html).toContain('Unavailable');
  });

  it('renders offline, loading, error, register, and escalation cross-links safely in SSR', () => {
    expect(renderStatic({ simulateOffline: true })).toContain('You are currently offline');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading social audit follow-up guide');
    expect(renderStatic({ simulateLoadError: true })).toContain('Could not load social audit follow-up catalog');

    const registerHtml = renderStatic({ initialTab: 'register' });
    expect(registerHtml).toContain('Privacy-Safe Local Corrective Action Register');
    expect(registerHtml).toContain('Source Correction Report Draft');

    const escalationHtml = renderStatic({ initialTab: 'escalation' });
    expect(escalationHtml).toContain('href="/learn/rti-application-transfer-first-appeal-checklist"');
    expect(escalationHtml).toContain('href="/grievance-department-routing"');
    expect(escalationHtml).toContain('href="/learn/school-midday-meal-tracker"');
    expect(escalationHtml).toContain('https://nalsa.gov.in/');
  });
});
