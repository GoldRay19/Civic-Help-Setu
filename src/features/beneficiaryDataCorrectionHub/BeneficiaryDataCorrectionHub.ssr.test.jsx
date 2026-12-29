import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import BeneficiaryDataCorrectionHub from './BeneficiaryDataCorrectionHub.jsx';

describe('BeneficiaryDataCorrectionHub SSR safety', () => {
  it('renders cleanly without browser APIs, with single h1, disclaimer, safety warning, and official links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BeneficiaryDataCorrectionHub />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Beneficiary Data Correction');
    expect(html).toContain('NOT affiliated with any government ministry');
    expect(html).toContain('Never share OTPs');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://uidai.gov.in/');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <BeneficiaryDataCorrectionHub initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading correction guide');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <BeneficiaryDataCorrectionHub initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching correction pathway');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <BeneficiaryDataCorrectionHub initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display correction workflow');
  });
});
