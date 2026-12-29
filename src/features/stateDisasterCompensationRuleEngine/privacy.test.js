import { describe, expect, it } from 'vitest';
import {
  ROLES,
  canTransitionReview,
  escapeCsvCell,
  isOfficialGovUrl,
  redactSensitiveText,
  sanitizeExportObject,
} from './privacy.js';
import { REVIEW_STATUSES } from './schemas.js';

describe('privacy, RBAC, and export safety (#5625)', () => {
  it('redacts sensitive personal, financial, and medical identifiers without false positives', () => {
    const sensitive =
      'Applicant: Ramesh Rao, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, phone 9876543210, email ramesh@example.org, claim ID CLM-2026-445, UHID-998822.';
    const res = redactSensitiveText(sensitive);
    expect(res.hadSensitiveContent).toBe(true);
    expect(res.redactedText).not.toContain('1234 5678 9012');
    expect(res.redactedText).not.toContain('ABCDE1234F');
    expect(res.redactedText).not.toContain('SBIN0001234');
    expect(res.redactedText).not.toContain('9876543210');
    expect(res.redactedText).not.toContain('ramesh@example.org');
    expect(res.redactedText).not.toContain('CLM-2026-445');
    expect(res.redactedText).not.toContain('UHID-998822');

    const benign =
      'Flood relief claim forms and application process case notes referenced the 15-day state addendum.';
    const benignRes = redactSensitiveText(benign);
    expect(benignRes.hadSensitiveContent).toBe(false);
    expect(benignRes.redactedText).toBe(benign);
  });

  it('validates official HTTPS .gov.in and .nic.in domains only', () => {
    expect(isOfficialGovUrl('https://ndmindia.mha.gov.in/documents/order')).toBe(true);
    expect(isOfficialGovUrl('https://rahat.up.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('http://ndmindia.mha.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://example.org/relief.gov.in')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
  });

  it('enforces RBAC on editorial moderation transitions', () => {
    expect(
      canTransitionReview(
        REVIEW_STATUSES.PENDING_REVIEW,
        REVIEW_STATUSES.UNDER_REVIEW,
        ROLES.PUBLIC_VIEWER,
      ).allowed,
    ).toBe(false);
    expect(
      canTransitionReview(
        REVIEW_STATUSES.PENDING_REVIEW,
        REVIEW_STATUSES.UNDER_REVIEW,
        ROLES.EDITORIAL_REVIEWER,
      ).allowed,
    ).toBe(true);
    expect(
      canTransitionReview(
        REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
        REVIEW_STATUSES.RESOLVED_APPLIED,
        ROLES.EDITORIAL_REVIEWER,
      ).allowed,
    ).toBe(false);
    expect(
      canTransitionReview(
        REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
        REVIEW_STATUSES.RESOLVED_APPLIED,
        ROLES.REGISTRY_EDITOR,
      ).allowed,
    ).toBe(true);
  });

  it('neutralizes CSV formula injection and strips forbidden export keys', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('+100')).toBe("'+100");
    expect(escapeCsvCell('-50')).toBe("'-50");
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell('Normal text')).toBe('Normal text');

    const scrubbed = sanitizeExportObject({
      title: 'Order note',
      aadhaarNumber: '1234 5678 9012',
      nested: {
        note: 'Call 9876543210 for status',
        bankAccount: '1122334455',
      },
      sourceUrl: 'javascript:alert(1)',
    });
    expect(scrubbed.aadhaarNumber).toBeUndefined();
    expect(scrubbed.nested.bankAccount).toBeUndefined();
    expect(scrubbed.nested.note).toContain('[REDACTED:phone]');
    expect(scrubbed.sourceUrl).toBe('');
  });
});
