import { describe, expect, it } from 'vitest';
import { OFFICIAL_NOTICES, OFFICIAL_SOURCES } from './catalog.js';
import {
  auditCatalogHealth,
  buildCommunityReportRecord,
  buildVerificationWorkspace,
  evaluateNoticeVerification,
  evaluateSourceHealth,
  exportVerificationCsv,
  exportVerificationJson,
  filterNotices,
  findConflictPairs,
  resolveJurisdiction,
} from './engine.js';
import {
  clearAllHubStorage,
  loadCommunityReports,
  saveCommunityReports,
} from './storage.js';

const REF_DATE = '2026-12-29';

describe('verification engine', () => {
  it('evaluates all 6 official verification states accurately', () => {
    const byId = new Map(OFFICIAL_NOTICES.map((n) => [n.id, n]));

    expect(evaluateNoticeVerification(byId.get('ntc-mh-mlc-rabi-v2'), REF_DATE).status).toBe(
      'verified_current',
    );
    expect(evaluateNoticeVerification(byId.get('ntc-mh-mlc-rabi-v1'), REF_DATE).status).toBe(
      'superseded',
    );
    expect(evaluateNoticeVerification(byId.get('ntc-mh-klb-conflict-a'), REF_DATE).status).toBe(
      'conflicting_notices',
    );
    expect(evaluateNoticeVerification(byId.get('ntc-pb-scb-warabandi'), REF_DATE).status).toBe(
      'aging_review_due',
    );
    expect(evaluateNoticeVerification(byId.get('ntc-up-ssb-stale-osrabandi'), REF_DATE).status).toBe(
      'stale_needs_reverification',
    );
    expect(evaluateNoticeVerification(byId.get('ntc-pb-scb-closure-missing'), REF_DATE).status).toBe(
      'unavailable_record',
    );
    expect(
      evaluateNoticeVerification(byId.get('ntc-pb-scb-closure-missing'), REF_DATE).isConfirmedFact,
    ).toBe(false);
  });

  it('audits catalog health with all six notice states represented', () => {
    const health = auditCatalogHealth(REF_DATE);
    expect(health.totalOfficialNotices).toBe(OFFICIAL_NOTICES.length);
    expect(health.totalOfficialSources).toBe(OFFICIAL_SOURCES.length);
    expect(health.noticeCounts.verified_current).toBeGreaterThan(0);
    expect(health.noticeCounts.aging_review_due).toBeGreaterThan(0);
    expect(health.noticeCounts.stale_needs_reverification).toBeGreaterThan(0);
    expect(health.noticeCounts.conflicting_notices).toBeGreaterThan(0);
    expect(health.noticeCounts.superseded).toBeGreaterThan(0);
    expect(health.noticeCounts.unavailable_record).toBeGreaterThan(0);
    expect(health.hasActiveConflicts).toBe(true);
    expect(health.hasUnavailableRecords).toBe(true);
  });

  it('detects conflict pairs and lists specific disagreements without auto-resolving', () => {
    const pairs = findConflictPairs(OFFICIAL_NOTICES);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].disagreements.some((d) => d.includes('1100 cusecs vs 650 cusecs'))).toBe(
      true,
    );
  });

  it('falls back safely to unverified jurisdiction when state is unmapped', () => {
    const fallback = resolveJurisdiction('UNKNOWN');
    expect(fallback.id).toBe('OTHER');
    expect(fallback.isVerifiedFallback).toBe(true);

    const ws = buildVerificationWorkspace({
      stateCode: 'OTHER',
      canalSystemId: 'other-unlisted',
      roleId: 'tail_end_user',
      referenceDate: REF_DATE,
    });
    expect(ws.reviewFlags.some((f) => f.code === 'unverified_jurisdiction')).toBe(true);
    expect(ws.reviewFlags.some((f) => f.code === 'no_mapped_notices')).toBe(true);
    expect(ws.reviewFlags.some((f) => f.code === 'tail_end_advisory')).toBe(true);
    expect(ws.derivedSummary.isOfficialFact).toBe(false);
  });

  it('evaluates source health properly across statuses', () => {
    const statuses = new Set(
      OFFICIAL_SOURCES.map((s) => evaluateSourceHealth(s, REF_DATE).status),
    );
    expect(statuses.has('verified_current')).toBe(true);
    expect(statuses.has('aging_review_due')).toBe(true);
    expect(statuses.has('stale_needs_reverification')).toBe(true);
    expect(statuses.has('conflicting_notices')).toBe(true);
    expect(statuses.has('superseded')).toBe(true);
    expect(statuses.has('unavailable_record')).toBe(true);
  });

  it('filters notices accurately and returns empty array for unmatched queries', () => {
    expect(filterNotices({ query: 'warabandi', referenceDate: REF_DATE }).length).toBe(1);
    expect(filterNotices({ query: 'zzzz-no-such-canal', referenceDate: REF_DATE })).toEqual([]);
  });

  it('keeps community reports strictly unverified on build and storage reload', () => {
    clearAllHubStorage();
    const record = buildCommunityReportRecord({
      draft: {
        canalSystemId: 'mh-mula-left',
        category: 'water_not_reached',
        reach: 'tail',
        observedDate: '2026-12-28',
        note: 'No flow seen; contact 9876543210 if needed.',
      },
      canalSystemName: 'Mula Left Bank Canal',
    });
    expect(record.isOfficialFact).toBe(false);
    expect(record.note).toContain('[REDACTED-PHONE]');

    saveCommunityReports([
      { ...record, isOfficialFact: true, verifiedOfficial: true },
    ]);
    const reloaded = loadCommunityReports();
    expect(reloaded[0].isOfficialFact).toBe(false);
    expect(reloaded[0].verifiedOfficial).toBe(false);
    expect(reloaded[0].reviewState).toBe('unverified_community_report');
    clearAllHubStorage();
  });

  it('neutralizes formulas in CSV and keeps community reports segregated in JSON exports', () => {
    const ws = buildVerificationWorkspace({
      stateCode: 'MH',
      canalSystemId: 'mh-kukadi-rabi',
      roleId: 'farmer',
      referenceDate: REF_DATE,
    });
    const csv = exportVerificationCsv({
      notices: [
        {
          ...ws.systemNotices[0],
          title: '=HYPERLINK("http://evil.example")',
        },
      ],
      checklist: ws.checklist,
      checkedIds: [ws.checklist[0].id],
      referenceDate: REF_DATE,
    });
    expect(csv).toContain(`"'=HYPERLINK`);

    const jsonText = exportVerificationJson({
      workspace: ws,
      checkedIds: [ws.checklist[0].id],
      verificationNotes: [],
      communityReports: [
        {
          id: 'comm-1',
          note: 'Tail reach dry.',
          isOfficialFact: true,
        },
      ],
      correctionDrafts: [],
      referenceDate: REF_DATE,
    });
    const parsed = JSON.parse(jsonText);
    expect(Array.isArray(parsed.officialReferenceNotices)).toBe(true);
    expect(Array.isArray(parsed.unverifiedCommunityReports)).toBe(true);
    expect(parsed.unverifiedCommunityReports[0].isOfficialFact).toBe(false);
    expect(parsed.unverifiedCommunityReports[0].verifiedOfficial).toBe(false);
  });
});
