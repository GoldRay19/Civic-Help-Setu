import { describe, expect, it } from 'vitest';
import {
  DEMO_WATER_POINTS,
  WATER_AMENITIES,
  WATER_REPORT_KEY,
  WATER_CORRECTION_KEY,
  buildWaterReportExport,
  calculateDistanceKm,
  createWaterAuditEvent,
  createWaterCorrectionRequest,
  createWaterReport,
  filterWaterPoints,
  formatOperationalStatus,
  moderateWaterCorrection,
  moderateWaterReport,
  readWaterAudit,
  readWaterCorrections,
  readWaterReports,
  saveWaterAudit,
  saveWaterCorrections,
  saveWaterReports,
  sortWaterPointsByDistance,
  updateWaterFollowUp,
  validateDirectoryRecord,
  validateWaterReport,
  waterQualitySummary,
} from './waterPointDirectoryService';

const point = {
  id: 'water-point-01',
  name: 'Ward Community Tap',
  locality: 'Ward 3',
  district: 'Central district',
  facilityType: 'Public tap',
  operationalStatus: 'unknown',
  qualityStatus: 'unknown',
  accessibility: { 'step-free-approach': 'yes' },
  sourceType: 'official',
  sourceUrl: 'https://municipal.example.gov.in/water-points/01',
  latitude: 28.6,
  longitude: 77.2,
};

const storageDouble = () => {
  const values = new Map();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
};

describe('public water point directory and civic location data', () => {
  it('filters by facility, locality, district and accessibility', () => {
    expect(filterWaterPoints([point], { query: 'ward' })).toHaveLength(1);
    expect(filterWaterPoints([point], { district: 'central' })).toHaveLength(1);
    expect(filterWaterPoints([point], { facilityType: 'Kiosk' })).toHaveLength(0);
    expect(filterWaterPoints([point], { accessibility: 'step-free-approach' })).toHaveLength(1);
    expect(filterWaterPoints([point], { accessibility: 'lighting' })).toHaveLength(0);
  });

  it('validates a facility record with optional coordinates and official source', () => {
    expect(validateDirectoryRecord(point).ok).toBe(true);
    expect(validateDirectoryRecord({ ...point, latitude: 95 }).ok).toBe(false);
    expect(validateDirectoryRecord({ ...point, longitude: null }).ok).toBe(false);
    expect(validateDirectoryRecord({ ...point, sourceUrl: 'http://example.gov.in' }).ok).toBe(false);
  });

  it('calculates geospatial distance and sorts only records with coordinates', () => {
    const distance = calculateDistanceKm({ latitude: 28.6, longitude: 77.2 }, { latitude: 28.61, longitude: 77.21 });
    expect(distance).toBeGreaterThan(0);
    expect(distance).toBeLessThan(2);
    expect(calculateDistanceKm({ latitude: 91, longitude: 0 }, point)).toBeNull();
    const sorted = sortWaterPointsByDistance([
      { ...point, id: 'far', latitude: 29, longitude: 77 },
      { ...point, id: 'near', latitude: 28.61, longitude: 77.21 },
      { ...point, id: 'unknown', latitude: null, longitude: null },
    ], { latitude: 28.6, longitude: 77.2 });
    expect(sorted[0].id).toBe('near');
    expect(sorted[2].id).toBe('unknown');
  });

  it('keeps all demonstration records fictional and status unknown', () => {
    expect(DEMO_WATER_POINTS.length).toBeGreaterThan(0);
    expect(DEMO_WATER_POINTS.every((item) => item.sourceType === 'demo')).toBe(true);
    expect(DEMO_WATER_POINTS.every((item) => item.operationalStatus === 'unknown')).toBe(true);
    expect(DEMO_WATER_POINTS.every((item) => item.qualityStatus === 'unknown')).toBe(true);
    expect(WATER_AMENITIES).toContain('step-free-approach');
  });

  it('formats operational state separately from water quality', () => {
    expect(formatOperationalStatus({ operationalStatus: 'working' })).toBe('Reported working');
    expect(formatOperationalStatus({ operationalStatus: 'not-working' })).toBe('Reported not working');
    expect(formatOperationalStatus({ operationalStatus: 'unknown' })).toBe('Operation unknown');
  });
});

describe('laboratory quality provenance', () => {
  it('does not infer potability without a dated, attributable HTTPS test', () => {
    expect(waterQualitySummary(point).status).toBe('unknown');
    const tested = waterQualitySummary({
      ...point,
      qualityStatus: 'tested',
      testDate: '2026-12-01',
      testingAuthority: 'Accredited laboratory',
      testSource: 'https://lab.example.gov.in/report/123',
    });
    expect(tested.status).toBe('tested');
    expect(tested.detail).toContain('not a guarantee of current quality');
  });

  it('marks stale and future laboratory tests for verification', () => {
    const source = { ...point, qualityStatus: 'tested', testDate: '2026-01-01', testingAuthority: 'Lab', testSource: 'https://lab.example.gov.in/report' };
    expect(waterQualitySummary(source, Date.parse('2026-12-28')).status).toBe('stale');
    expect(waterQualitySummary({ ...source, testDate: '2027-01-01' }, Date.parse('2026-12-28')).status).toBe('invalid');
  });
});

describe('maintenance reports and follow-up workflow', () => {
  it('validates report category, point ID and observation date', () => {
    expect(Object.keys(validateWaterReport({ pointId: 'water-point-01', issue: 'broken-tap', observedAt: '2026-12-28' }))).toHaveLength(0);
    expect(createWaterReport({ pointId: '', issue: 'invalid', observedAt: 'bad' }).ok).toBe(false);
  });

  it('rejects personal contact and identity details from report descriptions', () => {
    expect(validateWaterReport({ pointId: point.id, issue: 'other', observedAt: '2026-12-28', details: 'Call me 9876543210' }).details).toContain('Do not include');
    expect(validateWaterReport({ pointId: point.id, issue: 'other', observedAt: '2026-12-28', details: 'name@example.com' }).details).toContain('Do not include');
  });

  it('creates timestamped reports pending moderation and follow-up', () => {
    const result = createWaterReport({ pointId: point.id, issue: 'no-supply', observedAt: '2026-12-28', details: 'No water from public tap.' }, 'report-01');
    expect(result.ok).toBe(true);
    expect(result.record.moderationStatus).toBe('pending-review');
    expect(result.record.followUpStatus).toBe('not-submitted');
    expect(result.record.sourceType).toBe('citizen-report');
  });

  it('requires maintainer approval before a follow-up status can change', () => {
    const pending = createWaterReport({ pointId: point.id, issue: 'leakage', observedAt: '2026-12-28' }, 'report-02').record;
    expect(updateWaterFollowUp(pending, { actorRole: 'admin', status: 'in-progress', reason: 'Repair team assigned.' }).ok).toBe(false);
    const approved = moderateWaterReport(pending, { actorRole: 'admin', decision: 'approved', reason: 'Checked against maintenance log.' });
    expect(approved.ok).toBe(true);
    const followUp = updateWaterFollowUp(approved.record, { actorRole: 'admin', status: 'in-progress', reason: 'Repair team assigned.' });
    expect(followUp.ok).toBe(true);
    expect(followUp.record.followUpStatus).toBe('in-progress');
  });

  it('rejects moderation and follow-up changes from unauthorised roles', () => {
    const report = createWaterReport({ pointId: point.id, issue: 'broken-tap', observedAt: '2026-12-28' }, 'report-03').record;
    expect(moderateWaterReport(report, { actorRole: 'citizen', decision: 'approved', reason: 'Not authorised' }).ok).toBe(false);
    expect(moderateWaterReport(report, { actorRole: 'admin', decision: 'pending', reason: 'Invalid decision' }).ok).toBe(false);
  });
});

describe('directory correction, audit and local persistence', () => {
  it('creates correction requests pending independent review', () => {
    const result = createWaterCorrectionRequest({
      pointId: point.id,
      field: 'locality',
      proposedValue: 'Updated ward locality',
      reason: 'Official ward boundary changed.',
    }, 'correction-01');
    expect(result.ok).toBe(true);
    expect(result.record.moderationStatus).toBe('pending-review');
    expect(moderateWaterCorrection(result.record, { actorRole: 'admin', decision: 'approved', reason: 'Verified official gazette.' }).record.moderationStatus).toBe('approved');
  });

  it('rejects correction requests containing personal contact details', () => {
    expect(createWaterCorrectionRequest({
      pointId: point.id,
      field: 'maintenanceContact',
      proposedValue: '9876543210',
      reason: 'Updated contact number.',
    }).ok).toBe(false);
  });

  it('handles report, correction and audit storage corruption', () => {
    const storage = storageDouble();
    const report = createWaterReport({ pointId: point.id, issue: 'no-supply', observedAt: '2026-12-28' }, 'report-04').record;
    saveWaterReports([report], storage);
    expect(readWaterReports(storage)).toHaveLength(1);
    storage.values.set(WATER_REPORT_KEY, 'broken');
    expect(readWaterReports(storage)).toEqual([]);

    const correction = createWaterCorrectionRequest({ pointId: point.id, field: 'locality', proposedValue: 'New locality', reason: 'Map changed recently.' }, 'correction-02').record;
    saveWaterCorrections([correction], storage);
    expect(readWaterCorrections(storage)).toHaveLength(1);
    storage.values.set(WATER_CORRECTION_KEY, 'broken');
    expect(readWaterCorrections(storage)).toEqual([]);

    const audit = createWaterAuditEvent({ reportId: 'report-04', actorRole: 'admin', action: 'report-approved', reason: 'Verified record.' });
    saveWaterAudit([audit], storage);
    expect(readWaterAudit(storage)).toHaveLength(1);
  });

  it('exports only maintenance report metadata without reporter identity', () => {
    const report = createWaterReport({ pointId: point.id, issue: 'broken-tap', observedAt: '2026-12-28' }, 'report-05').record;
    const exported = buildWaterReportExport([report]);
    expect(exported[0].reportId).toBe('report-05');
    expect(JSON.stringify(exported)).not.toContain('phone');
    expect(JSON.stringify(exported)).not.toContain('reporterName');
  });
});
