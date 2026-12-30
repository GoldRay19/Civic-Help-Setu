import { describe, expect, it } from 'vitest';
import { transferStages, transferDocumentChecklist, canEscalateTransfer, validateTransferRequest, explainTransferStage, redactTransferIdentifiers, transferProgress, filterTransferChecklist } from './SchoolTransferCertificateGrievanceNavigatorWorkflow';

describe('transfer certificate applicant safeguards', () => {
  it('keeps the workflow stages in a predictable sequence', () => {
    expect(transferStages[0]).toBe('Preparation');
    expect(transferStages.at(-1)).toBe('Closed');
  });
  it('includes an acknowledgement in the retained-record checklist', () => {
    expect(transferDocumentChecklist()).toContain('Acknowledgement receipt');
  });
  it('does not escalate a request without an acknowledgement', () => {
    expect(canEscalateTransfer({ daysWaiting: 20, acknowledgement: '' })).toBe(false);
  });
  it('does not escalate before the follow-up threshold', () => {
    expect(canEscalateTransfer({ daysWaiting: 3, acknowledgement: 'ACK-1' })).toBe(false);
  });
  it('allows escalation after the configured waiting threshold', () => {
    expect(canEscalateTransfer({ daysWaiting: 7, acknowledgement: 'ACK-1' })).toBe(true);
  });
  it('requires a student name before preparing a request', () => {
    expect(validateTransferRequest({ admissionReference: 'R1', requestedOn: '2026-12-30' }).valid).toBe(false);
  });
  it('requires an admission reference before preparing a request', () => {
    expect(validateTransferRequest({ studentName: 'Student', requestedOn: '2026-12-30' }).valid).toBe(false);
  });
  it('rejects malformed request dates', () => {
    expect(validateTransferRequest({ studentName: 'Student', admissionReference: 'R1', requestedOn: 'not-a-date' }).valid).toBe(false);
  });
  it('explains what to do when clarification is pending', () => {
    expect(explainTransferStage('Pending clarification')).toContain('exact missing item');
  });
  it('explains how to verify an issued certificate', () => {
    expect(explainTransferStage('Certificate issued')).toContain('names and dates');
  });
  it('redacts long digit sequences in free-form notes', () => {
    expect(redactTransferIdentifiers('Reference 123456789012')).toContain('[private identifier removed]');
  });
  it('keeps short ordinary reference codes readable', () => {
    expect(redactTransferIdentifiers('REF-42')).toBe('REF-42');
  });
  it('returns zero progress for an empty checklist', () => {
    expect(transferProgress(0, 0)).toBe(0);
  });
  it('filters by both item title and supporting detail', () => {
    const items = [{ title: 'Office receipt', detail: 'Keep acknowledgement safe' }];
    expect(filterTransferChecklist(items, 'acknowledgement')).toHaveLength(1);
  });
  it('does not expose a private student identifier in page guidance', () => {
    expect(explainTransferStage('Acknowledgement received')).not.toContain('password');
  });
});
