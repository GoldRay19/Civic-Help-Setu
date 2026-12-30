// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/emergency-crop-loss-relief-claim-workflow.js';
import EmergencyCropLossReliefWorkflow from './EmergencyCropLossReliefWorkflow.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #8097 route registry & SSR safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('emergency-crop-loss-relief-claim-workflow');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders cleanly to static markup with one h1, safety warning, and non-promise notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyCropLossReliefWorkflow referenceDate="2026-12-30" />
      </MemoryRouter>,
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('Safety First');
    expect(html).toContain('No eligibility or compensation outcome is guaranteed');
    expect(html).toContain('https://pmfby.gov.in/');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
