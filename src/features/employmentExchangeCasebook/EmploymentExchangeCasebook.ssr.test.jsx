import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmploymentExchangeRenewalWorkspace from '../../pages/EmploymentExchangeRenewalWorkspace.jsx';
import EmploymentExchangeCasebook from './EmploymentExchangeCasebook.jsx';
import { SAMPLE_SCENARIOS } from './catalog.js';

function renderWorkspace(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <EmploymentExchangeRenewalWorkspace referenceDate="2026-12-27" {...props} />
    </MemoryRouter>,
  );
}

describe('EmploymentExchangeCasebook SSR & accessibility contract (#6100)', () => {
  it('renders backwards-compatible heading, privacy notice, progress bar, and ARIA tabs', () => {
    const html = renderWorkspace();

    expect(html).toContain('Employment Exchange Registration Renewal Planner');
    expect(html).toContain('Do not enter Aadhaar numbers');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-label="Checklist completion"');
    expect(html).toContain('Independent civic-information tool');
  });

  it('renders case details tab with State or UT field and redacted follow-up preview', () => {
    const html = renderWorkspace({
      initialTab: 'details',
      initialForm: {
        'State or UT': 'Example State',
        'Profile detail to update': 'Accidental Aadhaar 2345 6789 0123',
      },
    });

    expect(html).toContain('State or UT');
    expect(html).toContain('Possible sensitive data detected');
    const previewMatch = html.match(/data-testid="followup-draft-preview"[^>]*>([\s\S]*?)<\/pre>/);
    expect(previewMatch).not.toBeNull();
    expect(previewMatch[1]).not.toContain('2345 6789 0123');
    expect(previewMatch[1]).toContain('[REDACTED_AADHAAR]');
  });

  it('renders checklist tab with 8 checkboxes, required vs optional badges, and 13% progress for 1 item', () => {
    const html = renderWorkspace({
      initialTab: 'checklist',
      initialChecked: { 0: true },
      initialEvidence: SAMPLE_SCENARIOS[0].evidence,
    });

    const checkboxCount = (html.match(/type="checkbox"/g) || []).length;
    expect(checkboxCount).toBe(8);
    expect(html).toContain('aria-valuenow="13"');
    expect(html).toContain('Required check');
    expect(html).toContain('Optional');
    expect(html).toContain('User-entered update (not official status)');
  });

  it('renders separated jurisdiction rules, provenance metadata, flags, and amendment history', () => {
    const html = renderWorkspace({ initialTab: 'sources' });

    expect(html).toContain('All Jurisdictions');
    expect(html).toContain('State / UT');
    expect(html).toContain('District Exchange');
    expect(html).toContain('Municipal Facilitation');
    expect(html).toContain('Agency-Specific');
    expect(html).toContain('https://www.ncs.gov.in/');
    expect(html).toContain('https://services.india.gov.in/');
    expect(html).toContain('Superseded Version');
    expect(html).toContain('Conflicting Guidance');
    expect(html).toContain('Source Unavailable');
    expect(html).toContain('Stale — Review Needed');
    expect(html).toContain('Incomplete Record');
    expect(html).toContain('Amendment &amp; version history');
  });

  it('renders review tab with citizen read-only permission enforcement and redacted export preview', () => {
    const html = renderWorkspace({
      initialTab: 'review',
      initialRole: 'citizen',
      initialNotes: 'Do not leak OTP 998877 or email person@example.com',
    });

    expect(html).toContain('Read-only: citizens cannot verify or amend public records.');
    const exportMatch = html.match(/data-testid="export-preview"[^>]*>([\s\S]*?)<\/pre>/);
    expect(exportMatch).not.toBeNull();
    expect(exportMatch[1]).toContain('NOT AN OFFICIAL APPLICATION');
    expect(exportMatch[1]).not.toContain('998877');
    expect(exportMatch[1]).not.toContain('person@example.com');
  });

  it('renders offline, loading, empty, and error states cleanly', () => {
    const offlineHtml = renderToStaticMarkup(
      <MemoryRouter>
        <EmploymentExchangeCasebook isOnlineOverride={false} referenceDate="2026-12-27" />
      </MemoryRouter>,
    );
    expect(offlineHtml).toContain('Offline mode active');

    expect(renderWorkspace({ initialViewState: 'loading' })).toContain('Loading employment exchange guidance');
    expect(renderWorkspace({ initialViewState: 'empty' })).toContain('No casebook records loaded');
    expect(renderWorkspace({ initialViewState: 'error' })).toContain('Retry loading casebook');
  });

  it('supports multilingual Hindi-ready UI strings', () => {
    const html = renderWorkspace({ initialLanguage: 'hi' });
    expect(html).toContain('रोज़गार कार्यालय');
    expect(html).toContain('उपयोगकर्ता-प्रविष्ट');
  });
});
