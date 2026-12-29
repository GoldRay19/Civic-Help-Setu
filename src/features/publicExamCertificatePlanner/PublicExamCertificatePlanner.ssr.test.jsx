import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicExamCertificatePlanner from './PublicExamCertificatePlanner.jsx';
import routeDefs from '../../learn/routes/public-exam-certificate-correction-duplicate-planner.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PublicExamCertificatePlanner SSR & route registration', () => {
  it('renders cleanly during SSR with single h1 and informational disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicExamCertificatePlanner />
      </MemoryRouter>,
    );
    expect(html).toContain(
      'Public Examination Certificate Correction &amp; Duplicate Issuance Planner',
    );
    expect(html).toContain('Informational Guidance');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe(
      'public-exam-certificate-correction-duplicate-planner',
    );
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === routeDefs[0].path)).toHaveLength(1);
  });
});
