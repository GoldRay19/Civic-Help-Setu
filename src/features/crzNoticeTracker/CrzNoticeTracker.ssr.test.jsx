import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/crz-notice-participation-tracker';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('CrzNoticeTracker route & SSR render (#5476)', () => {
  it('registers a unique learn route across all route modules and renders required disclosures safely', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    expect(allPaths.filter((p) => p === 'crz-notice-participation-tracker')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('crz-notice-participation-tracker');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: CrzNoticeTracker } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CrzNoticeTracker />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Synthetic sample data — not a real CRZ notice');
    expect(html).toContain('fictional test fixtures');
    expect(html).toContain('Never infer environmental approval');
    expect(html).toContain('Duplicate Project Name Alert');
    expect(html).toContain('MCZMA/SPCB/CRZ-PH/2026/418');
    expect(html).toContain('Draft notification');
    expect(html).toContain('Project document');
    expect(html).toContain('Final decision');
    expect(html).toContain('Public comment');
    expect(html).toContain('2026-10-01');
    expect(html).toContain('2026-11-25');
    expect(html).toContain('CRZ-MH-RATNAGIRI');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="ftp:');
  });
});
