import { describe, expect, it } from 'vitest';
import { DEMO_PARK_REGISTER_RECORDS } from './catalog.js';
import {
  redactCorrectionReport,
  redactParkBiodiversityText,
  redactWorkflowDraft,
  safeHttpUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionReport,
  validateRegisterRecord,
  validateWorkflowDraft,
} from './schema.js';
import {
  clearCorrectionReport,
  clearWorkflowDraft,
  loadCorrectionReport,
  loadWorkflowDraft,
  saveCorrectionReport,
  saveWorkflowDraft,
} from './storage.js';

describe('privacy redaction and URL safety', () => {
  it('redacts personal identifiers, secrets, GPS coordinates, and local refs', () => {
    const sample =
      'Email jane@example.org phone +91 98765 43210 Aadhaar 1234 5678 9012 PAN ABCDE1234F OTP 456789 IFSC SBIN0001234 UPI user@okaxis plate MH12AB1234 nest 18.5204N, 73.8567E ref TREE-2026-0042';
    const result = redactParkBiodiversityText(sample);
    expect(result.wasRedacted).toBe(true);
    expect(result.text).not.toContain('jane@example.org');
    expect(result.text).not.toContain('98765');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('456789');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('user@okaxis');
    expect(result.text).not.toContain('MH12AB1234');
    expect(result.text).not.toContain('18.5204N');
    expect(result.text).not.toContain('TREE-2026-0042');
  });

  it('strips HTML/script markup from plain-text inputs', () => {
    const result = redactParkBiodiversityText('<script>alert(1)</script>Healthy banyan canopy');
    expect(result.text).toBe('Healthy banyan canopy');
    expect(result.text).not.toContain('<script>');
  });

  it('rejects unsafe URL schemes and embedded credentials', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpUrl('data:text/html,<b>x</b>')).toBe('');
    expect(safeHttpUrl('https://user:pass@example.gov.in/')).toBe('');
    expect(safeHttpUrl('https://www.nbaindia.nic.in/')).toBe('https://www.nbaindia.nic.in/');
  });

  it('forces local-only unverified status on workflow drafts and correction reports', () => {
    const draftRes = redactWorkflowDraft({
      parkName: 'Ward 5 Park',
      observationSummary: 'Call 9876543210 about pruning',
      officialStatus: 'approved_by_government',
    });
    expect(draftRes.draft.officialStatus).toBe('local_draft_unverified');
    expect(draftRes.redactedFields).toContain('observationSummary');

    const reportRes = redactCorrectionReport({
      targetTitle: 'Portal URL',
      issueSummary: 'Email admin@example.org',
      suggestedSourceUrl: 'javascript:void(0)',
      officialStatus: 'submitted',
    });
    expect(reportRes.report.officialStatus).toBe('local_correction_draft_unsubmitted');
    expect(reportRes.report.suggestedSourceUrl).toBe('');
    expect(reportRes.redactedFields).toContain('suggestedSourceUrl');
    expect(reportRes.redactedFields).toContain('issueSummary');
  });
});

describe('schema validation', () => {
  it('validates ISO dates strictly', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });

  it('accepts all illustrative demo records with explicit status transparency', () => {
    for (const record of DEMO_PARK_REGISTER_RECORDS) {
      const check = validateRegisterRecord(record);
      expect(check.valid).toBe(true);
    }
    const invalid = validateRegisterRecord({
      id: 'bad',
      authority: 'Test',
      geography: 'City',
      tier: 'local_body',
      verificationStatus: 'verified',
      sourceUrl: '',
      lastVerifiedAt: '',
      ruleVersion: '',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('enforces privacy confirmation for biodiversity observations and PIC for traditional knowledge', () => {
    const missingPrivacy = validateWorkflowDraft({
      scenarioId: 'biodiversity_observation',
      parkName: 'Lotus Park',
      observationSummary: 'Native flowering shrubs supporting urban pollinators.',
      privacyConfirmed: false,
    });
    expect(missingPrivacy.valid).toBe(false);
    expect(missingPrivacy.fieldErrors.privacyConfirmed).toBeTruthy();

    const missingPic = validateWorkflowDraft({
      scenarioId: 'biodiversity_observation',
      parkName: 'Lotus Park',
      observationSummary: 'Community members described seasonal flowering trees.',
      privacyConfirmed: true,
      usesTraditionalKnowledge: true,
      picConfirmed: false,
    });
    expect(missingPic.valid).toBe(false);
    expect(missingPic.fieldErrors.picConfirmed).toBeTruthy();

    const valid = validateWorkflowDraft({
      scenarioId: 'biodiversity_observation',
      parkName: 'Lotus Park',
      observationSummary: 'Community members described seasonal flowering trees.',
      privacyConfirmed: true,
      usesTraditionalKnowledge: true,
      picConfirmed: true,
    });
    expect(valid.valid).toBe(true);
  });

  it('validates correction reports and rejects unsafe URLs', () => {
    const bad = validateCorrectionReport({
      targetTitle: 'A',
      issueType: '',
      issueSummary: 'short',
      suggestedSourceUrl: 'ftp://bad.example.com',
    });
    expect(bad.valid).toBe(false);
    expect(Object.keys(bad.fieldErrors)).toHaveLength(4);
  });
});

describe('offline-first redacted storage', () => {
  it('saves, loads, and clears redacted workflow drafts and correction reports', () => {
    const scope = 'unit_test_scope';
    const saved = saveWorkflowDraft(
      {
        parkName: 'Green Park',
        observationSummary: 'Phone 9876543210 reported cracked limb near gate.',
      },
      scope,
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toContain('observationSummary');
    const loaded = loadWorkflowDraft(scope);
    expect(loaded.draft.observationSummary).not.toContain('9876543210');
    expect(loaded.officialStatus).toBe('local_draft_unverified');
    clearWorkflowDraft(scope);
    expect(loadWorkflowDraft(scope)).toBeNull();

    const savedRep = saveCorrectionReport(
      {
        targetTitle: 'Test source',
        issueSummary: 'Broken link ref CENSUS-2026-1111',
      },
      scope,
    );
    expect(savedRep.saved).toBe(true);
    const loadedRep = loadCorrectionReport(scope);
    expect(loadedRep.report.issueSummary).not.toContain('CENSUS-2026-1111');
    clearCorrectionReport(scope);
    expect(loadCorrectionReport(scope)).toBeNull();
  });
});
