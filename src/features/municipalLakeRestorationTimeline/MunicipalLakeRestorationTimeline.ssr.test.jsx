import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/municipal-lake-restoration-timeline.js';
import MunicipalLakeRestorationTimeline from './MunicipalLakeRestorationTimeline.jsx';
import { createInitialLakeDataset } from './dataset.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('MunicipalLakeRestorationTimeline SSR & LearnRoutes auto-discovery (#5626)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter((p) => p === 'municipal-lake-restoration-timeline');
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with single H1, explicit alerts, and non-certification disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalLakeRestorationTimeline initialDataset={createInitialLakeDataset()} />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Conflicting Official Records');
    expect(html).toContain('Stale Data Visible');
    expect(html).toContain('Unavailable or Missing Provenance');
    expect(html).toContain('does NOT independently certify ecological recovery');
  });
});
