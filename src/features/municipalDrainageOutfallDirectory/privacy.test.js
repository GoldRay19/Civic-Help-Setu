import { describe, it, expect } from 'vitest';
import {
  buildAccessibleTextExport,
  buildSafeCsvExport,
  buildSafeJsonExport,
  createCommunitySubmission,
  sanitizeCsvCell,
  screenAndRedactText,
  stripForbiddenKeys,
  transitionSubmissionStatus,
} from './privacy.js';
import { buildSeedCatalog, DIRECTORY_REFERENCE_DATE } from './catalog.js';
import { buildEnrichedAssetRows } from './directoryEngine.js';

describe('privacy, redaction, editorial review, and safe exports', () => {
  it('redacts SCADA/telemetry, gate override codes, GPS coordinates, phones, emails, and IDs', () => {
    const raw =
      'See SCADA endpoint https://rtu.local and gate code: 9912 at 19.076012, 72.877712 contact admin@example.org or 9876543210 PAN ABCDE1234F';
    const result = screenAndRedactText(raw);

    expect(result.flaggedSensitive).toBe(true);
    expect(result.sanitizedText).not.toContain('9876543210');
    expect(result.sanitizedText).not.toContain('admin@example.org');
    expect(result.sanitizedText).not.toContain('ABCDE1234F');
    expect(result.sanitizedText).not.toContain('19.076012');
    expect(result.sanitizedText).toContain('[REDACTED:');
  });

  it('auto-flags sensitive community submissions and enforces validated editorial transitions with audit trail', () => {
    const flagged = createCommunitySubmission({
      id: 'sub-test-flag',
      submissionType: 'responsibility_correction',
      targetEntityId: 'asset-sluice-s5',
      summary: 'Contains override code: XYZ-123',
      details: 'Caller phone 9876543210',
    });
    expect(flagged.status).toBe('flagged_sensitive');
    expect(flagged.isOfficialFinding).toBe(false);
    expect(flagged.auditTrail).toHaveLength(1);

    // Invalid jump straight to verified_for_draft from flagged_sensitive
    const invalidJump = transitionSubmissionStatus(flagged, 'verified_for_draft', {
      rationale: 'Trying to skip review',
    });
    expect(invalidJump.ok).toBe(false);

    // Valid transition with rationale
    const missingRationale = transitionSubmissionStatus(flagged, 'redacted_and_closed', {
      rationale: '   ',
    });
    expect(missingRationale.ok).toBe(false);

    const closed = transitionSubmissionStatus(flagged, 'redacted_and_closed', {
      rationale: 'Removed restricted control reference.',
    });
    expect(closed.ok).toBe(true);
    expect(closed.submission.status).toBe('redacted_and_closed');
    expect(closed.submission.auditTrail).toHaveLength(2);
  });

  it('strips forbidden keys from JSON exports and excludes unverified/flagged community drafts by default', () => {
    const catalog = buildSeedCatalog();
    const recordWithSecret = {
      ...catalog.assets[0],
      scadaEndpoint: 'https://secret',
      nested: { gateControlCode: '1234', safeField: 'ok' },
    };

    expect(stripForbiddenKeys(recordWithSecret)).not.toHaveProperty('scadaEndpoint');
    expect(stripForbiddenKeys(recordWithSecret).nested).not.toHaveProperty('gateControlCode');

    const jsonDefault = JSON.parse(
      buildSafeJsonExport({
        records: [recordWithSecret],
        communitySubmissions: catalog.communitySubmissions,
        includeCommunity: false,
      }),
    );
    expect(jsonDefault.communitySubmissions).toHaveLength(0);
    expect(jsonDefault.records[0]).not.toHaveProperty('scadaEndpoint');

    const jsonWithCommunity = JSON.parse(
      buildSafeJsonExport({
        records: [recordWithSecret],
        communitySubmissions: catalog.communitySubmissions,
        includeCommunity: true,
      }),
    );
    // Flagged sensitive submission must remain excluded even when includeCommunity is true.
    expect(jsonWithCommunity.communitySubmissions.every((s) => s.status !== 'flagged_sensitive')).toBe(true);
  });

  it('neutralizes spreadsheet formula injection (CWE-1236) in CSV exports and produces accessible text reports', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe(`"'=CMD|""/C calc""!A0"`);
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe(`"'+SUM(A1:A2)"`);
    expect(sanitizeCsvCell('@HYPERLINK("http://x")')).toBe(`"'@HYPERLINK(""http://x"")"`);

    const catalog = buildSeedCatalog();
    const rows = buildEnrichedAssetRows(catalog, DIRECTORY_REFERENCE_DATE);
    const csv = buildSafeCsvExport(rows);
    expect(csv).toContain('Responsibility Classification');
    expect(csv).toContain('Inferred Boundary (Not Officially Confirmed)');

    const text = buildAccessibleTextExport(rows, DIRECTORY_REFERENCE_DATE);
    expect(text).toContain('no official certification');
    expect(text).toContain('[DERIVED]');
    expect(text).toContain('Last verified');
  });
});
