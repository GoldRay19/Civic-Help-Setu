import { describe, expect, it } from 'vitest';
import {
  CAMP_SCHEDULE_RECORDS,
  GUIDE_METADATA,
  INSTRUMENT_CLASSES,
  PREPARATION_CHECKLIST_ITEMS,
  STATE_JURISDICTIONS,
} from './data';
import {
  buildConsumerObservationNote,
  buildPrintableChecklistText,
  daysBetweenIsoDates,
  detectAccusatoryLanguage,
  detectSensitiveData,
  evaluateStaleness,
  filterCampRecords,
  filterInstrumentClasses,
  isSafeHttpUrl,
  parseCampRecord,
  parseIsoDate,
  validateCertificateReference,
} from './engine';

describe('parseIsoDate & daysBetweenIsoDates', () => {
  it('accepts valid ISO calendar dates and rejects impossible dates', () => {
    expect(parseIsoDate('2026-12-26')).not.toBeNull();
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2026-02-29')).toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('computes exact signed whole-day differences across boundaries', () => {
    expect(daysBetweenIsoDates('2026-12-26', '2026-12-26')).toBe(0);
    expect(daysBetweenIsoDates('2026-12-26', '2027-01-25')).toBe(30);
    expect(daysBetweenIsoDates('2026-12-26', '2026-12-25')).toBe(-1);
    expect(daysBetweenIsoDates('invalid', '2026-12-26')).toBeNull();
  });
});

describe('isSafeHttpUrl', () => {
  it('allows only http and https URLs', () => {
    expect(isSafeHttpUrl('https://emaap.gov.in')).toBe(true);
    expect(isSafeHttpUrl('http://consumeraffairs.gov.in')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,hi')).toBe(false);
    expect(isSafeHttpUrl('not-a-url')).toBe(false);
  });
});

describe('evaluateStaleness', () => {
  it('treats 90 days as fresh and 91 days as stale', () => {
    const fresh = evaluateStaleness('2026-09-27', '2026-12-26', 90);
    expect(fresh.isStale).toBe(false);
    expect(fresh.daysSinceVerified).toBe(90);

    const stale = evaluateStaleness('2026-09-26', '2026-12-26', 90);
    expect(stale.isStale).toBe(true);
    expect(stale.daysSinceVerified).toBe(91);
  });

  it('flags missing or invalid dates as stale and future dates carefully', () => {
    expect(evaluateStaleness(null, '2026-12-26', 90).isStale).toBe(true);
    expect(evaluateStaleness('2026-13-01', '2026-12-26', 90).isStale).toBe(true);
    const future = evaluateStaleness('2027-01-05', '2026-12-26', 90);
    expect(future.isStale).toBe(false);
    expect(future.tone).toBe('info');
  });
});

describe('parseCampRecord', () => {
  it('returns null for non-objects and flags unsafe URLs, unknown statuses, and dangling supersedes', () => {
    expect(parseCampRecord(null)).toBeNull();
    const parsed = parseCampRecord(
      {
        id: 'bad-01',
        title: 'Bad test entry',
        stateCode: 'mh',
        campDate: '2026-02-30',
        status: 'mystery',
        officialSourceUrl: 'javascript:void(0)',
        supersededById: 'missing-id',
        lastVerifiedDate: '2026-01-01',
        changeHistory: [
          { revision: 2, eventType: 'amended', date: '2026-01-02', summary: 'Second' },
          { revision: 1, eventType: 'published', date: '2026-01-01', summary: 'First' },
        ],
      },
      { referenceDate: '2026-12-26', staleAfterDays: 90, allIds: new Set(['bad-01']) },
    );

    expect(parsed.stateCode).toBe('MH');
    expect(parsed.campDate).toBeNull();
    expect(parsed.officialSourceUrl).toBeNull();
    expect(parsed.hasDanglingSupersede).toBe(true);
    expect(parsed.hasConflictWarning).toBe(true);
    expect(parsed.isStale).toBe(true);
    expect(parsed.validationErrors.length).toBeGreaterThanOrEqual(3);
    expect(parsed.changeHistory.map((h) => h.revision)).toEqual([1, 2]);
  });

  it('parses the bundled educational camp dataset cleanly with valid supersede references', () => {
    const ids = new Set(CAMP_SCHEDULE_RECORDS.map((r) => r.id));
    const parsed = CAMP_SCHEDULE_RECORDS.map((r) =>
      parseCampRecord(r, {
        referenceDate: GUIDE_METADATA.referenceDate,
        staleAfterDays: GUIDE_METADATA.staleAfterDays,
        allIds: ids,
      }),
    );

    expect(parsed.every((r) => r.contentClass === 'educational-example')).toBe(true);
    expect(parsed.every((r) => r.isLiveOfficialRecord === false)).toBe(true);
    expect(parsed.every((r) => r.validationErrors.length === 0)).toBe(true);
    expect(parsed.every((r) => r.hasDanglingSupersede === false)).toBe(true);
    expect(parsed.some((r) => r.status === 'amended')).toBe(true);
    expect(parsed.some((r) => r.status === 'superseded')).toBe(true);
    expect(parsed.some((r) => r.status === 'cancelled')).toBe(true);
    expect(parsed.some((r) => r.isStale)).toBe(true);
  });
});

describe('filterCampRecords & filterInstrumentClasses', () => {
  const ids = new Set(CAMP_SCHEDULE_RECORDS.map((r) => r.id));
  const parsed = CAMP_SCHEDULE_RECORDS.map((r) =>
    parseCampRecord(r, {
      referenceDate: '2026-12-26',
      staleAfterDays: 90,
      allIds: ids,
    }),
  );

  it('filters by state, status, instrument class, date window, and visibility flags', () => {
    expect(filterCampRecords(parsed, { stateCode: 'MH' }).length).toBe(2);
    expect(filterCampRecords(parsed, { status: 'cancelled' }).map((r) => r.id)).toEqual([
      'ex-tn-madurai-01',
    ]);
    expect(
      filterCampRecords(parsed, {
        includeCancelled: false,
        includeSuperseded: false,
        includeStale: false,
      }).every((r) => r.status !== 'cancelled' && r.status !== 'superseded' && !r.isStale),
    ).toBe(true);
    expect(
      filterCampRecords(parsed, { instrumentClassId: 'capacity-and-dispensing' }).map((r) => r.id),
    ).toEqual(['ex-dl-central-02']);
    expect(
      filterCampRecords(parsed, { dateWindow: 'past' }).map((r) => r.id),
    ).toEqual(['ex-ka-stale-01']);
    expect(
      filterCampRecords(parsed, { query: 'nashik' }).map((r) => r.id),
    ).toEqual(['ex-mh-nashik-01']);
  });

  it('separates verified legal instrument classes from educational examples', () => {
    const verifiedOnly = filterInstrumentClasses(INSTRUMENT_CLASSES, { verifiedOnly: true });
    expect(verifiedOnly.every((i) => i.contentClass === 'verified-legal-requirement')).toBe(true);
    expect(verifiedOnly.length).toBeLessThan(INSTRUMENT_CLASSES.length);

    const search = filterInstrumentClasses(INSTRUMENT_CLASSES, { query: 'weighbridge' });
    expect(search.length).toBe(1);
    expect(search[0].id).toBe('platform-and-weighbridge');
  });
});

describe('detectSensitiveData & detectAccusatoryLanguage', () => {
  it('flags emails, phones, Aadhaar, PAN, GSTIN, IFSC, bank accounts, OTPs, and self-names', () => {
    expect(detectSensitiveData('contact test@example.com').map((f) => f.id)).toContain('email');
    expect(detectSensitiveData('call 9876543210').map((f) => f.id)).toContain('phone');
    expect(detectSensitiveData('1234 5678 9012').map((f) => f.id)).toContain('aadhaar');
    expect(detectSensitiveData('ABCDE1234F').map((f) => f.id)).toContain('pan');
    expect(detectSensitiveData('27ABCDE1234F1Z5').map((f) => f.id)).toContain('gstin');
    expect(detectSensitiveData('HDFC0001234').map((f) => f.id)).toContain('ifsc');
    expect(detectSensitiveData('OTP: 482910').map((f) => f.id)).toContain('otp');
    expect(detectSensitiveData('Public retail market counter').length).toBe(0);
  });

  it('flags accusatory language and suggests neutral phrasing', () => {
    const hits = detectAccusatoryLanguage('The shopkeeper committed fraud with a tampered scale');
    expect(hits.map((h) => h.term)).toEqual(['fraud', 'tampered']);
    expect(detectAccusatoryLanguage('Display was turned away from buyer').length).toBe(0);
  });
});

describe('validateCertificateReference', () => {
  const mh = STATE_JURISDICTIONS.find((s) => s.stateCode === 'MH');
  const ka = STATE_JURISDICTIONS.find((s) => s.stateCode === 'KA');

  it('gates official lookup links strictly by state availability and never claims live validity', () => {
    const mhResult = validateCertificateReference('LM/MH/2026/001', mh, 'lmpc-registration');
    expect(mhResult.ok).toBe(true);
    expect(mhResult.stateLookupAvailable).toBe(true);
    expect(mhResult.officialPortalUrl).toBe('https://www.vaidhmapan.maharashtra.gov.in');
    expect(mhResult.disclaimer).toContain('does NOT query government databases');

    const kaResult = validateCertificateReference('IND/09/26/123', ka, 'model-approval');
    expect(kaResult.ok).toBe(true);
    expect(kaResult.stateLookupAvailable).toBe(false);
    expect(kaResult.officialPortalUrl).toBe('https://emaap.gov.in');
  });

  it('rejects empty, overly short, invalid-char, and PII-containing references', () => {
    expect(validateCertificateReference('', mh).code).toBe('empty');
    expect(validateCertificateReference('ab', mh).code).toBe('length');
    expect(validateCertificateReference('9876543210', mh).code).toBe('pii');
    expect(validateCertificateReference('REF<script>', mh).code).toBe('characters');
  });
});

describe('buildPrintableChecklistText & buildConsumerObservationNote', () => {
  const mh = STATE_JURISDICTIONS.find((s) => s.stateCode === 'MH');

  it('generates printable checklist text marking ticked items and legal vs example labels', () => {
    const text = buildPrintableChecklistText({
      stateProfile: mh,
      instrumentClassName: 'Electronic Retail Counter Scale',
      items: PREPARATION_CHECKLIST_ITEMS.slice(0, 2),
      checkedIds: { [PREPARATION_CHECKLIST_ITEMS[0].id]: true },
      referenceDate: '2026-12-26',
    });
    expect(text).toContain('Jurisdiction: Maharashtra');
    expect(text).toContain('[x]');
    expect(text).toContain('[ ]');
    expect(text).toContain('not submitted to any authority');
  });

  it('blocks future dates, missing fields, and PII in consumer observation notes', () => {
    const bad = buildConsumerObservationNote({
      issueType: 'short-measure',
      stateProfile: mh,
      observationDate: '2027-01-01',
      referenceDate: '2026-12-26',
      locationSummary: 'A',
      details: 'short 9876543210',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const good = buildConsumerObservationNote({
      issueType: 'packaged-commodity',
      stateProfile: mh,
      observationDate: '2026-12-25',
      referenceDate: '2026-12-26',
      locationSummary: 'Municipal vegetable market lane',
      missingDeclarations: ['Net quantity in standard metric units (weight, volume, or count)'],
      details: 'Pre-packed spice packet had no visible net weight declaration on the front label.',
    });
    expect(good.ok).toBe(true);
    expect(good.note).toContain('1915');
    expect(good.note).toContain('Net quantity');
    expect(good.note).toContain('has not been filed');
  });
});
