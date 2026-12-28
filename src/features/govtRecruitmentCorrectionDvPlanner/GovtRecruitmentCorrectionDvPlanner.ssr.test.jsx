import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import GovtRecruitmentCorrectionDvPlanner from './GovtRecruitmentCorrectionDvPlanner.jsx';
import routeDefs from '../../learn/routes/government-recruitment-application-correction-document-verification-planner.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('GovtRecruitmentCorrectionDvPlanner SSR & route registration', () => {
  it('renders cleanly during SSR with zero window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GovtRecruitmentCorrectionDvPlanner />
      </MemoryRouter>
    );
    expect(html).toContain('Government Recruitment Application Correction');
    expect(html).toContain('Information &amp; Navigation Aid Only');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe(
      'government-recruitment-application-correction-document-verification-planner'
    );
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    const occurrences = allPaths.filter((p) => p === routeDefs[0].path);
    expect(occurrences).toHaveLength(1);
  });
});
