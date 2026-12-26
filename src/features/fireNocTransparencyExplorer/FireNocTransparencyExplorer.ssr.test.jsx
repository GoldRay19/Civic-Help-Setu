import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LearnIndex } from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/public-building-fire-noc-explorer.js';

const allRouteFiles = import.meta.glob('../../learn/routes/*.js', { eager: true });
const allRouteDefs = Object.values(allRouteFiles).flatMap((m) => m.default || []);

describe('FireNocTransparencyExplorer route & SSR render (#5495)', () => {
  it('registers a unique learn route and appears on the LearnIndex page', () => {
    const paths = allRouteDefs.map((d) => d.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toContain('public-building-fire-noc-explorer');

    const indexHtml = renderToStaticMarkup(
      <MemoryRouter>
        <LearnIndex items={allRouteDefs.filter((d) => d.title)} />
      </MemoryRouter>,
    );
    expect(indexHtml).toContain('href="/learn/public-building-fire-noc-explorer"');
  });

  it('registers a valid learn route and renders required disclosures, emergency instructions, and five record stages', async () => {
    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('public-building-fire-noc-explorer');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: Explorer } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Explorer />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('112 (National Emergency)');
    expect(html).toContain('101 (Fire &amp; Rescue Services)');
    expect(html).toContain('never declare a building physically safe or unsafe');
    expect(html).toContain('NOT_DETERMINED_BY_PORTAL');
    expect(html).toContain('Demonstration fixtures only — not public building records.');
    expect(html).toContain('Ward 14 Municipal Mercantile Complex');
    expect(html).toContain('Kempegowda Regional Bus Terminal');
    expect(html).toContain('Metro Link Mixed-Use Civic Plaza');
    expect(html).not.toContain('href="javascript:');
  });
});
