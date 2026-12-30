// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ASSETS,
  OFFICIAL_SOURCES,
  RESPONSIBLE_DEPARTMENTS,
} from './catalog.js';
import {
  coarsenCoordinates,
  detectSensitiveRedactions,
  maskDocketId,
  redactReportText,
  safeOfficialUrl,
} from './privacy.js';
import {
  validateDirectoryDataset,
  validateRepairReportDraft,
} from './schema.js';
import {
  STORAGE_KEY,
  clearReportDrafts,
  deleteReportDraft,
  loadReportDrafts,
  saveReportDraft,
  updateDraftTrackingMilestone,
} from './storage.js';

afterEach(() => {
  clearReportDrafts();
  vi.restoreAllMocks();
});

describe('ruralWaterAssetRepairTracker schema & privacy', () => {
  it('passes full dataset integrity and provenance validation', () => {
    const result = validateDirectoryDataset({
      sources: OFFICIAL_SOURCES,
      departments: RESPONSIBLE_DEPARTMENTS,
      assets: ASSETS,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.departmentErrors).toEqual([]);
    expect(result.assetErrors).toEqual([]);
  });

  it('enforces safe location precision across block_only, 2dp, and 3dp modes', () => {
    const omitted = coarsenCoordinates({
      lat: '25.624891',
      lng: '80.423918',
      precision: 'block_only',
    });
    expect(omitted.approxLat).toBeNull();
    expect(omitted.approxLng).toBeNull();

    const approx2 = coarsenCoordinates({
      lat: '25.624891',
      lng: '80.423918',
      precision: 'gp_approx_2dp',
    });
    expect(approx2.approxLat).toBe(25.62);
    expect(approx2.approxLng).toBe(80.42);

    const cluster3 = coarsenCoordinates({
      lat: '25.624891',
      lng: '80.423918',
      precision: 'cluster_3dp',
    });
    expect(cluster3.approxLat).toBe(25.625);
    expect(cluster3.approxLng).toBe(80.424);

    const invalid = coarsenCoordinates({ lat: '999', lng: '80.42', precision: 'gp_approx_2dp' });
    expect(invalid.approxLat).toBeNull();
  });

  it('redacts personal identifiers, docket refs, HTML tags, and raw GPS pairs', () => {
    const raw =
      '<script>alert(1)</script> Contact resident@example.org or +91 9876543210 ref PHED-2026-9911 at 25.624891, 80.423918';
    const cleaned = redactReportText(raw);
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('resident@example.org');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('PHED-2026-9911');
    expect(cleaned).not.toContain('25.624891');
    expect(detectSensitiveRedactions(raw).changed).toBe(true);
    expect(maskDocketId('PHED-2026-9911')).toBe('••••9911');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://pgportal.gov.in/?token=secret#frag')).toBe(
      'https://pgportal.gov.in/',
    );
  });

  it('validates offline report form inputs strictly', () => {
    const invalid = validateRepairReportDraft({
      assetMode: 'unlisted',
      assetName: 'HP',
      gramPanchayat: '',
      blockName: '',
      condition: 'unknown',
      locationPrecision: 'exact_gps',
      summary: 'broken',
      observedDate: '2026-02-30',
      evidenceUrl: 'javascript:alert(1)',
      rawLat: '25.62',
      rawLng: '',
      privacyConfirmed: false,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.assetName).toBeTruthy();
    expect(invalid.fieldErrors.gramPanchayat).toBeTruthy();
    expect(invalid.fieldErrors.condition).toBeTruthy();
    expect(invalid.fieldErrors.locationPrecision).toBeTruthy();
    expect(invalid.fieldErrors.summary).toBeTruthy();
    expect(invalid.fieldErrors.observedDate).toBeTruthy();
    expect(invalid.fieldErrors.evidenceUrl).toBeTruthy();
    expect(invalid.fieldErrors.coordinates).toBeTruthy();
    expect(invalid.fieldErrors.privacyConfirmed).toBeTruthy();
  });

  it('saves, updates milestones with masked dockets, and deletes drafts offline with redaction', () => {
    const saved = saveReportDraft({
      id: 'rwrt-test-1',
      assetMode: 'existing',
      assetId: 'ast-up-banda-01',
      assetName: 'Hanuman Chowk India Mark-II Handpump',
      gramPanchayat: 'Semri (Demo GP)',
      blockName: 'Tindwari',
      condition: 'non_functional',
      summary: 'Handle broken, phone 9876543210, coord 25.624891, 80.423918',
      location: { approxLat: 25.624891, approxLng: 80.423918, precision: 'gp_approx_2dp' },
      docketRef: 'JJM-2026-4410',
    });

    expect(saved.saved).toBe(true);
    expect(saved.persistedToDisk).toBe(true);
    const rawStored = window.localStorage.getItem(STORAGE_KEY);
    expect(rawStored).not.toContain('9876543210');
    expect(rawStored).not.toContain('25.624891');
    expect(rawStored).not.toContain('JJM-2026-4410');
    expect(rawStored).toContain('••••4410');

    const updated = updateDraftTrackingMilestone('rwrt-test-1', {
      milestone: 'inspection_assigned',
      docketRef: 'BLOCK-2026-7789',
    });
    expect(updated.drafts[0].trackingMilestone).toBe('inspection_assigned');
    expect(updated.drafts[0].docketRefMasked).toBe('••••7789');

    const remaining = deleteReportDraft('rwrt-test-1');
    expect(remaining).toHaveLength(0);
    expect(loadReportDrafts()).toHaveLength(0);
  });

  it('falls back cleanly to in-memory storage when localStorage throws quota/security errors', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    const saved = saveReportDraft({
      id: 'rwrt-mem-1',
      assetName: 'Fallback Handpump',
      summary: 'Handpump chain broken for five days.',
      condition: 'non_functional',
    });
    expect(saved.saved).toBe(true);
    expect(saved.persistedToDisk).toBe(false);
    expect(loadReportDrafts()[0].id).toBe('rwrt-mem-1');
  });
});
