import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import UnorganisedWorkerSchemeLinkageGuide from './UnorganisedWorkerSchemeLinkageGuide.jsx';

describe('UnorganisedWorkerSchemeLinkageGuide SSR safety', () => {
  it('renders cleanly without browser APIs, with single h1, disclaimer, and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <UnorganisedWorkerSchemeLinkageGuide />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Unorganised Worker Registration Correction');
    expect(html).toContain('independent information and navigation aid only');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://eshram.gov.in/');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <UnorganisedWorkerSchemeLinkageGuide initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading worker correction guide');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <UnorganisedWorkerSchemeLinkageGuide initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching source records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <UnorganisedWorkerSchemeLinkageGuide initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display local guide view');
  });
});
