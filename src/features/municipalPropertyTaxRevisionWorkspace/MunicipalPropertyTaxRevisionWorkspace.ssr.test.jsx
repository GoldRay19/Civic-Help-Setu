import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import MunicipalPropertyTaxRevisionWorkspace from './MunicipalPropertyTaxRevisionWorkspace.jsx';
import routeEntries from '../../learn/routes/municipal-property-tax-assessment-revision-evidence-workspace.js';

describe('MunicipalPropertyTaxRevisionWorkspace SSR & route discovery (#5800)', () => {
  it('registers a unique slash-free route in src/learn/routes without collisions', () => {
    const routesDir = fileURLToPath(new URL('../../learn/routes', import.meta.url));
    const files = readdirSync(routesDir).filter((file) => file.endsWith('.js'));
    const pathMatches = [];
    for (const file of files) {
      const content = readFileSync(new URL(`../../learn/routes/${file}`, import.meta.url), 'utf8');
      for (const match of content.matchAll(/\bpath\s*:\s*['"]([^'"]+)['"]/g)) {
        pathMatches.push({ file, path: match[1] });
      }
    }
    const targetPath = 'municipal-property-tax-assessment-revision-evidence-workspace';
    const hits = pathMatches.filter((entry) => entry.path === targetPath);
    expect(hits).toHaveLength(1);
    expect(hits[0].file).toBe('municipal-property-tax-assessment-revision-evidence-workspace.js');
    expect(routeEntries[0].path).toBe(targetPath);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalPropertyTaxRevisionWorkspace />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Municipal Property Tax Assessment Revision and Citizen Objection Evidence Workspace');
    expect(html).toContain('Clear Responsibility Boundary');
    expect(html).toContain('NOT approve or reject objections');
  });
});
