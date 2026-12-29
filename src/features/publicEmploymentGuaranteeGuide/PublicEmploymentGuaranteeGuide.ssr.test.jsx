import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicEmploymentGuaranteeGuide from './PublicEmploymentGuaranteeGuide.jsx';

describe('PublicEmploymentGuaranteeGuide SSR', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicEmploymentGuaranteeGuide />
      </MemoryRouter>
    );
    expect(html).toContain('Public Employment Guarantee Job Card');
    expect(html).toContain('VB-G RAM G Act, 2025');
    expect(html).toContain('Data Maintenance (Admin)');
    expect(html).not.toContain('<input type="file"');
  });
});
