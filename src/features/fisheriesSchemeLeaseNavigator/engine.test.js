import { describe, expect, it } from 'vitest';
import {
  BENEFICIARY_TYPES,
  DEPARTMENT_TRACKS,
  LEASE_NOTICE_STATUSES,
  LOCALITY_TIERS,
  SCHEME_CATEGORIES,
  SERVICE_VARIATIONS,
  SOURCE_DATA_STATUSES,
  WATERBODY_TYPES,
} from './schema.js';
import {
  FISHERIES_SCHEMES,
  OFFICIAL_SOURCES,
  SAMPLE_CASES,
  SAMPLE_LEASE_NOTICES,
} from './catalog.js';
import {
  appendCaseTimelineEvent,
  buildDistrictChecklist,
  computeCaseStageProgress,
  computeChecklistProgress,
  createDraftCase,
  evaluateNoticeTimeline,
  evaluateSourceFreshness,
  exportCaseAsJson,
  exportCaseAsText,
  exportCasesAsCsv,
  filterLeaseNotices,
  filterSchemes,
  resolveJurisdictionWorkflow,
  summarizeSourceHealth,
} from './engine.js';
import {
  clearMemoryFallbackForTests,
  loadNavigatorState,
  resetNavigatorState,
  saveNavigatorState,
} from './storage.js';

function makeMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('source freshness & unavailable/conflicting/undated handling', () => {
  it('flags active, stale (>180d), unavailable, conflicting, and missing-date sources properly', () => {
    const byId = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

    const active = evaluateSourceFreshness(byId.get('src-dof-central'), '2026-12-29');
    expect(active.status).toBe(SOURCE_DATA_STATUSES.ACTIVE);
    expect(active.clickable).toBe(true);
    expect(active.badge).toBe('[VERIFIED]');

    const stale = evaluateSourceFreshness(byId.get('src-wb-fisheries-stale'), '2026-12-29');
    expect(stale.status).toBe(SOURCE_DATA_STATUSES.STALE);
    expect(stale.isStale).toBe(true);
    expect(stale.badge).toBe('[STALE]');
    expect(stale.daysSinceVerified).toBeGreaterThan(180);

    const unavailable = evaluateSourceFreshness(byId.get('src-district-lease-unavailable'), '2026-12-29');
    expect(unavailable.status).toBe(SOURCE_DATA_STATUSES.UNAVAILABLE);
    expect(unavailable.clickable).toBe(false);
    expect(unavailable.safeUrl).toBe('');
    expect(unavailable.badge).toBe('[UNAVAILABLE]');

    const conflict = evaluateSourceFreshness(byId.get('src-ap-fisheries-conflict'), '2026-12-29');
    expect(conflict.status).toBe(SOURCE_DATA_STATUSES.CONFLICTING);
    expect(conflict.badge).toBe('[CONFLICTING]');

    const missingDate = evaluateSourceFreshness(byId.get('src-local-circular-undated'), '2026-12-29');
    expect(missingDate.status).toBe(SOURCE_DATA_STATUSES.INCOMPLETE);
    expect(missingDate.isMissingDate).toBe(true);
    expect(missingDate.badge).toBe('[MISSING-DATE]');
  });

  it('summarizes catalog health counts accurately', () => {
    const summary = summarizeSourceHealth(OFFICIAL_SOURCES, '2026-12-29');
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.stale).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.incomplete).toBeGreaterThanOrEqual(1);
    expect(summary.needsAttention).toBe(
      summary.stale + summary.unavailable + summary.conflicting + summary.incomplete,
    );
  });
});

describe('multi-jurisdiction resolution, filtering & checklists', () => {
  it('falls back safely to other_state_ut for unknown states and surfaces locality cautions', () => {
    const wf = resolveJurisdictionWorkflow({
      stateId: 'unknown-ut',
      localityTier: LOCALITY_TIERS.SCHEDULED_FIFTH_SIXTH,
      departmentTrack: DEPARTMENT_TRACKS.JOINT_COMMITTEE,
      serviceVariation: SERVICE_VARIATIONS.POND_LEASE_BID,
      referenceDate: '2026-12-29',
    });
    expect(wf.stateProfile.id).toBe('other_state_ut');
    expect(wf.cautions.some((c) => c.includes('PESA'))).toBe(true);
    expect(wf.cautions.some((c) => c.includes('Joint Committee'))).toBe(true);
  });

  it('filters schemes and illustrative pond lease notices accurately', () => {
    const pondSchemes = filterSchemes(FISHERIES_SCHEMES, {
      category: SCHEME_CATEGORIES.POND_DEVELOPMENT,
      beneficiaryType: BENEFICIARY_TYPES.AQUACULTURE_FARMER,
      query: 'renovation',
    });
    expect(pondSchemes.length).toBeGreaterThanOrEqual(1);
    expect(
      filterSchemes(FISHERIES_SCHEMES, { query: 'zzz-no-such-scheme' }),
    ).toEqual([]);

    const openNotices = filterLeaseNotices(SAMPLE_LEASE_NOTICES, {
      status: LEASE_NOTICE_STATUSES.OPEN_NOTICE,
      waterbodyType: WATERBODY_TYPES.GRAM_PANCHAYAT_POND,
    });
    expect(openNotices.length).toBe(1);
    expect(openNotices[0].isIllustrative).toBe(true);
  });

  it('evaluates notice closing date urgency relative to referenceDate', () => {
    expect(evaluateNoticeTimeline({ closingDate: '2026-12-20' }, '2026-12-29').urgency).toBe('closed');
    expect(evaluateNoticeTimeline({ closingDate: '2026-12-29' }, '2026-12-29').urgency).toBe('urgent');
    expect(evaluateNoticeTimeline({ closingDate: '2027-01-03' }, '2026-12-29').urgency).toBe('urgent');
    expect(evaluateNoticeTimeline({ closingDate: '2027-01-25' }, '2026-12-29').urgency).toBe('open');
    expect(evaluateNoticeTimeline({ closingDate: '' }, '2026-12-29').urgency).toBe('unknown');
  });

  it('customizes checklists by context and calculates progress cleanly', () => {
    const shgList = buildDistrictChecklist({
      serviceVariation: SERVICE_VARIATIONS.POND_LEASE_BID,
      beneficiaryType: BENEFICIARY_TYPES.WOMEN_SHG,
      localityTier: LOCALITY_TIERS.GRAM_PANCHAYAT,
      waterbodyType: WATERBODY_TYPES.BEEL_OXBOW_LAKE,
    });
    expect(shgList.some((i) => i.id === 'chk-group-resolution')).toBe(true);
    expect(shgList.some((i) => i.id === 'chk-large-waterbody-noc')).toBe(true);

    const progress = computeChecklistProgress(shgList, {
      'chk-notice-copy': true,
      'chk-group-resolution': true,
    });
    expect(progress.completed).toBe(2);
    expect(progress.percent).toBe(Math.round((2 / shgList.length) * 100));

    expect(computeCaseStageProgress('sanction_or_appeal')).toEqual({
      stageIndex: 5,
      stepNumber: 6,
      totalSteps: 6,
      percent: 100,
    });
  });
});

describe('drafts, masked exports & storage recovery', () => {
  it('creates sanitized drafts, appends events, and exports redacted JSON/CSV/text', () => {
    const draft = createDraftCase(
      {
        title: '=FORMULA pond lease 9876543210',
        stateId: 'up',
        maskedRef: 'NOTICE-2026-4455X',
        notes: 'Aadhaar 1234 5678 9012, email a@example.org',
      },
      '2026-12-29',
    );
    expect(draft.title).toContain('[REDACTED_PHONE]');
    expect(draft.maskedRef).toBe('[MASKED_REF:**5X]');
    expect(draft.notes).toContain('[REDACTED_AADHAAR]');

    const updated = appendCaseTimelineEvent(
      draft,
      { date: '2026-12-30', stage: 'document_readiness', note: 'Called 9123456789' },
      '2026-12-29',
    );
    expect(updated.timeline).toHaveLength(2);
    expect(updated.timeline[1].note).toContain('[REDACTED_PHONE]');

    const json = exportCaseAsJson(updated);
    expect(json).toContain('Not an official government submission');
    expect(json).not.toContain('9876543210');

    const csv = exportCasesAsCsv([updated]);
    expect(csv).toContain('"\'=FORMULA');

    const txt = exportCaseAsText(updated);
    expect(txt).toContain('NOT submitted to any government portal');
    expect(txt).not.toContain('1234 5678 9012');
  });

  it('recovers from corrupted localStorage and handles failing writes cleanly', () => {
    clearMemoryFallbackForTests();
    const corrupt = makeMockStorage({
      chs_fisheries_scheme_lease_navigator_v1: '{not valid json',
    });
    const loaded = loadNavigatorState(corrupt);
    expect(loaded.recoveredFromError).toBe(true);
    expect(loaded.state.cases.length).toBe(SAMPLE_CASES.length);

    const failingStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const saveRes = saveNavigatorState(loaded.state, failingStorage);
    expect(saveRes.ok).toBe(false);
    expect(saveRes.errorMessage).toContain('Could not save');

    const reset = resetNavigatorState(makeMockStorage());
    expect(reset.cases.length).toBe(SAMPLE_CASES.length);
  });

  it('ensures synthetic sample cases contain no real PII markers', () => {
    for (const c of SAMPLE_CASES) {
      expect(c.isSyntheticSample).toBe(true);
      expect(c.maskedRef.startsWith('[MASKED_REF:')).toBe(true);
    }
  });
});
