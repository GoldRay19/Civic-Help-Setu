import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/integrated-scheme-convergence-eligibility-pathway-planner-6908.js';
import SchemeConvergencePathwayPlanner6908 from './SchemeConvergencePathwayPlanner6908.jsx';

const allRouteSources = import.meta.glob('../../learn/routes/*.js', {
  eager: true,
  query: '?raw',
  import: 'default',
});

describe('Issue #6908 route registration & SSR safety', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('integrated-scheme-convergence-eligibility-pathway-planner-6908');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const matchingFiles = Object.entries(allRouteSources)
      .filter(([, source]) =>
        new RegExp(`path:\\s*['"]${entry.path}['"]`).test(String(source))
      )
      .map(([filePath]) => filePath);
    expect(matchingFiles).toHaveLength(1);
    expect(matchingFiles[0]).toContain(
      'integrated-scheme-convergence-eligibility-pathway-planner-6908.js'
    );
  });

  it('renders cleanly in SSR without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <SchemeConvergencePathwayPlanner6908
        initialStep="convergence"
        referenceDate="2026-12-30"
      />
    );
    expect(html).toContain('Integrated Government Scheme Convergence and Eligibility Pathway Planner');
    expect(html).toContain('Information and navigation aid only');
    expect(html).toContain('https://pmjay.gov.in/');
    expect(html).toContain('2026-12-22');
    expect(html).toContain('Fresh (8d old)');
    expect(html).toContain('role="tablist"');

    const sourcesHtml = renderToStaticMarkup(
      <SchemeConvergencePathwayPlanner6908
        initialStep="sources"
        referenceDate="2026-12-30"
      />
    );
    expect(sourcesHtml).toContain('2026-12-30');
  });
});
