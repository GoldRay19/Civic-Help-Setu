import { describe, expect, it } from 'vitest';
import { createInitialDataset } from './dataset.js';
import {
  buildCsvEvidenceBundle,
  buildJsonEvidenceBundle,
  buildRuleTimeline,
  compareJurisdictionAppealRoutes,
  compareRuleVersions,
  matchRulesForJurisdiction,
  submitUserObservation,
  transitionEditorialReview,
} from './ruleEngine.js';
import { ROLES } from './privacy.js';
import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DISASTER_EVENT_TYPES,
  HEALTH_STATES,
  OUT_OF_SCOPE_NOTICE,
  REVIEW_STATUSES,
} from './schemas.js';

describe('rule engine matching, comparisons, review, and exports (#5625)', () => {
  it('matches exact district, parent state, and Union fallback jurisdictions accurately', () => {
    const ds = createInitialDataset();
    const withFallback = matchRulesForJurisdiction(ds, {
      jurisdictionId: 'jur-in-od-puri',
      eventType: DISASTER_EVENT_TYPES.FLOOD,
      includeFallbackAncestors: true,
    });
    expect(withFallback.some((m) => m.matchScope === 'exact')).toBe(true);
    expect(withFallback.some((m) => m.matchScope === 'parent_tier_1')).toBe(true);
    expect(withFallback.some((m) => m.matchScope === 'parent_tier_2')).toBe(true);
    expect(withFallback[0].matchScope).toBe('exact');

    const exactOnly = matchRulesForJurisdiction(ds, {
      jurisdictionId: 'jur-in-od-puri',
      includeFallbackAncestors: false,
    });
    expect(exactOnly.every((m) => m.rule.jurisdictionId === 'jur-in-od-puri')).toBe(true);
  });

  it('resolves historical versions via as-of effective date lookup', () => {
    const ds = createInitialDataset();
    const in2020 = matchRulesForJurisdiction(ds, {
      jurisdictionId: 'jur-in',
      asOfDate: '2020-06-01',
    });
    expect(in2020).toHaveLength(1);
    expect(in2020[0].rule.id).toBe('rule-mha-housing-v1-0');
    expect(in2020[0].resolvedFromArchive).toBe(true);

    const in2023 = matchRulesForJurisdiction(ds, {
      jurisdictionId: 'jur-in',
      asOfDate: '2023-05-01',
    });
    expect(in2023[0].rule.id).toBe('rule-mha-housing-v2-0');
    expect(in2023[0].resolvedFromArchive).toBe(true);

    const in2025 = matchRulesForJurisdiction(ds, {
      jurisdictionId: 'jur-in',
      asOfDate: '2025-05-01',
    });
    expect(in2025[0].rule.id).toBe('rule-mha-housing-v2-1');
    expect(in2025[0].resolvedFromArchive).toBe(false);
  });

  it('compares rule versions and jurisdiction appeal routes while flagging derived layer', () => {
    const ds = createInitialDataset();
    const mhaCurrent = ds.ruleVersions.find((r) => r.id === 'rule-mha-housing-v2-1');
    const mhaV1 = mhaCurrent.archivedHistory.find((r) => r.id === 'rule-mha-housing-v1-0');

    const verCmp = compareRuleVersions(mhaV1, mhaCurrent, ds);
    expect(verCmp.valid).toBe(true);
    expect(verCmp.isOfficialFact).toBe(false);
    expect(verCmp.doesNotDetermineEntitlement).toBe(true);
    expect(verCmp.lossCategories.added).toContain('ex_gratia_death');
    expect(verCmp.lossCategories.added).toContain('livelihood_artisan');
    expect(verCmp.formReferences.added).toContain('MHA-RR-2024-Window');

    const jurCmp = compareJurisdictionAppealRoutes(ds, 'jur-in-od', 'jur-in-up-vns', {
      eventType: DISASTER_EVENT_TYPES.FLOOD,
    });
    expect(jurCmp.left.appealRoutes[0].tiers).toHaveLength(3);
    expect(jurCmp.right.usedParentFallback).toBe(true);
    expect(jurCmp.right.appealRoutes[0].tiers).toHaveLength(2);
  });

  it('withholds derived summaries for conflicting, unavailable, and missing-provenance records', () => {
    const ds = createInitialDataset();
    const all = matchRulesForJurisdiction(ds, { referenceDate: CATALOG_REFERENCE_DATE });
    const byId = new Map(all.map((m) => [m.rule.id, m]));

    expect(byId.get('rule-od-puri-7day').derived.withheldReason).toBe(
      `withheld_${HEALTH_STATES.CONFLICTING}`,
    );
    expect(byId.get('rule-kl-landslide-v1').derived.withheldReason).toBe(
      `withheld_${HEALTH_STATES.UNAVAILABLE}`,
    );
    expect(byId.get('rule-missing-prov-demo').derived.withheldReason).toBe(
      `withheld_${HEALTH_STATES.MISSING_PROVENANCE}`,
    );
    expect(byId.get('rule-mha-housing-v2-1').derived.withheldReason).toBe('');
    expect(byId.get('rule-mha-housing-v2-1').derived.doesNotDetermineEntitlement).toBe(true);
  });

  it('builds chronological timeline containing current and archived snapshots', () => {
    const ds = createInitialDataset();
    const timeline = buildRuleTimeline(ds, { jurisdictionId: 'jur-in' });
    expect(timeline.length).toBeGreaterThanOrEqual(3);
    const v21 = timeline.find((e) => e.version === '2.1.0');
    expect(v21.isCurrent).toBe(true);
    expect(v21.diffsFromPrevious.length).toBeGreaterThan(0);
  });

  it('keeps user observations separate, auto-holds sensitive input, and logs editorial review', () => {
    const ds = createInitialDataset();
    const initialRuleCount = ds.ruleVersions.length;
    const submitted = submitUserObservation(ds, {
      jurisdictionId: 'jur-in-od',
      eventType: 'flood',
      observationKind: 'form_link_mismatch',
      referenceNumber: 'OD-RDM-2025-118',
      sourceUrl: 'http://unsafe-site.example/',
      summary: 'Applicant: Sunita Devi mobile 9876543210 reported broken form link on desk notice.',
    });

    expect(submitted.nextDataset.ruleVersions).toHaveLength(initialRuleCount);
    expect(submitted.observation.dataLayer).toBe(DATA_LAYERS.USER_OBSERVATION);
    expect(submitted.observation.verifiedOfficial).toBe(false);
    expect(submitted.observation.sourceUrl).toBe('');
    expect(submitted.observation.hadSensitiveContent).toBe(true);
    expect(submitted.observation.summary).not.toContain('9876543210');
    expect(submitted.reviewItem.status).toBe(REVIEW_STATUSES.HELD_SENSITIVE);

    const triaged = transitionEditorialReview(submitted.nextDataset, {
      reviewItemId: submitted.reviewItem.id,
      toStatus: REVIEW_STATUSES.UNDER_REVIEW,
      role: ROLES.EDITORIAL_REVIEWER,
      note: 'Verified redaction complete; checking official portal.',
    });
    expect(triaged.updatedItem.status).toBe(REVIEW_STATUSES.UNDER_REVIEW);
    expect(triaged.nextDataset.auditTrail[0].actorRole).toBe(ROLES.EDITORIAL_REVIEWER);
  });

  it('builds JSON and formula-safe CSV evidence bundles with disclaimers and layer separation', () => {
    const ds = createInitialDataset();
    const officialOnly = buildJsonEvidenceBundle(ds, { includeObservations: false });
    expect(officialOnly.metadata.disclaimer).toBe(OUT_OF_SCOPE_NOTICE);
    expect(officialOnly.userObservations).toHaveLength(0);
    expect(officialOnly.officialRecords.length).toBeGreaterThan(0);

    const withObs = buildJsonEvidenceBundle(ds, { includeObservations: true });
    expect(withObs.userObservations.length).toBeGreaterThan(0);
    expect(withObs.userObservations[0].verifiedOfficial).toBe(false);

    const formulaDs = {
      ...ds,
      userObservations: [
        {
          ...ds.userObservations[0],
          summary: '=HYPERLINK("https://evil.example","click")',
        },
      ],
    };
    const csv = buildCsvEvidenceBundle(formulaDs, { includeObservations: true });
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain('Disclaimer');
  });
});
