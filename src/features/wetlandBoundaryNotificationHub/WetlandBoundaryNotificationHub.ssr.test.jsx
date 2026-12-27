import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/wetland-boundary-notification-hub.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('WetlandBoundaryNotificationHub route registry & SSR render (#6208)', () => {
  it('registers a unique learn route and renders required safeguards safely', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path),
    );
    expect(allPaths.filter((p) => p === 'wetland-boundary-notification-hub')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('wetland-boundary-notification-hub');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: WetlandBoundaryNotificationHub } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WetlandBoundaryNotificationHub />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Public Wetland Boundary Notification');
    expect(html).toContain('Ashtamudi Wetland');
    expect(html).toContain('Sensitive ecological coordinate safeguard');
    expect(html).toContain('https://www.swak.kerala.gov.in/');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="ftp:');
    expect(html).not.toContain('href="data:');
  });
});
