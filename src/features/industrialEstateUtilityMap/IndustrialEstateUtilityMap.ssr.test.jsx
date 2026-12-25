import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import IndustrialEstateUtilityMap from './IndustrialEstateUtilityMap.jsx';

describe('IndustrialEstateUtilityMap SSR', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <IndustrialEstateUtilityMap />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Government Industrial Estate Common Utility Service');
    expect(html).toContain('[OFFICIAL]');
    expect(html).toContain('[DERIVED]');
    expect(html).toContain('[COMMUNITY]');
    expect(html).toContain('no official certification');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
