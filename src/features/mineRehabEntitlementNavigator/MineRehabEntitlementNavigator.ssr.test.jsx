import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/mine-rehab-entitlement-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('MineRehabEntitlementNavigator route registry & SSR render (#6211)', () => {
  it('registers a unique learn route and renders required disclosures and safe links', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path),
    );
    expect(allPaths.filter((p) => p === 'mine-rehab-entitlement-navigator')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('mine-rehab-entitlement-navigator');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: MineRehabEntitlementNavigator } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MineRehabEntitlementNavigator />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Not legal advice or an individual entitlement determination');
    expect(html).toContain('Privacy safeguard: No identity documents or case files');
    expect(html).toContain('https://dolr.gov.in/');
    expect(html).toContain('2026-12-27');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="http://');
    expect(html).not.toContain('href="ftp:');
    expect(html).not.toContain('href="data:');
  });
});
