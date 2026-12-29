import { describe, expect, it } from 'vitest';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  isOfficialReraHost,
  redactReraNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeFollowUpForStorage,
} from './privacy.js';
import {
  isValidIsoDate,
  parseIsoDateUtc,
  validateCorrectionDraft,
  validateDisclosureCheckInput,
  validateFollowUpEntry,
  validateSourceRecord,
} from './schema.js';

describe('schema validators', () => {
  it('validates strict calendar ISO dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(parseIsoDateUtc('2026-02-30')).toBeNull();
    expect(parseIsoDateUtc('2026-12-29')).not.toBeNull();
  });

  it('rejects malformed or non-HTTPS source records', () => {
    const res = validateSourceRecord({
      id: 'bad-src',
      title: 'Test',
      authority: 'Auth',
      geography: 'India',
      sourceUrl: 'http://example.com',
      lastVerifiedDate: '2026-13-45',
      dataStatus: 'unknown_status',
      dataKind: 'official_reference',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('HTTPS'))).toBe(true);
    expect(res.errors.some((e) => e.includes('YYYY-MM-DD'))).toBe(true);
    expect(res.errors.some((e) => e.includes('dataStatus'))).toBe(true);
  });

  it('validates disclosure check inputs and rejects invalid bounds', () => {
    expect(
      validateDisclosureCheckInput({
        registryStatus: 'registered_on_portal',
        observation: 'missing_or_blank_fields',
        quarterWindow: 'within_grace_window',
        landAreaSqm: -50,
        apartmentCount: 4.5,
        portalCheckedDate: '2026-02-30',
      }).valid
    ).toBe(false);

    expect(
      validateDisclosureCheckInput({
        registryStatus: 'registered_on_portal',
        observation: 'missing_or_blank_fields',
        quarterWindow: 'within_grace_window',
        landAreaSqm: 450,
        apartmentCount: 8,
        portalCheckedDate: '2026-12-20',
      }).valid
    ).toBe(true);
  });

  it('validates follow-up entry constraints', () => {
    const bad = validateFollowUpEntry(
      {
        shortLabel: 'ab',
        stateId: 'maharashtra',
        stage: 'invalid_stage',
        checkedDate: '2026-12-31',
        nextReviewDate: '2026-12-20',
      },
      '2026-12-29'
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const good = validateFollowUpEntry(
      {
        shortLabel: 'Phase 2 Check',
        stateId: 'maharashtra',
        stage: 'portal_checked',
        checkedDate: '2026-12-20',
        nextReviewDate: '2027-01-20',
        notes: 'Checked QPR tab.',
      },
      '2026-12-29'
    );
    expect(good.valid).toBe(true);
  });

  it('validates source correction drafts', () => {
    expect(
      validateCorrectionDraft({
        summary: 'short',
        officialUrl: 'http://insecure.gov.in',
        observedDate: 'bad',
      }).valid
    ).toBe(false);
    expect(
      validateCorrectionDraft({
        summary: 'Updated state RERA quarterly filing circular URL.',
        officialUrl: 'https://rera.punjab.gov.in/',
        observedDate: '2026-12-29',
      }).valid
    ).toBe(true);
  });
});

describe('privacy & URL safety', () => {
  it('redacts PII, bank/escrow accounts, unit numbers, and RERA reference IDs', () => {
    const raw =
      'Contact raj@example.com or +91 98200 12345, PAN ABCDE1234F, Aadhaar 1234 5678 9012, ' +
      'Escrow account 123456789012, IFSC HDFC0001234, raj@oksbi, OTP: 4821, Flat A-1204, ' +
      'MahaRERA P51800012345, Ref UPRERA/2026/00123 <script>alert(1)</script>';
    const clean = redactReraNote(raw);
    expect(clean).not.toContain('raj@example.com');
    expect(clean).not.toContain('98200');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('123456789012');
    expect(clean).not.toContain('HDFC0001234');
    expect(clean).not.toContain('raj@oksbi');
    expect(clean).not.toContain('4821');
    expect(clean).not.toContain('A-1204');
    expect(clean).not.toContain('P51800012345');
    expect(clean).not.toContain('UPRERA/2026/00123');
    expect(clean).not.toContain('<script>');

    const detected = detectSensitivePatterns(raw);
    expect(detected.length).toBeGreaterThanOrEqual(5);
  });

  it('allows only HTTPS official URLs and strips query strings', () => {
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('http://rera.karnataka.gov.in/')).toBe('');
    expect(safeHttpsUrl('https://maharera.maharashtra.gov.in/')).toBe(
      'https://maharera.maharashtra.gov.in/'
    );
    expect(
      safeShareableHttpsUrl('https://www.up-rera.in/projects?token=secret#frag')
    ).toBe('https://www.up-rera.in/projects');

    expect(isOfficialReraHost('https://maharera.maharashtra.gov.in/')).toBe(true);
    expect(isOfficialReraHost('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialReraHost('https://www.up-rera.in/')).toBe(true);
    expect(isOfficialReraHost('https://unofficial-rera-broker.com/')).toBe(false);
  });

  it('neutralizes CSV formula injection', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('-2')).toBe('"\'-2"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell('normal text')).toBe('"normal text"');
  });

  it('sanitizes follow-up entries for device-only storage', () => {
    const out = sanitizeFollowUpForStorage({
      id: 'id-1',
      shortLabel: 'Tower A Flat 402 check',
      notes: 'Email test@example.com phone 9876543210',
      stateId: 'maharashtra',
      stage: 'portal_checked',
      checkedDate: '2026-12-29',
    });
    expect(out.dataKind).toBe('local_draft_unverified');
    expect(out.shortLabel).not.toContain('402');
    expect(out.notes).not.toContain('test@example.com');
    expect(out.notes).not.toContain('9876543210');
  });
});
