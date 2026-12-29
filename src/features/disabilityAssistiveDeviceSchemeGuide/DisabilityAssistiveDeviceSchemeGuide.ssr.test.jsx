import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DisabilityAssistiveDeviceSchemeGuide from './DisabilityAssistiveDeviceSchemeGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <DisabilityAssistiveDeviceSchemeGuide {...props} />
    </MemoryRouter>
  );
}

describe('DisabilityAssistiveDeviceSchemeGuide SSR & route registration (#7294)', () => {
  it('registers its conflict-free auto-discovered route under LearnRoutes', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const match = defs.find((d) => d.path === 'disability-assistive-device-scheme-guide');
    expect(match).toBeTruthy();
    expect(typeof match.load).toBe('function');
  });

  it('renders valid static markup with single h1, disclaimers, and official links', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Disability Assistive Device Scheme Assessment and Distribution Guide');
    expect(html).toContain('Independent Informational Platform');
    expect(html).toContain('Non-Medical Guidance Only');
    expect(html).toContain('https://adip.depwd.gov.in/');
    expect(html).toContain('Rule version:');
  });

  it('renders sources, maintenance, repair, loading, error, and offline views safely in SSR', () => {
    const sourcesHtml = renderStatic({ initialTab: 'sources' });
    expect(sourcesHtml).toContain('Expired / Continuation review due');
    expect(sourcesHtml).toContain('Stale (&gt;180 days)');
    expect(sourcesHtml).toContain('Conflicting');
    expect(sourcesHtml).toContain('Unavailable');
    expect(sourcesHtml).toContain('Incomplete');

    const maintHtml = renderStatic({ initialTab: 'maintenance' });
    expect(maintHtml).toContain('Administrator &amp; Content Maintenance Console');

    const repairHtml = renderStatic({ initialTab: 'repair' });
    expect(repairHtml).toContain('href="/device-support"');
    expect(repairHtml).toContain('href="/assistive-device-lifecycle"');
    expect(repairHtml).toContain('href="/pwd-disaster-support"');

    expect(renderStatic({ initialLoadState: 'loading' })).toContain(
      'Loading assistive device scheme guide'
    );
    expect(renderStatic({ simulateLoadError: true })).toContain(
      'Could not load assistive device guide'
    );
    expect(renderStatic({ simulateOffline: true })).toContain('Offline Mode:');
  });
});
