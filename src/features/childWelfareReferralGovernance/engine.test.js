import { describe, expect, it, beforeEach } from 'vitest';
import {
  AMBIGUITY_STATUS,
  AMBIGUITY_TYPES,
  GOVERNANCE_ROLES,
  UNCERTAINTY_STATES,
  WORKFLOW_STAGES,
} from './schema.js';
import {
  createInitialJurisdictionConfigs,
  createInitialRecords,
} from './catalog.js';
import {
  applyWorkflowTransition,
  buildCorrectionDraft,
  buildVersionDiff,
  checkSeparationOfDuties,
  computeGovernanceMetrics,
  createDraftReferralRecord,
  createRollbackDraft,
  deriveUncertaintyFlags,
  evaluatePublishReadiness,
  evaluateSourceFreshness,
  exportAuditLogAsCsv,
  exportAuditLogAsJson,
  exportSummaryAsText,
  filterDirectoryRecords,
  raiseAmbiguityFlag,
  resolveAmbiguityFlag,
} from './engine.js';
import {
  STORAGE_KEY,
  clearGovernanceState,
  loadGovernanceState,
  saveGovernanceState,
} from './storage.js';

const AS_OF = '2026-12-29';

describe('freshness, uncertainty & publish readiness engine', () => {
  it('classifies verified, aging, stale, incomplete, conflicting, and unavailable sources', () => {
    const records = createInitialRecords();
    const byId = Object.fromEntries(records.map((r) => [r.id, r]));

    expect(evaluateSourceFreshness(byId['CW-NAT-1098'].source, AS_OF).state).toBe(
      UNCERTAINTY_STATES.VERIFIED,
    );
    expect(evaluateSourceFreshness(byId['CW-KA-CWC01'].source, AS_OF).state).toBe(
      UNCERTAINTY_STATES.AGING,
    );
    expect(evaluateSourceFreshness(byId['CW-NAT-TRKC'].source, AS_OF).state).toBe(
      UNCERTAINTY_STATES.STALE,
    );
    expect(evaluateSourceFreshness(byId['CW-NAT-NCPC'].source, AS_OF).state).toBe(
      UNCERTAINTY_STATES.INCOMPLETE,
    );
    expect(evaluateSourceFreshness(byId['CW-DL-DCPU05'].source, AS_OF).state).toBe(
      UNCERTAINTY_STATES.CONFLICTING,
    );
    expect(evaluateSourceFreshness(byId['CW-MH-SJPU'].source, AS_OF).state).toBe(
      UNCERTAINTY_STATES.UNAVAILABLE,
    );
  });

  it('allows ready record with aging source (warning only) to publish and blocks conflicting/stale records', () => {
    const configs = createInitialJurisdictionConfigs();
    const records = createInitialRecords();
    const readyRec = records.find((r) => r.id === 'CW-KA-CWC01');
    const conflictingRec = records.find((r) => r.id === 'CW-DL-DCPU05');
    const staleRec = records.find((r) => r.id === 'CW-NAT-TRKC');

    const readyEval = evaluatePublishReadiness(readyRec, configs, AS_OF);
    expect(readyEval.ready).toBe(true);
    expect(readyEval.warnings.length).toBeGreaterThan(0);

    expect(evaluatePublishReadiness(conflictingRec, configs, AS_OF).ready).toBe(false);
    expect(evaluatePublishReadiness(staleRec, configs, AS_OF).ready).toBe(false);
    expect(deriveUncertaintyFlags(conflictingRec, AS_OF).openBlockingCount).toBe(1);
  });
});

describe('workflow transitions, SoD & ambiguity governance', () => {
  it('blocks self-approval by drafter handle and duplicate handle across gates', () => {
    const record = createInitialRecords().find((r) => r.id === 'CW-NAT-CARA');
    expect(checkSeparationOfDuties(record, 'CW-DFT-01', 'safeguarding').allowed).toBe(false);
    expect(checkSeparationOfDuties(record, 'CW-SRC-03', 'safeguarding').allowed).toBe(false);
    expect(checkSeparationOfDuties(record, 'CW-SFG-04', 'safeguarding').allowed).toBe(true);

    const blocked = applyWorkflowTransition({
      record,
      toStage: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
      role: GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
      actorHandle: 'CW-DFT-01',
      note: 'Attempting self approval.',
      asOfDate: AS_OF,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain('Separation of duties');
  });

  it('completes multi-stage transition cleanly with distinct reviewer handles', () => {
    const configs = createInitialJurisdictionConfigs();
    let rec = createInitialRecords().find((r) => r.id === 'CW-NAT-CARA');

    const s1 = applyWorkflowTransition({
      record: rec,
      toStage: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
      role: GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
      actorHandle: 'CW-SFG-04',
      note: 'Section 74 privacy and statutory scope verified.',
      jurisdictionConfigs: configs,
      asOfDate: AS_OF,
    });
    expect(s1.ok).toBe(true);
    rec = s1.record;

    const s2 = applyWorkflowTransition({
      record: rec,
      toStage: WORKFLOW_STAGES.READY_FOR_PUBLISH,
      role: GOVERNANCE_ROLES.A11Y_LEGAL_REVIEWER,
      actorHandle: 'CW-LEG-05',
      note: 'Bilingual text and disclaimer verified.',
      jurisdictionConfigs: configs,
      asOfDate: AS_OF,
    });
    expect(s2.ok).toBe(true);
    rec = s2.record;

    const s3 = applyWorkflowTransition({
      record: rec,
      toStage: WORKFLOW_STAGES.PUBLISHED,
      role: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      actorHandle: 'CW-PUB-06',
      note: 'Approved for informational publication.',
      jurisdictionConfigs: configs,
      asOfDate: AS_OF,
    });
    expect(s3.ok).toBe(true);
    expect(s3.record.stage).toBe(WORKFLOW_STAGES.PUBLISHED);
    expect(s3.record.version).toBe(4);
  });

  it('places record on ambiguity hold and restricts accept-with-disclaimer to Publishing Approver', () => {
    const rec = createInitialRecords().find((r) => r.id === 'CW-NAT-CARA');
    const raised = raiseAmbiguityFlag({
      record: rec,
      type: AMBIGUITY_TYPES.CONFLICTING_NOTIFICATION,
      summary: 'Two MWCD circulars cite conflicting state adoption desk hours.',
      blocking: true,
      autoHold: true,
      role: GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
      actorHandle: 'CW-SFG-04',
    });
    expect(raised.ok).toBe(true);
    expect(raised.record.stage).toBe(WORKFLOW_STAGES.AMBIGUITY_HOLD);

    const denied = resolveAmbiguityFlag({
      record: raised.record,
      flagId: raised.flag.id,
      resolutionMode: AMBIGUITY_STATUS.ACCEPTED_WITH_DISCLAIMER,
      resolutionNote: 'Users should confirm hours on cara.wcd.gov.in.',
      role: GOVERNANCE_ROLES.SOURCE_VERIFIER,
      actorHandle: 'CW-SRC-03',
    });
    expect(denied.ok).toBe(false);

    const accepted = resolveAmbiguityFlag({
      record: raised.record,
      flagId: raised.flag.id,
      resolutionMode: AMBIGUITY_STATUS.ACCEPTED_WITH_DISCLAIMER,
      resolutionNote: 'Users should confirm hours directly on cara.wcd.gov.in.',
      role: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      actorHandle: 'CW-PUB-06',
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.record.publicDisclaimer).toContain('confirm hours directly');
  });

  it('blocks transition notes with credentials or Section 74 child identifiers', () => {
    const rec = createInitialRecords().find((r) => r.id === 'CW-NAT-CARA');
    const credBlocked = applyWorkflowTransition({
      record: rec,
      toStage: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
      role: GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
      actorHandle: 'CW-SFG-04',
      note: 'Ask caregiver to enter your OTP on this form.',
      asOfDate: AS_OF,
    });
    expect(credBlocked.ok).toBe(false);

    const minorBlocked = applyWorkflowTransition({
      record: rec,
      toStage: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
      role: GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
      actorHandle: 'CW-SFG-04',
      note: 'Child name: Rohan Verma verified in folder.',
      asOfDate: AS_OF,
    });
    expect(minorBlocked.ok).toBe(false);
  });
});

describe('version diff, rollback, intake, storage & exports', () => {
  beforeEach(() => {
    clearGovernanceState();
  });

  it('diffs snapshots and creates non-destructive rollback drafts resetting gates', () => {
    const rec = createInitialRecords().find((r) => r.id === 'CW-NAT-1098');
    const diff = buildVersionDiff(rec.versionHistory, 1, 3);
    expect(diff.some((d) => d.key === 'title' && d.changed)).toBe(true);

    const denied = createRollbackDraft({
      record: rec,
      targetVersion: 1,
      role: GOVERNANCE_ROLES.DRAFTER,
      actorHandle: 'CW-DFT-01',
      reason: 'Reverting to v1 reference.',
    });
    expect(denied.ok).toBe(false);

    const rolled = createRollbackDraft({
      record: rec,
      targetVersion: 1,
      role: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      actorHandle: 'CW-PUB-06',
      reason: 'Restoring v1 text pending updated circular check.',
    });
    expect(rolled.ok).toBe(true);
    expect(rolled.record.stage).toBe(WORKFLOW_STAGES.DRAFT);
    expect(rolled.record.version).toBe(4);
    expect(rolled.record.versionHistory.length).toBe(4);
    expect(rolled.record.gates.source.status).toBe('pending');
  });

  it('validates draft intake, redacts incidental PII, and blocks invalid inputs', () => {
    const blocked = createDraftReferralRecord(
      {
        title: 'Test record',
        summary: 'Enter your password and upload a missing child photo.',
        sourceUrl: 'https://wcd.gov.in.evil.example/',
      },
      { role: GOVERNANCE_ROLES.DRAFTER, actorHandle: 'CW-DFT-01' },
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.errors.length).toBeGreaterThanOrEqual(2);

    const ok = createDraftReferralRecord(
      {
        title: 'District Child Protection Unit — Mysuru',
        summary: 'Local district coordination desk contact desk@example.com for care referrals.',
        stateCode: 'KA',
        districtLabel: 'Mysuru, Karnataka',
        governingAuthority: 'DWCD Karnataka',
        sourceUrl: 'https://dwcd.karnataka.gov.in/',
        publishedDate: '2026-10-01',
        effectiveDate: '2026-10-15',
        lastVerifiedDate: '2026-12-20',
      },
      { role: GOVERNANCE_ROLES.DRAFTER, actorHandle: 'CW-DFT-01' },
    );
    expect(ok.ok).toBe(true);
    expect(ok.record.summary).toContain('[REDACTED-EMAIL]');
    expect(ok.redactionFlags).toContain('email');
  });

  it('builds local non-transmitted correction drafts and safe exports', () => {
    const corr = buildCorrectionDraft({
      recordId: 'CW-DL-DCPU05',
      issueSummary: 'Circular link points to old district annexure; check latest order.',
      proposedUrl: 'https://wcd.delhi.gov.in/',
    });
    expect(corr.ok).toBe(true);
    expect(corr.draft.transmitted).toBe(false);

    const records = createInitialRecords();
    const metrics = computeGovernanceMetrics(records, AS_OF);
    expect(metrics.total).toBe(records.length);
    expect(metrics.published).toBeGreaterThanOrEqual(2);
    expect(filterDirectoryRecords(records, { stage: WORKFLOW_STAGES.AMBIGUITY_HOLD }, AS_OF).length).toBe(1);

    const json = JSON.parse(exportAuditLogAsJson(records, [{ id: 'A1', recordId: 'CW-1', timestamp: AS_OF, actorHandle: 'CW-PUB-06', actorRole: 'publishing_approver', action: 'test', fromStage: '', toStage: '', note: '=SUM(1,2)' }]));
    expect(json.transmitted).toBe(false);
    const csv = exportAuditLogAsCsv([{ id: 'A1', recordId: 'CW-1', timestamp: AS_OF, actorHandle: 'CW-PUB-06', actorRole: 'publishing_approver', action: 'test', fromStage: '', toStage: '', note: '=SUM(1,2)' }]);
    expect(csv).toContain('"\'=SUM(1,2)"');
    expect(exportSummaryAsText(records, []).includes('transmitted: false')).toBe(false);
    expect(exportSummaryAsText(records, []).includes('Transmitted: false')).toBe(true);
  });

  it('recovers safely from corrupt storage and respects session-only mode', () => {
    const session = saveGovernanceState(
      {
        records: createInitialRecords(),
        jurisdictionConfigs: createInitialJurisdictionConfigs(),
        auditLog: [],
      },
      { sessionOnly: true },
    );
    expect(session.persisted).toBe(false);
    expect(session.mode).toBe('session-only');

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
      const recovered = loadGovernanceState();
      expect(recovered.recovered).toBe(true);
      expect(recovered.state.records.length).toBeGreaterThanOrEqual(8);
    }
  });
});
