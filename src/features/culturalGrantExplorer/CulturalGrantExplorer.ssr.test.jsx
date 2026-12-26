import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CulturalGrantExplorer from './CulturalGrantExplorer.jsx';
import routes from '../../learn/routes/cultural-grant-evaluation-award-explorer.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('CulturalGrantExplorer SSR & route registration', () => {
  it('renders cleanly under SSR with exactly one h1 and no browser globals needed', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CulturalGrantExplorer />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public State Cultural Grant Evaluation Criteria');
    expect(html).toContain('NO official certification');
  });

  it('registers a unique auto-discovered /learn route with a valid lazy loader', () => {
    expect(routes).toHaveLength(1);
    const [route] = routes;
    expect(route.path).toBe('cultural-grant-evaluation-award-explorer');
    expect(typeof route.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    const matches = allPaths.filter((p) => p === route.path);
    expect(matches).toHaveLength(1);
  });
});
