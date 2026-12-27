import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import IndustrialEstatePlotPortal from './IndustrialEstatePlotPortal.jsx';

describe('IndustrialEstatePlotPortal SSR', () => {
  it('renders static markup cleanly without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <IndustrialEstatePlotPortal />
      </MemoryRouter>
    );
    expect(html).toContain('Government Industrial Estate Plot Allotment');
    expect(html).toContain('Supa–Parner Industrial Park');
    expect(html).toContain('illustrative_reference');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
