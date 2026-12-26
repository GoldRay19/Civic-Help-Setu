import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MunicipalDrainageOutfallDirectory from './MunicipalDrainageOutfallDirectory.jsx';

describe('MunicipalDrainageOutfallDirectory SSR', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalDrainageOutfallDirectory />
      </MemoryRouter>,
    );

    expect(html).toContain('Public Municipal Drainage Project Outfall');
    expect(html).toContain('[OFFICIAL]');
    expect(html).toContain('[DERIVED]');
    expect(html).toContain('[COMMUNITY]');
    expect(html).toContain('no official certification');
    expect(html).toContain('Inferred Boundary (Not Officially Confirmed)');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
