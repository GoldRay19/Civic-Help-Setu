import { describe, expect, it } from 'vitest';
import {
  ADVISORY_GLOSSARY,
  AUTHORITATIVE_UPDATE_STEPS,
  COMPLAINT_PROCEDURES,
  ILLUSTRATIVE_ADVISORIES,
  OFFICIAL_SOURCES,
  PUBLIC_LAB_PATHWAYS,
  STATE_AUTHORITIES,
} from './catalog.js';
import {
  buildAdvisoryCsv,
  buildDiscrepancyReport,
  checkUnsupportedHealthOrTreatmentAdvice,
  detectAdvisoryConflicts,
  evaluateAdvisoryStatus,
  evaluateSourceFreshness,
  filterAdvisories,
  filterSources,
  resolveJurisdictionContacts,
} from './engine.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  detectSensitivePatterns,
  neutralizeCsvCell,
  redactWaterAdvisoryText,
  safeOfficialHttpsUrl,
  safeShareableOfficialUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  daysBetweenIsoDates,
  isValidIsoDate,
  isValidIsoTimestamp,
  validateAdvisoryRecord,
  validateDiscrepancyDraft,
  validateSourceRecord,
} from './schema.js';

describe('schema validation and date/timestamp integrity', () => {
  it('validates all catalogued OFFICIAL_SOURCES and ILLUSTRATIVE_ADVISORIES cleanly', () => {
    for (const source of OFFICIAL_SOURCES) {
      expect(validateSourceRecord(source), source.id).toEqual([]);
    }
    for (const advisory of ILLUSTRATIVE_ADVISORIES) {
      expect(validateAdvisoryRecord(advisory), advisory.id).toEqual([]);
    }
  });

  it('rejects malformed dates, impossible calendar dates, and timestamps without timezone', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoTimestamp('2026-12-28T09:30:00+05:30')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-28T09:30:00Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-28T09:30:00')).toBe(false);
    expect(isValidIsoTimestamp('2026-02-30T09:30:00Z')).toBe(false);
    expect(daysBetweenIsoDates('2026-04-02', '2026-12-30')).toBe(272);
  });

  it('rejects withdrawn advisories without withdrawalReason and inverted timestamps', () => {
    const errors = validateAdvisoryRecord({
      id: 'adv-bad',
      title: 'Test',
      issuingAuthority: 'Auth',
      jurisdiction: 'Area',
      jurisdictionKey: 'area-1',
      dataKind: 'illustrative_scenario',
      revisionStatus: 'withdrawn',
      advisoryCategory: 'do_not_use_notice',
      revisionLabel: 'Withdrawn',
      publishedAt: '2026-12-20T10:00:00Z',
      updatedAt: '2026-12-19T10:00:00Z',
      lastVerifiedDate: '2026-12-20',
      withdrawalReason: '',
      sourceUrl: 'http://insecure.example.com/',
    });
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects source records with publishedDate later than lastVerifiedDate', () => {
    const errors = validateSourceRecord({
      id: 'src-bad-dates',
      title: 'Bad dates',
      authority: 'Test',
      jurisdiction: 'India',
      tier: 'national',
      dataStatus: 'verified',
      dataKind: 'official_reference',
      publishedDate: '2026-12-31',
      lastVerifiedDate: '2026-12-29',
      url: 'https://standards.bis.gov.in/',
    });
    expect(errors.some((e) => e.includes('publishedDate cannot be later'))).toBe(true);
  });
});

describe('unsupported health and water-treatment instruction guard', () => {
  it('confirms catalog guidance text contains zero unsupported treatment or medical advice', () => {
    const texts = [
      ...AUTHORITATIVE_UPDATE_STEPS.map((s) => `${s.title} ${s.detail}`),
      ...ADVISORY_GLOSSARY.map((g) => `${g.term} ${g.definition}`),
      ...COMPLAINT_PROCEDURES.map((c) => `${c.when} ${c.action}`),
      ...PUBLIC_LAB_PATHWAYS.map((p) => `${p.title} ${p.howToVerify}`),
      ...ILLUSTRATIVE_ADVISORIES.map((a) => `${a.summary} ${a.uncertaintyNote} ${a.officialActionNote}`),
    ];
    for (const snippet of texts) {
      const check = checkUnsupportedHealthOrTreatmentAdvice(snippet);
      expect(check.flagged, snippet).toBe(false);
    }
  });

  it('flags DIY bleach dosing, prescribed boiling minutes, filter guarantees, and medical directives', () => {
    expect(checkUnsupportedHealthOrTreatmentAdvice('Add 8 drops of bleach per litre').flagged).toBe(true);
    expect(checkUnsupportedHealthOrTreatmentAdvice('Boil the water for at least 5 minutes').flagged).toBe(true);
    expect(checkUnsupportedHealthOrTreatmentAdvice('RO makes it 100% safe to drink').flagged).toBe(true);
    expect(checkUnsupportedHealthOrTreatmentAdvice('Take antibiotics if you feel sick').flagged).toBe(true);
    expect(checkUnsupportedHealthOrTreatmentAdvice('Water is confirmed safe to drink').flagged).toBe(true);
  });
});

describe('source freshness and URL security', () => {
  it('marks verified, review_soon, stale, unavailable, future_date, and invalid_date correctly', () => {
    const base = {
      id: 's1',
      title: 'Test',
      authority: 'BIS',
      jurisdiction: 'India',
      url: 'https://standards.bis.gov.in/',
      publishedDate: null,
      dataStatus: 'verified',
    };
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-12-20' }, DEFAULT_REFERENCE_DATE).status).toBe('verified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-08-15' }, DEFAULT_REFERENCE_DATE).status).toBe('review_soon');
    const stale = evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-04-02' }, DEFAULT_REFERENCE_DATE);
    expect(stale.status).toBe('stale');
    expect(stale.allowLink).toBe(true);
    expect(stale.needsVerification).toBe(true);

    const future = evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-01-10' }, DEFAULT_REFERENCE_DATE);
    expect(future.status).toBe('future_date');
    expect(future.allowLink).toBe(false);

    const invalid = evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-02-30' }, DEFAULT_REFERENCE_DATE);
    expect(invalid.status).toBe('invalid_date');
    expect(invalid.allowLink).toBe(false);

    const unavailable = evaluateSourceFreshness({ ...base, dataStatus: 'unavailable', url: null }, DEFAULT_REFERENCE_DATE);
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.allowLink).toBe(false);
  });

  it('rejects non-HTTPS, credentialed, javascript:, and non-allowlisted hosts', () => {
    expect(safeOfficialHttpsUrl('http://standards.bis.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBe('');
    expect(safeOfficialHttpsUrl('javascript:alert(1)', ALLOWED_OFFICIAL_HOSTS)).toBe('');
    expect(safeOfficialHttpsUrl('https://user:pass@standards.bis.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBe('');
    expect(safeOfficialHttpsUrl('https://evil.example.org/water', ALLOWED_OFFICIAL_HOSTS)).toBe('');
    expect(safeOfficialHttpsUrl('https://standards.bis.gov.in./', ALLOWED_OFFICIAL_HOSTS)).toBe('');
    expect(
      safeShareableOfficialUrl(
        'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2198887&lang=1&utm_source=test#top',
        ALLOWED_OFFICIAL_HOSTS,
      ),
    ).toBe('https://www.pib.gov.in/PressReleasePage.aspx?PRID=2198887&lang=1');
  });
});

describe('conflicting advisories, missing locality data, and withdrawn notices', () => {
  it('detects both explicit conflict groups and automatic incompatible-category conflicts without picking a winner', () => {
    const groups = detectAdvisoryConflicts(ILLUSTRATIVE_ADVISORIES);
    expect(groups.length).toBeGreaterThanOrEqual(1);
    const rjGroup = groups.find((g) => g.jurisdictionKey === 'demo-rj-block-c');
    expect(rjGroup.advisoryIds).toContain('adv-demo-conflict-a');
    expect(rjGroup.advisoryIds).toContain('adv-demo-conflict-b');

    const autoConflict = detectAdvisoryConflicts([
      {
        id: 'auto-1',
        jurisdiction: 'Test City',
        jurisdictionKey: 'test-city-w1',
        revisionStatus: 'active',
        advisoryCategory: 'boil_water_notice',
      },
      {
        id: 'auto-2',
        jurisdiction: 'Test City',
        jurisdictionKey: 'test-city-w1',
        revisionStatus: 'active',
        advisoryCategory: 'all_clear_lifting',
      },
    ]);
    expect(autoConflict).toHaveLength(1);
    expect(autoConflict[0].advisoryIds).toEqual(['auto-1', 'auto-2']);
  });

  it('flags missing locality boundary and missing publication time honestly', () => {
    const missing = ILLUSTRATIVE_ADVISORIES.find((a) => a.id === 'adv-demo-missing-locality');
    const ev = evaluateAdvisoryStatus(missing, ILLUSTRATIVE_ADVISORIES, DEFAULT_REFERENCE_DATE);
    expect(ev.effectiveStatus).toBe('missing_locality');
    expect(ev.isMissingLocality).toBe(true);
    expect(ev.hasValidPublicationTime).toBe(false);
    expect(ev.flags).toContain('missing_publication_time');
  });

  it('keeps withdrawn notices visible by default and allows optional hiding', () => {
    const withdrawnIncluded = filterAdvisories(ILLUSTRATIVE_ADVISORIES, {
      includeWithdrawn: true,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(withdrawnIncluded.some((a) => a.id === 'adv-demo-withdrawn')).toBe(true);

    const withdrawnExcluded = filterAdvisories(ILLUSTRATIVE_ADVISORIES, {
      includeWithdrawn: false,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(withdrawnExcluded.some((a) => a.id === 'adv-demo-withdrawn')).toBe(false);
  });

  it('withholds source link for unavailable advisory source', () => {
    const unavailable = ILLUSTRATIVE_ADVISORIES.find((a) => a.id === 'adv-demo-unavailable');
    const ev = evaluateAdvisoryStatus(unavailable, ILLUSTRATIVE_ADVISORIES, DEFAULT_REFERENCE_DATE);
    expect(ev.effectiveStatus).toBe('unavailable');
    expect(ev.isSourceUnavailable).toBe(true);
    expect(ev.allowSourceLink).toBe(false);
    expect(ev.safeUrl).toBe('');
  });

  it('does not treat a withdrawn record as conflicting with a later active notice', () => {
    const groups = detectAdvisoryConflicts([
      {
        id: 'w-old',
        jurisdiction: 'Zone X',
        jurisdictionKey: 'zone-x',
        revisionStatus: 'withdrawn',
        advisoryCategory: 'do_not_drink_notice',
      },
      {
        id: 'w-new',
        jurisdiction: 'Zone X',
        jurisdictionKey: 'zone-x',
        revisionStatus: 'active',
        advisoryCategory: 'all_clear_lifting',
      },
    ]);
    expect(groups).toHaveLength(0);
  });
});

describe('jurisdiction-scoped authority routing', () => {
  it('shows DJB/BMC 1916 helpline ONLY after boundary confirmation and not for rural settings', () => {
    const unconfirmed = resolveJurisdictionContacts({
      stateId: 'delhi',
      supplySetting: 'urban_piped',
      confirmedLocalBoundary: false,
      authorities: STATE_AUTHORITIES,
      sources: OFFICIAL_SOURCES,
    });
    expect(unconfirmed.showMunicipalHelpline).toBe(false);

    const confirmed = resolveJurisdictionContacts({
      stateId: 'delhi',
      supplySetting: 'urban_piped',
      confirmedLocalBoundary: true,
      authorities: STATE_AUTHORITIES,
      sources: OFFICIAL_SOURCES,
    });
    expect(confirmed.showMunicipalHelpline).toBe(true);
    expect(confirmed.helplineDisplay).toContain('1916');

    const rural = resolveJurisdictionContacts({
      stateId: 'maharashtra',
      supplySetting: 'rural_jjm',
      confirmedLocalBoundary: true,
      authorities: STATE_AUTHORITIES,
      sources: OFFICIAL_SOURCES,
    });
    expect(rural.showMunicipalHelpline).toBe(false);
    expect(rural.primarySources.some((s) => s.id === 'src-jjm-wqmis-reports')).toBe(true);
  });

  it('returns unavailable status for unlisted states without substituting another board', () => {
    const unlisted = resolveJurisdictionContacts({
      stateId: 'other',
      supplySetting: 'urban_piped',
      confirmedLocalBoundary: false,
      authorities: STATE_AUTHORITIES,
      sources: OFFICIAL_SOURCES,
    });
    expect(unlisted.routingStatus).toBe('unavailable');
    expect(unlisted.showMunicipalHelpline).toBe(false);
    expect(unlisted.primarySources.some((s) => s.id === 'src-india-gov')).toBe(true);
  });

  it('marks Uttar Pradesh routing as stale because src-upjn-stale exceeds 180 days', () => {
    const up = resolveJurisdictionContacts({
      stateId: 'uttar_pradesh',
      supplySetting: 'urban_piped',
      confirmedLocalBoundary: false,
      authorities: STATE_AUTHORITIES,
      sources: OFFICIAL_SOURCES,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(up.routingStatus).toBe('stale');
  });
});

describe('privacy redaction, CSV safety, and discrepancy drafts', () => {
  it('redacts personal identifiers, utility/sample IDs, secrets, and house numbers', () => {
    const raw =
      'Call +91 98765 43210 or mail user@example.org. Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC HDFC0001234, UPI test@okaxis, CMP-12345, OTP 987654, Flat No. 14B, 28.6139, 77.2090';
    const warnings = detectSensitivePatterns(raw);
    expect(warnings.length).toBeGreaterThanOrEqual(7);

    const redacted = redactWaterAdvisoryText(raw);
    expect(redacted).not.toContain('98765');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('HDFC0001234');
    expect(redacted).not.toContain('test@okaxis');
    expect(redacted).not.toContain('CMP-12345');
    expect(redacted).not.toContain('987654');
    expect(redacted).not.toContain('14B');
  });

  it('neutralizes CSV formula injection in advisory exports', () => {
    expect(neutralizeCsvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(neutralizeCsvCell('  +1+1')).toBe('"\'+1+1"');
    expect(neutralizeCsvCell('-cmd|calc')).toBe('"\'-cmd|calc"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    const csv = buildAdvisoryCsv(
      [
        {
          ...ILLUSTRATIVE_ADVISORIES[0],
          title: '=SUM(A1:A2)',
        },
      ],
      DEFAULT_REFERENCE_DATE,
    );
    expect(csv).toContain('"\'=SUM(A1:A2)"');
  });

  it('validates and builds redacted discrepancy reports while withholding non-allowlisted URLs', () => {
    expect(validateDiscrepancyDraft({ targetId: '', reason: 'bad', details: 'short' }).valid).toBe(false);

    const result = buildDiscrepancyReport(
      {
        targetId: 'src-upjn-stale',
        reason: 'outdated_source',
        jurisdictionNote: 'Lucknow district, House No. 12A',
        officialReferenceUrl: 'https://unofficial-blog.example.com/water?token=abc',
        details: 'Portal link seems stale. Reach me at 9876543210 or boil the water for 10 minutes.',
        noPersonalDataConfirmed: true,
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(result.ok).toBe(true);
    expect(result.payload.submittedExternally).toBe(false);
    expect(result.payload.officialReferenceUrl).toBeNull();
    expect(result.payload.referenceUrlStatus).toBe('withheld_non_allowlisted_host');
    expect(result.reportText).not.toContain('9876543210');
    expect(result.reportText).not.toContain('12A');
    expect(result.unsupportedAdviceWarnings.length).toBeGreaterThan(0);
  });

  it('filters sources accurately by freshness and category', () => {
    const staleOnly = filterSources(OFFICIAL_SOURCES, { freshnessFilter: 'stale' });
    expect(staleOnly.some((s) => s.id === 'src-upjn-stale')).toBe(true);
    const unavailableOnly = filterSources(OFFICIAL_SOURCES, { freshnessFilter: 'unavailable' });
    expect(unavailableOnly.some((s) => s.id === 'src-unavailable-legacy-feed')).toBe(true);
  });
});
