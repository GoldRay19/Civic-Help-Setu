import { describe, expect, it } from 'vitest';
import {
  HUB_REFERENCE_DATE,
  OFFICIAL_SOURCES,
  SEED_BLOCKAGE_REPORTS,
} from './catalog.js';
import {
  buildHubSummary,
  buildLocalReportPacket,
  buildPrintableBrief,
  buildStatusUpdatePatch,
  checkForUnsafeClearanceInstructions,
  classifyPriorityAndTriage,
  detectDuplicateCorridors,
  evaluateReportFreshness,
  evaluateSourceFreshness,
  filterAndSortReports,
  resolveAuthorityRouting,
} from './engine.js';

describe('priority triage and routine vs emergency separation', () => {
  it('classifies minor non-blocking litter as routine maintenance', () => {
    const res = classifyPriorityAndTriage({
      incidentTrigger: 'routine_accumulation',
      severity: 'minor_obstruction',
      assetType: 'footpath',
      activeHazards: [],
      accessibleImpacts: [],
    });
    expect(res.triageClass).toBe('routine_maintenance');
    expect(res.priorityTier).toBe('routine_maintenance');
    expect(res.affectsEmergencyAccess).toBe(false);
    expect(res.emergencyCallRecommended).toBe(false);
  });

  it('escalates active life-safety hazards to critical emergency access', () => {
    const res = classifyPriorityAndTriage({
      incidentTrigger: 'tree_fall_wind',
      severity: 'partial_blockage',
      assetType: 'public_road',
      activeHazards: ['downed_power_line'],
      accessibleImpacts: [],
    });
    expect(res.triageClass).toBe('immediate_emergency_hazard');
    expect(res.priorityTier).toBe('critical_emergency_access');
    expect(res.emergencyCallRecommended).toBe(true);
  });

  it('prioritises blocked emergency-vehicle access routes', () => {
    const res = classifyPriorityAndTriage({
      incidentTrigger: 'storm_cyclone',
      severity: 'full_blockage',
      assetType: 'access_route',
      activeHazards: [],
      accessibleImpacts: ['blocks_emergency_vehicles', 'blocks_hospital_or_clinic'],
    });
    expect(res.priorityTier).toBe('critical_emergency_access');
    expect(res.affectsEmergencyAccess).toBe(true);
  });

  it('marks blocked wheelchair footpaths as urgent public hazard', () => {
    const res = classifyPriorityAndTriage({
      incidentTrigger: 'fire_smoke',
      severity: 'full_blockage',
      assetType: 'footpath',
      activeHazards: [],
      accessibleImpacts: ['blocks_step_free_route'],
    });
    expect(res.triageClass).toBe('post_incident_access_barrier');
    expect(res.priorityTier).toBe('urgent_public_hazard');
  });
});

describe('multi-agency ownership routing and insufficient location detail', () => {
  it('routes municipal footpath barrier with good location to single ULB', () => {
    const route = resolveAuthorityRouting({
      state: 'Odisha',
      district: 'Balasore',
      wardOrLocality: 'Ward 10 — College road area',
      nearestLandmark: 'Opposite public library front junction',
      assetType: 'footpath',
      roadClass: 'municipal_street',
      incidentTrigger: 'storm_cyclone',
      severity: 'partial_blockage',
    });
    expect(route.ownershipMode).toBe('single_agency');
    expect(route.primaryAgencyType).toBe('municipal_ulb');
    expect(route.coordinatingAgencies).toHaveLength(0);
    expect(route.locationCheck.isSufficient).toBe(true);
  });

  it('routes storm drain adjoining state highway as multi-agency PWD + ULB', () => {
    const route = resolveAuthorityRouting({
      state: 'Kerala',
      district: 'Wayanad',
      wardOrLocality: 'Kalpetta south corridor',
      nearestLandmark: 'Beside public hospital bus bay turn',
      assetType: 'storm_drain',
      roadClass: 'state_highway_pwd',
      incidentTrigger: 'flood_waterlogging',
      severity: 'full_blockage',
      accessibleImpacts: ['blocks_storm_drain_near_homes'],
    });
    expect(route.ownershipMode).toBe('multi_agency');
    expect(route.primaryAgencyType).toBe('public_works_pwd');
    expect(route.coordinatingAgencies.some((a) => a.includes('LSGD'))).toBe(true);
    expect(route.multiAgencyAdvisory).toContain('112');
  });

  it('promotes DDMA to lead when an active hazard hits a national highway', () => {
    const route = resolveAuthorityRouting({
      state: 'Assam',
      district: 'Kamrup Metropolitan',
      wardOrLocality: 'Jalukbari outer zone',
      nearestLandmark: 'West of highway footbridge steps',
      assetType: 'public_road',
      roadClass: 'national_highway',
      incidentTrigger: 'landslide_slope',
      severity: 'full_blockage',
      activeHazards: ['unstable_structure_or_slope'],
      accessibleImpacts: ['blocks_emergency_vehicles'],
    });
    expect(route.ownershipMode).toBe('multi_agency');
    expect(route.primaryAgencyType).toBe('disaster_management');
    expect(route.coordinatingAgencies.some((a) => a.includes('NHAI'))).toBe(true);
    expect(route.sourceIds).toContain('src-nhai');
    expect(route.sourceIds).toContain('src-morth');
  });

  it('holds reports with insufficient location detail as unverified multi-owner', () => {
    const route = resolveAuthorityRouting({
      state: 'Kerala',
      district: 'Wayanad',
      wardOrLocality: 'road',
      nearestLandmark: 'near tree',
      assetType: 'public_road',
      roadClass: 'municipal_street',
      incidentTrigger: 'tree_fall_wind',
      severity: 'partial_blockage',
    });
    expect(route.locationCheck.quality).toBe('insufficient');
    expect(route.ownershipMode).toBe('unverified');
    expect(route.coordinatingAgencies.length).toBeGreaterThanOrEqual(1);
    expect(route.locationCheck.prompts.length).toBeGreaterThanOrEqual(1);
  });

  it('falls back to national portals without inventing contacts for uncatalogued states', () => {
    const route = resolveAuthorityRouting({
      state: 'Unknown Test State',
      district: 'Sample District',
      wardOrLocality: 'Ward 5 central area',
      nearestLandmark: 'Opposite public bus terminal crossing',
      assetType: 'public_road',
      roadClass: 'rural_panchayat',
      incidentTrigger: 'flood_waterlogging',
      severity: 'partial_blockage',
    });
    expect(route.jurisdictionMatched).toBe('national_fallback');
    expect(route.sourceIds).toContain('src-india-states');
    expect(route.sourceIds).toContain('src-ommas-pmgsy');
  });
});

describe('packet building, route withholding, freshness, and filtering', () => {
  it('withholds sensitive operational route wording and masks agency ref', () => {
    const packet = buildLocalReportPacket(
      {
        state: 'Odisha',
        district: 'Balasore',
        wardOrLocality: 'Ward 14 — Station Bazaar',
        nearestLandmark: 'Near public school crossing',
        assetType: 'access_route',
        roadClass: 'municipal_street',
        incidentTrigger: 'storm_cyclone',
        severity: 'full_blockage',
        accessibleImpacts: ['blocks_emergency_vehicles'],
        summary:
          'Fallen tree blocks ambulance bay corridor near 21.4932, 86.9311. Call 9876543210.',
        evidenceModality: 'text_description',
        agencyRef: 'GRV-2026-99412',
        observedDate: '2026-12-29',
      },
      '2026-12-30T09:00:00Z',
    );
    expect(packet.trackingRef).toMatch(/^CHS-DEB-[A-F0-9]{4}$/);
    expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(packet.operationalRouteWithheld).toBe(true);
    expect(packet.redactionApplied).toBe(true);
    expect(packet.summary).not.toContain('ambulance bay corridor');
    expect(packet.summary).not.toContain('21.4932');
    expect(packet.summary).not.toContain('9876543210');
    expect(packet.agencyRefMasked).toBe('••••9412');

    const brief = buildPrintableBrief(packet, OFFICIAL_SOURCES);
    expect(brief).toContain('NOT SUBMITTED TO ANY GOVERNMENT SERVER');
    expect(brief).toContain('operational route withheld');
    expect(brief).toContain('••••9412');
  });

  it('flags insufficient location packets with needs_location_detail status', () => {
    const packet = buildLocalReportPacket(
      {
        state: 'Kerala',
        district: 'Wayanad',
        wardOrLocality: 'market',
        nearestLandmark: 'blocked',
        assetType: 'public_road',
        roadClass: 'unknown_road_class',
        incidentTrigger: 'tree_fall_wind',
        severity: 'partial_blockage',
        summary: 'Road blocked somewhere near market area after rain.',
        evidenceModality: 'text_description',
        observedDate: '2026-12-29',
      },
      '2026-12-30T09:00:00Z',
    );
    expect(packet.status).toBe('needs_location_detail');
    expect(packet.locationQuality).toBe('insufficient');
  });

  it('evaluates stale sources, stale linked propagation, and unavailable sources', () => {
    const staleSrc = OFFICIAL_SOURCES.find((s) => s.id === 'src-archived-debris-note');
    expect(evaluateSourceFreshness(staleSrc, HUB_REFERENCE_DATE).isStale).toBe(true);

    const unavailableSrc = OFFICIAL_SOURCES.find((s) => s.id === 'src-regional-feed-unavailable');
    expect(evaluateSourceFreshness(unavailableSrc, HUB_REFERENCE_DATE).isUnavailable).toBe(true);

    const staleReport = SEED_BLOCKAGE_REPORTS.find((r) => r.id === 'rep-stale-drain-04');
    const staleEval = evaluateReportFreshness(staleReport, OFFICIAL_SOURCES, HUB_REFERENCE_DATE);
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.staleSourceIds).toContain('src-archived-debris-note');

    const unavailReport = SEED_BLOCKAGE_REPORTS.find((r) => r.id === 'rep-unavailable-source-05');
    const unavailEval = evaluateReportFreshness(unavailReport, OFFICIAL_SOURCES, HUB_REFERENCE_DATE);
    expect(unavailEval.status).toBe('unavailable_source');
    expect(unavailEval.hasUnavailableSource).toBe(true);
  });

  it('detects unsafe DIY clearance wording', () => {
    expect(
      checkForUnsafeClearanceInstructions('Residents tried to cut fallen wire near the pole.').unsafe,
    ).toBe(true);
    expect(
      checkForUnsafeClearanceInstructions('Please climb into storm drain to pull plastic out.').unsafe,
    ).toBe(true);
    expect(
      checkForUnsafeClearanceInstructions('Observed fallen branches from opposite pavement.').unsafe,
    ).toBe(false);
  });

  it('updates status history and detects duplicate corridors', () => {
    const seed = SEED_BLOCKAGE_REPORTS[0];
    const patch = buildStatusUpdatePatch(
      seed,
      'referred_local_only',
      { note: 'Submitted on state portal', agencyRef: 'OSDMA-2026-8844' },
      '2026-12-30T10:00:00Z',
    );
    expect(patch.status).toBe('referred_local_only');
    expect(patch.agencyRefMasked).toBe('••••8844');
    expect(patch.statusHistory.length).toBe(seed.statusHistory.length + 1);

    const clusters = detectDuplicateCorridors([seed, { ...seed, id: 'dup-2', trackingRef: 'CHS-DEB-2000' }]);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].count).toBe(2);
  });

  it('filters out routine maintenance by default and computes summary counts', () => {
    const emergencyOnly = filterAndSortReports(SEED_BLOCKAGE_REPORTS, { scope: 'emergency_only' });
    expect(emergencyOnly.some((r) => r.triageClass === 'routine_maintenance')).toBe(false);
    expect(emergencyOnly[0].priorityTier).toBe('critical_emergency_access');

    const summary = buildHubSummary(SEED_BLOCKAGE_REPORTS, OFFICIAL_SOURCES, HUB_REFERENCE_DATE);
    expect(summary.criticalCount).toBeGreaterThanOrEqual(2);
    expect(summary.multiAgencyCount).toBeGreaterThanOrEqual(3);
    expect(summary.insufficientLocationCount).toBeGreaterThanOrEqual(1);
    expect(summary.routineCount).toBe(1);
    expect(summary.unavailableSourceCount).toBe(1);
    expect(summary.staleSourceCount).toBeGreaterThanOrEqual(1);
  });
});
