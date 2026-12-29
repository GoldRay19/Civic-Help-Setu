import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  DOCUMENT_CHECKLIST_ITEMS,
  JURISDICTION_CATALOG,
  SYNTHETIC_SAMPLE_CASES,
  VERSIONED_NOTICES,
  WARD_DIRECTORY,
} from './catalog.js';
import {
  buildCsvExport,
  buildNoticeVersionChains,
  buildSegregatedExport,
  buildTextSummary,
  computeChecklistProgress,
  computeObjectionWindow,
  evaluateFreshness,
  filterJurisdictions,
  filterNotices,
  filterWardLinks,
  summarizeFreshnessCounts,
  summarizeUserTimelineByProject,
} from './engine.js';

describe('evaluateFreshness', () => {
  it('applies stricter 90-day staleness threshold to local updates than 180-day verified rules', () => {
    const localAge100 = evaluateFreshness(
      { ruleTier: 'local_update', lastVerifiedAt: '2026-09-20', sourceStatus: 'current' },
      '2026-12-29',
    );
    expect(localAge100.status).toBe('stale');
    expect(localAge100.thresholdDays).toBe(90);

    const verifiedAge100 = evaluateFreshness(
      { ruleTier: 'verified_rule', lastVerifiedAt: '2026-09-20', sourceStatus: 'current' },
      '2026-12-29',
    );
    expect(verifiedAge100.status).toBe('current');
    expect(verifiedAge100.thresholdDays).toBe(180);
  });

  it('handles unavailable, conflicting, superseded, unverified, and future-dated records explicitly', () => {
    expect(evaluateFreshness({ sourceStatus: 'unavailable', lastVerifiedAt: '2026-12-29' }).status).toBe('unavailable');
    expect(evaluateFreshness({ sourceStatus: 'conflicting', lastVerifiedAt: '2026-12-29' }).status).toBe('conflicting');
    expect(evaluateFreshness({ sourceStatus: 'superseded', lastVerifiedAt: '2026-12-29' }).status).toBe('superseded');
    expect(evaluateFreshness({ sourceStatus: 'current', lastVerifiedAt: null }).status).toBe('unverified');
    expect(evaluateFreshness({ sourceStatus: 'current', lastVerifiedAt: '2027-02-01' }, '2026-12-29').status).toBe('unverified');
  });
});

describe('multi-jurisdiction filters and notice version chains', () => {
  it('filters authorities and wards across state, service track, and freshness', () => {
    const mh = filterJurisdictions(JURISDICTION_CATALOG, { state: 'Maharashtra' }, CATALOG_REFERENCE_DATE);
    expect(mh).toHaveLength(1);
    expect(mh[0].id).toBe('mh-sra-mumbai');

    const staleOnly = filterJurisdictions(JURISDICTION_CATALOG, { freshness: 'stale' }, CATALOG_REFERENCE_DATE);
    expect(staleOnly.map((j) => j.id)).toContain('ka-ksdb-bengaluru');

    const odWards = filterWardLinks(WARD_DIRECTORY, { state: 'Odisha' }, CATALOG_REFERENCE_DATE);
    expect(odWards).toHaveLength(1);
    expect(odWards[0].sourceStatus).toBe('unavailable');
  });

  it('separates verified rules from local updates and preserves superseded history when enabled', () => {
    const verified = filterNotices(
      VERSIONED_NOTICES,
      { ruleTier: 'verified_rule', includeSuperseded: true },
      CATALOG_REFERENCE_DATE,
    );
    expect(verified.every((n) => n.ruleTier === 'verified_rule')).toBe(true);

    const withoutSuperseded = filterNotices(
      VERSIONED_NOTICES,
      { ruleTier: 'local_update', includeSuperseded: false },
      CATALOG_REFERENCE_DATE,
    );
    expect(withoutSuperseded.some((n) => n.sourceStatus === 'superseded')).toBe(false);

    const withSuperseded = filterNotices(
      VERSIONED_NOTICES,
      { ruleTier: 'local_update', includeSuperseded: true },
      CATALOG_REFERENCE_DATE,
    );
    const chains = buildNoticeVersionChains(withSuperseded, CATALOG_REFERENCE_DATE);
    const mhChain = chains.find((c) => c.seriesId === 'series-mh-ward-sample');
    expect(mhChain.supersededCount).toBe(2);
    expect(mhChain.versions).toHaveLength(3);
    expect(mhChain.versions[1].changesFromPrev.length).toBeGreaterThan(0);

    const conflictChain = chains.find((c) => c.seriesId === 'series-tn-local-conflict');
    expect(conflictChain.hasConflict).toBe(true);
  });

  it('summarizes freshness attention counts across catalog notices', () => {
    const counts = summarizeFreshnessCounts(VERSIONED_NOTICES, CATALOG_REFERENCE_DATE);
    expect(counts.stale).toBeGreaterThanOrEqual(1);
    expect(counts.unavailable).toBeGreaterThanOrEqual(1);
    expect(counts.conflicting).toBeGreaterThanOrEqual(2);
    expect(counts.unverified).toBeGreaterThanOrEqual(1);
    expect(counts.superseded).toBe(2);
  });
});

describe('computeObjectionWindow edge cases', () => {
  it('detects open, closing_soon, due_today, passed, not_started, and explicit deadline override', () => {
    expect(
      computeObjectionWindow({ noticeDate: '2026-12-20', windowDays: 30, asOfDate: '2026-12-29' }).windowState,
    ).toBe('open');
    expect(
      computeObjectionWindow({ noticeDate: '2026-12-01', windowDays: 30, asOfDate: '2026-12-29' }).windowState,
    ).toBe('closing_soon');
    expect(
      computeObjectionWindow({ noticeDate: '2026-11-29', windowDays: 30, asOfDate: '2026-12-29' }).windowState,
    ).toBe('due_today');
    expect(
      computeObjectionWindow({ noticeDate: '2026-11-01', windowDays: 30, asOfDate: '2026-12-29' }).windowState,
    ).toBe('passed');
    expect(
      computeObjectionWindow({ noticeDate: '2027-01-05', windowDays: 30, asOfDate: '2026-12-29' }).windowState,
    ).toBe('not_started');

    const override = computeObjectionWindow({
      noticeDate: '2026-12-01',
      windowDays: 15,
      holidayBufferDays: 2,
      explicitDeadline: '2026-12-30',
      asOfDate: '2026-12-29',
    });
    expect(override.valid).toBe(true);
    expect(override.computedDeadline).toBe('2026-12-30');
    expect(override.daysRemaining).toBe(1);
    expect(override.advisory).toMatch(/overrides formula date/i);
  });
});

describe('checklist progress, timeline grouping, and segregated exports', () => {
  it('computes filtered checklist progress accurately', () => {
    const progress = computeChecklistProgress(
      DOCUMENT_CHECKLIST_ITEMS,
      ['doc-survey-notice', 'doc-survey-slip'],
      'survey',
      'all',
    );
    expect(progress.total).toBe(3);
    expect(progress.checked).toBe(2);
    expect(progress.requiredChecked).toBe(2);
    expect(progress.requiredTotal).toBe(2);
    expect(progress.percent).toBe(67);
  });

  it('groups synthetic entries by project alias and links draft + objection', () => {
    const groups = summarizeUserTimelineByProject(SYNTHETIC_SAMPLE_CASES);
    const west = groups.find((g) => g.projectKey === 'SYNTH-CLUSTER-WEST-A');
    expect(west.hasDraftAndObjection).toBe(true);
    expect(west.entries[0].maskedReference).toContain('****');
  });

  it('segregates verified rules, local updates, and user notes and neutralizes CSV formulas', () => {
    const payload = buildSegregatedExport({
      asOfDate: CATALOG_REFERENCE_DATE,
      filters: { state: 'all' },
      jurisdictions: JURISDICTION_CATALOG,
      wards: WARD_DIRECTORY,
      notices: VERSIONED_NOTICES,
      checklistItems: DOCUMENT_CHECKLIST_ITEMS,
      checkedDocIds: ['doc-survey-notice'],
      userEntries: [
        {
          id: 'u-1',
          label: '=HYPERLINK("https://evil.example","bad")',
          projectKey: 'CLUSTER-1',
          referenceCode: 'SRA-W12-042',
          recordType: 'draft_list',
          stageId: 'draft_list',
          state: 'Maharashtra',
          wardLabel: 'Example Ward',
          eventDate: '2026-12-10',
          eligibilityNote: 'Aadhaar 2345 6789 0123 noted accidentally',
        },
      ],
    });

    expect(payload.verified_official_reference.rules.length).toBeGreaterThan(0);
    expect(payload.local_updates.length).toBeGreaterThan(0);
    expect(payload.user_entered_notes.records[0].entrySource).toBe('user_entered');
    expect(payload.user_entered_notes.records[0].note).not.toContain('2345 6789 0123');

    const text = buildTextSummary(payload);
    expect(text).toContain('DISCLAIMER:');
    expect(text).toContain('1. VERIFIED OFFICIAL RULES');
    expect(text).toContain('2. LOCAL / WARD UPDATES');
    expect(text).toContain('3. USER-ENTERED PRIVATE NOTES');

    const csv = buildCsvExport(payload);
    expect(csv).toContain("'=HYPERLINK");
  });
});
