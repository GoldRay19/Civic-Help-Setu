import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  INITIAL_LANDING_CENTRES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  applyStewardUpdate,
  assessRecordFreshness,
  buildPlainTextSheet,
  computeCentreSummary,
  createIssueReportDraft,
  detectStatusConflicts,
  exportCentresToCsv,
  filterLandingCentres,
  parseCentreCatalog,
  resolveColdChainDisplay,
  routeIssueReport,
} from './directoryEngine.js';
import {
  FACILITY_CATEGORIES,
  FACILITY_STATUS,
  ISSUE_CATEGORIES,
  ISSUE_ROUTING_AUTHORITY,
  STEWARD_ROLES,
  daysBetweenIsoDates,
  escapeCsvCell,
  getLocalizedTerms,
  parseCentreRecord,
  parseIsoDate,
  redactFreeTextPii,
  validateCentreRecord,
  validateMaintenanceNotice,
  validateSourceUrl,
} from './schema.js';

describe('schema parsing & validation', () => {
  it('parses valid ISO dates and rejects invalid calendar rollover dates', () => {
    expect(parseIsoDate('2026-12-27')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('27-12-2026')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
    expect(daysBetweenIsoDates('2026-11-27', '2026-12-27')).toBe(30);
    expect(daysBetweenIsoDates('2026-11-26', '2026-12-27')).toBe(31);
  });

  it('enforces HTTPS and official .gov.in / .nic.in domains', () => {
    expect(validateSourceUrl('https://fisheries.kerala.gov.in/', { requireOfficialDomain: true }).valid).toBe(true);
    expect(validateSourceUrl('https://data.nic.in/fisheries', { requireOfficialDomain: true }).valid).toBe(true);
    expect(validateSourceUrl('http://fisheries.kerala.gov.in/', { requireOfficialDomain: true }).valid).toBe(false);
    expect(validateSourceUrl('https://example.com/fisheries', { requireOfficialDomain: true }).valid).toBe(false);
    expect(validateSourceUrl('javascript:alert(1)', { requireOfficialDomain: false }).valid).toBe(false);
  });

  it('validates the entire illustrative catalog without errors', () => {
    const { valid, rejected } = parseCentreCatalog(INITIAL_LANDING_CENTRES);
    expect(rejected).toEqual([]);
    expect(valid.length).toBe(INITIAL_LANDING_CENTRES.length);
  });

  it('rejects records with missing fields, prohibited PII keys, or inverted dates', () => {
    const bad = {
      id: 'bad-1',
      name: '',
      state: 'Kerala',
      district: 'Kollam',
      jurisdiction: 'Kerala',
      responsibleAuthority: 'Kerala Fisheries',
      sourceUrl: 'http://example.com',
      publicationDate: '2026-12-20',
      lastVerifiedAt: '2026-12-10',
      aadhaar: '123456789012',
      facilities: { ice_plant: { status: 'bogus_status' } },
    };
    const res = validateCentreRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('name'))).toBe(true);
    expect(res.errors.some((e) => e.includes('sourceUrl'))).toBe(true);
    expect(res.errors.some((e) => e.includes('lastVerifiedAt cannot precede'))).toBe(true);
    expect(res.errors.some((e) => e.includes('aadhaar'))).toBe(true);
    expect(res.errors.some((e) => e.includes('Invalid status'))).toBe(true);
  });

  it('validates maintenance notices including expectedRestoration boundary', () => {
    expect(
      validateMaintenanceNotice({
        title: 'Compressor servicing',
        category: FACILITY_CATEGORIES.ICE_PLANT,
        startDate: '2026-12-18',
        expectedRestoration: '2026-12-17',
        sourceUrl: OFFICIAL_SOURCES.kerala.url,
      }).valid
    ).toBe(false);

    expect(
      validateMaintenanceNotice({
        title: 'Compressor servicing',
        category: FACILITY_CATEGORIES.ICE_PLANT,
        startDate: '2026-12-18',
        expectedRestoration: '2026-12-18',
        sourceUrl: OFFICIAL_SOURCES.kerala.url,
      }).valid
    ).toBe(true);
  });

  it('normalizes missing facility categories to unknown instead of crashing', () => {
    const { record } = parseCentreRecord({
      id: 'partial-1',
      name: 'Partial Centre',
      state: 'Goa',
      district: 'South Goa',
      jurisdiction: 'Goa',
      responsibleAuthority: 'Goa Directorate of Fisheries',
      sourceUrl: OFFICIAL_SOURCES.goa.url,
      publicationDate: '2026-12-20',
      facilities: {},
    });
    expect(record.facilities[FACILITY_CATEGORIES.ICE_PLANT].status).toBe(FACILITY_STATUS.UNKNOWN);
    expect(record.facilities[FACILITY_CATEGORIES.COLD_STORAGE].coldChainCapacityTonnes).toBeNull();
  });
});

describe('freshness, independent facility status, cold-chain gating & conflicts', () => {
  it('applies exact 30-day freshness boundary rules', () => {
    expect(assessRecordFreshness('2026-11-27', DEFAULT_REFERENCE_DATE, 30).isStale).toBe(false);
    expect(assessRecordFreshness('2026-11-26', DEFAULT_REFERENCE_DATE, 30).isStale).toBe(true);
    expect(assessRecordFreshness(null, DEFAULT_REFERENCE_DATE, 30).state).toBe('missing_verification');
    expect(assessRecordFreshness('2026-12-30', DEFAULT_REFERENCE_DATE, 30).state).toBe('future_date_check');
    expect(assessRecordFreshness('invalid', DEFAULT_REFERENCE_DATE, 30).state).toBe('invalid_date');
  });

  it('does NOT mark entire centre closed when only the ice plant is closed', () => {
    const ernakulam = parseCentreCatalog(INITIAL_LANDING_CENTRES).valid.find(
      (c) => c.id === 'flc-kl-ernakulam-demo'
    );
    const summary = computeCentreSummary(ernakulam);
    expect(summary.isWholeCentreClosed).toBe(false);
    expect(summary.overallLabel).toBe('Centre active (ice plant unavailable)');
    expect(summary.counts.closed).toBe(1);
    expect(summary.counts.open).toBeGreaterThanOrEqual(2);
  });

  it('shows cold-chain capacity ONLY when backed by current verified official data', () => {
    const catalog = parseCentreCatalog(INITIAL_LANDING_CENTRES).valid;
    const ernakulam = catalog.find((c) => c.id === 'flc-kl-ernakulam-demo');
    const tn = catalog.find((c) => c.id === 'flc-tn-ramanathapuram-demo');

    const klCold = resolveColdChainDisplay(ernakulam, DEFAULT_REFERENCE_DATE, 30);
    expect(klCold.showCapacity).toBe(true);
    expect(klCold.capacityTonnes).toBe(40);

    const tnCold = resolveColdChainDisplay(tn, DEFAULT_REFERENCE_DATE, 30);
    expect(tnCold.showCapacity).toBe(false);
    expect(tnCold.reason).toBe('not_official_backed');

    const staleCold = resolveColdChainDisplay(ernakulam, '2027-02-01', 30);
    expect(staleCold.showCapacity).toBe(false);
    expect(staleCold.reason).toBe('stale');
  });

  it('detects both external report mismatches and active maintenance vs open conflicts', () => {
    const tn = parseCentreCatalog(INITIAL_LANDING_CENTRES).valid.find(
      (c) => c.id === 'flc-tn-ramanathapuram-demo'
    );
    const conflicts = detectStatusConflicts(tn);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe('external_report_mismatch');
    expect(conflicts[0].category).toBe(FACILITY_CATEGORIES.AUCTION_HALL);

    const synthetic = {
      ...tn,
      externalStatusReports: [],
      maintenanceNotices: [
        {
          id: 'm-1',
          category: FACILITY_CATEGORIES.AUCTION_HALL,
          title: 'Floor repair',
          startDate: '2026-12-20',
          sourceUrl: OFFICIAL_SOURCES.tn.url,
        },
      ],
    };
    expect(detectStatusConflicts(synthetic)[0].type).toBe('maintenance_vs_open_status');
  });
});

describe('filtering, jurisdiction routing, PII redaction & steward workflow', () => {
  const catalog = parseCentreCatalog(INITIAL_LANDING_CENTRES).valid;

  it('excludes superseded records by default and supports multi-facet filtering', () => {
    const defaultList = filterLandingCentres(catalog, {}, DEFAULT_REFERENCE_DATE);
    expect(defaultList.some((c) => c.id === 'flc-od-gajapati-demo')).toBe(false);

    const withSuperseded = filterLandingCentres(
      catalog,
      { includeSuperseded: true },
      DEFAULT_REFERENCE_DATE
    );
    expect(withSuperseded.some((c) => c.id === 'flc-od-gajapati-demo')).toBe(true);

    const safeWater = filterLandingCentres(
      catalog,
      { onlyDrinkingWaterSafe: true },
      DEFAULT_REFERENCE_DATE
    );
    expect(safeWater.every((c) => c.facilities.drinking_water.drinkingWaterSafe === true)).toBe(true);

    const iceClosed = filterLandingCentres(
      catalog,
      { category: FACILITY_CATEGORIES.ICE_PLANT, status: FACILITY_STATUS.CLOSED },
      DEFAULT_REFERENCE_DATE
    );
    expect(iceClosed.map((c) => c.id)).toEqual(['flc-kl-ernakulam-demo']);

    const flagged = filterLandingCentres(
      catalog,
      { onlyStaleOrConflicting: true },
      DEFAULT_REFERENCE_DATE
    );
    expect(flagged.some((c) => c.id === 'flc-tn-ramanathapuram-demo')).toBe(true);
    expect(flagged.some((c) => c.id === 'flc-od-ganjam-v2-demo')).toBe(true);
  });

  it('routes sanitation/water reports to local body and ice/auction faults to fisheries dept', () => {
    const kl = catalog.find((c) => c.id === 'flc-kl-ernakulam-demo');
    expect(routeIssueReport(kl, ISSUE_CATEGORIES.SANITATION_FAILURE).routedTo).toBe(
      ISSUE_ROUTING_AUTHORITY.LOCAL_BODY
    );
    expect(routeIssueReport(kl, ISSUE_CATEGORIES.DRINKING_WATER_ISSUE).routedTo).toBe(
      ISSUE_ROUTING_AUTHORITY.LOCAL_BODY
    );
    expect(routeIssueReport(kl, ISSUE_CATEGORIES.BROKEN_ICE_MACHINE).routedTo).toBe(
      ISSUE_ROUTING_AUTHORITY.FISHERIES_DEPARTMENT
    );
    expect(routeIssueReport(kl, ISSUE_CATEGORIES.UNSAFE_AUCTION_FLOOR).routedTo).toBe(
      ISSUE_ROUTING_AUTHORITY.FISHERIES_DEPARTMENT
    );
    expect(routeIssueReport(kl, ISSUE_CATEGORIES.OTHER_FACILITY_ISSUE).routedTo).toBe(
      ISSUE_ROUTING_AUTHORITY.HARBOUR_MANAGEMENT
    );
    expect(routeIssueReport(null, ISSUE_CATEGORIES.BROKEN_ICE_MACHINE).officialUrl).toBeNull();
  });

  it('redacts PII patterns from free-text issue reports and blocks short descriptions', () => {
    const kl = catalog.find((c) => c.id === 'flc-kl-ernakulam-demo');
    expect(
      createIssueReportDraft({
        centre: kl,
        category: ISSUE_CATEGORIES.BROKEN_ICE_MACHINE,
        description: 'short',
      }).ok
    ).toBe(false);

    const draft = createIssueReportDraft({
      centre: kl,
      category: ISSUE_CATEGORIES.SANITATION_FAILURE,
      description: 'Toilet drain blocked. Call 9876543210 or mail user@example.com, id 1234 5678 9012, otp 4567.',
      nowIso: '2026-12-27T08:00:00Z',
    });
    expect(draft.ok).toBe(true);
    expect(draft.redactedCount).toBe(4);
    expect(draft.report.description).not.toContain('9876543210');
    expect(draft.report.description).not.toContain('user@example.com');
    expect(draft.report.description).not.toContain('1234 5678 9012');
    expect(draft.report.description).not.toContain('4567');
    expect(redactFreeTextPii('PAN ABCDE1234F').text).toBe('PAN [redacted-pan]');
  });

  it('enforces steward authorization, mandatory reason, official URL, and edit history', () => {
    const kl = catalog.find((c) => c.id === 'flc-kl-ernakulam-demo');

    expect(
      applyStewardUpdate({
        centre: kl,
        actorRole: STEWARD_ROLES.VIEWER,
        category: FACILITY_CATEGORIES.ICE_PLANT,
        newStatus: FACILITY_STATUS.OPEN,
        reason: 'Reopened after overhaul',
      }).ok
    ).toBe(false);

    expect(
      applyStewardUpdate({
        centre: kl,
        actorRole: STEWARD_ROLES.DATA_STEWARD,
        category: FACILITY_CATEGORIES.ICE_PLANT,
        newStatus: FACILITY_STATUS.OPEN,
        reason: 'fix',
      }).ok
    ).toBe(false);

    expect(
      applyStewardUpdate({
        centre: kl,
        actorRole: STEWARD_ROLES.DATA_STEWARD,
        category: FACILITY_CATEGORIES.ICE_PLANT,
        newStatus: FACILITY_STATUS.OPEN,
        sourceUrl: 'https://unofficial.example.com/status',
        reason: 'Verified reopening after compressor repair',
      }).ok
    ).toBe(false);

    const updated = applyStewardUpdate({
      centre: kl,
      actorRole: STEWARD_ROLES.DISTRICT_MODERATOR,
      category: FACILITY_CATEGORIES.ICE_PLANT,
      newStatus: FACILITY_STATUS.OPEN,
      verifiedDate: DEFAULT_REFERENCE_DATE,
      sourceUrl: OFFICIAL_SOURCES.kerala.url,
      reason: 'Compressor overhaul completed per district office update',
      timestampIso: '2026-12-27T10:00:00Z',
    });
    expect(updated.ok).toBe(true);
    expect(updated.centre.facilities.ice_plant.status).toBe(FACILITY_STATUS.OPEN);
    expect(updated.centre.editHistory.length).toBe(kl.editHistory.length + 1);
    expect(updated.historyEntry.previousValue).toBe(FACILITY_STATUS.CLOSED);
    expect(updated.historyEntry.newValue).toBe(FACILITY_STATUS.OPEN);
  });

  it('supports multilingual labels, plain-text sheets, and formula-safe CSV export', () => {
    expect(getLocalizedTerms('hi').icePlant).toContain('बर्फ');
    expect(getLocalizedTerms('ta').auctionHall).toContain('ஏல');
    expect(getLocalizedTerms('ml').coldStorage).toContain('കോൾഡ്');
    expect(getLocalizedTerms('bn').sanitation).toContain('স্যানিটেশন');
    expect(getLocalizedTerms('or').drinkingWater).toContain('ପାନୀୟ');
    expect(getLocalizedTerms('zz').icePlant).toBe('Ice plant');

    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+1+2')).toBe('"\'+1+2"');
    const sheet = buildPlainTextSheet(catalog[0], {
      lang: 'en',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(sheet).toContain('Ernakulam Coastal Landing Centre');
    expect(sheet).toContain('Centre active (ice plant unavailable)');
    const csv = exportCentresToCsv(catalog, DEFAULT_REFERENCE_DATE);
    expect(csv.split('\n').length).toBe(catalog.length + 1);
  });
});
