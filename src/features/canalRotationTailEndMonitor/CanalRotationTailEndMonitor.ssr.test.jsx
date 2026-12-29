import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routes from '../../learn/routes/canal-rotation-tail-end-water-access-monitor.js';
import CanalRotationTailEndMonitor from './CanalRotationTailEndMonitor.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('CanalRotationTailEndMonitor SSR & route registry (#6447)', () => {
  it('registers a unique auto-discovered /learn route', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('canal-rotation-tail-end-water-access-monitor');
    expect(routes[0].title).toContain('Canal Rotation Schedule');
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    expect(
      allPaths.filter((p) => p === 'canal-rotation-tail-end-water-access-monitor')
    ).toHaveLength(1);
  });

  it('renders cleanly on the server without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/canal-rotation-tail-end-water-access-monitor']}>
        <CanalRotationTailEndMonitor />
      </MemoryRouter>
    );
    expect(html).toContain('State Irrigation Canal Rotation Schedule');
    expect(html).toContain('does NOT submit complaints or applications');
    expect(html).toContain('Official Sources Audited');
    expect(html).toContain('https://wrd.maharashtra.gov.in/');
  });
});
