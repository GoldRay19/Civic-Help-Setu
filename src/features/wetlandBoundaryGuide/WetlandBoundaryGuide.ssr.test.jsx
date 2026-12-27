import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import WetlandBoundaryGuide from './WetlandBoundaryGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('WetlandBoundaryGuide SSR & LearnRoutes registration', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter((d) => d.path === 'wetland-boundary-notification-guide');
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toContain('Wetland Boundary Notification');
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WetlandBoundaryGuide />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Wetland Boundary Notification and Citizen Objection Preparation Guide');
    expect(html).toContain('No Inference of Illegality From Overlays or Unverified Reports');
    expect(html).toContain('112 (National Emergency)');
    expect(html).toContain('https://indianwetlands.in/');
    expect(html).toContain('https://vedas.sac.gov.in/');
  });
});
