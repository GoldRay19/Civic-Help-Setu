import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeEntries from '../../learn/routes/emergency-public-notice-expiry-cleanup.js';
import EmergencyNoticeExpiryCleanup from './EmergencyNoticeExpiryCleanup.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('EmergencyNoticeExpiryCleanup SSR and route registration', () => {
  it('renders cleanly on the server with one h1, official source links, and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyNoticeExpiryCleanup />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Public Notice Expiry');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://mausam.imd.gov.in/');
    expect(html).toContain('not an official government alert feed');
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    const allEntries = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const paths = allEntries.map((entry) => entry.path);
    expect(routeEntries).toHaveLength(1);
    expect(routeEntries[0].path).toBe('emergency-public-notice-expiry-cleanup');
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(paths.filter((p) => p === routeEntries[0].path)).toHaveLength(1);
  });
});
