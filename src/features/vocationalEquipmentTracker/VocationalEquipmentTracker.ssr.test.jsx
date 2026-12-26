import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import VocationalEquipmentTracker from './VocationalEquipmentTracker.jsx';
import routeDefs from '../../learn/routes/vocational-equipment-tracker.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('VocationalEquipmentTracker SSR & route registration', () => {
  it('renders cleanly under SSR with a single heading and key transparency notices', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <VocationalEquipmentTracker />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Government Vocational Training Equipment');
    expect(html).toContain('Procurement ≠ Operational Availability');
    expect(html).toContain('No Learner Personal Data');
  });

  it('registers a unique, slash-free route path with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const targetPath = routeDefs[0].path;
    expect(targetPath).toBe('vocational-equipment-tracker');
    expect(targetPath.startsWith('/')).toBe(false);

    const allPaths = Object.values(allRouteModules)
      .flatMap((m) => m.default || [])
      .map((d) => d.path);
    const matches = allPaths.filter((p) => p === targetPath);
    expect(matches).toHaveLength(1);
  });
});
