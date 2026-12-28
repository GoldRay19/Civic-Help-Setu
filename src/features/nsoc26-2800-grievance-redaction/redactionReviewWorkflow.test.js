import { afterEach, describe, expect, it } from 'vitest';
import { setCurrentActor } from '../../services/accessControl';
import {
  buildAuditEventExport,
  buildRedactionAuditExport,
  canPublishRedactionDraft,
  clearRedactionWorkspace,
  createCorrectionAppeal,
  createLocalAuditEvent,
  createRedactionDraft,
  getRetentionState,
  REDACTION_RETENTION_HOURS,
  resolveCorrectionAppeal,
  reviewRedactionDraft,
} from './redactionReviewWorkflow';

const draftInput = {
  sourceId: 'source-1',
  redactedText: 'Applicant [REDACTED:PHONE] requests a status update.',
  findings: [
    { category: 'phone', start: 10, end: 20, value: '9876543210' },
    { category: 'email', start: 30, end: 50 },
  ],
  policyVersion: '2026.1',
  submitter: 'Public User',
};

afterEach(() => setCurrentActor(null));

describe('human redaction review workflow', () => {
  it('creates a draft containing redacted text and counts, never original text', () => {
    const result = createRedactionDraft(draftInput, 'draft-1');
    expect(result.ok).toBe(true);
    expect(result.draft.status).toBe('pending-review');
    expect(result.draft.redactionSummary.categories).toEqual({ phone: 1, email: 1 });
    expect(result.draft).not.toHaveProperty('originalText');
    expect(JSON.stringify(result.draft)).not.toContain('9876543210');
  });

  it('rejects any attempt to persist original source text in a review record', () => {
    expect(createRedactionDraft({ ...draftInput, originalText: 'Private original' }).ok).toBe(false);
  });

  it('denies citizen review decisions even when the service is called directly', () => {
    const draft = createRedactionDraft(draftInput, 'draft-2').draft;
    setCurrentActor({ id: 'citizen-1', role: 'citizen', username: 'Citizen' });
    expect(() => reviewRedactionDraft(draft, 'approved-for-publication', 'Looks good')).toThrow(/Not allowed/);
  });

  it('requires a reason and admin role before approving a draft', () => {
    const draft = createRedactionDraft(draftInput, 'draft-3').draft;
    setCurrentActor({ id: 'admin-1', role: 'admin', username: 'Privacy Reviewer' });
    expect(reviewRedactionDraft(draft, 'approved-for-publication', '').ok).toBe(false);
    expect(reviewRedactionDraft(draft, 'approved-for-publication', 'Phone 9876543210 was removed.').ok).toBe(false);
    const approved = reviewRedactionDraft(draft, 'approved-for-publication', 'Reviewed complete redacted text.');
    expect(approved.ok).toBe(true);
    expect(canPublishRedactionDraft(approved.draft)).toBe(true);
    expect(approved.draft.publicationStatus).toBe('approved-not-published');
  });

  it('creates correction requests and requires admin resolution', () => {
    const draft = createRedactionDraft(draftInput, 'draft-4').draft;
    const request = createCorrectionAppeal(draft, {
      category: 'over-redaction',
      reason: 'A public-interest paragraph was removed unnecessarily.',
    }, 'appeal-1');
    expect(request.ok).toBe(true);
    setCurrentActor({ id: 'citizen-2', role: 'citizen', username: 'Citizen' });
    expect(() => resolveCorrectionAppeal(request.appeal, 'accepted', 'Reviewed')).toThrow(/Not allowed/);
    setCurrentActor({ id: 'admin-2', role: 'admin', username: 'Reviewer' });
    const resolved = resolveCorrectionAppeal(request.appeal, 'accepted', 'Reopen the redaction draft for correction.');
    expect(resolved.appeal.status).toBe('accepted');
    expect(resolved.appeal.resolutionHistory[0].reviewer).toBe('Reviewer');
  });

  it('exports an audit record without original text, detected values or redacted content', () => {
    const draft = createRedactionDraft(draftInput, 'draft-5').draft;
    const exported = buildRedactionAuditExport(draft, {
      portalName: 'Public Portal',
      jurisdiction: 'Example District',
      sourceUrl: 'https://example.gov.in',
      sourceType: 'official-portal',
      effectiveFrom: '2026-01-01',
      lastVerifiedAt: '2026-12-20',
    });
    const serialized = JSON.stringify(exported);
    expect(exported.ok).toBe(true);
    expect(serialized).not.toContain('9876543210');
    expect(serialized).not.toContain('Applicant [REDACTED');
    expect(serialized).not.toContain('originalText');
    expect(exported.export.privacy.redactedTextIncluded).toBe(false);
  });

  it('retains only an active in-memory session within the configured retention window', () => {
    const now = Date.parse('2026-12-28T12:00:00Z');
    expect(getRetentionState('2026-12-28T00:00:00Z', now).expired).toBe(false);
    expect(getRetentionState('2026-12-26T00:00:00Z', now).status).toBe('expired');
    expect(REDACTION_RETENTION_HOURS).toBe(24);
  });

  it('clears the session workspace without writing anything to persistent storage', () => {
    const workspace = clearRedactionWorkspace();
    expect(workspace.sourceText).toBe('');
    expect(workspace.findings).toEqual([]);
    expect(workspace.draft).toBeNull();
  });

  it('exports event metadata only, without raw text fields', () => {
    const event = createLocalAuditEvent('scan-completed', { findingCount: 3, categories: ['phone', 'email'] });
    const exported = buildAuditEventExport([event]);
    expect(exported.events[0].findingCount).toBe(3);
    expect(JSON.stringify(exported)).not.toContain('sourceText');
    expect(exported.privacy.originalDocumentsIncluded).toBe(false);
  });
});
