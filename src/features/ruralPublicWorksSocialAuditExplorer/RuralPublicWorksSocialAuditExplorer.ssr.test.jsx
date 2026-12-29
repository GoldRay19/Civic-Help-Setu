import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RuralPublicWorksSocialAuditExplorer from './RuralPublicWorksSocialAuditExplorer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <RuralPublicWorksSocialAuditExplorer {...props} />
    </MemoryRouter>,
  );
}

describe('RuralPublicWorksSocialAuditExplorer SSR & route discovery (#7494)', () => {
  it('registers its auto-discovered route under LearnRoutes with zero App.jsx edits', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const match = defs.find(
      (d) => d.path === 'rural-public-works-social-audit-document-explorer',
    );
    expect(match).toBeTruthy();
    expect(typeof match.load).toBe('function');
  });

  it('renders valid static markup with single h1, disclaimers, provenance, and official HTTPS links', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Rural Public Works Social Audit Document Explorer');
    expect(html).toContain('Not a Government Portal, Audit Finding, or Legal Determination');
    expect(html).toContain('Safety &amp; Anti-Retaliation Reminder');
    expect(html).toContain('Illustrative Sample (Not a Live Record)');
    expect(html).toContain('https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng');
    expect(html).toContain('Rule version:');
  });

  it('renders all freshness statuses in sources tab and safe offline/loading/error states', () => {
    const sourcesHtml = renderStatic({ initialTab: 'sources' });
    expect(sourcesHtml).toContain('Verified &amp; Current');
    expect(sourcesHtml).toContain('Aging (91-180 days)');
    expect(sourcesHtml).toContain('Stale (&gt;180 days)');
    expect(sourcesHtml).toContain('Incomplete Metadata');
    expect(sourcesHtml).toContain('Conflicting Records');
    expect(sourcesHtml).toContain('Record Unavailable');

    expect(renderStatic({ simulateOffline: true })).toContain('You are currently offline');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading rural public works social audit explorer');
    expect(renderStatic({ simulateLoadError: true })).toContain('Could not load social audit document catalog');

    const escalationHtml = renderStatic({ initialTab: 'escalation' });
    expect(escalationHtml).toContain('href="/learn/social-audit-finding-follow-up-corrective-action-register"');
    expect(escalationHtml).toContain('href="/learn/rti-application-transfer-first-appeal-checklist"');
    expect(escalationHtml).toContain('href="/grievance-department-routing"');
    expect(escalationHtml).toContain('https://nalsa.gov.in/');
  });
});
