import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ApprenticeshipWorkplaceSafetyNavigator from './ApprenticeshipWorkplaceSafetyNavigator.jsx';
import routeEntries from '../../learn/routes/apprenticeship-workplace-safety-complaint-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('SSR & route registration', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeEntries).toHaveLength(1);
    const entry = routeEntries[0];
    expect(entry.path).toBe('apprenticeship-workplace-safety-complaint-navigator');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((d) => d.path)
    );
    const occurrences = allPaths.filter((p) => p === entry.path);
    expect(occurrences).toHaveLength(1);
  });

  it('renders cleanly during SSR with single h1 and informational boundary', () => {
    const html = renderToStaticMarkup(<ApprenticeshipWorkplaceSafetyNavigator />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Informational Guidance Only');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('type="password"');
  });
});
