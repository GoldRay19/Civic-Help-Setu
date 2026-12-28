import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import LokAdalatSettlementGuide from './LokAdalatSettlementGuide.jsx';

describe('LokAdalatSettlementGuide SSR safety', () => {
  it('renders cleanly without browser APIs, with single h1, disclaimer, and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LokAdalatSettlementGuide />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Lok Adalat Settlement Readiness');
    expect(html).toContain('independent information and navigation aid only');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://nalsa.gov.in/');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <LokAdalatSettlementGuide initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading Lok Adalat guide');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <LokAdalatSettlementGuide initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching source records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <LokAdalatSettlementGuide initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display local guide view');
  });
});
