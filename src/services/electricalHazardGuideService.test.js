import { describe, expect, it } from 'vitest';
import {
  buildFollowUpReference,
  buildHazardSummary,
  coarsenLocationText,
  createSafeAuditNote,
  detectSensitivePersonalData,
  ELECTRICAL_HAZARDS,
  evaluateSourceFreshness,
  findPotentialDuplicates,
  matchJurisdictionFromQuery,
  normalizeHazardDescription,
  normalizeHazardLocation,
  OFFICIAL_SOURCES,
  redactSensitivePersonalData,
  resolveAuthorityRoute,
  validateContactChannel,
  validateHazardSubmission,
} from './electricalHazardGuideService';

describe('electrical hazard guide service (#8035)', () => {
  it('includes fallen wires, damaged transformers, and exposed equipment with safe keep-away copy', () => {
    const ids = ELECTRICAL_HAZARDS.map((item) => item.id);
    expect(ids).toContain('fallen-wire');
    expect(ids).toContain('damaged-transformer');
    expect(ids).toContain('exposed-wire');
    expect(ids).toContain('sparking');
    expect(ids).toContain('leaning-pole');
    expect(ids).toContain('waterlogged-equipment');

    // Never instruct users to approach, inspect, touch, or repair
    for (const hazard of ELECTRICAL_HAZARDS) {
      const combined = `${hazard.instruction} ${hazard.plainInstruction}`.toLowerCase();
      expect(combined).not.toMatch(/\b(go closer|touch it to|inspect it|repair it|try to fix|take a photo|take a close)\b/);
    }
  });

  it('normalizes approximate location and safe-distance text', () => {
    expect(normalizeHazardLocation('  Near   the  east gate ')).toBe('Near the east gate');
    expect(normalizeHazardDescription('  Visible from pavement  ')).toBe('Visible from pavement');
  });

  it('detects and redacts sensitive personal data and exact coordinates', () => {
    const raw =
      'Flat 4B near bus stand, call 9876543210, test@example.com, 1234 5678 9012, ABCDE1234F, 28.613939, 77.209021';
    const findings = detectSensitivePersonalData(raw).map((item) => item.type);
    expect(findings).toContain('door_number');
    expect(findings).toContain('phone_number');
    expect(findings).toContain('email');
    expect(findings).toContain('aadhaar_like');
    expect(findings).toContain('pan_like');
    expect(findings).toContain('precise_coordinates');

    const redacted = redactSensitivePersonalData(raw);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('28.613939');
    expect(redacted).toContain('~28.61, 77.21');
  });

  it('coarsens broad-area comma-separated addresses to minimal trailing area', () => {
    expect(coarsenLocationText('12 Green Park, Sector 4, Central Market, Jaipur', 'broad_area')).toBe(
      'Central Market, Jaipur'
    );
    expect(coarsenLocationText('28.613939, 77.209021', 'masked_grid')).toBe(
      '~28.61, 77.21 (approx. 1.1 km grid)'
    );
  });

  it('builds a concise summary without a dispatch promise and labels local IDs honestly', () => {
    const summary = buildHazardSummary({
      hazardId: 'exposed-wire',
      location: 'Near market gate',
      description: 'Observed from pavement, phone 9876543210',
      localReferenceId: 'LOCAL-EH-TEST01',
    });
    expect(summary).toContain('Hazard: Exposed conductor or open junction box');
    expect(summary).toContain('is not dispatching responders');
    expect(summary).toContain('NOT an official docket');
    expect(summary).not.toContain('9876543210');
  });

  it('returns null summary for unknown hazards and validates missing inputs', () => {
    expect(buildHazardSummary({ hazardId: 'unknown' })).toBeNull();
    const invalid = validateHazardSubmission({ hazardId: '', location: '  ' });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.hazardId).toBeTruthy();
    expect(invalid.errors.location).toBeTruthy();
  });

  it('handles unclear asset ownership without guessing a single operator', () => {
    const route = resolveAuthorityRoute({
      hazardId: 'fallen-wire',
      jurisdictionId: 'dl_delhi',
      ownershipId: 'unclear',
    });
    expect(route.ownershipUnclear).toBe(true);
    expect(route.routeGuidance.join(' ')).toContain('Asset ownership is unclear');
    expect(route.routeGuidance.join(' ')).toContain('Do not approach poles');
    expect(route.primarySources.some((src) => src.url === 'https://112.gov.in/')).toBe(true);
  });

  it('flags conflicting, unverified, stale, and unavailable sources accurately', () => {
    const upRoute = resolveAuthorityRoute({
      hazardId: 'damaged-transformer',
      jurisdictionId: 'up_state',
      ownershipId: 'discom_line_transformer',
    });
    expect(upRoute.hasConflictingSource).toBe(true);

    const chennaiRoute = resolveAuthorityRoute({
      hazardId: 'fallen-wire',
      jurisdictionId: 'tn_chennai',
    });
    expect(chennaiRoute.hasUnverifiedSource).toBe(true);

    const unavailableRoute = resolveAuthorityRoute({
      hazardId: 'fallen-wire',
      jurisdictionId: 'other_unavailable',
    });
    expect(unavailableRoute.hasUnavailableSource).toBe(true);

    const staleCheck = evaluateSourceFreshness(
      { id: 's1', cadence: 'emergency', status: 'verified', lastVerifiedAt: '2026-01-01' },
      '2026-12-30'
    );
    expect(staleCheck.status).toBe('stale');

    const freshCheck = evaluateSourceFreshness(OFFICIAL_SOURCES[0], '2026-12-30');
    expect(freshCheck.status).toBe('verified');

    const missingDateCheck = evaluateSourceFreshness(
      { id: 's2', cadence: 'standard', status: 'verified', lastVerifiedAt: null },
      '2026-12-30'
    );
    expect(missingDateCheck.status).toBe('unverified');
  });

  it('blocks unsafe, non-HTTPS, missing, and runtime-failed contact links', () => {
    expect(validateContactChannel({ type: 'url', url: 'javascript:alert(1)' }).status).toBe('invalid_url');
    expect(validateContactChannel({ type: 'url', url: 'http://example.gov.in/' }).status).toBe('insecure_protocol');
    expect(validateContactChannel({ type: 'url', url: '' }).status).toBe('missing');
    expect(
      validateContactChannel(
        { type: 'url', url: 'https://112.gov.in/' },
        new Set(['https://112.gov.in/'])
      ).status
    ).toBe('failed_runtime');
    expect(validateContactChannel({ type: 'tel', value: '112' }).href).toBe('tel:112');
    expect(validateContactChannel({ type: 'tel', value: '112' }, new Set(['tel:112'])).status).toBe('failed_runtime');
    expect(validateContactChannel({ type: 'url', url: 'https://powermin.gov.in/' }).ok).toBe(true);
  });

  it('detects duplicate and related nearby hazards deterministically', () => {
    const existing = [
      buildFollowUpReference({
        hazardId: 'fallen-wire',
        jurisdictionId: 'ka_bengaluru',
        location: 'Near Shivajinagar bus stand east gate',
        seed: 'seed-1',
      }),
    ];

    const duplicateMatches = findPotentialDuplicates(
      {
        hazardId: 'fallen-wire',
        jurisdictionId: 'ka_bengaluru',
        location: 'Shivajinagar bus stand east gate',
      },
      existing
    );
    expect(duplicateMatches.length).toBe(1);
    expect(duplicateMatches[0].matchType).toBe('possible_duplicate');

    const relatedMatches = findPotentialDuplicates(
      {
        hazardId: 'damaged-transformer',
        jurisdictionId: 'ka_bengaluru',
        location: 'Shivajinagar bus stand east gate',
      },
      existing
    );
    expect(relatedMatches.length).toBe(1);
    expect(relatedMatches[0].matchType).toBe('related_nearby');

    const unrelatedMatches = findPotentialDuplicates(
      {
        hazardId: 'fallen-wire',
        jurisdictionId: 'dl_delhi',
        location: 'Shivajinagar bus stand east gate',
      },
      existing
    );
    expect(unrelatedMatches).toEqual([]);
  });

  it('supports jurisdiction lookup and keeps audit notes free of location or PII', () => {
    expect(matchJurisdictionFromQuery('Bengaluru').status).toBe('exact');
    expect(matchJurisdictionFromQuery('unknown-town-xyz').status).toBe('unknown');

    const audit = createSafeAuditNote({
      action: 'source_reverified',
      sourceId: 'src-erss-112',
      previousStatus: 'stale',
      nextStatus: 'verified',
      timestamp: '2026-12-30',
    });
    expect(Object.keys(audit)).not.toContain('location');
    expect(Object.keys(audit)).not.toContain('description');
  });

  it('uses only HTTPS official URLs in the bundled source catalog', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateContactChannel({ type: 'url', url: source.url });
      expect(check.ok, `${source.id} URL invalid: ${source.url}`).toBe(true);
      expect(source.lastVerifiedAt, `${source.id} missing lastVerifiedAt`).toBeTruthy();
      expect(source.jurisdiction, `${source.id} missing jurisdiction`).toBeTruthy();
      expect(source.issuingAuthority, `${source.id} missing issuingAuthority`).toBeTruthy();
    }
  });
});
