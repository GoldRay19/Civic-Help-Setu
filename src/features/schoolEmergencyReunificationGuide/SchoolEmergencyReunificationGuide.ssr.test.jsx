import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import SchoolEmergencyReunificationGuide from './SchoolEmergencyReunificationGuide.jsx';
import routeDefs from '../../learn/routes/school-emergency-reunification-guide.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('SchoolEmergencyReunificationGuide SSR & route registry', () => {
  it('renders cleanly on the server with one h1, official source links, and privacy notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolEmergencyReunificationGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('School Emergency Reunification');
    expect(html).toContain('https://www.ndma.gov.in/images/guidelines/School-Safety-Policy.pdf');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('not a public student lookup');
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const [route] = routeDefs;
    expect(route.path).toBe('school-emergency-reunification-guide');
    expect(route.path.startsWith('/')).toBe(false);
    expect(typeof route.load).toBe('function');

    const paths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((entry) => entry.path);
    const matches = paths.filter((p) => p === route.path);
    expect(matches).toHaveLength(1);
  });
});
