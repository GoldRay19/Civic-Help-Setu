import { describe, expect, it } from 'vitest';
import { createInitialEthicsDataset } from './dataset.js';
import {
  buildEthicsDirectorySnapshot,
  buildLowBandwidthCommitteeDigest,
  exportDirectoryCsv,
  exportDirectoryJson,
  filterDirectoryCommittees,
} from './directoryEngine.js';
import { ROLES } from './privacy.js';
import {
  COMMITTEE_TYPES,
  DATA_LAYERS,
  HEALTH_STATES,
  OUT_OF_SCOPE_NOTICE,
  PROCESS_STATES,
  STUDY_REVIEW_SCOPES,
} from './schemas.js';

describe('publicUniversityEthicsDirectory directoryEngine (#5612)', () => {
  it('exposes provenance & lastVerifiedDate on every material claim and separates data layers', () => {
    const snapshot = buildEthicsDirectorySnapshot(createInitialEthicsDataset());

    expect(snapshot.processCounts[PROCESS_STATES.ACCEPTING_SUBMISSIONS]).toBe(3); // SPPU, BHU, OU(stale)
    expect(snapshot.processCounts[PROCESS_STATES.SCHEDULED_REVIEW_CYCLE]).toBe(1); // DU
    expect(snapshot.processCounts[PROCESS_STATES.RECONSTITUTION_OR_PAUSED]).toBe(1); // CU
    expect(snapshot.processCounts[PROCESS_STATES.UNVERIFIED]).toBe(3); // PU conflict, KUHS unavail, GU missing

    for (const item of snapshot.committeeItems) {
      expect(item.materialClaims.length).toBeGreaterThanOrEqual(5);
      for (const claim of item.materialClaims) {
        expect(claim.citation).toBeDefined();
        expect(Object.hasOwn(claim.citation, 'lastVerifiedDate')).toBe(true);
        expect(Object.hasOwn(claim.citation, 'sourceUrl')).toBe(true);
      }
      expect(item.derived.dataLayer).toBe(DATA_LAYERS.DERIVED);
      expect(item.derived.isOfficialFact).toBe(false);
      expect(item.derived.doesNotApproveResearch).toBe(true);
    }
  });

  it('withholds derived indicators on conflicting, unavailable, and missing-provenance records', () => {
    const snapshot = buildEthicsDirectorySnapshot(createInitialEthicsDataset());

    const sppu = snapshot.committeeItems.find((i) => i.committee.id === 'comm-sppu-iec');
    const pu = snapshot.committeeItems.find((i) => i.committee.id === 'comm-pu-iec');
    const kuhs = snapshot.committeeItems.find((i) => i.committee.id === 'comm-kuhs-iec');
    const gu = snapshot.committeeItems.find((i) => i.committee.id === 'comm-gu-rieb');

    expect(sppu.derived.indicatorStatus).toBe('computed');
    expect(sppu.derived.daysUntilSubmissionCutoff).toBe(12);

    expect(pu.overallHealth).toBe(HEALTH_STATES.CONFLICTING);
    expect(pu.derived.indicatorStatus).toBe('withheld_conflict');

    expect(kuhs.overallHealth).toBe(HEALTH_STATES.UNAVAILABLE);
    expect(kuhs.derived.indicatorStatus).toBe('withheld_unavailable');

    expect(gu.overallHealth).toBe(HEALTH_STATES.MISSING_PROVENANCE);
    expect(gu.derived.indicatorStatus).toBe('withheld_missing_provenance');
  });

  it('builds reverse-chronological timelines, filters, low-bandwidth digests, and provenance-preserving exports', () => {
    const snapshot = buildEthicsDirectorySnapshot(createInitialEthicsDataset());

    expect(snapshot.timeline.length).toBeGreaterThan(10);
    for (let i = 1; i < snapshot.timeline.length; i += 1) {
      expect(
        String(snapshot.timeline[i - 1].timestamp).localeCompare(
          String(snapshot.timeline[i].timestamp),
        ),
      ).toBeGreaterThanOrEqual(0);
    }

    const socialIrbs = filterDirectoryCommittees(snapshot.committeeItems, {
      committeeType: COMMITTEE_TYPES.IRB_SOCIAL_BEHAVIORAL,
      reviewScope: STUDY_REVIEW_SCOPES.SOCIAL_BEHAVIORAL,
    });
    expect(socialIrbs).toHaveLength(1);
    expect(socialIrbs[0].committee.id).toBe('comm-du-irb-ssh');

    const visibleStale = filterDirectoryCommittees(snapshot.committeeItems, {
      healthState: HEALTH_STATES.STALE,
    });
    expect(visibleStale).toHaveLength(1);
    expect(visibleStale[0].committee.id).toBe('comm-ou-iaec');

    const digest = buildLowBandwidthCommitteeDigest(socialIrbs[0]);
    expect(digest).toContain('DU-IRB-SSH');
    expect(digest).toContain('irb-desk@du.ac.in');
    expect(digest).toContain('https://www.du.ac.in/');
    expect(digest).toContain('sha256:');
    expect(digest).toContain(OUT_OF_SCOPE_NOTICE);

    const csv = exportDirectoryCsv(snapshot.committeeItems);
    expect(csv).toContain('source_url');
    expect(csv).toContain('checksum');
    expect(csv).toContain('last_verified_date');
    expect(csv).toContain('disclaimer');
    expect(csv).toContain('Civic Help Setu does NOT approve research');

    const json = JSON.parse(exportDirectoryJson(snapshot, { role: ROLES.PUBLIC_VIEWER }));
    expect(json.disclaimer).toBe(OUT_OF_SCOPE_NOTICE);
    expect(json.dataLayersIncluded).toEqual([DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED]);
    expect(json.officialRecords[0].sourceReferences.length).toBeGreaterThanOrEqual(5);
    expect(json.publicSubmissions).toBeUndefined();
  });
});
