import { describe, expect, it } from 'vitest';
import {
  SCHEMA_VERSION,
  isOfficialGovernmentUrl,
  isValidIsoDate,
  migrateRecordToCurrentVersion,
  validateCorrectionReport,
  validateHotspotDraft,
  validateSourceRecord,
} from './schema.js';
import {
  buildPublicHotspotProjection,
  detectSensitiveData,
  evaluateExportGate,
  redactSensitiveText,
  sanitizeCorrectionForQueue,
  validateEvidenceMetadata,
} from './privacy.js';
import { OFFICIAL_SOURCES } from './catalog.js';

describe('schema validation and migration (#6895)', () => {
  it('validates real ISO calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('enforces HTTPS .gov.in/.nic.in official URLs', () => {
    expect(isOfficialGovernmentUrl('https://portal.mcgm.gov.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('https://mcdonline.nic.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('http://portal.mcgm.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://portal.mcgm.gov.in.evil.example/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://user:pass@ndma.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovernmentUrl('https://gov.in/')).toBe(false);
  });

  it('validates every official source record in the catalog', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(12);
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('migrates legacy 0.9.0 records immutably into v1.0.0', () => {
    const legacy = {
      id: 'OLD-1',
      title: 'Legacy Drain Portal',
      authority: 'Test ULB',
      level: 'local_body',
      state: 'Maharashtra',
      url: 'https://portal.mcgm.gov.in/',
      verifiedDate: '2026-11-01',
      version: '0.9',
    };
    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.issuingAuthority).toBe('Test ULB');
    expect(migrated.authorityLevel).toBe('local_body');
    expect(migrated.sourceUrl).toBe('https://portal.mcgm.gov.in/');
    expect(migrated.geography.state).toBe('Maharashtra');
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(legacy.schemaVersion).toBeUndefined();
  });

  it('validates hotspot draft fields and blocks future dates', () => {
    const invalid = validateHotspotDraft({ title: 'hi', observedDate: '2099-01-01' }, '2026-12-30');
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.title).toBeTruthy();
    expect(invalid.fieldErrors.observedDate).toContain('future');
    expect(invalid.fieldErrors.landmark).toBeTruthy();
    expect(invalid.fieldErrors.observationSummary).toBeTruthy();

    const valid = validateHotspotDraft(
      {
        title: 'Blocked roadside stormwater inlet near junction',
        jurisdictionId: 'mh_mumbai_bmc',
        issueCategory: 'choked_stormwater_drain',
        wardArea: 'Ward North Zone',
        landmark: 'Main approach road opposite municipal library',
        severity: 'moderate',
        waterDepthBand: 'shin',
        recurrence: 'seasonal',
        observedDate: '2026-12-28',
        observationSummary: 'Water pooled for two hours after moderate rain beside the choked grate.',
        privateNotes: 'Internal ticket reminder only.',
      },
      '2026-12-30',
    );
    expect(valid.valid).toBe(true);
  });

  it('validates correction reports including optional suggested official URL', () => {
    const bad = validateCorrectionReport({
      targetRecordId: '',
      issueType: 'broken_url',
      suggestedOfficialUrl: 'https://unofficial-blog.example/drain',
      summary: 'short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.fieldErrors.targetRecordId).toBeTruthy();
    expect(bad.fieldErrors.suggestedOfficialUrl).toContain('.gov.in');
    expect(bad.fieldErrors.summary).toBeTruthy();

    const good = validateCorrectionReport({
      targetRecordId: 'SRC-ULB-BBMP-16',
      issueType: 'outdated_rule',
      suggestedOfficialUrl: 'https://bbmp.gov.in/',
      summary: 'Please re-verify the active SWD circular version published for the current monsoon cycle.',
    });
    expect(good.valid).toBe(true);
  });
});

describe('privacy minimization, redaction, and export gating (#6895)', () => {
  it('detects and redacts PII, credentials, GPS, and sensitive infrastructure details', () => {
    const sample =
      'Aadhaar 2345 6789 0123, PAN ABCDE1234F, call 9876543210, mail a@b.co, pay me@okaxis, otp: 445566, car MH 01 AB 1234, GPS 19.0760, 72.8777, Flat 402, SCADA valve override code, resident: Ramesh Kumar';
    const scan = detectSensitiveData(sample);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.hasBlockingData).toBe(true);
    const types = scan.findings.map((f) => f.type);
    expect(types).toContain('aadhaar');
    expect(types).toContain('pan');
    expect(types).toContain('phone');
    expect(types).toContain('email');
    expect(types).toContain('upi');
    expect(types).toContain('password_or_otp');
    expect(types).toContain('vehicle_plate');
    expect(types).toContain('exact_gps');
    expect(types).toContain('critical_infrastructure');
    expect(types).toContain('house_address');
    expect(types).toContain('private_person_name');

    const redacted = redactSensitiveText(sample);
    expect(redacted.redactedText).not.toContain('9876543210');
    expect(redacted.redactedText).not.toContain('2345 6789 0123');
    expect(redacted.redactedText).not.toContain('19.0760, 72.8777');
    expect(redacted.redactedText).not.toContain('ABCDE1234F');
    expect(redacted.redactedText).not.toContain('me@okaxis');
    expect(redacted.redactedText).not.toContain('445566');
    expect(redacted.redactedText).toContain('[REDACTED-PHONE]');
    expect(redacted.redactedText).toContain('[REDACTED-EXACT-GPS]');
  });

  it('builds allowlist-only redacted projections and strips privateNotes', () => {
    const proj = buildPublicHotspotProjection({
      id: 'local-42',
      title: 'Pooling near bus stop',
      jurisdictionId: 'mh_mumbai_bmc',
      issueCategory: 'road_waterlogging',
      wardArea: 'Zone A',
      landmark: 'Junction near 19.0760, 72.8777 and Flat 12',
      severity: 'moderate',
      waterDepthBand: 'shin',
      recurrence: 'seasonal',
      observedDate: '2026-12-28',
      observationSummary: 'Call 9876543210 if water stays past noon near blocked grate.',
      privateNotes: 'SECRET TICKET ID 998877 and personal contact note',
    });
    expect(proj.isPubliclyPublished).toBe(false);
    expect(proj.isOfficialRecord).toBe(false);
    expect(proj.visibility).toBe('local_redacted_preview');
    expect(proj.privateNotesExcluded).toBe(true);
    expect(proj.privateNotes).toBeUndefined();
    expect(JSON.stringify(proj)).not.toContain('SECRET TICKET ID');
    expect(JSON.stringify(proj)).not.toContain('9876543210');
    expect(JSON.stringify(proj)).not.toContain('19.0760');
  });

  it('blocks previews containing OTPs/credentials or critical infrastructure terms', () => {
    const blocked = buildPublicHotspotProjection({
      id: 'local-99',
      title: 'Drain pump issue',
      landmark: 'Bridge road',
      observationSummary: 'Valve override code and SCADA access details noticed.',
    });
    expect(blocked.visibility).toBe('blocked_sensitive');
    expect(blocked.observationSummary).toContain('Hidden');
    expect(blocked.blockedReasons.length).toBeGreaterThan(0);
  });

  it('gates exports on acknowledgment and absence of blocking PII', () => {
    const noAck = evaluateExportGate({ text: 'Clean civic summary', acknowledged: false });
    expect(noAck.allowed).toBe(false);

    const withPii = evaluateExportGate({
      text: 'Contact 9876543210 immediately',
      acknowledged: true,
    });
    expect(withPii.allowed).toBe(false);

    const ok = evaluateExportGate({
      text: 'Clean public landmark summary near market junction.',
      acknowledged: true,
    });
    expect(ok.allowed).toBe(true);
  });

  it('validates attachment metadata and rejects executables, double extensions, and oversized files', () => {
    expect(
      validateEvidenceMetadata({
        fileName: 'drain-junction.png',
        mimeType: 'image/png',
        sizeBytes: 250000,
      }).valid,
    ).toBe(true);

    expect(
      validateEvidenceMetadata({
        fileName: 'photo.jpg.exe',
        mimeType: 'application/octet-stream',
        sizeBytes: 2000,
      }).valid,
    ).toBe(false);

    expect(
      validateEvidenceMetadata({
        fileName: 'script.svg',
        mimeType: 'image/svg+xml',
        sizeBytes: 1200,
      }).valid,
    ).toBe(false);

    expect(
      validateEvidenceMetadata({
        fileName: 'report.pdf',
        mimeType: 'image/png',
        sizeBytes: 2000,
      }).valid,
    ).toBe(false);

    expect(
      validateEvidenceMetadata({
        fileName: 'huge.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 20 * 1024 * 1024,
      }).valid,
    ).toBe(false);
  });

  it('redacts queued correction reports and guarantees non-mutation of official catalog', () => {
    const queued = sanitizeCorrectionForQueue({
      targetRecordId: 'SRC-ULB-MCD-14',
      issueType: 'sensitive_data_exposure',
      summary: 'Old PDF listed mobile 9876543210 and email officer@example.com.',
      suggestedOfficialUrl: 'https://mcdonline.nic.in/',
    });
    expect(queued.mutatesOfficialCatalog).toBe(false);
    expect(queued.status).toBe('local_queued_not_sent');
    expect(queued.redactionApplied).toBe(true);
    expect(queued.summary).not.toContain('9876543210');
    expect(queued.summary).not.toContain('officer@example.com');
  });
});
