import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicLegalAidTracker from './PublicLegalAidTracker.jsx';

describe('PublicLegalAidTracker SSR safety', () => {
  it('renders cleanly without browser APIs, with single h1, disclaimer, and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicLegalAidTracker />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Legal Aid Eligibility');
    expect(html).toContain('independent information and navigation aid only');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://nalsa.gov.in/');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicLegalAidTracker initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading legal aid tracker');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicLegalAidTracker initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching source records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicLegalAidTracker initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display local tracker view');
  });
});
