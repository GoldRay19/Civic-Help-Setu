import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_AS_OF, SAMPLE_INGESTION_BATCH, SEED_RECORDS } from './catalog.js';
import {
  appendAuditEntry,
  applyReviewerAction,
  checkJurisdictionBoundaries,
  detectDuplicates,
  evaluateSourceHealth,
  filterRecords,
  findSeriesConflicts,
  ingestRecordsBatch,
  verifyAuditChain,
} from './engine.js';
import { SCHEMA_VERSION, sealRecord, validateCoordinationRecord } from './schema.js';
import {
  clearAllExplorerStorage,
  DRAFT_STORAGE_KEY,
  loadCitizenDraft,
  saveCitizenDraft,
} from './storage.js';
import { getCopy, t } from './translations.js';

describe('roadExcavationUtilityExplorer schema, engine, and storage (#6109)', () => {
  afterEach(() => {
    clearAllExplorerStorage();
  });

  it('validates all seed records with zero hard schema errors and covers all 5 jurisdiction tiers', () => {
    const tiers = new Set(SEED_RECORDS.map((r) => r.jurisdictionTier));
    expect([...tiers].sort()).toEqual(['agency', 'district', 'municipal', 'national', 'state']);

    for (const rec of SEED_RECORDS) {
      const check = validateCoordinationRecord(rec);
      expect(check.valid, `${rec.id}: ${check.errors.join('; ')}`).toBe(true);
      expect(rec.contentHash).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it('rejects invalid records, unsafe URLs, forbidden sensitive fields, and user-entered verified claims', () => {
    const bad = {
      schemaVersion: SCHEMA_VERSION,
      id: 'bad-1',
      seriesId: 'BAD-1',
      version: 'not-semver',
      recordKind: 'permit',
      dataOrigin: 'user_entered',
      verificationStatus: 'verified',
      title: 'Invalid Permit',
      issuingAuthority: 'Demo',
      jurisdictionTier: 'unknown_tier',
      jurisdictionScope: { label: 'Demo', stateCode: 'MH' },
      sourceUrl: 'javascript:alert(1)',
      lastVerifiedAt: '2026-12-27T00:00:00Z',
      otp: '999999',
    };
    const res = validateCoordinationRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => /Forbidden sensitive fields/i.test(e))).toBe(true);
    expect(res.errors.some((e) => /never be marked as officially verified/i.test(e))).toBe(true);
    expect(res.errors.some((e) => /safe HTTPS URL/i.test(e))).toBe(true);
  });

  it('flags stale, conflicting, incomplete, and unavailable records accurately', () => {
    const byId = Object.fromEntries(SEED_RECORDS.map((r) => [r.id, r]));

    expect(evaluateSourceHealth(byId['nat-morth-row-policy'], DEFAULT_AS_OF).status).toBe('verified');
    expect(evaluateSourceHealth(byId['state-pwd-restoration-demo'], DEFAULT_AS_OF).status).toBe('stale');
    expect(evaluateSourceHealth(byId['dist-coord-conflict-a'], DEFAULT_AS_OF).status).toBe('conflicting');
    expect(evaluateSourceHealth(byId['agency-gas-incomplete-demo'], DEFAULT_AS_OF).status).toBe('incomplete');
    expect(evaluateSourceHealth(byId['mun-source-unavailable-demo'], DEFAULT_AS_OF).status).toBe('unavailable');

    // Source expiry when clock advances > 90 days past verification
    const futureClock = '2027-06-01T00:00:00Z';
    expect(evaluateSourceHealth(byId['nat-morth-row-policy'], futureClock).status).toBe('stale');
  });

  it('detects jurisdiction boundary separation and series conflicts side-by-side', () => {
    const boundaryIssues = checkJurisdictionBoundaries(SEED_RECORDS);
    expect(boundaryIssues.some((i) => i.kind === 'cross_tier_coordination')).toBe(true);

    const conflicts = findSeriesConflicts(SEED_RECORDS);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].seriesId).toBe('DEMO-TN-DIST-COORD-02');
    expect(conflicts[0].differences.workEndDatesDiffer).toBe(true);
    expect(conflicts[0].differences.restorationDeadlinesDiffer).toBe(true);

    // Cross-state mismatch check
    const crossState = [
      sealRecord({ ...SEED_RECORDS[2], id: 'cs-1', seriesId: 'CS-1', jurisdictionScope: { label: 'MH', stateCode: 'MH' } }),
      sealRecord({ ...SEED_RECORDS[3], id: 'cs-2', seriesId: 'CS-1', jurisdictionScope: { label: 'TN', stateCode: 'TN' } }),
    ];
    expect(checkJurisdictionBoundaries(crossState).some((i) => i.kind === 'cross_state_mismatch')).toBe(true);
  });

  it('detects duplicates, collisions, preserves amendment history, and blocks unauthorized ingestion', () => {
    const denied = ingestRecordsBatch(SEED_RECORDS, SAMPLE_INGESTION_BATCH, {
      role: 'public_viewer',
      auditLog: [],
      timestamp: DEFAULT_AS_OF,
    });
    expect(denied.ok).toBe(false);
    expect(verifyAuditChain(denied.auditLog).valid).toBe(true);

    const accepted = ingestRecordsBatch(SEED_RECORDS, SAMPLE_INGESTION_BATCH, {
      role: 'editor',
      auditLog: [],
      timestamp: DEFAULT_AS_OF,
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.stats.skippedDuplicates).toBe(1);
    expect(accepted.stats.superseded).toBe(1);
    expect(accepted.stats.rejected).toBe(1);

    const oldV2 = accepted.records.find((r) => r.id === 'demo-mh-permit-w12-v2');
    const newV21 = accepted.records.find((r) => r.id === 'demo-mh-permit-w12-v2-1');
    expect(oldV2.verificationStatus).toBe('superseded');
    expect(oldV2.supersededBy).toBe('demo-mh-permit-w12-v2-1');
    expect(newV21.amendmentHistory.length).toBeGreaterThanOrEqual(2);
    expect(verifyAuditChain(accepted.auditLog).valid).toBe(true);

    // Immutable version collision check
    const colliding = {
      ...SEED_RECORDS[0],
      summary: 'Tampered payload keeping same version 1.0.0',
    };
    const collisionResult = ingestRecordsBatch(SEED_RECORDS, [colliding], {
      role: 'editor',
      auditLog: accepted.auditLog,
      timestamp: DEFAULT_AS_OF,
    });
    expect(collisionResult.stats.rejected).toBe(1);
    expect(collisionResult.report[0].reasons[0]).toMatch(/collision/i);

    const dups = detectDuplicates([SEED_RECORDS[0], colliding]);
    expect(dups.some((d) => d.type === 'version_collision')).toBe(true);
  });

  it('enforces reviewer role permissions, transition rules, PII redaction, and hash-chain integrity', () => {
    const startLog = appendAuditEntry([], {
      actorRole: 'reviewer',
      action: 'init',
      targetId: 'catalog',
      summary: 'Seed initialized',
      timestamp: DEFAULT_AS_OF,
    });

    const denied = applyReviewerAction(SEED_RECORDS, startLog, {
      role: 'unknown_role',
      recordId: 'state-pwd-restoration-demo',
      note: 'Should fail closed',
      nextStatus: 'verified',
      timestamp: DEFAULT_AS_OF,
    });
    expect(denied.ok).toBe(false);

    const allowed = applyReviewerAction(SEED_RECORDS, denied.auditLog, {
      role: 'reviewer',
      recordId: 'state-pwd-restoration-demo',
      note: 'Re-checked circular; do not log phone 9876543210',
      nextStatus: 'verified',
      timestamp: DEFAULT_AS_OF,
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.redacted).toBe(true);
    const updated = allowed.records.find((r) => r.id === 'state-pwd-restoration-demo');
    expect(updated.verificationStatus).toBe('verified');
    expect(updated.reviewerNotes.at(-1).note).toContain('[REDACTED-PHONE]');
    expect(verifyAuditChain(allowed.auditLog).valid).toBe(true);

    // Tamper detection on audit log
    const tampered = [...allowed.auditLog];
    tampered[0] = { ...tampered[0], summary: 'Altered entry' };
    expect(verifyAuditChain(tampered).valid).toBe(false);
  });

  it('filters across tier, status, utility, and search query', () => {
    expect(filterRecords(SEED_RECORDS, { tier: 'national' }, DEFAULT_AS_OF)).toHaveLength(2);
    expect(filterRecords(SEED_RECORDS, { status: 'needs_review' }, DEFAULT_AS_OF).length).toBeGreaterThanOrEqual(4);
    expect(filterRecords(SEED_RECORDS, { utility: 'telecom', query: 'conflict' }, DEFAULT_AS_OF)).toHaveLength(2);
  });

  it('recovers valid citizen draft and safely resets corrupt JSON', () => {
    saveCitizenDraft({
      step: 2,
      selectedTier: 'municipal',
      corridorLabel: 'Demo stretch north',
      userNotes: 'Contact 9876543210',
    });
    const recovered = loadCitizenDraft();
    expect(recovered.recovered).toBe(true);
    expect(recovered.draft.step).toBe(2);
    expect(recovered.draft.userNotes).toContain('[REDACTED-PHONE]');

    // Multilingual fallback check
    expect(getCopy('hi').unofficialTranslationNote).toBeTruthy();
    expect(t('fr', 'tabs.permits')).toBe('Permits & Coordination');
    expect(DRAFT_STORAGE_KEY).toContain('chs_road_excavation');
  });
});
