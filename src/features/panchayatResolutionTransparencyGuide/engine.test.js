import { describe, expect, it } from 'vitest';
import {
  ILLUSTRATIVE_COMMUNITY_REPORTS,
  ILLUSTRATIVE_OFFICIAL_RECORDS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildCsvExport,
  buildJsonExport,
  buildPlainTextSummary,
  buildSourceCorrectionDraft,
  createCommunityReport,
  createOfficialWorkEntry,
  detectRecordConflicts,
  evaluateReviewQueue,
  evaluateSourceFreshness,
  filterOfficialSources,
  resolveAuthorityAndWorkflow,
} from './engine.js';
import {
  clearTransparencyState,
  loadTransparencyState,
  resetMemoryFallbackForTests,
  saveTransparencyState,
} from './storage.js';

describe('panchayat transparency workflow engine (#7495)', () => {
  it('classifies verified, aging, stale, incomplete, conflicting, and unavailable sources accurately', () => {
    const ref = '2026-12-29';
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-egramswaraj'), ref).status).toBe('verified');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-lgd'), ref).status).toBe('aging');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-up-prd-stale'), ref).status).toBe('stale');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-od-pr-incomplete'), ref).status).toBe('incomplete');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-mp-darpan-conflict'), ref).status).toBe('conflicting');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-br-portal-unavail'), ref).status).toBe('unavailable');
  });

  it('maps jurisdiction-specific authorities, PESA caveats, and uncertain rules', () => {
    const mpPesa = resolveAuthorityAndWorkflow({
      stateCode: 'MP',
      localTier: 'block_samiti',
      workCategoryId: 'irrigation_ponds',
      scheduleArea: 'fifth_schedule_pesa',
      resolutionType: 'revised_estimate',
      referenceDate: '2026-12-29',
    });
    expect(mpPesa.selectedTierLabel).toContain('Janpad Panchayat');
    expect(mpPesa.applicableSources.some((s) => s.id === 'src-pesa-tribal')).toBe(true);
    expect(mpPesa.applicableSources.some((s) => s.id === 'src-nrega-works')).toBe(true);
    expect(mpPesa.checklist.some((d) => d.id === 'doc-pesa-consent')).toBe(true);
    expect(mpPesa.uncertaintyNotices.some((n) => n.includes('PESA'))).toBe(true);
    expect(mpPesa.uncertaintyNotices.some((n) => n.includes('Revised Estimate'))).toBe(true);

    const klWrongPesa = resolveAuthorityAndWorkflow({
      stateCode: 'KL',
      scheduleArea: 'fifth_schedule_pesa',
      referenceDate: '2026-12-29',
    });
    expect(klWrongPesa.uncertaintyNotices.some((n) => n.includes('not flagged as a Fifth Schedule state'))).toBe(true);

    const upPlan = resolveAuthorityAndWorkflow({
      stateCode: 'UP',
      workCategoryId: 'mgnrega_gpdp',
      referenceDate: '2026-12-29',
    });
    expect(upPlan.hasUncertainRules).toBe(true);
    expect(upPlan.checklist.some((d) => d.id === 'doc-site-board')).toBe(false);
  });

  it('filters official sources by state, tier, freshness, and query', () => {
    const cautionOnly = filterOfficialSources({ freshnessFilter: 'needs_attention', referenceDate: '2026-12-29' });
    expect(cautionOnly.length).toBeGreaterThanOrEqual(5);
    expect(cautionOnly.every((s) => s.freshness.needsCaution)).toBe(true);

    const auditHit = filterOfficialSources({ search: 'auditonline', tier: 'central', referenceDate: '2026-12-29' });
    expect(auditHit.map((s) => s.id)).toContain('src-auditonline');

    const empty = filterOfficialSources({ search: 'nonexistent-keyword-xyz', referenceDate: '2026-12-29' });
    expect(empty).toHaveLength(0);
  });

  it('validates official work entries, enforces date ordering, redacts PII, and stays unconfirmed', () => {
    const bad = createOfficialWorkEntry({
      maskedWorkRef: '9876543210',
      stateCode: 'MH',
      workCategoryId: 'roads_drainage',
      stageId: 'resolution_minuted',
      statusId: 'reported_complete',
      resolutionDate: '2026-06-01',
      portalUpdatedDate: '2026-05-01',
      sanctionedAmountInr: '-500',
      shortTitle: 'Bad',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.maskedWorkRef).toBeTruthy();
    expect(bad.errors.portalUpdatedDate).toBeTruthy();
    expect(bad.errors.sanctionedAmountInr).toBeTruthy();
    expect(bad.errors.shortTitle).toBeTruthy();

    const good = createOfficialWorkEntry({
      maskedWorkRef: 'gp-mh-2026-041',
      stateCode: 'MH',
      workCategoryId: 'roads_drainage',
      stageId: 'execution_geo_tagging',
      statusId: 'reported_complete',
      resolutionDate: '2026-05-01',
      portalUpdatedDate: '2026-09-15',
      sanctionedAmountInr: '500000',
      shortTitle: 'Culvert repair near ward 2',
      officialSummaryNote: 'Sarpanch: Ajay More phone 9876543210 verified online snapshot',
    });
    expect(good.ok).toBe(true);
    expect(good.entry.maskedWorkRef).toBe('GP-MH-2026-041');
    expect(good.entry.officiallyConfirmed).toBe(false);
    expect(good.entry.officialSummaryNote).toContain('[REDACTED-NAME]');
    expect(good.entry.officialSummaryNote).toContain('[REDACTED-PHONE]');
    expect(good.redactions.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps unverified community reports separate and detects mismatches without confirming reports', () => {
    const badCom = createCommunityReport({
      stateCode: 'MH',
      observationType: 'partial_or_poor_quality',
      observedDate: 'bad-date',
      reporterTag: '9876543210',
      observationSummary: 'short',
    });
    expect(badCom.ok).toBe(false);
    expect(badCom.errors.observedDate).toBeTruthy();
    expect(badCom.errors.reporterTag).toBeTruthy();
    expect(badCom.errors.observationSummary).toBeTruthy();

    const goodOff = createOfficialWorkEntry({
      maskedWorkRef: 'GP-MH-2026-099',
      stateCode: 'MH',
      workCategoryId: 'roads_drainage',
      stageId: 'social_audit_completion',
      statusId: 'reported_complete',
      resolutionDate: '2026-04-01',
      portalUpdatedDate: '2026-10-01',
      sanctionedAmountInr: 400000,
      shortTitle: 'Approach road concreting',
    });

    const goodCom = createCommunityReport({
      linkedWorkRef: 'GP-MH-2026-099',
      stateCode: 'MH',
      observationType: 'partial_or_poor_quality',
      observedDate: '2026-10-15',
      reportedAmountInr: 550000,
      observationSummary: 'Only partial stretch laid; site board shows INR 550000, contact test@example.org',
    });

    expect(goodCom.ok).toBe(true);
    expect(goodCom.report.provenance).toBe('unverified_community_report');
    expect(goodCom.report.reviewState).toBe('unverified_pending_official_check');
    expect(goodCom.report.officiallyConfirmed).toBe(false);
    expect(goodCom.report.observationSummary).toContain('[REDACTED-EMAIL]');

    const conflict = detectRecordConflicts(goodOff.entry, [goodCom.report]);
    expect(conflict.conflictSeverity).toBe('material_mismatch');
    expect(conflict.linkedUnverifiedCount).toBe(1);
    expect(conflict.flags.some((f) => f.includes('NOT treated as confirmed fact'))).toBe(true);
    expect(conflict.flags.some((f) => f.includes('Amount variance >10%'))).toBe(true);
    expect(goodOff.entry.officiallyConfirmed).toBe(false);
  });

  it('builds non-transmitted correction drafts and safe separated JSON/CSV/TXT exports', () => {
    const badDraft = buildSourceCorrectionDraft({
      sourceId: 'missing-id',
      issueType: 'outdated_url',
      replacementUrl: 'https://evil.example.com/',
      description: 'too short',
    });
    expect(badDraft.ok).toBe(false);

    const goodDraft = buildSourceCorrectionDraft({
      sourceId: 'src-up-prd-stale',
      issueType: 'rule_update',
      replacementUrl: 'https://panchayatiraj.up.nic.in/',
      description: 'Updated circular date posted; contact clerk@example.org not needed.',
    });
    expect(goodDraft.ok).toBe(true);
    expect(goodDraft.draft.transmitted).toBe(false);
    expect(goodDraft.draft.redactedDescription).toContain('[REDACTED-EMAIL]');

    const json = JSON.parse(
      buildJsonExport({
        officialEntries: ILLUSTRATIVE_OFFICIAL_RECORDS,
        communityReports: ILLUSTRATIVE_COMMUNITY_REPORTS,
        checkedDocs: ['doc-resolution-copy'],
        referenceDate: '2026-12-29',
      }),
    );
    expect(json.officialReferenceLogs).toHaveLength(2);
    expect(json.unverifiedCommunityReports).toHaveLength(1);
    expect(json.unverifiedCommunityReports[0].officiallyConfirmed).toBe(false);

    const csv = buildCsvExport(
      [
        {
          ...ILLUSTRATIVE_OFFICIAL_RECORDS[0],
          officialSummaryNote: '=HYPERLINK("http://bad")',
        },
      ],
      ILLUSTRATIVE_COMMUNITY_REPORTS,
    );
    expect(csv).toContain('UNVERIFIED_COMMUNITY_REPORT');
    expect(csv).toContain('"\'=HYPERLINK(""http://bad"")"');

    const plan = resolveAuthorityAndWorkflow({ stateCode: 'MP', referenceDate: '2026-12-29' });
    const txt = buildPlainTextSummary(plan, ILLUSTRATIVE_OFFICIAL_RECORDS, ILLUSTRATIVE_COMMUNITY_REPORTS);
    expect(txt).toContain('Official Reference Logs (Local): 2');
    expect(txt).toContain('Unverified Community Reports (Separate Lane): 1');

    const queue = evaluateReviewQueue(
      ILLUSTRATIVE_OFFICIAL_RECORDS,
      ILLUSTRATIVE_COMMUNITY_REPORTS,
      OFFICIAL_SOURCES,
      '2026-12-29',
    );
    expect(queue.officialSampleCount).toBe(2);
    expect(queue.communityUnverifiedCount).toBe(1);
    expect(queue.sourcesNeedingAttention).toBeGreaterThanOrEqual(5);
  });

  it('recovers gracefully from corrupt payloads and uses memory fallback when localStorage is absent', () => {
    resetMemoryFallbackForTests();
    const saved = saveTransparencyState({
      officialRefEntries: ILLUSTRATIVE_OFFICIAL_RECORDS,
      communityReports: ILLUSTRATIVE_COMMUNITY_REPORTS,
      checkedDocs: ['doc-meeting-notice'],
      workflowConfig: {
        showUncertainRules: true,
        requireOfflineFallback: false,
        sourceFilterMode: 'needs_attention',
      },
    });
    expect(saved.mode).toBe('memory');
    const loaded = loadTransparencyState();
    expect(loaded.officialRefEntries).toHaveLength(2);
    expect(loaded.communityReports).toHaveLength(1);
    expect(loaded.checkedDocs).toEqual(['doc-meeting-notice']);
    expect(clearTransparencyState().officialRefEntries).toHaveLength(0);
  });
});
