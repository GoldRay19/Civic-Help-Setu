import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictChildNutritionDashboard from './DistrictChildNutritionDashboard.jsx';
import routeEntries from '../../learn/routes/district-child-nutrition-dashboard.js';

const ROUTES_DIR = path.resolve('src/learn/routes');

describe('DistrictChildNutritionDashboard SSR & LearnRoutes auto-discovery (#5797)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const files = fs.readdirSync(ROUTES_DIR).filter((name) => name.endsWith('.js'));
    const matchingFiles = [];
    for (const file of files) {
      const content = fs.readFileSync(path.join(ROUTES_DIR, file), 'utf8');
      if (/path\s*:\s*['"]district-child-nutrition-dashboard['"]/.test(content)) {
        matchingFiles.push(file);
      }
    }
    expect(matchingFiles).toEqual(['district-child-nutrition-dashboard.js']);
    expect(routeEntries[0].path).toBe('district-child-nutrition-dashboard');
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with single h1, disclaimer, helplines, and data boundaries', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictChildNutritionDashboard />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Non-Government Guide');
    expect(html).toContain('Important Boundary: Information');
    expect(html).toContain('1098');
    expect(html).toContain('108');
    expect(html).toContain('excluded rather than estimated as zero');
    expect(html).toContain('Some records need re-verification');
    expect(html).not.toContain('dangerouslySetInnerHTML');

    const directoryHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictChildNutritionDashboard initialTab="directory" />
      </MemoryRouter>,
    );
    expect(directoryHtml).toContain('Unavailable in public source');
    expect(directoryHtml).toContain('Conflicting Source Warning');
  });
});
