import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import AnganwadiServiceNutritionGuide from './AnganwadiServiceNutritionGuide.jsx';

describe('AnganwadiServiceNutritionGuide SSR safety', () => {
  it('renders cleanly without browser APIs, with single h1, disclaimer, entitlement vs availability, and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <AnganwadiServiceNutritionGuide />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Anganwadi Service Access');
    expect(html).toContain('independent information and navigation aid only');
    expect(html).toContain('Entitlement vs. Live Availability');
    expect(html).toContain('Not verified live');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://wcd.gov.in/');
    expect(html).toContain('[VERIFIED]');
    expect(html).toContain('[UNAVAILABLE]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <AnganwadiServiceNutritionGuide initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading Anganwadi guide');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <AnganwadiServiceNutritionGuide initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching source records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <AnganwadiServiceNutritionGuide initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display local guide view');
  });
});
