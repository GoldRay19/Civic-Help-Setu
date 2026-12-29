import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeDefs from '../../learn/routes/rti-response-delay-first-appeal-timeline-calculator.js';
import RtiResponseDelayTimelineCalculator from './RtiResponseDelayTimelineCalculator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('RtiResponseDelayTimelineCalculator SSR & route registry (#7507)', () => {
  it('renders safely on the server with one h1, scope boundary, and official provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RtiResponseDelayTimelineCalculator />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('RTI Response Delay and First-Appeal Timeline Calculator');
    expect(html).toContain('Informational Guidance Only');
    expect(html).toContain('https://cic.gov.in/sites/default/files/RTI-Act_English.pdf');
    expect(html).toContain('Rule Version:');
    expect(html).toContain('Source Date:');
    expect(html).toContain('Last Verified:');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders offline notice cleanly during SSR when initialOffline is true', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RtiResponseDelayTimelineCalculator initialOffline />
      </MemoryRouter>,
    );
    expect(html).toContain('[OFFLINE]');
  });

  it('registers a unique, slash-free path with no collisions in src/learn/routes', () => {
    const myPath = routeDefs[0].path;
    expect(myPath).toBe('rti-response-delay-first-appeal-timeline-calculator');
    expect(myPath.startsWith('/')).toBe(false);

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === myPath)).toHaveLength(1);
  });
});
