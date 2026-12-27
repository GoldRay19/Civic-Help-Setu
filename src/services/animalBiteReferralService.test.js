import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  buildPrintableSummary,
  calculateChecklistProgress,
  createAnimalBiteReferralGovernanceEngine,
  createChronologyEntry,
  detectDuplicateChronologyEntry,
  detectDuplicateSourceRecord,
  evaluateSourceFreshness,
  filterSourcesByJurisdiction,
  groupSourcesByJurisdiction,
  redactSensitiveText,
  validateCitizenForm,
  validatePublicSourceRecord,
} from './animalBiteReferralService.js';
import { INITIAL_SOURCE_RECORDS } from '../data/animalBiteReferralData.js';
import { PermissionDeniedError, setCurrentActor } from './accessControl.js';

describe('animalBiteReferralService', () => {
  beforeEach(() => {
    setCurrentActor(null);
  });

  afterEach(() => {
    setCurrentActor(null);
  });

  describe('privacy redaction & form validation', () => {
    it('redacts Aadhaar-like IDs, emails, phone numbers, and secret tokens', () => {
      const sample = 'Call 9876543210 or mail test@example.invalid ID 1234 5678 9012 otp: 112233';
      const result = redactSensitiveText(sample);
      expect(result.text).toContain('[REDACTED-PHONE]');
      expect(result.text).toContain('[REDACTED-EMAIL]');
      expect(result.text).toContain('[REDACTED-ID]');
      expect(result.text).toContain('[REDACTED-SECRET]');
      expect(result.text).not.toContain('9876543210');
      expect(result.text).not.toContain('1234 5678 9012');
    });

    it('validates citizen form dates and flags sensitive input warnings', () => {
      const result = validateCitizenForm({
        stateOrUt: 'Sample State',
        careDate: '2026-02-30',
        followupContact: '9876543210',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.careDate).toBeTruthy();
      expect(result.hasPrivacyWarnings).toBe(true);
      expect(result.privacyWarnings.followupContact).toBeTruthy();
    });
  });

  describe('source validation, duplicates, and freshness', () => {
    it('rejects incomplete or invalid public source records', () => {
      const result = validatePublicSourceRecord({
        title: 'Hi',
        issuingAuthority: '',
        jurisdictionLevel: 'global',
        jurisdictionScope: '',
        sourceUrl: 'javascript:alert(1)',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.title).toBeTruthy();
      expect(result.errors.issuingAuthority).toBeTruthy();
      expect(result.errors.jurisdictionLevel).toBeTruthy();
      expect(result.errors.sourceUrl).toBeTruthy();
    });

    it('rejects public source records containing personal emails or phone numbers', () => {
      const result = validatePublicSourceRecord({
        title: 'District Desk Notice',
        issuingAuthority: 'District Health Office',
        jurisdictionLevel: 'district',
        jurisdictionScope: 'Sample District',
        sourceUrl: 'https://example.gov.in/',
        contactNote: 'Call 9876543210',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.privacy).toBeTruthy();
    });

    it('detects duplicate public source records by title and jurisdiction', () => {
      const dup = detectDuplicateSourceRecord(
        {
          title: 'Ministry of Health and Family Welfare (MoHFW) Portal',
          jurisdictionLevel: 'national',
          sourceUrl: 'https://mohfw.gov.in/',
        },
        INITIAL_SOURCE_RECORDS
      );
      expect(dup).toBeTruthy();
      expect(dup.id).toBe('abr-nat-mohfw');
    });

    it('flags expired verified records as stale', () => {
      const freshness = evaluateSourceFreshness(
        {
          id: 'old-rec',
          sourceUrl: 'https://example.gov.in/',
          publishedDate: '2024-01-01',
          lastVerifiedAt: '2025-01-01',
          verificationStatus: 'verified',
        },
        { now: '2026-12-27T00:00:00Z' }
      );
      expect(freshness.isStale).toBe(true);
      expect(freshness.effectiveStatus).toBe('stale');
      expect(freshness.needsReview).toBe(true);
    });

    it('preserves explicit unavailable, conflicting, incomplete, and superseded flags', () => {
      const statuses = INITIAL_SOURCE_RECORDS.map((r) => evaluateSourceFreshness(r).effectiveStatus);
      expect(statuses).toContain('unavailable');
      expect(statuses).toContain('conflicting');
      expect(statuses).toContain('incomplete');
      expect(statuses).toContain('superseded');
    });
  });

  describe('jurisdiction boundaries & status integrity', () => {
    it('filters and groups sources strictly by jurisdiction tier without merging rules', () => {
      const nationalOnly = filterSourcesByJurisdiction(INITIAL_SOURCE_RECORDS, 'national');
      expect(nationalOnly.length).toBeGreaterThan(0);
      expect(nationalOnly.every((r) => r.jurisdictionLevel === 'national')).toBe(true);

      const grouped = groupSourcesByJurisdiction(INITIAL_SOURCE_RECORDS);
      expect(grouped.national.every((r) => r.jurisdictionLevel === 'national')).toBe(true);
      expect(grouped.municipal.every((r) => r.jurisdictionLevel === 'municipal')).toBe(true);
      expect(grouped.state.every((r) => r.jurisdictionLevel === 'state')).toBe(true);
    });

    it('marks user-entered chronology entries as non-official notes', () => {
      const entry = createChronologyEntry({
        text: 'Called district desk; email demo@example.invalid',
        date: '2026-12-20',
      });
      expect(entry.entryOrigin).toBe('user_entered');
      expect(entry.isOfficialStatus).toBe(false);
      expect(entry.officialStatusLabel).toMatch(/NOT an official case status/i);
      expect(entry.text).toContain('[REDACTED-EMAIL]');
    });

    it('detects duplicate chronology entries on the same date', () => {
      const existing = [{ id: '1', date: '2026-12-20', text: 'Called helpdesk' }];
      expect(
        detectDuplicateChronologyEntry({ date: '2026-12-20', text: 'called   helpdesk!' }, existing)
      ).toBeTruthy();
      expect(
        detectDuplicateChronologyEntry({ date: '2026-12-21', text: 'Called helpdesk' }, existing)
      ).toBeNull();
    });

    it('calculates required vs optional checklist progress and builds redacted summary', () => {
      const progress = calculateChecklistProgress({ 'chk-medical-priority': true });
      expect(progress.completedCount).toBe(1);
      expect(progress.requiredCompleted).toBe(1);
      expect(progress.percent).toBe(13);

      const summary = buildPrintableSummary({
        form: { stateOrUt: 'Test State', followupContact: '9876543210' },
        checked: { 'chk-medical-priority': true },
        notes: 'Note with test@example.invalid',
        chronology: [createChronologyEntry({ text: 'Visited PHC', date: '2026-12-20' })],
        sources: INITIAL_SOURCE_RECORDS.slice(0, 2),
      });
      expect(summary).toContain('NOT a government authority');
      expect(summary).toContain('[REDACTED-PHONE]');
      expect(summary).toContain('[REDACTED-EMAIL]');
      expect(summary).toContain('[USER NOTE]');
    });
  });

  describe('governance engine permissions & audit history', () => {
    it('denies anonymous and citizen roles from reviewer mutations and audit log reads', () => {
      const engine = createAnimalBiteReferralGovernanceEngine({ enforceClientPermission: true });
      expect(() =>
        engine.reviewRecord({ recordId: 'abr-nat-nhm-portal', nextStatus: 'verified', reason: 'Checked link' })
      ).toThrow(PermissionDeniedError);
      expect(() => engine.getAuditLog()).toThrow(PermissionDeniedError);

      setCurrentActor({ id: 'c1', role: 'citizen', username: 'Resident' });
      expect(() =>
        engine.addRecord({
          title: 'New State Portal',
          issuingAuthority: 'State Health Dept',
          jurisdictionLevel: 'state',
          jurisdictionScope: 'Sample State',
          sourceUrl: 'https://example.gov.in/',
        })
      ).toThrow(PermissionDeniedError);
    });

    it('allows citizens to flag records without altering official status and blocks duplicates', () => {
      const engine = createAnimalBiteReferralGovernanceEngine({ enforceClientPermission: true });
      const first = engine.submitFlag({
        recordId: 'abr-nat-nhm-portal',
        reason: 'stale',
        note: 'Link redirects to archive',
      });
      expect(first.ok).toBe(true);
      const dup = engine.submitFlag({
        recordId: 'abr-nat-nhm-portal',
        reason: 'stale',
        note: 'Link redirects to archive',
      });
      expect(dup.ok).toBe(false);
    });

    it('preserves amendment history and writes chained audit logs for admin reviews', () => {
      setCurrentActor({ id: 'a1', role: 'admin', username: 'Reviewer' });
      const engine = createAnimalBiteReferralGovernanceEngine({ enforceClientPermission: true });
      const res = engine.reviewRecord({
        recordId: 'abr-nat-nhm-portal',
        nextStatus: 'verified',
        reason: 'Manually re-verified portal root and programme page',
      });
      expect(res.ok).toBe(true);
      expect(res.record.version).toBe('1.1');
      expect(res.record.amendmentHistory.length).toBe(2);

      const log = engine.getAuditLog();
      expect(log.length).toBe(1);
      expect(log[0].action).toBe('record.reviewed');
      expect(log[0].entryHash).toMatch(/^h_/);
    });
  });
});
