import { describe, expect, it } from 'vitest';
import { INITIAL_GRANT_WORKS } from './dataset.js';
import {
  assessFreshness,
  buildAnalyticsSummary,
  buildDocumentTimeline,
  buildFactualQueryDraft,
  daysBetweenIsoDates,
  exportWorksToCsv,
  exportWorksToJson,
  filterGrantWorks,
  findDuplicateSanctionOrders,
  formatInrAmount,
  getFinancialYearForDate,
  getRevisionSummary,
  indexGrantWorks,
  loadGrantDataset,
  matchGrantQuery,
  normalizeSchoolCode,
  parseFinancialYear,
  parseGrantRecord,
  parseIsoDate,
  validateGrantRecord,
} from './grantEngine.js';

const REF_DATE = '2026-12-26';

describe('grantEngine date, FY, amount and parsing boundaries', () => {
  it('validates strict calendar dates including leap years', () => {
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2026-02-29')).toBeNull();
    expect(parseIsoDate('2026-04-31')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
    expect(daysBetweenIsoDates('2026-09-27', REF_DATE)).toBe(90);
    expect(daysBetweenIsoDates('2026-09-26', REF_DATE)).toBe(91);
  });

  it('handles Indian financial year boundaries (March 31 vs April 1)', () => {
    expect(getFinancialYearForDate('2026-03-31')).toBe('2025-26');
    expect(getFinancialYearForDate('2026-04-01')).toBe('2026-27');
    expect(parseFinancialYear('2024-25')).toEqual({ startYear: 2024, endYear: 2025, label: '2024-25' });
    expect(parseFinancialYear('2024-26')).toBeNull();
  });

  it('enforces stale-data boundary at exactly 90 vs 91 days', () => {
    const at90 = assessFreshness(
      { sourceMetadata: { lastVerifiedDate: '2026-09-27' } },
      { referenceDate: REF_DATE, staleAfterDays: 90 }
    );
    const at91 = assessFreshness(
      { sourceMetadata: { lastVerifiedDate: '2026-09-26' } },
      { referenceDate: REF_DATE, staleAfterDays: 90 }
    );
    const future = assessFreshness(
      { sourceMetadata: { lastVerifiedDate: '2026-12-27' } },
      { referenceDate: REF_DATE, staleAfterDays: 90 }
    );

    expect(at90.status).toBe('current');
    expect(at90.isStale).toBe(false);
    expect(at91.status).toBe('stale');
    expect(at91.isStale).toBe(true);
    expect(future.status).toBe('future_date');
    expect(future.isFutureDate).toBe(true);
  });

  it('never formats unpublished null amounts as ₹0', () => {
    expect(formatInrAmount(null)).toBe('Not officially published');
    expect(formatInrAmount(undefined)).toBe('Not officially published');
    expect(formatInrAmount('')).toBe('Not officially published');
    expect(formatInrAmount(0)).toContain('0');
    expect(formatInrAmount(3200000, { compact: true })).toBe('₹32.00 L');
  });

  it('parses valid grant records and rejects invalid imports', () => {
    const valid = parseGrantRecord(INITIAL_GRANT_WORKS[0]);
    expect(valid.errors).toEqual([]);
    expect(valid.record.schoolCode).toBe('27250401902');

    const invalid = parseGrantRecord({
      id: 'BAD-1',
      schoolCode: '1',
      schoolName: '',
      category: 'swimming_pool',
      financialYear: '2024-99',
      jurisdiction: { stateCode: 'ZZ' },
      sourceMetadata: { officialSourceUrl: 'http://insecure.example.com', lastVerifiedDate: '2026-02-30' },
    });
    expect(invalid.record).toBeNull();
    expect(invalid.errors.length).toBeGreaterThanOrEqual(5);
  });
});

describe('matching, filtering and validation rules', () => {
  const indexed = indexGrantWorks(INITIAL_GRANT_WORKS, { referenceDate: REF_DATE });

  it('matches by normalized school code and alternate names with explicit reasons', () => {
    expect(normalizeSchoolCode('27-2504 01902')).toBe('27250401902');

    const byCode = matchGrantQuery(indexed[0], '2725-0401-902');
    expect(byCode.matched).toBe(true);
    expect(byCode.reasons.some((r) => r.field === 'school_code')).toBe(true);

    const byAlt = matchGrantQuery(indexed[6], 'KPS Tilakwadi');
    expect(byAlt.matched).toBe(true);
    expect(byAlt.reasons.some((r) => r.field === 'alternate_name')).toBe(true);
  });

  it('filters across all five required categories and multi-year financial years', () => {
    for (const cat of ['classrooms', 'sanitation', 'laboratories', 'ramps', 'drinking_water']) {
      expect(filterGrantWorks(indexed, { category: cat }).length).toBeGreaterThanOrEqual(1);
    }
    const fy2526 = filterGrantWorks(indexed, { financialYear: '2025-26' });
    expect(fy2526.some((r) => r.id === 'SIG-MH-2023-001')).toBe(true);
    expect(fy2526.some((r) => r.id === 'SIG-TN-2024-006')).toBe(true);
  });

  it('flags multi-year missing periods, split funding mismatches, revised sanctions, and spend vs verification gaps', () => {
    // SIG-MH-2023-001: multi-year + revised sanction + corrected expenditure revision
    const classroom = indexed.find((r) => r.id === 'SIG-MH-2023-001');
    const classroomRev = getRevisionSummary(classroom);
    expect(classroomRev.hasRevisedSanction).toBe(true);
    expect(classroomRev.sanctionDelta).toBe(400000);
    expect(classroomRev.hasCorrectedExpenditure).toBe(true);
    expect(classroomRev.expenditureHistory[0].version).toBe(2);

    // SIG-KA-2024-002: expenditure > released AND high spend vs low verified completion
    const sanitation = indexed.find((r) => r.id === 'SIG-KA-2024-002');
    const sanCodes = sanitation._flags.map((f) => f.code);
    expect(sanCodes).toContain('expenditure_exceeds_released');
    expect(sanCodes).toContain('spend_completion_gap');

    // SIG-TN-2024-003: split funding mismatch + missing procurement + stale verification
    const lab = indexed.find((r) => r.id === 'SIG-TN-2024-003');
    const labCodes = lab._flags.map((f) => f.code);
    expect(labCodes).toContain('split_funding_mismatch');
    expect(labCodes).toContain('missing_procurement_notice');
    expect(labCodes).toContain('stale_verification');

    // SIG-MH-2025-004: unpublished financial amounts
    const ramp = indexed.find((r) => r.id === 'SIG-MH-2025-004');
    expect(ramp._flags.map((f) => f.code)).toContain('unpublished_financials');

    // SIG-KA-2024-005: verified clean work with zero flags
    const waterClean = indexed.find((r) => r.id === 'SIG-KA-2024-005');
    expect(waterClean._flags).toEqual([]);

    // SIG-TN-2024-006: missing FY 2025-26 period + unavailable upstream source
    const rebuild = indexed.find((r) => r.id === 'SIG-TN-2024-006');
    const rebuildCodes = rebuild._flags.map((f) => f.code);
    expect(rebuildCodes).toContain('missing_reporting_period');
    expect(rebuildCodes).toContain('unavailable_source');

    // SIG-MH-2023-008: tranche sum mismatch (3.0L vs 3.1L)
    const waterFlagged = indexed.find((r) => r.id === 'SIG-MH-2023-008');
    expect(waterFlagged._flags.map((f) => f.code)).toContain('tranche_total_mismatch');
  });

  it('detects implicit FY gaps in multi-year works and duplicate sanction order references', () => {
    const syntheticA = {
      ...INITIAL_GRANT_WORKS[4],
      id: 'SYN-A',
      sanction: { ...INITIAL_GRANT_WORKS[4].sanction, orderNumber: 'DUP/ORDER/100' },
      reportingPeriods: [
        { fy: '2022-23', status: 'reported', releasedAmount: 100000, reportedExpenditure: 90000 },
        { fy: '2024-25', status: 'reported', releasedAmount: 100000, reportedExpenditure: 90000 },
      ],
    };
    const syntheticB = {
      ...INITIAL_GRANT_WORKS[4],
      id: 'SYN-B',
      sanction: { ...INITIAL_GRANT_WORKS[4].sanction, orderNumber: 'DUP/ORDER/100' },
    };
    const dups = findDuplicateSanctionOrders([syntheticA, syntheticB]);
    const flags = validateGrantRecord(syntheticA, {
      referenceDate: REF_DATE,
      duplicateOrders: dups,
    });
    expect(flags.map((f) => f.code)).toContain('duplicate_sanction_order');
    expect(flags.map((f) => f.code)).toContain('missing_reporting_period');
  });

  it('sorts completion certificates and inspection records by documentDate', () => {
    const desc = buildDocumentTimeline(indexed, { sortOrder: 'desc' });
    const asc = buildDocumentTimeline(indexed, { sortOrder: 'asc' });
    expect(desc.length).toBeGreaterThan(5);
    expect(desc[0].documentDate >= desc[desc.length - 1].documentDate).toBe(true);
    expect(asc[0].documentDate <= asc[asc.length - 1].documentDate).toBe(true);
  });

  it('excludes unpublished works from financial totals and reports unpublishedCount', () => {
    const summary = buildAnalyticsSummary(indexed);
    expect(summary.totalWorks).toBe(8);
    expect(summary.unpublishedSanctionedCount).toBe(1);
    expect(summary.publishedSanctionedCount).toBe(7);
    expect(summary.verifiedCompleteCount).toBe(1);
  });

  it('builds jurisdiction-specific factual query drafts with automatic PII redaction', () => {
    const tnWork = indexed.find((r) => r.id === 'SIG-TN-2024-006');
    const draft = buildFactualQueryDraft({
      work: tnWork,
      requestedRecords: ['missing_period', 'completion_certificate'],
      additionalNotes: 'Contact 9876543210 or test@example.org for copy.',
      referenceDate: REF_DATE,
    });
    expect(draft.wasRedacted).toBe(true);
    expect(draft.text).toContain('Tamil Nadu');
    expect(draft.text).toContain('Chief Educational Office (Coimbatore)');
    expect(draft.text).toContain('[REDACTED_PHONE]');
    expect(draft.text).toContain('[REDACTED_EMAIL]');
    expect(draft.text).not.toContain('9876543210');
    expect(draft.text).toContain('https://tnschools.gov.in/');
  });

  it('exports formula-safe CSV and provenance-rich JSON', () => {
    const csv = exportWorksToCsv(indexed.slice(0, 2));
    expect(csv).toContain('UDISE+ School Code');
    expect(csv).toContain('SIG-MH-2023-001');

    const jsonText = exportWorksToJson(indexed.slice(0, 2), { referenceDate: REF_DATE });
    const parsed = JSON.parse(jsonText);
    expect(parsed.metadata.provenance).toBe('illustrative_reference');
    expect(parsed.records).toHaveLength(2);
    expect(parsed.records[0]).toHaveProperty('humanVerificationFlags');
  });

  it('supports ready, empty, error, unavailable, and custom loader retrieval states', async () => {
    const ready = await loadGrantDataset({ mode: 'ready', referenceDate: REF_DATE });
    expect(ready.records.length).toBe(8);

    const empty = await loadGrantDataset({ mode: 'empty', referenceDate: REF_DATE });
    expect(empty.records).toEqual([]);

    await expect(loadGrantDataset({ mode: 'error' })).rejects.toThrow();
    await expect(loadGrantDataset({ mode: 'unavailable' })).rejects.toMatchObject({
      code: 'SOURCE_UNAVAILABLE',
    });

    const custom = await loadGrantDataset({
      referenceDate: REF_DATE,
      loader: async () => ({ records: [INITIAL_GRANT_WORKS[4]] }),
    });
    expect(custom.records).toHaveLength(1);
  });
});
