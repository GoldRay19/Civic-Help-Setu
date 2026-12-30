// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/suspected-gas-leak-reporting-navigator.js';
import SuspectedGasLeakReportingNavigator from './SuspectedGasLeakReportingNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #8034 route registry and SSR safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('suspected-gas-leak-reporting-navigator');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders cleanly on the server both standalone and inside MemoryRouter', () => {
    const standaloneHtml = renderToStaticMarkup(
      <SuspectedGasLeakReportingNavigator referenceDate="2026-12-30" />
    );
    expect((standaloneHtml.match(/<h1\b/g) || []).length).toBe(1);
    expect(standaloneHtml).toContain('tel:112');
    expect(standaloneHtml).toContain('tel:1906');
    expect(standaloneHtml).toContain('https://112.gov.in/');
    expect(standaloneHtml).toContain('https://www.pmuy.gov.in/');
    expect(standaloneHtml).not.toContain('dangerouslySetInnerHTML');

    const routedHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/suspected-gas-leak-reporting-navigator']}>
        <SuspectedGasLeakReportingNavigator referenceDate="2026-12-30" />
      </MemoryRouter>
    );
    expect((routedHtml.match(/<h1\b/g) || []).length).toBe(1);
    expect(routedHtml).toContain('href="/learn"');
  });
});
