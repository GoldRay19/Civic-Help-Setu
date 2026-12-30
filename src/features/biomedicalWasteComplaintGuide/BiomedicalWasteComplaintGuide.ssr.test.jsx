import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import BiomedicalWasteComplaintGuide from './BiomedicalWasteComplaintGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <BiomedicalWasteComplaintGuide {...props} />
    </MemoryRouter>,
  );
}

describe('BiomedicalWasteComplaintGuide SSR safety & route discovery (#7822)', () => {
  it('registers its conflict-free auto-discovered route under LearnRoutes', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const match = defs.find(
      (d) => d.path === 'biomedical-waste-complaint-compliance-guide',
    );
    expect(match).toBeTruthy();
    expect(typeof match.load).toBe('function');
  });

  it('renders valid static markup with single h1, disclaimers, safety warning, and official HTTPS link', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Biomedical Waste Facility Complaint and Compliance Information Guide');
    expect(html).toContain('Independent Informational Platform');
    expect(html).toContain('Immediate Safety &amp; Patient-Privacy Warning');
    expect(html).toContain('https://www.mpcb.gov.in/');
  });

  it('renders offline, loading, error, sources, and escalation cross-links safely in SSR', () => {
    expect(renderStatic({ simulateOffline: true })).toContain('[OFFLINE]');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading biomedical waste guide');
    expect(renderStatic({ simulateLoadError: true })).toContain('Could not load biomedical waste guide');

    const sourcesHtml = renderStatic({ initialTab: 'sources' });
    expect(sourcesHtml).toContain('[OUTDATED]');
    expect(sourcesHtml).toContain('[CONFLICT]');
    expect(sourcesHtml).toContain('[INCOMPLETE]');
    expect(sourcesHtml).toContain('[UNAVAILABLE]');

    const escalationHtml = renderStatic({ initialTab: 'escalation' });
    expect(escalationHtml).toContain('href="/biomedical-waste-authorisation"');
    expect(escalationHtml).toContain('href="/learn/workspaces/biomedical-waste-facility-explorer"');
    expect(escalationHtml).toContain('href="/learn/rti-application-transfer-first-appeal-checklist"');
    expect(escalationHtml).toContain('href="/grievance-department-routing"');
  });
});
