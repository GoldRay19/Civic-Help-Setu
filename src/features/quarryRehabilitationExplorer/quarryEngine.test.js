import { describe, it, expect } from 'vitest';
import { RAW_QUARRY_RECORDS } from './catalog.js';
import {
  MISSING_PERIOD_NOTICE,
  analyzeMonitoringCoverage,
  buildQuarryIndex,
  categorizeMilestones,
  enumerateReportingPeriods,
  evaluateRecordFreshness,
  exportRecordsToCsv,
  filterGlossary,
  filterQuarryRecords,
  formatPrintableSummary,
  formatSourceCitation,
  getJurisdictionProfile,
  parseReportingPeriod,
  preparePublicRecords,
} from './quarryEngine.js';
import { diffCalendarDays, parseIsoDate, validateQuarryRecord } from './schemas.js';

describe('quarry schemas & date boundaries (#6224)', () => {
  it('validates leap years and rejects impossible calendar dates', () => {
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2025-02-29')).toBeNull();
    expect(parseIsoDate('2026-04-31')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
    expect(diffCalendarDays('2024-02-28', '2024-03-01')).toBe(2);
    expect(diffCalendarDays('2025-02-28', '2025-03-01')).toBe(1);
  });

  it('validates all catalog records without hard schema errors and flags raw sensitive keys', () => {
    for (const raw of RAW_QUARRY_RECORDS) {
      const result = validateQuarryRecord(raw);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    }
    const qr001Validation = validateQuarryRecord(RAW_QUARRY_RECORDS[0]);
    expect(qr001Validation.warnings.join(' ')).toContain('gateCode');
  });

  it('rejects unsafe URLs, reversed monitoring windows, and invalid categories', () => {
    const bad = {
      ...RAW_QUARRY_RECORDS[3],
      officialSourceUrl: 'javascript:alert(1)',
      publicationDate: '2026-02-30',
      monitoring: {
        cadence: 'quarterly',
        windowStart: '2026-Q3',
        windowEnd: '2026-Q1',
        reports: [{ id: 'x', domain: 'unknown_domain', sourceDate: '2026-01-01' }],
      },
    };
    const res = validateQuarryRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);
  });
});

describe('quarry engine parsing, filtering, monitoring & jurisdiction (#6224)', () => {
  const prepared = preparePublicRecords(RAW_QUARRY_RECORDS, {
    referenceDateIso: '2026-12-26',
  });

  it('strips sensitive fields from prepared public records and printable outputs', () => {
    const first = prepared.find((r) => r.id === 'qr-001');
    expect(first.gateCode).toBeUndefined();
    expect(first.exactAccessCoordinates).toBeUndefined();
    expect(first.contractorPrivatePhone).toBeUndefined();
    expect(first.internalAccessNotes).toBeUndefined();

    const summary = formatPrintableSummary(first);
    expect(summary).not.toContain('9988#INTERNAL');
    expect(summary).not.toContain('18.520412');
    expect(summary).not.toContain('9876543210');
    expect(summary).toContain('Operationally sensitive site access details');
  });

  it('parses and enumerates quarterly, half-yearly, and annual reporting periods safely', () => {
    expect(parseReportingPeriod('2026-Q2', 'quarterly')?.index).toBe(2026 * 4 + 1);
    expect(parseReportingPeriod('2026-Q5', 'quarterly')).toBeNull();
    expect(parseReportingPeriod('2026-H2', 'half-yearly')?.label).toBe('2026-H2');
    expect(parseReportingPeriod('2026-H3', 'half-yearly')).toBeNull();
    expect(parseReportingPeriod('2026', 'annual')?.year).toBe(2026);

    expect(enumerateReportingPeriods('2025-Q4', '2026-Q2', 'quarterly')).toEqual([
      '2025-Q4',
      '2026-Q1',
      '2026-Q2',
    ]);
    expect(enumerateReportingPeriods('2025-H2', '2026-H2', 'half-yearly')).toEqual([
      '2025-H2',
      '2026-H1',
      '2026-H2',
    ]);
    expect(enumerateReportingPeriods('2026-Q3', '2026-Q1', 'quarterly')).toEqual([]);
  });

  it('detects missing monitoring periods neutrally without concluding non-compliance', () => {
    const first = prepared.find((r) => r.id === 'qr-001');
    expect(first.monitoringCoverage.byDomain.drainage.missingPeriods).toEqual(['2026-Q2']);
    expect(first.monitoringCoverage.byDomain.slope_stability.missingPeriods).toEqual([]);
    expect(first.monitoringCoverage.byDomain.revegetation.missingPeriods).toEqual([
      '2026-Q2',
      '2026-Q3',
    ]);
    expect(first.monitoringCoverage.totalMissingCount).toBe(3);
    expect(first.monitoringCoverage.neutralDisclaimer).toBe(MISSING_PERIOD_NOTICE);

    const complete = prepared.find((r) => r.id === 'qr-004');
    expect(complete.monitoringCoverage.totalMissingCount).toBe(0);
    expect(complete.monitoringCoverage.neutralDisclaimer).toBeNull();

    const emptyCov = analyzeMonitoringCoverage({
      cadence: 'annual',
      windowStart: '2025',
      windowEnd: '2026',
      reports: [],
    });
    expect(emptyCov.totalMissingCount).toBe(6);
  });

  it('separates planned completion dates from verified completion reports', () => {
    const result = categorizeMilestones(RAW_QUARRY_RECORDS[0].milestones, '2026-12-26');
    expect(result.counts.total).toBe(5);
    expect(result.counts.verifiedCount).toBe(2);
    expect(result.counts.plannedOnlyCount).toBe(3);
    expect(result.counts.passedWithoutReportCount).toBe(1);

    const passedMs = result.items.find((m) => m.id === 'ms-001-4');
    expect(passedMs.hasVerifiedReport).toBe(false);
    expect(passedMs.plannedDatePassed).toBe(true);
    expect(passedMs.neutralStatusNote).toContain('do NOT infer non-compliance');
  });

  it('applies jurisdiction-specific staleness thresholds and handles future review dates', () => {
    const profileA = getJurisdictionProfile('example-state-a');
    const profileC = getJurisdictionProfile('example-state-c');
    expect(profileA.staleThresholdDays).toBe(180);
    expect(profileC.staleThresholdDays).toBe(120);

    const freshBorder = evaluateRecordFreshness(
      { jurisdictionId: 'example-state-c', lastVerifiedDate: '2026-08-28' },
      '2026-12-26'
    );
    expect(freshBorder.daysSinceVerified).toBe(120);
    expect(freshBorder.isStale).toBe(false);

    const staleBorder = evaluateRecordFreshness(
      { jurisdictionId: 'example-state-c', lastVerifiedDate: '2026-08-27' },
      '2026-12-26'
    );
    expect(staleBorder.daysSinceVerified).toBe(121);
    expect(staleBorder.isStale).toBe(true);

    const future = evaluateRecordFreshness(
      { jurisdictionId: 'example-state-a', lastVerifiedDate: '2027-01-05' },
      '2026-12-26'
    );
    expect(future.status).toBe('future_dated_review');
    expect(future.isStale).toBe(false);

    const fallback = getJurisdictionProfile('unknown-jurisdiction');
    expect(fallback.id).toBe('unknown-jurisdiction');
    expect(fallback.officialDirectoryUrl).toBeNull();
  });

  it('indexes and filters by authority, district, permit reference, mineral category, and flags', () => {
    const idx = buildQuarryIndex(prepared);
    expect(idx.districts).toEqual(['Raigad (Demo)', 'Ratnagiri (Demo)', 'Satna (Demo)']);
    expect(idx.byPermitRef.get('DEMO/MQ/A-2019/0412')?.id).toBe('qr-001');

    expect(filterQuarryRecords(prepared, { district: 'Raigad (Demo)' })).toHaveLength(2);
    expect(filterQuarryRecords(prepared, { mineralCategory: 'Limestone' })).toHaveLength(1);
    expect(filterQuarryRecords(prepared, { query: '0889' })[0].id).toBe('qr-002');
    expect(filterQuarryRecords(prepared, { attentionFilter: 'unavailable' })[0].id).toBe('qr-003');
    expect(
      filterQuarryRecords(prepared, { attentionFilter: 'stale_or_conflict' }).map((r) => r.id)
    ).toEqual(['qr-003', 'qr-002']);
    expect(filterQuarryRecords(prepared, { attentionFilter: 'amended' }).map((r) => r.id)).toEqual(
      expect.arrayContaining(['qr-001', 'qr-002'])
    );
  });

  it('tracks phased closure, extensions, revision history, and multiple responsible agencies', () => {
    const phased = prepared.find((r) => r.id === 'qr-001');
    expect(phased.isPhasedClosure).toBe(true);
    expect(phased.phases).toHaveLength(3);
    expect(phased.agencyCount).toBe(3);
    expect(phased.planSummary.hasAmendments).toBe(true);
    expect(phased.planSummary.hasExtensions).toBe(true);
    expect(phased.planSummary.supersededDocs).toHaveLength(2);
    expect(phased.planSummary.revisionHistory).toHaveLength(2);
    expect(phased.planSummary.revisionHistory[0].toVersion).toBe('v2.1');
  });

  it('formats citations, printable summaries, CSV exports, and glossary filters', () => {
    const qr002 = prepared.find((r) => r.id === 'qr-002');
    const citation = formatSourceCitation(qr002);
    expect(citation).toContain('DEMO/MQ/B-2017/0889');
    expect(citation).toContain('Publication Date: 2025-12-10');
    expect(citation).toContain('Effective Date: 2026-01-01');
    expect(citation).toContain('Last Verified: 2026-02-15');

    const csv = exportRecordsToCsv(prepared);
    expect(csv.split('\n')).toHaveLength(prepared.length + 1);
    expect(csv).toContain('Permit Reference');
    expect(csv).not.toContain('9988#INTERNAL');

    expect(filterGlossary('garland')).toHaveLength(1);
    expect(filterGlossary('zzzz-nonexistent')).toHaveLength(0);
  });
});
