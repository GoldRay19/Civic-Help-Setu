import { describe, expect, it } from 'vitest';
import { sourceCatalog, validateSourceCatalog } from './catalog.js';
import { filterReports, ingestReports, sourceFreshness, sourceReviewStatus, validateObservation, validateReport } from './model.js';

const report = (overrides = {}) => ({
  id: 'sample-series-1', version: 1, previousVersion: null, recordOrigin: 'user-transcribed',
  jurisdiction: { country: 'India', state: 'Example State', district: 'Example District', block: 'Block A', ward: null, supplyZone: 'Zone A' },
  laboratory: { name: 'Example public laboratory', responsibleAuthority: 'Example State water department' },
  sampling: { id: 'sample-1', date: '2026-11-01', sampleType: 'laboratory sample' },
  report: { id: 'report-1', reportDate: '2026-11-05', parameters: [{ code: 'pH', name: 'pH', value: null, unit: 'pH units', method: null }], source: {
    title: 'Example public report', authority: 'Example authority', url: 'https://example.gov.in/report/1', publicationDate: '2026-11-05',
    lastVerifiedDate: '2026-12-01', retrievedAt: '2026-12-28T12:00:00.000Z', checksum: null,
  } },
  ...overrides,
});

describe('water quality report provenance model', () => {
  it('keeps the source catalogue small, stable, dated and on HTTPS', () => {
    expect(validateSourceCatalog()).toEqual([]);
    expect(new Set(sourceCatalog.map(row => row.id)).size).toBe(sourceCatalog.length);
    expect(sourceCatalog.every(row => row.source.url.startsWith('https://') && row.source.checked)).toBe(true);
    expect(sourceCatalog.find(row => row.id === 'jjm-wqmis-public-report').source.publicationDate).toBeNull();
  });

  it('accepts a missing parameter value as unknown and refuses unsupported or malformed fields', () => {
    expect(validateReport(report())).toEqual([]);
    expect(validateReport({ ...report(), accountNumber: 'not allowed' }).join(' ')).toContain('unsupported fields');
    expect(validateReport(report({ sampling: { id: 'sample-1', date: '2026-02-30', sampleType: 'lab' } })).join(' ')).toContain('Sampling ID');
    expect(validateReport(report({ report: { ...report().report, source: { ...report().report.source, url: 'javascript:alert(1)' } } })).join(' ')).toContain('HTTPS URL');
  });

  it('deduplicates identical rows, holds conflicting duplicate versions and preserves version relationships', () => {
    const v2 = { ...report({ version: 2, previousVersion: 1 }), report: { ...report().report, id: 'report-2', reportDate: '2026-12-02', source: { ...report().report.source, publicationDate: '2026-12-02', lastVerifiedDate: '2026-12-10' } } };
    const imported = ingestReports({ schemaVersion: 1, records: [report(), report(), v2] }, '2026-12-28');
    expect(imported.records.map(row => `${row.id}@${row.version}`)).toEqual(['sample-series-1@1', 'sample-series-1@2']);
    expect(imported.issues).toEqual([]);
    const conflict = ingestReports([report(), report({ report: { ...report().report, id: 'report-other' } })], '2026-12-28');
    expect(conflict.records).toEqual([]);
    expect(conflict.issues[0].code).toBe('conflicting-duplicate');
    const missingPrevious = ingestReports([v2], '2026-12-28');
    expect(missingPrevious.issues[0].code).toBe('missing-version');
  });

  it('rejects future dates and duplicate report parameter keys', () => {
    expect(ingestReports([report({ sampling: { id: 'sample-1', date: '2027-01-01', sampleType: 'lab' } })], '2026-12-28').issues[0].code).toBe('future-date');
    const duplicate = report({ report: { ...report().report, parameters: [report().report.parameters[0], report().report.parameters[0]] } });
    expect(validateReport(duplicate).join(' ')).toContain('Duplicate parameter');
    const reversed = report({ report: { ...report().report, reportDate: '2026-10-30' } });
    expect(ingestReports([reversed], '2026-12-28').issues[0].code).toBe('inconsistent-dates');
  });

  it('filters by jurisdiction, ward, lab, parameter, date and sorts deterministically', () => {
    const later = { ...report({ id: 'sample-series-2', sampling: { id: 'sample-2', date: '2026-12-01', sampleType: 'lab' } }) };
    const rows = [report(), later];
    expect(filterReports(rows, { state: 'Example State', district: 'Example District', laboratory: 'Example public laboratory', parameter: 'pH' }).map(row => row.id)).toEqual(['sample-series-2', 'sample-series-1']);
    expect(filterReports(rows, { ward: 'Ward 7' })).toEqual([]);
    expect(filterReports(rows, { query: 'pH' })).toHaveLength(2);
  });

  it('marks stale or missing source review as unknown and does not imply sample safety', () => {
    expect(sourceFreshness(report().report.source, '2026-12-28')).toBe('reviewed-recently');
    expect(sourceFreshness(report().report.source, '2027-04-01')).toBe('stale');
    expect(sourceFreshness({ lastVerifiedDate: null }, '2026-12-28')).toBe('unverified');
    expect(sourceReviewStatus(sourceCatalog[0], null, '2026-12-28')).toBe('review-unavailable');
    expect(report().report.parameters[0].value).toBeNull();
  });

  it('keeps observations coarse and rejects personal identifiers, credentials and unsupported fields', () => {
    const valid = { state: 'Example State', district: 'Example District', ward: null, date: '2026-12-28', category: 'appearance', note: 'Water looked cloudy at a public standpost.' };
    expect(validateObservation(valid, '2026-12-28')).toEqual([]);
    expect(validateObservation({ ...valid, note: 'Call 9876543210 about this.' }, '2026-12-28').join(' ')).toContain('without personal identifiers');
    expect(validateObservation({ ...valid, coordinates: '12.3, 45.6' }, '2026-12-28').join(' ')).toContain('unsupported fields');
    expect(validateObservation({ ...valid, date: '2026-12-29' }, '2026-12-28')).not.toEqual([]);
  });
});
