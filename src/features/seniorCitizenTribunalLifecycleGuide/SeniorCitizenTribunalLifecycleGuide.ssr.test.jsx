import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeDefs from '../../learn/routes/senior-citizen-maintenance-tribunal-lifecycle-guide.js';
import SeniorCitizenTribunalLifecycleGuide from './SeniorCitizenTribunalLifecycleGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('SeniorCitizenTribunalLifecycleGuide SSR & route registry', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs.length).toBe(1);
    const target = routeDefs[0];
    expect(target.path).toBe('senior-citizen-maintenance-tribunal-lifecycle-guide');
    expect(target.path.startsWith('/')).toBe(false);
    expect(typeof target.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((entry) => entry.path);
    const occurrences = allPaths.filter((p) => p === target.path);
    expect(occurrences.length).toBe(1);
  });

  it('renders static markup cleanly during SSR', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SeniorCitizenTribunalLifecycleGuide />
      </MemoryRouter>
    );
    expect(html).toContain('Senior Citizen Maintenance Tribunal Case Lifecycle Guide');
    expect(html).toContain('Independent Informational Platform');
  });
});
