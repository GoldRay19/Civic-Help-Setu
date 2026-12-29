import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/child-protection-service-referral.js';
import Workspace from './Workspace.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('ChildProtectionServiceReferral SSR & route registry safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('child-protection-service-referral');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((entry) => entry.path);
    const matches = allPaths.filter((p) => p === 'child-protection-service-referral');
    expect(matches).toHaveLength(1);
  });

  it('renders standalone markup with one h1, official link, and storage disclosure without browser globals', () => {
    const html = renderToStaticMarkup(<Workspace referenceDate="2026-12-29" />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Child Protection Service Referral and Case-Safe Follow-Up Directory');
    expect(html).toContain('not</strong> a government');
    expect(html).toContain('https://missionvatsalya.wcd.gov.in/');
    expect(html).toContain('Storage disclosure');
    expect(html).toContain('JJ Act Section 74');
  });

  it('demotes hero heading to h2 when embedded in InternationalSupportHub', () => {
    const html = renderToStaticMarkup(<Workspace embedded referenceDate="2026-12-29" />);
    expect((html.match(/<h1/g) || []).length).toBe(0);
    expect(html).toContain('<h2');
  });
});
