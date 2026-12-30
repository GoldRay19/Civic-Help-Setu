import { afterEach, describe, expect, it } from 'vitest';
import * as catalog from './catalog.js';
import {
  detectSensitiveRouteExposure,
  maskReferenceId,
  redactUserText,
  safeOfficialUrl,
  sanitizeEvidenceFileName,
} from './privacy.js';
import {
  assessLocationDetail,
  isValidIsoDate,
  validateEvidenceMetadata,
  validateHubDataset,
  validateOfficialSource,
  validateReportDraft,
} from './schema.js';
import {
  clearLocalReports,
  deleteLocalReport,
  loadLocalReports,
  saveLocalReport,
  updateLocalReport,
} from './storage.js';

afterEach(() => {
  clearLocalReports();
});

describe('hub dataset and schema validation', () => {
  it('validates the full static catalog cleanly', () => {
    const result = validateHubDataset(catalog);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('rejects impossible ISO calendar dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('rejects non-HTTPS or query-string official source URLs', () => {
    const bad = validateOfficialSource({
      id: 'src-bad',
      title: 'Bad source',
      owner: 'Owner',
      jurisdiction: 'National',
      agencyType: 'disaster_management',
      url: 'http://example.gov.in/?token=123',
      lastVerifiedAt: '2026-12-30',
      slaDays: 30,
      availability: 'available',
      dataKind: 'official_reference',
    });
    expect(bad.valid).toBe(false);

    const queryHttps = validateOfficialSource({
      id: 'src-bad-2',
      title: 'Bad query',
      owner: 'Owner',
      jurisdiction: 'National',
      agencyType: 'disaster_management',
      url: 'https://ndma.gov.in/?ref=abc',
      lastVerifiedAt: '2026-12-30',
      slaDays: 30,
      availability: 'available',
      dataKind: 'official_reference',
    });
    expect(queryHttps.valid).toBe(false);
  });

  it('rejects invalid or oversized evidence file metadata', () => {
    expect(validateEvidenceMetadata({ mimeType: 'application/pdf', sizeBytes: 1000 }).valid).toBe(false);
    expect(validateEvidenceMetadata({ mimeType: 'image/jpeg', sizeBytes: 6 * 1024 * 1024 }).valid).toBe(false);
    expect(validateEvidenceMetadata({ mimeType: 'image/png', sizeBytes: 500_000 }).valid).toBe(true);
  });

  it('evaluates approximate vs insufficient location descriptions accurately', () => {
    expect(
      assessLocationDetail({
        state: 'Odisha',
        district: 'Balasore',
        wardOrLocality: 'road',
        nearestLandmark: 'near tree',
      }).quality,
    ).toBe('insufficient');

    expect(
      assessLocationDetail({
        state: 'Odisha',
        district: 'Balasore',
        wardOrLocality: 'Ward 12 — Station area',
        nearestLandmark: 'main',
      }).quality,
    ).toBe('coarse');

    expect(
      assessLocationDetail({
        state: 'Odisha',
        district: 'Balasore',
        wardOrLocality: 'Ward 12 — Station area',
        nearestLandmark: 'Opposite government primary school bus stop',
      }).isSufficient,
    ).toBe(true);
  });

  it('requires alt text for photo metadata and safe distance confirmation', () => {
    const res = validateReportDraft({
      state: 'Odisha',
      district: 'Balasore',
      wardOrLocality: 'Ward 12',
      nearestLandmark: 'Opposite town hall main crossing',
      assetType: 'footpath',
      roadClass: 'municipal_street',
      incidentTrigger: 'storm_cyclone',
      severity: 'full_blockage',
      summary: 'Fallen tree branches cover the entire paved walkway.',
      observedDate: '2026-12-30',
      evidenceModality: 'photo_metadata_only',
      evidenceDescription: 'hi',
      safeDistanceConfirmed: false,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.evidenceDescription).toBeTruthy();
    expect(res.errors.safeDistanceConfirmed).toBeTruthy();
  });
});

describe('privacy, sensitive-route protection, and storage fallback', () => {
  it('redacts personal identifiers, coordinates, house numbers, and operational routes', () => {
    const raw =
      'Call 9876543210 or mail user@example.org. Aadhaar 2345 6789 0123, Flat 3B, near 21.49, 86.93, blocking fire bay and convoy corridor; ticket DDMA-2026-8812.';
    const cleaned = redactUserText(raw);
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('user@example.org');
    expect(cleaned).not.toContain('2345 6789 0123');
    expect(cleaned).not.toContain('Flat 3B');
    expect(cleaned).not.toContain('21.49, 86.93');
    expect(cleaned).not.toContain('fire bay');
    expect(cleaned).not.toContain('convoy corridor');
    expect(cleaned).not.toContain('DDMA-2026-8812');

    const routeCheck = detectSensitiveRouteExposure('Near rear security gate and radio channel 4');
    expect(routeCheck.flagged).toBe(true);
    expect(routeCheck.codes.length).toBeGreaterThanOrEqual(2);
  });

  it('preserves synthetic CHS-DEB-XXXX tracking refs while masking agency refs', () => {
    expect(redactUserText('Tracking CHS-DEB-A1B2 updated')).toContain('CHS-DEB-A1B2');
    expect(maskReferenceId('GRV-2026-99412')).toBe('••••9412');
    expect(maskReferenceId('1234')).toBe('••••');
  });

  it('strips query/fragment parameters and blocks javascript URLs', () => {
    expect(safeOfficialUrl('https://ndma.gov.in/alerts?id=secret#top')).toBe(
      'https://ndma.gov.in/alerts',
    );
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
  });

  it('sanitizes filenames without storing full paths or phone numbers', () => {
    expect(sanitizeEvidenceFileName('/Users/me/9876543210_debris.jpg')).not.toContain('/Users/me/');
    expect(sanitizeEvidenceFileName('/Users/me/9876543210_debris.jpg')).not.toContain('9876543210');
  });

  it('redacts on save and handles update/delete cleanly in memory fallback', () => {
    const saved = saveLocalReport({
      id: 'local-test-1',
      trackingRef: 'CHS-DEB-9A8B',
      title: 'Tree on road',
      summary: 'Contact 9876543210 near ambulance bay',
      state: 'Odisha',
      district: 'Balasore',
      wardOrLocality: 'Ward 5',
      nearestLandmark: 'Opposite clinic crossing',
      evidenceFileMeta: {
        name: 'shot.jpg',
        type: 'image/jpeg',
        size: 1234,
      },
      agencyRef: 'PWD-2026-5566',
      reportedDate: '2026-12-30',
    });
    expect(saved.saved).toBe(true);
    const loaded = loadLocalReports();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].trackingRef).toBe('CHS-DEB-9A8B');
    expect(loaded[0].summary).not.toContain('9876543210');
    expect(loaded[0].summary).not.toContain('ambulance bay');
    expect(loaded[0].agencyRefMasked).toBe('••••5566');
    expect(loaded[0].evidenceFileMeta.storedBlob).toBe(false);

    const updated = updateLocalReport('local-test-1', { status: 'referred_local_only' });
    expect(updated.updated).toBe(true);
    expect(loadLocalReports()[0].status).toBe('referred_local_only');

    deleteLocalReport('local-test-1');
    expect(loadLocalReports()).toHaveLength(0);
  });
});
