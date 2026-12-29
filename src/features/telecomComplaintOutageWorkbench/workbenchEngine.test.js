import { describe, expect, it } from 'vitest';
import {
  APPEAL_STATES,
  CITIZEN_JOURNEY_STEPS,
  INITIAL_SOURCE_RECORDS,
  TICKET_RESPONSES,
  WORKBENCH_REFERENCE_DATE,
} from './catalog.js';
import {
  applySourceReview,
  buildCsvExport,
  buildEscalationGuidance,
  buildEvidenceChronology,
  buildJsonExport,
  buildPrintableSummary,
  computeChecklistProgress,
  computeOutageSummary,
  createEmptyCase,
  createUserNote,
  detectDuplicateSources,
  detectSourceConflicts,
  evaluateSourceHealth,
  normalizeSourceRecord,
  publishSourceAmendment,
  validateBillingDispute,
  validateComplaintTicket,
  validateOutageWindow,
  validateSourceRecord,
} from './workbenchEngine.js';

describe('workbenchEngine source provenance & change management', () => {
  it('rejects invalid records and enforces national/municipal jurisdiction boundaries', () => {
    const bad = validateSourceRecord({
      title: 'Hi',
      issuingAuthority: '',
      jurisdiction: { level: 'national', name: 'Example Municipal Ward 4' },
      sourceUrl: 'http://insecure.example.com',
      publicationDate: '2026-02-30',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.some((e) => e.field === 'jurisdiction.level')).toBe(true);
    expect(bad.errors.some((e) => e.field === 'sourceUrl')).toBe(true);
    expect(bad.errors.some((e) => e.field === 'publicationDate')).toBe(true);

    const centralUnderMunicipal = validateSourceRecord({
      title: 'TRAI Fourth Amendment 2026',
      issuingAuthority: 'Telecom Regulatory Authority of India',
      jurisdiction: { level: 'municipal', name: 'Local Ward' },
      sourceUrl: 'https://trai.gov.in',
      publicationDate: '2026-11-02',
      lastVerifiedAt: '2026-12-26',
    });
    expect(centralUnderMunicipal.valid).toBe(false);
    expect(centralUnderMunicipal.errors.some((e) => e.field === 'jurisdiction.level')).toBe(true);

    const allowedIncomplete = validateSourceRecord({
      title: 'Local Road Cut Notice',
      issuingAuthority: 'Municipal Works Desk',
      jurisdiction: { level: 'municipal', name: 'Ward 8' },
      sourceUrl: '',
      allowIncomplete: true,
    });
    expect(allowedIncomplete.valid).toBe(true);
    expect(allowedIncomplete.warnings.some((w) => w.field === 'sourceUrl')).toBe(true);
  });

  it('flags stale, incomplete, conflicting, unavailable, synthetic, and future-dated records', () => {
    const stale = normalizeSourceRecord({
      title: 'Old Circle Notice',
      issuingAuthority: 'Example Authority',
      jurisdiction: { level: 'state', name: 'Example State' },
      sourceUrl: 'https://dot.gov.in',
      lastVerifiedAt: '2026-01-01',
      verificationStatus: 'verified',
    });
    const staleHealth = evaluateSourceHealth(stale, WORKBENCH_REFERENCE_DATE);
    expect(staleHealth.freshness).toBe('stale');
    expect(staleHealth.flags).toContain('stale');
    expect(staleHealth.isAuthoritativeVerified).toBe(false);

    const future = normalizeSourceRecord({
      ...stale,
      lastVerifiedAt: '2027-02-01',
    });
    expect(evaluateSourceHealth(future, WORKBENCH_REFERENCE_DATE).freshness).toBe('future_date');

    const synth = INITIAL_SOURCE_RECORDS.find((r) => r.id === 'src-synth-lsa-notice');
    expect(evaluateSourceHealth(synth, WORKBENCH_REFERENCE_DATE).isAuthoritativeVerified).toBe(false);

    const conflicts = detectSourceConflicts(INITIAL_SOURCE_RECORDS);
    expect(conflicts.some((c) => c.topicKey === 'trai-appeal-window')).toBe(true);
  });

  it('detects duplicate source records', () => {
    const existing = INITIAL_SOURCE_RECORDS.map((r) => normalizeSourceRecord(r));
    const dup = detectDuplicateSources(
      {
        sourceRef: 'TRAI-REG-07-2026',
        title: 'Different label',
        issuingAuthority: 'TRAI',
        jurisdiction: { level: 'national', name: 'India' },
        sourceUrl: 'https://www.trai.gov.in',
      },
      existing,
    );
    expect(dup.isDuplicate).toBe(true);
  });

  it('enforces reviewer role guards for reviews and amendment archiving', () => {
    const existing = INITIAL_SOURCE_RECORDS.map((r) => normalizeSourceRecord(r));
    const deniedReview = applySourceReview({
      existingRecords: existing,
      recordId: 'src-synth-municipal-row',
      noteText: 'Attempt by resident',
      nextStatus: 'verified',
      actorRole: 'resident',
    });
    expect(deniedReview.ok).toBe(false);

    const allowedReview = applySourceReview({
      existingRecords: existing,
      recordId: 'src-synth-municipal-row',
      noteText: 'Checked notice; call 9876543210',
      nextStatus: 'unverified',
      actorRole: 'reviewer',
      timestamp: '2026-12-29T10:00:00Z',
    });
    expect(allowedReview.ok).toBe(true);
    const updated = allowedReview.records.find((r) => r.id === 'src-synth-municipal-row');
    expect(updated.reviewerNotes[0].text).toContain('[REDACTED_PHONE]');
    expect(updated.changeHistory.length).toBe(1);

    const deniedAmend = publishSourceAmendment({
      existingRecords: existing,
      previousRecordId: 'src-dot-pg-wing',
      amendment: {
        title: 'Updated DoT Guidance',
        issuingAuthority: 'Department of Telecommunications',
        jurisdiction: { level: 'national', name: 'India' },
        sourceUrl: 'https://dot.gov.in',
        sourceVersion: 'Annual Report 2025-26',
      },
      actorRole: 'resident',
    });
    expect(deniedAmend.ok).toBe(false);

    const allowedAmend = publishSourceAmendment({
      existingRecords: allowedReview.records,
      previousRecordId: 'src-dot-pg-wing',
      amendment: {
        sourceRef: 'DOT-AR-2025-26',
        title: 'Updated DoT Guidance 2025-26',
        issuingAuthority: 'Department of Telecommunications',
        jurisdiction: { level: 'national', name: 'India' },
        sourceUrl: 'https://dot.gov.in',
        sourceVersion: 'Annual Report 2025-26',
        publicationDate: '2026-12-20',
        effectiveDate: '2026-12-20',
        lastVerifiedAt: '2026-12-29',
      },
      actorRole: 'reviewer',
      timestamp: '2026-12-29T11:00:00Z',
    });
    expect(allowedAmend.ok).toBe(true);
    const superseded = allowedAmend.records.find((r) => r.id === 'src-dot-pg-wing');
    expect(superseded.verificationStatus).toBe('superseded');
    expect(superseded.supersededById).toBe(allowedAmend.amendmentRecord.id);
    expect(allowedAmend.amendmentRecord.versionHistory.length).toBe(1);
  });
});

describe('workbenchEngine citizen evidence, billing, chronology & exports', () => {
  const nowIst = '2026-12-29T18:00';

  it('reuses deduplicated outage duration and rejects reversed or future windows', () => {
    const w1 = validateOutageWindow({ start: '2026-12-28T08:00', end: '2026-12-28T09:00' }, nowIst);
    const w2 = validateOutageWindow({ start: '2026-12-28T08:30', end: '2026-12-28T09:30' }, nowIst);
    const wOpen = validateOutageWindow({ start: '2026-12-29T10:00', end: '' }, nowIst);
    expect(w1.valid && w2.valid && wOpen.valid).toBe(true);

    const summary = computeOutageSummary([w1.entry, w2.entry, wOpen.entry]);
    expect(summary).toEqual({
      totalWindows: 3,
      completedWindows: 2,
      openCount: 1,
      uniqueMinutes: 90,
      overlap: true,
    });

    expect(
      validateOutageWindow({ start: '2026-12-28T10:00', end: '2026-12-28T09:00' }, nowIst).valid,
    ).toBe(false);
    expect(validateOutageWindow({ start: '2026-12-30T10:00', end: '' }, nowIst).valid).toBe(false);
  });

  it('masks docket refs, detects duplicates, and blocks conflicting closure/appeal states', () => {
    const first = validateComplaintTicket(
      { docketRef: 'TK-9876-AB12', loggedAt: '2026-12-28T10:00', response: TICKET_RESPONSES[0] },
      [],
      nowIst,
    );
    expect(first.valid).toBe(true);
    expect(first.entry.docketRef).toBe('AB12');
    expect(first.entry.isOfficialStatus).toBe(false);

    const dup = validateComplaintTicket(
      { docketRef: 'XY-AB12', loggedAt: '2026-12-28T11:00', response: TICKET_RESPONSES[0] },
      [first.entry],
      nowIst,
    );
    expect(dup.warnings.some((w) => w.includes('Duplicate docket suffix'))).toBe(true);

    const conflict = validateComplaintTicket(
      {
        docketRef: 'CD34',
        loggedAt: '2026-12-28T10:00',
        response: TICKET_RESPONSES[2],
        appeal: APPEAL_STATES[1],
      },
      [],
      nowIst,
    );
    expect(conflict.valid).toBe(false);
  });

  it('validates billing disputes, flags disputed > billed, and redacts sensitive text', () => {
    expect(
      validateBillingDispute({ category: '', billCycle: 'x', disputedAmountInr: '-5' }, []).valid,
    ).toBe(false);

    const res = validateBillingDispute(
      {
        category: 'unauthorized_vas',
        billCycle: 'Nov 2026',
        billDate: '2026-11-30',
        billedAmountInr: '500',
        disputedAmountInr: '750',
        note: 'Charged via test@okaxis; OTP 112233',
      },
      [],
      WORKBENCH_REFERENCE_DATE,
    );
    expect(res.valid).toBe(true);
    expect(res.warnings.some((w) => w.includes('exceeds'))).toBe(true);
    expect(res.entry.note).not.toContain('test@okaxis');
    expect(res.entry.note).not.toContain('112233');
    expect(res.entry.isOfficialStatus).toBe(false);

    const dup = validateBillingDispute(
      {
        category: 'unauthorized_vas',
        billCycle: 'Nov 2026',
        disputedAmountInr: '750',
      },
      [res.entry],
      WORKBENCH_REFERENCE_DATE,
    );
    expect(dup.warnings.some((w) => w.includes('duplicate'))).toBe(true);
  });

  it('keeps user notes non-official and produces redacted summary, CSV, and JSON exports', () => {
    const noteRes = createUserNote({ text: 'Called desk; ref email a@b.co', noteDate: '2026-12-29' });
    expect(noteRes.ok).toBe(true);
    expect(noteRes.note.isOfficialStatus).toBe(false);
    expect(noteRes.note.text).toContain('[REDACTED_EMAIL]');

    const caseData = {
      ...createEmptyCase(),
      providerAlias: 'Provider A',
      stateOrUt: 'Maharashtra',
      locality: 'Pune',
      userNotes: [noteRes.note],
      checkedEvidence: { 'ev-provider-alias': true },
    };

    const progress = computeChecklistProgress(CITIZEN_JOURNEY_STEPS, caseData.checkedEvidence);
    expect(progress.requiredDone).toBe(1);
    expect(progress.percent).toBeGreaterThan(0);

    const guidance = buildEscalationGuidance(caseData, INITIAL_SOURCE_RECORDS);
    expect(guidance.conflictActive).toBe(true);

    const chrono = buildEvidenceChronology(caseData, INITIAL_SOURCE_RECORDS);
    expect(chrono.some((e) => !e.isOfficialStatus && e.badge.includes('NOT official'))).toBe(true);

    const summary = buildPrintableSummary({
      caseData,
      sourceRecords: INITIAL_SOURCE_RECORDS,
      journeySteps: CITIZEN_JOURNEY_STEPS,
      referenceDate: WORKBENCH_REFERENCE_DATE,
    });
    expect(summary).toContain('IMPORTANT DISCLAIMER');
    expect(summary).toContain('USER NOTE - NOT OFFICIAL');
    expect(summary).not.toContain('a@b.co');

    const csv = buildCsvExport(
      [
        normalizeSourceRecord({
          sourceRef: '=BAD',
          title: 'Formula Test',
          issuingAuthority: 'Test Auth',
          jurisdiction: { level: 'agency', name: 'Test' },
          sourceUrl: 'https://trai.gov.in',
        }),
      ],
      WORKBENCH_REFERENCE_DATE,
    );
    expect(csv).toContain('"\'=BAD"');

    const json = JSON.parse(
      buildJsonExport({
        caseData,
        sourceRecords: INITIAL_SOURCE_RECORDS,
        referenceDate: WORKBENCH_REFERENCE_DATE,
      }),
    );
    expect(json.caseContext.isOfficialStatus).toBe(false);
    expect(json.disclaimer).toContain('not a government authority');
  });
});
