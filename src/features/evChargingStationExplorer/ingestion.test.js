import { describe, expect, it } from 'vitest';
import { getInitialNotices, getInitialStations } from './catalog.js';
import {
  canTransitionCorrectionStatus,
  detectDuplicateStations,
  ingestStationRecords,
  validateCorrectionSubmission,
  validateNoticeRecord,
  validateStationRecord,
} from './ingestion.js';

describe('evChargingStationExplorer ingestion & duplicate checks (#5508)', () => {
  it('validates initial catalog stations and dated notices cleanly', () => {
    const stations = getInitialStations();
    const notices = getInitialNotices();

    stations.forEach((s) => {
      expect(validateStationRecord(s).valid).toBe(true);
    });
    notices.forEach((n) => {
      expect(validateNoticeRecord(n).valid).toBe(true);
    });
  });

  it('rejects records with missing provenance, invalid URLs, or forbidden privacy keys', () => {
    const bad = {
      id: 'bad-1',
      name: 'Unsafe Station',
      operator: 'TestOp',
      jurisdiction: 'Delhi',
      locality: 'Sector 1',
      sourceUrl: 'http://not-https.example.com',
      tariffEffectiveDate: '2026-13-01',
      lastVerifiedAt: '2026-12-20',
      connectors: [],
      tariff: { energyRatePerKwh: -5, effectiveDate: '2026-10-01' },
      vehicleRegistration: 'DL01AB1234',
    };
    const res = validateStationRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('archives prior station revision when newer verification record is ingested', () => {
    const initial = getInitialStations();
    const target = initial[0];
    const updated = {
      ...target,
      lastVerifiedAt: '2026-12-26',
      tariff: {
        ...target.tariff,
        energyRatePerKwh: 15.0,
        effectiveDate: '2026-12-26',
      },
      tariffEffectiveDate: '2026-12-26',
    };

    const result = ingestStationRecords(initial, [updated]);
    expect(result.superseded).toEqual([target.id]);
    const latest = result.stations.find((s) => s.id === target.id);
    expect(latest.tariff.energyRatePerKwh).toBe(15.0);
    expect(latest.archivedHistory).toHaveLength(1);
    expect(latest.archivedHistory[0].tariff.energyRatePerKwh).toBe(14.5);
  });

  it('detects both co-located duplicate candidates and cross-locality duplicate station names', () => {
    const duplicates = detectDuplicateStations(getInitialStations());
    expect(duplicates.exactOrClosePairs.some(
      (p) =>
        p.stationIds.includes('st_delhi_cp_eesl_01') &&
        p.stationIds.includes('st_delhi_cp_ndmc_dup_02')
    )).toBe(true);

    expect(duplicates.nameCollisionGroups.some(
      (g) =>
        g.stationName === 'Metro Station Gate 2 EV Hub' &&
        g.stationIds.includes('st_blr_indiranagar_01') &&
        g.stationIds.includes('st_mum_bkc_01')
    )).toBe(true);
  });

  it('validates correction submissions, blocks forbidden fields, and enforces workflow transitions', () => {
    const rejected = validateCorrectionSubmission({
      stationId: 'st_hyd_hitec_01',
      correctionType: 'missing_accessibility',
      summary: 'Short',
      sourceUrl: 'http://bad.example.com',
      upiId: 'test@upi',
    });
    expect(rejected.valid).toBe(false);
    expect(rejected.errors.length).toBe(3);

    expect(canTransitionCorrectionStatus('queued', 'under_review')).toBe(true);
    expect(canTransitionCorrectionStatus('queued', 'verified_for_draft')).toBe(false);
    expect(canTransitionCorrectionStatus('under_review', 'verified_for_draft')).toBe(true);
  });
});
