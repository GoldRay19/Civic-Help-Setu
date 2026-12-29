import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/state-veterinary-hospital-vaccination-calendar.js';
import StateVeterinaryCalendar from './StateVeterinaryCalendar.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('StateVeterinaryCalendar SSR & route registry (#6450)', () => {
  it('registers a valid, unique auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('state-veterinary-hospital-vaccination-calendar');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(new Set(allPaths).size).toBe(allPaths.length);
  });

  it('renders cleanly on the server with safeguards, official sources, timestamps, and stale/unavailable warnings', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StateVeterinaryCalendar />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'State Veterinary Hospital Service Availability &amp; Livestock Vaccination Calendar',
    );
    expect(html).toContain('It does NOT diagnose animals');
    expect(html).toContain('Never enter passwords, OTPs');
    expect(html).toContain('https://www.dahd.gov.in/schemes-programmes/lhdcp');
    expect(html).toContain('https://development.delhi.gov.in/');
    expect(html).toContain('https://ahd.maharashtra.gov.in/');
    expect(html).toContain('https://ahvs.karnataka.gov.in/');
    expect(html).toContain('https://tnahschemes.tn.gov.in/');
    expect(html).toContain('https://surguja.gov.in/');
    expect(html).toContain('https://awbi.gov.in/');
    expect(html).toContain('Source link unavailable');
    expect(html).toContain('Stale / review overdue');
    expect(html).toContain('Public Broadcaster Report');
    expect(html).toContain('Archived Government Record');
    expect(html).toContain('Local Report Draft (Not Submitted)');
  });
});
