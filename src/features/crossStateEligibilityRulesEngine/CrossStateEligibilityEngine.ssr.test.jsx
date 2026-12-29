import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CrossStateEligibilityEngine from './CrossStateEligibilityEngine.jsx';
import routeDefs from '../../learn/routes/cross-state-civic-service-eligibility-rules-engine.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('CrossStateEligibilityEngine SSR & LearnRoutes registration', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const targetPath = routeDefs[0].path;
    expect(targetPath.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((m) => m.default || [])
      .map((d) => d.path);
    const matches = allPaths.filter((p) => p === targetPath);
    expect(matches).toHaveLength(1);
  });

  it('renders cleanly under SSR with single h1, safeguards, and ready state', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CrossStateEligibilityEngine />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Cross-State Civic Service Eligibility Rules');
    expect(html).toContain('independent informational platform');
    expect(html).toContain('NO live integration');
    expect(html).toContain('Ready to evaluate');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <CrossStateEligibilityEngine initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading eligibility rules catalog');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <CrossStateEligibilityEngine initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No civic service rule sets available');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <CrossStateEligibilityEngine initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to load or evaluate rules view');
  });
});
