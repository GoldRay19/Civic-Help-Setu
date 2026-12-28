import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicProcurementAwardTool from './PublicProcurementAwardTool.jsx';

describe('PublicProcurementAwardTool SSR', () => {
  it('renders safely in a non-browser SSR environment with scope banner and single h1', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicProcurementAwardTool referenceDate="2026-12-28" />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Not a government service or legal determination');
    expect(html).toContain('Public Procurement Contract Award Transparency');
    expect(html).toContain('Last verified');
    expect(html).toContain('Rule version');
  });
});
