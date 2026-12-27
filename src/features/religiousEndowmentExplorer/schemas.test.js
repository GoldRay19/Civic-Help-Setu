import { describe, expect, it } from 'vitest';
import { ENDOWMENT_RECORDS } from './dataset.js';
import {
  diffDaysUtc,
  evaluateFreshness,
  evaluateTimelineStatus,
  findMissingAttachments,
  formatDisclosedInr,
  formatDisplayDate,
  isOfficialSourceUrl,
  parseIsoDateUtc,
  parseNoticePayload,
  validateEndowmentRecord,
  validateRuleCitation,
} from './schemas.js';

describe('schemas & validators (#6221)', () => {
  it('validates every bundled multi-authority record in ENDOWMENT_RECORDS', () => {
    expect(ENDOWMENT_RECORDS.length).toBeGreaterThanOrEqual(5);
    const authorities = new Set(ENDOWMENT_RECORDS.map((r) => r.authorityCode));
    expect(authorities.size).toBeGreaterThanOrEqual(5);

    for (const record of ENDOWMENT_RECORDS) {
      const result = validateEndowmentRecord(record);
      expect(result.valid, `Record ${record.id} failed: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('parses valid ISO dates and rejects invalid calendar dates', () => {
    expect(parseIsoDateUtc('2026-12-26')).not.toBeNull();
    expect(parseIsoDateUtc('2024-02-29')).not.toBeNull();
    expect(parseIsoDateUtc('2026-02-29')).toBeNull();
    expect(parseIsoDateUtc('2026-02-30')).toBeNull();
    expect(parseIsoDateUtc('26-12-2026')).toBeNull();
    expect(parseIsoDateUtc('')).toBeNull();
    expect(diffDaysUtc('2026-12-20', '2026-12-26')).toBe(6);
    expect(diffDaysUtc('bad', '2026-12-26')).toBeNull();
  });

  it('enforces official HTTPS .gov.in / .nic.in source URLs strictly', () => {
    expect(isOfficialSourceUrl('https://charity.maharashtra.gov.in/')).toBe(true);
    expect(isOfficialSourceUrl('https://wamsi.nic.in/notices')).toBe(true);
    expect(isOfficialSourceUrl('http://charity.maharashtra.gov.in/')).toBe(false);
    expect(isOfficialSourceUrl('https://fake-gov.in.example.com/')).toBe(false);
    expect(isOfficialSourceUrl('https://user:pass@hrce.tn.gov.in/')).toBe(false);
    expect(isOfficialSourceUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialSourceUrl('')).toBe(false);
  });

  it('evaluates freshness boundaries accurately (0, 90, 91, 180, 181, future, invalid)', () => {
    const ref = '2026-12-26';
    expect(evaluateFreshness('2026-12-26', ref).level).toBe('current');
    expect(evaluateFreshness('2026-09-27', ref)).toMatchObject({ level: 'current', ageDays: 90, isStale: false });
    expect(evaluateFreshness('2026-09-26', ref)).toMatchObject({ level: 'aging', ageDays: 91, isStale: true });
    expect(evaluateFreshness('2026-06-29', ref)).toMatchObject({ level: 'aging', ageDays: 180, isStale: true });
    expect(evaluateFreshness('2026-06-28', ref)).toMatchObject({ level: 'stale', ageDays: 181, isStale: true });
    expect(evaluateFreshness('2027-01-01', ref)).toMatchObject({ level: 'unknown', isStale: true });
    expect(evaluateFreshness('invalid-date', ref)).toMatchObject({ level: 'unknown', ageDays: null, isStale: true });
  });

  it('evaluates tender deadline status boundaries accurately', () => {
    const ref = '2026-12-26';
    expect(evaluateTimelineStatus({ tenderStatus: 'open', bidDeadlineDate: '2026-12-25', referenceDate: ref }).effectiveStatus).toBe('closed');
    expect(evaluateTimelineStatus({ tenderStatus: 'open', bidDeadlineDate: '2026-12-26', referenceDate: ref })).toMatchObject({
      effectiveStatus: 'closing_soon',
      daysRemaining: 0,
    });
    expect(evaluateTimelineStatus({ tenderStatus: 'open', bidDeadlineDate: '2027-01-02', referenceDate: ref })).toMatchObject({
      effectiveStatus: 'closing_soon',
      daysRemaining: 7,
    });
    expect(evaluateTimelineStatus({ tenderStatus: 'open', bidDeadlineDate: '2027-01-03', hasAmendments: true, referenceDate: ref }).effectiveStatus).toBe('amended');
    expect(evaluateTimelineStatus({ tenderStatus: 'open', bidDeadlineDate: '2027-01-03', hasAmendments: false, referenceDate: ref }).effectiveStatus).toBe('open');
    expect(evaluateTimelineStatus({ tenderStatus: 'withdrawn', bidDeadlineDate: '2027-01-20', referenceDate: ref }).effectiveStatus).toBe('withdrawn');
    expect(evaluateTimelineStatus({ tenderStatus: 'open', sourceAvailability: 'unavailable', referenceDate: ref }).effectiveStatus).toBe('unavailable_source');
  });

  it('rejects records that mix asset lease fields with beneficiary service fields', () => {
    const base = structuredClone(ENDOWMENT_RECORDS[0]);
    base.assetManagement.publicFacilities = ['Should fail'];
    base.beneficiaryService.emdInr = 10000;
    const res = validateEndowmentRecord(base);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('assetManagement must not mix'))).toBe(true);
    expect(res.errors.some((e) => e.includes('beneficiaryService must not mix'))).toBe(true);
  });

  it('rejects fabricated facilities on undocumented beneficiary records', () => {
    const base = structuredClone(ENDOWMENT_RECORDS[2]); // NOT_DOCUMENTED
    base.beneficiaryService.facilities = [{ id: 'X', name: 'Invented Hall' }];
    const res = validateEndowmentRecord(base);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('must not fabricate'))).toBe(true);
  });

  it('validates rule citations and rejects non-official URLs', () => {
    expect(validateRuleCitation(null).valid).toBe(false);
    const bad = validateRuleCitation({
      id: 'R-BAD',
      ruleText: 'Valid text here',
      orderReference: 'ORD-1',
      officialSourceUrl: 'https://example.org/order.pdf',
      publicationDate: '2026-12-01',
      effectiveDate: '2026-12-01',
      lastVerifiedDate: '2026-12-10',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.some((e) => e.includes('officialSourceUrl'))).toBe(true);
  });

  it('flags missing, broken, or pending attachments for editorial review', () => {
    const mh = ENDOWMENT_RECORDS.find((r) => r.id === 'END-MH-PUN-2026-014');
    expect(findMissingAttachments(mh)).toHaveLength(1);
    const up = ENDOWMENT_RECORDS.find((r) => r.id === 'END-UP-LKO-2026-021');
    expect(findMissingAttachments(up)).toHaveLength(1);
    const ap = ENDOWMENT_RECORDS.find((r) => r.id === 'END-AP-NTR-2026-031');
    expect(findMissingAttachments(ap)).toHaveLength(0);
  });

  it('handles malformed notice payloads and undisclosed format fallbacks cleanly', () => {
    expect(parseNoticePayload(null).ok).toBe(false);
    expect(parseNoticePayload({}).ok).toBe(false);
    expect(parseNoticePayload(ENDOWMENT_RECORDS[0]).ok).toBe(true);
    expect(formatDisplayDate('invalid')).toBe('Not disclosed in source');
    expect(formatDisclosedInr(null)).toBe('Not disclosed in source');
    expect(formatDisclosedInr(-5)).toBe('Not disclosed in source');
    expect(formatDisclosedInr(420000)).toContain('4,20,000');
  });
});
