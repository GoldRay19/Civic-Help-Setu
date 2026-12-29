import { describe, expect, it } from 'vitest';
import { DEFAULT_AS_OF_DATE, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildRedactedExportPacket,
  evaluateAllSources,
  evaluateSourceStatus,
  filterSources,
  resolveAuthorityMapping,
} from './engine.js';

describe('evaluateSourceStatus freshness & provenance', () => {
  it('promotes aged sources past freshness window to outdated', () => {
    const staleDemo = OFFICIAL_SOURCES.find((s) => s.id === 'SRC-INDIACODE-012');
    const result = evaluateSourceStatus(staleDemo, DEFAULT_AS_OF_DATE);
    expect(result.effectiveStatus).toBe('outdated');
    expect(result.freshnessState).toBe('outdated');
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('flags future lastVerifiedAt dates as conflict', () => {
    const sample = { ...OFFICIAL_SOURCES[0], lastVerifiedAt: '2027-01-15' };
    const result = evaluateSourceStatus(sample, '2026-12-29');
    expect(result.effectiveStatus).toBe('conflict');
    expect(result.freshnessState).toBe('conflict');
    expect(result.ageDays).toBeLessThan(0);
  });

  it('marks missing/invalid lastVerifiedAt as incomplete', () => {
    const sample = { ...OFFICIAL_SOURCES[0], lastVerifiedAt: 'not-a-date' };
    const result = evaluateSourceStatus(sample, DEFAULT_AS_OF_DATE);
    expect(result.effectiveStatus).toBe('incomplete');
    expect(result.ageDays).toBeNull();
  });

  it('marks due_soon when age crosses 75% of freshness window', () => {
    const sample = {
      ...OFFICIAL_SOURCES[0],
      category: 'emergency_helpline', // 30-day window
      lastVerifiedAt: '2026-12-04', // 25 days old
      verificationStatus: 'verified',
    };
    const result = evaluateSourceStatus(sample, '2026-12-29');
    expect(result.effectiveStatus).toBe('verified');
    expect(result.freshnessState).toBe('due_soon');
  });

  it('preserves unavailable status for unconnected live feeds', () => {
    const liveFeed = OFFICIAL_SOURCES.find((s) => s.id === 'SRC-UDISE-LIVE-DEMO');
    const result = evaluateSourceStatus(liveFeed, DEFAULT_AS_OF_DATE);
    expect(result.effectiveStatus).toBe('unavailable');
    expect(result.freshnessState).toBe('unavailable');
  });
});

describe('evaluateAllSources & filterSources', () => {
  it('computes accurate health summary counts across official sources', () => {
    const { evaluated, counts } = evaluateAllSources({ asOfDate: DEFAULT_AS_OF_DATE });
    expect(counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(counts.outdated).toBeGreaterThanOrEqual(1);
    expect(counts.conflict).toBeGreaterThanOrEqual(1);
    expect(counts.unavailable).toBeGreaterThanOrEqual(1);
    expect(counts.incomplete).toBeGreaterThanOrEqual(1);
    expect(evaluated.every((s) => s.safeUrl.startsWith('https://'))).toBe(true);
  });

  it('filters sources by jurisdiction, status, and keyword query', () => {
    const { evaluated } = evaluateAllSources({ asOfDate: DEFAULT_AS_OF_DATE });
    const delhiConflicts = filterSources(evaluated, { jurisdiction: 'delhi', status: 'conflict' });
    expect(delhiConflicts.some((s) => s.id === 'SRC-DELHI-SPLIT-014')).toBe(true);

    const searchResult = filterSources(evaluated, { query: 'CPGRAMS' });
    expect(searchResult.some((s) => s.id === 'SRC-CPGRAMS-004')).toBe(true);

    const empty = filterSources(evaluated, { query: 'nonexistent-xyz-token' });
    expect(empty).toHaveLength(0);
  });
});

describe('resolveAuthorityMapping jurisdiction variation & edge cases', () => {
  it('prioritises emergency guidance when severity is immediate_danger', () => {
    const mapping = resolveAuthorityMapping({
      jurisdictionId: 'maharashtra',
      schoolTypeId: 'state_govt_rural',
      issueCategoryId: 'structural_safety',
      severityId: 'immediate_danger',
    });
    expect(mapping.isEmergency).toBe(true);
    expect(mapping.warnings.some((w) => w.code === 'EMERGENCY_FIRST')).toBe(true);
    expect(mapping.readiness.isReadyForPortal).toBe(false);
  });

  it('surfaces split-authority conflict for Delhi urban school civil/water issues', () => {
    const mapping = resolveAuthorityMapping({
      jurisdictionId: 'delhi',
      schoolTypeId: 'state_govt_urban',
      issueCategoryId: 'drinking_water_wash',
      severityId: 'service_unavailable',
    });
    expect(mapping.overallProvenance).toBe('conflict');
    expect(mapping.conflicts.some((c) => c.code === 'SPLIT_AUTHORITY_CONFLICT')).toBe(true);
    expect(mapping.conflicts[0].tieBreakerStep).toContain('signboard');
  });

  it('routes central autonomous schools (KVS/NVS) through CPGRAMS and Central RTI', () => {
    const mapping = resolveAuthorityMapping({
      jurisdictionId: 'delhi',
      schoolTypeId: 'kv_nvs_central',
      issueCategoryId: 'structural_safety',
      severityId: 'degraded_partial',
    });
    expect(mapping.conflicts).toHaveLength(0);
    expect(mapping.authorityTiers.some((t) => t.portalUrl === 'https://pgportal.gov.in/')).toBe(true);
    expect(mapping.authorityTiers.some((t) => t.portalUrl === 'https://rtionline.gov.in/')).toBe(true);
  });

  it('applies out-of-scope boundary for private unaided schools', () => {
    const mapping = resolveAuthorityMapping({
      jurisdictionId: 'maharashtra',
      schoolTypeId: 'private_unaided',
      issueCategoryId: 'incomplete_repair_grant',
      severityId: 'degraded_partial',
    });
    expect(mapping.overallProvenance).toBe('out_of_scope');
    expect(mapping.warnings.some((w) => w.code === 'PRIVATE_SCHOOL_SCOPE')).toBe(true);
    expect(mapping.warnings.some((w) => w.code === 'LIVE_FEED_UNAVAILABLE')).toBe(true);
  });

  it('falls back safely to India.gov.in without inventing URLs for unlisted states', () => {
    const mapping = resolveAuthorityMapping({
      jurisdictionId: 'unlisted',
      schoolTypeId: 'state_govt_rural',
      issueCategoryId: 'furniture_learning_spaces',
      severityId: 'degraded_partial',
    });
    expect(mapping.overallProvenance).toBe('incomplete');
    expect(mapping.warnings.some((w) => w.code === 'UNLISTED_JURISDICTION')).toBe(true);
    expect(mapping.jurisdiction.statePortalUrl).toContain('india.gov.in');
    expect(mapping.missingDataItems.length).toBeGreaterThan(0);
  });

  it('flags partial caveats for government-aided and tribal welfare schools', () => {
    const aided = resolveAuthorityMapping({
      jurisdictionId: 'maharashtra',
      schoolTypeId: 'govt_aided',
      issueCategoryId: 'structural_safety',
      severityId: 'degraded_partial',
    });
    expect(aided.warnings.some((w) => w.code === 'AIDED_SCHOOL_SPLIT')).toBe(true);

    const tribal = resolveAuthorityMapping({
      jurisdictionId: 'maharashtra',
      schoolTypeId: 'tribal_ashram_welfare',
      issueCategoryId: 'drinking_water_wash',
      severityId: 'service_unavailable',
    });
    expect(tribal.warnings.some((w) => w.code === 'TRIBAL_WELFARE_CHANNEL')).toBe(true);
  });

  it('tracks checklist readiness and updates portal readiness', () => {
    const checklistDoneIds = [
      'boundary_ramp_accessibility:barrier_location',
      'boundary_ramp_accessibility:missing_feature',
    ];
    const mapping = resolveAuthorityMapping(
      {
        jurisdictionId: 'maharashtra',
        schoolTypeId: 'state_govt_rural',
        issueCategoryId: 'boundary_ramp_accessibility',
        severityId: 'service_unavailable',
        observedOn: '2026-12-20',
        zoneLabel: 'Main gate',
        summary: 'Entrance ramp handrail detached on north edge.',
      },
      { asOfDate: DEFAULT_AS_OF_DATE, checklistDoneIds },
    );
    expect(mapping.readiness.percent).toBe(100);
    expect(mapping.readiness.isReadyForPortal).toBe(true);
  });
});

describe('buildRedactedExportPacket', () => {
  it('redacts personal identifiers, masks references, and excludes unverified reports', () => {
    const draft = {
      jurisdictionId: 'maharashtra',
      schoolTypeId: 'state_govt_rural',
      issueCategoryId: 'structural_safety',
      severityId: 'degraded_partial',
      observedOn: '2026-12-20',
      zoneLabel: 'East block near student named Rohan Sharma',
      referenceCode: 'PGMS-2026-987654',
      summary: 'Crack in roof. Call 9876543210 or email parent@example.org with PEN 12345678.',
    };
    const mapping = resolveAuthorityMapping(draft);
    const packet = buildRedactedExportPacket(draft, mapping);

    expect(packet.redactionCount).toBeGreaterThanOrEqual(4);
    expect(packet.text).not.toContain('9876543210');
    expect(packet.text).not.toContain('parent@example.org');
    expect(packet.text).not.toContain('Rohan Sharma');
    expect(packet.text).not.toContain('PGMS-2026-987654');
    expect(packet.text).toContain('7654');
    expect(packet.jsonPayload.isOfficialRecord).toBe(false);
    expect(packet.jsonPayload.privacySummary.containsUnverifiedCommunityReports).toBe(false);
    expect(packet.jsonPayload.privacySummary.containsPhotosOrGps).toBe(false);
  });
});
