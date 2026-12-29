import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import GovtExamAccommodationWorkflow from './GovtExamAccommodationWorkflow.jsx';
import routeDefs from '../../learn/routes/government-recruitment-exam-accessibility-accommodation-workflow.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('GovtExamAccommodationWorkflow SSR & route registration', () => {
  it('renders cleanly during SSR with single h1 and informational disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GovtExamAccommodationWorkflow />
      </MemoryRouter>,
    );
    expect(html).toContain('Government Recruitment Exam Accessibility Accommodation Workflow');
    expect(html).toContain('Informational Guidance');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe(
      'government-recruitment-exam-accessibility-accommodation-workflow',
    );
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === routeDefs[0].path)).toHaveLength(1);
  });
});
