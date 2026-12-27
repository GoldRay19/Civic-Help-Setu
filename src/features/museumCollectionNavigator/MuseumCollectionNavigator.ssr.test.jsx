import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/government-museum-collection-access-navigator.js';
import MuseumCollectionNavigator from './MuseumCollectionNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('MuseumCollectionNavigator SSR & route registration (#6213)', () => {
  it('registers a unique learn route and renders static markup safely without browser globals', () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path)
    );
    expect(
      allPaths.filter((p) => p === 'government-museum-collection-access-navigator')
    ).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);
    expect(route).toHaveLength(1);
    expect(route[0].path.startsWith('/')).toBe(false);

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MuseumCollectionNavigator />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Official sources vs. editorial guidance');
    expect(html).toContain('National Museum, New Delhi');
    expect(html).toContain('Government Museum, Chennai');
    expect(html).toContain('National Archives of India (NAI)');
    expect(html).not.toContain('href="javascript:');
  });
});
