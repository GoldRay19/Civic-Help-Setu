// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import LandRecordMutationWorkflowNavigator from './LandRecordMutationWorkflowNavigator.jsx';
import routeDefs from '../../learn/routes/land-record-mutation-inheritance-appeal-workflow-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('LandRecordMutationWorkflowNavigator SSR & route registration', () => {
  it('renders cleanly on the server without window/localStorage access', () => {
    const html = renderToStaticMarkup(<LandRecordMutationWorkflowNavigator />);
    expect(html).toContain('Land Record Mutation, Inheritance');
    expect(html).toContain('does NOT submit, approve, certify');
    expect(html).toContain('lmwn-tablist');
  });

  it('registers a unique, slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('land-record-mutation-inheritance-appeal-workflow-navigator');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(entry.path.includes('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((r) => r.path)
    );
    const matches = allPaths.filter((p) => p === entry.path);
    expect(matches).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);
  });
});
