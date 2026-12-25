import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/water-interruption-ward-restoration.js';
import Dashboard from './Dashboard.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Water Interruption & Ward Restoration Dashboard SSR & route registry (#5452)', () => {
  it('registers a unique, valid auto-discovered Learn route with no leading slash', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('water-interruption-ward-restoration');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    const occurrences = allPaths.filter((p) => p === routeDefs[0].path);
    expect(occurrences).toHaveLength(1);
  });

  it('renders cleanly on SSR with non-replacement notice, privacy guard, official URL, and masked ref', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Dashboard disablePersistence />
      </MemoryRouter>,
    );

    expect(html).toContain('Public Water Supply Interruption Notice &amp; Ward Restoration Accountability Dashboard');
    expect(html).toContain('does not replace the responsible water authority');
    expect(html).toContain('Never enter passwords, OTPs');
    expect(html).toContain('https://delhijalboard.delhi.gov.in/');
    expect(html).toContain('DJB/***/***/***042');
    expect(html).not.toContain('DJB/SAMPLE/2026/1042');
  });
});
