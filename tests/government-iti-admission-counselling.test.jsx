// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NSOC26GuideCatalogue from '../src/pages/NSOC26GuideCatalogue.jsx';
import GovernmentItiAdmissionCounsellingGuide from '../src/components/nsoc26-guides/GovernmentItiAdmissionCounsellingGuide.jsx';
import guide, {
  DEFAULT_AS_OF_DATE,
  NOTICE_MAX_AGE_DAYS,
} from '../src/data/nsoc26-guides/government-iti-admission-counselling.js';
import {
  STORAGE_KEY,
  detectSensitiveData,
  evaluateDeadlineStatus,
  evaluateNoticeFreshness,
  filterTrades,
  getDomainTrustInfo,
  isValidHttpsUrl,
  loadSavedState,
  parseIsoDate,
  partitionNoticesForDisplay,
  saveState,
  validateInstituteContact,
  validateNoticeEntry,
  validateStateSourceConfig,
} from '../src/components/nsoc26-guides/governmentItiAdmissionHelpers.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <GovernmentItiAdmissionCounsellingGuide
        guide={guide}
        asOfDate={DEFAULT_AS_OF_DATE}
        {...props}
      />
    </MemoryRouter>,
  );
}

describe('Government ITI data integrity and outdated-notice prevention', () => {
  it('contains unique IDs and valid HTTPS links across national, state, and trade references', () => {
    expect(guide.statesAndUts).toHaveLength(36);
    expect(new Set(guide.admissionStages.map((s) => s.id)).size).toBe(guide.admissionStages.length);
    expect(new Set(guide.trades.map((t) => t.id)).size).toBe(guide.trades.length);
    expect(new Set(guide.documentChecklist.map((d) => d.id)).size).toBe(guide.documentChecklist.length);
    expect(new Set(guide.initialNotices.map((n) => n.id)).size).toBe(guide.initialNotices.length);
    expect(new Set(guide.stateSourceConfigs.map((c) => c.stateCode)).size).toBe(guide.stateSourceConfigs.length);

    for (const src of guide.nationalSources) {
      expect(isValidHttpsUrl(src.url)).toBe(true);
      expect(parseIsoDate(src.lastVerified)).not.toBeNull();
    }
    for (const cfg of guide.stateSourceConfigs) {
      expect(isValidHttpsUrl(cfg.portalUrl)).toBe(true);
      expect(parseIsoDate(cfg.lastVerified)).not.toBeNull();
    }
    for (const trade of guide.trades) {
      expect(isValidHttpsUrl(trade.officialSourceUrl)).toBe(true);
      expect(parseIsoDate(trade.lastVerified)).not.toBeNull();
    }
  });

  it('rejects impossible calendar dates and unsafe or non-HTTPS URLs', () => {
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('30-12-2026')).toBeNull();
    expect(parseIsoDate('2026-12-30')).not.toBeNull();

    expect(isValidHttpsUrl('http://dgt.gov.in/')).toBe(false);
    expect(isValidHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpsUrl('https://user:pass@dgt.gov.in/')).toBe(false);
    expect(isValidHttpsUrl('https://localhost/')).toBe(false);
    expect(isValidHttpsUrl('https://dgt.gov.in/')).toBe(true);

    expect(getDomainTrustInfo('https://admission.dvet.gov.in/').tier).toBe('gov');
    expect(getDomainTrustInfo('https://scvtup.in/').tier).toBe('state-council');
    expect(getDomainTrustInfo('https://mpiticounselling.co.in/').tier).toBe('external-verify');
    expect(getDomainTrustInfo('http://insecure.gov.in/').tier).toBe('invalid');
  });

  it('blocks outdated, expired, previous-cycle, superseded, unverified, unavailable, future, and unsafe notices from appearing current', () => {
    const asOf = '2026-12-30';
    const base = {
      sourceUrl: 'https://dgt.gov.in/',
      status: 'verified',
      noticeType: 'admission',
      cycleYear: 2026,
      lastVerified: '2026-12-30',
      deadlineDate: '2027-01-15',
    };

    expect(evaluateNoticeFreshness(base, asOf, NOTICE_MAX_AGE_DAYS).canTreatAsCurrent).toBe(true);
    expect(evaluateNoticeFreshness({ ...base, lastVerified: '2026-10-01' }, asOf, 90).canTreatAsCurrent).toBe(true); // 90 days exactly
    expect(evaluateNoticeFreshness({ ...base, lastVerified: '2026-09-30' }, asOf, 90)).toMatchObject({
      status: 'outdated',
      canTreatAsCurrent: false,
    });
    expect(evaluateNoticeFreshness({ ...base, cycleYear: 2025, deadlineDate: '' }, asOf, 90)).toMatchObject({
      status: 'expired',
      canTreatAsCurrent: false,
    });
    expect(evaluateNoticeFreshness({ ...base, deadlineDate: '2026-12-29' }, asOf, 90)).toMatchObject({
      status: 'expired',
      canTreatAsCurrent: false,
    });
    expect(evaluateNoticeFreshness({ ...base, status: 'superseded' }, asOf, 90)).toMatchObject({
      status: 'superseded',
      canTreatAsCurrent: false,
    });
    expect(evaluateNoticeFreshness({ ...base, status: 'unavailable', sourceUrl: '' }, asOf, 90)).toMatchObject({
      status: 'unavailable',
      canTreatAsCurrent: false,
    });
    expect(evaluateNoticeFreshness({ ...base, status: 'unverified' }, asOf, 90)).toMatchObject({
      status: 'unverified',
      canTreatAsCurrent: false,
    });
    expect(evaluateNoticeFreshness({ ...base, lastVerified: '2027-01-01' }, asOf, 90)).toMatchObject({
      status: 'invalid-date',
      canTreatAsCurrent: false,
    });
    expect(evaluateNoticeFreshness({ ...base, deadlineDate: '2026-02-30' }, asOf, 90)).toMatchObject({
      status: 'invalid-date',
      canTreatAsCurrent: false,
    });
    expect(evaluateNoticeFreshness({ ...base, sourceUrl: 'http://dgt.gov.in/' }, asOf, 90)).toMatchObject({
      status: 'invalid-url',
      canTreatAsCurrent: false,
    });

    const partitioned = partitionNoticesForDisplay(guide.initialNotices, asOf, NOTICE_MAX_AGE_DAYS);
    expect(partitioned.currentNotices.length).toBeGreaterThan(0);
    expect(partitioned.currentNotices.every((n) => n.assessment.canTreatAsCurrent)).toBe(true);
    const currentIds = partitioned.currentNotices.map((n) => n.id);
    expect(currentIds).not.toContain('archive-2025-admission-example');
    expect(currentIds).not.toContain('stale-reference-example');
    expect(currentIds).not.toContain('superseded-corrigendum-example');
    expect(currentIds).not.toContain('state-live-dates-unavailable');
    expect(partitioned.hiddenOutdatedCount).toBe(3);
  });

  it('classifies deadline states accurately and validates forms + sensitive data', () => {
    expect(evaluateDeadlineStatus('', '2026-12-30').status).toBe('unavailable');
    expect(evaluateDeadlineStatus('invalid', '2026-12-30').status).toBe('unverified');
    expect(evaluateDeadlineStatus('2026-12-20', '2026-12-30').status).toBe('passed');
    expect(evaluateDeadlineStatus('2026-12-30', '2026-12-30').status).toBe('urgent');
    expect(evaluateDeadlineStatus('2027-01-04', '2026-12-30').status).toBe('urgent');
    expect(evaluateDeadlineStatus('2027-01-20', '2026-12-30').status).toBe('upcoming');

    expect(detectSensitiveData('Confirm morning shift timing on official portal.')).toEqual([]);
    expect(detectSensitiveData('Aadhaar 1234 5678 9012').length).toBeGreaterThan(0);
    expect(detectSensitiveData('PAN ABCDE1234F').length).toBeGreaterThan(0);
    expect(detectSensitiveData('Call 9876543210').length).toBeGreaterThan(0);
    expect(detectSensitiveData('user@example.com').length).toBeGreaterThan(0);
    expect(detectSensitiveData('OTP: 482910').length).toBeGreaterThan(0);

    expect(validateStateSourceConfig({
      stateName: 'Goa',
      authority: 'DSDE Goa',
      portalUrl: 'http://insecure.gov.in',
      lastVerified: '2027-05-01',
      deadlineDate: '2026-02-30',
    }, '2026-12-30').valid).toBe(false);

    expect(validateNoticeEntry({
      title: 'Round 1',
      authority: 'DVET',
      sourceUrl: 'https://admission.dvet.gov.in/',
      lastVerified: '2026-12-30',
      cycleYear: '2026',
    }, '2026-12-30').valid).toBe(true);

    expect(validateInstituteContact({
      instituteName: 'Govt ITI Pune',
      district: 'Pune',
      officialUrl: 'https://admission.dvet.gov.in/',
      lastVerified: '2026-12-30',
      officeHoursNote: 'Reach clerk at 9876543210',
    }, '2026-12-30').valid).toBe(false);
  });

  it('filters trades by education level, type, duration, and keyword', () => {
    const eighth = filterTrades(guide.trades, { education: '8th' });
    expect(eighth.every((t) => t.educationKey === '8th')).toBe(true);
    expect(eighth.map((t) => t.id)).toContain('welder');

    const nonEng = filterTrades(guide.trades, { type: 'Non-Engineering', duration: '1' });
    expect(nonEng.map((t) => t.id)).toContain('copa');
    expect(nonEng.every((t) => t.type === 'Non-Engineering' && t.durationYears === 1)).toBe(true);

    expect(filterTrades(guide.trades, { query: 'nonexistent-trade-xyz' })).toEqual([]);
  });

  it('handles corrupt or throwing browser storage gracefully', () => {
    const corrupt = { getItem: () => '{bad json' };
    expect(loadSavedState(corrupt, STORAGE_KEY).warning).toBeTruthy();

    const throwing = {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('QuotaExceededError'); },
    };
    expect(loadSavedState(throwing, STORAGE_KEY).warning).toBeTruthy();
    expect(saveState(throwing, {}, STORAGE_KEY).ok).toBe(false);
  });
});

describe('GovernmentItiAdmissionCounsellingGuide UI & catalogue integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads automatically through the NSOC26 guide catalogue route with official disclaimers', async () => {
    render(
      <MemoryRouter initialEntries={['/nsoc26-guides/government-iti-admission-counselling']}>
        <Routes>
          <Route path="/nsoc26-guides/:issueId" element={<NSOC26GuideCatalogue />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: guide.title })).toBeTruthy();
    expect(screen.getByText(/Independent preparation guide — no guarantees/i)).toBeTruthy();
    expect(screen.getByText(/Last verified: 2026-12-30/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Official portal \(Maharashtra\)/i }).getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('supports keyboard-only navigation across all tabs with proper ARIA state', () => {
    renderGuide();
    const stagesTab = screen.getByRole('tab', { name: 'Admission stages' });
    stagesTab.focus();
    expect(stagesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(stagesTab, { key: 'ArrowRight' });
    const tradesTab = screen.getByRole('tab', { name: 'Trade guide' });
    expect(document.activeElement).toBe(tradesTab);
    expect(tradesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tradesTab, { key: 'End' });
    const contactsTab = screen.getByRole('tab', { name: 'Institute contacts' });
    expect(document.activeElement).toBe(contactsTab);
    expect(screen.getByRole('heading', { name: 'Official institute contacts' })).toBeTruthy();

    fireEvent.keyDown(contactsTab, { key: 'Home' });
    expect(document.activeElement).toBe(stagesTab);

    fireEvent.keyDown(stagesTab, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(contactsTab);
  });

  it('completes the primary applicant journey across stages, trades, documents, unverified states, sources, and contacts', () => {
    renderGuide();

    // Switch to a State/UT with no pre-verified URL — must show unavailable without inventing a link
    fireEvent.change(screen.getByLabelText('Your State / UT'), { target: { value: 'Goa' } });
    expect(screen.getByText(/Portal not pre-verified — configure below/i)).toBeTruthy();

    // Check stage 1 completion
    const stageCheck = screen.getByRole('checkbox', { name: /Identify the State\/UT ITI admission authority/i });
    fireEvent.click(stageCheck);
    expect(screen.getByRole('progressbar', { name: 'Admission stages completion' }).getAttribute('aria-valuenow')).toBe('17');

    // Trade filtering, empty state reset, and shortlist cap of 3
    fireEvent.click(screen.getByRole('tab', { name: 'Trade guide' }));
    fireEvent.change(screen.getByLabelText('Search trades'), { target: { value: 'zzzz-no-match' } });
    expect(screen.getByRole('heading', { name: 'No trades match your filters' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset trade filters' }));

    fireEvent.change(screen.getByLabelText('Your qualification'), { target: { value: '10th' } });
    const compareButtons = screen.getAllByRole('button', { name: 'Compare' });
    fireEvent.click(compareButtons[0]);
    fireEvent.click(compareButtons[1]);
    fireEvent.click(compareButtons[2]);
    expect(screen.getByRole('heading', { name: 'Comparing shortlisted trades (3/3)' })).toBeTruthy();
    fireEvent.click(compareButtons[3]);
    expect(screen.getByText(/compare up to 3 shortlisted trades/i)).toBeTruthy();

    // Document checklist & conditional filter
    fireEvent.click(screen.getByRole('tab', { name: 'Document checklist' }));
    const marksheetCheck = screen.getByRole('checkbox', { name: /Qualifying class marksheet/i });
    fireEvent.click(marksheetCheck);
    fireEvent.click(screen.getByRole('button', { name: 'Conditional / if claiming' }));
    expect(screen.getByText(/Domicile \/ Residence \/ Nativity certificate/i)).toBeTruthy();
    expect(screen.queryByText(/Qualifying class marksheet/i)).toBeNull();

    // Configure State source for Goa (first reject invalid http URL, then save valid HTTPS)
    fireEvent.click(screen.getByRole('tab', { name: 'State sources' }));
    fireEvent.change(screen.getByLabelText('Responsible directorate / council'), { target: { value: 'DSDE Goa' } });
    fireEvent.change(screen.getByLabelText('Official HTTPS portal URL'), { target: { value: 'http://example.gov.in/' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save State / UT source' }));
    expect(screen.getByRole('alert').textContent).toContain('valid HTTPS');

    fireEvent.change(screen.getByLabelText('Official HTTPS portal URL'), { target: { value: 'https://dsde.goa.gov.in/' } });
    fireEvent.change(screen.getByLabelText('Current deadline (optional)'), { target: { value: '2027-01-15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save State / UT source' }));
    expect(screen.getByText(/Saved official source configuration for Goa/i)).toBeTruthy();

    // Save verified institute contact
    fireEvent.click(screen.getByRole('tab', { name: 'Institute contacts' }));
    fireEvent.change(screen.getByLabelText('Official institute name'), { target: { value: 'Government ITI Panaji' } });
    fireEvent.change(screen.getByLabelText('District / city'), { target: { value: 'North Goa' } });
    fireEvent.change(screen.getByLabelText('Official HTTPS page URL'), { target: { value: 'https://dsde.goa.gov.in/' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save institute contact' }));
    expect(screen.getByRole('heading', { name: 'Government ITI Panaji' })).toBeTruthy();
  });

  it('quarantines outdated admission notices so they never render under Current verified notices', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: 'Deadlines & notices' }));

    const currentSection = screen.getByRole('heading', { name: /Current verified notices/i }).closest('.iti-subpanel');
    expect(within(currentSection).queryByText(/2025 Academic Cycle Admission Notice/i)).toBeNull();
    expect(within(currentSection).queryByText(/Older Verification Date/i)).toBeNull();
    expect(within(currentSection).queryByText(/Marked Superseded/i)).toBeNull();
    expect(within(currentSection).queryByText(/Live State\/UT Counselling Deadlines/i)).toBeNull();

    // User submits an outdated 2025 admission notice — must be quarantined immediately
    fireEvent.change(screen.getByLabelText('Notice title'), { target: { value: 'Old 2025 Round 2 Notice' } });
    fireEvent.change(screen.getByLabelText('Issuing authority'), { target: { value: 'DVET Maharashtra' } });
    fireEvent.change(screen.getByLabelText('Official HTTPS URL'), { target: { value: 'https://admission.dvet.gov.in/' } });
    fireEvent.change(screen.getByLabelText('Last-verified date'), { target: { value: '2025-07-01' } });
    fireEvent.change(screen.getByLabelText('Closing deadline (optional)'), { target: { value: '2025-08-15' } });
    fireEvent.change(screen.getByLabelText('Admission cycle year (optional)'), { target: { value: '2025' } });
    fireEvent.click(screen.getByRole('button', { name: 'Validate & save notice' }));

    expect(within(currentSection).queryByText('Old 2025 Round 2 Notice')).toBeNull();
    expect(screen.getByText(/Notice saved in Outdated \/ Quarantined notices/i)).toBeTruthy();
    expect(screen.getByText('Old 2025 Round 2 Notice')).toBeTruthy();
  });

  it('blocks exporting sensitive data and handles clipboard, download, and print failures gracefully', async () => {
    renderGuide();

    const notes = screen.getByLabelText(/Reminder notes/i);
    fireEvent.change(notes, { target: { value: 'My Aadhaar is 1234 5678 9012' } });
    expect(screen.getByRole('alert').textContent).toContain('possible 12-digit ID/Aadhaar number');

    fireEvent.click(screen.getByRole('button', { name: 'Copy summary' }));
    expect(screen.getByText(/Copy blocked/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Download note (.txt)' }));
    expect(screen.getByText(/Download blocked/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Print summary' }));
    expect(screen.getByText(/Print blocked/i)).toBeTruthy();

    // Clear sensitive data and verify failure fallbacks
    fireEvent.change(notes, { target: { value: 'Confirm shift timing on portal.' } });

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('Permission denied')) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Copy summary' }));
    expect(await screen.findByText(/Clipboard is unavailable/i)).toBeTruthy();

    const origCreateObjectUrl = URL.createObjectURL;
    URL.createObjectURL = vi.fn(() => { throw new Error('Blob failed'); });
    fireEvent.click(screen.getByRole('button', { name: 'Download note (.txt)' }));
    expect(screen.getByText(/Download failed/i)).toBeTruthy();
    URL.createObjectURL = origCreateObjectUrl;

    vi.spyOn(window, 'print').mockImplementation(() => { throw new Error('Print unavailable'); });
    fireEvent.click(screen.getByRole('button', { name: 'Print summary' }));
    expect(screen.getByText(/Printing failed or is unavailable/i)).toBeTruthy();
  });
});
