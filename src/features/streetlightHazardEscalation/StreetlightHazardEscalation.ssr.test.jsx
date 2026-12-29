import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import StreetlightHazardEscalation from './StreetlightHazardEscalation.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('StreetlightHazardEscalation SSR safety & route registration', () => {
  it('registers a unique auto-discovered learn route without leading slash', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const match = defs.filter(
      (d) => d.path === 'municipal-streetlight-outage-hazard-escalation'
    );
    expect(match.length).toBe(1);
    expect(typeof match[0].load).toBe('function');
    expect(match[0].path.startsWith('/')).toBe(false);
  });

  it('renders cleanly without browser APIs with single h1, disclaimer, and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StreetlightHazardEscalation />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Municipal Streetlight Outage and Electrical Hazard Escalation');
    expect(html).toContain('independent informational and navigation aid');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://mohua.gov.in/');
    expect(html).toContain('[VERIFIED]');
    expect(html).toContain('NO LIVE STATUS');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <StreetlightHazardEscalation initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading streetlight escalation guide');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <StreetlightHazardEscalation initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching source records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <StreetlightHazardEscalation initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display local guide view');
  });
});
