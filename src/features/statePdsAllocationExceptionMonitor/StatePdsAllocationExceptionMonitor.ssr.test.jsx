import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/state-pds-ration-stock-allocation-fps-exception-monitor.js';
import StatePdsAllocationExceptionMonitor from './StatePdsAllocationExceptionMonitor.jsx';

const ROUTES_DIR = fileURLToPath(new URL('../../learn/routes', import.meta.url));

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <StatePdsAllocationExceptionMonitor {...props} />
    </MemoryRouter>,
  );
}

describe('StatePdsAllocationExceptionMonitor SSR & route discovery (#5801)', () => {
  it('registers a unique slash-free auto-discovered Learn route', () => {
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('state-pds-ration-stock-allocation-fps-exception-monitor');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const routeFiles = fs.readdirSync(ROUTES_DIR).filter((f) => f.endsWith('.js'));
    const matchingFiles = routeFiles.filter((file) => {
      const content = fs.readFileSync(path.join(ROUTES_DIR, file), 'utf8');
      return content.includes(`'${entry.path}'`) || content.includes(`"${entry.path}"`);
    });
    expect(matchingFiles).toEqual(['state-pds-ration-stock-allocation-fps-exception-monitor.js']);
  });

  it('renders single h1, non-government disclaimers, departments, and cross-links safely in SSR', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('State PDS Ration Stock Allocation');
    expect(html).toContain('not a government portal or live stock feed');
    expect(html).toContain('Participating Departments');
    expect(html).toContain('href="/pds-shops"');
    expect(html).toContain('href="/learn/public-distribution-stock-disclosure-entitlement-anomaly-review"');
  });

  it('renders directory, workflow, documents, review, loading, offline, and error states cleanly in SSR', () => {
    expect(renderStatic({ initialTab: 'directory' })).toContain('Accessible Visual Summary of Indexed Records');
    expect(renderStatic({ initialTab: 'directory' })).toContain('Conflicting Notices');
    expect(renderStatic({ initialTab: 'workflow' })).toContain('Multi-Step FPS Exception Preparation Workflow');
    expect(renderStatic({ initialTab: 'documents' })).toContain('Side-by-Side Notice Version Comparison');
    expect(renderStatic({ initialTab: 'documents' })).toContain('Withdrawn');
    expect(renderStatic({ initialTab: 'review' })).toContain('Role-Aware Administrative Review Queue');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading PDS monitor catalog');
    expect(renderStatic({ simulateOffline: true })).toContain('Offline / Poor Network');
    expect(renderStatic({ simulateLoadError: true })).toContain('Could not load PDS monitor data');
  });
});
