import { describe, expect, it } from 'vitest';
import { createInitialShelterClosureDataset } from './dataset.js';
import { ROLES } from './privacy.js';
import {
  DATA_LAYERS,
  FINDING_CATEGORIES,
  HEALTH_STATES,
  HOME_CATEGORIES,
  OUT_OF_SCOPE_NOTICE,
  TRACKING_STATES,
} from './schemas.js';
import {
  buildLowBandwidthTrackerDigest,
  buildShelterClosureSnapshot,
  exportTrackerCsv,
  exportTrackerJson,
  filterTrackerRecommendations,
} from './trackerEngine.js';

describe('districtShelterHomeClosureTracker engine (#5614)', () => {
  it('separates recommendations from verified closures, exposes provenance on every claim, and separates data layers', () => {
    const snapshot = buildShelterClosureSnapshot(createInitialShelterClosureDataset());

    expect(snapshot.items).toHaveLength(8);
    expect(snapshot.trackingCounts[TRACKING_STATES.VERIFIED_CLOSURE]).toBe(1); // Delhi
    expect(snapshot.trackingCounts[TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED]).toBe(1); // Pune
    expect(snapshot.trackingCounts[TRACKING_STATES.RECOMMENDATION_PUBLISHED]).toBe(2); // Chennai, Cuttack(stale)
    expect(snapshot.trackingCounts[TRACKING_STATES.FOLLOW_UP_PENDING_VERIFICATION]).toBe(1); // Jaipur
    expect(snapshot.trackingCounts[TRACKING_STATES.UNVERIFIED]).toBe(3); // Lucknow conflict, Ernakulam unavail, Kamrup missing

    const pune = snapshot.items.find((i) => i.recommendation.id === 'rec-mh-pun-water-washroom');
    expect(pune.effectiveTrackingState).toBe(TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED);
    expect(pune.verifiedClosureRecorded).toBe(false);
    expect(pune.primaryStatus.authorityActionDate).toBe('2026-12-02');
    expect(pune.followUpDoc).toBeNull();

    const delhi = snapshot.items.find((i) => i.recommendation.id === 'rec-dl-nw-fire-exit');
    expect(delhi.effectiveTrackingState).toBe(TRACKING_STATES.VERIFIED_CLOSURE);
    expect(delhi.verifiedClosureRecorded).toBe(true);
    expect(delhi.primaryStatus.followUpInspectionDate).toBe('2026-11-12');
    expect(delhi.followUpDoc.id).toBe('doc-dl-nw-followup-closure');

    for (const item of snapshot.items) {
      expect(item.materialClaims.length).toBeGreaterThanOrEqual(4);
      for (const claim of item.materialClaims) {
        expect(claim.citation).toBeDefined();
        expect(Object.hasOwn(claim.citation, 'lastVerifiedDate')).toBe(true);
        expect(Object.hasOwn(claim.citation, 'sourceUrl')).toBe(true);
      }
      expect(item.derived.dataLayer).toBe(DATA_LAYERS.DERIVED);
      expect(item.derived.isOfficialFact).toBe(false);
      expect(item.derived.doesNotCertifySafety).toBe(true);
    }
  });

  it('withholds derived indicators on conflicting, unavailable, and missing-provenance recommendations', () => {
    const snapshot = buildShelterClosureSnapshot(createInitialShelterClosureDataset());

    const delhi = snapshot.items.find((i) => i.recommendation.id === 'rec-dl-nw-fire-exit');
    const lucknow = snapshot.items.find((i) => i.recommendation.id === 'rec-up-lko-roof-earthing');
    const ernakulam = snapshot.items.find((i) => i.recommendation.id === 'rec-kl-ekm-gen-firenoc');
    const kamrup = snapshot.items.find((i) => i.recommendation.id === 'rec-as-kam-linen-grievance');

    expect(delhi.derived.indicatorStatus).toBe('computed');
    expect(delhi.derived.responseLagDays).toBe(25); // 2026-08-26 -> 2026-09-20

    expect(lucknow.overallHealth).toBe(HEALTH_STATES.CONFLICTING);
    expect(lucknow.derived.indicatorStatus).toBe('withheld_conflict');

    expect(ernakulam.overallHealth).toBe(HEALTH_STATES.UNAVAILABLE);
    expect(ernakulam.derived.indicatorStatus).toBe('withheld_unavailable');

    expect(kamrup.overallHealth).toBe(HEALTH_STATES.MISSING_PROVENANCE);
    expect(kamrup.derived.indicatorStatus).toBe('withheld_missing_provenance');
  });

  it('builds reverse-chronological timelines, filters, low-bandwidth digests, and disclaimer-preserving exports', () => {
    const snapshot = buildShelterClosureSnapshot(createInitialShelterClosureDataset());

    expect(snapshot.timeline.length).toBeGreaterThan(12);
    for (let i = 1; i < snapshot.timeline.length; i += 1) {
      expect(
        String(snapshot.timeline[i - 1].timestamp).localeCompare(
          String(snapshot.timeline[i].timestamp),
        ),
      ).toBeGreaterThanOrEqual(0);
    }

    const womenHomes = filterTrackerRecommendations(snapshot.items, {
      homeCategory: HOME_CATEGORIES.WOMENS_SHELTER_HOME,
      findingCategory: FINDING_CATEGORIES.SANITATION_WATER_HYGIENE,
    });
    expect(womenHomes).toHaveLength(1);
    expect(womenHomes[0].recommendation.id).toBe('rec-mh-pun-water-washroom');

    const visibleStale = filterTrackerRecommendations(snapshot.items, {
      healthState: HEALTH_STATES.STALE,
    });
    expect(visibleStale).toHaveLength(1);
    expect(visibleStale[0].recommendation.id).toBe('rec-od-ctc-ramp-drill');

    const digest = buildLowBandwidthTrackerDigest(womenHomes[0]);
    expect(digest).toContain('REC-MH-PUN-2026-04');
    expect(digest).toContain('Authority Action Date: 2026-12-02');
    expect(digest).toContain('Verified Closure Recorded: NO');
    expect(digest).toContain('https://pune.gov.in/');
    expect(digest).toContain('sha256:');
    expect(digest).toContain(OUT_OF_SCOPE_NOTICE);

    const csv = exportTrackerCsv(snapshot.items);
    expect(csv).toContain('authority_action_date');
    expect(csv).toContain('verified_closure_recorded');
    expect(csv).toContain('source_url');
    expect(csv).toContain('checksum');
    expect(csv).toContain('last_verified_date');
    expect(csv).toContain('disclaimer');
    expect(csv).toContain('Civic Help Setu does NOT independently certify facility safety');

    const json = JSON.parse(exportTrackerJson(snapshot, { role: ROLES.PUBLIC_VIEWER }));
    expect(json.disclaimer).toBe(OUT_OF_SCOPE_NOTICE);
    expect(json.dataLayersIncluded).toEqual([DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED]);
    expect(json.officialRecords[0].sourceReferences.length).toBeGreaterThanOrEqual(4);
    expect(json.publicSubmissions).toBeUndefined();
  });
});
