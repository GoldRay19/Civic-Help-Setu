import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import SocialSecurityPensionWorkflow from './SocialSecurityPensionWorkflow.jsx';

describe('SocialSecurityPensionWorkflow SSR safety', () => {
  it('renders cleanly with single h1, disclaimer, OTP warning, provenance, and official links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SocialSecurityPensionWorkflow />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Social Security Pension Duplicate Beneficiary');
    expect(html).toContain('NOT affiliated with any government ministry');
    expect(html).toContain('Never share OTPs');
    expect(html).toContain('1930');
    expect(html).toContain('Point-of-Use Provenance');
    expect(html).toContain('https://nsap.nic.in/');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders loading, empty, error, and admin console states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <SocialSecurityPensionWorkflow initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading pension workflow');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <SocialSecurityPensionWorkflow initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching pension pathway');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <SocialSecurityPensionWorkflow initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display pension workflow');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <SocialSecurityPensionWorkflow initialMode="admin" />
        </MemoryRouter>
      )
    ).toContain('Source Freshness');
  });
});
