import { describe, expect, it } from 'vitest';
import {
  ASSETS,
  OFFICIAL_SOURCES,
  REPAIR_CHANNELS,
  RESPONSIBLE_DEPARTMENTS,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildRepairReportPacket,
  compareAssetsForDuplicate,
  detectDuplicateAssets,
  evaluateFreshness,
  filterAssets,
  findPotentialDuplicatesForCandidate,
  formatPrintableReportMemo,
  resolveDepartmentMapping,
  sortAssets,
} from './engine.js';

describe('ruralWaterAssetRepairTracker engine', () => {
  describe('duplicate asset detection', () => {
    it('flags the demo duplicate handpump pair without merging or deleting records', () => {
      const report = detectDuplicateAssets(ASSETS);
      expect(report.clusters.length).toBe(1);
      const [cluster] = report.clusters;
      expect(cluster.memberIds).toContain('ast-up-banda-01');
      expect(cluster.memberIds).toContain('ast-up-banda-01-dup');
      expect(cluster.highestConfidence).toBe('high');
      expect(ASSETS.find((a) => a.id === 'ast-up-banda-01')).toBeTruthy();
      expect(ASSETS.find((a) => a.id === 'ast-up-banda-01-dup')).toBeTruthy();
    });

    it('detects exact normalized externalRef duplicates regardless of punctuation or case', () => {
      const match = compareAssetsForDuplicate(
        {
          id: 'a1',
          externalRef: 'UP-BND-101',
          name: 'East Pump',
          assetType: 'handpump_mark_ii',
          stateId: 'uttar-pradesh',
          districtId: 'banda',
          gramPanchayat: 'Semri',
        },
        {
          id: 'a2',
          externalRef: 'up bnd 101',
          name: 'Different Survey Label',
          assetType: 'handpump_mark_ii',
          stateId: 'uttar-pradesh',
          districtId: 'banda',
          gramPanchayat: 'Other GP',
        },
      );
      expect(match).not.toBeNull();
      expect(match.reasonCode).toBe('exact_external_ref');
      expect(match.confidence).toBe('high');
    });

    it('does NOT falsely flag distinct asset types or different Gram Panchayats on the same coarse grid', () => {
      const solar = ASSETS.find((a) => a.id === 'ast-rj-barmer-02');
      const schoolTap = ASSETS.find((a) => a.id === 'ast-rj-barmer-03');
      expect(compareAssetsForDuplicate(solar, schoolTap)).toBeNull();

      const otherGp = {
        ...ASSETS[0],
        id: 'ast-other-gp',
        externalRef: 'DEMO-OTHER-999',
        gramPanchayat: 'Completely Different GP',
      };
      expect(compareAssetsForDuplicate(ASSETS[0], otherGp)).toBeNull();
    });

    it('detects potential duplicates when a resident submits an unlisted asset candidate', () => {
      const matches = findPotentialDuplicatesForCandidate(
        {
          assetName: 'Temple Square HP',
          assetType: 'handpump_mark_ii',
          stateId: 'uttar-pradesh',
          districtId: 'banda',
          gramPanchayat: 'Semri (Demo GP)',
          rawLat: '25.62441',
          rawLng: '80.42399',
          locationPrecision: 'gp_approx_2dp',
        },
        ASSETS,
      );
      expect(matches.length).toBeGreaterThanOrEqual(1);
      expect(matches.some((m) => m.asset.id === 'ast-up-banda-01')).toBe(true);
    });
  });

  describe('uncertain ownership mapping', () => {
    const deps = {
      departments: RESPONSIBLE_DEPARTMENTS,
      channels: REPAIR_CHANNELS,
      sources: OFFICIAL_SOURCES,
    };

    it('returns clean confirmed mapping with no uncertainty warning', () => {
      const confirmed = ASSETS.find((a) => a.ownershipCertainty === 'confirmed');
      const mapping = resolveDepartmentMapping(confirmed, deps);
      expect(mapping.isUncertain).toBe(false);
      expect(mapping.ownershipWarning).toBe('');
      expect(mapping.uncertaintySteps).toEqual([]);
      expect(mapping.primaryDepartment.id).toBe('gp-vwsc');
    });

    it('flags shared/overlapping school-anganwadi ownership and recommends dual notice + lab testing', () => {
      const shared = ASSETS.find((a) => a.ownershipCertainty === 'shared_overlap');
      const mapping = resolveDepartmentMapping(shared, deps);
      expect(mapping.isUncertain).toBe(true);
      expect(mapping.ownershipWarning).toMatch(/share upkeep/i);
      expect(mapping.secondaryDepartments.some((d) => d.id === 'district-dwsm-lab')).toBe(true);
      expect(mapping.uncertaintySteps.join(' ')).toMatch(/both/i);
    });

    it('flags disputed boundary ownership with joint verification and CPGRAMS escalation guidance', () => {
      const disputed = ASSETS.find((a) => a.ownershipCertainty === 'disputed');
      const mapping = resolveDepartmentMapping(disputed, deps);
      expect(mapping.isUncertain).toBe(true);
      expect(mapping.primaryDepartment.id).toBe('uncertain-escalation');
      expect(mapping.uncertaintySteps.join(' ')).toMatch(/written acknowledgement/i);
      expect(mapping.uncertaintySteps.join(' ')).toMatch(/CPGRAMS/i);
    });

    it('flags unverified legacy ownership and prompts asset-register check', () => {
      const unverified = ASSETS.find((a) => a.ownershipCertainty === 'unverified');
      const mapping = resolveDepartmentMapping(unverified, deps);
      expect(mapping.isUncertain).toBe(true);
      expect(mapping.uncertaintySteps.join(' ')).toMatch(/asset register/i);
    });
  });

  describe('freshness, filters, sorting, audit, and packet building', () => {
    it('evaluates fresh, stale, and invalid verification dates', () => {
      expect(evaluateFreshness('2026-12-20', '2026-12-30', 90).state).toBe('fresh');
      expect(evaluateFreshness('2026-08-10', '2026-12-30', 90).state).toBe('stale');
      expect(evaluateFreshness('not-a-date', '2026-12-30', 90).state).toBe('unknown');
    });

    it('filters by duplicates, ownership certainty, and missing public tracking', () => {
      const dupReport = detectDuplicateAssets(ASSETS);
      const duplicateIds = new Set(dupReport.assetToClusterId.keys());
      const onlyDups = filterAssets(ASSETS, { showOnlyDuplicates: true }, { duplicateAssetIds: duplicateIds });
      expect(onlyDups).toHaveLength(2);

      const onlyDisputed = filterAssets(ASSETS, { ownershipCertainty: 'disputed' });
      expect(onlyDisputed.map((a) => a.id)).toEqual(['ast-od-balasore-04']);

      const missingTracking = filterAssets(ASSETS, { trackingAvailability: 'missing' });
      expect(missingTracking.length).toBeGreaterThan(0);
      expect(missingTracking.every((a) => a.publicTrackingStatus === 'not_published')).toBe(true);

      const sorted = sortAssets(ASSETS, 'severity');
      expect(sorted[0].status).toBe('suspected_contamination');
    });

    it('computes accurate summary audit counts', () => {
      const audit = buildDatasetAudit(ASSETS, OFFICIAL_SOURCES, '2026-12-30');
      expect(audit.totalAssets).toBe(ASSETS.length);
      expect(audit.duplicateClusterCount).toBe(1);
      expect(audit.uncertainOwnershipCount).toBe(3);
      expect(audit.demoRecordCount).toBe(ASSETS.length);
    });

    it('builds privacy-safe repair packet and memo with coarsened coords and warnings', () => {
      const asset = ASSETS.find((a) => a.id === 'ast-up-banda-01');
      const mapping = resolveDepartmentMapping(asset, {
        departments: RESPONSIBLE_DEPARTMENTS,
        channels: REPAIR_CHANNELS,
        sources: OFFICIAL_SOURCES,
      });
      const packet = buildRepairReportPacket({
        draft: {
          assetMode: 'existing',
          assetId: asset.id,
          condition: 'contaminated',
          locationPrecision: 'gp_approx_2dp',
          rawLat: '25.624891',
          rawLng: '80.423918',
          docketRef: 'GRV-2026-8812',
          summary: 'Yellow water call 9876543210 near 25.624891, 80.423918',
          observedDate: '2026-12-29',
        },
        asset,
        mapping,
        existingClusterId: 'dup-ast-up-banda-01',
      });
      expect(packet.location.approxLat).toBe(25.62);
      expect(packet.location.approxLng).toBe(80.42);
      expect(packet.summary).not.toContain('9876543210');
      expect(packet.summary).not.toContain('25.624891');
      expect(packet.docketRefMasked).toBe('••••8812');
      expect(packet.duplicateWarning).toContain('dup-ast-up-banda-01');
      expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');

      const memo = formatPrintableReportMemo(packet);
      expect(memo).toContain('LOCAL DRAFT ONLY');
      expect(memo).toContain('~1.1 km GP grid');
    });
  });
});
