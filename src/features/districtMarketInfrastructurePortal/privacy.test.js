import { describe, expect, it } from 'vitest';
import { createInitialCatalogSnapshot } from './catalog.js';
import {
  applyEditorialReviewTransition,
  buildSafeExportPayload,
  canPerformAction,
  exportProjectsToCsv,
  neutralizeCsvCell,
  redactSensitiveText,
  resolveEffectiveRole,
  sanitizeCorrectionSubmission,
  stripForbiddenKeysDeep,
} from './privacy.js';

describe('districtMarketInfrastructurePortal privacy & access boundaries (#5641)', () => {
  it('enforces least-privilege role boundaries and fails closed for unknown roles', () => {
    expect(resolveEffectiveRole('superadmin')).toBe('public_viewer');
    expect(resolveEffectiveRole(undefined)).toBe('public_viewer');

    expect(canPerformAction('public_viewer', 'submit_correction')).toBe(true);
    expect(canPerformAction('public_viewer', 'triage_correction')).toBe(false);
    expect(canPerformAction('public_viewer', 'run_ingestion_batch')).toBe(false);
    expect(canPerformAction('public_viewer', 'export_unverified_submissions')).toBe(false);

    expect(canPerformAction('contributor', 'view_correction_queue')).toBe(true);
    expect(canPerformAction('contributor', 'verify_correction')).toBe(false);

    expect(canPerformAction('reviewer', 'triage_correction')).toBe(true);
    expect(canPerformAction('reviewer', 'verify_correction')).toBe(true);
    expect(canPerformAction('reviewer', 'publish_overlay')).toBe(false);

    expect(canPerformAction('editor', 'run_ingestion_batch')).toBe(true);
    expect(canPerformAction('editor', 'export_unverified_submissions')).toBe(true);
    expect(canPerformAction('editor', 'archive_record')).toBe(false);

    expect(canPerformAction('maintainer', 'archive_record')).toBe(true);
  });

  it('redacts emails, Aadhaar, PAN, IFSC, phones, credentials, and honorific names', () => {
    const raw =
      'Contact Shri Rajesh Sharma at rajesh@example.com or +91 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, token=secret123.';
    const { redacted, changed } = redactSensitiveText(raw);
    expect(changed).toBe(true);
    expect(redacted).toContain('[REDACTED_NAME]');
    expect(redacted).toContain('[REDACTED_EMAIL]');
    expect(redacted).toContain('[REDACTED_PHONE]');
    expect(redacted).toContain('[REDACTED_AADHAAR]');
    expect(redacted).toContain('[REDACTED_PAN]');
    expect(redacted).toContain('[REDACTED_IFSC]');
    expect(redacted).toContain('[REDACTED_CREDENTIAL]');
    expect(redacted).not.toContain('rajesh@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
  });

  it('sanitizes public correction submissions and blocks official-finding spoofing', () => {
    const blocked = sanitizeCorrectionSubmission({
      targetRecordId: 'PRJ-MKT-UP-002',
      description: 'Claiming official accreditation granted for this market.',
      officialAccreditation: true,
    });
    expect(blocked.ok).toBe(false);

    const ok = sanitizeCorrectionSubmission({
      targetRecordId: 'PRJ-MKT-UP-002',
      issueCategory: 'missing_opening_notice',
      evidenceUrl: 'https://upmandiparishad.upsdc.gov.in/',
      description: 'Opening notice still missing; reach Mr. Amit Verma at 9876543210.',
    });
    expect(ok.ok).toBe(true);
    expect(ok.item.dataLayer).toBe('public_submission');
    expect(ok.item.isOfficialFinding).toBe(false);
    expect(ok.item.verifiedFinding).toBe(false);
    expect(ok.item.redactionApplied).toBe(true);
    expect(ok.item.description).not.toContain('9876543210');
  });

  it('gates editorial review transitions by role and keeps verified items separate from official findings', () => {
    const item = {
      id: 'COR-1',
      status: 'open',
      isOfficialFinding: false,
      verifiedFinding: false,
      reviewNotes: [],
    };
    expect(() =>
      applyEditorialReviewTransition(item, 'verified_for_draft', 'contributor', 'looks good')
    ).toThrow(/lacks permission/);

    const result = applyEditorialReviewTransition(
      item,
      'verified_for_draft',
      'reviewer',
      'Cross-checked official notice on agmarknet.gov.in'
    );
    expect(result.item.status).toBe('verified_for_draft');
    expect(result.item.verifiedFinding).toBe(true);
    expect(result.item.isOfficialFinding).toBe(false);
    expect(result.auditEntry.role).toBe('reviewer');
  });

  it('neutralizes CSV formula injection and enforces export boundaries', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1234')).toBe('"\'+1234"');
    expect(neutralizeCsvCell('-1234')).toBe('"\'-1234"');
    expect(neutralizeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');

    const csv = exportProjectsToCsv([
      {
        project: {
          id: 'PRJ-1',
          title: '=HYPERLINK("https://evil.example")',
          state: 'MH',
          district: 'Nashik',
          fundingStage: 'sanctioned',
          completionStage: 'not_started',
          provenance: { sourceUrl: 'https://msamb.gov.in/', reviewedAt: '2026-12-01', documentVersion: '1.0.0' },
        },
        health: { label: 'Healthy' },
        missingDocs: ['Opening Notice'],
      },
    ]);
    expect(csv).toContain('"\'=HYPERLINK(""https://evil.example"")"');

    const catalog = createInitialCatalogSnapshot();
    expect(() =>
      buildSafeExportPayload(catalog, {
        actorRole: 'public_viewer',
        includePublicSubmissions: true,
      })
    ).toThrow(/not authorized/);

    const safeDefault = buildSafeExportPayload(catalog, { actorRole: 'public_viewer' });
    expect(safeDefault.publicSubmissions).toBeUndefined();
    expect(safeDefault.exportMeta.includesPublicSubmissions).toBe(false);

    const editorExport = buildSafeExportPayload(catalog, {
      actorRole: 'editor',
      includePublicSubmissions: true,
    });
    expect(editorExport.publicSubmissions.length).toBeGreaterThan(0);

    const stripped = stripForbiddenKeysDeep({ ok: 1, nested: { panNumber: 'ABCDE1234F', legalDecision: 'grant' } });
    expect(stripped).toEqual({ ok: 1, nested: {} });
  });
});
