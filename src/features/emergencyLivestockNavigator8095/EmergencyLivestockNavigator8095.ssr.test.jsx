import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeEntries from '../../learn/routes/emergency-livestock-navigator-8095.js';
import EmergencyLivestockNavigator8095 from './EmergencyLivestockNavigator8095.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('EmergencyLivestockNavigator8095 SSR & LearnRoutes auto-discovery (#8095)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(routeEntries).toHaveLength(1);
    expect(routeEntries[0].path).toBe('emergency-livestock-navigator-8095');
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
    expect(allPaths.filter((p) => p === 'emergency-livestock-navigator-8095')).toHaveLength(1);
  });

  it('renders cleanly via SSR with a single h1, disclaimers, official URLs, and separated sections', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyLivestockNavigator8095 referenceDate="2026-12-30" />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('does NOT provide veterinary diagnosis');
    expect(html).toContain('Pashu Aadhaar');
    expect(html).toContain('Section A · Official Relief Notices');
    expect(html).toContain('Section B · Public &amp; Broadcaster Reports');
    expect(html).toContain('https://dahd.gov.in/');
    expect(html).toContain('https://ndmindia.mha.gov.in/');
    expect(html).toContain('https://surguja.gov.in/');
    expect(html).toContain('Unavailable link');
  });
});
