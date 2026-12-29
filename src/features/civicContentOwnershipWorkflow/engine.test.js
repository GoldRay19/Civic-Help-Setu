import { describe, expect, it } from 'vitest';
import {
  INITIAL_CONTENT_RECORDS,
  JURISDICTION_CONFIG_DEFAULTS,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildGovernanceSummary,
  buildVersionDiff,
  bumpSemver,
  checkSeparationOfDuties,
  createDraftRecord,
  createRollbackDraft,
  evaluateRecordReadiness,
  evaluateSourceFreshness,
  exportAuditLogAsCsv,
  exportRecordBriefAsText,
  exportRecordsAsJson,
  filterRecords,
  getAvailableTransitions,
  getJurisdictionConfigForTier,
  getRecordUncertaintyState,
  raiseAmbiguityFlag,
  recordGateReview,
  resolveAmbiguityFlag,
  transitionRecordStage,
} from './engine.js';

const REF_DATE = '2026-12-29';

function getRecord(id) {
  return JSON.parse(JSON.stringify(INITIAL_CONTENT_RECORDS.find((r) => r.id === id)));
}

describe('source freshness & uncertainty states (#7509)', () => {
  it('classifies verified, aging, stale, incomplete, conflicting, and unavailable sources', () => {
    expect(
      evaluateSourceFreshness(
        {
          publishedDate: '2026-08-01',
          effectiveDate: '2026-08-01',
          lastVerifiedDate: '2026-12-10',
          dataQualityStatus: 'verified',
        },
        REF_DATE,
      ).status,
    ).toBe('verified');

    expect(
      evaluateSourceFreshness(
        {
          publishedDate: '2026-05-01',
          effectiveDate: '2026-06-01',
          lastVerifiedDate: '2026-09-10',
          dataQualityStatus: 'aging',
        },
        REF_DATE,
      ).status,
    ).toBe('aging');

    expect(
      evaluateSourceFreshness(
        {
          publishedDate: '2025-11-01',
          effectiveDate: '2026-01-01',
          lastVerifiedDate: '2026-04-10',
          dataQualityStatus: 'stale',
        },
        REF_DATE,
      ).status,
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        {
          publishedDate: null,
          effectiveDate: null,
          lastVerifiedDate: null,
          dataQualityStatus: 'incomplete',
        },
        REF_DATE,
      ).status,
    ).toBe('incomplete');

    expect(
      evaluateSourceFreshness({ dataQualityStatus: 'conflicting' }, REF_DATE).status,
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness({ dataQualityStatus: 'unavailable' }, REF_DATE).status,
    ).toBe('unavailable');
  });

  it('derives record uncertainty state across sources and open conflicts', () => {
    expect(getRecordUncertaintyState(getRecord('rec-cpgrams-grievance'), REF_DATE)).toBe('verified');
    expect(getRecordUncertaintyState(getRecord('rec-mh-income-cert'), REF_DATE)).toBe('aging');
    expect(getRecordUncertaintyState(getRecord('rec-nfsa-portability'), REF_DATE)).toBe('conflicting');
    expect(getRecordUncertaintyState(getRecord('rec-stale-panchayat-cert'), REF_DATE)).toBe('stale');
    expect(getRecordUncertaintyState(getRecord('rec-draft-incomplete'), REF_DATE)).toBe('incomplete');
  });
});

describe('separation of duties, RBAC & multi-review workflow (#7509)', () => {
  it('blocks self-approval and wrong-role approvals', () => {
    const rec = getRecord('rec-mh-income-cert');
    expect(checkSeparationOfDuties(rec, 'DRAFT-11', 'source_verifier').allowed).toBe(false);
    expect(checkSeparationOfDuties(rec, 'OWN-12', 'source_verifier').allowed).toBe(false);
    expect(checkSeparationOfDuties(rec, 'REV-SRC-03', 'content_owner').allowed).toBe(false);
    expect(checkSeparationOfDuties(rec, 'REV-SRC-03', 'source_verifier').allowed).toBe(true);

    const wrongRole = recordGateReview(rec, {
      gateId: 'source_review',
      decision: 'approved',
      actorRole: 'domain_reviewer',
      actorHandle: 'REV-DOM-04',
      note: 'Attempting approval with wrong governance role.',
      referenceDate: REF_DATE,
    });
    expect(wrongRole.ok).toBe(false);

    const shortNote = recordGateReview(rec, {
      gateId: 'source_review',
      decision: 'approved',
      actorRole: 'source_verifier',
      actorHandle: 'REV-SRC-03',
      note: 'ok',
      referenceDate: REF_DATE,
    });
    expect(shortNote.ok).toBe(false);
  });

  it('executes full end-to-end publishing lifecycle from draft to published', () => {
    const cfg = getJurisdictionConfigForTier(JURISDICTION_CONFIG_DEFAULTS, 'state');
    const created = createDraftRecord(
      {
        serviceCode: 'STA-TN-901',
        title: 'Tamil Nadu Community Certificate Walkthrough',
        summary: 'Informational overview of documents and offline e-Sevai centres for community certificates.',
        jurisdictionTier: 'state',
        stateCode: 'TN',
        ownerUnit: 'South State Content Desk',
        authorHandle: 'DRAFT-77',
        ownerHandle: 'OWN-78',
        sourceTitle: 'TN e-Sevai Portal',
        authority: 'Tamil Nadu e-Governance Agency',
        sourceUrl: 'https://tnesevai.tn.gov.in/',
        publishedDate: '2026-10-01',
        effectiveDate: '2026-10-15',
        lastVerifiedDate: '2026-12-20',
        fallbackChannel: 'Nearest Taluk Office / e-Sevai centre counter.',
        includeHindi: true,
      },
      cfg,
      REF_DATE,
    );
    expect(created.ok).toBe(true);

    let rec = created.record;
    // Submit for source verification
    let step = transitionRecordStage(rec, {
      toStage: 'in_source_review',
      actorRole: 'content_owner',
      actorHandle: 'OWN-78',
      rationale: 'Submitted initial draft for independent source verification.',
      config: cfg,
      referenceDate: REF_DATE,
    });
    expect(step.ok).toBe(true);
    rec = step.record;

    // Source review + advance
    step = recordGateReview(rec, {
      gateId: 'source_review',
      decision: 'approved',
      actorRole: 'source_verifier',
      actorHandle: 'REV-SRC-03',
      note: 'Verified official HTTPS URL and effective date on TN e-Sevai portal.',
      referenceDate: REF_DATE,
    });
    expect(step.ok).toBe(true);
    rec = step.record;

    step = transitionRecordStage(rec, {
      toStage: 'in_domain_review',
      actorRole: 'source_verifier',
      actorHandle: 'REV-SRC-03',
      rationale: 'Source gate passed; handing over for domain review.',
      config: cfg,
      referenceDate: REF_DATE,
    });
    expect(step.ok).toBe(true);
    rec = step.record;

    // Domain review + advance
    step = recordGateReview(rec, {
      gateId: 'domain_review',
      decision: 'approved',
      actorRole: 'domain_reviewer',
      actorHandle: 'REV-DOM-04',
      note: 'Eligibility and jurisdiction wording match state guidance.',
      referenceDate: REF_DATE,
    });
    expect(step.ok).toBe(true);
    rec = step.record;

    step = transitionRecordStage(rec, {
      toStage: 'in_accessibility_legal_review',
      actorRole: 'domain_reviewer',
      actorHandle: 'REV-DOM-04',
      rationale: 'Domain review approved; routing to accessibility and legal check.',
      config: cfg,
      referenceDate: REF_DATE,
    });
    expect(step.ok).toBe(true);
    rec = step.record;

    // A11y/legal review + advance
    step = recordGateReview(rec, {
      gateId: 'accessibility_legal_review',
      decision: 'approved',
      actorRole: 'accessibility_legal_reviewer',
      actorHandle: 'REV-A11Y-05',
      note: 'Plain language, Hindi terminology, privacy rules, and disclaimers verified.',
      referenceDate: REF_DATE,
    });
    expect(step.ok).toBe(true);
    rec = step.record;

    step = transitionRecordStage(rec, {
      toStage: 'ready_for_publish',
      actorRole: 'accessibility_legal_reviewer',
      actorHandle: 'REV-A11Y-05',
      rationale: 'All prior gates passed; ready for final publishing sign-off.',
      config: cfg,
      referenceDate: REF_DATE,
    });
    expect(step.ok).toBe(true);
    rec = step.record;

    // Final sign-off + publish
    step = recordGateReview(rec, {
      gateId: 'final_publish_approval',
      decision: 'approved',
      actorRole: 'publishing_approver',
      actorHandle: 'PUB-06',
      note: 'Verified three distinct independent reviews and zero blocking ambiguities.',
      referenceDate: REF_DATE,
    });
    expect(step.ok).toBe(true);
    rec = step.record;

    step = transitionRecordStage(rec, {
      toStage: 'published',
      actorRole: 'publishing_approver',
      actorHandle: 'PUB-06',
      rationale: 'Published as informational civic guidance only.',
      config: cfg,
      referenceDate: REF_DATE,
    });
    expect(step.ok).toBe(true);
    expect(step.record.stage).toBe('published');
    expect(step.record.versionHistory.length).toBeGreaterThanOrEqual(5);
    expect(step.record.auditLog.length).toBeGreaterThanOrEqual(9);
  });

  it('prevents publishing when blocking ambiguities exist or source is stale', () => {
    const staleRec = getRecord('rec-stale-panchayat-cert');
    const localCfg = getJurisdictionConfigForTier(JURISDICTION_CONFIG_DEFAULTS, 'local_body');
    const staleReadiness = evaluateRecordReadiness(staleRec, localCfg, REF_DATE);
    expect(staleReadiness.isReadyToPublish).toBe(false);
    expect(staleReadiness.blockers.some((b) => b.toLowerCase().includes('stale'))).toBe(true);

    const readyRec = getRecord('rec-mun-birth-cert');
    const flagged = raiseAmbiguityFlag(readyRec, {
      type: 'conflicting_circular',
      severity: 'blocking',
      summary: 'Contradictory municipal notification found for delayed registration fee.',
      sourceRef: 'src-gcc-tn',
      actorRole: 'domain_reviewer',
      actorHandle: 'REV-DOM-04',
      placeOnHold: true,
      referenceDate: REF_DATE,
    });
    expect(flagged.ok).toBe(true);
    expect(flagged.record.stage).toBe('ambiguity_hold');

    const transitions = getAvailableTransitions(
      flagged.record,
      'publishing_approver',
      'PUB-06',
      localCfg,
      REF_DATE,
    );
    const resumeDomain = transitions.find((t) => t.to === 'in_domain_review');
    expect(resumeDomain.enabled).toBe(false);

    // Only publishing_approver can accept with disclaimer
    const ambId = flagged.record.ambiguities[0].id;
    const denied = resolveAmbiguityFlag(flagged.record, {
      ambiguityId: ambId,
      resolutionStatus: 'accepted_with_disclaimer',
      resolutionNote: 'Adding temporary public caveat notice pending confirmation.',
      actorRole: 'domain_reviewer',
      actorHandle: 'REV-DOM-04',
      referenceDate: REF_DATE,
    });
    expect(denied.ok).toBe(false);

    const accepted = resolveAmbiguityFlag(flagged.record, {
      ambiguityId: ambId,
      resolutionStatus: 'accepted_with_disclaimer',
      resolutionNote: 'Adding temporary public caveat pending municipal fee order confirmation.',
      actorRole: 'publishing_approver',
      actorHandle: 'PUB-06',
      referenceDate: REF_DATE,
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.record.publicDisclaimer).toContain('Uncertainty notice');
  });

  it('rejects draft intake with credential prompts or unallowlisted URLs', () => {
    const cfg = getJurisdictionConfigForTier(JURISDICTION_CONFIG_DEFAULTS, 'central');
    const badDraft = createDraftRecord(
      {
        serviceCode: 'CEN-BAD-999',
        title: 'Enter your password for portal access',
        summary: 'Please provide OTP and login credentials to verify eligibility.',
        jurisdictionTier: 'central',
        stateCode: 'IN',
        ownerUnit: 'Test Desk',
        authorHandle: 'DRAFT-90',
        ownerHandle: 'OWN-90',
        sourceUrl: 'https://untrusted.example.com/',
        fallbackChannel: 'Office counter',
      },
      cfg,
      REF_DATE,
    );
    expect(badDraft.ok).toBe(false);
    expect(badDraft.errors.length).toBeGreaterThanOrEqual(2);
  });
});

describe('version diff, rollback draft, filtering, correction draft & exports (#7509)', () => {
  it('computes diffs and creates non-destructive rollback drafts', () => {
    const rec = getRecord('rec-cpgrams-grievance');
    const diff = buildVersionDiff(rec.versionHistory[0], rec.versionHistory[1]);
    expect(diff.some((d) => d.key === 'sourceCount' && d.changed)).toBe(true);

    const rolled = createRollbackDraft(
      rec,
      '2.0.0',
      'PUB-06',
      'publishing_approver',
      'Reverting guidance summary pending verification of new DARPG policy note.',
      REF_DATE,
    );
    expect(rolled.ok).toBe(true);
    expect(rolled.record.stage).toBe('draft');
    expect(rolled.record.version).toBe(bumpSemver('2.1.0', 'minor'));
    expect(rolled.record.versionHistory.length).toBe(rec.versionHistory.length + 1);
    expect(rolled.record.reviews.source_review.decision).toBe('pending');
  });

  it('summarizes, filters, builds redacted correction drafts, and exports safely', () => {
    const summary = buildGovernanceSummary(INITIAL_CONTENT_RECORDS, REF_DATE);
    expect(summary.total).toBe(INITIAL_CONTENT_RECORDS.length);
    expect(summary.published).toBeGreaterThanOrEqual(1);
    expect(summary.ambiguityHold).toBeGreaterThanOrEqual(1);

    const filtered = filterRecords(
      INITIAL_CONTENT_RECORDS,
      { tier: 'local_body', query: 'birth' },
      REF_DATE,
    );
    expect(filtered.length).toBe(1);
    expect(filtered[0].serviceCode).toBe('MUN-CRS-512');

    const corr = buildCorrectionDraft({
      serviceCode: 'CEN-CPG-101',
      issueType: 'rule_update',
      replacementUrl: 'https://pgportal.gov.in/',
      description: 'Updated circular; contact officer: Rajesh Verma at 9876543210.',
    });
    expect(corr.ok).toBe(true);
    expect(corr.draft.transmitted).toBe(false);
    expect(corr.draft.redactedDescription).not.toContain('9876543210');

    const json = JSON.parse(exportRecordsAsJson(INITIAL_CONTENT_RECORDS, REF_DATE));
    expect(json.transmitted).toBe(false);
    expect(json.informationalOnly).toBe(true);

    const csv = exportAuditLogAsCsv(INITIAL_CONTENT_RECORDS);
    expect(csv).toContain('"ServiceCode"');

    const brief = exportRecordBriefAsText(getRecord('rec-cpgrams-grievance'), REF_DATE);
    expect(brief).toContain('Informational Only: YES');
    expect(brief).toContain('https://pgportal.gov.in/');
  });
});
