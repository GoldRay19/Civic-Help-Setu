import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  detectSchoolSafetyPii,
  validateNeutralObservationText,
  buildEditableAuditSummary,
  validateCorrectionOrAppealPayload,
  createSchoolBuildingSafetyGovernanceEngine,
  verifyAuditChain,
} from './governmentSchoolBuildingSafetyService.js';
import { validateAndSanitizeSchoolEvidence } from './governmentSchoolBuildingSafetyEvidenceService.js';
import {
  loadDraftState,
  saveDraftState,
  clearScopedDraft,
  purgeOnConsentWithdrawal,
  exportRedactedDraftJson,
  importRedactedDraftJson,
  SCHOOL_SAFETY_STORAGE_KEY,
} from './governmentSchoolBuildingSafetyStorage.js';
import { setCurrentActor, PermissionDeniedError } from './accessControl.js';
import {
  createMinimalJpegWithExifGps,
  createFakeExecutableBytes,
} from '../features/government-school-building-safety/tests/fixtures/sourceFixtures.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('governmentSchoolBuildingSafetyService, evidence & storage (#4290)', () => {
  beforeEach(() => setCurrentActor(null));
  afterEach(() => setCurrentActor(null));

  it('detects and rejects Aadhaar, passwords, OTPs, UPI/bank credentials, phone numbers, and student PII', () => {
    expect(detectSchoolSafetyPii('Call 9876543210 or Aadhaar 5544 3322 1100').hasSensitiveData).toBe(true);
    expect(detectSchoolSafetyPii('password: secret123 otp: 482910').hasSensitiveData).toBe(true);
    expect(detectSchoolSafetyPii('student name Rahul roll no 12').hasSensitiveData).toBe(true);

    const obsBad = validateNeutralObservationText('Principal Ramesh Sharma stole funds; phone 9876543210');
    expect(obsBad.valid).toBe(false);

    const obsStaffWarning = validateNeutralObservationText('Principal Ramesh Sharma did not unlock toilet block');
    expect(obsStaffWarning.valid).toBe(true);
    expect(obsStaffWarning.hasStaffAllegation).toBe(true);

    const obsNeutral = validateNeutralObservationText('Two of four girls toilet doors have broken latches as of 2026-12-20.');
    expect(obsNeutral.valid).toBe(true);
    expect(obsNeutral.warnings).toHaveLength(0);
  });

  it('validates facility uploads, requires child-privacy confirmation, strips EXIF/GPS, and rejects executables', async () => {
    const jpegBytes = createMinimalJpegWithExifGps();

    const blockedNoConfirm = await validateAndSanitizeSchoolEvidence(
      { name: 'toilet-door.jpg', type: 'image/jpeg', bytes: jpegBytes },
      { noMinorFacesOrPiiConfirmed: false }
    );
    expect(blockedNoConfirm.ok).toBe(false);
    expect(blockedNoConfirm.error.code).toBe('CHILD_PRIVACY_CONFIRMATION_REQUIRED');

    const stripped = await validateAndSanitizeSchoolEvidence(
      { name: 'toilet-door.jpg', type: 'image/jpeg', bytes: jpegBytes },
      { noMinorFacesOrPiiConfirmed: true, useCanvasReencode: false }
    );
    expect(stripped.ok).toBe(true);
    expect(stripped.item.metadataRemoved).toContain('exif');
    expect(stripped.item.metadataRemoved).toContain('gps');
    expect(stripped.item.remainingExposureNote).toContain('Visual content');

    const rejectedExe = await validateAndSanitizeSchoolEvidence(
      { name: 'payload.exe', type: 'application/octet-stream', bytes: createFakeExecutableBytes() },
      { noMinorFacesOrPiiConfirmed: true }
    );
    expect(rejectedExe.ok).toBe(false);

    const rejectedSpoofed = await validateAndSanitizeSchoolEvidence(
      { name: 'disguised.jpg', type: 'image/jpeg', bytes: createFakeExecutableBytes() },
      { noMinorFacesOrPiiConfirmed: true }
    );
    expect(rejectedSpoofed.ok).toBe(false);
  });

  it('generates editable summaries preserving source context and flagging stale/unavailable records', () => {
    const summary = buildEditableAuditSummary({
      schoolAlias: 'Govt Middle School East',
      udiseCode: '07010100101',
      stateCode: 'DL',
      districtOrWard: 'Zone 14',
      dimensions: { classrooms: 60, fireExits: 25 },
      evidenceInventory: [
        { displayName: 'exit_gate.jpg', mime: 'image/jpeg', bytes: 1200, sha256: 'abc123def456', metadataRemoved: ['exif', 'gps'] },
      ],
      referenceDate: new Date('2026-12-27T00:00:00Z'),
    });
    expect(summary.requiresUserReview).toBe(true);
    expect(summary.text).toContain('USER-ENTERED OBSERVATION — NOT AN OFFICIAL FINDING');
    expect(summary.text).toContain('exit_gate.jpg');
    expect(summary.text).toContain('PRESERVED OFFICIAL SOURCES');
  });

  it('enforces RBAC on governance review/audit and records who, what, when, and reason with hash-chain integrity', () => {
    const engine = createSchoolBuildingSafetyGovernanceEngine({
      enforceClientPermission: true,
      referenceDate: new Date('2026-12-27T00:00:00Z'),
    });

    setCurrentActor({ id: 'citizen-1', role: 'citizen', username: 'Parent' });
    expect(() =>
      engine.reviewRecord({ recordId: 'SRC-RTE-ACT-2009', action: 'approve', reason: 'Citizen spoof attempt' })
    ).toThrow(PermissionDeniedError);

    const cor = engine.submitCorrectionOrAppeal({
      targetType: 'source_record',
      recordId: 'SRC-UP-BASIC-JANSUNWAI',
      reason: 'outdated_circular',
      note: 'State portal page was updated with a new circular reference.',
    });
    expect(cor.ok).toBe(true);

    setCurrentActor({ id: 'admin-1', role: 'admin', username: 'Maintainer' });
    const reviewed = engine.reviewRecord({
      recordId: 'SRC-UP-BASIC-JANSUNWAI',
      action: 'correct',
      reason: 'Verified updated portal reference',
      patch: { maintainerNotes: 'Re-checked portal route on 2026-12-27' },
    });
    expect(reviewed.auditEntry.actorId).toBe('admin-1');
    expect(reviewed.auditEntry.changes.maintainerNotes.to).toContain('Re-checked');

    engine.resolveCorrectionOrAppeal({
      receiptCode: cor.item.receiptCode,
      decision: 'resolved',
      reason: 'Updated maintainer note on UP portal record',
    });

    const audit = engine.getAuditLog();
    expect(audit).toHaveLength(2);
    expect(verifyAuditChain(audit).valid).toBe(true);
  });

  it('prevents cross-user access to private drafts, requires consent, and works account-less', () => {
    const storage = createMemoryStorage();

    // Refuses write without consent
    const denied = saveDraftState(
      { consentGranted: false, draft: { schoolAlias: 'School A' }, accountScope: 'guest-device' },
      storage
    );
    expect(denied.saved).toBe(false);
    expect(storage.getItem(SCHOOL_SAFETY_STORAGE_KEY)).toBeNull();

    // Account-less guest save succeeds with consent
    const savedGuest = saveDraftState(
      { consentGranted: true, draft: { schoolAlias: 'Guest School Alias' }, accountScope: 'guest-device' },
      storage
    );
    expect(savedGuest.saved).toBe(true);

    // User B cannot read User A's or Guest's private draft
    const userALoaded = loadDraftState('user_alpha', storage);
    expect(userALoaded.draft.schoolAlias).toBe('');

    saveDraftState(
      { consentGranted: true, draft: { schoolAlias: 'Alpha Private Draft' }, accountScope: 'user_alpha' },
      storage
    );
    const userBLoaded = loadDraftState('user_beta', storage);
    expect(userBLoaded.draft.schoolAlias).toBe('');
    expect(loadDraftState('user_alpha', storage).draft.schoolAlias).toBe('Alpha Private Draft');

    // JSON export/import roundtrip blocks PII
    const exported = exportRedactedDraftJson({ schoolAlias: 'Safe Alias', stateCode: 'DL' });
    const restored = importRedactedDraftJson(exported);
    expect(restored.schoolAlias).toBe('Safe Alias');
    expect(() => importRedactedDraftJson(JSON.stringify({ schoolAlias: 'Aadhaar 5544 3322 1100' }))).toThrow();

    clearScopedDraft('user_alpha', storage);
    expect(loadDraftState('user_alpha', storage).draft.schoolAlias).toBe('');
    purgeOnConsentWithdrawal(storage);
    expect(storage.getItem(SCHOOL_SAFETY_STORAGE_KEY)).toBeNull();
  });

  it('rejects PII in correction/appeal payloads', () => {
    const bad = validateCorrectionOrAppealPayload({
      targetType: 'source_record',
      recordId: 'SRC-RTE-ACT-2009',
      reason: 'other_factual_mismatch',
      note: 'Contact principal at 9876543210 or email test@example.com',
    });
    expect(bad.valid).toBe(false);
  });
});
