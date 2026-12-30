import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/municipal-stormwater-asset-inventory-desilting-prioritization.js';
import MunicipalStormwaterDesiltingPrioritization from './MunicipalStormwaterDesiltingPrioritization.jsx';

const ROUTES_DIR = fileURLToPath(new URL('../../learn/routes', import.meta.url));

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <MunicipalStormwaterDesiltingPrioritization {...props} />
    </MemoryRouter>,
  );
}

describe('MunicipalStormwaterDesiltingPrioritization SSR & route discovery (#5794)', () => {
  it('registers a unique slash-free auto-discovered Learn route', () => {
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('municipal-stormwater-asset-inventory-desilting-prioritization');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const routeFiles = fs.readdirSync(ROUTES_DIR).filter((f) => f.endsWith('.js'));
    const matchingFiles = routeFiles.filter((file) => {
      const content = fs.readFileSync(path.join(ROUTES_DIR, file), 'utf8');
      return content.includes(`'${entry.path}'`) || content.includes(`"${entry.path}"`);
    });
    expect(matchingFiles).toEqual([
      'municipal-stormwater-asset-inventory-desilting-prioritization.js',
    ]);
  });

  it('renders single h1, non-government boundaries, prioritization model, and cross-links in SSR', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Municipal Stormwater Asset Inventory');
    expect(html).toContain('not a government portal, live sensor feed, or approval system');
    expect(html).toContain('Participating Departments');
    expect(html).toContain('href="/stormwater-accountability"');
    expect(html).toContain('href="/learn/drainage-catchment-desilting-explorer"');
  });

  it('renders directory, workflow, documents, review, loading, offline, and error states cleanly in SSR', () => {
    expect(renderStatic({ initialTab: 'directory' })).toContain('Accessible Visual Summary of Indexed Records');
    expect(renderStatic({ initialTab: 'directory' })).toContain('Insufficient Data');
    expect(renderStatic({ initialTab: 'workflow' })).toContain('Multi-Step Stormwater Enquiry Preparation Workflow');
    expect(renderStatic({ initialTab: 'documents' })).toContain('Side-by-Side Notice Version Comparison');
    expect(renderStatic({ initialTab: 'documents' })).toContain('Withdrawn');
    expect(renderStatic({ initialTab: 'review' })).toContain('Role-Aware Administrative Review Queue');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading stormwater inventory');
    expect(renderStatic({ simulateOffline: true })).toContain('Offline / Poor Network Detected');
    expect(renderStatic({ simulateLoadError: true })).toContain('Could not load stormwater inventory');
  });
});
