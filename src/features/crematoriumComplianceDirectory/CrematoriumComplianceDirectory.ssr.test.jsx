import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CrematoriumComplianceDirectory from './CrematoriumComplianceDirectory.jsx';

describe('CrematoriumComplianceDirectory SSR safety', () => {
  it('renders cleanly to static markup without accessing browser-only globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CrematoriumComplianceDirectory referenceDate="2026-12-26" />
      </MemoryRouter>
    );

    expect(html).toContain('Crematorium &amp; Cemetery Environmental Compliance Notice Directory');
    expect(html).toContain('Sample Metro Municipal Corporation');
    expect(html).toContain('3 facilities indexed');
    expect(html).toContain('Statutory Conditions &amp; Compliance Notices');
    expect(html).toContain('Routine Facility Service Information');
    expect(html).toContain('Link flag: Broken / invalid');
    expect(html).toContain('Link flag: Expired');
    expect(html).toContain('Source: Unavailable');
    expect(html).toContain('Stale verification (604d)');
    expect(html).toContain('2026-09-14');
    expect(html).toContain('No inspection date published by an authorized body.');
    expect(html).toContain('https://cpcb.gov.in/spcbs-pccs');
  });

  it('renders loading, error with retry, and empty states cleanly', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CrematoriumComplianceDirectory loading={true} />
      </MemoryRouter>
    );
    expect(loadingHtml).toContain('Loading compliance notices');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CrematoriumComplianceDirectory error="HTTP 504 timeout" onRetry={() => {}} />
      </MemoryRouter>
    );
    expect(errorHtml).toContain('Unable to retrieve compliance notice records');
    expect(errorHtml).toContain('Retry loading records');

    const emptyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CrematoriumComplianceDirectory initialFacilities={[]} />
      </MemoryRouter>
    );
    expect(emptyHtml).toContain('No matching facilities or notices found');
  });
});
