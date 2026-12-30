import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencySanitationWasteDirectory from './EmergencySanitationWasteDirectory.jsx';
import routeDefs from '../../learn/routes/emergency-sanitation-waste-directory.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('EmergencySanitationWasteDirectory SSR & route registration', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('emergency-sanitation-waste-directory');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allDefs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = allDefs.filter((d) => d.path === routeDefs[0].path);
    expect(matches).toHaveLength(1);
  });

  it('renders cleanly on the server with one h1, official links, and provenance disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencySanitationWasteDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Sanitation &amp; Safe Waste Collection Service Directory');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://cpcb.gov.in/spcbs-pccs');
    expect(html).toContain('https://sbmurban.org/');
    expect(html).toContain('does not confirm live facility availability');
    expect(html).toContain('no DIY hazardous handling');
  });
});
