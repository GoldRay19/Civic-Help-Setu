// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  AMBIGUITY_SEVERITIES,
  AMBIGUITY_STATUSES,
  GOVERNANCE_ROLES,
  JURISDICTION_TIERS,
  SERVICE_DOMAINS,
  UNCERTAINTY_STATES,
  WORKFLOW_STAGES,
} from './schema.js';
import {
  applyWorkflowTransition,
  buildJsonExport,
  buildLocalCorrectionDraft,
  buildPlainTextChecklist,
  checkSeparationOfDuties,
  computeEscalationTimeline,
  computePlannerMetrics,
  createDraftCoordinationRecord,
  createRollbackDraft,
  deriveRecordUncertainty,
  diffRecordVersions,
  evaluatePublishReadiness,
  evaluateSourceFreshness,
  exportAuditLogAsCsv,
  filterRecords,
  raiseAmbiguityFlag,
  resolveAmbiguityFlag,
  updateJurisdictionPolicy,
} from './engine.js';
import {
  STORAGE_KEY,
  clearPlannerState,
  createSeedState,
  loadPlannerState,
  savePlannerState,
} from './storage.js';

const AS_OF = '2026-12-29';

describe('freshness, uncertainty and timeline calculation', () => {
  it('classifies fresh, aging, stale, incomplete, conflicting and unavailable sources', () => {
    expect(
      evaluateSourceFreshness(
        { publishedDate: '2026-10-01', effectiveDate: '2026-10-01', verifiedDate: '2026-12-10', availability: 'available' },
        AS_OF,
      ).state,
    ).toBe(UNCERTAINTY_STATES.VERIFIED_FRESH);

    expect(
      evaluateSourceFreshness(
        { publishedDate: '2026-08-01', effectiveDate: '2026-08-01', verifiedDate: '2026-09-10', availability: 'available' },
        AS_OF,
      ).state,
    ).toBe(UNCERTAINTY_STATES.AGING);

    expect(
      evaluateSourceFreshness(
        { publishedDate: '2025-12-01', effectiveDate: '2025-12-01', verifiedDate: '2026-04-01', availability: 'available' },
        AS_OF,
      ).state,
    ).toBe(UNCERTAINTY_STATES.STALE);

    expect(
      evaluateSourceFreshness(
        { publishedDate: '', effectiveDate: '2026-10-01', verifiedDate: '2026-12-01', availability: 'available' },
        AS_OF,
      ).state,
    ).toBe(UNCERTAINTY_STATES.DATES_INCOMPLETE);

    expect(
      evaluateSourceFreshness(
        { publishedDate: '2026-10-01', effectiveDate: '2026-10-01', verifiedDate: '2026-12-01', availability: 'available', conflictNote: 'Rules differ.' },
        AS_OF,
      ).state,
    ).toBe(UNCERTAINTY_STATES.CONFLICTING_SOURCES);

    expect(
      evaluateSourceFreshness({ availability: 'unavailable' }, AS_OF).state,
    ).toBe(UNCERTAINTY_STATES.SOURCE_UNAVAILABLE);
  });

  it('computes non-binding informational escalation checkpoints', () => {
    const timeline = computeEscalationTimeline(
      [
        { level: 1, authority: 'BDO', channel: 'Counter', targetWindowDays: 15 },
        { level: 2, authority: 'DSWO', channel: 'Written', targetWindowDays: 30 },
      ],
      '2026-12-01',
    );
    expect(timeline.informationalOnly).toBe(true);
    expect(timeline.totalEstimatedDays).toBe(45);
    expect(timeline.steps[0].estimatedDate).toBe('2026-12-16');
    expect(timeline.steps[1].estimatedDate).toBe('2027-01-15');
  });
});

describe('workflow governance, SoD, ambiguity & rollback', () => {
  it('enforces separation of duties for drafters and duplicate reviewers', () => {
    const store = createSeedState();
    const record = store.records.find((r) => r.id === 'SC-NAT-LEGAL');
    expect(checkSeparationOfDuties(record, record.drafterHandle, 'escalation_authority').allowed).toBe(false);
    expect(checkSeparationOfDuties(record, 'SC-SRC-01', 'escalation_authority').allowed).toBe(false);
    expect(checkSeparationOfDuties(record, 'SC-ESC-02', 'escalation_authority').allowed).toBe(true);
  });

  it('publishes a ready record only as Publishing Approver and records audit trail', () => {
    const store = createSeedState();
    const unauthorized = applyWorkflowTransition(store, {
      recordId: 'SC-NAT-DLC',
      toStage: WORKFLOW_STAGES.PUBLISHED,
      role: GOVERNANCE_ROLES.CASE_DRAFTER,
      actorHandle: 'SC-DFT-09',
      asOfDate: AS_OF,
    });
    expect(unauthorized.ok).toBe(false);

    const published = applyWorkflowTransition(store, {
      recordId: 'SC-NAT-DLC',
      toStage: WORKFLOW_STAGES.PUBLISHED,
      role: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      actorHandle: 'SC-APP-01',
      note: 'Final publish check passed.',
      asOfDate: AS_OF,
    });
    expect(published.ok).toBe(true);
    expect(published.store.records.find((r) => r.id === 'SC-NAT-DLC').stage).toBe(
      WORKFLOW_STAGES.PUBLISHED,
    );
  });

  it('blocks publishing when ambiguity is open or source is incomplete/stale', () => {
    const store = createSeedState();
    const trib = store.records.find((r) => r.id === 'SC-DST-TRIB');
    const readiness = evaluatePublishReadiness(trib, store.policies[trib.jurisdictionTier], AS_OF);
    expect(readiness.ready).toBe(false);
    expect(readiness.blockers.some((b) => b.toLowerCase().includes('ambiguity'))).toBe(true);
  });

  it('raises blocking ambiguity with auto-hold and allows approver accept-with-disclaimer', () => {
    const store = createSeedState();
    const raised = raiseAmbiguityFlag(store, {
      recordId: 'SC-NAT-DLC',
      role: GOVERNANCE_ROLES.SOURCE_VERIFIER,
      actorHandle: 'SC-SRC-02',
      severity: AMBIGUITY_SEVERITIES.BLOCKING,
      summary: 'Doorstep fee wording differs across regional bank circulars.',
      autoHold: true,
      asOfDate: AS_OF,
    });
    expect(raised.ok).toBe(true);
    expect(raised.store.records.find((r) => r.id === 'SC-NAT-DLC').stage).toBe(
      WORKFLOW_STAGES.AMBIGUITY_HOLD,
    );

    const nonApprover = resolveAmbiguityFlag(raised.store, {
      recordId: 'SC-NAT-DLC',
      flagId: raised.flagId,
      role: GOVERNANCE_ROLES.SOURCE_VERIFIER,
      actorHandle: 'SC-SRC-02',
      resolutionType: AMBIGUITY_STATUSES.ACCEPTED_WITH_DISCLAIMER,
      resolutionNote: 'Add note for users to verify bank fee locally.',
      asOfDate: AS_OF,
    });
    expect(nonApprover.ok).toBe(false);

    const accepted = resolveAmbiguityFlag(raised.store, {
      recordId: 'SC-NAT-DLC',
      flagId: raised.flagId,
      role: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      actorHandle: 'SC-APP-01',
      resolutionType: AMBIGUITY_STATUSES.ACCEPTED_WITH_DISCLAIMER,
      resolutionNote: 'Bank doorstep fees vary by branch; disclose clearly.',
      publicDisclaimerAppend: 'Verify doorstep service charges with your bank branch.',
      asOfDate: AS_OF,
    });
    expect(accepted.ok).toBe(true);
    expect(
      accepted.store.records.find((r) => r.id === 'SC-NAT-DLC').informationalDisclaimer,
    ).toContain('Verify doorstep service charges');
  });

  it('diffs versions and performs non-destructive rollback draft preserving history', () => {
    const store = createSeedState();
    const rec = store.records.find((r) => r.id === 'SC-EMG-14567');
    const diff = diffRecordVersions(rec, 1, 3);
    expect(diff.valid).toBe(true);
    expect(diff.changes.length).toBeGreaterThan(0);

    const rollback = createRollbackDraft(store, {
      recordId: 'SC-EMG-14567',
      targetVersion: 1,
      role: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      actorHandle: 'SC-APP-01',
      asOfDate: AS_OF,
    });
    expect(rollback.ok).toBe(true);
    const updated = rollback.store.records.find((r) => r.id === 'SC-EMG-14567');
    expect(updated.versions.length).toBe(rec.versions.length + 1);
    expect(updated.stage).toBe(WORKFLOW_STAGES.DRAFT);
    expect(updated.gates.source_verification.status).toBe('pending');
  });
});

describe('intake, policies, exports and storage recovery', () => {
  it('validates policy updates and creates privacy-checked drafts and local correction drafts', () => {
    const store = createSeedState();
    const badPolicy = updateJurisdictionPolicy(store, {
      role: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      actorHandle: 'SC-APP-01',
      patch: { ...store.policies[JURISDICTION_TIERS.NATIONAL], reviewCadenceDays: 3 },
      asOfDate: AS_OF,
    });
    expect(badPolicy.ok).toBe(false);

    const draft = createDraftCoordinationRecord(store, {
      role: GOVERNANCE_ROLES.CASE_DRAFTER,
      actorHandle: 'SC-DFT-05',
      input: {
        title: 'District Senior Healthcare Escalation Pathway',
        summary: 'Coordinates hospital helpdesk to Medical Superintendent escalation.',
        jurisdictionTier: JURISDICTION_TIERS.STATE,
        jurisdictionLabel: 'District template',
        serviceDomain: SERVICE_DOMAINS.HEALTH_HOSPITAL,
        officialAuthority: 'District Hospital Helpdesk',
        sourceUrl: 'https://mohfw.gov.in/',
        publishedDate: '2026-12-01',
        effectiveDate: '2026-12-01',
        verifiedDate: '2026-12-20',
        offlineFallback: 'Visit Medical Superintendent office or call 108/112.',
      },
      asOfDate: AS_OF,
    });
    expect(draft.ok).toBe(true);
    expect(draft.store.records[0].stage).toBe(WORKFLOW_STAGES.DRAFT);

    const corr = buildLocalCorrectionDraft(draft.store, {
      recordId: draft.recordId,
      issueSummary: 'State hospital circular link needs updated December notice.',
      proposedUrl: 'https://nha.gov.in/',
      asOfDate: AS_OF,
    });
    expect(corr.ok).toBe(true);
    expect(corr.draft.transmitted).toBe(false);
  });

  it('filters records, computes metrics, and produces safe non-transmitted exports', () => {
    const store = createSeedState();
    const metrics = computePlannerMetrics(store.records, store.policies, AS_OF);
    expect(metrics.total).toBe(store.records.length);
    expect(metrics.ambiguityHold).toBeGreaterThanOrEqual(1);

    const filtered = filterRecords(
      store.records,
      store.policies,
      { uncertainty: UNCERTAINTY_STATES.STALE },
      AS_OF,
    );
    expect(filtered.some((r) => r.id === 'SC-STA-OLD')).toBe(true);

    const json = JSON.parse(buildJsonExport(store));
    expect(json.transmitted).toBe(false);
    expect(json.informationalOnly).toBe(true);

    const csv = exportAuditLogAsCsv([
      {
        id: 'AUD-1',
        at: AS_OF,
        actorHandle: 'SC-APP-01',
        role: 'publishing_approver',
        recordId: 'SC-1',
        action: '=HACK()',
        detail: 'ok',
      },
    ]);
    expect(csv).toContain('"\'=HACK()"');

    const rec = store.records[0];
    const unc = deriveRecordUncertainty(rec, store.policies[rec.jurisdictionTier], AS_OF);
    expect(unc.state).toBe(UNCERTAINTY_STATES.VERIFIED_FRESH);
    const txt = buildPlainTextChecklist(rec, store.policies[rec.jurisdictionTier], AS_OF);
    expect(txt).toContain('transmitted: false');
    expect(txt).toContain('14567');
  });

  it('recovers gracefully from corrupt localStorage and supports session-only mode', () => {
    clearPlannerState();
    window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
    const recovered = loadPlannerState({ sessionOnly: false });
    expect(recovered.recovered).toBe(true);
    expect(recovered.state.records.length).toBeGreaterThan(0);

    const store = createSeedState();
    clearPlannerState();
    const memSave = savePlannerState(store, { sessionOnly: true });
    expect(memSave.ok).toBe(true);
    expect(memSave.persistedTo).toBe('memory_session_only');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    clearPlannerState();
  });
});
