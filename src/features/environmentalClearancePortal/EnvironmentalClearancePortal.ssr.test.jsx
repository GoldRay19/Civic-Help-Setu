import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import route from '../../learn/routes/environmental-clearance-portal.js';

describe('EnvironmentalClearancePortal route & SSR render', () => {
  it('registers a valid unique learn route and renders core disclosures safely', async () => {
    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('environmental-clearance-portal');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: Portal } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Portal />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Official records stay separate from editorial explanations');
    expect(html).toContain('Missing report periods never establish a violation');
    expect(html).toContain('Duplicate project names kept separate');
    expect(html).toContain('EC-DEMO-MH-2024-0192');
    expect(html).toContain('Basin Grid MH-SOL-17');
    expect(html).not.toContain('17.659932');
    expect(html).not.toContain('REDACTED-ID-9941');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="ftp:');
  });
});
