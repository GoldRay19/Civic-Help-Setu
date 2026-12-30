import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import OutageImpactHub from './OutageImpactHub.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('OutageImpactHub SSR and route registration', () => {
  it('renders cleanly during server-side rendering with core headings and disclaimers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OutageImpactHub />
      </MemoryRouter>
    );
    expect(html).toContain('Emergency Electricity &amp; Water Outage Impact Reporting Hub');
    expect(html).toContain('Confirmed Estimates &amp; Official Announcements');
    expect(html).toContain('Unverified Observations');
    expect(html).toContain('112');
    expect(html).toContain('Illustrative Sample Feed');
  });

  it('registers its route under /learn/emergency-electricity-water-outage-impact-hub', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const match = defs.find((d) => d.path === 'emergency-electricity-water-outage-impact-hub');
    expect(match).toBeTruthy();
    expect(typeof match.load).toBe('function');
    expect(match.title).toContain('Emergency Electricity');
  });
});
