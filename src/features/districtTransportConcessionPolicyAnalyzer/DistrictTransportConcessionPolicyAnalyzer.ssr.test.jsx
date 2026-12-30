/**
 * @file DistrictTransportConcessionPolicyAnalyzer.ssr.test.jsx
 * @description SSR smoke test and LearnRoutes auto-discovery check (#5621).
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictTransportConcessionPolicyAnalyzer from './DistrictTransportConcessionPolicyAnalyzer.jsx';
import routeEntries from '../../learn/routes/district-public-transport-concession-policy-analyzer.js';

const ROUTES_DIR = path.resolve('src/learn/routes');

describe('DistrictTransportConcessionPolicyAnalyzer SSR & route discovery (#5621)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const files = fs.readdirSync(ROUTES_DIR).filter((name) => name.endsWith('.js'));
    const matching = [];
    for (const file of files) {
      const content = fs.readFileSync(path.join(ROUTES_DIR, file), 'utf8');
      if (/path\s*:\s*['"]district-public-transport-concession-policy-analyzer['"]/.test(content)) {
        matching.push(file);
      }
    }
    expect(matching).toEqual(['district-public-transport-concession-policy-analyzer.js']);
    expect(routeEntries[0].path).toBe('district-public-transport-concession-policy-analyzer');
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with single h1, disclaimers, explicit states, and no unsafe HTML', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictTransportConcessionPolicyAnalyzer />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Non-Government Reference Guide');
    expect(html).toContain('Important Scope Boundary');
    expect(html).toContain('does NOT decide legal rights');
    expect(html).not.toContain('dangerouslySetInnerHTML');

    const timelineHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictTransportConcessionPolicyAnalyzer initialTab="timeline" />
      </MemoryRouter>,
    );
    expect(timelineHtml).toContain('Conflicting');
    expect(timelineHtml).toContain('Stale (&gt;180d)');
    expect(timelineHtml).toContain('Unavailable');
    expect(timelineHtml).toContain('Withdrawn');
  });
});
