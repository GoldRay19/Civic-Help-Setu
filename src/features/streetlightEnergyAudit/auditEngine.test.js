import { describe, expect, it } from 'vitest';
import { CATALOG_REFERENCE_DATE, PROJECT_DISCLOSURES } from './catalog.js';
import { isOfficialSourceUrl, redactPublicReportText, scanPublicReportText } from './privacy.js';
import {
  buildAccessibleWardSummaryRows,
  buildEnergySeparationSummary,
  buildPrintableWardSummary,
  collectComparablePeriods,
  compareAuditPeriods,
  daysBetween,
  detectOverlappingContracts,
  evaluateContractPeriod,
  evaluateFreshness,
  filterProjects,
  findDuplicateStreetNames,
  indexProjectRecords,
  isValidIsoDate,
  resolveAggregateComplaintStatus,
  resolveDepartmentRoute,
  validatePublicReportDraft,
} from './auditEngine.js';

const indexed = indexProjectRecords(PROJECT_DISCLOSURES);

describe('date parsing and boundary checks', () => {
  it('validates real calendar ISO dates and rejects impossible ones', () => {
    expect(isValidIsoDate('2026-12-26')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('26-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('computes signed whole-day boundaries cleanly', () => {
    expect(daysBetween('2026-12-20', '2026-12-26')).toBe(6);
    expect(daysBetween('2026-12-26', '2026-12-26')).toBe(0);
    expect(daysBetween('2026-12-27', '2026-12-26')).toBe(-1);
    expect(daysBetween('invalid', '2026-12-26')).toBeNull();
  });

  it('handles freshness thresholds at exact boundaries and future/missing dates', () => {
    expect(evaluateFreshness('2026-10-28', 60, '2026-12-26').status).toBe('due_soon'); // 59 days
    expect(evaluateFreshness('2026-10-27', 60, '2026-12-26').status).toBe('stale'); // exact 60 days
    expect(evaluateFreshness('2026-12-26', 60, '2026-12-26').status).toBe('current'); // 0 days
    expect(evaluateFreshness('2026-12-27', 60, '2026-12-26').status).toBe('invalid_future');
    expect(evaluateFreshness(null, 60, '2026-12-26').status).toBe('unverified');
  });

  it('evaluates contract periods on inclusive start/end boundaries', () => {
    expect(
      evaluateContractPeriod({ startDate: '2026-12-27', endDate: '2027-03-31' }, '2026-12-26').status,
    ).toBe('upcoming');
    expect(
      evaluateContractPeriod({ startDate: '2026-04-01', endDate: '2026-12-26' }, '2026-12-26').status,
    ).toBe('expiring_soon');
    expect(
      evaluateContractPeriod({ startDate: '2026-04-01', endDate: '2026-12-25' }, '2026-12-26').status,
    ).toBe('expired');
    expect(
      evaluateContractPeriod({ startDate: '2026-04-01', endDate: '2027-06-30' }, '2026-12-26').status,
    ).toBe('active');
    expect(
      evaluateContractPeriod({ startDate: '2026-12-30', endDate: '2026-01-01' }, '2026-12-26').status,
    ).toBe('invalid');
    expect(evaluateContractPeriod(null, '2026-12-26').status).toBe('unknown');
  });
});

describe('indexing, validation, and filtering', () => {
  it('indexes valid records and rejects missing required fields, unknown local body, and duplicate IDs', () => {
    expect(indexed.length).toBe(PROJECT_DISCLOSURES.length);
    expect(() => indexProjectRecords([{ id: 'bad' }])).toThrow();
    expect(() =>
      indexProjectRecords([
        {
          id: 'x-1',
          title: 'Test',
          localBodyId: 'unknown-city',
          wardId: 'W-1',
          streetName: 'Main',
          streetSegmentId: 'S-1',
        },
      ]),
    ).toThrow();
    expect(() =>
      indexProjectRecords([PROJECT_DISCLOSURES[0], PROJECT_DISCLOSURES[0]]),
    ).toThrow(/Duplicate/);
  });

  it('filters by local body, ward, lamp tech, stale status, missing attachments, overlap, and superseded toggle', () => {
    const gcc = filterProjects(indexed, { localBodyId: 'tn-gcc' }, CATALOG_REFERENCE_DATE);
    expect(gcc.every((r) => r.localBodyId === 'tn-gcc')).toBe(true);

    const activeOnly = filterProjects(indexed, { includeSuperseded: false }, CATALOG_REFERENCE_DATE);
    expect(activeOnly.some((r) => r.recordStatus === 'superseded')).toBe(false);

    const stale = filterProjects(indexed, { statusFilter: 'stale' }, CATALOG_REFERENCE_DATE);
    expect(stale.length).toBeGreaterThanOrEqual(2);

    const overlaps = filterProjects(indexed, { statusFilter: 'overlapping' }, CATALOG_REFERENCE_DATE);
    expect(overlaps.map((r) => r.id).sort()).toEqual([
      'mh-bmc-fs-junction-amc',
      'mh-bmc-fs-station-phase2',
    ]);

    const searchMatch = filterProjects(indexed, { search: 'station bmc' }, CATALOG_REFERENCE_DATE);
    expect(searchMatch.every((r) => r.localBodyId === 'mh-bmc')).toBe(true);
  });
});

describe('duplicate street names and overlapping contractor jurisdictions', () => {
  it('detects and disambiguates duplicate street names across wards and local bodies', () => {
    const duplicates = findDuplicateStreetNames(indexed);
    expect(duplicates.has('station road')).toBe(true);
    const stationEntries = duplicates.get('station road');
    expect(stationEntries.length).toBeGreaterThanOrEqual(3);
    const uniqueKeys = new Set(indexed.map((r) => r.uniqueStreetKey));
    expect(uniqueKeys.size).toBe(4);
    const stationUniqueCorridors = new Set(
      stationEntries.map((s) => `${s.localBodyId}::${s.wardId}::${s.streetSegmentId}`),
    );
    expect(stationUniqueCorridors.size).toBe(3);
  });

  it('detects overlapping contractor periods on identical street segments and ignores superseded drafts', () => {
    const overlaps = detectOverlappingContracts(indexed, CATALOG_REFERENCE_DATE);
    expect(overlaps).toHaveLength(1);
    expect(overlaps[0].overlapStart).toBe('2026-10-01');
    expect(overlaps[0].overlapEnd).toBe('2027-03-31');
    expect(overlaps[0].activeToday).toBe(true);
    expect(overlaps[0].contracts.map((c) => c.contractId).sort()).toEqual([
      'DEMO-BMC-FS-02',
      'DEMO-BMC-FS-JXN',
    ]);
  });
});

describe('jurisdiction routing, energy separation, and aggregate complaint gating', () => {
  it('separates estimated savings from measured consumption and warns on mismatched units', () => {
    const bmc = indexed.find((r) => r.id === 'mh-bmc-fs-station-phase2');
    const summary = buildEnergySeparationSummary(bmc);
    expect(summary.estimatedSavings.classification).toContain('ESTIMATED');
    expect(summary.measuredConsumption.classification).toContain('MEASURED');
    expect(summary.unitWarning).toContain('kWh/year vs MWh/month');
  });

  it('compares audit periods and suppresses deltas when units mismatch', () => {
    const periods = collectComparablePeriods(indexed);
    const bmcP1 = periods.find((p) => p.periodId === '2025-bmc-fs-p1');
    const bmcP2 = periods.find((p) => p.periodId === '2026-bmc-fs-p2');
    const mismatched = compareAuditPeriods(bmcP1, bmcP2);
    expect(mismatched.measuredDelta).toBeNull();
    expect(mismatched.warnings.some((w) => w.includes('units do not match'))).toBe(true);

    const gccBase = periods.find((p) => p.periodId === '2025-baseline');
    const gccP2 = periods.find((p) => p.periodId === '2026-phase2');
    const matched = compareAuditPeriods(gccBase, gccP2);
    expect(matched.measuredDelta).toBe(29100 - 46800);
    expect(matched.measuredUnit).toBe('kWh/year');
    expect(matched.coverageDelta).toBe(14);
  });

  it('gates aggregate complaint status strictly to verified fresh official public sources', () => {
    const demoRecord = indexed[0];
    expect(resolveAggregateComplaintStatus(demoRecord, CATALOG_REFERENCE_DATE).available).toBe(false);

    const officialMock = {
      ...demoRecord,
      aggregateComplaints: {
        hasOfficialPublicSource: true,
        officialSourceUrl: 'https://www.chennaicorporation.gov.in/gcc/complaints/',
        lastVerifiedDate: '2026-12-20',
        reportingPeriod: 'Nov 2026',
        totalReceived: 120,
        totalResolved: 105,
        totalPending: 15,
      },
    };
    const allowed = resolveAggregateComplaintStatus(officialMock, CATALOG_REFERENCE_DATE);
    expect(allowed.available).toBe(true);
    expect(allowed.totalPending).toBe(15);

    const wrongHost = {
      ...officialMock,
      aggregateComplaints: {
        ...officialMock.aggregateComplaints,
        officialSourceUrl: 'https://example.com/fake-stats',
      },
    };
    expect(resolveAggregateComplaintStatus(wrongHost, CATALOG_REFERENCE_DATE).available).toBe(false);

    const staleStats = {
      ...officialMock,
      aggregateComplaints: {
        ...officialMock.aggregateComplaints,
        lastVerifiedDate: '2026-10-01',
      },
    };
    expect(resolveAggregateComplaintStatus(staleStats, CATALOG_REFERENCE_DATE).available).toBe(false);
  });

  it('routes verified corridors, refuses overlapping or unmapped or superseded corridors', () => {
    const gccActive = indexed.find((r) => r.id === 'tn-gcc-w101-station-led');
    expect(resolveDepartmentRoute(gccActive, indexed, CATALOG_REFERENCE_DATE).status).toBe('verified');

    const gccSuperseded = indexed.find((r) => r.id === 'tn-gcc-w101-station-v1');
    expect(resolveDepartmentRoute(gccSuperseded, indexed, CATALOG_REFERENCE_DATE).status).toBe('superseded');

    const bmcOverlap = indexed.find((r) => r.id === 'mh-bmc-fs-station-phase2');
    expect(resolveDepartmentRoute(bmcOverlap, indexed, CATALOG_REFERENCE_DATE).status).toBe(
      'ambiguous_overlap',
    );

    const bmcUnmapped = indexed.find((r) => r.id === 'mh-bmc-ke-station-east');
    expect(resolveDepartmentRoute(bmcUnmapped, indexed, CATALOG_REFERENCE_DATE).status).toBe(
      'unverified_mapping',
    );
  });
});

describe('privacy guards, official URL validation, and printable summaries', () => {
  it('allows only HTTPS URLs on jurisdiction-approved official hosts', () => {
    expect(
      isOfficialSourceUrl('https://www.chennaicorporation.gov.in/gcc/complaints/', 'tn-gcc').valid,
    ).toBe(true);
    expect(
      isOfficialSourceUrl('http://www.chennaicorporation.gov.in/gcc/complaints/', 'tn-gcc').valid,
    ).toBe(false);
    expect(
      isOfficialSourceUrl('https://www.mcgm.gov.in/irj/portal/', 'tn-gcc').valid,
    ).toBe(false);
    expect(isOfficialSourceUrl('https://evil.example.org/', 'mh-bmc').valid).toBe(false);
  });

  it('blocks and redacts household details, PII, precise GPS, and unsafe infrastructure details', () => {
    const sample =
      'Call 9876543210 or user@example.com near Flat No. 4B, padlock code 1234, 19.076012, 72.877712';
    const scan = scanPublicReportText(sample);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toContain('phone');
    expect(scan.categories).toContain('email');
    expect(scan.categories).toContain('household_address');
    expect(scan.categories).toContain('precise_gps');
    expect(scan.categories).toContain('unsafe_infrastructure');

    const redacted = redactPublicReportText(sample);
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('user@example.com');
    expect(redacted.text).not.toContain('Flat No. 4B');
    expect(redacted.text).not.toContain('19.076012');
    expect(redacted.redactionCount).toBeGreaterThanOrEqual(4);
  });

  it('validates public report drafts against privacy, future dates, and superseded records', () => {
    const blocked = validatePublicReportDraft(
      {
        recordId: 'tn-gcc-w101-station-led',
        issueType: 'dark_stretch',
        observedDate: '2026-12-27',
        referenceDate: '2026-12-26',
        publicLandmark: 'Flat No 12A',
        description: 'Dark road call 9876543210 immediately',
      },
      indexed,
    );
    expect(blocked.valid).toBe(false);
    expect(blocked.errors.length).toBeGreaterThanOrEqual(2);

    const valid = validatePublicReportDraft(
      {
        recordId: 'tn-gcc-w101-station-led',
        issueType: 'repeat_failure',
        observedDate: '2026-12-25',
        referenceDate: '2026-12-26',
        publicLandmark: 'North pedestrian crossing near bus bay',
        description: 'Four consecutive streetlamps are off along the footpath.',
        previousRefLabel: '',
      },
      indexed,
    );
    expect(valid.valid).toBe(true);
    expect(valid.warnings).toHaveLength(1);
  });

  it('produces accessible ward rows and plain-text printable summaries', () => {
    const rows = buildAccessibleWardSummaryRows(indexed, CATALOG_REFERENCE_DATE);
    expect(rows.length).toBe(indexed.length);
    const printable = buildPrintableWardSummary(indexed, 'All wards', CATALOG_REFERENCE_DATE);
    expect(printable).toContain('STREETLIGHT ENERGY AUDIT & REPAIR CONTRACT SUMMARY');
    expect(printable).toContain('OVERLAPPING CONTRACTOR JURISDICTION');
    expect(printable).toContain('MISSING REPORT ATTACHMENT');
    expect(buildPrintableWardSummary([], 'Ward X', CATALOG_REFERENCE_DATE)).toContain(
      'No project disclosures match',
    );
  });
});
