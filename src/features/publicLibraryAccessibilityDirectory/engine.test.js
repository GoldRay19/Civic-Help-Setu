import { describe, expect, it } from 'vitest';
import {
  buildDirectoryRecords,
  buildGovernanceSummary,
  buildSourceAuditRows,
  evaluateFreshness,
  exportGovernanceBundleJson,
  exportRecordsAsCsv,
  filterDirectoryRecords,
  resolveServiceWorkflow,
} from './engine.js';

describe('freshness and transparency evaluation', () => {
  it('classifies fresh, aging, stale, future, missing, conflicting, expired, and unavailable states', () => {
    expect(
      evaluateFreshness({
        lastVerifiedDate: '2026-12-01',
        sourceUrl: 'https://dpl.gov.in',
        referenceDate: '2026-12-29',
      }).code
    ).toBe('fresh');

    expect(
      evaluateFreshness({
        lastVerifiedDate: '2026-09-01',
        sourceUrl: 'https://dpl.gov.in',
        reviewCadenceDays: 90,
        referenceDate: '2026-12-29',
      }).code
    ).toBe('aging');

    expect(
      evaluateFreshness({
        lastVerifiedDate: '2024-01-10',
        sourceUrl: 'https://statelibrary.kerala.gov.in/rules',
        referenceDate: '2026-12-29',
      }).code
    ).toBe('stale');

    expect(
      evaluateFreshness({
        lastVerifiedDate: '2027-01-10',
        sourceUrl: 'https://dpl.gov.in',
        referenceDate: '2026-12-29',
      }).code
    ).toBe('future_date');

    expect(
      evaluateFreshness({
        lastVerifiedDate: '',
        sourceUrl: 'https://dpl.gov.in',
        referenceDate: '2026-12-29',
      }).code
    ).toBe('missing_date');

    expect(
      evaluateFreshness({
        lastVerifiedDate: '2026-12-20',
        sourceUrl: '',
        referenceDate: '2026-12-29',
      }).code
    ).toBe('missing_source');

    expect(
      evaluateFreshness({
        recordStatus: 'conflicting',
        lastVerifiedDate: '2026-12-20',
        sourceUrl: 'https://dpl.gov.in',
      }).code
    ).toBe('conflicting');

    expect(
      evaluateFreshness({
        recordStatus: 'expired',
        lastVerifiedDate: '2026-12-20',
        sourceUrl: 'https://dpl.gov.in',
      }).code
    ).toBe('expired');

    expect(
      evaluateFreshness({
        recordStatus: 'unavailable',
        lastVerifiedDate: '2026-12-20',
        sourceUrl: 'https://dpl.gov.in',
      }).code
    ).toBe('unavailable');
  });
});

describe('directory building, overrides, and filtering', () => {
  it('merges verified seed facilities, specialist access entries, and illustrative edge cases', () => {
    const records = buildDirectoryRecords({ referenceDate: '2026-12-29' });
    expect(records.length).toBeGreaterThanOrEqual(9);

    const kerala = records.find((r) => r.id === 'kerala-state-central-library-trivandrum');
    expect(kerala.freshness.code).toBe('stale');

    const du = records.find((r) => r.id === 'du-braille-library');
    expect(du.accessibility.wheelchairAccessible).toBe('unknown');
    expect(du.accessibility.brailleSection).toBe('available');

    const conflict = records.find((r) => r.dataKind === 'illustrative_edge_case');
    expect(conflict.freshness.code).toBe('conflicting');
  });

  it('applies local administrator overrides cleanly', () => {
    const records = buildDirectoryRecords({
      referenceDate: '2026-12-29',
      adminOverrides: {
        'kerala-state-central-library-trivandrum': {
          libraryId: 'kerala-state-central-library-trivandrum',
          sourceUrl: 'https://statelibrary.kerala.gov.in/rules',
          lastVerifiedDate: '2026-12-28',
          ownerRole: 'Updated Kerala Steward',
          recordStatus: 'verified',
          wheelchairAccessible: 'available',
        },
      },
    });
    const kerala = records.find((r) => r.id === 'kerala-state-central-library-trivandrum');
    expect(kerala.hasLocalOverride).toBe(true);
    expect(kerala.freshness.code).toBe('fresh');
    expect(kerala.auditMetadata.ownerRole).toBe('Updated Kerala Steward');
  });

  it('filters by query, state, accessibility attribute, freshness, and illustrative toggle', () => {
    const records = buildDirectoryRecords({ referenceDate: '2026-12-29' });
    expect(filterDirectoryRecords(records, { state: 'Tamil Nadu' })).toHaveLength(1);
    expect(
      filterDirectoryRecords(records, { accessibilityNeed: 'brailleSection' }).every(
        (r) => r.accessibility.brailleSection === 'available'
      )
    ).toBe(true);
    expect(
      filterDirectoryRecords(records, { includeIllustrative: false }).some(
        (r) => r.dataKind === 'illustrative_edge_case'
      )
    ).toBe(false);
    expect(filterDirectoryRecords(records, { query: 'zzz-no-match' })).toHaveLength(0);
    expect(filterDirectoryRecords(records, { freshness: 'stale' }).some((r) => r.id === 'kerala-state-central-library-trivandrum')).toBe(true);
  });
});

describe('jurisdiction-aware workflow routing and exports', () => {
  const records = buildDirectoryRecords({ referenceDate: '2026-12-29' });

  it('routes central institutions to CPGRAMS/CCPD and includes facility documents for membership', () => {
    const dpl = records.find((r) => r.id === 'delhi-public-library-central');
    const workflow = resolveServiceWorkflow({ library: dpl, intent: 'membership' });
    expect(workflow.isCentralJurisdiction).toBe(true);
    expect(workflow.escalationChannels.some((c) => c.url.includes('pgportal.gov.in'))).toBe(true);
    expect(workflow.checklist.length).toBeGreaterThan(4);
  });

  it('routes state disability-access workflows with RPwD/CCPD reference and stale warnings', () => {
    const kerala = records.find((r) => r.id === 'kerala-state-central-library-trivandrum');
    const workflow = resolveServiceWorkflow({ library: kerala, intent: 'disability_access' });
    expect(workflow.isCentralJurisdiction).toBe(false);
    expect(workflow.escalationChannels.some((c) => c.url.includes('ccdisabilities.nic.in'))).toBe(true);
    expect(workflow.warnings.some((w) => w.toLowerCase().includes('stale'))).toBe(true);
  });

  it('handles missing library selection gracefully without inventing data', () => {
    const workflow = resolveServiceWorkflow({ library: null, intent: 'complaint' });
    expect(workflow.warnings.length).toBeGreaterThan(0);
    expect(workflow.officialPortalUrl).toBe('');
  });

  it('builds governance metrics, source audit rows, and safe CSV/JSON exports', () => {
    const summary = buildGovernanceSummary(records, [{ id: 'c1', status: 'pending' }]);
    expect(summary.total).toBe(records.length);
    expect(summary.pendingCorrections).toBe(1);

    const auditRows = buildSourceAuditRows(records, '2026-12-29');
    expect(auditRows.length).toBeGreaterThan(records.length);

    const csv = exportRecordsAsCsv(records);
    expect(csv).toContain('Update Owner');
    expect(csv).toContain('Delhi Public Library');

    const json = JSON.parse(
      exportGovernanceBundleJson({
        records,
        corrections: [],
        adminOverrides: {},
        auditLog: [],
        referenceDate: '2026-12-29',
      })
    );
    expect(json.recordCount).toBe(records.length);
    expect(json.independentPlatformNotice).toContain('not an official government filing');
  });
});
