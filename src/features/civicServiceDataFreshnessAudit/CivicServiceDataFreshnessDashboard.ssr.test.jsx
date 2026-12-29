import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CivicServiceDataFreshnessDashboard from './CivicServiceDataFreshnessDashboard.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <CivicServiceDataFreshnessDashboard {...props} />
    </MemoryRouter>,
  );
}

describe('CivicServiceDataFreshnessDashboard SSR safety & route discovery (#7338)', () => {
  it('registers its conflict-free auto-discovered route under LearnRoutes', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const match = defs.find(
      (d) => d.path === 'civic-service-data-freshness-official-source-audit-dashboard',
    );
    expect(match).toBeTruthy();
    expect(typeof match.load).toBe('function');
  });

  it('renders valid static markup with single h1, disclaimers, and no live-status claim', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Civic Service Data Freshness and Official Source Audit Dashboard');
    expect(html).toContain('Independent Informational Platform');
    expect(html).toContain('Inactive (recorded snapshots only)');
    expect(html).toContain('Rule version:');
  });

  it('renders conflicts, snapshots, sources, loading, error, and offline tabs safely in SSR', () => {
    const conflictsHtml = renderStatic({ initialTab: 'conflicts' });
    expect(conflictsHtml).toContain('Conflicting official details');
    expect(conflictsHtml).toContain('Broken link');
    expect(conflictsHtml).toContain('https://dssp.karnataka.gov.in/legacy/old-age-pension-2023.pdf');

    const snapshotsHtml = renderStatic({ initialTab: 'snapshots' });
    expect(snapshotsHtml).toContain('Evidence snapshots');
    expect(snapshotsHtml).toContain('sample-sha256:8f41c2d9');

    const sourcesHtml = renderStatic({ initialTab: 'sources' });
    expect(sourcesHtml).toContain('Official source directory');
    expect(sourcesHtml).toContain('href="/learn/rti-application-transfer-first-appeal-checklist"');

    expect(renderStatic({ simulateOffline: true })).toContain('You are currently offline');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading freshness audit workspace');
    expect(renderStatic({ simulateLoadError: true })).toContain('Unable to load freshness audit catalog');
  });
});
