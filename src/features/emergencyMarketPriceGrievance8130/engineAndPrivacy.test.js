// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GRIEVANCE_ISSUE_TYPES,
  RECORD_CATEGORIES,
  SCHEMA_VERSION,
  SOURCE_CLASSES,
  STORAGE_KEY,
  VERIFICATION_STATUSES,
} from './schema.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  containsSensitiveData,
  containsStockPromise,
  detectAccusationLanguage,
  escapeCsvCell,
  redactFreeText,
  safeOfficialUrl,
  toPublicDirectoryRecord,
} from './privacy.js';
import {
  buildCorrectionDraft,
  buildGrievanceDraft,
  buildPublicDirectoryCsv,
  buildReportedObservationRecord,
  evaluateRecordFreshness,
  filterOfficialDirectory,
  formatTimestampIst,
  resolveGrievanceRoute,
} from './engine.js';
import { EVIDENCE_CHECKLIST_ITEMS, OFFICIAL_DIRECTORY_RECORDS } from './sources.js';
import {
  clearLocalPreferences,
  loadLocalPreferences,
  saveLocalPreferences,
} from './storage.js';

describe('Issue #8130 official catalog integrity & non-promise policy', () => {
  it('has unique IDs, official authority attribution, valid timestamps, and allowlisted HTTPS URLs', () => {
    const ids = OFFICIAL_DIRECTORY_RECORDS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const record of OFFICIAL_DIRECTORY_RECORDS) {
      expect(record.sourceClass).toBe(SOURCE_CLASSES.OFFICIAL_VERIFIED);
      expect(record.issuingAuthority.trim().length).toBeGreaterThan(5);
      expect(record.title.trim().length).toBeGreaterThan(5);
      expect(record.lastCheckedAt).toBeTruthy();
      expect(containsStockPromise(record.title)).toBe(false);
      expect(containsStockPromise(record.summary)).toBe(false);
      expect(containsSensitiveData(record.summary)).toBe(false);

      if (record.sourceUrl) {
        const safe = safeOfficialUrl(record.sourceUrl);
        expect(safe).toBe(record.sourceUrl);
        const host = new URL(safe).hostname.toLowerCase();
        expect(ALLOWED_OFFICIAL_HOSTS.has(host)).toBe(true);
      } else {
        expect(record.verificationStatus).toBe(VERIFICATION_STATUSES.UNAVAILABLE);
      }

      // Public export gate keeps every official record cleanly.
      expect(toPublicDirectoryRecord(record)).not.toBeNull();
    }
  });

  it('includes consumer helpline, Legal Metrology, price monitoring, and authorized distribution entries', () => {
    const cats = new Set(OFFICIAL_DIRECTORY_RECORDS.map((r) => r.category));
    expect(cats.has(RECORD_CATEGORIES.MARKET_CLOSURE_NOTICE)).toBe(true);
    expect(cats.has(RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION)).toBe(true);
    expect(cats.has(RECORD_CATEGORIES.OFFICIAL_PRICE_BENCHMARK)).toBe(true);
    expect(cats.has(RECORD_CATEGORIES.CONSUMER_HELPLINE)).toBe(true);
    expect(cats.has(RECORD_CATEGORIES.LEGAL_METROLOGY)).toBe(true);
    expect(cats.has(RECORD_CATEGORIES.GRIEVANCE_CHANNEL)).toBe(true);
    expect(cats.has(RECORD_CATEGORIES.STATUTORY_FRAMEWORK)).toBe(true);
  });
});

describe('Issue #8130 URL allowlist, PII redaction, accusation checks & CSV safety', () => {
  it('blocks insecure, spoofed, credentialed, and non-allowlisted URLs', () => {
    expect(safeOfficialUrl('https://consumerhelpline.gov.in/')).toBe('https://consumerhelpline.gov.in/');
    expect(safeOfficialUrl('http://consumerhelpline.gov.in/')).toBe('');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://consumerhelpline.gov.in.evil.com/')).toBe('');
    expect(safeOfficialUrl('https://user:pass@consumerhelpline.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://consumerhelpline.gov.in:8443/')).toBe('');
    expect(safeOfficialUrl('https://example.org/')).toBe('');
  });

  it('redacts PII, credentials, UPI, IFSC, reference IDs, and labeled names', () => {
    const raw =
      'Owner Ramesh Kumar asked OTP: 482910 call +91 9876543210 email test@example.org pay shop@okaxis IFSC SBIN0001234 bill no 99887766 Aadhaar 1234 5678 9012';
    const cleaned = redactFreeText(raw);
    expect(cleaned).not.toContain('Ramesh Kumar');
    expect(cleaned).not.toContain('482910');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('test@example.org');
    expect(cleaned).not.toContain('shop@okaxis');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('99887766');
    expect(cleaned).not.toContain('1234 5678 9012');
  });

  it('flags accusatory / defamatory terms and neutralizes CSV formula injection', () => {
    const check = detectAccusationLanguage('This shop is a scammer and hoarder running a black market.');
    expect(check.hasAccusationRisk).toBe(true);
    expect(check.flaggedTerms).toEqual(expect.arrayContaining(['scammer', 'hoarder', 'black market']));

    const neutral = detectAccusationLanguage('Packaged milk sold at INR 62; printed MRP is INR 54.');
    expect(neutral.hasAccusationRisk).toBe(false);

    expect(escapeCsvCell('=HYPERLINK("http://evil.test")')).toBe('"\'=HYPERLINK(""http://evil.test"")"');
    expect(escapeCsvCell(' +SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('@cmd')).toBe('"\'@cmd"');
  });
});

describe('Issue #8130 freshness, strict separation, routing & drafts', () => {
  it('formats IST timestamps and classifies freshness thresholds accurately', () => {
    expect(formatTimestampIst('2026-12-30T16:55:00+05:30')).toBe('2026-12-30 16:55 IST');
    expect(formatTimestampIst(null)).toBe('Not pinned');

    const closure = {
      category: RECORD_CATEGORIES.MARKET_CLOSURE_NOTICE,
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      lastCheckedAt: '2026-12-30T16:55:00+05:30',
    };
    expect(evaluateRecordFreshness(closure, '2026-12-30T16:55:00+05:30').status).toBe('fresh');
    expect(evaluateRecordFreshness(closure, '2027-01-08T16:55:00+05:30').status).toBe('aging');
    expect(evaluateRecordFreshness(closure, '2027-01-20T16:55:00+05:30').status).toBe('stale');
    expect(evaluateRecordFreshness(closure, '2026-12-01T16:55:00+05:30').status).toBe('future_dated');
    expect(
      evaluateRecordFreshness(
        { ...closure, verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE },
        '2026-12-30T16:55:00+05:30'
      ).status
    ).toBe('unavailable');
    expect(
      evaluateRecordFreshness({ ...closure, lastCheckedAt: null }, '2026-12-30T16:55:00+05:30').status
    ).toBe('missing');
  });

  it('strictly separates unverified resident-reported prices from official directory & public CSV', () => {
    const built = buildReportedObservationRecord({
      stateCode: 'MH',
      itemGroup: 'foodgrains',
      itemName: 'Toor dal',
      unitLabel: '1 kg',
      observedPriceInr: '185',
      printedMrpInr: '160',
      observedAt: '2026-12-30',
      generalArea: 'Ward 4 market',
      availabilityStatus: 'limited_items',
      notes: 'Owner Ramesh Kumar asked ₹185, scam!',
    });

    expect(built.ok).toBe(true);
    expect(built.record.sourceClass).toBe(SOURCE_CLASSES.RESIDENT_REPORTED_UNVERIFIED);
    expect(built.record.isPublicView).toBe(false);
    expect(built.record.publishedToDirectory).toBe(false);
    expect(built.record.notes).not.toContain('Ramesh Kumar');
    expect(built.record.hasAccusationRisk).toBe(true);
    expect(built.record.priceDeltaNote).toContain('25.00 above');

    // Public gate & official filter MUST reject resident-reported record.
    expect(toPublicDirectoryRecord(built.record)).toBeNull();
    const mixed = [...OFFICIAL_DIRECTORY_RECORDS, built.record];
    const filtered = filterOfficialDirectory(mixed, { stateCode: 'MH' });
    expect(filtered.some((r) => r.id === built.record.id)).toBe(false);

    const exported = buildPublicDirectoryCsv(mixed);
    expect(exported.rowCount).toBe(OFFICIAL_DIRECTORY_RECORDS.length);
    expect(exported.excludedCount).toBe(1);
    expect(exported.csv).not.toContain(built.record.id);
    expect(exported.csv).not.toContain('Toor dal');
  });

  it('surfaces honest unavailable Legal Metrology gap for states without verified standalone URL', () => {
    const upLm = filterOfficialDirectory(OFFICIAL_DIRECTORY_RECORDS, {
      stateCode: 'UP',
      categories: [RECORD_CATEGORIES.LEGAL_METROLOGY],
    });
    expect(upLm.some((r) => r.id === 'state-lm-gap-unverified')).toBe(true);

    const mhLm = filterOfficialDirectory(OFFICIAL_DIRECTORY_RECORDS, {
      stateCode: 'MH',
      categories: [RECORD_CATEGORIES.LEGAL_METROLOGY],
    });
    expect(mhLm.some((r) => r.id === 'mh-legal-metrology')).toBe(true);
    expect(mhLm.some((r) => r.id === 'state-lm-gap-unverified')).toBe(false);
  });

  it('routes every grievance category to valid official channels and builds redacted drafts', () => {
    for (const issue of GRIEVANCE_ISSUE_TYPES) {
      const route = resolveGrievanceRoute(issue.id, 'DL');
      expect(route.channels.length).toBeGreaterThanOrEqual(2);
    }

    const medRoute = resolveGrievanceRoute('medicine_overcharge', 'MH');
    expect(medRoute.channels.some((c) => c.id === 'nat-nppa-medicine-ceilings')).toBe(true);

    const draft = buildGrievanceDraft({
      issueType: 'mrp_overcharge',
      stateCode: 'MH',
      incidentDate: '2026-12-30',
      generalLocality: 'Ward 8 Market',
      factualSummary: 'Shop charged INR 40 for water bottle marked INR 20. Call 9876543210; total cheat.',
      receiptAvailable: true,
      photoEvidenceAvailable: false,
    });
    expect(draft.ok).toBe(true);
    expect(draft.isPublicView).toBe(false);
    expect(draft.draftText).not.toContain('9876543210');
    expect(draft.accusationCheck.hasAccusationRisk).toBe(true);
    expect(draft.draftText).toContain('REVIEW WARNING');

    const badCorr = buildCorrectionDraft({
      sourceId: 'nat-nch-consumer-helpline',
      issueType: 'broken_url',
      observedDate: '2026-12-30',
      suggestedOfficialUrl: 'https://unofficial.example.com/',
      detail: 'Link redirected elsewhere.',
    });
    expect(badCorr.ok).toBe(false);
  });
});

describe('Issue #8130 consent-gated browser storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stays memory-only by default and only persists allowlisted fields with consent', () => {
    expect(loadLocalPreferences().status).toBe('memory_only');
    saveLocalPreferences({
      consentToStoreLocally: false,
      selectedState: 'MH',
      checkedChecklistIds: [EVIDENCE_CHECKLIST_ITEMS[0].id],
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    saveLocalPreferences({
      consentToStoreLocally: true,
      selectedState: 'KL',
      checkedChecklistIds: [EVIDENCE_CHECKLIST_ITEMS[0].id, 'unknown-id'],
      notes: 'must never be saved',
      reportedNotes: [{ itemName: 'onion' }],
    });
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(stored).toEqual({
      schemaVersion: SCHEMA_VERSION,
      consentToStoreLocally: true,
      selectedState: 'KL',
      checkedChecklistIds: [EVIDENCE_CHECKLIST_ITEMS[0].id],
    });

    clearLocalPreferences();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers gracefully from corrupt JSON and blocked storage', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-json');
    const recovered = loadLocalPreferences();
    expect(recovered.status).toBe('recovered');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const quota = saveLocalPreferences({
      consentToStoreLocally: true,
      selectedState: 'MH',
      checkedChecklistIds: [],
    });
    expect(quota.saved).toBe(false);
    expect(quota.status).toBe('quota_or_blocked');
  });
});
