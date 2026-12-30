import { describe, expect, it } from 'vitest';
import { buildTransferFollowUp, canEscalateTransfer, explainTransferStage, filterTransferChecklist, makeTransferTimeline, redactTransferIdentifiers, transferDocumentChecklist, transferProgress, validateTransferRequest } from './SchoolTransferCertificateGrievanceNavigatorWorkflow';
const rows = [{ id: '1', title: 'Admission record', detail: 'Check student details' }, { id: '2', title: 'Library clearance', detail: 'Return issued books' }];
describe('school transfer certificate workflow', () => {
  it('filters checklist by title and details', () => { expect(filterTransferChecklist(rows, 'library')).toHaveLength(1); expect(filterTransferChecklist(rows, 'student')[0].id).toBe('1'); });
  it('returns all checklist rows for blank search', () => expect(filterTransferChecklist(rows, '')).toHaveLength(2));
  it('calculates a bounded completion percentage', () => { expect(transferProgress(2, 4)).toBe(50); expect(transferProgress(8, 4)).toBe(100); expect(transferProgress(0, 0)).toBe(0); });
  it('validates request fields and dates', () => { expect(validateTransferRequest({ studentName: 'A', admissionReference: 'R1', requestedOn: '2026-12-30' }).valid).toBe(true); expect(validateTransferRequest({}).errors).toHaveLength(3); });
  it('explains current and unknown stages safely', () => { expect(explainTransferStage('Pending clarification')).toContain('writing'); expect(explainTransferStage('other')).toContain('requirements'); });
  it('builds a follow-up record with a safe stage', () => { expect(buildTransferFollowUp({ stage: 'Closed', reference: ' REF ', notes: 'done' }).reference).toBe('REF'); expect(buildTransferFollowUp({ stage: 'unknown' }).stage).toBe('Preparation'); });
  it('redacts long numeric identifiers from notes', () => expect(redactTransferIdentifiers('Call 9876543210')).toContain('[private identifier removed]'));
  it('requires an acknowledgement and elapsed time before escalation', () => { expect(canEscalateTransfer({ daysWaiting: 8, acknowledgement: 'ACK' })).toBe(true); expect(canEscalateTransfer({ daysWaiting: 2, acknowledgement: 'ACK' })).toBe(false); });
  it('creates a stable ordered timeline', () => { const rows = makeTransferTimeline(); expect(rows[0].sequence).toBe(1); expect(rows.length).toBeGreaterThan(4); });
  it('lists common records to retain', () => expect(transferDocumentChecklist()).toContain('Acknowledgement receipt'));
});
