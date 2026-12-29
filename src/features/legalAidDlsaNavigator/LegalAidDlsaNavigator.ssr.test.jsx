import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import LegalAidDlsaNavigator from './LegalAidDlsaNavigator.jsx';

describe('LegalAidDlsaNavigator SSR', () => {
  it('renders cleanly on the server without window or localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LegalAidDlsaNavigator />
      </MemoryRouter>
    );
    expect(html).toContain('Legal Aid Eligibility &amp; DLSA/SLSA Navigator');
    expect(html).toContain('Independent Informational Guide');
    expect(html).toContain('Eligibility Category &amp; DLSA/SLSA Route Finder');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
