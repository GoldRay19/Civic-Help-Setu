import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ChildSponsorshipNavigator from './ChildSponsorshipNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('ChildSponsorshipNavigator SSR & LearnRoutes auto-discovery', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique non-slashed path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'child-sponsorship-educational-continuity-navigator',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toContain(
      'Child Sponsorship and Educational Continuity Support Navigator',
    );
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ChildSponsorshipNavigator />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Child Sponsorship and Educational Continuity Support Navigator');
    expect(html).toContain('NOT A SCHOLARSHIP CATALOGUE');
    expect(html).toContain('JJ ACT SEC. 74');
    expect(html).toContain('Mission Vatsalya');
    expect(html).toContain('https://missionvatsalya.wcd.gov.in/');
    expect(html).toContain('https://dsel.education.gov.in/rte');
  });
});
