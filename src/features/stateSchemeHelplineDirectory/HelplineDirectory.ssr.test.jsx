import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/state-scheme-helpline-directory.js';
import HelplineDirectory from './HelplineDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('HelplineDirectory SSR & route uniqueness (#5642)', () => {
  it('renders cleanly under SSR with exactly one h1 and zero window crashes', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HelplineDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('State Government Scheme Helpline Quality');
    expect(html).toContain('no official accreditation');
    expect(html).toContain('official only');
  });

  it('does not collide with any other path in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const targetPath = routeDefs[0].path;
    const matches = allPaths.filter((p) => p === targetPath);
    expect(matches).toHaveLength(1);
  });
});
