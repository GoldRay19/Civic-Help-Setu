import { afterEach, describe, expect, it } from 'vitest';
import {
  MAINTENANCE_CLOSURES,
  OFFICIAL_SOURCES,
  OUTLET_NOTICES,
  ROTATION_SCHEDULES,
  SAMPLE_COMPLAINTS,
} from './catalog.js';
import {
  advanceComplaintStage,
  buildNoticeHistoryChains,
  computeMonitorSummary,
  createComplaintDraft,
  evaluateSourceHealth,
  exportComplaintChecklistMarkdown,
  exportComplaintsAsCsv,
  exportComplaintsAsJson,
  filterMaintenanceClosures,
  filterOutletNotices,
  filterRotationSchedules,
  resolveAuthorityAndEscalation,
} from './engine.js';
import { DEFAULT_REFERENCE_DATE, SOURCE_HEALTH_CODES, STORAGE_KEY } from './schema.js';
import { clearMonitorState, loadMonitorState, saveMonitorState } from './storage.js';

afterEach(() => {
  clearMonitorState();
});

describe('source health & freshness evaluation (#6447)', () => {
  it('prioritizes missing provenance, conflict, unavailable, missing date, stale, review due, and fresh', () => {
    expect(evaluateSourceHealth(null, DEFAULT_REFERENCE_DATE).code).toBe(
      SOURCE_HEALTH_CODES.MISSING_PROVENANCE
    );
    expect(
      evaluateSourceHealth(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-pb-alt-conflict'),
        DEFAULT_REFERENCE_DATE
      ).code
    ).toBe(SOURCE_HEALTH_CODES.CONFLICTING);
    expect(
      evaluateSourceHealth(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-rj-wrd-unavailable'),
        DEFAULT_REFERENCE_DATE
      )
    ).toMatchObject({ code: SOURCE_HEALTH_CODES.UNAVAILABLE, safeHref: '', isReliable: false });
    expect(
      evaluateSourceHealth(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-missing-date-example'),
        DEFAULT_REFERENCE_DATE
      ).code
    ).toBe(SOURCE_HEALTH_CODES.MISSING_DATE);
    expect(
      evaluateSourceHealth(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-up-id'),
        DEFAULT_REFERENCE_DATE
      ).code
    ).toBe(SOURCE_HEALTH_CODES.STALE);
    expect(
      evaluateSourceHealth(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-ka-belagavi-nic'),
        DEFAULT_REFERENCE_DATE
      ).code
    ).toBe(SOURCE_HEALTH_CODES.REVIEW_DUE_SOON);
    expect(
      evaluateSourceHealth(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-mh-wrd'),
        DEFAULT_REFERENCE_DATE
      ).code
    ).toBe(SOURCE_HEALTH_CODES.FRESH);
  });

  it('flags future-dated verification stamps instead of treating them as fresh', () => {
    const res = evaluateSourceHealth(
      {
        id: 'future-src',
        name: 'Future Check',
        authority: 'Dept',
        jurisdiction: 'Test',
        url: 'https://jalshakti.gov.in/',
        lastVerifiedDate: '2027-02-01',
        reviewCadenceDays: 90,
        dataStatus: 'verified',
      },
      '2026-12-29'
    );
    expect(res.code).toBe(SOURCE_HEALTH_CODES.REVIEW_DUE_SOON);
    expect(res.isReliable).toBe(false);
  });
});

describe('filtering, notice history & derived summary (#6447)', () => {
  it('filters schedules by season, command area, state, reach, and hideUnverified', () => {
    const rabiMh = filterRotationSchedules(ROTATION_SCHEDULES, {
      stateCode: 'MH',
      season: 'rabi',
      commandAreaId: 'cmd-mh-kukadi-rbc',
      reach: 'tail',
    });
    expect(rabiMh).toHaveLength(1);
    expect(rabiMh[0].id).toBe('sch-mh-rabi-2026');

    const reliableOnly = filterRotationSchedules(ROTATION_SCHEDULES, { hideUnverified: true });
    expect(reliableOnly.some((s) => s.id === 'sch-up-rabi-stale')).toBe(false);
    expect(reliableOnly.some((s) => s.id === 'sch-pb-rabi-conflict')).toBe(false);
    expect(reliableOnly.some((s) => s.id === 'sch-rj-unavailable-2026')).toBe(false);

    const allWithWithheld = filterRotationSchedules(ROTATION_SCHEDULES, {});
    expect(allWithWithheld.find((s) => s.id === 'sch-rj-unavailable-2026').timingsWithheld).toBe(
      true
    );
    expect(allWithWithheld.find((s) => s.id === 'sch-pb-rabi-conflict').timingsWithheld).toBe(true);
  });

  it('builds supersession chains and filters active vs historical notices', () => {
    const chains = buildNoticeHistoryChains(OUTLET_NOTICES);
    const kukadiChain = chains.find((c) => c.latestNoticeId === 'ntc-mh-002');
    expect(kukadiChain).toBeDefined();
    expect(kukadiChain.revisionCount).toBe(2);
    expect(kukadiChain.entries.map((e) => e.id)).toEqual(['ntc-mh-002', 'ntc-mh-001']);

    const activeOnly = filterOutletNotices(OUTLET_NOTICES, { includeHistory: false });
    const withHistory = filterOutletNotices(OUTLET_NOTICES, { includeHistory: true });
    expect(withHistory.length).toBeGreaterThan(activeOnly.length);
    expect(activeOnly.every((n) => n.lifecycleState === 'active')).toBe(true);
  });

  it('filters maintenance closures by status and computes non-official summary', () => {
    const ongoing = filterMaintenanceClosures(MAINTENANCE_CLOSURES, { closureStatus: 'ongoing' });
    expect(ongoing.map((c) => c.id)).toEqual(['cls-tn-001']);

    const summary = computeMonitorSummary({
      schedules: ROTATION_SCHEDULES,
      notices: OUTLET_NOTICES,
      closures: MAINTENANCE_CLOSURES,
      sources: OFFICIAL_SOURCES,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(summary.isOfficialFact).toBe(false);
    expect(summary.withheldSchedulesCount).toBe(2);
    expect(summary.healthCounts.unavailable).toBeGreaterThanOrEqual(2);
    expect(summary.healthCounts.stale).toBeGreaterThanOrEqual(1);
    expect(summary.healthCounts.conflicting).toBeGreaterThanOrEqual(1);
  });
});

describe('authority escalation, drafts, exports & storage (#6447)', () => {
  it('resolves multi-state authorities, unavailable fallback, and generic fallback state', () => {
    const mh = resolveAuthorityAndEscalation({
      stateCode: 'MH',
      district: 'Pune',
      department: 'wrd_irrigation',
      categoryId: 'tail_end_no_water',
    });
    expect(mh.isFallbackState).toBe(false);
    expect(mh.escalationLadder).toHaveLength(5);
    expect(mh.primaryHealth.safeHref).toBe('https://wrd.maharashtra.gov.in/');

    const rj = resolveAuthorityAndEscalation({ stateCode: 'RJ', district: 'Sri Ganganagar' });
    expect(rj.primaryHealth.code).toBe(SOURCE_HEALTH_CODES.UNAVAILABLE);
    expect(rj.primaryHealth.safeHref).toBe('');
    expect(rj.escalationLadder[2].source.id).toBe('src-central-nwdp');

    const fallback = resolveAuthorityAndEscalation({ stateCode: 'other_state_ut' });
    expect(fallback.isFallbackState).toBe(true);
    expect(fallback.fallbackSource.id).toBe('src-central-nwdp');
  });

  it('creates privacy-safe drafts, blocks duplicates, and advances stage', () => {
    const created = createComplaintDraft(
      {
        stateCode: 'MH',
        district: 'Pune',
        department: 'wrd_irrigation',
        categoryId: 'tail_end_no_water',
        commandAreaLabel: 'Kukadi D-12',
        outletRef: 'Outlet 40',
        observationDate: '2026-12-28',
        receiptRef: 'REC-2026-5591',
        summary: 'Dry channel during turn; contact 9876543210 avoided in export.',
      },
      []
    );
    expect(created.ok).toBe(true);
    expect(created.redactedCount).toBe(1);
    expect(created.entry.receiptRef).toBe('[MASKED_REF:**591]');
    expect(created.entry.summary).not.toContain('9876543210');

    const dup = createComplaintDraft(
      {
        stateCode: 'MH',
        commandAreaLabel: 'Kukadi D-12',
        outletRef: 'Outlet 40',
        categoryId: 'tail_end_no_water',
        observationDate: '2026-12-28',
        summary: 'Duplicate dry channel report for same outlet and date.',
      },
      [created.entry]
    );
    expect(dup.ok).toBe(false);
    expect(dup.errors.form).toMatch(/already exists/i);

    const updated = advanceComplaintStage(created.entry, 'inspection_requested', '2026-12-29');
    expect(updated.stageId).toBe('inspection_requested');
  });

  it('generates safe JSON, formula-safe CSV, and dated Markdown exports', () => {
    const json = JSON.parse(exportComplaintsAsJson(SAMPLE_COMPLAINTS, OFFICIAL_SOURCES, '2026-12-29'));
    expect(json.nonSubmissionNotice).toContain('does NOT submit');
    expect(json.complaints).toHaveLength(SAMPLE_COMPLAINTS.length);

    const csv = exportComplaintsAsCsv([
      {
        ...SAMPLE_COMPLAINTS[0],
        summary: '=HYPERLINK("https://evil.example") dry channel',
      },
    ]);
    expect(csv).toContain('"\'=HYPERLINK');
    expect(csv).toContain('does NOT submit');

    const auth = resolveAuthorityAndEscalation({ stateCode: 'MH', district: 'Pune' });
    const md = exportComplaintChecklistMarkdown(SAMPLE_COMPLAINTS[0], auth, '2026-12-29');
    expect(md).toContain('https://wrd.maharashtra.gov.in/');
    expect(md).toContain('2026-12-21');
    expect(md).toContain('does NOT submit');
  });

  it('recovers cleanly from corrupt localStorage JSON and persists scrubbed data', () => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
      const recovered = loadMonitorState();
      expect(recovered.recoveredFromCorrupt).toBe(true);
      expect(recovered.state.complaints).toEqual([]);
    }

    saveMonitorState({
      selectedState: 'KA',
      selectedSeason: 'rabi',
      selectedDepartment: 'cada',
      completedStepIds: ['step-identify-outlet'],
      complaints: [
        {
          ...SAMPLE_COMPLAINTS[0],
          summary: 'Dry channel note phone 9876543210',
        },
      ],
    });
    const reloaded = loadMonitorState();
    expect(reloaded.state.selectedState).toBe('KA');
    expect(reloaded.state.complaints[0].summary).not.toContain('9876543210');
  });
});
