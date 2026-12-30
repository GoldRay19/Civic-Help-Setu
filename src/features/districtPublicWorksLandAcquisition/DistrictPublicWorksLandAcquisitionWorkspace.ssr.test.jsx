import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/district-public-works-land-acquisition-compensation-workspace.js';
import DistrictPublicWorksLandAcquisitionWorkspace from './DistrictPublicWorksLandAcquisitionWorkspace.jsx';

const ROUTES_DIR = fileURLToPath(new URL('../../learn/routes', import.meta.url));

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <DistrictPublicWorksLandAcquisitionWorkspace {...props} />
    </MemoryRouter>,
  );
}

describe('DistrictPublicWorksLandAcquisitionWorkspace SSR & route discovery (#5619)', () => {
  it('registers a unique slash-free auto-discovered Learn route', () => {
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('district-public-works-land-acquisition-compensation-workspace');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const routeFiles = fs.readdirSync(ROUTES_DIR).filter((f) => f.endsWith('.js'));
    const matching = routeFiles.filter((file) => {
      const content = fs.readFileSync(path.join(ROUTES_DIR, file), 'utf8');
      return content.includes(`'${entry.path}'`) || content.includes(`"${entry.path}"`);
    });
    expect(matching).toEqual([
      'district-public-works-land-acquisition-compensation-workspace.js',
    ]);
  });

  it('renders single h1, explicit states, non-calculation disclaimer, and cross-links in SSR', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('District Public Works Land Acquisition Compensation Record Navigation Workspace');
    expect(html).toContain('No compensation amount is calculated as legally due');
    expect(html).toContain('Conflicting');
    expect(html).toContain('Stale');
    expect(html).toContain('Unavailable');
    expect(html).toContain('Superseded');
    expect(html).toContain('Withdrawn');
    expect(html).toContain('href="/learn/land-acquisition-planner"');
  });

  it('renders all tabs, offline notice, loading state, and error state cleanly in SSR', () => {
    expect(renderStatic({ initialTab: 'timeline' })).toContain('Searchable Timeline');
    expect(renderStatic({ initialTab: 'compare' })).toContain('Source Ingestion Validator');
    expect(renderStatic({ initialTab: 'bundle' })).toContain('Exportable Evidence Bundle');
    expect(renderStatic({ initialTab: 'editorial' })).toContain('Human Editorial Review Queue');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading acquisition record workspace');
    expect(renderStatic({ simulateOffline: true })).toContain('Offline / Low-Bandwidth Notice');
    expect(renderStatic({ simulateLoadError: true })).toContain('Could not load acquisition navigation records');
  });
});
