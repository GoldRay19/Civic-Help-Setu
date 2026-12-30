// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/disaster-relief-application-coordination-6910.js';
import DisasterReliefApplication6910 from './DisasterReliefApplication6910.jsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const routesDir = path.resolve(__dirname, '../../learn/routes');

describe('Issue #6910 route registry and SSR safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes and resolves lazy loader', async () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('disaster-relief-application-coordination-6910');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const loaded = await entry.load();
    expect(loaded.default).toBe(DisasterReliefApplication6910);

    // Scan raw route files so an unrelated broken route file on main does not mask checks on #6910.
    const routeFiles = fs.readdirSync(routesDir).filter((file) => file.endsWith('.js'));
    const pathMatches = routeFiles.filter((file) =>
      fs.readFileSync(path.join(routesDir, file), 'utf8').includes(`'${entry.path}'`) ||
      fs.readFileSync(path.join(routesDir, file), 'utf8').includes(`"${entry.path}"`)
    );
    expect(pathMatches).toEqual(['disaster-relief-application-coordination-6910.js']);
  });

  it('renders cleanly on the server with one h1, non-government notice, and official HTTPS links', () => {
    const html = renderToStaticMarkup(
      <DisasterReliefApplication6910 referenceDate="2026-12-30" />
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://ndmindia.mha.gov.in/');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
