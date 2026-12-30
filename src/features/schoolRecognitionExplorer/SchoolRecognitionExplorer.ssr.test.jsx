import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/school-recognition-renewal-explorer.js';
import SchoolRecognitionExplorer from './SchoolRecognitionExplorer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('SchoolRecognitionExplorer SSR safety and route discovery', () => {
  it('renders cleanly under Node SSR without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolRecognitionExplorer />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Does Not Decide Legal Rights or Certify Compliance');
    expect(html).toContain('SCH-MH-PUN-01');
    expect(html).toContain('Conflicting Official Records');
  });

  it('registers a single unique auto-discovered Learn route entry', () => {
    expect(routeEntries).toHaveLength(1);
    expect(routeEntries[0].path).toBe('school-recognition-renewal-explorer');
    expect(typeof routeEntries[0].load).toBe('function');

    const matches = Object.entries(allRouteModules).filter(([, mod]) =>
      (mod.default || []).some((entry) => entry.path === 'school-recognition-renewal-explorer'),
    );
    expect(matches).toHaveLength(1);
  });
});
