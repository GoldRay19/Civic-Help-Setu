import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CivicContentOwnershipWorkflow from './CivicContentOwnershipWorkflow.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <CivicContentOwnershipWorkflow {...props} />
    </MemoryRouter>,
  );
}

describe('CivicContentOwnershipWorkflow SSR safety & route discovery (#7509)', () => {
  it('auto-registers a unique route under LearnRoutes without editing App.jsx', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const matches = defs.filter(
      (d) => d.path === 'civic-service-content-ownership-publishing-workflow',
    );
    expect(matches.length).toBe(1);
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders single h1, non-official disclaimers, official HTTPS links, dates, and uncertainty states', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Civic Service Content Ownership &amp; Multi-Review Publishing Workflow');
    expect(html).toContain('Informational Guidance Only — Not an Official Decision or Submission');
    expect(html).toContain('https://pgportal.gov.in/');
    expect(html).toContain('https://nfsa.gov.in/');
    expect(html).toContain('Source Aging (&gt;90d)');
    expect(html).toContain('Conflicting Sources');
    expect(html).toContain('Stale (&gt;180d)');
    expect(html).toContain('Dates Incomplete');
  });

  it('renders offline, loading, error, policy, history, and intake tabs safely in SSR', () => {
    expect(renderStatic({ simulateOffline: true })).toContain('You are currently offline');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading content ownership workflow');
    expect(renderStatic({ simulateLoadError: true })).toContain('Could not load content ownership workflow');

    const policyHtml = renderStatic({ initialTab: 'policy' });
    expect(policyHtml).toContain('RACI Authority Matrix');
    expect(policyHtml).toContain('Jurisdiction-Specific Configuration Profiles');
    expect(policyHtml).toContain('href="/provenance"');
    expect(policyHtml).toContain('href="/public-notice-translation-review"');

    const historyHtml = renderStatic({ initialTab: 'history' });
    expect(historyHtml).toContain('Append-Only Governance Audit Trail');

    const intakeHtml = renderStatic({ initialTab: 'intake' });
    expect(intakeHtml).toContain('Privacy-by-Design Rules');
    expect(intakeHtml).toContain('Source / Ownership Correction Draft');
  });
});
