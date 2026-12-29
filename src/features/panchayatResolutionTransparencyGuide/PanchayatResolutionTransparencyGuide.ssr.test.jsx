import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PanchayatResolutionTransparencyGuide from './PanchayatResolutionTransparencyGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <PanchayatResolutionTransparencyGuide {...props} />
    </MemoryRouter>,
  );
}

describe('PanchayatResolutionTransparencyGuide SSR safety & route discovery (#7495)', () => {
  it('registers its conflict-free auto-discovered route under LearnRoutes', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const match = defs.find(
      (d) => d.path === 'panchayat-resolution-development-work-transparency-guide',
    );
    expect(match).toBeTruthy();
    expect(typeof match.load).toBe('function');
  });

  it('renders valid static markup with single h1, disclaimers, and official HTTPS links', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Panchayat Resolution and Local Development Work Transparency Portal Guide');
    expect(html).toContain('Not an Official Government Portal, Audit Verdict, or Filing Service');
    expect(html).toContain('Safety &amp; Privacy Reminder');
    expect(html).toContain('https://egramswaraj.gov.in/');
    expect(html).toContain('Rule version:');
  });

  it('renders sources tab showing stale, incomplete, conflicting, and unavailable states', () => {
    const html = renderStatic({ initialTab: 'sources' });
    expect(html).toContain('Stale (&gt;180 days)');
    expect(html).toContain('Incomplete');
    expect(html).toContain('Conflicting');
    expect(html).toContain('Unavailable');
    expect(html).toContain('Review Overdue');
  });

  it('renders offline, loading, error, tracker separation, and verified cross-links safely in SSR', () => {
    expect(renderStatic({ simulateOffline: true })).toContain('You are currently offline');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading Panchayat transparency guide');
    expect(renderStatic({ simulateLoadError: true })).toContain('Could not load Panchayat transparency catalog');

    const trackerHtml = renderStatic({ initialTab: 'tracker' });
    expect(trackerHtml).toContain('Stream A · Official Portal / Register References');
    expect(trackerHtml).toContain('Stream B · Unverified Community Reports (Kept Separate)');
    expect(trackerHtml).toContain('Source Correction Report Draft');

    const escHtml = renderStatic({ initialTab: 'escalation' });
    expect(escHtml).toContain('href="/learn/social-audit-finding-follow-up-corrective-action-register"');
    expect(escHtml).toContain('href="/learn/municipal-budget-ward-works-expenditure-tracking-explorer"');
    expect(escHtml).toContain('href="/learn/rti-application-transfer-first-appeal-checklist"');
    expect(escHtml).toContain('https://nalsa.gov.in/');
  });
});
