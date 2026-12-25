import { describe, it, expect } from 'vitest';
import {
  DOCUMENT_READINESS_STATUS,
  FRAMEWORK_TIERS,
  LINK_HEALTH_STATUS,
  SCHEME_LIFECYCLE_STATUS,
  SOURCE_REVIEW_DRAFT_STATUS,
  SOURCE_REVIEW_ISSUE_TYPES,
  SOURCE_EVALUATION_STATUS,
  WORK_ARRANGEMENT_IDS,
} from '../data/gigWorkerJourneyData.js';
import {
  buildArrangementPath,
  buildEligibilityEvidenceChecklist,
  buildPrintableJourneySummary,
  buildStateJourneyView,
  createTimelineEntry,
  createSourceCorrectionDraft,
  evaluateSchemeSourceStatus,
  exportJourneySummaryJson,
  exportJourneySummaryMarkdown,
  exportSourceCorrectionDraftsJson,
  sortTimelineEntries,
  summarizeDocumentReadiness,
  updateTimelineEntry,
  validateDocumentReadinessUpdate,
  validateNoCredentialsOrSensitivePII,
} from './gigWorkerJourneyService.js';

describe('gigWorkerJourneyService (#3780)', () => {
  it('keeps district context separate from verified central and state rules', () => {
    const view = buildStateJourneyView({
      state: 'Karnataka',
      district: 'Mysuru',
      arrangement: 'platform',
      referenceDate: '2026-12-19',
    });
    expect(view.state).toBe('Karnataka');
    expect(view.district).toBe('Mysuru');
    expect(view.jurisdictionScope.central.level).toBe('CENTRAL');
    expect(view.jurisdictionScope.state.state).toBe('Karnataka');
    expect(view.jurisdictionScope.district.status).toBe('CONTEXT_ONLY_UNVERIFIED');
    expect(view.jurisdictionScope.district.verifiedRuleCount).toBe(0);
    expect(view.jurisdictionScope.district.message).toContain('no district-specific');

    const privateValue = buildStateJourneyView({ state: 'Karnataka', district: '9876543210' });
    expect(privateValue.district).toBe('');
    expect(privateValue.jurisdictionScope.district.status).toBe('INPUT_REJECTED_FOR_PRIVACY');

    const summary = buildPrintableJourneySummary({ state: 'Karnataka', district: 'Mysuru' });
    expect(exportJourneySummaryMarkdown(summary)).toContain('Mysuru');
  });

  it('validates, deduplicates, privacy-checks, and labels source correction drafts as unsubmitted', () => {
    const input = {
      schemeId: 'central_eshram_nduw',
      state: 'Rajasthan',
      district: 'Jaipur',
      issueType: SOURCE_REVIEW_ISSUE_TYPES.BROKEN_LINK,
      sourceUrl: 'https://eshram.gov.in/',
      note: 'The source link appears to have moved.',
      id: 'draft-1',
      createdAt: '2026-12-19T12:00:00.000Z',
    };
    const created = createSourceCorrectionDraft(input);
    expect(created.ok).toBe(true);
    expect(created.entry.status).toBe(SOURCE_REVIEW_DRAFT_STATUS);
    expect(created.entry.submitted).toBe(false);
    expect(createSourceCorrectionDraft(input, [created.entry])).toMatchObject({
      ok: true,
      duplicate: true,
      entry: { id: 'draft-1' },
    });

    expect(createSourceCorrectionDraft({ ...input, sourceUrl: 'javascript:alert(1)' }).ok).toBe(false);
    expect(createSourceCorrectionDraft({ ...input, note: 'Call me at 9876543210' }).ok).toBe(false);
    expect(createSourceCorrectionDraft({ ...input, issueType: 'unknown' }).ok).toBe(false);
    expect(createSourceCorrectionDraft({ ...input, id: '9876543210' }).ok).toBe(false);

    const exported = JSON.parse(exportSourceCorrectionDraftsJson([created.entry]));
    expect(exported.submitted).toBe(false);
    expect(exported.drafts[0].status).toBe(SOURCE_REVIEW_DRAFT_STATUS);
    expect(exported.notice).toContain('No report was sent');
  });

  it('separates central framework from state-specific implementation for notified states', () => {
    const rj = buildStateJourneyView({ state: 'Rajasthan', arrangement: 'platform' });
    expect(rj.centralSchemes.every((s) => s.tier === FRAMEWORK_TIERS.CENTRAL)).toBe(true);
    expect(rj.stateSchemes.every((s) => s.tier === FRAMEWORK_TIERS.STATE)).toBe(true);
    expect(rj.hasActiveVerifiedStateScheme).toBe(true);
    expect(rj.hasActiveStateSchemeForArrangement).toBe(true);
    expect(rj.stateCoverageGap.status).toBe('STATE_BOARD_NOTIFIED');

    const ka = buildStateJourneyView({ state: 'Karnataka', arrangement: 'platform' });
    expect(ka.hasActiveVerifiedStateScheme).toBe(true);
    expect(ka.stateSchemes[0].evaluation.isClaimedActive).toBe(true);
  });

  it('handles state coverage gaps across draft, stale/conflicting, broken-link, and unmapped states', () => {
    // Draft-only state (Telangana)
    const tg = buildStateJourneyView({ state: 'Telangana', arrangement: 'platform' });
    expect(tg.hasActiveVerifiedStateScheme).toBe(false);
    expect(tg.stateCoverageGap.status).toBe('DRAFT_ONLY_COVERAGE_GAP');
    expect(tg.staleSourceWarnings.some((w) => w.sourceStatus === SOURCE_EVALUATION_STATUS.DRAFT_OR_PROPOSED)).toBe(true);

    // Stale + conflicting state (Maharashtra)
    const mh = buildStateJourneyView({ state: 'Maharashtra', arrangement: 'platform' });
    expect(mh.hasActiveVerifiedStateScheme).toBe(false);
    expect(mh.stateCoverageGap.status).toBe('UNVERIFIED_OR_STALE_STATE_SCHEME');
    expect(mh.staleSourceWarnings.length).toBeGreaterThanOrEqual(2);

    // Stale link & undated state (Delhi)
    const dl = buildStateJourneyView({ state: 'Delhi', arrangement: 'platform' });
    expect(dl.hasActiveVerifiedStateScheme).toBe(false);

    // State with no notified gig board in catalog (Goa / Uttar Pradesh)
    const goa = buildStateJourneyView({ state: 'Goa', arrangement: 'platform' });
    expect(goa.stateSchemes).toHaveLength(0);
    expect(goa.hasActiveVerifiedStateScheme).toBe(false);
    expect(goa.stateCoverageGap.status).toBe('NO_VERIFIED_STATE_BOARD');
    expect(goa.centralSchemes.length).toBeGreaterThan(0);
  });

  it('never claims a scheme active without a dated, fresh, healthy official source', () => {
    const missingDate = evaluateSchemeSourceStatus(
      {
        id: 's1',
        title: 'Undated State Scheme',
        lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
        versionDate: null,
        effectiveDate: null,
        lastVerifiedAt: '2026-12-10',
        officialSource: { url: 'https://labour.gov.in/', linkHealth: LINK_HEALTH_STATUS.OK },
      },
      '2026-12-19'
    );
    expect(missingDate.isClaimedActive).toBe(false);
    expect(missingDate.sourceStatus).toBe(SOURCE_EVALUATION_STATUS.UNDATED_OR_MISSING_SOURCE);

    const unsafeUrl = evaluateSchemeSourceStatus(
      {
        id: 's2',
        title: 'Unsafe URL Scheme',
        lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
        versionDate: '2026-01-01',
        effectiveDate: '2026-01-01',
        lastVerifiedAt: '2026-12-10',
        officialSource: { url: 'javascript:alert(1)', linkHealth: LINK_HEALTH_STATUS.OK },
      },
      '2026-12-19'
    );
    expect(unsafeUrl.isClaimedActive).toBe(false);
    expect(unsafeUrl.safeSourceUrl).toBeNull();

    const staleSource = evaluateSchemeSourceStatus(
      {
        id: 's3',
        title: 'Aged Verification Scheme',
        lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
        versionDate: '2025-01-01',
        effectiveDate: '2025-01-01',
        lastVerifiedAt: '2026-06-01',
        officialSource: { url: 'https://labour.gov.in/', linkHealth: LINK_HEALTH_STATUS.OK },
      },
      '2026-12-19'
    );
    expect(staleSource.isClaimedActive).toBe(false);
    expect(staleSource.sourceStatus).toBe(SOURCE_EVALUATION_STATUS.STALE_SOURCE);
    expect(staleSource.verificationAgeDays).toBeGreaterThan(90);
    expect(staleSource.staleSourceWarning).toContain('days ago');

    const staleLink = evaluateSchemeSourceStatus(
      {
        id: 's4',
        title: 'Broken Portal Link Scheme',
        lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
        versionDate: '2026-01-01',
        effectiveDate: '2026-01-01',
        lastVerifiedAt: '2026-12-10',
        officialSource: { url: 'https://labour.gov.in/', linkHealth: LINK_HEALTH_STATUS.STALE_LINK },
      },
      '2026-12-19'
    );
    expect(staleLink.isClaimedActive).toBe(false);
    expect(staleLink.sourceStatus).toBe(SOURCE_EVALUATION_STATUS.STALE_LINK);
    expect(staleLink.safeSourceUrl).toBeNull();
  });

  it('produces distinct paths for platform, independent, and mixed-work arrangements', () => {
    const platform = buildArrangementPath(WORK_ARRANGEMENT_IDS.PLATFORM);
    const independent = buildArrangementPath(WORK_ARRANGEMENT_IDS.INDEPENDENT);
    const mixed = buildArrangementPath(WORK_ARRANGEMENT_IDS.MIXED);

    expect(platform.id).toBe('platform');
    expect(independent.id).toBe('independent');
    expect(mixed.id).toBe('mixed');

    expect(platform.registrationFocus).not.toBe(independent.registrationFocus);
    expect(independent.registrationFocus).not.toBe(mixed.registrationFocus);

    // Every arrangement covers all 4 lifecycle stages
    for (const path of [platform, independent, mixed]) {
      expect(path.applicableStages.map((s) => s.id)).toEqual([
        'registration',
        'correction',
        'renewal',
        'grievance',
      ]);
    }

    // Rajasthan notified platform board flags arrangement gap for independent workers
    const rjIndependent = buildStateJourneyView({ state: 'Rajasthan', arrangement: 'independent' });
    expect(rjIndependent.hasActiveVerifiedStateScheme).toBe(true);
    expect(rjIndependent.hasActiveStateSchemeForArrangement).toBe(false);
    expect(rjIndependent.stateCoverageGap.status).toBe('ARRANGEMENT_NOT_COVERED_BY_STATE_BOARD');
  });

  it('builds eligibility evidence checklist without deciding legal eligibility', () => {
    const platformEv = buildEligibilityEvidenceChecklist('platform');
    const independentEv = buildEligibilityEvidenceChecklist('independent');
    const mixedEv = buildEligibilityEvidenceChecklist('mixed');

    for (const checklist of [platformEv, independentEv, mixedEv]) {
      expect(checklist.decidesLegalEligibility).toBe(false);
      expect(checklist.legalEligibilityDecision).toBe('NOT_DECIDED');
      expect(checklist.nonDeterminationNotice).toContain('does NOT decide legal eligibility');
      expect(checklist.items.length).toBeGreaterThan(0);
    }

    expect(independentEv.items.some((i) => i.id === 'ev_aggregator_onboarding')).toBe(false);
    expect(platformEv.items.some((i) => i.id === 'ev_aggregator_onboarding')).toBe(true);
    expect(mixedEv.items.some((i) => i.id === 'ev_epfo_esic_exclusion')).toBe(true);
  });

  it('validates document readiness, manual timeline updates, chronological sort, PII blocking, and summary export', () => {
    const pii = validateNoCredentialsOrSensitivePII({
      note: 'Aadhaar 1234 5678 9012 OTP 987654',
    });
    expect(pii.safe).toBe(false);
    expect(pii.violations).toContain('AADHAAR');
    expect(pii.violations).toContain('OTP_OR_PIN');

    const badDoc = validateDocumentReadinessUpdate({
      status: DOCUMENT_READINESS_STATUS.READY,
      note: 'My PAN is ABCDE1234F',
    });
    expect(badDoc.ok).toBe(false);

    const goodDoc = validateDocumentReadinessUpdate({
      status: DOCUMENT_READINESS_STATUS.READY,
      note: 'Bank NPCI seeding verified at branch',
    });
    expect(goodDoc.ok).toBe(true);

    const docSummary = summarizeDocumentReadiness(
      { doc_aadhaar_mobile: goodDoc.value },
      'platform'
    );
    expect(docSummary.ready).toBe(1);
    expect(docSummary.total).toBeGreaterThanOrEqual(4);

    const e1 = createTimelineEntry({
      id: 't1',
      stage: 'grievance',
      status: 'submitted',
      title: 'Filed CPGRAMS grievance',
      date: '2026-12-10',
      maskedRef: 'CPG-XXXX-22',
    });
    const e2 = createTimelineEntry({
      id: 't2',
      stage: 'registration',
      status: 'resolved',
      title: 'e-Shram UAN generated',
      date: '2026-12-01',
      maskedRef: 'UAN-XXXX-11',
    });
    expect(e1.ok).toBe(true);
    expect(e2.ok).toBe(true);

    const sorted = sortTimelineEntries([e1.entry, e2.entry]);
    expect(sorted.map((s) => s.id)).toEqual(['t2', 't1']);

    const updated = updateTimelineEntry(sorted, 't1', { status: 'appealed' });
    expect(updated.ok).toBe(true);
    expect(updated.entries.find((e) => e.id === 't1').status).toBe('appealed');

    const summary = buildPrintableJourneySummary({
      state: 'Karnataka',
      arrangement: 'mixed',
      docStates: { doc_aadhaar_mobile: goodDoc.value },
      timelineEntries: updated.entries,
    });
    const md = exportJourneySummaryMarkdown(summary);
    const json = exportJourneySummaryJson(summary);
    expect(md).toContain('Karnataka');
    expect(md).toContain('Mixed-Work Arrangement');
    expect(md).toContain('Filed CPGRAMS grievance');
    expect(JSON.parse(json).state).toBe('Karnataka');
  });
});
