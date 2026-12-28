import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MunicipalAbcTransparencyNavigator from './MunicipalAbcTransparencyNavigator.jsx';
import routeDef from '../../learn/routes/municipal-animal-birth-control-transparency-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('MunicipalAbcTransparencyNavigator SSR & route safety', () => {
  it('registers a unique slash-free route with zero collisions in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) => m.default.map((d) => d.path));
    const targetPath = routeDef[0].path;
    expect(targetPath.startsWith('/')).toBe(false);
    expect(allPaths.filter((p) => p === targetPath)).toHaveLength(1);
    expect(typeof routeDef[0].load).toBe('function');
  });

  it('renders cleanly under SSR with single h1, disclaimer, safety notice, and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalAbcTransparencyNavigator />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Municipal Animal Birth Control Programme Transparency Navigator');
    expect(html).toContain('Independent Platform Notice');
    expect(html).toContain('No Untrained Handling');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://awbi.gov.in/');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <MunicipalAbcTransparencyNavigator initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading ABC transparency navigator');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <MunicipalAbcTransparencyNavigator initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching source records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <MunicipalAbcTransparencyNavigator initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display local guide view');
  });
});
