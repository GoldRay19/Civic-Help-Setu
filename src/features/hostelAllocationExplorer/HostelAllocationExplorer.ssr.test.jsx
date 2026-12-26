import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/hostel-allocation-waitlist-appeal-explorer.js';
import HostelAllocationExplorer from './HostelAllocationExplorer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('HostelAllocationExplorer SSR & route registration (#5510)', () => {
  it('registers a unique learn route and renders static markup safely without browser globals', () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path)
    );
    expect(
      allPaths.filter((p) => p === 'hostel-allocation-waitlist-appeal-explorer')
    ).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);
    expect(route).toHaveLength(1);
    expect(route[0].path.startsWith('/')).toBe(false);

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HostelAllocationExplorer />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain("never estimates another applicant&#x27;s rank");
    expect(html).toContain('Live Vacancy Information');
    expect(html).toContain('SW-MH-2026-ML1-REV1');
    expect(html).toContain('Waitlist Publication Gap');
    expect(html).not.toContain('href="javascript:');
  });
});
