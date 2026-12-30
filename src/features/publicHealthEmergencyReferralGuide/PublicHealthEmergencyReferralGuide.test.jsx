// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicHealthEmergencyReferralGuide from './PublicHealthEmergencyReferralGuide.jsx';
import { GUIDANCE_RECORDS, OFFICIAL_SOURCES } from './catalog.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <PublicHealthEmergencyReferralGuide {...props} />
    </MemoryRouter>,
  );
}

describe('PublicHealthEmergencyReferralGuide', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders single heading, non-diagnosis guardrail, no-symptom warning, and all 4 categories', () => {
    renderGuide();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Not medical advice or diagnosis:/i)).toBeTruthy();
    expect(screen.getByText(/Do not enter symptoms or test results:/i)).toBeTruthy();
    expect(screen.getByText(/National Public Health Advisory Channel/i)).toBeTruthy();
    expect(screen.getByText(/Public Distribution System \(PDS\) & Ration Information/i)).toBeTruthy();
    expect(screen.getByText(/Kerala DHS Public Health Facility & Referral Portal/i)).toBeTruthy();
    expect(screen.getByText(/Tele-MANAS Free Tele-Mental Health Support/i)).toBeTruthy();
  });

  it('distinguishes current guidance from archived notices and tracks changing advisories', () => {
    const { rerender } = renderGuide();
    expect(screen.queryByText(/Earlier Consolidated Advisory Notice \(Archived — v1\)/i)).toBeNull();

    fireEvent.click(screen.getByLabelText(/Show archived \/ superseded notices/i));
    expect(screen.getByText(/Earlier Consolidated Advisory Notice \(Archived — v1\)/i)).toBeTruthy();
    expect(screen.getByText(/Advisory changed:/i)).toBeTruthy();

    // Simulate a live advisory update replacing v2 with v3
    const updatedRecords = GUIDANCE_RECORDS.map((rec) =>
      rec.id === 'rec-mohfw-info-v2'
        ? { ...rec, noticeStatus: 'archived', supersededById: 'rec-mohfw-info-v3', archivedDate: '2026-12-30' }
        : rec,
    ).concat({
      id: 'rec-mohfw-info-v3',
      advisoryGroupId: 'grp-national-info',
      advisoryVersion: 'v3',
      supersedesId: 'rec-mohfw-info-v2',
      supersededById: null,
      category: 'government_info',
      noticeStatus: 'current',
      title: 'Updated National Advisory Bulletin (v3)',
      summary: 'Supersedes v2 advisory during an active advisory update.',
      plainActionSteps: ['Confirm the v3 date on MoHFW before acting.'],
      jurisdictionLevel: 'national',
      stateId: null,
      districtId: null,
      jurisdictionLabel: 'National (All India)',
      sourceId: 'mohfw',
      effectiveDate: '2026-12-30',
      lastVerifiedDate: '2026-12-30',
      archivedDate: null,
      changeSummary: 'Emergency bulletin updated from v2 to v3.',
      uncertaintyNote: 'Always check state overrides.',
      offlineNote: 'Call 1075.',
      dataKind: 'official_reference',
      requiresLocalCheck: true,
      tags: ['v3', 'updated'],
    });

    rerender(
      <MemoryRouter>
        <PublicHealthEmergencyReferralGuide
          initialRecords={updatedRecords}
          initialSources={OFFICIAL_SOURCES}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { level: 3, name: /Updated National Advisory Bulletin \(v3\)/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Emergency bulletin updated from v2 to v3/i)).toBeTruthy();
  });

  it('flags jurisdiction mismatches when user selects a different state or district', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/Your state/i), { target: { value: 'kerala' } });
    fireEvent.change(screen.getByLabelText(/Your district/i), { target: { value: 'wayanad' } });

    const mismatchAlerts = screen.getAllByText(/Jurisdiction mismatch:/i);
    expect(mismatchAlerts.length).toBeGreaterThanOrEqual(2);
    const activeScopeEl = screen.getByText(/Active scope:/i).closest('.pherg-callout');
    expect(activeScopeEl?.textContent).toContain('Wayanad, Kerala');

    fireEvent.click(screen.getByLabelText(/Show notices from other states\/districts/i));
    expect(screen.queryByText(/Jurisdiction mismatch:/i)).toBeNull();
  });

  it('supports loading, empty, stale-data, error, and unavailable-source states', () => {
    renderGuide();
    // Stale and unavailable records appear in live list
    expect(screen.getByText(/Stale \(134d old\)/i)).toBeTruthy();
    expect(screen.getAllByText(/Source unavailable/i).length).toBeGreaterThanOrEqual(2);

    // Empty state + reset
    fireEvent.change(screen.getByLabelText(/Search notices/i), {
      target: { value: 'zzz-no-match-found' },
    });
    const emptyPanel = screen
      .getByText(/No referral notices match your filters/i)
      .closest('[role="status"]');
    fireEvent.click(within(emptyPanel).getByRole('button', { name: /Clear all filters/i }));
    expect(screen.getByText(/National Public Health Advisory Channel/i)).toBeTruthy();

    // Loading state
    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Refreshing public health referral notices/i)).toBeTruthy();

    // Error state with official fallback links + retry
    fireEvent.click(screen.getByRole('button', { name: /Preview error/i }));
    const errAlert = screen.getByRole('alert');
    expect(errAlert.textContent).toContain('Unable to reach advisory feed');
    expect(within(errAlert).getByRole('link', { name: /MoHFW Official Portal/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading guide/i }));
    expect(screen.getByText(/National Public Health Advisory Channel/i)).toBeTruthy();

    // Unavailable source state
    fireEvent.click(screen.getByRole('button', { name: /Preview unavailable source/i }));
    expect(screen.getByRole('alert').textContent).toContain('Official advisory source unavailable');
  });

  it('warns users not to enter symptoms in search and supports offline contacts & keyboard tab navigation', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/Search notices/i), {
      target: { value: 'fever cough test result' },
    });
    expect(screen.getByText(/Please do not enter symptoms, diagnoses, or test results/i)).toBeTruthy();

    const navTab = screen.getByRole('tab', { name: /Service Navigator/i });
    navTab.focus();
    fireEvent.keyDown(navTab, { key: 'ArrowRight' });

    const offlineTab = screen.getByRole('tab', { name: /Offline Contacts/i });
    expect(offlineTab.getAttribute('aria-selected')).toBe('true');
    const offlinePanel = screen.getByRole('tabpanel', { name: /Offline Contacts/i });
    expect(within(offlinePanel).getByRole('link', { name: '112' }).getAttribute('href')).toBe(
      'tel:112',
    );
    expect(within(offlinePanel).getByRole('link', { name: '14416' }).getAttribute('href')).toBe(
      'tel:14416',
    );

    fireEvent.keyDown(offlineTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Official source registry/i })).toBeTruthy();
    expect(screen.getByText(/Advisory change history/i)).toBeTruthy();
  });

  it('validates local-only outdated notice form, blocks health data, and redacts personal contact strings', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /Flag Outdated Notice/i }));

    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted local check note/i }));
    expect(screen.getByText(/Select what looks outdated or mismatched/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What needs checking/i), {
      target: { value: 'outdated_date' },
    });
    fireEvent.change(screen.getByLabelText(/Plain-language discrepancy note/i), {
      target: { value: 'I have chest pain and tested positive yesterday' },
    });
    fireEvent.click(screen.getByLabelText(/I confirm this note contains no symptoms/i));
    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted local check note/i }));
    expect(screen.getByText(/Do not enter symptoms, diagnoses, or test results/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Plain-language discrepancy note/i), {
      target: { value: 'Portal updated circular date; ignore old phone 9876543210.' },
    });
    expect(screen.getByText(/Privacy redaction preview:/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted local check note/i }));

    const result = screen.getByRole('status');
    expect(result.textContent).toContain('NOT SUBMITTED');
    expect(result.textContent).not.toContain('9876543210');
  });
});
