import { describe, it, expect } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  SCHEMA_VERSION,
  daysBetweenDates,
  isOfficialGovernmentUrl,
  isValidCalendarDate,
  isValidLicenceReferenceFormat,
  migrateLegacyCentreRecord,
  validateDirectoryDataset,
  validateProvenance,
} from './schemas.js';
import { LEGACY_V09_SAMPLE_RECORD, createInitialDataset } from './catalog.js';
import {
  buildFilterOptions,
  classifySourceHealth,
  enrichCentreRecord,
  evaluateLicenceWindow,
  evaluateProvenanceFreshness,
  exportDirectoryCsv,
  exportDirectoryJson,
  filterCentres,
  formatReportSummaryText,
  summarizeDirectoryHealth,
  validateAndCreateLocalReport,
} from './engine.js';

describe('schemas and date/URL validation (#6442)', () => {
  it('validates real calendar dates and rejects invalid ones', () => {
    expect(isValidCalendarDate('2026-12-29')).toBe(true);
    expect(isValidCalendarDate('2024-02-29')).toBe(true);
    expect(isValidCalendarDate('2025-02-29')).toBe(false);
    expect(isValidCalendarDate('2026-02-30')).toBe(false);
    expect(isValidCalendarDate('29-12-2026')).toBe(false);
    expect(daysBetweenDates('2026-12-01', '2026-12-29')).toBe(28);
  });

  it('recognizes only HTTPS .gov.in and .nic.in domains as official government URLs', () => {
    expect(isOfficialGovernmentUrl('https://eraktkosh.mohfw.gov.in')).toBe(true);
    expect(isOfficialGovernmentUrl('https://cdsco.gov.in')).toBe(true);
    expect(isOfficialGovernmentUrl('https://health.nic.in/portal')).toBe(true);
    expect(isOfficialGovernmentUrl('http://eraktkosh.mohfw.gov.in')).toBe(false);
    expect(isOfficialGovernmentUrl('https://gov.in.evil.example')).toBe(false);
    expect(isOfficialGovernmentUrl('https://example.com')).toBe(false);
    expect(isOfficialGovernmentUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates licence reference format without claiming official verification', () => {
    const demo = isValidLicenceReferenceFormat('mh-demo-28c-0001');
    expect(demo.valid).toBe(true);
    expect(demo.isSyntheticSample).toBe(true);
    expect(demo.reason).toMatch(/synthetic demo/i);

    const realLooking = isValidLicenceReferenceFormat('KA/28C/2026/019');
    expect(realLooking.valid).toBe(true);
    expect(realLooking.isSyntheticSample).toBe(false);
    expect(realLooking.reason).toMatch(/verify live/i);

    expect(isValidLicenceReferenceFormat('').valid).toBe(false);
    expect(isValidLicenceReferenceFormat('bad').valid).toBe(false);
    expect(isValidLicenceReferenceFormat('<script>').valid).toBe(false);

    const phone = isValidLicenceReferenceFormat('9876543210');
    expect(phone.valid).toBe(false);
    expect(phone.containsSensitiveData).toBe(true);
    expect(phone.reason).toMatch(/personal or sensitive data/i);

    const aadhaar = isValidLicenceReferenceFormat('1234 5678 9012');
    expect(aadhaar.valid).toBe(false);
    expect(aadhaar.containsSensitiveData).toBe(true);
  });

  it('validates provenance ordering and rejects future dates', () => {
    expect(
      validateProvenance(
        {
          sourceName: 'e-RaktKosh',
          sourceUrl: 'https://eraktkosh.mohfw.gov.in',
          jurisdiction: 'All India',
          publishedAt: '2026-11-01',
          lastVerifiedDate: '2026-12-10',
        },
        DEFAULT_REFERENCE_DATE,
      ).valid,
    ).toBe(true);

    const bad = validateProvenance(
      {
        sourceName: 'Test',
        sourceUrl: 'https://example.org',
        jurisdiction: 'Maharashtra',
        publishedAt: '2026-12-15',
        lastVerifiedDate: '2026-12-01',
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('migrates legacy v0.9.0 records without inventing missing URLs or dates', () => {
    const migrated = migrateLegacyCentreRecord(LEGACY_V09_SAMPLE_RECORD);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(migrated.provenance.sourceUrl).toBe('');
    expect(migrated.provenance.lastVerifiedDate).toBe('');
    expect(migrated.liveStockConnected).toBe(false);
  });

  it('validates the full initial multi-state dataset', () => {
    const dataset = createInitialDataset();
    const result = validateDirectoryDataset(dataset);
    expect(result.valid).toBe(true);
    expect(dataset.centres.every((c) => c.liveStockConnected === false)).toBe(true);
  });
});

describe('source health, freshness, filtering, and exports (#6442)', () => {
  const dataset = createInitialDataset();
  const authoritiesById = new Map(dataset.authorities.map((a) => [a.id, a]));
  const enriched = dataset.centres.map((c) =>
    enrichCentreRecord(c, authoritiesById, DEFAULT_REFERENCE_DATE),
  );
  const centresById = new Map(enriched.map((c) => [c.id, c]));

  it('classifies every source-health state accurately with priority precedence', () => {
    const summary = summarizeDirectoryHealth(enriched);
    expect(summary.total).toBe(9);
    expect(summary.healthy).toBe(3);
    expect(summary.review_due_soon).toBe(2);
    expect(summary.stale).toBe(1);
    expect(summary.unavailable).toBe(1);
    expect(summary.conflicting).toBe(1);
    expect(summary.missing_provenance).toBe(1);
  });

  it('flags future verification date as review_due_soon clock skew', () => {
    const futureCentre = {
      ...dataset.centres[0],
      provenance: {
        ...dataset.centres[0].provenance,
        lastVerifiedDate: '2027-01-15',
      },
    };
    const health = classifySourceHealth(futureCentre, DEFAULT_REFERENCE_DATE);
    expect(health.status).toBe('review_due_soon');
    expect(health.reasons[0]).toMatch(/clock skew/i);
  });

  it('reuses evaluateProvenanceFreshness consistently across non-centre records', () => {
    expect(
      evaluateProvenanceFreshness(
        {
          url: 'https://dckerala.gov.in',
          lastVerifiedDate: '2026-07-10',
          jurisdiction: 'Kerala',
          retrievalStatus: 'ok',
        },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('stale');
    expect(
      evaluateProvenanceFreshness(
        {
          url: 'https://drugscontrol.karnataka.gov.in',
          lastVerifiedDate: '2026-10-15',
          jurisdiction: 'Karnataka',
          retrievalStatus: 'ok',
        },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('review_due_soon');
    expect(
      evaluateProvenanceFreshness(
        {
          url: 'https://fsdaup.gov.in',
          lastVerifiedDate: '2026-05-02',
          jurisdiction: 'Uttar Pradesh',
          retrievalStatus: 'unavailable',
        },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('unavailable');
    expect(
      evaluateProvenanceFreshness(
        {
          url: 'https://example.org',
          lastVerifiedDate: '2026-12-20',
          jurisdiction: 'All India',
          retrievalStatus: 'ok',
        },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('missing_provenance');
    expect(
      evaluateProvenanceFreshness(
        {
          url: 'https://cdsco.gov.in',
          lastVerifiedDate: '2026-12-18',
          jurisdiction: 'All India',
          retrievalStatus: 'ok',
        },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('healthy');
  });

  it('evaluates licence validity windows purely as date math', () => {
    expect(evaluateLicenceWindow({ validUntil: '2026-10-31' }, DEFAULT_REFERENCE_DATE).isExpired).toBe(true);
    expect(evaluateLicenceWindow({ validUntil: '2027-01-14' }, DEFAULT_REFERENCE_DATE).status).toBe('renewal_window');
    expect(evaluateLicenceWindow({ validUntil: '2029-03-31' }, DEFAULT_REFERENCE_DATE).status).toBe('within_listed_dates');
    expect(evaluateLicenceWindow({ validUntil: '' }, DEFAULT_REFERENCE_DATE).status).toBe('unknown');
  });

  it('withholds derived readiness summary when conflicting, unavailable, or missing provenance', () => {
    const conflict = enriched.find((c) => c.derived.sourceHealth.status === 'conflicting');
    const unavailable = enriched.find((c) => c.derived.sourceHealth.status === 'unavailable');
    const missing = enriched.find((c) => c.derived.sourceHealth.status === 'missing_provenance');
    expect(conflict.derived.advisoryWithheldReason).toMatch(/withheld/i);
    expect(unavailable.derived.advisoryWithheldReason).toMatch(/withheld/i);
    expect(missing.derived.advisoryWithheldReason).toMatch(/withheld/i);
  });

  it('filters across states, districts, components, voluntary desks, and freshness', () => {
    const options = buildFilterOptions(enriched);
    expect(options.states.length).toBeGreaterThanOrEqual(6);
    expect(options.districtsByState.MH).toEqual(['Nagpur', 'Pune']);

    expect(filterCentres(enriched, { stateCode: 'MH', district: 'Pune' })).toHaveLength(1);
    expect(filterCentres(enriched, { component: 'nat_testing' })).toHaveLength(2);
    expect(filterCentres(enriched, { voluntaryOnly: true }).every((c) => c.voluntaryDonationAccepted)).toBe(true);
    expect(filterCentres(enriched, { healthStatus: 'conflicting' })).toHaveLength(1);
    expect(filterCentres(enriched, { query: 'no-such-district-xyz' })).toHaveLength(0);

    const byFreshness = filterCentres(enriched, { sortBy: 'freshness' });
    expect(byFreshness[0].derived.sourceHealth.status).toBe('missing_provenance');
    expect(byFreshness[1].derived.sourceHealth.status).toBe('conflicting');
  });

  it('validates local incorrect-listing reports and never marks them as submitted', () => {
    const invalid = validateAndCreateLocalReport({ centreId: '', category: '', summary: 'short' }, centresById);
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.centreId).toBeTruthy();
    expect(invalid.errors.category).toBeTruthy();
    expect(invalid.errors.summary).toBeTruthy();

    const valid = validateAndCreateLocalReport(
      {
        centreId: 'centre-mh-pun-01',
        category: 'incorrect_contact_hours',
        userLicenceRef: 'MH-DEMO-28C-0001',
        supportingSourceUrl: 'https://eraktkosh.mohfw.gov.in',
        summary: 'Operating hours on notice board differ from portal listing for donor desk.',
      },
      centresById,
      '2026-12-29T10:00:00.000Z',
    );
    expect(valid.valid).toBe(true);
    expect(valid.report.submittedToGovernment).toBe(false);
    expect(valid.report.verifiedOfficial).toBe(false);
    expect(formatReportSummaryText(valid.report)).toContain('NOT SUBMITTED');

    const withPiiUrl = validateAndCreateLocalReport(
      {
        centreId: 'centre-mh-pun-01',
        category: 'broken_or_stale_official_link',
        supportingSourceUrl: 'https://example.org/list?email=user@example.org',
        summary: 'External listing link exposes incorrect hours for this district desk.',
      },
      centresById,
      '2026-12-29T10:00:00.000Z',
    );
    expect(withPiiUrl.valid).toBe(true);
    expect(withPiiUrl.report.redactionApplied).toBe(true);
    expect(withPiiUrl.report.supportingSourceUrl).toContain('[REDACTED-EMAIL]');
    expect(withPiiUrl.report.supportingSourceUrl).not.toContain('user@example.org');
  });

  it('neutralizes CSV formulas and preserves provenance + disclaimer in CSV/JSON exports', () => {
    const evilCentre = {
      ...enriched[0],
      name: '=HYPERLINK("https://evil.example","click")',
    };
    const csv = exportDirectoryCsv([evilCentre]);
    expect(csv).toContain('"\'=HYPERLINK');
    expect(csv).toContain('official_source_url');
    expect(csv).toContain('https://fda.maharashtra.gov.in');
    expect(csv).toContain('does NOT connect to live blood-component stock');

    const parsed = JSON.parse(exportDirectoryJson(enriched, DEFAULT_REFERENCE_DATE));
    expect(parsed.liveStockConnected).toBe(false);
    expect(parsed.localDraftReportsIncluded).toBe(false);
    expect(parsed.disclaimer).toMatch(/does NOT connect/i);
    expect(parsed.centres).toHaveLength(9);
  });
});
