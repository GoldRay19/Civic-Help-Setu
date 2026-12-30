import { describe, it, expect } from 'vitest';
import {
  INFRASTRUCTURE_CATEGORIES,
  JURISDICTION_RECORDS,
  OFFICIAL_SOURCES,
  PLANNER_META,
} from './catalog.js';
import {
  buildChecklistProgress,
  buildDatasetAudit,
  buildOutagePacket,
  buildPrintableBrief,
  daysBetweenIso,
  detectDuplicateReports,
  evaluateSourceFreshness,
  filterJurisdictions,
  resolveAuthorityRouting,
} from './engine.js';

describe('criticalInfrastructureOutageEscalation engine', () => {
  it('computes UTC day deltas accurately and rejects invalid dates', () => {
    expect(daysBetweenIso('2026-12-20', '2026-12-30')).toBe(10);
    expect(daysBetweenIso('2026-02-31', '2026-12-30')).toBeNull();
  });

  it('classifies fresh, stale, unavailable, and invalid-date sources accurately', () => {
    expect(
      evaluateSourceFreshness(
        { lastVerified: '2026-12-30', sourceStatus: 'verified' },
        '2026-12-30',
      ).state,
    ).toBe('fresh');

    expect(
      evaluateSourceFreshness(
        { lastVerified: '2026-03-15', sourceStatus: 'verified' },
        '2026-12-30',
      ).state,
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        { lastVerified: '2026-12-30', sourceStatus: 'unavailable' },
        '2026-12-30',
      ).state,
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        { lastVerified: 'bad-date', sourceStatus: 'verified' },
        '2026-12-30',
      ).state,
    ).toBe('invalid_date');
  });

  it('routes single-owner lamp fault to municipal authority without inventing repair SLAs', () => {
    const routing = resolveAuthorityRouting({
      categoryId: 'evacuation_street_lighting',
      subCauseId: 'fixture_or_pole_fault',
      jurisdictionId: 'odisha-balasore-zone',
      referenceDate: PLANNER_META.referenceDate,
    });
    expect(routing.routingStatus).toBe('resolved');
    expect(routing.crossAgency).toBe(false);
    expect(routing.primaryAuthority.tierId).toBe('municipal');
    expect(routing.hasVerifiedRepairTimeline).toBe(false);
    expect(routing.timelineUncertaintyNote).toContain('No single national emergency repair-hour SLA');
    expect(routing.verifiedTimelines.some((t) => t.sourceId === 'cpgrams')).toBe(true);
  });

  it('routes cross-agency feeder outage and relief-site water interruption with handoff partners', () => {
    const lightingFeeder = resolveAuthorityRouting({
      categoryId: 'evacuation_street_lighting',
      subCauseId: 'feeder_or_grid_outage',
      jurisdictionId: 'odisha-balasore-zone',
    });
    expect(lightingFeeder.routingStatus).toBe('cross_agency');
    expect(lightingFeeder.crossAgency).toBe(true);
    expect(lightingFeeder.primaryAuthority.tierId).toBe('utility');
    expect(lightingFeeder.supportingAuthorities.map((a) => a.tierId)).toEqual(
      expect.arrayContaining(['municipal', 'district']),
    );
    expect(lightingFeeder.handoffSteps.length).toBeGreaterThanOrEqual(3);

    const toiletWater = resolveAuthorityRouting({
      categoryId: 'relief_site_toilets',
      subCauseId: 'water_or_sewer_supply',
      jurisdictionId: 'kerala-wayanad-sector',
    });
    expect(toiletWater.routingStatus).toBe('cross_agency');
    expect(toiletWater.primaryAuthority.tierId).toBe('utility');
    expect(toiletWater.supportingAuthorities.map((a) => a.tierId)).toEqual(
      expect.arrayContaining(['municipal', 'district']),
    );

    const rampDamage = resolveAuthorityRouting({
      categoryId: 'emergency_access_ramps',
      subCauseId: 'structural_ramp_damage',
      jurisdictionId: 'assam-kamrup-hub',
    });
    expect(rampDamage.routingStatus).toBe('cross_agency');
    expect(rampDamage.primaryAuthority.tierId).toBe('district');
    expect(rampDamage.supportingAuthorities.map((a) => a.tierId)).toEqual(['municipal']);
  });

  it('refuses to invent authority contacts or timelines for incomplete jurisdiction records', () => {
    const routing = resolveAuthorityRouting({
      categoryId: 'emergency_access_ramps',
      subCauseId: 'structural_ramp_damage',
      jurisdictionId: 'incomplete-jurisdiction-demo',
    });
    expect(routing.routingStatus).toBe('incomplete_jurisdiction');
    expect(routing.primaryAuthority).toBeNull();
    expect(routing.supportingAuthorities).toEqual([]);
    expect(routing.missingFields).toEqual(
      expect.arrayContaining(['state', 'district', 'localBody', 'utilityZone', 'districtAuthority']),
    );
    expect(routing.fallbackSources.map((s) => s.id)).toEqual(
      expect.arrayContaining(['india-states', 'cpgrams', 'sachet']),
    );
  });

  it('surfaces stale and unavailable source health warnings cleanly', () => {
    const stale = resolveAuthorityRouting({
      categoryId: 'evacuation_street_lighting',
      subCauseId: 'fixture_or_pole_fault',
      jurisdictionId: 'stale-jurisdiction-demo',
      referenceDate: PLANNER_META.referenceDate,
    });
    expect(stale.sourceHealth.hasStale).toBe(true);
    expect(stale.sourceHealth.staleSources.some((s) => s.id === 'archived-charter-ref')).toBe(true);

    const unavailable = resolveAuthorityRouting({
      categoryId: 'relief_backup_power_water',
      subCauseId: 'grid_supply_and_pump_trip',
      jurisdictionId: 'unavailable-source-demo',
      referenceDate: PLANNER_META.referenceDate,
    });
    expect(unavailable.sourceHealth.hasUnavailable).toBe(true);
    expect(
      unavailable.sourceHealth.unavailableSources.some((s) => s.id === 'live-outage-feed-unavailable'),
    ).toBe(true);
  });

  it('hides timeline entries from stale or unavailable sources', () => {
    const staleCpgramsSources = OFFICIAL_SOURCES.map((s) =>
      s.id === 'cpgrams' ? { ...s, lastVerified: '2026-01-01', sourceStatus: 'stale' } : s,
    );
    const routing = resolveAuthorityRouting({
      categoryId: 'evacuation_street_lighting',
      subCauseId: 'fixture_or_pole_fault',
      jurisdictionId: 'odisha-balasore-zone',
      sources: staleCpgramsSources,
      referenceDate: '2026-12-30',
    });
    expect(routing.verifiedTimelines).toEqual([]);
  });

  it('detects duplicate reports by location window or masked reference suffix', () => {
    const existing = [
      {
        id: 'out-1',
        categoryId: 'evacuation_street_lighting',
        jurisdictionId: 'odisha-balasore-zone',
        facilityLabel: 'Ward 4 Bus Stop Evacuation Corridor',
        observedDate: '2026-12-29',
        referenceIdMasked: '••••4821',
        status: 'logged_externally',
      },
    ];

    const nearMatch = detectDuplicateReports(
      {
        categoryId: 'evacuation_street_lighting',
        jurisdictionId: 'odisha-balasore-zone',
        facilityLabel: 'ward 4 bus stop evacuation corridor',
        observedDate: '2026-12-30',
      },
      existing,
    );
    expect(nearMatch.isPotentialDuplicate).toBe(true);
    expect(nearMatch.matches).toHaveLength(1);

    const refMatch = detectDuplicateReports(
      {
        categoryId: 'relief_site_toilets',
        jurisdictionId: 'kerala-wayanad-sector',
        facilityLabel: 'Different camp block',
        observedDate: '2026-12-10',
        referenceId: 'DISCOM-994821',
      },
      existing,
    );
    expect(refMatch.isPotentialDuplicate).toBe(true);
    expect(refMatch.matchReasons).toContain('Matching masked reference suffix');

    const outsideWindow = detectDuplicateReports(
      {
        categoryId: 'evacuation_street_lighting',
        jurisdictionId: 'odisha-balasore-zone',
        facilityLabel: 'Ward 4 Bus Stop Evacuation Corridor',
        observedDate: '2026-12-10',
      },
      existing,
    );
    expect(outsideWindow.isPotentialDuplicate).toBe(false);
  });

  it('tracks checklist progress and builds redacted local packets and printable briefs', () => {
    const cat = INFRASTRUCTURE_CATEGORIES[0];
    const progress = buildChecklistProgress(cat, ['sl-corridor', 'sl-pole-count']);
    expect(progress.completedRequired).toBe(2);
    expect(progress.allRequiredComplete).toBe(false);

    const routing = resolveAuthorityRouting({
      categoryId: 'evacuation_street_lighting',
      subCauseId: 'feeder_or_grid_outage',
      jurisdictionId: 'odisha-balasore-zone',
    });
    const packet = buildOutagePacket(
      {
        categoryId: cat.id,
        subCauseId: 'feeder_or_grid_outage',
        jurisdictionId: 'odisha-balasore-zone',
        facilityLabel: 'Ward 4 Corridor near Bus Stop',
        observedDate: '2026-12-30',
        outageHours: 18,
        referenceId: 'DISCOM-774821',
        summary: 'Call 9876543210 or mail help@example.org ref GRV-2026-555555',
        evidenceUrl: 'https://powermin.gov.in/test?token=secret#frag',
        checkedEvidenceIds: ['sl-corridor'],
      },
      routing,
    );
    expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(packet.referenceIdMasked).toBe('••••4821');
    expect(packet.summary).not.toContain('9876543210');
    expect(packet.summary).not.toContain('help@example.org');
    expect(packet.summary).not.toContain('GRV-2026-555555');
    expect(packet.evidenceUrl).toBe('https://powermin.gov.in/test');

    const brief = buildPrintableBrief(packet, routing);
    expect(brief).toContain('NOT SUBMITTED TO ANY AUTHORITY');
    expect(brief).toContain('••••4821');
    expect(brief).toContain('Cross-Agency Partners');
  });

  it('filters jurisdictions and computes dataset audit metrics', () => {
    expect(filterJurisdictions(JURISDICTION_RECORDS, { status: 'incomplete' })).toHaveLength(1);
    expect(filterJurisdictions(JURISDICTION_RECORDS, { query: 'wayanad' })).toHaveLength(1);

    const audit = buildDatasetAudit(JURISDICTION_RECORDS, OFFICIAL_SOURCES, PLANNER_META.referenceDate);
    expect(audit.totalSources).toBe(OFFICIAL_SOURCES.length);
    expect(audit.staleSources).toBeGreaterThanOrEqual(1);
    expect(audit.unavailableSources).toBeGreaterThanOrEqual(1);
    expect(audit.incompleteJurisdictions).toBe(1);
    expect(audit.staleJurisdictions).toBeGreaterThanOrEqual(1);
    expect(audit.unavailableJurisdictions).toBe(1);
  });
});
