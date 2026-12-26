import { describe, expect, it } from 'vitest';
import {
  buildSafeCsvExport,
  buildSafeJsonExport,
  canTransitionCorrectionState,
  csvEscapeCell,
  hasPermission,
  redactSensitiveText,
  resolveRole,
  sanitizePublicSubmission,
} from './privacy.js';
import { SEED_PROJECTS } from './catalog.js';

describe('vocationalEquipmentTracker/privacy', () => {
  it('fails closed to public_viewer for unknown or invalid roles', () => {
    expect(resolveRole('super_admin_hack')).toBe('public_viewer');
    expect(resolveRole(null)).toBe('public_viewer');
    expect(hasPermission('unknown_role', 'publish_overlay')).toBe(false);
    expect(hasPermission('unknown_role', 'triage_correction')).toBe(false);
    expect(hasPermission('unknown_role', 'read_public')).toBe(true);
  });

  it('enforces role-based editorial state transitions', () => {
    expect(canTransitionCorrectionState('public_viewer', 'queued', 'under_review').allowed).toBe(false);
    expect(canTransitionCorrectionState('contributor', 'queued', 'under_review').allowed).toBe(false);
    expect(canTransitionCorrectionState('reviewer', 'queued', 'under_review').allowed).toBe(true);
    expect(canTransitionCorrectionState('reviewer', 'under_review', 'verified_for_draft').allowed).toBe(true);
    expect(canTransitionCorrectionState('reviewer', 'verified_for_draft', 'published_overlay').allowed).toBe(false);
    expect(canTransitionCorrectionState('editor', 'verified_for_draft', 'published_overlay').allowed).toBe(true);
    expect(canTransitionCorrectionState('maintainer', 'published_overlay', 'rejected').allowed).toBe(false);
  });

  it('redacts learner identifiers, contact info, Aadhaar, PAN, credentials, and honorific names', () => {
    const raw =
      'Roll No: ITI2026-88412 for Shri Rajesh Kumar, email test.user@example.org, phone 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, token=secretvalue123';
    const result = redactSensitiveText(raw);
    expect(result.text).not.toContain('ITI2026-88412');
    expect(result.text).not.toContain('Rajesh Kumar');
    expect(result.text).not.toContain('test.user@example.org');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('secretvalue123');
    expect(result.text).toContain('[REDACTED_EMAIL]');
    expect(result.text).toContain('[REDACTED_AADHAAR]');
    expect(result.text).toContain('[REDACTED_PAN]');
    expect(result.text).toContain('[REDACTED_PHONE]');
    expect(result.text).toContain('[REDACTED_LEARNER_ID]');
    expect(result.text).toContain('[REDACTED_CREDENTIAL]');
    expect(result.redactions.length).toBeGreaterThanOrEqual(5);
  });

  it('keeps sanitized public submissions isolated as unverified public_submission records', () => {
    const sub = sanitizePublicSubmission({
      projectId: 'proj-ev-nashik-01',
      summary: 'Notice mentions Trainee ID: TRN998877 missing lab session',
      evidenceUrl: 'javascript:alert(1)',
    });
    expect(sub.dataLayer).toBe('public_submission');
    expect(sub.isOfficialFinding).toBe(false);
    expect(sub.verifiedFinding).toBe(false);
    expect(sub.evidenceUrl).toBe('');
    expect(sub.status).toBe('queued');
    expect(sub.summary).toContain('[REDACTED_LEARNER_ID]');
    expect(sub.redactionCount).toBeGreaterThan(0);
  });

  it('neutralizes CSV formula injection prefixes', () => {
    expect(csvEscapeCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(csvEscapeCell('+1+2')).toBe('"\'+1+2"');
    expect(csvEscapeCell('-SUM(A1:A2)')).toBe('"\'-SUM(A1:A2)"');
    expect(csvEscapeCell('@IMPORTXML')).toBe('"\'@IMPORTXML"');
    const csv = buildSafeCsvExport([
      {
        id: 'proj-1',
        title: '=HYPERLINK("http://evil")',
        vendorName: 'Safe Vendor',
      },
    ]);
    expect(csv).toContain('"\'=HYPERLINK(""http://evil"")"');
  });

  it('excludes unverified public submissions from JSON exports by default and blocks non-editors', () => {
    const sampleSub = [{ id: 's1', summary: 'unverified claim', learnerName: 'ShouldBeStripped' }];
    const viewerExport = buildSafeJsonExport({
      role: 'public_viewer',
      includeUnverifiedSubmissions: true,
      projects: [...SEED_PROJECTS],
      publicSubmissions: sampleSub,
    });
    expect(viewerExport.unverifiedPublicSubmissions).toBeUndefined();

    const editorDefault = buildSafeJsonExport({
      role: 'editor',
      includeUnverifiedSubmissions: false,
      projects: [...SEED_PROJECTS],
      publicSubmissions: sampleSub,
    });
    expect(editorDefault.unverifiedPublicSubmissions).toBeUndefined();

    const editorOptIn = buildSafeJsonExport({
      role: 'editor',
      includeUnverifiedSubmissions: true,
      projects: [...SEED_PROJECTS],
      publicSubmissions: sampleSub,
    });
    expect(editorOptIn.unverifiedPublicSubmissions).toHaveLength(1);
    expect(editorOptIn.unverifiedPublicSubmissions[0].isOfficialFinding).toBe(false);
    expect(editorOptIn.unverifiedPublicSubmissions[0].learnerName).toBeUndefined();
  });
});
