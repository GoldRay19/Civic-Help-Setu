import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import LegalAidApplicationOrganiser from './LegalAidApplicationOrganiser.jsx';

describe('LegalAidApplicationOrganiser SSR safety', () => {
  it('renders cleanly without browser APIs, with single h1, disclaimer, and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LegalAidApplicationOrganiser />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Legal Aid Application Readiness');
    expect(html).toContain('informational guidance only');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://nalsa.gov.in/legal-aid/');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <LegalAidApplicationOrganiser initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading legal aid organiser');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <LegalAidApplicationOrganiser initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <LegalAidApplicationOrganiser initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display organiser view');
  });
});
