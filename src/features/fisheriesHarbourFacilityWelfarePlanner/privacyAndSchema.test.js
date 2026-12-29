import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  getSafeSourceHref,
  getSafeTelHref,
  isAllowlistedOfficialUrl,
  maskReferenceCode,
  redactSensitiveText,
} from './privacy.js';
import {
  validateCommunityReportDraft,
  validateCorrectionDraft,
  validatePlanNoteDraft,
  isValidIsoDate,
  isValidMaskedRef,
} from './schema.js';
import { HARBOUR_CATALOG, OFFICIAL_SOURCES } from './catalog.js';

describe('privacy safeguards', () => {
  it('accepts only HTTPS .gov.in / .nic.in allowlisted URLs', () => {
    expect(isAllowlistedOfficialUrl('https://dof.gov.in/')).toBe(true);
    expect(isAllowlistedOfficialUrl('https://fishcraft.nic.in/path')).toBe(true);
    expect(isAllowlistedOfficialUrl('https://sub.fisheries.gov.in/')).toBe(true);
    expect(isAllowlistedOfficialUrl('http://dof.gov.in/')).toBe(false);
    expect(isAllowlistedOfficialUrl('https://example.com/')).toBe(false);
    expect(isAllowlistedOfficialUrl('https://user:pass@dof.gov.in/')).toBe(false);
    expect(isAllowlistedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(getSafeSourceHref('https://example.com/')).toBe('');
    expect(getSafeSourceHref('https://nfdp.dof.gov.in/')).toBe('https://nfdp.dof.gov.in/');
  });

  it('validates numeric emergency tel URIs only', () => {
    expect(getSafeTelHref('1554')).toBe('tel:1554');
    expect(getSafeTelHref('112')).toBe('tel:112');
    expect(getSafeTelHref('call-me')).toBe('');
  });

  it('redacts PII, credentials, GPS, full vessel IDs, and labeled names', () => {
    const sample =
      'Skipper: Ramesh Kumar phone 9876543210 email test@example.com aadhaar 1234 5678 9012 ' +
      'PAN ABCDE1234F IFSC SBIN0001234 UPI fish@okaxis IND-MH-01-MM-12345 ' +
      'GPS 18.91234, 72.82345 OTP: 998877 Account: 123456789012';
    const result = redactSensitiveText(sample);
    expect(result.text).toContain('[REDACTED-NAME]');
    expect(result.text).toContain('[REDACTED-PHONE]');
    expect(result.text).toContain('[REDACTED-EMAIL]');
    expect(result.text).toContain('[REDACTED-AADHAAR]');
    expect(result.text).toContain('[REDACTED-PAN]');
    expect(result.text).toContain('[REDACTED-IFSC]');
    expect(result.text).toContain('[REDACTED-UPI]');
    expect(result.text).toContain('[REDACTED-VESSEL-ID]');
    expect(result.text).toContain('[REDACTED-GPS]');
    expect(result.text).toContain('[REDACTED-SECRET]');
    expect(result.redactions.length).toBeGreaterThanOrEqual(8);
  });

  it('neutralizes CSV formula injection prefixes (CWE-1236)', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('+1+1')).toBe(`"'+1+1"`);
    expect(escapeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(escapeCsvCell('Safe text')).toBe('"Safe text"');
  });

  it('masks unexpected long digit sequences in reference codes', () => {
    expect(maskReferenceCode('mh-hdk-123456')).toBe('MH-HDK-***56');
  });
});

describe('schema validation', () => {
  it('validates ISO dates and masked references', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidMaskedRef('MH-HDK-***42')).toBe(true);
    expect(isValidMaskedRef('IND-MH-01-99999')).toBe(false);
  });

  it('rejects invalid community report drafts and accepts valid masked ones', () => {
    const bad = validateCommunityReportDraft(
      {
        harbourId: 'missing',
        category: 'invalid',
        observedDate: 'bad-date',
        maskedRef: 'RAW-12345',
        summary: 'short',
      },
      { isValidHarbourId: (id) => HARBOUR_CATALOG.some((h) => h.id === id) }
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.harbourId).toBeTruthy();
    expect(bad.errors.category).toBeTruthy();
    expect(bad.errors.observedDate).toBeTruthy();
    expect(bad.errors.maskedRef).toBeTruthy();
    expect(bad.errors.summary).toBeTruthy();

    const good = validateCommunityReportDraft(
      {
        harbourId: HARBOUR_CATALOG[0].id,
        category: 'ice_cold_chain',
        observedDate: '2026-12-20',
        maskedRef: 'MH-HDK-***12',
        summary: 'Ice plant shutter was closed during the morning auction window.',
      },
      { isValidHarbourId: (id) => HARBOUR_CATALOG.some((h) => h.id === id) }
    );
    expect(good.valid).toBe(true);
  });

  it('rejects non-allowlisted URLs in correction drafts', () => {
    const bad = validateCorrectionDraft(
      {
        sourceId: OFFICIAL_SOURCES[0].id,
        issueType: 'outdated_rule',
        evidenceUrl: 'https://example.com/fake',
        description: 'Official circular updated recently at harbour notice board.',
      },
      {
        isValidSourceId: (id) => OFFICIAL_SOURCES.some((s) => s.id === id),
        isAllowlistedUrl: isAllowlistedOfficialUrl,
      }
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.evidenceUrl).toMatch(/allowlisted/i);

    const good = validateCorrectionDraft(
      {
        sourceId: OFFICIAL_SOURCES[0].id,
        issueType: 'outdated_rule',
        evidenceUrl: 'https://dof.gov.in/latest-circular',
        description: 'Official circular updated recently at harbour notice board.',
      },
      {
        isValidSourceId: (id) => OFFICIAL_SOURCES.some((s) => s.id === id),
        isAllowlistedUrl: isAllowlistedOfficialUrl,
      }
    );
    expect(good.valid).toBe(true);
  });

  it('validates local plan reminder drafts', () => {
    expect(validatePlanNoteDraft({ plannedDate: '', maskedToken: '', note: 'hi' }).valid).toBe(false);
    expect(
      validatePlanNoteDraft({
        plannedDate: '2026-12-30',
        maskedToken: 'TN-FHD-***08',
        note: 'Ask for printed fee board copy at desk.',
      }).valid
    ).toBe(true);
  });
});
