// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  containsForbiddenIdentifier,
  escapeCsvCell,
  isSafeHttpsUrl,
  redactSensitiveText,
  sanitizeMaskedShopCode,
} from './privacy.js';
import {
  PROVENANCE_TYPES,
  REVIEW_STATES,
  validateCommunityReportSchema,
  validateConfigOverrides,
  validateReviewRecordSchema,
  validateStockSnapshotInput,
} from './schema.js';
import {
  STORAGE_KEY,
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

afterEach(() => {
  clearWorkspaceState();
});

describe('privacy guardrails (#7489)', () => {
  it('redacts Aadhaar, ration card, phone, PAN, email, OTP, and labeled names', () => {
    const raw =
      'Cardholder: Ravi Kumar Aadhaar 1234 5678 9012 RC No: UP1234567890 PAN ABCDE1234F phone 9876543210 email test@example.com OTP: 482910';
    const result = redactSensitiveText(raw);
    expect(result.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(result.sanitized).toContain('[REDACTED-RATION-CARD]');
    expect(result.sanitized).toContain('[REDACTED-PAN]');
    expect(result.sanitized).toContain('[REDACTED-PHONE]');
    expect(result.sanitized).toContain('[REDACTED-EMAIL]');
    expect(result.sanitized).toContain('[REDACTED-OTP]');
    expect(result.sanitized).toContain('[REDACTED-NAME]');
    expect(result.redactions.length).toBeGreaterThanOrEqual(6);
  });

  it('detects forbidden personal identifiers and sanitizes FPS codes', () => {
    expect(containsForbiddenIdentifier('9876543210')).toBe(true);
    expect(containsForbiddenIdentifier('123456789012')).toBe(true);
    expect(containsForbiddenIdentifier('UP1234567890')).toBe(true);
    expect(containsForbiddenIdentifier('PDS-REV-2026-001')).toBe(false);
    expect(sanitizeMaskedShopCode(' fps-up/lko 014! ')).toBe('FPS-UPLKO014');
  });

  it('allows only https URLs and neutralizes CSV formula injection', () => {
    expect(isSafeHttpsUrl('https://nfsa.gov.in/')).toBe(true);
    expect(isSafeHttpsUrl('http://nfsa.gov.in/')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+100')).toBe('"\'+100"');
    expect(escapeCsvCell('Plain note')).toBe('"Plain note"');
  });
});

describe('schema validation (#7489)', () => {
  it('validates review records and rejects official_source spoofing or raw IDs', () => {
    const valid = validateReviewRecordSchema({
      maskedRef: 'PDS-REV-2026-010',
      maskedShopCode: 'FPS-UP-010',
      stateCode: 'UP',
      observedDate: '2026-12-28',
      reviewState: REVIEW_STATES.INTAKE,
      severity: 'high',
      provenance: PROVENANCE_TYPES.USER_ENTERED_REVIEW,
      officiallyConfirmed: false,
      summary: 'Closing balance mismatch observed on board',
    });
    expect(valid.valid).toBe(true);

    const spoofed = validateReviewRecordSchema({
      maskedRef: '9876543210',
      maskedShopCode: 'FPS-UP-010',
      stateCode: 'UP',
      observedDate: '2026-02-30',
      reviewState: REVIEW_STATES.INTAKE,
      severity: 'high',
      provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
      officiallyConfirmed: true,
      summary: 'Bad',
    });
    expect(spoofed.valid).toBe(false);
    expect(spoofed.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('enforces quarantine invariants on community reports', () => {
    const bad = validateCommunityReportSchema({
      maskedShopCode: 'FPS-UP-014',
      stateCode: 'UP',
      observationType: 'stock_out_claimed',
      reportedAt: '2026-12-29T09:00:00Z',
      provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
      officiallyConfirmed: true,
      altersOfficialRecord: true,
      note: 'Refusal reported during morning slot',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('preserves blank stock fields as null rather than coercing to zero', () => {
    const res = validateStockSnapshotInput({
      openingKg: '',
      receivedKg: '100',
      distributedKg: '',
      closingKg: '40',
      disclosureDate: '2026-12-20',
    });
    expect(res.valid).toBe(true);
    expect(res.normalized.openingKg).toBeNull();
    expect(res.normalized.distributedKg).toBeNull();
    expect(res.normalized.receivedKg).toBe(100);

    const neg = validateStockSnapshotInput({ openingKg: '-5', disclosureDate: 'invalid' });
    expect(neg.valid).toBe(false);
    expect(neg.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('validates configurable review thresholds', () => {
    expect(validateConfigOverrides({ balanceToleranceKg: 5, communityDecayHours: 72 }).valid).toBe(true);
    expect(validateConfigOverrides({ balanceToleranceKg: -1, communityDecayHours: 2 }).valid).toBe(false);
  });
});

describe('local storage persistence and corrupt-payload recovery (#7489)', () => {
  it('saves, sanitizes, loads, recovers from corrupt JSON, and clears cleanly', () => {
    saveWorkspaceState({
      reviewRecords: [
        {
          id: 'rev-1',
          maskedRef: 'PDS-REV-001',
          maskedShopCode: 'FPS-UP-014',
          stateCode: 'UP',
          observedDate: '2026-12-28',
          reviewState: REVIEW_STATES.INTAKE,
          severity: 'medium',
          summary: 'Contact 9876543210 regarding balance note',
          provenance: PROVENANCE_TYPES.USER_ENTERED_REVIEW,
          officiallyConfirmed: false,
        },
      ],
      communityReports: [],
      checkedDocs: ['chk-jurisdiction'],
      configOverrides: { balanceToleranceKg: 3 },
    });

    const loaded = loadWorkspaceState();
    expect(loaded.reviewRecords).toHaveLength(1);
    expect(loaded.reviewRecords[0].summary).toContain('[REDACTED-PHONE]');
    expect(loaded.checkedDocs).toEqual(['chk-jurisdiction']);
    expect(loaded.configOverrides.balanceToleranceKg).toBe(3);

    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const recovered = loadWorkspaceState();
    expect(recovered.reviewRecords).toEqual([]);

    clearWorkspaceState();
    expect(loadWorkspaceState().checkedDocs).toEqual([]);
  });
});
