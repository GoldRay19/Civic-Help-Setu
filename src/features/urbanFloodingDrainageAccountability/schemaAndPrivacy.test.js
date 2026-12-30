import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildPublicHotspotProjection,
  buildSafeCsv,
  escapeCsvCell,
  inspectAttachmentMetadata,
  sanitizeCorrectionForQueue,
  scanAndRedactText,
} from './privacy.js';
import {
  isOfficialGovUrl,
  isValidIsoDate,
  migrateRecordToCurrentVersion,
  SCHEMA_VERSION,
  validateCorrectionReport,
  validateHotspotDraft,
  validateSourceRecord,
} from './schema.js';

describe('schema validation & official URL policy (#6915)', () => {
  it('validates every record in OFFICIAL_SOURCES with zero errors', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(16);
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.errors, `Record ${source.id} failed`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('enforces strict HTTPS .gov.in/.nic.in URL validation', () => {
    expect(isOfficialGovUrl('https://portal.mcgm.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('https://mcdonline.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('http://ndma.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://example.com/drainage')).toBe(false);
    expect(isOfficialGovUrl('https://fake-gov.in.evil.com/')).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@ndma.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovUrl('')).toBe(false);
  });

  it('validates ISO dates strictly', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('migrates legacy 0.9.0 drafts immutably to 1.0.0', () => {
    const legacy = Object.freeze({
      schemaVersion: '0.9.0',
      cityKey: 'mh_pune_pmc',
      ward: 'Ward A',
      landmark: 'Station underpass',
      date: '2026-12-01',
      description: 'Blocked drain after light rain.',
      privateNote: 'Receipt 123',
    });
    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.migratedFrom).toBe('0.9.0');
    expect(migrated.jurisdictionId).toBe('mh_pune_pmc');
    expect(migrated.wardOrZone).toBe('Ward A');
    expect(migrated.isPubliclyPublished).toBe(false);
    expect(legacy.schemaVersion).toBe('0.9.0');
  });

  it('validates draft and correction report constraints', () => {
    expect(validateHotspotDraft({
      wardOrZone: 'W',
      publicLandmark: 'No',
      observedDate: 'bad',
      summary: 'short',
      drainAssetType: 'invalid',
      depthBand: 'invalid',
    }).valid).toBe(false);

    expect(validateCorrectionReport({
      targetSourceId: 'ULB-BBMP-21',
      discrepancyType: 'broken_url',
      description: 'Updated municipal drainage page URL verified on official site.',
      suggestedUrl: 'http://bbmp.gov.in/',
    }).valid).toBe(false);

    expect(validateCorrectionReport({
      targetSourceId: 'ULB-BBMP-21',
      discrepancyType: 'broken_url',
      description: 'Updated municipal drainage page URL verified on official site.',
      suggestedUrl: 'https://bbmp.gov.in/',
    }).valid).toBe(true);
  });
});

describe('privacy redaction, projection, attachment guard & CSV safety (#6915)', () => {
  it('detects and redacts personal, financial, GPS, and address identifiers', () => {
    const sample =
      'Mr. Rajesh Sharma living at Flat 402, phone 9876543210, email test@example.com, ' +
      'Aadhaar 2345 6789 0123, PAN ABCDE1234F, IFSC SBIN0001234, UPI user@okicici, ' +
      'vehicle MH12AB1234, coords 19.07609, 72.87742.';
    const res = scanAndRedactText(sample);
    expect(res.hasSensitiveData).toBe(true);
    expect(res.hasBlockingData).toBe(false);
    expect(res.redactedText).not.toContain('9876543210');
    expect(res.redactedText).not.toContain('test@example.com');
    expect(res.redactedText).not.toContain('2345 6789 0123');
    expect(res.redactedText).not.toContain('ABCDE1234F');
    expect(res.redactedText).not.toContain('19.07609');
    expect(res.redactedText).not.toContain('Rajesh Sharma');
    expect(res.redactedText).toContain('[REDACTED_PHONE]');
    expect(res.redactedText).toContain('[REDACTED_COORDS]');
  });

  it('blocks credentials and critical infrastructure details in projection', () => {
    const secretDraft = {
      jurisdictionId: 'mh_mumbai_bmc',
      wardOrZone: 'Ward K-East',
      publicLandmark: 'Pump Station Gate',
      summary: 'Found SCADA override code and otp: 445566 written on wall.',
      privateNote: 'My secret diary reminder 99999',
    };
    const projection = buildPublicHotspotProjection(secretDraft);
    expect(projection.hasBlockingData).toBe(true);
    expect(projection.blockedReason).toBeTruthy();
    expect(projection.privateNoteExcluded).toBe(true);
    expect(JSON.stringify(projection)).not.toContain('My secret diary reminder');
    expect(projection.isPubliclyPublished).toBe(false);
    expect(projection.isSubmittedToAuthority).toBe(false);
  });

  it('sanitizes correction reports without mutating official catalog', () => {
    const item = sanitizeCorrectionForQueue({
      targetSourceId: 'ULB-MCD-19',
      discrepancyType: 'jurisdiction_conflict',
      description: 'Contacted officer 9876501234 regarding road split.',
      suggestedUrl: 'https://mcdonline.nic.in/',
    }, '2026-12-30T10:00:00.000Z');
    expect(item.status).toBe('local_queued_not_sent');
    expect(item.mutatesOfficialCatalog).toBe(false);
    expect(item.redactionApplied).toBe(true);
    expect(item.description).toContain('[REDACTED_PHONE]');
  });

  it('screens attachments locally and blocks unsafe/double extensions', () => {
    expect(inspectAttachmentMetadata({ name: 'drain.jpg', type: 'image/jpeg', size: 2048 }).allowed).toBe(true);
    expect(inspectAttachmentMetadata({ name: 'drain.jpg.exe', type: 'application/octet-stream', size: 100 }).allowed).toBe(false);
    expect(inspectAttachmentMetadata({ name: 'vector.svg', type: 'image/svg+xml', size: 100 }).allowed).toBe(false);
    expect(inspectAttachmentMetadata({ name: 'huge.png', type: 'image/png', size: 20 * 1024 * 1024 }).allowed).toBe(false);
    const ok = inspectAttachmentMetadata({ name: 'culvert.pdf', type: 'application/pdf', size: 5000 });
    expect(ok.uploaded).toBe(false);
    expect(ok.warnings.join(' ')).toContain('NOT automatically strip EXIF');
  });

  it('neutralizes CSV formula injection (CWE-1236)', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('-10')).toBe('"\'-10"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    const csv = buildSafeCsv(['Name'], [['=1+1']]);
    expect(csv).toBe('"Name"\r\n"\'=1+1"');
  });
});
