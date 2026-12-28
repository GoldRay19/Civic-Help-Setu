import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/fire-safety-certificate-verification-complaint-guide.js';
import FireSafetyVerificationComplaintGuide from './FireSafetyVerificationComplaintGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('fire safety verification & complaint guide route & SSR', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('fire-safety-certificate-verification-complaint-guide');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((r) => r.path),
    );
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders clean SSR markup with single H1, scope disclaimer, and emergency reminder', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <FireSafetyVerificationComplaintGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Fire Safety Certificate Verification and Building Inspection Complaint Guide');
    expect(html).toContain('NOT a government service');
    expect(html).toContain('101');
    expect(html).toContain('112');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
