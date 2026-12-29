import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicMarketLicenceEvictionNavigator from './PublicMarketLicenceEvictionNavigator.jsx';

describe('PublicMarketLicenceEvictionNavigator SSR safety', () => {
  it('renders cleanly without browser APIs, with single h1, disclaimer, and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicMarketLicenceEvictionNavigator asOfDate="2026-12-29" />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Market Licence Renewal and Eviction Grievance Navigator');
    expect(html).toContain('independent information and navigation aid only');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://www.indiacode.nic.in/');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicMarketLicenceEvictionNavigator initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading market navigator');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicMarketLicenceEvictionNavigator initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching source records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicMarketLicenceEvictionNavigator initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display navigator view');
  });
});
