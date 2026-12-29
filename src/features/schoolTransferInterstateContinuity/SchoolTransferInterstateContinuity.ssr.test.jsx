import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeEntries from '../../learn/routes/school-transfer-interstate-continuity.js';
import Workspace from './Workspace.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('schoolTransferInterstateContinuity SSR & route registration', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(<Workspace />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Government School Transfer and Inter-State Student Record Continuity');
    expect(html).toContain('information and navigation aid only');
    expect(html).toContain('Session-only memory');
  });

  it('registers a unique auto-discovered learn route', () => {
    expect(Array.isArray(routeEntries)).toBe(true);
    expect(routeEntries).toHaveLength(1);
    expect(routeEntries[0].path).toBe('school-transfer-interstate-continuity');
    expect(typeof routeEntries[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter((p) => p === 'school-transfer-interstate-continuity');
    expect(matching).toHaveLength(1);
  });
});
