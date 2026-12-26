import { describe, expect, it } from 'vitest';
import {
  CATCHMENT_RECORDS,
  INITIAL_AUDIT_LOG_SEED,
  INITIAL_BLOCKED_DRAIN_REPORTS,
  MAINTENANCE_PACKAGES,
  OFFICIAL_SOURCES,
  PACKAGE_STATUS,
  SOURCE_STATUS,
  WORKSPACE_STATES,
  appendAuditEntry,
  buildAuditChain,
  createAnonymousBlockedDrainReport,
  daysBetweenIsoDates,
  detectProhibitedReporterPII,
  evaluateDocumentationFlags,
  evaluatePackageMeasurements,
  evaluateRecordFreshness,
  exportChecklistMarkdown,
  filterMaintenancePackages,
  formatQuantityWithUnit,
  groupBlockedDrainReports,
  loadDrainageWorkspaceData,
  normalizeDrainSegmentKey,
  parseIsoDate,
  summarizeCatchmentPackages,
  validateOfficialSourceUrl,
  verifyAuditChain,
} from './drainageCatchmentAuditService.js';
import {
  DRAINAGE_STORAGE_KEY,
  clearDrainageAuditState,
  loadDrainageAuditState,
  saveDrainageAuditState,
} from './drainageCatchmentAuditStorage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('date parsing and boundary checks', () => {
  it('parses valid ISO dates and rejects malformed or rollover dates', () => {
    expect(parseIsoDate('2026-02-28')).not.toBeNull();
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2026-02-29')).toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
    expect(daysBetweenIsoDates('2026-11-26', '2026-12-26')).toBe(30);
    expect(daysBetweenIsoDates('2026-11-25', '2026-12-26')).toBe(31);
  });

  it('flags stale boundaries strictly past reviewIntervalDays and handles due-soon/future/unavailable', () => {
    const day30 = evaluateRecordFreshness(
      { lastVerifiedDate: '2026-11-26', effectiveDate: '2026-04-01', reviewIntervalDays: 30 },
      '2026-12-26'
    );
    expect(day30.isStale).toBe(false);
    expect(day30.status).toBe('due_soon');

    const day31 = evaluateRecordFreshness(
      { lastVerifiedDate: '2026-11-25', effectiveDate: '2026-04-01', reviewIntervalDays: 30 },
      '2026-12-26'
    );
    expect(day31.isStale).toBe(true);
    expect(day31.status).toBe('stale');

    const future = evaluateRecordFreshness(
      { lastVerifiedDate: '2026-12-20', effectiveDate: '2027-01-10', reviewIntervalDays: 30 },
      '2026-12-26'
    );
    expect(future.isFutureEffective).toBe(true);
    expect(future.status).toBe('future_effective');

    const superseded = evaluateRecordFreshness(
      { lastVerifiedDate: '2026-12-20', sourceStatus: SOURCE_STATUS.SUPERSEDED },
      '2026-12-26'
    );
    expect(superseded.isSuperseded).toBe(true);
    expect(superseded.status).toBe('superseded');

    const unavailable = evaluateRecordFreshness(
      { lastVerifiedDate: '2026-12-20', availability: 'unavailable' },
      '2026-12-26'
    );
    expect(unavailable.isUnavailable).toBe(true);
    expect(unavailable.status).toBe('unavailable');

    const missingDate = evaluateRecordFreshness({ lastVerifiedDate: '' }, '2026-12-26');
    expect(missingDate.isInvalidDate).toBe(true);
    expect(missingDate.status).toBe('missing_verification_date');
  });
});

describe('official source URL validation', () => {
  it('accepts HTTPS .gov.in and .nic.in domains and rejects unsafe or non-official URLs', () => {
    expect(validateOfficialSourceUrl('https://portal.mcgm.gov.in/').valid).toBe(true);
    expect(validateOfficialSourceUrl('https://mcdonline.nic.in/portal').valid).toBe(true);
    expect(validateOfficialSourceUrl('http://portal.mcgm.gov.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://bit.ly/drainage').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://example.com/tender').valid).toBe(false);
    expect(validateOfficialSourceUrl('javascript:alert(1)').valid).toBe(false);
  });
});

describe('measurements, revised quantities, and multi-package catchments', () => {
  it('separates planned, revised baseline, and certified completed quantities with consistent units', () => {
    const result = evaluatePackageMeasurements({
      unit: 'cubic_meter',
      preWorkUnit: 'cubic_meter',
      postWorkUnit: 'cubic_meter',
      originalPlannedQuantity: 3800,
      plannedQuantity: 4200,
      certifiedCompletedQuantity: 4050,
    });
    expect(result.isRevised).toBe(true);
    expect(result.revisionDelta).toBe(400);
    expect(result.hasUnitMismatch).toBe(false);
    expect(result.plannedDisplay).toBe('4,200 m³');
    expect(result.originalPlannedDisplay).toBe('3,800 m³');
    expect(result.certifiedDisplay).toBe('4,050 m³');
    expect(result.completionRatio).toBe(96.4);
  });

  it('flags pre/post unit mismatches and negative quantities without fabricating ratios', () => {
    const mismatch = evaluatePackageMeasurements({
      unit: 'cubic_meter',
      preWorkUnit: 'cubic_meter',
      postWorkUnit: 'metric_tonne',
      plannedQuantity: 500,
      certifiedCompletedQuantity: 400,
    });
    expect(mismatch.hasUnitMismatch).toBe(true);
    expect(mismatch.completionRatio).toBeNull();
    expect(mismatch.issues.length).toBeGreaterThan(0);

    const negative = evaluatePackageMeasurements({
      unit: 'linear_meter',
      plannedQuantity: -10,
      certifiedCompletedQuantity: null,
    });
    expect(negative.issues.some((i) => i.includes('non-negative'))).toBe(true);
    expect(formatQuantityWithUnit(null, 'cubic_meter')).toBe('Not published');
  });

  it('aggregates multi-package catchments without silently combining mixed measurement units', () => {
    const bmcSummary = summarizeCatchmentPackages('cat-bmc-k-west', MAINTENANCE_PACKAGES);
    expect(bmcSummary.isMultiPackage).toBe(true);
    expect(bmcSummary.packageCount).toBe(2);
    expect(bmcSummary.unitTotals).toHaveLength(1);
    expect(bmcSummary.unitTotals[0].plannedTotal).toBe(5150);
    expect(bmcSummary.unitTotals[0].certifiedTotal).toBe(4050);
    expect(bmcSummary.unitTotals[0].uncertifiedPackageCount).toBe(1);
    expect(bmcSummary.revisedPackageCount).toBe(1);
    expect(bmcSummary.extendedPackageCount).toBe(2);

    const mixedPackages = [
      ...MAINTENANCE_PACKAGES.filter((p) => p.catchmentId === 'cat-bmc-k-west'),
      {
        id: 'pkg-mixed-unit',
        catchmentId: 'cat-bmc-k-west',
        status: PACKAGE_STATUS.PLANNED,
        measurements: {
          unit: 'linear_meter',
          preWorkUnit: 'linear_meter',
          postWorkUnit: 'linear_meter',
          plannedQuantity: 300,
          certifiedCompletedQuantity: null,
        },
        documentation: {
          hasPreWorkSurvey: true,
          hasMeasurementBook: true,
          hasDisposalSlips: true,
          hasCompletionCertificate: true,
        },
      },
    ];
    const mixedSummary = summarizeCatchmentPackages('cat-bmc-k-west', mixedPackages);
    expect(mixedSummary.hasMixedUnits).toBe(true);
    expect(mixedSummary.unitTotals).toHaveLength(2);
  });
});

describe('filtering and neutral editorial review flags', () => {
  it('filters by jurisdiction, ward, status, revised, extended, flagged, and search query', () => {
    const byJurisdiction = filterMaintenancePackages({
      packages: MAINTENANCE_PACKAGES,
      catchments: CATCHMENT_RECORDS,
      sources: OFFICIAL_SOURCES,
      filters: { jurisdictionId: 'MH-BMC' },
    });
    expect(byJurisdiction).toHaveLength(2);

    const byRevised = filterMaintenancePackages({
      packages: MAINTENANCE_PACKAGES,
      catchments: CATCHMENT_RECORDS,
      sources: OFFICIAL_SOURCES,
      filters: { onlyRevised: true },
    });
    expect(byRevised.map((p) => p.id)).toEqual(['pkg-bmc-kw-2026-01', 'pkg-pmc-sw-2026-01']);

    const byQuery = filterMaintenancePackages({
      packages: MAINTENANCE_PACKAGES,
      catchments: CATCHMENT_RECORDS,
      sources: OFFICIAL_SOURCES,
      filters: { query: 'TEMPLATE-TENDER-MCD-04' },
    });
    expect(byQuery).toHaveLength(1);
    expect(byQuery[0].jurisdictionId).toBe('DL-MCD');
  });

  it('frames missing documentation neutrally for editorial review', () => {
    const pkgMissing = MAINTENANCE_PACKAGES.find((p) => p.id === 'pkg-bbmp-ez-2026-01');
    const staleSource = OFFICIAL_SOURCES.find((s) => s.id === 'src-bbmp-swd-portal');
    const flags = evaluateDocumentationFlags(pkgMissing, staleSource, '2026-12-26');
    expect(flags.needsEditorialReview).toBe(true);
    expect(flags.flags.some((f) => f.code === 'MISSING_MEASUREMENT_BOOK')).toBe(true);
    expect(flags.flags.some((f) => f.code === 'SOURCE_STALE')).toBe(true);
    expect(flags.disclaimer.toLowerCase()).toContain('not wrongdoing');
  });
});

describe('anonymous blocked-drain reporting and duplicate grouping', () => {
  it('rejects reporter identity keys and personal identifiers', () => {
    expect(detectProhibitedReporterPII({ reporterName: 'Anon', observationSummary: 'Silt at drain' })).toContain(
      'PROHIBITED_KEY:reporterName'
    );
    const withPhone = createAnonymousBlockedDrainReport({
      jurisdictionId: 'MH-BMC',
      drainSegmentLabel: 'Segment B',
      observedDate: '2026-12-20',
      textLocationDescription: 'Near market road culvert',
      observationSummary: 'Call me at 9876543210 about silt.',
    });
    expect(withPhone.ok).toBe(false);
    expect(withPhone.errors[0]).toContain('PHONE');

    const withAadhaar = createAnonymousBlockedDrainReport({
      jurisdictionId: 'MH-BMC',
      drainSegmentLabel: 'Segment B',
      observedDate: '2026-12-20',
      textLocationDescription: 'Near market road culvert',
      observationSummary: 'Ref 1234 5678 9012 silt observed.',
    });
    expect(withAadhaar.ok).toBe(false);
    expect(withAadhaar.errors[0]).toContain('AADHAAR');
  });

  it('groups duplicate reports by normalized drain segment and date', () => {
    expect(normalizeDrainSegmentKey('  Lateral Drain -- B! ')).toBe('lateral-drain-b');
    const grouped = groupBlockedDrainReports(INITIAL_BLOCKED_DRAIN_REPORTS);
    expect(grouped).toHaveLength(2);
    const duplicateGroup = grouped.find((g) => g.observedDate === '2026-12-19');
    expect(duplicateGroup.isDuplicateGroup).toBe(true);
    expect(duplicateGroup.reportCount).toBe(2);
    expect(duplicateGroup.blockageTypes).toEqual(expect.arrayContaining(['silt_buildup', 'solid_waste']));
    expect(duplicateGroup.reports[0]).not.toHaveProperty('reporterName');
  });
});

describe('audit trail integrity, source retrieval states, export, and storage', () => {
  it('builds, appends, verifies, and detects tampering in the hash-chained audit trail', () => {
    const chain = buildAuditChain(INITIAL_AUDIT_LOG_SEED);
    expect(verifyAuditChain(chain).valid).toBe(true);

    const extended = appendAuditEntry(chain, {
      entityType: 'package',
      entityId: 'pkg-bmc-kw-2026-02',
      action: 'DOCUMENT_LINKED',
      previousValue: 'none',
      newValue: 'MB-2026-REF',
      reason: 'Illustrative MB link test.',
      sourceUrl: 'https://portal.mcgm.gov.in/',
      effectiveDate: '2026-12-26',
    });
    expect(extended).toHaveLength(chain.length + 1);
    expect(verifyAuditChain(extended).valid).toBe(true);

    const tampered = extended.map((item, idx) => (idx === 1 ? { ...item, newValue: '9999 cubic_meter' } : item));
    expect(verifyAuditChain(tampered).valid).toBe(false);
    expect(verifyAuditChain(tampered).brokenAtIndex).toBe(1);
  });

  it('models ready, stale, unavailable, empty, and error states during source retrieval', async () => {
    const errorRes = await loadDrainageWorkspaceData({
      fetcher: async () => {
        throw new Error('Municipal portal timeout');
      },
    });
    expect(errorRes.state).toBe(WORKSPACE_STATES.ERROR);
    expect(errorRes.error).toContain('timeout');

    const emptyRes = await loadDrainageWorkspaceData({
      fetcher: async () => ({ sources: [], catchments: [], packages: [] }),
    });
    expect(emptyRes.state).toBe(WORKSPACE_STATES.EMPTY);

    const staleRes = await loadDrainageWorkspaceData({
      fetcher: async () => ({
        sources: [OFFICIAL_SOURCES.find((s) => s.id === 'src-bbmp-swd-portal')],
        catchments: CATCHMENT_RECORDS,
        packages: MAINTENANCE_PACKAGES,
      }),
      referenceDate: '2026-12-26',
    });
    expect(staleRes.state).toBe(WORKSPACE_STATES.STALE);

    const unavailRes = await loadDrainageWorkspaceData({ referenceDate: '2026-12-26' });
    expect(unavailRes.state).toBe(WORKSPACE_STATES.UNAVAILABLE);

    const readyRes = await loadDrainageWorkspaceData({
      fetcher: async () => ({
        sources: [OFFICIAL_SOURCES.find((s) => s.id === 'src-bmc-swd-portal')],
        catchments: CATCHMENT_RECORDS,
        packages: MAINTENANCE_PACKAGES,
      }),
      referenceDate: '2026-12-26',
    });
    expect(readyRes.state).toBe(WORKSPACE_STATES.READY);
  });

  it('exports markdown checklist and enforces consent + PII leak guards in storage', () => {
    const md = exportChecklistMarkdown({ checkedIds: ['chk-mb-header'], referenceDate: '2026-12-26' });
    expect(md).toContain('1 of 7 items reviewed');
    expect(md).toContain('- [x] **Match package code');

    const storage = createMemoryStorage();
    expect(saveDrainageAuditState({ consentGranted: false, checkedChecklistIds: [] }, { storage }).ok).toBe(false);

    const blocked = saveDrainageAuditState(
      {
        consentGranted: true,
        checkedChecklistIds: ['chk-mb-header'],
        localReports: [{ observationSummary: 'Contact 9876543210' }],
      },
      { storage }
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('PII_BLOCKED');

    const saved = saveDrainageAuditState(
      {
        consentGranted: true,
        checkedChecklistIds: ['chk-mb-header'],
        localReports: [],
      },
      { storage }
    );
    expect(saved.ok).toBe(true);
    expect(storage.getItem(DRAINAGE_STORAGE_KEY)).toBeTruthy();
    expect(loadDrainageAuditState({ storage }).checkedChecklistIds).toEqual(['chk-mb-header']);

    clearDrainageAuditState({ storage });
    expect(loadDrainageAuditState({ storage }).consentGranted).toBe(false);
  });
});
