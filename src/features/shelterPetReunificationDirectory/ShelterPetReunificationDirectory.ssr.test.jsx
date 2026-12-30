import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/shelter-pet-accommodation-reunification-directory.js';
import ShelterPetReunificationDirectory from './ShelterPetReunificationDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('ShelterPetReunificationDirectory SSR & route uniqueness', () => {
  it('registers a unique slash-free route with no collisions', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs.length).toBe(1);
    const targetPath = routeDefs[0].path;
    expect(targetPath.startsWith('/')).toBe(false);

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === targetPath).length).toBe(1);
  });

  it('renders cleanly via SSR without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ShelterPetReunificationDirectory />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Shelter Pet Accommodation &amp; Animal Reunification Directory');
    expect(html).toContain('Information &amp; Navigation Aid Only');
    expect(html).toContain('[UNCONFIRMED]');
    expect(html).toContain('[DEMO]');
  });
});
