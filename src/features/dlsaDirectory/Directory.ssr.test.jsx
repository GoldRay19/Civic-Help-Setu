import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/dlsa-panel-mediation-directory.js';
import DlsaDirectoryPage from './Directory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DlsaDirectoryPage SSR & route registry (#6238)', () => {
  it('registers a valid, unique, slash-free auto-discovered Learn route', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('dlsa-panel-mediation-directory');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((m) => m.default || [])
      .map((entry) => entry.path);
    expect(new Set(allPaths).size).toBe(allPaths.length);
  });

  it('renders cleanly on the server with authoritative provenance, privacy notices, and single H1', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DlsaDirectoryPage />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('District Legal Services Authority Panel Lawyer &amp; Mediation Service Directory');
    expect(html).toContain('Official Directory Guardrail');
    expect(html).toContain('Do NOT enter case documents');
    expect(html).toContain('https://nalsa.gov.in/');
    expect(html).toContain('https://pune.dcourts.gov.in/');
    expect(html).toContain('Broken official link (404)');
    expect(html).not.toContain('type="file"');
  });
});
