import { describe, expect, it } from 'vitest';
import {
  EVIDENCE_CHECKLIST,
  INITIAL_AUDIT_LOG,
  JURISDICTION_RULES,
  OFFICIAL_PORTAL_CONTACTS,
  SAMPLE_SIGNAL_FAULT_NOTICES,
} from './catalog.js';
import {
  appendAuditEntry,
  buildAmendmentTimeline,
  buildPrintableSummary,
  buildVersionChain,
  canPerformAction,
  computeSummaryMetrics,
  createReviewerNote,
  detectDuplicateReports,
  detectRecordConflicts,
  evaluateRecordFlags,
  evaluateRecordFreshness,
  filterNotices,
  getAccessibleDetourBreakdown,
  groupRulesByJurisdiction,
  validateFaultDraft,
  validateHubRecord,
} from './signalHubEngine.js';

describe('signalHubEngine (#6110)', () => {
  it('keeps official catalog URLs clean and jurisdiction rules separated across all 5 levels', () => {
    for (const portal of OFFICIAL_PORTAL_CONTACTS) {
      const check = validateHubRecord({
        ...portal,
        issuingAuthority: portal.authorityName,
        sourceVersion: 'v1.0',
      });
      expect(check.valid, `${portal.id}: ${check.errors.join(', ')}`).toBe(true);
      expect(check.urlIsOfficial).toBe(true);
    }

    const grouped = groupRulesByJurisdiction(JURISDICTION_RULES);
    expect(grouped.national.length).toBeGreaterThan(0);
    expect(grouped.state.length).toBeGreaterThan(0);
    expect(grouped.district.length).toBeGreaterThan(0);
    expect(grouped.municipal.length).toBeGreaterThan(0);
    expect(grouped.agency.length).toBeGreaterThan(0);

    // Ensure no rule leaks into another jurisdiction bucket
    expect(grouped.national.every((r) => r.jurisdictionLevel === 'national')).toBe(true);
    expect(grouped.municipal.every((r) => r.jurisdictionLevel === 'municipal')).toBe(true);
    expect(grouped.agency.every((r) => r.jurisdictionLevel === 'agency')).toBe(true);
  });

  it('flags incomplete, invalid, stale, expired, unavailable, superseded, and conflicting records', () => {
    const incomplete = validateHubRecord({
      id: 'BAD-1',
      issuingAuthority: '',
      jurisdictionLevel: 'unknown',
      sourceUrl: 'not-a-url',
      publicationDate: 'bad-date',
      effectiveDate: null,
      lastVerifiedAt: null,
      verificationStatus: 'bogus',
    });
    expect(incomplete.valid).toBe(false);
    expect(incomplete.isIncomplete).toBe(true);
    expect(incomplete.errors.length).toBeGreaterThanOrEqual(6);

    const fresh = evaluateRecordFreshness(
      { lastVerifiedAt: '2026-12-25T00:00:00Z' },
      { referenceDate: '2026-12-27' },
    );
    expect(fresh.status).toBe('current');
    expect(fresh.isStale).toBe(false);

    const stale = evaluateRecordFreshness(
      { lastVerifiedAt: '2026-12-01T00:00:00Z' },
      { referenceDate: '2026-12-27', staleAfterDays: 14, expireAfterDays: 45 },
    );
    expect(stale.status).toBe('stale');
    expect(stale.isStale).toBe(true);
    expect(stale.isExpired).toBe(false);

    const expired = evaluateRecordFreshness(
      { lastVerifiedAt: '2026-10-01T00:00:00Z' },
      { referenceDate: '2026-12-27', staleAfterDays: 14, expireAfterDays: 45 },
    );
    expect(expired.status).toBe('expired');
    expect(expired.isExpired).toBe(true);

    const conflicts = detectRecordConflicts(SAMPLE_SIGNAL_FAULT_NOTICES);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].noticeIds).toEqual(['PCS-2026-301', 'PCS-2026-302']);

    const unavailableNotice = SAMPLE_SIGNAL_FAULT_NOTICES.find((n) => n.id === 'PCS-2026-501');
    const unavailableFlags = evaluateRecordFlags(unavailableNotice, {
      conflicts,
      referenceDate: '2026-12-27',
    });
    const codes = unavailableFlags.map((f) => f.code);
    expect(codes).toContain('unavailable');
    expect(codes).toContain('incomplete');
    expect(codes).toContain('stale');

    const supersededNotice = SAMPLE_SIGNAL_FAULT_NOTICES.find((n) => n.id === 'PCS-2026-201');
    const supersededFlags = evaluateRecordFlags(supersededNotice, { conflicts });
    expect(supersededFlags.some((f) => f.code === 'superseded')).toBe(true);
  });

  it('separates approved accessible detours from superseded and unpublished ones', () => {
    const amended = SAMPLE_SIGNAL_FAULT_NOTICES.find((n) => n.id === 'PCS-2026-202');
    const breakdown = getAccessibleDetourBreakdown(amended);
    expect(breakdown.approved).toHaveLength(1);
    expect(breakdown.approved[0].id).toBe('DET-202-NEW');
    expect(breakdown.superseded).toHaveLength(1);
    expect(breakdown.superseded[0].id).toBe('DET-201-OLD');

    const districtConflict = SAMPLE_SIGNAL_FAULT_NOTICES.find((n) => n.id === 'PCS-2026-302');
    const distBreakdown = getAccessibleDetourBreakdown(districtConflict);
    expect(distBreakdown.approved).toHaveLength(0);
    expect(distBreakdown.unpublished).toHaveLength(1);
  });

  it('preserves version chains, amendment history, metrics, and filters', () => {
    const chain = buildVersionChain(SAMPLE_SIGNAL_FAULT_NOTICES, 'XING-DEL-RING-HOSP');
    expect(chain.map((n) => n.id)).toEqual(['PCS-2026-202', 'PCS-2026-201']);

    const timeline = buildAmendmentTimeline(chain[0]);
    expect(timeline.length).toBe(2);
    expect(timeline[0].version).toBe('v2.0');

    const metrics = computeSummaryMetrics(SAMPLE_SIGNAL_FAULT_NOTICES, {
      referenceDate: '2026-12-27',
    });
    expect(metrics.totalNotices).toBe(SAMPLE_SIGNAL_FAULT_NOTICES.length);
    expect(metrics.activeVerified).toBe(2);
    expect(metrics.flaggedForReview).toBeGreaterThanOrEqual(4);

    const onlyFlagged = filterNotices(SAMPLE_SIGNAL_FAULT_NOTICES, { flagsOnly: true });
    expect(onlyFlagged.length).toBe(metrics.flaggedForReview);

    const agencyOnly = filterNotices(SAMPLE_SIGNAL_FAULT_NOTICES, { jurisdictionLevel: 'agency' });
    expect(agencyOnly.every((n) => n.jurisdictionLevel === 'agency')).toBe(true);
  });

  it('validates citizen drafts, detects duplicates, redacts secrets, and keeps user notes non-official', () => {
    const bad = validateFaultDraft({ crossingName: 'Hi', jurisdictionLevel: 'bad' });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);

    const good = validateFaultDraft({
      crossingName: 'Metro Station East Junction Pedestrian Crossing',
      landmark: 'East Gate Plaza',
      jurisdictionLevel: 'municipal',
      faultType: 'audible_signal_silent',
      observedDate: '2026-12-26',
      direction: 'East arm north-south',
      notes: 'Audio beacon silent. My OTP 123456 and phone 9876543210.',
      checkedEvidenceIds: ['ev-crossing-name', 'ev-fault-type'],
    });
    expect(good.valid).toBe(true);
    expect(good.sensitiveDetected).toBe(true);
    expect(good.sanitized.notes).not.toContain('123456');
    expect(good.sanitized.notes).not.toContain('9876543210');
    expect(good.sanitized.recordType).toBe('user_entered');
    expect(good.sanitized.officialStatusClaim).toBe(false);

    const dupes = detectDuplicateReports(good.sanitized, SAMPLE_SIGNAL_FAULT_NOTICES, []);
    expect(dupes.length).toBeGreaterThanOrEqual(1);
    expect(dupes[0].id).toBe('PCS-2026-101');

    const printable = buildPrintableSummary({
      notice: SAMPLE_SIGNAL_FAULT_NOTICES[0],
      draft: good.sanitized,
      evidenceChecklist: EVIDENCE_CHECKLIST,
      referenceDate: '2026-12-27',
    });
    expect(printable).toContain('Not a government authority');
    expect(printable).toContain('USER-ENTERED DRAFT (NOT AN OFFICIAL CASE STATUS)');
    expect(printable).not.toContain('9876543210');
    expect(printable).toContain('https://bbmp.gov.in/');
  });

  it('enforces reviewer permissions and appends redacted immutable audit entries', () => {
    expect(canPerformAction('resident', 'add_reviewer_note')).toBe(false);
    expect(canPerformAction('reviewer', 'add_reviewer_note')).toBe(true);
    expect(canPerformAction('editor', 'verify_record')).toBe(true);
    expect(canPerformAction('reviewer', 'verify_record')).toBe(false);

    const denied = createReviewerNote({
      role: 'resident',
      recordId: 'PCS-2026-101',
      category: 'stale_verification',
      text: 'Please re-verify this record soon.',
    });
    expect(denied.ok).toBe(false);
    expect(denied.error).toContain('Permission denied');

    const allowed = createReviewerNote({
      role: 'reviewer',
      recordId: 'PCS-2026-401',
      category: 'stale_verification',
      text: 'Needs re-check; do not call 9876543210.',
      timestamp: '2026-12-27T09:00:00Z',
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.note.wasRedacted).toBe(true);
    expect(allowed.note.text).not.toContain('9876543210');
    expect(allowed.note.sourceClassification).toBe('user_entered');

    const nextLog = appendAuditEntry(INITIAL_AUDIT_LOG, {
      actorRole: 'reviewer',
      recordId: 'PCS-2026-401',
      action: 'add_reviewer_note',
      sourceClassification: 'user_entered',
      summary: allowed.note.text,
    });
    expect(nextLog.length).toBe(INITIAL_AUDIT_LOG.length + 1);
    expect(INITIAL_AUDIT_LOG.length).toBe(3); // original remains unmutated
  });
});
