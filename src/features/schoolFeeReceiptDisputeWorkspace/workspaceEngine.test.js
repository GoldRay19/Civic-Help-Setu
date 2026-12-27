import { describe, expect, it } from 'vitest';
import {
  EVIDENCE_CHECKLIST_BY_JURISDICTION,
  INITIAL_FEE_ORDERS,
} from './catalog.js';
import {
  applyReviewAction,
  buildCsvComparisonExport,
  buildJsonSummaryExport,
  buildRedactedClarificationMemo,
  buildTextSummaryExport,
  canReviewRecord,
  checkJurisdictionBoundary,
  compareReceiptAgainstOrder,
  detectDuplicateOrder,
  detectDuplicateReceipt,
  evaluateOrderHealth,
  getAuthorityProfile,
  getChecklistProgress,
  validateFeeOrderRecord,
} from './workspaceEngine.js';

describe('schoolFeeReceiptDisputeWorkspace engine (#6094)', () => {
  it('flags stale, expired, unavailable, incomplete, and conflicting orders properly', () => {
    const tnOrder = INITIAL_FEE_ORDERS.find((o) => o.id === 'ord-tn-2025-stale');
    const tnHealth = evaluateOrderHealth(tnOrder, '2026-12-27');
    expect(tnHealth.isStale).toBe(true);
    expect(tnHealth.isExpired).toBe(true);
    expect(tnHealth.flags).toEqual(
      expect.arrayContaining(['STALE', 'EXPIRED_PERIOD', 'UNAVAILABLE', 'INCOMPLETE']),
    );

    const mhOrder = INITIAL_FEE_ORDERS.find((o) => o.id === 'ord-mh-2026-a');
    const mhHealth = evaluateOrderHealth(mhOrder, '2026-12-27');
    expect(mhHealth.effectiveStatus).toBe('conflicting');
    expect(mhHealth.flags).toEqual(expect.arrayContaining(['CONFLICTING', 'INCOMPLETE']));
  });

  it('enforces jurisdiction boundary checks and blocks mixed-authority comparisons', () => {
    const mhOrder = INITIAL_FEE_ORDERS.find((o) => o.id === 'ord-mh-2026-a');
    const boundary = checkJurisdictionBoundary('IN-UP', mhOrder);
    expect(boundary.matches).toBe(false);
    expect(boundary.code).toBe('JURISDICTION_MISMATCH');

    const cmp = compareReceiptAgainstOrder({
      activeJurisdiction: 'IN-UP',
      order: mhOrder,
      receiptItems: [{ headName: 'Tuition Fee', amountINR: 15000 }],
      referenceDate: '2026-12-27',
    });
    expect(cmp.isComparisonBlocked).toBe(true);
    expect(cmp.isOfficialDetermination).toBe(false);
  });

  it('reconciles receipt items by reusing baseline organizer and tracks partial payments', () => {
    const upOrder = INITIAL_FEE_ORDERS.find((o) => o.id === 'ord-up-2026-v2');
    const cmp = compareReceiptAgainstOrder({
      activeJurisdiction: 'IN-UP',
      order: upOrder,
      receiptItems: [
        { headName: 'Tuition Fee', amountINR: 18500 },
        { headName: 'Smart Board Fee', amountINR: 2400 },
      ],
      partialPaymentINR: 5000,
      referenceDate: '2026-12-27',
    });
    expect(cmp.isComparisonBlocked).toBe(false);
    expect(cmp.discrepancies).toHaveLength(1);
    expect(cmp.discrepancies[0].differenceINR).toBe(2300);
    expect(cmp.unexplainedCharges).toHaveLength(1);
    expect(cmp.unexplainedCharges[0].headName).toBe('Smart Board Fee');
    expect(cmp.netBalanceAfterPartialINR).toBe(15900);
    expect(cmp.isOfficialStatus).toBe(false);
  });

  it('validates public order records and rejects invalid URLs, dates, PII, and duplicates', () => {
    const bad = validateFeeOrderRecord(
      {
        orderNumber: 'UP-DFRC/SAMPLE/2026-27/04',
        title: 'Duplicate Order',
        issuingAuthority: 'DFRC',
        jurisdiction: 'IN-UP',
        academicYear: '2026-27',
        sourceUrl: 'http://insecure.example.com',
        publishedDate: '2026-03-01',
        effectiveFrom: '2026-05-01',
        effectiveTo: '2026-04-01',
        notes: 'Contact 9876543210',
        lineItems: [{ headName: 'Tuition Fee', amountINR: -100 }],
      },
      INITIAL_FEE_ORDERS,
    );
    expect(bad.isValid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);
    expect(bad.duplicateIds).toContain('ord-up-2026-v2');

    const dupes = detectDuplicateOrder(INITIAL_FEE_ORDERS, {
      orderNumber: 'up-dfrc/sample/2026-27/04',
      jurisdiction: 'IN-UP',
      academicYear: '2026-27',
      title: 'Any Title',
    });
    expect(dupes).toHaveLength(1);

    const rcptDupes = detectDuplicateReceipt(
      [
        {
          id: 'r1',
          receiptRef: 'RCPT-DEMO-1',
          receiptDate: '2026-07-01',
          schoolLabel: 'Demo School',
          totalChargedINR: 15000,
        },
      ],
      {
        receiptRef: 'rcpt-demo-1',
        receiptDate: '2026-07-01',
        schoolLabel: 'Demo School',
        receiptItems: [{ amountINR: 15000 }],
      },
    );
    expect(rcptDupes).toHaveLength(1);
  });

  it('enforces reviewer role & jurisdiction permissions and logs redacted audit entries', () => {
    const upOrder = INITIAL_FEE_ORDERS.find((o) => o.id === 'ord-up-2026-v2');
    expect(canReviewRecord({ role: 'citizen', jurisdiction: 'IN-UP' }, upOrder).allowed).toBe(false);
    expect(canReviewRecord({ role: 'reviewer', jurisdiction: 'IN-MH' }, upOrder).allowed).toBe(false);
    expect(canReviewRecord({ role: 'reviewer', jurisdiction: 'IN-UP' }, upOrder).allowed).toBe(true);
    expect(canReviewRecord({ role: 'admin', jurisdiction: 'IN-DL' }, upOrder).allowed).toBe(true);

    const denied = applyReviewAction({
      actor: { role: 'citizen', jurisdiction: 'IN-UP' },
      record: upOrder,
      newStatus: 'stale',
      note: 'Trying to update status as citizen',
    });
    expect(denied.ok).toBe(false);

    const approved = applyReviewAction({
      actor: { role: 'reviewer', jurisdiction: 'IN-UP' },
      record: upOrder,
      newStatus: 'stale',
      note: 'Verified with portal; phone 9876543210 removed.',
      timestamp: '2026-12-27T10:00:00Z',
    });
    expect(approved.ok).toBe(true);
    expect(approved.record.verificationStatus).toBe('stale');
    expect(approved.auditEntry.note).not.toContain('9876543210');
    expect(approved.record.amendmentHistory.length).toBeGreaterThan(
      upOrder.amendmentHistory.length,
    );
  });

  it('produces redacted memo, text, JSON, and CSV exports marked non-official', () => {
    const profile = getAuthorityProfile('IN-UP');
    const order = INITIAL_FEE_ORDERS.find((o) => o.id === 'ord-up-2026-v2');
    const receiptMeta = {
      receiptRef: 'RCPT-DEMO-2026-999',
      receiptDate: '2026-07-10',
      schoolLabel: 'Demo Academy',
      campusLabel: 'North Campus',
      gradeLabel: 'Class 8',
      evidenceNotes: 'Student: Demo Child, Aadhaar 1234 5678 9012',
    };
    const comparison = compareReceiptAgainstOrder({
      activeJurisdiction: 'IN-UP',
      order,
      receiptItems: [{ headName: '=Tuition Fee', amountINR: 18000 }],
      referenceDate: '2026-12-27',
    });
    const checklist = EVIDENCE_CHECKLIST_BY_JURISDICTION['IN-UP'];
    const progress = getChecklistProgress(checklist, { [checklist[0].id]: true });
    expect(progress.completed).toBe(1);

    const memo = buildRedactedClarificationMemo({
      jurisdictionProfile: profile,
      order,
      receiptMeta,
      comparison,
    });
    expect(memo).toContain('not a legal finding');
    expect(memo).not.toContain('RCPT-DEMO-2026-999');

    const txt = buildTextSummaryExport({
      jurisdictionProfile: profile,
      order,
      receiptMeta,
      comparison,
      checklist,
      checkedIds: { [checklist[0].id]: true },
      timeline: [{ date: '2026-07-12', origin: 'user_entered', text: 'Email fake@example.com' }],
    });
    expect(txt).toContain('NOT OFFICIAL CASE STATUS');
    expect(txt).not.toContain('1234 5678 9012');
    expect(txt).not.toContain('fake@example.com');

    const json = JSON.parse(
      buildJsonSummaryExport({
        jurisdictionProfile: profile,
        order,
        receiptMeta,
        comparison,
        checklist,
        checkedIds: {},
        timeline: [],
        auditLog: [],
      }),
    );
    expect(json.isOfficialStatus).toBe(false);
    expect(json.isOfficialDetermination).toBe(false);
    expect(json.receiptSummary.evidenceNotes).not.toContain('Demo Child');

    const csv = buildCsvComparisonExport(comparison, order);
    expect(csv).toContain('"\'=Tuition Fee"');
  });
});
