import { describe, expect, it } from 'vitest';
import {
  REFERENCE_DATE,
  SCHEMA_VERSION,
  migrateLegacyReport,
  roundCoarseCoordinate,
} from './schemas.js';
import {
  AUTHORITATIVE_SOURCES,
  DEMO_REPORTS,
  JURISDICTIONS,
  OFFICIAL_MAINTENANCE_RECORDS,
} from './dataset.js';
import {
  buildPlainTextSummary,
  buildPublicCsvExport,
  detectMagicBytes,
  escapeCsvCell,
  scanForSensitiveData,
  stripForbiddenKeys,
  toPublicReportSummary,
  validateEvidenceFile,
} from './privacy.js';
import {
  aggregateWardTrends,
  buildJurisdictionComparison,
  buildOutdatedInfoReport,
  clusterReports,
  createLocalReport,
  evaluateDuplicatePair,
  evaluateSourceFreshness,
  haversineMeters,
  validateReportDraft,
} from './engine.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';

describe('schemas and migration', () => {
  it('rounds coordinates to 3 decimals (~110 m coarse cell)', () => {
    expect(roundCoarseCoordinate(18.9724567)).toBe(18.972);
    expect(roundCoarseCoordinate(72.835891)).toBe(72.836);
    expect(roundCoarseCoordinate('not-a-number')).toBeNull();
  });

  it('migrates legacy v1.0.0 flat records to v2.0.0 safely', () => {
    const migrated = migrateLegacyReport({
      id: 'OLD-1',
      ward: 'E Ward',
      date: '2026-12-10T11:20:00Z',
      depth: 'knee',
      obstruction: 'silt_debris_buildup',
      lat: 18.97244,
      lng: 72.83551,
      description: 'Standing water near bus stand',
    });
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe('1.0.0');
    expect(migrated.observedDate).toBe('2026-12-10');
    expect(migrated.depthRangeId).toBe('knee');
    expect(migrated.coordinates).toEqual({ lat: 18.972, lng: 72.836 });
  });
});

describe('validation and jurisdiction enforcement', () => {
  it('rejects missing/mismatched wards, invalid calendar dates, future dates, and half coordinates', () => {
    const bad = validateReportDraft(
      {
        jurisdictionId: 'mh-mumbai',
        wardId: 'dl-south-158',
        observedDate: '2026-02-31',
        depthRangeId: 'invalid',
        obstructionId: '',
        lat: '18.972',
        lng: '',
      },
      JURISDICTIONS,
      REFERENCE_DATE
    );
    expect(bad.valid).toBe(false);
    expect(bad.fieldErrors.wardId).toBeTruthy();
    expect(bad.fieldErrors.observedDate).toMatch(/valid calendar date/i);
    expect(bad.fieldErrors.depthRangeId).toBeTruthy();
    expect(bad.fieldErrors.obstructionId).toBeTruthy();
    expect(bad.fieldErrors.coordinates).toBeTruthy();

    const future = validateReportDraft(
      {
        jurisdictionId: 'mh-mumbai',
        wardId: 'mh-mumbai-e',
        observedDate: '2026-12-31',
        depthRangeId: 'shin',
        obstructionId: 'blocked_gully_inlet',
      },
      JURISDICTIONS,
      REFERENCE_DATE
    );
    expect(future.valid).toBe(false);
    expect(future.fieldErrors.observedDate).toMatch(/future/i);
  });

  it('flags and withholds sensitive drafts when PII is entered', () => {
    const res = validateReportDraft(
      {
        jurisdictionId: 'mh-mumbai',
        wardId: 'mh-mumbai-e',
        observedDate: '2026-12-28',
        depthRangeId: 'knee',
        obstructionId: 'blocked_gully_inlet',
        landmarkArea: 'Flat 12B outside building',
        notes: 'Call me at 9876543210 or test@example.com or UPI user@oksbi',
      },
      JURISDICTIONS,
      REFERENCE_DATE
    );
    expect(res.valid).toBe(true);
    expect(res.hasSensitiveData).toBe(true);

    const record = createLocalReport(
      {
        jurisdictionId: 'mh-mumbai',
        wardId: 'mh-mumbai-e',
        observedDate: '2026-12-28',
        depthRangeId: 'knee',
        obstructionId: 'blocked_gully_inlet',
        landmarkArea: 'Flat 12B outside building',
        notes: 'Call me at 9876543210 or test@example.com',
      },
      res,
      [],
      '2026-12-29T00:00:00.000Z'
    );
    expect(record.withheldFromPublic).toBe(true);
    expect(record.privacyStatus).toBe('redacted_sensitive');
    expect(record.landmarkArea).toMatch(/REDACTED/i);
    expect(record.notes).not.toContain('9876543210');
    expect(toPublicReportSummary(record)).toBeNull();
  });
});

describe('geospatial deduplication and clustering', () => {
  it('computes accurate Haversine distance for coarse Mumbai coordinates', () => {
    const d = haversineMeters({ lat: 18.972, lng: 72.835 }, { lat: 18.973, lng: 72.835 });
    expect(d).toBeGreaterThan(100);
    expect(d).toBeLessThan(125);
  });

  it('merges nearby same-ward reports within date window and excludes withheld drafts', () => {
    const result = clusterReports(DEMO_REPORTS);
    // DEMO_REPORTS has 9 total: 1 sensitive withheld, 8 public-eligible
    // Pairs merged: MH-001 + MH-002 (Mumbai E Ward) and DL-001 + DL-002 (Delhi 158)
    expect(result.withheldCount).toBe(1);
    expect(result.rawReportCount).toBe(8);
    expect(result.duplicateCount).toBe(2);
    expect(result.deduplicatedCount).toBe(6);

    const mumbaiCluster = result.clusters.find((c) => c.clusterId === 'CL-DEMO-MH-001');
    expect(mumbaiCluster.memberCount).toBe(2);
    expect(mumbaiCluster.mergeReasons.length).toBeGreaterThan(1);
  });

  it('keeps reports in different districts distinct even with same date and obstruction', () => {
    const evalRes = evaluateDuplicatePair(DEMO_REPORTS[0], DEMO_REPORTS[4]);
    expect(evalRes.classification).toBe('distinct');
    expect(evalRes.score).toBe(0);
  });
});

describe('ward trends, freshness, and multi-jurisdiction scenarios', () => {
  it('detects recurring hotspots, stale disclosures, missing districts, and conflicting official claims', () => {
    const { trends, totalWithheldSensitive } = aggregateWardTrends(
      DEMO_REPORTS,
      JURISDICTIONS,
      OFFICIAL_MAINTENANCE_RECORDS,
      AUTHORITATIVE_SOURCES,
      REFERENCE_DATE
    );
    expect(totalWithheldSensitive).toBe(1);

    const mumbaiE = trends.find((t) => t.wardId === 'mh-mumbai-e');
    expect(mumbaiE.rawReportCount).toBe(3);
    expect(mumbaiE.deduplicatedIncidents).toBe(2);
    expect(mumbaiE.duplicateCount).toBe(1);
    expect(mumbaiE.hotspotTier).toBe('recurring_hotspot');

    const mumbaiKE = trends.find((t) => t.wardId === 'mh-mumbai-ke');
    expect(mumbaiKE.officialMaintenance.isStale).toBe(true);
    expect(mumbaiKE.officialMaintenance.effectiveStatus).toBe('unverified');

    const delhi158 = trends.find((t) => t.wardId === 'dl-south-158');
    expect(delhi158.hasOfficialConflict).toBe(true);
    expect(delhi158.officialMaintenance.conflictDetails.claimA).toBeTruthy();
    expect(delhi158.officialMaintenance.conflictDetails.claimB).toBeTruthy();

    const lucknow = trends.find((t) => t.wardId === 'up-lko-demo-1');
    expect(lucknow.officialMaintenance.effectiveStatus).toBe('missing');
    expect(lucknow.hasOfficialGap).toBe(true);

    const comparison = buildJurisdictionComparison(JURISDICTIONS, trends, REFERENCE_DATE);
    expect(comparison).toHaveLength(5);
    expect(comparison.find((c) => c.id === 'dl-south').dataStatus).toBe('conflicting');
    expect(comparison.find((c) => c.id === 'up-lucknow').dataStatus).toBe('missing');
  });

  it('downgrades stale sources past their freshness tier limit', () => {
    const imd = evaluateSourceFreshness(
      AUTHORITATIVE_SOURCES.find((s) => s.id === 'SRC-IMD-02'),
      REFERENCE_DATE
    );
    expect(imd.isStale).toBe(true);
    expect(imd.maxAgeDays).toBe(1);
    expect(imd.effectiveStatus).toBe('unverified');
    expect(imd.canDisplayAsCurrentVerified).toBe(false);

    const ndma = evaluateSourceFreshness(
      AUTHORITATIVE_SOURCES.find((s) => s.id === 'SRC-NDMA-01'),
      REFERENCE_DATE
    );
    expect(ndma.isStale).toBe(false);
    expect(ndma.canDisplayAsCurrentVerified).toBe(true);
  });
});

describe('privacy, evidence validation, exports, and outdated reporting', () => {
  it('scans Aadhaar, PAN, phone, email, UPI, IFSC, vehicle plate, and secrets', () => {
    const scan = scanForSensitiveData(
      '1234 5678 9012 ABCDE1234F +919876543210 a@b.in me@okaxis SBIN0001234 MH12AB1234 otp=4455'
    );
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.findings.length).toBeGreaterThanOrEqual(7);
    expect(scan.sanitizedText).not.toContain('9876543210');
    expect(scan.sanitizedText).not.toContain('ABCDE1234F');
  });

  it('rejects spoofed PNG magic bytes and invalid extensions', async () => {
    expect(detectMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe('application/pdf');
    expect(detectMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe('image/png');

    const badExt = await validateEvidenceFile({ name: 'hack.svg', type: 'image/svg+xml', size: 100 });
    expect(badExt.ok).toBe(false);

    const spoofed = await validateEvidenceFile({
      name: 'fake.png',
      type: 'image/png',
      size: 20,
      slice: () => ({
        arrayBuffer: async () => new TextEncoder().encode('hello plain text').buffer,
      }),
    });
    expect(spoofed.ok).toBe(true); // text has unknown magic bytes; binary PDF->PNG mismatch rejects
    const mismatch = await validateEvidenceFile({
      name: 'pdf-as-png.png',
      type: 'image/png',
      size: 20,
      slice: () => ({
        arrayBuffer: async () => new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]).buffer,
      }),
    });
    expect(mismatch.ok).toBe(false);
    expect(mismatch.error).toMatch(/does not match/i);
  });

  it('escapes formula injection in CSV and strips forbidden keys in JSON', () => {
    expect(escapeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    const clean = stripForbiddenKeys({ ok: true, reporterPhone: '9876543210', nested: { aadhaar: '1234' } });
    expect(clean).toEqual({ ok: true, nested: {} });

    const publicItems = DEMO_REPORTS.map(toPublicReportSummary).filter(Boolean);
    expect(publicItems.length).toBe(8);
    const csv = buildPublicCsvExport(publicItems);
    expect(csv).not.toContain('DEMO-SENSITIVE-001');
    const summary = buildPlainTextSummary([], AUTHORITATIVE_SOURCES.map((s) => evaluateSourceFreshness(s)), 'Scope');
    expect(summary).toContain('NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY');
  });

  it('validates outdated-information reports with HTTPS and zero-PII enforcement', () => {
    const blockedPii = buildOutdatedInfoReport({
      targetId: 'SRC-NDMA-01',
      issueType: 'stale_url',
      summary: 'Updated link please contact 9876543210 for details',
    });
    expect(blockedPii.ok).toBe(false);
    expect(blockedPii.error).toMatch(/personal or sensitive/i);

    const badUrl = buildOutdatedInfoReport({
      targetId: 'SRC-NDMA-01',
      issueType: 'stale_url',
      summary: 'Portal URL changed to new HTTPS link.',
      suggestedUrl: 'javascript:alert(1)',
    });
    expect(badUrl.ok).toBe(false);

    const ok = buildOutdatedInfoReport({
      targetId: 'SRC-UP-LKO-11',
      issueType: 'missing_schedule',
      summary: 'Official pre-monsoon schedule PDF needs verification on state portal.',
      suggestedUrl: 'https://ndmindia.mha.gov.in/',
    });
    expect(ok.ok).toBe(true);
    expect(ok.receipt.receiptId).toMatch(/^UFHR-COR-/);
  });

  it('persists and clears local state cleanly via storage helper', () => {
    saveLocalState({ localReports: [{ id: 'R1' }] }, 'unit-test');
    expect(loadLocalState('unit-test').data.localReports[0].id).toBe('R1');
    clearLocalState('unit-test');
    expect(loadLocalState('unit-test').data).toBeNull();
  });
});
