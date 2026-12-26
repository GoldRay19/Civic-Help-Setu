import { describe, expect, it } from 'vitest';
import {
  createCommunityNote,
  createEditorialFlag,
  escapeCsvCell,
  exportContinuityCsv,
  exportContinuityJson,
  redactSensitiveText,
  sanitizeCaseAlias,
  transitionEditorialReview,
} from './governance.js';
import { INITIAL_DATASET } from './dataset.js';
import { analyzeCaseContinuity } from './graphEngine.js';

describe('grievanceTransferContinuityGraph governance & PII protection (#5598)', () => {
  it('redacts Aadhaar, PAN, phone, email, UPI, IFSC, and bank accounts by default', () => {
    const raw =
      'Call 9876543210 or email citizen@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, account 123456789012, UPI user@okicici.';
    const res = redactSensitiveText(raw);
    expect(res.hadSensitiveData).toBe(true);
    expect(res.sanitized).toContain('[REDACTED-PHONE]');
    expect(res.sanitized).toContain('[REDACTED-EMAIL]');
    expect(res.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(res.sanitized).toContain('[REDACTED-PAN]');
    expect(res.sanitized).toContain('[REDACTED-IFSC]');
    expect(res.sanitized).toContain('[REDACTED-ACCOUNT]');
    expect(res.sanitized).toContain('[REDACTED-UPI]');
    expect(res.sanitized).not.toContain('9876543210');
    expect(res.sanitized).not.toContain('ABCDE1234F');
  });

  it('rejects raw PII inside masked grievance reference aliases', () => {
    expect(sanitizeCaseAlias('9876543210').ok).toBe(false);
    expect(sanitizeCaseAlias('citizen@example.com').ok).toBe(false);
    expect(sanitizeCaseAlias('GRV-REF-MH-901').ok).toBe(true);
  });

  it('isolates community submissions and places sensitive submissions on hold', () => {
    const clean = createCommunityNote({
      caseId: 'case-mh-pune-drain-road',
      note: 'Carry printed copy of drainage acknowledgement token to Ward 14 desk.',
    });
    expect(clean.ok).toBe(true);
    expect(clean.observation.provenance).toBe('community');
    expect(clean.observation.verifiedOfficial).toBe(false);
    expect(clean.observation.editorialStatus).toBe('pending_review');

    const withPii = createCommunityNote({
      caseId: 'case-mh-pune-drain-road',
      note: 'Desk clerk shared mobile 9876543210 for status enquiry.',
    });
    expect(withPii.ok).toBe(true);
    expect(withPii.observation.editorialStatus).toBe('held_sensitive');
    expect(withPii.observation.note).toContain('[REDACTED-PHONE]');
  });

  it('enforces editorial review state machine for conflicts and stale records', () => {
    const conflictReview = INITIAL_DATASET.editorialReviews.find(
      (r) => r.id === 'rev-ka-boundary-conflict'
    );
    const step1 = transitionEditorialReview(conflictReview, 'under_review', {
      actor: 'maintainer_1',
      note: 'Checking IPGRS circular text.',
    });
    expect(step1.ok).toBe(true);
    expect(step1.review.auditTrail).toHaveLength(2);

    const step2 = transitionEditorialReview(step1.review, 'referred_to_authority', {
      actor: 'maintainer_1',
    });
    expect(step2.ok).toBe(true);

    const flag = createEditorialFlag({
      targetId: 'doc-up-jansunwai-pension-2026',
      targetType: 'documents',
      issueCategory: 'stale_data',
      officialSourceUrl: 'https://jansunwai.up.nic.in/',
      rationale: 'Document last verified more than 90 days ago.',
    });
    expect(flag.ok).toBe(true);
    expect(flag.review.status).toBe('stale_reverification_needed');
  });

  it('neutralizes CSV formula injection and separates official, derived, and community JSON layers', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    const analyzed = analyzeCaseContinuity(INITIAL_DATASET.caseGraphs[0], INITIAL_DATASET);
    const csv = exportContinuityCsv([{ ...analyzed, title: '+FormulaTitle' }]);
    expect(csv).toContain("'+FormulaTitle");

    const exported = JSON.parse(
      exportContinuityJson({
        datasetMeta: INITIAL_DATASET.meta,
        officialRecords: INITIAL_DATASET.documents,
        derivedAnalysis: [analyzed],
        userMaintainedHandoffs: {},
        communitySubmissions: INITIAL_DATASET.communityNotes,
        editorialReviews: INITIAL_DATASET.editorialReviews,
      })
    );
    expect(Array.isArray(exported.officialRecords)).toBe(true);
    expect(Array.isArray(exported.derivedAnalysis)).toBe(true);
    expect(exported.communitySubmissions.every((c) => c.verifiedOfficial === false)).toBe(true);
  });
});
