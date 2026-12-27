import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/public-university-research-ethics-guide.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('ResearchEthicsCommitteeGuide route registry & SSR render (#6216)', () => {
  it('registers a unique learn route and renders required disclosures safely', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path),
    );
    expect(allPaths.filter((p) => p === 'public-university-research-ethics-guide')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('public-university-research-ethics-guide');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: ResearchEthicsCommitteeGuide } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ResearchEthicsCommitteeGuide />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Approval Before Research');
    expect(html).toContain('Not Universal Rules or Official Approval');
    expect(html).toContain('Privacy Safeguard');
    expect(html).toContain('https://ethics.ncdirindia.org/');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="data:');
    expect(html).not.toContain('href="ftp:');
  });
});
