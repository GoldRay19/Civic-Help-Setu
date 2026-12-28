import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeDefs from '../../learn/routes/rti-second-appeal-hearing-preparation.js';
import RtiSecondAppealHearingPrep from './RtiSecondAppealHearingPrep.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('RtiSecondAppealHearingPrep SSR & route registry (#6948)', () => {
  it('renders safely on the server with one h1, scope boundary, and provenance metadata', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RtiSecondAppealHearingPrep />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('RTI Information Commission Second Appeal and Hearing Preparation');
    expect(html).toContain('not a government service or legal advice');
    expect(html).toContain('https://dsscic.nic.in/online-appeal-application/onlineappealapplication');
    expect(html).toContain('Last Verified');
    expect(html).toContain('Rule Version');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders offline notice cleanly during SSR when initialOffline is true', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RtiSecondAppealHearingPrep initialOffline />
      </MemoryRouter>,
    );
    expect(html).toContain('[OFFLINE]');
  });

  it('registers a unique, slash-free path with no collisions in src/learn/routes', () => {
    const myPath = routeDefs[0].path;
    expect(myPath).toBe('rti-second-appeal-hearing-preparation');
    expect(myPath.startsWith('/')).toBe(false);

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === myPath)).toHaveLength(1);
  });
});
