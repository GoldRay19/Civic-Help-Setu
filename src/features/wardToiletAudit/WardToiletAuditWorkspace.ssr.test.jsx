import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/ward-toilet-water-maintenance-audit.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('WardToiletAuditWorkspace route registry & SSR (#6090)', () => {
  it('registers a unique auto-discovered learn route and renders safely via SSR', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path)
    );
    expect(allPaths.filter((p) => p === 'ward-toilet-water-maintenance-audit')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: Workspace } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Workspace />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('data-source-record="true"');
    expect(html).toContain('https://sbmurban.org/');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="data:');
  });

  it('renders every tab and supported language cleanly via SSR', async () => {
    const { default: Workspace } = await route[0].load();

    for (const tab of ['directory', 'checklist', 'report', 'review', 'summary']) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <Workspace initialTab={tab} />
        </MemoryRouter>
      );
      expect(html).toContain(`id="wta-panel-${tab}"`);
    }

    for (const lang of ['en', 'hi', 'bn', 'ta']) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <Workspace initialLang={lang} />
        </MemoryRouter>
      );
      expect((html.match(/<h1/g) || []).length).toBe(1);
    }
  });
});
