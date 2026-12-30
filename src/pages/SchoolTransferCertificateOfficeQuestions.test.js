import { describe, expect, it } from 'vitest';
import { buildTransferOfficeQuestions, isTransferFollowUpDue, summarizeTransferStatus } from './SchoolTransferCertificateOfficeQuestions';
describe('transfer certificate office follow-up prompts', () => {
  it('provides questions about forms, clearance and processing time', () => {
    const questions = buildTransferOfficeQuestions();
    expect(questions).toHaveLength(5);
    expect(questions.join(' ')).toContain('processing time');
  });
  it('summarizes a submitted request without requiring personal data', () => {
    const summary = summarizeTransferStatus({ stage: 'Request submitted', requestedOn: '2026-12-20', acknowledgement: 'ACK-1' });
    expect(summary.hasAcknowledgement).toBe(true);
    expect(summary.stage).toBe('Request submitted');
  });
  it('shows no acknowledgement when a reference is blank', () => {
    expect(summarizeTransferStatus({ acknowledgement: ' ' }).hasAcknowledgement).toBe(false);
  });
  it('does not mark a recent request as overdue', () => {
    expect(isTransferFollowUpDue('2026-12-28', 7, new Date('2026-12-30'))).toBe(false);
  });
  it('marks a request due after the configured period', () => {
    expect(isTransferFollowUpDue('2026-12-01', 7, new Date('2026-12-30'))).toBe(true);
  });
  it('rejects an invalid request date for follow-up calculations', () => {
    expect(isTransferFollowUpDue('invalid-date')).toBe(false);
  });
});
