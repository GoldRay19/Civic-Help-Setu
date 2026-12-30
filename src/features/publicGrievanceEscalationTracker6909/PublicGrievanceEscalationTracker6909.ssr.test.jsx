import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/time-bound-public-grievance-escalation-appeal-tracker-6909.js';
import PublicGrievanceEscalationTracker6909 from './PublicGrievanceEscalationTracker6909.jsx';

describe('PublicGrievanceEscalationTracker6909 SSR & route entry', () => {
  it('exposes a valid auto-discovered Learn route entry for #6909', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('time-bound-public-grievance-escalation-appeal-tracker-6909');
    expect(entry.title).toContain('#6909');
    expect(typeof entry.load).toBe('function');
  });

  it('renders valid static HTML without browser globals', () => {
    const html = renderToStaticMarkup(<PublicGrievanceEscalationTracker6909 />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Time-Bound Public Grievance Escalation and Appeal Tracker');
    expect(html).toContain('Issue #6909');
    expect(html).toContain('<strong>not</strong> a government service');
    expect(html).toContain('role="tablist"');
  });
});
