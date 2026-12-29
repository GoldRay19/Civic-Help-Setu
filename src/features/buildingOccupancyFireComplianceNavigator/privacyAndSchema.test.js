import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectDefamatoryClaim,
  detectSensitivePatterns,
  escapeCsvCell,
  redactBuildingComplianceText,
  sanitizeOfficialShareUrl,
  stripUploadKeys,
} from './privacy.js';
import {
  LIVE_INTEGRATION,
  SCHEMA_VERSION,
  isCleanOfficialGovUrl,
  isValidIsoDate,
  validateConflictReviewInput,
  validateLocalNoteInput,
  validatePersistedWorkspace,
  validateSourceCorrectionDraftInput,
  validateSourceRecord,
} from './schema.js';

describe('schema & official source validation', () => {
  it('enforces offline-only non-live mode', () => {
    expect(LIVE_INTEGRATION).toBe(false);
    expect(SCHEMA_VERSION).toBe(1);
  });

  it('validates real calendar ISO dates and rejects fake dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('accepts only clean HTTPS .gov.in/.nic.in URLs without query/hash/credentials', () => {
    expect(isCleanOfficialGovUrl('https://dfs.delhigovt.nic.in/')).toBe(true);
    expect(isCleanOfficialGovUrl('https://mahafireservice.gov.in/')).toBe(true);
    expect(isCleanOfficialGovUrl('http://dfs.delhigovt.nic.in/')).toBe(false);
    expect(isCleanOfficialGovUrl('https://dfs.delhigovt.nic.in/?token=123')).toBe(false);
    expect(isCleanOfficialGovUrl('https://dfs.delhigovt.nic.in/#section')).toBe(false);
    expect(isCleanOfficialGovUrl('https://user:pass@dfs.delhigovt.nic.in/')).toBe(false);
    expect(isCleanOfficialGovUrl('https://example.com/')).toBe(false);
  });

  it('validates every catalog source entry cleanly', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      const result = validateSourceRecord(src);
      expect(result.valid, `${src.id}: ${result.errors.join('; ')}`).toBe(true);
    });
  });

  it('validates local note, conflict review, source gap draft, and persisted workspace boundaries', () => {
    expect(
      validateLocalNoteInput({
        buildingLabel: 'A',
        recordTypeId: '',
        observedDate: '2026-02-30',
        observationText: 'too short',
      }).valid
    ).toBe(false);

    expect(
      validateConflictReviewInput({
        conflictId: 'c-1',
        status: 'resolved_by_official_record',
        note: 'ok',
      }).valid
    ).toBe(false);

    expect(
      validateConflictReviewInput({
        conflictId: 'c-1',
        status: 'resolved_by_official_record',
        note: 'Verified Final Fire NOC register entry at District Fire Office.',
      }).valid
    ).toBe(true);

    expect(
      validateSourceCorrectionDraftInput({
        jurisdictionId: 'delhi_nct',
        issueType: 'outdated_url',
        proposedUrl: 'https://evil.example.com/',
        effectiveDate: '2026-12-29',
        details: 'Portal URL changed according to official circular.',
      }).valid
    ).toBe(false);

    expect(
      validatePersistedWorkspace({
        schemaVersion: SCHEMA_VERSION,
        inputs: {},
        localNotes: [],
        auditHistory: [],
        recordStatuses: {},
        conflictReviews: {},
      }).valid
    ).toBe(true);

    expect(validatePersistedWorkspace({ schemaVersion: 999 }).valid).toBe(false);
  });
});

describe('privacy & data minimization', () => {
  it('redacts personal data, secrets, property identifiers, and certificate reference IDs', () => {
    const raw =
      'Call 9876543210 or email citizen@example.org about Flat 402 Plot 18B, NOC-2026-88412, GRV-99123, UPI test@okaxis, IFSC SBIN0001234, OTP 482910, key sk_live_abc123456';
    const redacted = redactBuildingComplianceText(raw);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.org');
    expect(redacted).not.toContain('402');
    expect(redacted).not.toContain('NOC-2026-88412');
    expect(redacted).not.toContain('GRV-99123');
    expect(redacted).not.toContain('test@okaxis');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('sk_live_abc123456');
    expect(detectSensitivePatterns(raw).hasSensitive).toBe(true);
  });

  it('flags potentially defamatory wording without blocking factual text', () => {
    expect(detectDefamatoryClaim('The builder is corrupt and this is a death trap').flagged).toBe(true);
    expect(detectDefamatoryClaim('Lobby notice board did not show a renewal date on inspection').flagged).toBe(false);
  });

  it('strips query/hash from share URLs, removes upload keys, and escapes CSV formulas', () => {
    expect(sanitizeOfficialShareUrl('https://mohua.gov.in/path?secret=1#top')).toBe(
      'https://mohua.gov.in/path'
    );
    expect(sanitizeOfficialShareUrl('javascript:alert(1)')).toBe('');
    const stripped = stripUploadKeys({
      title: 'Note',
      file: 'binary',
      nested: { attachment: 'abc', photo: 'xyz', ok: true },
    });
    expect(stripped).toEqual({ title: 'Note', nested: { ok: true } });
    expect(escapeCsvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
  });
});
