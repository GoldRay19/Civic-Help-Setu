// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizePlainLine,
  validateOfficialUrl,
} from './privacy.js';
import {
  CLAIM_EVENT_TYPES,
  RECORD_PROVENANCE_TYPES,
  isValidIsoDate,
  isValidMaskedRef,
  validateCommunityReportSchema,
  validateTimelineEntrySchema,
} from './schema.js';
import {
  STORAGE_KEY,
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';

describe('validateOfficialUrl', () => {
  it('allows approved HTTPS official hosts', () => {
    expect(validateOfficialUrl('https://pmfby.gov.in/pdf/').valid).toBe(true);
    expect(validateOfficialUrl('https://www.jrfry.jharkhand.gov.in/en/').valid).toBe(true);
    expect(validateOfficialUrl('https://pgportal.gov.in/').valid).toBe(true);
  });

  it('blocks http, javascript, data, credentials, localhost, IP literals, shorteners, and unknown hosts', () => {
    expect(validateOfficialUrl('http://pmfby.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('data:text/html,hi').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@pmfby.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://localhost/pmfby').valid).toBe(false);
    expect(validateOfficialUrl('https://127.0.0.1/pmfby').valid).toBe(false);
    expect(validateOfficialUrl('https://bit.ly/pmfby').valid).toBe(false);
    expect(validateOfficialUrl('https://evil.example/pmfby').valid).toBe(false);
  });
});

describe('privacy redaction & sanitization', () => {
  it('redacts sensitive citizen PII and secrets', () => {
    const sample =
      'Aadhaar 2345 6789 0123, PAN ABCDE1234F, email test@example.com, upi raju@okaxis, phone 9876543210, coords 19.0760, 72.8777, otp=123456, code SBIN0001234, account: AB1234567, farmer: Suresh Patel';
    const res = redactSensitiveText(sample);
    expect(res.hadRedactions).toBe(true);
    expect(res.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(res.sanitized).toContain('[REDACTED-PAN]');
    expect(res.sanitized).toContain('[REDACTED-EMAIL]');
    expect(res.sanitized).toContain('[REDACTED-UPI]');
    expect(res.sanitized).toContain('[REDACTED-PHONE]');
    expect(res.sanitized).toContain('[REDACTED-COORDS]');
    expect(res.sanitized).toContain('[REDACTED-SECRET]');
    expect(res.sanitized).toContain('[REDACTED-ACCOUNT]');
    expect(res.sanitized).toContain('[REDACTED-IFSC]');
    expect(res.sanitized).toContain('[REDACTED-NAME]');
  });

  it('scrubs control characters and neutralizes CSV formulas', () => {
    expect(sanitizePlainLine('hello\u0000\u0007world\nline2')).toBe('helloworld line2');
    expect(neutralizeCsvCell('=cmd|"/c calc"!A0')).toMatch(/^"'=/);
    expect(neutralizeCsvCell('@SUM(1,2)')).toMatch(/^"'@/);
  });
});

describe('schema validation & storage recovery', () => {
  beforeEach(() => {
    clearNavigatorState();
    window.localStorage.clear();
  });

  it('validates strict calendar dates and masked refs', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidMaskedRef('KH26-PLOT1')).toBe(true);
    expect(isValidMaskedRef('987654321012')).toBe(false);
  });

  it('rejects attempts to mark local or community records as officiallyConfirmed', () => {
    const timelineRes = validateTimelineEntrySchema({
      id: 'e1',
      maskedRef: 'KH26-A1',
      stateCode: 'MH',
      eventTypeId: CLAIM_EVENT_TYPES.LOCALIZED_CALAMITY,
      stageId: 'event_identified',
      eventDate: '2026-12-25',
      provenance: RECORD_PROVENANCE_TYPES.USER_ENTERED,
      officiallyConfirmed: true,
    });
    expect(timelineRes.valid).toBe(false);

    const commRes = validateCommunityReportSchema({
      id: 'c1',
      stateCode: 'MH',
      eventTypeId: CLAIM_EVENT_TYPES.LOCALIZED_CALAMITY,
      observedDate: '2026-12-25',
      summary: 'Observed delayed survey follow-up locally.',
      isCommunityReport: true,
      provenance: RECORD_PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
      officiallyConfirmed: true,
    });
    expect(commRes.valid).toBe(false);
  });

  it('recovers gracefully from corrupt localStorage JSON and clears cleanly', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const recovered = loadNavigatorState();
    expect(recovered.entries).toEqual([]);
    expect(recovered.communityReports).toEqual([]);

    saveNavigatorState({
      entries: [
        {
          id: 'e1',
          maskedRef: 'RB26-P2',
          stateCode: 'OD',
          eventTypeId: CLAIM_EVENT_TYPES.POST_HARVEST_LOSS,
          stageId: 'intimation_logged',
          eventDate: '2026-12-26',
          notes: 'phone 9876543210',
          provenance: RECORD_PROVENANCE_TYPES.USER_ENTERED,
          officiallyConfirmed: false,
        },
        {
          id: 'bad',
          maskedRef: '999999999999',
          stateCode: 'OD',
          eventTypeId: CLAIM_EVENT_TYPES.POST_HARVEST_LOSS,
          stageId: 'intimation_logged',
          eventDate: '2026-12-26',
          provenance: RECORD_PROVENANCE_TYPES.USER_ENTERED,
          officiallyConfirmed: true,
        },
      ],
      communityReports: [],
      checkedEvidence: ['policy-enrolment-receipt'],
    });

    const reloaded = loadNavigatorState();
    expect(reloaded.entries).toHaveLength(1);
    expect(reloaded.entries[0].notes).toContain('[REDACTED-PHONE]');
    expect(reloaded.checkedEvidence).toEqual(['policy-enrolment-receipt']);

    clearNavigatorState();
    expect(loadNavigatorState().entries).toEqual([]);
  });
});
