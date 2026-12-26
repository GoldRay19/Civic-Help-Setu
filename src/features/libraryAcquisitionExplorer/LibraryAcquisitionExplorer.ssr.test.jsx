import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import LibraryAcquisitionExplorer from './LibraryAcquisitionExplorer.jsx';
import routeDefs from '../../learn/routes/public-library-acquisition-explorer.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('LibraryAcquisitionExplorer SSR and route registration', () => {
  it('renders cleanly during SSR with single h1 and scope disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LibraryAcquisitionExplorer />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public District Public Library');
    expect(html).toContain('zero personal reading history');
    expect(html).toContain('official accreditation');
  });

  it('registers a unique, non-leading-slash route path in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('public-library-acquisition-explorer');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });
});
