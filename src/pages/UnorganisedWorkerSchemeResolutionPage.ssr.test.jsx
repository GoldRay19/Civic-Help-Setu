import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import UnorganisedWorkerSchemeResolutionPage from './UnorganisedWorkerSchemeResolutionPage';

const renderPage = (props = {}) => renderToStaticMarkup(
  <LanguageProvider>
    <MemoryRouter>
      <UnorganisedWorkerSchemeResolutionPage {...props} />
    </MemoryRouter>
  </LanguageProvider>
);

describe('UnorganisedWorkerSchemeResolutionPage SSR (#6103)', () => {
  it('renders independent disclaimer, privacy banner, tabs, and readiness controls', () => {
    const html = renderPage();
    expect(html).toContain('Unorganised Worker Scheme Enrollment &amp; Duplicate Profile Resolution');
    expect(html).toContain('not a government authority');
    expect(html).toContain('Never enter passwords, OTPs, full Aadhaar/UAN/PAN numbers');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Overview &amp; Readiness');
    expect(html).toContain('Duplicate Resolver');
    expect(html).toContain('Checklist &amp; Chronology');
    expect(html).toContain('Service Centres &amp; Sources');
    expect(html).toContain('Review &amp; Audit Log');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('Preparation check (not an eligibility decision)');
    expect(html).toContain('Plain-language citizen journey');
    expect(html).toContain('/unorganised-worker-welfare');
    expect(html).toContain('/unorganised-worker-profile-update');
    expect(html).toContain('/eshram-profile-correction');
  });

  it('renders loading, offline, and error states cleanly', () => {
    expect(renderPage({ initialLoadState: 'loading' })).toContain('Loading published reference records');
    expect(renderPage({ simulatedOffline: true })).toContain('You appear to be offline');
    const errorHtml = renderPage({ initialLoadState: 'error' });
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('Retry loading');
  });

  it('does not embed raw personal identifiers or unsafe HTML patterns', () => {
    const html = renderPage();
    expect(html).not.toMatch(/\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/);
    expect(html).not.toMatch(/javascript:/i);
  });
});
