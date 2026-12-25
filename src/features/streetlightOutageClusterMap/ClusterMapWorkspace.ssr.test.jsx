import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ClusterMapWorkspace from './ClusterMapWorkspace.jsx';
import routeDef from '../../learn/routes/streetlight-outage-cluster-map.js';

describe('ClusterMapWorkspace SSR & route registration (#5463)', () => {
  it('registers a valid learn route with unique relative path and lazy loader', () => {
    expect(routeDef).toHaveLength(1);
    expect(routeDef[0].path).toBe('streetlight-outage-cluster-map');
    expect(routeDef[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDef[0].load).toBe('function');
  });

  it('renders ready state with single h1, verified official URLs, trust layers, and authority notice', () => {
    const html = renderToStaticMarkup(<ClusterMapWorkspace />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Municipal Streetlight Outage Cluster');
    expect(html).toContain('https://mohua.gov.in/');
    expect(html).toContain('Conflicting');
    expect(html).toContain('Stale');
    expect(html).toContain('Official Source Layer');
    expect(html).toContain('competent municipal authority');
    expect(html).toContain('Skip to monitoring map content');
    expect(html).toContain('role="tablist"');
  });

  it('renders loading, error, and unavailable-source states accessibly', () => {
    const loading = renderToStaticMarkup(<ClusterMapWorkspace initialLoadState="loading" />);
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain('Loading streetlight monitoring data');

    const error = renderToStaticMarkup(
      <ClusterMapWorkspace initialLoadState="error" initialError="Catalog endpoint offline." />
    );
    expect(error).toContain('role="alert"');
    expect(error).toContain('Catalog endpoint offline.');

    const unavailable = renderToStaticMarkup(<ClusterMapWorkspace sourceUnavailable />);
    expect(unavailable).toContain('Unavailable official source detected');
  });
});
