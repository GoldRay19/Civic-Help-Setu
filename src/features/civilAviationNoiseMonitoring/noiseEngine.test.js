import { describe, expect, it } from 'vitest';
import {
  AIRPORT_INDEX,
  CATALOG_REFERENCE_DATE,
  MONITORING_REPORTS,
  NON_COMPLIANCE_DISCLAIMER,
  NOTICE_CHANGES,
  OFFICIAL_REGULATORY_SOURCES,
} from './catalog.js';
import {
  buildCommunityQuerySummary,
  buildReportChartSummary,
  compareReportingPeriods,
  evaluateFreshness,
  filterReports,
  getApplicableNoiseFramework,
  getNoticeChangesForAirport,
  getReportFilterOptions,
  isSafeHttpUrl,
  parseIsoDateUtc,
  scanSensitiveInput,
  validateReportRecord,
} from './noiseEngine.js';
import { clearDraftState, loadDraftState, saveDraftState } from './storage.js';
import { NOISE_LANGUAGES, NOISE_METRIC_GLOSSARY } from './translations.js';

describe('noiseEngine unit tests (#6226)', () => {
  describe('URL and date safety boundaries', () => {
    it('allows only http and https URLs', () => {
      expect(isSafeHttpUrl('https://www.dgca.gov.in')).toBe(true);
      expect(isSafeHttpUrl('http://cpcb.gov.in')).toBe(true);
      expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeHttpUrl('data:text/html,<script>1</script>')).toBe(false);
      expect(isSafeHttpUrl('ftp://example.com')).toBe(false);
      expect(isSafeHttpUrl('')).toBe(false);
      expect(isSafeHttpUrl(null)).toBe(false);
    });

    it('rejects impossible calendar dates', () => {
      expect(parseIsoDateUtc('2026-12-26')).not.toBeNull();
      expect(parseIsoDateUtc('2026-02-30')).toBeNull();
      expect(parseIsoDateUtc('2026-13-01')).toBeNull();
      expect(parseIsoDateUtc('26-12-2026')).toBeNull();
    });

    it('evaluates exact freshness, staleness, retroactive, and future date boundaries', () => {
      // Exact 180-day threshold is still current; 181 days is stale.
      const exactly180 = evaluateFreshness(
        { publicationDate: '2026-06-29', effectiveDate: '2026-06-29', lastVerifiedDate: '2026-06-29' },
        '2026-12-26',
        180,
      );
      expect(exactly180.status).toBe('current');
      expect(exactly180.isStale).toBe(false);
      expect(exactly180.daysSinceVerified).toBe(180);

      const day181 = evaluateFreshness(
        { publicationDate: '2026-06-28', effectiveDate: '2026-06-28', lastVerifiedDate: '2026-06-28' },
        '2026-12-26',
        180,
      );
      expect(day181.status).toBe('stale');
      expect(day181.isStale).toBe(true);
      expect(day181.daysSinceVerified).toBe(181);

      const futureEff = evaluateFreshness(
        { publicationDate: '2026-12-26', effectiveDate: '2027-01-15', lastVerifiedDate: '2026-12-26' },
        '2026-12-26',
      );
      expect(futureEff.status).toBe('future_effective');

      const retroactive = evaluateFreshness(
        { publicationDate: '2026-12-20', effectiveDate: '2026-12-01', lastVerifiedDate: '2026-12-26' },
        '2026-12-26',
      );
      expect(retroactive.status).toBe('current');
      expect(retroactive.warnings.some((w) => w.includes('retroactive'))).toBe(true);

      const unverified = evaluateFreshness({}, '2026-12-26');
      expect(unverified.status).toBe('unverified');
      expect(unverified.isStale).toBe(true);

      const badRef = evaluateFreshness({}, 'not-a-date');
      expect(badRef.status).toBe('invalid_reference');
    });
  });

  describe('jurisdiction-specific G.S.R. 568(E) thresholds', () => {
    it('classifies airport annual movement boundary values accurately', () => {
      expect(getApplicableNoiseFramework(14999).id).toBe('exempt');
      expect(getApplicableNoiseFramework(14999).appliesGsr568e).toBe(false);
      expect(getApplicableNoiseFramework(15000).id).toBe('other');
      expect(getApplicableNoiseFramework(15000).dayLimitDbA).toBe(65);
      expect(getApplicableNoiseFramework(15000).nightLimitDbA).toBe(60);
      expect(getApplicableNoiseFramework(50000).id).toBe('other');
      expect(getApplicableNoiseFramework(50001).id).toBe('busy');
      expect(getApplicableNoiseFramework(50001).dayLimitDbA).toBe(75);
      expect(getApplicableNoiseFramework(50001).nightLimitDbA).toBe(65);
      expect(getApplicableNoiseFramework(50001).requiresLmaxPublication).toBe(true);
      expect(getApplicableNoiseFramework(-5).id).toBe('unknown');
      expect(getApplicableNoiseFramework('invalid').id).toBe('unknown');
    });
  });

  describe('catalog provenance & validation', () => {
    it('ensures every official regulatory source has safe URLs and explicit dates', () => {
      for (const src of OFFICIAL_REGULATORY_SOURCES) {
        expect(isSafeHttpUrl(src.officialSourceUrl)).toBe(true);
        expect(parseIsoDateUtc(src.publicationDate)).not.toBeNull();
        expect(parseIsoDateUtc(src.effectiveDate)).not.toBeNull();
        expect(parseIsoDateUtc(src.lastVerifiedDate)).not.toBeNull();
        expect(src.jurisdiction.length).toBeGreaterThan(3);
      }
    });

    it('flags incomplete reports, relocated stations, superseded versions, and unavailable sources', () => {
      const q2v1 = MONITORING_REPORTS.find((r) => r.id === 'DEL-2026-Q2-v1');
      const v1Check = validateReportRecord(q2v1, CATALOG_REFERENCE_DATE);
      expect(v1Check.issues.some((i) => i.includes('incomplete / partial'))).toBe(true);
      expect(v1Check.issues.some((i) => i.includes('Superseded revision'))).toBe(true);
      expect(v1Check.issues.some((i) => i.includes('missing a day or night LAeq'))).toBe(true);

      const q3 = MONITORING_REPORTS.find((r) => r.id === 'DEL-2026-Q3-v1');
      const q3Check = validateReportRecord(q3, CATALOG_REFERENCE_DATE);
      expect(q3Check.issues.some((i) => i.includes('NMT-DEMO-2') && i.includes('relocated'))).toBe(true);

      const unavailable = MONITORING_REPORTS.find((r) => r.id === 'DEMO-REGIONAL-UNAVAILABLE');
      const unavailCheck = validateReportRecord(unavailable, CATALOG_REFERENCE_DATE);
      expect(unavailCheck.issues.some((i) => i.includes('unavailable'))).toBe(true);

      const badDb = {
        ...q3,
        id: 'BAD-DB',
        officialSourceUrl: 'javascript:bad()',
        measuredStations: [{ stationId: 'S1', status: 'active', laeqDay: 210, laeqNight: -4 }],
      };
      const badCheck = validateReportRecord(badDb, CATALOG_REFERENCE_DATE);
      expect(badCheck.valid).toBe(false);
      expect(badCheck.issues.some((i) => i.includes('unsafe scheme'))).toBe(true);
      expect(badCheck.issues.some((i) => i.includes('implausible LAeq day'))).toBe(true);
      expect(badCheck.issues.some((i) => i.includes('implausible LAeq night'))).toBe(true);
    });
  });

  describe('indexing and filtering', () => {
    it('filters by airport, period, authority, status, and search query', () => {
      expect(filterReports(MONITORING_REPORTS, { airportCode: 'VOHS' }).map((r) => r.id)).toEqual(['HYD-2026-Q3-v1']);
      expect(filterReports(MONITORING_REPORTS, { period: '2026-Q2' })).toHaveLength(2);
      expect(filterReports(MONITORING_REPORTS, { status: 'superseded' }).map((r) => r.id)).toEqual(['DEL-2026-Q2-v1']);
      expect(filterReports(MONITORING_REPORTS, { search: 'North-West Approach' })).toHaveLength(3);
      expect(filterReports(MONITORING_REPORTS, { search: 'HYD-NMT-DEMO-2' }).map((r) => r.id)).toEqual(['HYD-2026-Q3-v1']);
      expect(filterReports(MONITORING_REPORTS, { search: 'NMT-DEMO-2' })).toHaveLength(5);
      expect(filterReports(MONITORING_REPORTS, { search: 'nonexistent-xyz' })).toHaveLength(0);

      const opts = getReportFilterOptions(MONITORING_REPORTS);
      expect(opts.airports.length).toBeGreaterThanOrEqual(4);
      expect(opts.periods).toContain('2026-Q2');
      expect(opts.authorities.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('consistent-metric cross-period comparison', () => {
    it('computes deltas safely, flags station relocations, and never treats missing values as zero', () => {
      const q2v1 = MONITORING_REPORTS.find((r) => r.id === 'DEL-2026-Q2-v1');
      const q2v2 = MONITORING_REPORTS.find((r) => r.id === 'DEL-2026-Q2-v2');
      const q3 = MONITORING_REPORTS.find((r) => r.id === 'DEL-2026-Q3-v1');

      const relocCmp = compareReportingPeriods(q2v2, q3, 'laeqDay');
      expect(relocCmp.ok).toBe(true);
      const nmt2 = relocCmp.rows.find((r) => r.stationId === 'NMT-DEMO-2');
      expect(nmt2.locationChanged).toBe(true);
      expect(nmt2.delta).toBe(-1.6);
      expect(relocCmp.warnings.some((w) => w.includes('NMT-DEMO-2'))).toBe(true);
      expect(relocCmp.textAlternative).toContain(NON_COMPLIANCE_DISCLAIMER);

      const incompleteCmp = compareReportingPeriods(q2v1, q2v2, 'laeqNight');
      const nmt3 = incompleteCmp.rows.find((r) => r.stationId === 'NMT-DEMO-3');
      expect(nmt3.baselineValue).toBeNull();
      expect(nmt3.delta).toBeNull();
      expect(incompleteCmp.warnings.some((w) => w.includes('SUPERSEDED'))).toBe(true);
      expect(incompleteCmp.warnings.some((w) => w.includes('incomplete'))).toBe(true);

      const lmaxCmp = compareReportingPeriods(q2v2, q3, 'lmaxObserved');
      expect(lmaxCmp.warnings.some((w) => w.includes('Lmax'))).toBe(true);

      const mismatch = compareReportingPeriods(
        { ...q2v2, metricsUnit: 'dB(A)' },
        { ...q3, metricsUnit: 'dB(C)' },
        'laeqDay',
      );
      expect(mismatch.ok).toBe(false);
      expect(mismatch.error).toContain('Unit mismatch');

      expect(compareReportingPeriods(q2v2, q3, 'invalidMetric').ok).toBe(false);
    });
  });

  describe('charts, notices, translations, privacy redaction, and storage', () => {
    it('builds accessible chart text alternatives and handles empty station sets', () => {
      const q3 = MONITORING_REPORTS.find((r) => r.id === 'DEL-2026-Q3-v1');
      const chart = buildReportChartSummary(q3);
      expect(chart.bars).toHaveLength(3);
      expect(chart.textAlternative).toContain('NMT-DEMO-1');
      expect(chart.textAlternative).toContain('do not by themselves prove regulatory non-compliance');

      const emptyChart = buildReportChartSummary({ id: 'EMPTY', measuredStations: [] });
      expect(emptyChart.bars).toEqual([]);
      expect(emptyChart.textAlternative).toContain('No measured station data');
    });

    it('sorts notice changes chronologically descending and filters by airport', () => {
      const delNotices = getNoticeChangesForAirport(NOTICE_CHANGES, 'VIDP');
      expect(delNotices.length).toBeGreaterThanOrEqual(3);
      expect(delNotices[0].effectiveDate >= delNotices[1].effectiveDate).toBe(true);
      expect(delNotices.every((n) => n.airportCode === 'VIDP')).toBe(true);
    });

    it('provides multilingual explanations for every glossary term across all supported languages', () => {
      const codes = NOISE_LANGUAGES.map((l) => l.code);
      expect(codes).toEqual(['en', 'hi', 'bn', 'ta']);
      for (const term of NOISE_METRIC_GLOSSARY) {
        for (const code of codes) {
          expect(term.labels[code]?.name).toBeTruthy();
          expect(term.labels[code]?.explanation).toBeTruthy();
          expect(term.labels[code]?.caveat).toBeTruthy();
        }
      }
    });

    it('scans and redacts personal identifiers in community query summaries', () => {
      const scan = scanSensitiveInput(
        'Contact me at user@example.com or 9876543210, ID 1234 5678 9012, PAN ABCDE1234F, Flat 12B.',
      );
      expect(scan.hasSensitiveData).toBe(true);
      expect(scan.redacted).not.toContain('user@example.com');
      expect(scan.redacted).not.toContain('9876543210');
      expect(scan.redacted).not.toContain('1234 5678 9012');
      expect(scan.redacted).not.toContain('ABCDE1234F');
      expect(scan.redacted).not.toContain('Flat 12B');

      const packet = buildCommunityQuerySummary({
        airport: AIRPORT_INDEX[0],
        report: MONITORING_REPORTS[1],
        observationDate: '2026-12-20',
        timeWindow: '22:30–23:15 IST',
        approximateArea: 'Flat 4A near east corridor',
        notes: 'Email test@example.com for callback',
        checkedItems: ['Confirmed airport code'],
      });
      expect(packet.hasRedactions).toBe(true);
      expect(packet.text).not.toContain('test@example.com');
      expect(packet.text).not.toContain('Flat 4A');
      expect(packet.text).toContain(NON_COMPLIANCE_DISCLAIMER);
    });

    it('persists and clears draft state safely with memory fallback', () => {
      const suffix = 'unit-test';
      saveDraftState(suffix, { obsDate: '2026-12-20' });
      expect(loadDraftState(suffix).state).toEqual({ obsDate: '2026-12-20' });
      clearDraftState(suffix);
      expect(loadDraftState(suffix).state).toBeNull();
    });
  });
});
