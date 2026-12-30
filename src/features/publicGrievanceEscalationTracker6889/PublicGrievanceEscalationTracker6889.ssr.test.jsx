import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/time-bound-public-grievance-escalation-appeal-tracker-6889.js';
import PublicGrievanceEscalationTracker6889 from './PublicGrievanceEscalationTracker6889.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #6889 route registration & SSR safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('time-bound-public-grievance-escalation-appeal-tracker-6889');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((d) => d.path);
    const matches = allPaths.filter((p) => p === entry.path);
    expect(matches).toHaveLength(1);
  });

  it('renders cleanly in SSR without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <PublicGrievanceEscalationTracker6889 initialStep="authority" referenceDate="2026-12-30" />
    );
    expect(html).toContain('Time-Bound Public Grievance Escalation and Appeal Tracker');
    expect(html).toContain('not</strong> a government service');
    expect(html).toContain('https://pgportal.gov.in/');
    expect(html).toContain('2026-12-30');
    expect(html).toContain('role="tablist"');
  });
});
