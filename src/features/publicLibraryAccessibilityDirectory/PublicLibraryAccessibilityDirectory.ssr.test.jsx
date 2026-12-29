import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/public-library-accessibility-membership-directory.js';
import PublicLibraryAccessibilityDirectory from './PublicLibraryAccessibilityDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PublicLibraryAccessibilityDirectory SSR & route registration', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const target = routeDefs[0].path;
    expect(target.startsWith('/')).toBe(false);
    expect(target.includes('/')).toBe(false);

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    expect(allPaths.filter((p) => p === target)).toHaveLength(1);
  });

  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicLibraryAccessibilityDirectory />
      </MemoryRouter>
    );
    expect(html).toContain('Public Library Accessibility and Membership Service Directory');
    expect(html).toContain('Independent Informational Platform');
    expect(html).toContain('No live seat counts');
  });
});
