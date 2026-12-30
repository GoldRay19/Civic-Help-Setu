// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/landslide-advisory-road-closure-tracker.js';
import LandslideAdvisoryTracker from './LandslideAdvisoryTracker.jsx';

describe('Issue #8032 route registry and SSR safety', () => {
  it('registers a unique slash-free route with zero collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('landslide-advisory-road-closure-tracker');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    // Scan raw route files so an unrelated syntax error on main cannot hide collisions.
    const routesDirUrl = new URL('../../learn/routes/', import.meta.url);
    const matches = readdirSync(routesDirUrl)
      .filter((name) => name.endsWith('.js'))
      .filter((name) => {
        const source = readFileSync(new URL(name, routesDirUrl), 'utf8');
        return source.includes(`path: '${entry.path}'`) || source.includes(`path: "${entry.path}"`);
      });
    expect(matches).toEqual(['landslide-advisory-road-closure-tracker.js']);
  });

  it('renders valid static markup with a single h1, disclaimers, and verified official links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/landslide-advisory-road-closure-tracker']}>
        <LandslideAdvisoryTracker />
      </MemoryRouter>,
    );

    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('No hazard predictions');
    expect(html).toContain('No routes from unverified observations');
    expect(html).toContain('Conflicting Advisories Detected');
    expect(html).toContain('https://chamoli.nic.in/');
    expect(html).toContain('https://mangan.nic.in/');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
