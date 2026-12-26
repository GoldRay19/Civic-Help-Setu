import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  CONTENT_KINDS,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  JURISDICTION_TIERS,
  PUBLIC_HOUSING_RECORDS,
  USER_NOTE_BADGE_LABEL,
  VERIFICATION_STATUSES,
  buildPrintableSummary,
  createAllotmentGovernanceEngine,
  createUserNote,
  detectDuplicateRecords,
  detectSensitiveData,
  evaluateJourneyProgress,
  evaluateRecordFreshness,
  filterPublicHousingRecords,
  groupRecordsByJurisdiction,
  migrateDraftState,
  redactSensitiveText,
  rollbackDraftState,
  validatePublicHousingRecord,
} from './publicHousingAllotmentService.js';
import { PermissionDeniedError, setCurrentActor } from './accessControl.js';

const CITIZEN = { id: 'cit-1', role: 'citizen', username: 'Resident' };
const ADMIN = { id: 'adm-1', role: 'admin', username: 'Reviewer' };

beforeEach(() => {
  setCurrentActor(null);
});

afterEach(() => {
  setCurrentActor(null);
});

describe('publicHousingAllotmentService (#6130)', () => {
  it('contains zero real sensitive data or credentials in seeded records', () => {
    for (const record of PUBLIC_HOUSING_RECORDS) {
      const check = detectSensitiveData(record);
      expect(check.hasSensitiveData).toBe(false);
    }
  });

  it('covers all 5 jurisdiction tiers strictly separated', () => {
    const levels = new Set(PUBLIC_HOUSING_RECORDS.map((r) => r.jurisdiction.level));
    for (const tier of JURISDICTION_TIERS) {
      expect(levels.has(tier.id)).toBe(true);
    }

    const grouped = groupRecordsByJurisdiction(PUBLIC_HOUSING_RECORDS);
    expect(grouped.length).toBe(5);
    for (const group of grouped) {
      for (const rec of group.records) {
        expect(rec.jurisdiction.level).toBe(group.tier.id);
      }
    }
  });

  it('filters strictly by jurisdiction tier, status, and contentKind', () => {
    const agencyOnly = filterPublicHousingRecords(PUBLIC_HOUSING_RECORDS, { tier: 'agency' });
    expect(agencyOnly.length).toBeGreaterThan(0);
    expect(agencyOnly.every((r) => r.jurisdiction.level === 'agency')).toBe(true);

    const guidanceOnly = filterPublicHousingRecords(PUBLIC_HOUSING_RECORDS, {
      contentKind: CONTENT_KINDS.GENERAL_GUIDANCE,
    });
    expect(guidanceOnly.length).toBe(1);
    expect(guidanceOnly[0].id).toBe('guidance-general-correction-prep');

    const staleOnly = filterPublicHousingRecords(PUBLIC_HOUSING_RECORDS, {
      status: VERIFICATION_STATUSES.STALE,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(staleOnly.some((r) => r.id === 'state-ka-ashraya-stale-ref')).toBe(true);
  });

  it('evaluates source expiry/staleness and preserves conflict/superseded/incomplete/unavailable flags', () => {
    const staleRec = PUBLIC_HOUSING_RECORDS.find((r) => r.id === 'state-ka-ashraya-stale-ref');
    const staleEval = evaluateRecordFreshness(staleRec, '2026-12-26');
    expect(staleEval.effectiveStatus).toBe(VERIFICATION_STATUSES.STALE);
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.reviewRequired).toBe(true);

    const conflictRec = PUBLIC_HOUSING_RECORDS.find((r) => r.id === 'muni-ulb-objection-register-conflict');
    expect(evaluateRecordFreshness(conflictRec, '2026-12-26').effectiveStatus).toBe(VERIFICATION_STATUSES.CONFLICTING);

    const supersededRec = PUBLIC_HOUSING_RECORDS.find((r) => r.id === 'agency-mhada-draw-v1-superseded');
    expect(evaluateRecordFreshness(supersededRec, '2026-12-26').effectiveStatus).toBe(VERIFICATION_STATUSES.SUPERSEDED);

    const incompleteRec = PUBLIC_HOUSING_RECORDS.find((r) => r.id === 'dist-nodal-scrutiny-incomplete');
    const incEval = evaluateRecordFreshness(incompleteRec, '2026-12-26');
    expect(incEval.effectiveStatus).toBe(VERIFICATION_STATUSES.INCOMPLETE);
    expect(incEval.missingFields).toContain('sourceUrl');

    const unavailableRec = PUBLIC_HOUSING_RECORDS.find((r) => r.id === 'agency-dda-housing-unavailable');
    expect(evaluateRecordFreshness(unavailableRec, '2026-12-26').effectiveStatus).toBe(VERIFICATION_STATUSES.UNAVAILABLE);
  });

  it('validates records and rejects unsafe URLs, reversed dates, missing verified metadata, and PII/credentials', () => {
    const invalid = validatePublicHousingRecord({
      title: 'Bad',
      issuingAuthority: '',
      jurisdiction: { level: 'invalid_tier', region: '' },
      sourceUrl: 'javascript:alert(1)',
      publicationDate: '2026-12-10',
      effectiveDate: '2026-11-01',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.some((e) => e.includes('Title'))).toBe(true);
    expect(invalid.errors.some((e) => e.includes('Jurisdiction level'))).toBe(true);
    expect(invalid.errors.some((e) => e.includes('http(s) URL'))).toBe(true);
    expect(invalid.errors.some((e) => e.includes('earlier than publicationDate'))).toBe(true);

    const piiCandidate = validatePublicHousingRecord({
      title: 'Housing Draw Notice Example',
      issuingAuthority: 'Example Housing Board',
      jurisdiction: { level: 'state', region: 'Example State' },
      sourceUrl: 'https://pmay-urban.gov.in/',
      publicationDate: '2026-12-01',
      effectiveDate: '2026-12-02',
      verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
      summary: 'Contact 9876543210 or Aadhaar 1234 5678 9012 password:secret',
    });
    expect(piiCandidate.valid).toBe(false);
    expect(piiCandidate.errors.some((e) => e.includes('Sensitive data detected'))).toBe(true);
  });

  it('detects duplicate records by notice code and by authority/jurisdiction/title similarity', () => {
    const byCode = detectDuplicateRecords(
      {
        noticeCode: 'NAT-PMAYU-REF-01',
        title: 'Completely Different Title',
        issuingAuthority: 'Other Body',
        jurisdiction: { level: 'state', region: 'Other' },
      },
      PUBLIC_HOUSING_RECORDS
    );
    expect(byCode.isDuplicate).toBe(true);
    expect(byCode.matches[0].existingId).toBe('nat-mohua-pmay-u-framework');

    const byTitle = detectDuplicateRecords(
      {
        noticeCode: 'AGY-MHADA-NEW-99',
        title: 'MHADA Draw Results, Waitlist and Post-Draw Correction Reference Updated',
        issuingAuthority: 'Maharashtra Housing and Area Development Authority (MHADA)',
        jurisdiction: { level: 'agency', region: 'Maharashtra' },
        sourceUrl: 'https://housing.mhada.gov.in/',
      },
      PUBLIC_HOUSING_RECORDS
    );
    expect(byTitle.isDuplicate).toBe(true);
    expect(byTitle.matches[0].existingId).toBe('agency-mhada-draw-v2-current');
  });

  it('redacts PII, IFSC codes, bank numbers, and credentials', () => {
    const raw = 'Aadhaar 1234 5678 9012 PAN ABCDE1234F phone 9876543210 test@example.com IFSC SBIN0001234 otp:998877';
    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('998877');
  });

  it('keeps user-entered notes explicitly tagged as non-official and blocks sensitive input', () => {
    const blocked = createUserNote({ text: 'My OTP is otp:123456 and phone 9876543210' });
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('SENSITIVE_DATA_BLOCKED');

    const longSuffix = createUserNote({ text: 'Checked notice today.', referenceSuffix: '123456789' });
    expect(longSuffix.ok).toBe(false);
    expect(longSuffix.reason).toBe('SUFFIX_TOO_LONG');

    const okNote = createUserNote({
      text: 'Observed category mismatch on provisional list.',
      referenceSuffix: '4821',
    });
    expect(okNote.ok).toBe(true);
    expect(okNote.note.sourceKind).toBe('user_note');
    expect(okNote.note.isOfficialStatus).toBe(false);
    expect(okNote.note.officialLabel).toBe(USER_NOTE_BADGE_LABEL);
  });

  it('computes guided progress and generates a clearly separated printable summary', () => {
    const requiredIds = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.requirement === 'required').map((i) => i.id);
    const prog = evaluateJourneyProgress({
      completedSteps: ['step-identify-authority', 'step-check-source-freshness', 'step-compare-discrepancy'],
      checkedEvidence: requiredIds,
      userNotes: [{ id: 'n1', text: 'Visited ward desk note.' }],
    });
    expect(prog.readyForOfficialSubmissionCheck).toBe(true);
    expect(prog.requiredPercent).toBe(100);

    const summary = buildPrintableSummary({
      selectedRecord: PUBLIC_HOUSING_RECORDS[0],
      completedSteps: ['step-identify-authority'],
      checkedEvidence: [requiredIds[0]],
      userNotes: [{ text: 'Personal check note', referenceSuffix: '4821', createdAt: '2026-12-26' }],
    });
    expect(summary).toContain('INDEPENDENT PLATFORM NOTICE');
    expect(summary).toContain('SELECTED REFERENCE RECORD');
    expect(summary).toContain(USER_NOTE_BADGE_LABEL.toUpperCase());
    expect(summary).toContain('do NOT represent official case status');
  });

  it('enforces permissions, blocks verifying incomplete/conflicting records, and chains audit hashes', () => {
    const engine = createAllotmentGovernanceEngine({
      enforceClientPermission: true,
      referenceDate: '2026-12-26',
    });

    setCurrentActor(CITIZEN);
    expect(() =>
      engine.reviewRecord(CITIZEN, {
        recordId: 'nat-mohua-pmay-u-framework',
        decision: VERIFICATION_STATUSES.VERIFIED,
        note: 'Attempt by citizen',
      })
    ).toThrow(PermissionDeniedError);
    expect(() => engine.getAuditLog(CITIZEN)).toThrow(PermissionDeniedError);

    setCurrentActor(ADMIN);
    const blockIncomplete = engine.reviewRecord(ADMIN, {
      recordId: 'dist-nodal-scrutiny-incomplete',
      decision: VERIFICATION_STATUSES.VERIFIED,
      note: 'Trying to approve without URL',
    });
    expect(blockIncomplete.ok).toBe(false);
    expect(blockIncomplete.reason).toBe('INCOMPLETE_RECORD');

    const blockConflict = engine.reviewRecord(ADMIN, {
      recordId: 'muni-ulb-objection-register-conflict',
      decision: VERIFICATION_STATUSES.VERIFIED,
      note: 'Trying to approve unresolved conflict',
    });
    expect(blockConflict.ok).toBe(false);
    expect(blockConflict.reason).toBe('UNRESOLVED_CONFLICT');

    const okFirst = engine.reviewRecord(ADMIN, {
      recordId: 'state-ka-ashraya-stale-ref',
      decision: VERIFICATION_STATUSES.VERIFIED,
      note: 'Re-checked official Karnataka portal link',
    });
    expect(okFirst.ok).toBe(true);
    expect(okFirst.record.versionHistory.length).toBeGreaterThan(1);

    const okSecond = engine.reviewRecord(ADMIN, {
      recordId: 'muni-ulb-objection-register-conflict',
      decision: VERIFICATION_STATUSES.VERIFIED,
      note: 'Signed corrigendum confirmed ward counter channel',
      conflictNote: 'Resolved via latest signed municipal corrigendum',
    });
    expect(okSecond.ok).toBe(true);

    const log = engine.getAuditLog(ADMIN);
    expect(log.length).toBe(2);
    expect(log[0].prevHash).toBe('GENESIS');
    expect(log[1].prevHash).toBe(log[0].entryHash);
  });

  it('migrates and rolls back draft schema cleanly while stripping sensitive notes', () => {
    const migrated = migrateDraftState({
      version: 'chs-public-housing-allotment/v0',
      consentGranted: true,
      completedSteps: ['step-identify-authority', 'unknown-step'],
      checkedEvidence: ['ev-scheme-code'],
      userNotes: [
        { text: 'Clean non-sensitive note', referenceSuffix: '1234' },
        { text: 'Leaked Aadhaar 1234 5678 9012', referenceSuffix: '9999' },
      ],
    });
    expect(migrated.completedSteps).toEqual(['step-identify-authority']);
    expect(migrated.userNotes.length).toBe(1);
    expect(migrated.userNotes[0].isOfficialStatus).toBe(false);

    const rolled = rollbackDraftState(migrated);
    expect(rolled.version).toBe('chs-public-housing-allotment/v0');
    expect(rolled.userNotes.length).toBe(1);
  });
});
