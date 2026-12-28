import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/disaster-shelter-accessibility-capacity-directory.js';
import DisasterShelterAccessibilityDirectory from './DisasterShelterAccessibilityDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DisasterShelterAccessibilityDirectory SSR & route uniqueness', () => {
  it('registers a unique slash-free route with no collisions', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs.length).toBe(1);
    const targetPath = routeDefs[0].path;
    expect(targetPath.startsWith('/')).toBe(false);

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path),
    );
    const occurrences = allPaths.filter((p) => p === targetPath);
    expect(occurrences.length).toBe(1);
  });

  it('renders cleanly via SSR without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DisasterShelterAccessibilityDirectory />
      </MemoryRouter>,
    );
    expect(html).toContain('Disaster Shelter Accessibility, Capacity and Essential-Service Directory');
    expect(html).toContain('Information &amp; Navigation Aid Only');
    expect(html).toContain('ILLUSTRATIVE DEMO');
  });
});
