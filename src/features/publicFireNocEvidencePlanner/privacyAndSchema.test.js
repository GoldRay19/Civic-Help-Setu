import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  maskTrackingReference,
  redactFirePlannerText,
  sanitizeOfficialUrl,
  stripUploadKeys,
} from './privacy.js';
import {
  SCHEMA_VERSION,
  daysBetweenIsoDates,
  isCleanOfficialGovUrl,
  isValidIsoDate,
  validatePersistedState,
  validateRectificationItemInput,
  validateReferenceNoteInput,
  validateSourceRecord,
} from './schema.js';

describe('schema validation', () => {
  it('validates real Gregorian calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(daysBetweenIsoDates('2026-12-01', '2026-12-31')).toBe(30);
    expect(daysBetweenIsoDates('bad', '2026-12-31')).toBeNull();
  });

  it('allows only clean HTTPS .gov.in or .nic.in URLs', () => {
    expect(isCleanOfficialGovUrl('https://dfs.delhigovt.nic.in/')).toBe(true);
    expect(isCleanOfficialGovUrl('https://mahafireservice.gov.in/')).toBe(true);
    expect(isCleanOfficialGovUrl('http://mahafireservice.gov.in/')).toBe(false);
    expect(isCleanOfficialGovUrl('https://mahafireservice.gov.in/?token=123')).toBe(false);
    expect(isCleanOfficialGovUrl('https://mahafireservice.gov.in/#frag')).toBe(false);
    expect(isCleanOfficialGovUrl('https://user:pass@mahafireservice.gov.in/')).toBe(false);
    expect(isCleanOfficialGovUrl('https://example.com/')).toBe(false);
  });

  it('ensures every catalogued source passes schema checks', () => {
    for (const source of OFFICIAL_SOURCES) {
      const res = validateSourceRecord(source);
      expect(res.valid, `${source.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('validates rectification items and reference notes', () => {
    expect(
      validateRectificationItemInput({
        deficiencyTitle: 'No',
        actionPlan: 'short',
        dueDate: '2026-02-30',
        status: 'open',
      }).valid
    ).toBe(false);

    expect(
      validateRectificationItemInput({
        deficiencyTitle: 'Exit sign missing on landing',
        actionPlan: 'Install illuminated battery-backed exit sign and keep invoice.',
        dueDate: '2027-01-20',
        status: 'awaiting_authority_reinspection',
        ownerRole: '',
      }).valid
    ).toBe(false);

    expect(
      validateReferenceNoteInput({
        buildingLabel: 'North Wing Office',
        notedDate: '2026-12-30',
        noteText: 'Schedule licensed agency audit before renewal deadline.',
      }).valid
    ).toBe(true);
  });

  it('rejects incompatible or corrupted persisted state', () => {
    expect(validatePersistedState(null).valid).toBe(false);
    expect(validatePersistedState({ schemaVersion: 999 }).valid).toBe(false);
    expect(
      validatePersistedState({
        schemaVersion: SCHEMA_VERSION,
        inputs: {},
        evidenceStatus: [],
        rectificationItems: [],
        localNotes: [],
      }).valid
    ).toBe(false);
    expect(
      validatePersistedState({
        schemaVersion: SCHEMA_VERSION,
        inputs: {},
        evidenceStatus: {},
        rectificationItems: [],
        localNotes: [],
      }).valid
    ).toBe(true);
  });
});

describe('privacy and safety helpers', () => {
  it('redacts personal data, secrets, property IDs, and Fire NOC document refs', () => {
    const raw =
      'Call +91 9876543210 or mail owner@example.com for Flat No 402 NOC/DFS/2026/9988 OTP 482910 <script>alert(1)</script>';
    const cleaned = redactFirePlannerText(raw);
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('owner@example.com');
    expect(cleaned).not.toContain('Flat No 402');
    expect(cleaned).not.toContain('NOC/DFS/2026/9988');
    expect(cleaned).not.toContain('482910');
    expect(cleaned).not.toContain('<script>');
    expect(detectSensitiveData(raw).hasSensitive).toBe(true);
  });

  it('masks tracking references to the last 4 alphanumeric characters only', () => {
    expect(maskTrackingReference('DFS/FSC/2026/AB12')).toBe('••••-AB12');
    expect(maskTrackingReference('99')).toBe('••••');
    expect(maskTrackingReference('')).toBe('');
  });

  it('strips upload keys, sanitizes URLs, and neutralizes CSV formulas', () => {
    expect(
      stripUploadKeys({ keep: 'ok', file: 'raw', attachments: [{ base64: 'x' }], nested: { blob: 'y', a: 1 } })
    ).toEqual({ keep: 'ok', nested: { a: 1 } });

    expect(sanitizeOfficialUrl('https://dfs.delhigovt.nic.in/status?ref=secret#top')).toBe(
      'https://dfs.delhigovt.nic.in/status'
    );
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(escapeCsvCell('=CMD|"/c calc"!A0')).toBe('"\'=CMD|""/c calc""!A0"');
  });
});
