import { describe, expect, it } from 'vitest';
import { createInitialIrrigationDataset } from './dataset.js';
import {
  buildLowBandwidthDigest,
  buildReconciliationSnapshot,
  exportReconciliationCsv,
  exportReconciliationJson,
  filterReconciledProjects,
} from './explorerEngine.js';
import { ROLES } from './privacy.js';
import { DATA_LAYERS, HEALTH_STATES } from './schemas.js';

describe('explorerEngine: record linkage, layer separation, filters & safe exports (#5610)', () => {
  it('links authorities, locations (source + scale), documents, effective periods, and exposes provenance on every material claim', () => {
    const dataset = createInitialIrrigationDataset();
    const snapshot = buildReconciliationSnapshot(dataset, { referenceDate: '2026-12-29' });

    expect(snapshot.projects).toHaveLength(5);

    const kukadi = snapshot.projects.find((p) => p.project.id === 'proj-mh-kukadi-lbc');
    expect(kukadi.authority.grievanceChannel.channelUrl).toBe('https://aaplesarkar.mahaonline.gov.in/');
    expect(kukadi.location.mapLayer.sourceName).toBe('Maharashtra WRD Command Area GIS Atlas');
    expect(kukadi.location.mapLayer.scale).toBe('1:25,000');
    expect(kukadi.derivedIndicators.dataLayer).toBe(DATA_LAYERS.DERIVED);
    expect(kukadi.derivedIndicators.isOfficialFact).toBe(false);
    expect(kukadi.derivedIndicators.estimateStatus).toBe('computed');

    kukadi.materialClaims.forEach((claim) => {
      expect(claim.sourceName).toBeTruthy();
      expect(claim.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    // Conflict and unavailable projects withhold derived indicators rather than guessing
    const ghataprabha = snapshot.projects.find((p) => p.project.id === 'proj-ka-ghataprabha-d32');
    expect(ghataprabha.hasConflict).toBe(true);
    expect(ghataprabha.derivedIndicators.estimateStatus).toBe('withheld_conflict');

    const lbp = snapshot.projects.find((p) => p.project.id === 'proj-tn-lbp-sd7');
    expect(lbp.hasUnavailable).toBe(true);
    expect(lbp.derivedIndicators.estimateStatus).toBe('withheld_unavailable');
  });

  it('filters projects accurately and builds low-bandwidth digests', () => {
    const snapshot = buildReconciliationSnapshot(createInitialIrrigationDataset(), {
      referenceDate: '2026-12-29',
    });

    const staleOnly = filterReconciledProjects(snapshot.projects, {
      healthState: HEALTH_STATES.STALE,
    });
    expect(staleOnly).toHaveLength(1);
    expect(staleOnly[0].project.id).toBe('proj-up-sharda-bb');

    const queryOnly = filterReconciledProjects(snapshot.projects, { query: '1:25,000' });
    expect(queryOnly).toHaveLength(1);
    expect(queryOnly[0].project.id).toBe('proj-mh-kukadi-lbc');

    const digest = buildLowBandwidthDigest(snapshot.projects, '2026-12-29');
    expect(digest.disclaimer).toContain('NO automatic approval');
    expect(digest.rows[0].mapLayerScale).toBeTruthy();
    expect(digest.rows[0].grievanceUrl).toMatch(/^https:\/\//);
  });

  it('preserves source references, checksums, and disclaimers in JSON and CSV public exports', () => {
    const snapshot = buildReconciliationSnapshot(createInitialIrrigationDataset(), {
      referenceDate: '2026-12-29',
    });

    const json = JSON.parse(exportReconciliationJson(snapshot, { role: ROLES.PUBLIC_VIEWER }));
    expect(json.disclaimers.outOfScopeNotice).toContain('NO automatic approval');
    expect(json.disclaimers.parcelReferralNotice).toContain('Uncertain Parcel-Level');
    expect(json.sourceReferences.length).toBeGreaterThan(5);
    expect(json.layers.publicSubmissions).toBeUndefined();

    const csv = exportReconciliationCsv(snapshot, { role: ROLES.PUBLIC_VIEWER });
    expect(csv).toContain('# Disclaimer:');
    expect(csv).toContain('# Parcel Referral:');
    expect(csv).toContain('https://wrd.maharashtra.gov.in/');
    expect(csv).toContain('1:25,000');
  });
});
