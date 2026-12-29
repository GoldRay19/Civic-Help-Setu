// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CATALOGUE_META,
  DEFAULT_JURISDICTION_CONFIGS,
  INITIAL_CATALOGUE_RECORDS,
} from './catalog.js';
import {
  approveReviewGate,
  buildCorrectionReportDraft,
  buildRedactedRequestDraft,
  buildRequestPrepChecklist,
  buildVersionDiff,
  computeCatalogueHealth,
  createCatalogueDraftEntry,
  createRollbackDraft,
  deriveRecordUncertainty,
  evaluateRecordReadiness,
  evaluateSeparationOfDuties,
  evaluateSourceFreshness,
  exportAuditLogAsCsv,
  exportRecordsAsJson,
  filterCatalogueRecords,
  raiseAmbiguityHold,
  resolveAmbiguityHold,
  transitionRecordStage,
  updateJurisdictionConfig,
} from './engine.js';
import { isOfficialGovUrl } from './privacy.js';
import {
  AMBIGUITY_TYPES,
  DISCLOSURE_CLASSES,
  FRESHNESS_STATES,
  REVIEW_GATES,
  ROLES,
  SCHEMA_VERSION,
  WORKFLOW_STAGES,
} from './schema.js';
import {
  clearCatalogueState,
  loadCatalogueState,
  saveCatalogueState,
  STORAGE_KEY,
} from './storage.js';

function cloneRecord(id) {
  return JSON.parse(JSON.stringify(INITIAL_CATALOGUE_RECORDS.find((r) => r.id === id)));
}

describe('engine: freshness, uncertainty, RBAC & SoD (#7508)', () => {
  it('automatically downgrades verified sources older than maxFreshnessDays to [OUTDATED]', () => {
    const staleRecord = cloneRecord('CAT-STA-OUT-005');
    const uncertainty = deriveRecordUncertainty(
      staleRecord,
      DEFAULT_JURISDICTION_CONFIGS.state,
      CATALOGUE_META.referenceDate,
    );
    expect(uncertainty.state).toBe(FRESHNESS_STATES.OUTDATED);
    expect(uncertainty.primaryBadge).toBe('[OUTDATED]');

    const freshCheck = evaluateSourceFreshness(
      { lastVerifiedAt: '2026-12-01', freshnessState: FRESHNESS_STATES.VERIFIED },
      { maxFreshnessDays: 180 },
      '2026-12-29',
    );
    expect(freshCheck.effectiveState).toBe(FRESHNESS_STATES.VERIFIED);
    expect(freshCheck.isStale).toBe(false);

    const missingDate = evaluateSourceFreshness(
      { lastVerifiedAt: 'invalid', freshnessState: FRESHNESS_STATES.VERIFIED },
      { maxFreshnessDays: 180 },
      '2026-12-29',
    );
    expect(missingDate.effectiveState).toBe(FRESHNESS_STATES.INCOMPLETE);
  });

  it('enforces Separation of Duties preventing self-approval of review gates', () => {
    const record = cloneRecord('CAT-CEN-ARC-004');
    const sodBlocked = evaluateSeparationOfDuties(record, ROLES.AUTHORITY_STEWARD, 'PIO-MAP-02');
    expect(sodBlocked.allowed).toBe(false);

    const approveSelf = approveReviewGate(record, {
      gateId: REVIEW_GATES.SOURCE_GATE,
      roleId: ROLES.SOURCE_VERIFIER,
      actorHandle: 'CAT-01',
      note: 'Attempting self approval',
    });
    expect(approveSelf.ok).toBe(false);
    expect(approveSelf.error).toContain('Separation of duties');

    const approveIndependent = approveReviewGate(record, {
      gateId: REVIEW_GATES.SOURCE_GATE,
      roleId: ROLES.SOURCE_VERIFIER,
      actorHandle: 'REV-SRC-03',
      note: 'Verified official HTTPS sources',
    });
    expect(approveIndependent.ok).toBe(true);
    expect(approveIndependent.record.gateApprovals[REVIEW_GATES.SOURCE_GATE].approved).toBe(true);
  });

  it('blocks unauthorized role transitions and incomplete publication', () => {
    const record = cloneRecord('CAT-CEN-ARC-004');
    const badTransition = transitionRecordStage(record, {
      toStage: WORKFLOW_STAGES.PUBLISHED_CATALOGUE,
      roleId: ROLES.CATALOGUE_CONTRIBUTOR,
    });
    expect(badTransition.ok).toBe(false);

    const readyRecord = cloneRecord('CAT-LOC-INS-007');
    const pubResult = transitionRecordStage(readyRecord, {
      toStage: WORKFLOW_STAGES.PUBLISHED_CATALOGUE,
      roleId: ROLES.CATALOGUE_PUBLISHER,
      config: DEFAULT_JURISDICTION_CONFIGS.local_body,
    });
    expect(pubResult.ok).toBe(true);
    expect(pubResult.record.stage).toBe(WORKFLOW_STAGES.PUBLISHED_CATALOGUE);
    expect(pubResult.record.version).toBeGreaterThan(readyRecord.version);
  });
});

describe('engine: ambiguity workflow, version diffs & rollback (#7508)', () => {
  it('raises and resolves ambiguity holds while enforcing caveat/credential rules', () => {
    const base = cloneRecord('CAT-CEN-SEC4-001');
    const badPrompt = raiseAmbiguityHold(base, {
      type: AMBIGUITY_TYPES.SOURCE_GAP,
      summary: 'Please enter your password to inspect this record',
      roleId: ROLES.SOURCE_VERIFIER,
    });
    expect(badPrompt.ok).toBe(false);

    const held = raiseAmbiguityHold(base, {
      type: AMBIGUITY_TYPES.CONFLICTING_CIRCULAR,
      summary: 'Illustrative circular date conflicts with portal manual header.',
      roleId: ROLES.SOURCE_VERIFIER,
    });
    expect(held.ok).toBe(true);
    expect(held.record.stage).toBe(WORKFLOW_STAGES.AMBIGUITY_REVIEW);
    expect(held.record.ambiguities).toHaveLength(1);

    const readiness = evaluateRecordReadiness(held.record, DEFAULT_JURISDICTION_CONFIGS.central);
    expect(readiness.readyToPublish).toBe(false);

    const resolvedDenied = resolveAmbiguityHold(held.record, {
      ambiguityId: held.record.ambiguities[0].id,
      resolution: 'Verified revised circular dated later.',
      roleId: ROLES.CATALOGUE_CONTRIBUTOR,
    });
    expect(resolvedDenied.ok).toBe(false);

    const resolved = resolveAmbiguityHold(held.record, {
      ambiguityId: held.record.ambiguities[0].id,
      resolution: 'Confirmed newer official notice supersedes older FAQ text.',
      caveatText: 'Cross-check ministry notice date before relying on older PDFs.',
      roleId: ROLES.AMBIGUITY_REVIEWER,
    });
    expect(resolved.ok).toBe(true);
    expect(resolved.record.ambiguities[0].status).toBe('resolved');
    expect(resolved.record.approvedCaveat).toContain('Cross-check');
  });

  it('computes field-level version diffs and creates non-destructive rollback drafts', () => {
    const diff = buildVersionDiff(
      { title: 'Old Title', stage: 'catalog_entry', sourceCount: 1 },
      { title: 'New Title', stage: 'published_catalogue', sourceCount: 2 },
    );
    expect(diff).toHaveLength(3);

    const rec = cloneRecord('CAT-CEN-SEC4-001');
    const denied = createRollbackDraft(rec, 1, { roleId: ROLES.SOURCE_VERIFIER });
    expect(denied.ok).toBe(false);

    const rolled = createRollbackDraft(rec, 1, {
      roleId: ROLES.CATALOGUE_PUBLISHER,
      reason: 'Re-checking Section 4 manual updates',
    });
    expect(rolled.ok).toBe(true);
    expect(rolled.record.stage).toBe(WORKFLOW_STAGES.CATALOG_ENTRY);
    expect(rolled.record.versionHistory.length).toBe(rec.versionHistory.length + 1);
    expect(rolled.record.gateApprovals[REVIEW_GATES.SOURCE_GATE].approved).toBe(false);
  });
});

describe('engine: config, filtering, intake, drafts, exports & storage (#7508)', () => {
  beforeEach(() => {
    clearCatalogueState();
  });

  it('updates jurisdiction config only for Publisher and rejects out-of-range values', () => {
    expect(
      updateJurisdictionConfig(DEFAULT_JURISDICTION_CONFIGS, 'state', { maxFreshnessDays: 120 }, {
        roleId: ROLES.CATALOGUE_CONTRIBUTOR,
      }).ok,
    ).toBe(false);

    expect(
      updateJurisdictionConfig(DEFAULT_JURISDICTION_CONFIGS, 'state', { maxFreshnessDays: 10 }, {
        roleId: ROLES.CATALOGUE_PUBLISHER,
      }).ok,
    ).toBe(false);

    const okRes = updateJurisdictionConfig(
      DEFAULT_JURISDICTION_CONFIGS,
      'state',
      { maxFreshnessDays: 90, referenceResponseDays: 30 },
      { roleId: ROLES.CATALOGUE_PUBLISHER },
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.configs.state.maxFreshnessDays).toBe(90);
  });

  it('filters catalogue, computes health metrics, and validates draft entry intake', () => {
    const health = computeCatalogueHealth(INITIAL_CATALOGUE_RECORDS, DEFAULT_JURISDICTION_CONFIGS);
    expect(health.total).toBe(INITIAL_CATALOGUE_RECORDS.length);
    expect(health.ambiguityHold).toBeGreaterThanOrEqual(1);
    expect(health.outdatedOrUnavailable).toBeGreaterThanOrEqual(2);

    const ambiguousOnly = filterCatalogueRecords(INITIAL_CATALOGUE_RECORDS, { uncertainty: 'ambiguous' });
    expect(ambiguousOnly.some((r) => r.id === 'CAT-STA-AMB-003')).toBe(true);

    const badUrl = createCatalogueDraftEntry(
      {
        title: 'Invalid URL test entry',
        summary: 'Summary text long enough for validation.',
        jurisdictionTier: 'central',
        disclosureClass: DISCLOSURE_CLASSES.PROACTIVE_SECTION_4,
        holdingAuthority: 'Test Ministry',
        sourceUrl: 'https://example.org/not-gov',
      },
      { roleId: ROLES.CATALOGUE_CONTRIBUTOR },
    );
    expect(badUrl.ok).toBe(false);

    const validDraft = createCatalogueDraftEntry(
      {
        title: 'Draft Central Gazette Index',
        summary: 'Guidance on locating proactive Gazette notices.',
        jurisdictionTier: 'central',
        disclosureClass: DISCLOSURE_CLASSES.PROACTIVE_SECTION_4,
        holdingAuthority: 'Ministry of Housing and Urban Affairs',
        sourceUrl: 'https://www.indiacode.nic.in/',
        sourceDate: '2026-12-01',
      },
      { roleId: ROLES.CATALOGUE_CONTRIBUTOR, existingCount: 8 },
    );
    expect(validDraft.ok).toBe(true);
    expect(validDraft.record.stage).toBe(WORKFLOW_STAGES.CATALOG_ENTRY);
  });

  it('builds redacted request drafts, correction reports, and CWE-1236-safe CSV exports', () => {
    const rec = cloneRecord('CAT-CEN-SEC6-002');
    const checklist = buildRequestPrepChecklist(rec, DEFAULT_JURISDICTION_CONFIGS.central);
    expect(checklist.length).toBeGreaterThanOrEqual(4);

    const draftRes = buildRedactedRequestDraft(
      rec,
      { purposeSummary: 'Copies of budget register; contact 9876543210 or test@example.org' },
      DEFAULT_JURISDICTION_CONFIGS.central,
    );
    expect(draftRes.ok).toBe(true);
    expect(draftRes.draft.summary).not.toContain('9876543210');
    expect(draftRes.draft.summary).not.toContain('test@example.org');

    const corrBad = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      officialUrl: 'https://evil.com/',
      summary: 'Valid length correction summary text.',
    });
    expect(corrBad.ok).toBe(false);

    const corrOk = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      officialUrl: 'https://rtionline.gov.in/?secret=123',
      summary: 'Portal verification date is stale and should be rechecked.',
    });
    expect(corrOk.ok).toBe(true);
    expect(corrOk.report.officialUrl).toBe('https://rtionline.gov.in/');

    const csv = exportAuditLogAsCsv({
      id: 'CAT-TEST',
      versionHistory: [{ version: 1, at: '2026-12-01', byHandle: 'CAT-01', stage: 'catalog_entry', summary: '=SUM(1,2)' }],
    });
    expect(csv).toContain('"\'=SUM(1,2)"');

    const exportedJson = JSON.parse(
      exportRecordsAsJson([rec], DEFAULT_JURISDICTION_CONFIGS, CATALOGUE_META.referenceDate),
    );
    expect(exportedJson.records).toHaveLength(1);
  });

  it('enforces consent-gated localStorage and recovers from corrupt payloads', () => {
    expect(saveCatalogueState({ consentAccepted: false, records: [] }).saved).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveCatalogueState({
      schemaVersion: SCHEMA_VERSION,
      consentAccepted: true,
      records: [cloneRecord('CAT-CEN-SEC4-001')],
      jurisdictionConfigs: DEFAULT_JURISDICTION_CONFIGS,
    });
    expect(saved.saved).toBe(true);

    const loaded = loadCatalogueState({ isOfficialUrl: isOfficialGovUrl });
    expect(loaded).not.toBeNull();
    expect(loaded.records).toHaveLength(1);

    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    expect(loadCatalogueState({ isOfficialUrl: isOfficialGovUrl })).toBeNull();

    clearCatalogueState();
    expect(loadCatalogueState({ isOfficialUrl: isOfficialGovUrl })).toBeNull();
  });
});
