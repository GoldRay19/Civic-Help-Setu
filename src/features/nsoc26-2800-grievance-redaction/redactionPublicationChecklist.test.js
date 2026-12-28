import { afterEach, describe, expect, it } from 'vitest';
import { setCurrentActor } from '../../services/accessControl';
import { createRedactionDraft, reviewRedactionDraft } from './redactionReviewWorkflow';
import {
  createPublicationPackage,
  getPublicationBoundaryNotice,
  PUBLICATION_CHECKLIST,
  validatePublicationReadiness,
  validateRedactedOutput,
} from './redactionPublicationChecklist';

const source = {
  portalName: 'Example Transparency Portal',
  jurisdiction: 'Example District',
  sourceType: 'official-portal',
  sourceUrl: 'https://example.gov.in/transparency',
  effectiveFrom: '2026-01-01',
  effectiveTo: null,
  lastVerifiedAt: '2026-12-20',
};

afterEach(() => setCurrentActor(null));

function approvedDraft() {
  const draft = createRedactionDraft({
    sourceId: 'source-1',
    redactedText: 'The public application requests a status update.',
    findings: [{ category: 'phone' }],
    policyVersion: '2026.1',
  }, 'draft-publication').draft;
  setCurrentActor({ id: 'admin-1', role: 'admin', username: 'Reviewer' });
  return reviewRedactionDraft(draft, 'approved-for-publication', 'Reviewed complete redacted output.').draft;
}

describe('redacted publication readiness', () => {
  it('detects residual identifiers in the redacted output', () => {
    const result = validateRedactedOutput('Call 9876543210 for details.');
    expect(result.ok).toBe(false);
    expect(result.count).toBeGreaterThan(0);
    expect(result.message).toContain('second scan');
  });

  it('blocks publication preparation when approval or human review is missing', () => {
    const result = validatePublicationReadiness({
      draft: null,
      source,
      redactedText: 'Public service delay recorded.',
      manualReviewCompleted: false,
      reviewerChecklistCompleted: false,
      unresolvedSourceConflicts: 0,
      unreviewedFindings: 0,
    });
    expect(result.ready).toBe(false);
    expect(result.issues.join(' ')).toContain('human reviewer');
    expect(result.issues.join(' ')).toContain('complete redacted text');
  });

  it('requires all pre-publication conditions and a clean second scan', () => {
    const draft = approvedDraft();
    const result = validatePublicationReadiness({
      draft,
      source,
      selectedDate: '2026-12-28',
      redactedText: 'The public application requests a status update.',
      manualReviewCompleted: true,
      reviewerChecklistCompleted: true,
      unresolvedSourceConflicts: 0,
      unreviewedFindings: 0,
    });
    expect(result.ready).toBe(true);
    expect(result.residualScan.count).toBe(0);
  });

  it('blocks a source version marked superseded during conflict review', () => {
    const draft = approvedDraft();
    const result = validatePublicationReadiness({
      draft,
      source,
      selectedDate: '2026-12-28',
      sourceSuperseded: true,
      redactedText: 'Public record.',
      manualReviewCompleted: true,
      reviewerChecklistCompleted: true,
      unresolvedSourceConflicts: 0,
      unreviewedFindings: 0,
    });
    expect(result.ready).toBe(false);
    expect(result.issues.join(' ')).toContain('marked superseded');
  });

  it('blocks when source conflicts or unreviewed findings remain', () => {
    const draft = approvedDraft();
    const result = validatePublicationReadiness({
      draft,
      source,
      selectedDate: '2026-12-28',
      redactedText: 'Public record.',
      manualReviewCompleted: true,
      reviewerChecklistCompleted: true,
      unresolvedSourceConflicts: 1,
      unreviewedFindings: 2,
    });
    expect(result.ready).toBe(false);
    expect(result.issues.join(' ')).toContain('Source version conflicts');
    expect(result.issues.join(' ')).toContain('not been reviewed');
  });

  it('blocks approved drafts while correction requests remain open', () => {
    const draft = {
      ...approvedDraft(),
      correctionRequests: [{ id: 'appeal-1', status: 'pending-review' }],
    };
    const result = validatePublicationReadiness({
      draft,
      source,
      selectedDate: '2026-12-28',
      redactedText: 'Public record.',
      manualReviewCompleted: true,
      reviewerChecklistCompleted: true,
      unresolvedSourceConflicts: 0,
      unreviewedFindings: 0,
    });
    expect(result.ready).toBe(false);
    expect(result.issues.join(' ')).toContain('Correction requests remain open');
  });

  it('exports a package only after all checks pass and never publishes automatically', () => {
    const draft = approvedDraft();
    const result = createPublicationPackage({
      draft,
      source,
      selectedDate: '2026-12-28',
      redactedText: 'Public service record with no supported identifier.',
      manualReviewCompleted: true,
      reviewerChecklistCompleted: true,
      unresolvedSourceConflicts: 0,
      unreviewedFindings: 0,
    });
    expect(result.ok).toBe(true);
    expect(result.package.publicationState).toBe('prepared-not-published');
    expect(result.package.originalTextIncluded).toBe(false);
  });

  it('documents the publication boundary and reviewer checklist', () => {
    expect(getPublicationBoundaryNotice()).toContain('does not publish content');
    expect(PUBLICATION_CHECKLIST.length).toBeGreaterThanOrEqual(7);
  });
});
