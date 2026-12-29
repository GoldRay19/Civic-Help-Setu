import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MAPPING_RULES,
  INITIAL_VERSION_HISTORY,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  applyAdminRuleUpdate,
  buildPrivacySafeComplaintDraft,
  bumpMinorVersion,
  classifyComplaintText,
  evaluateSourceFreshness,
  exportFollowUpsToCsv,
  exportMappingPatchJson,
  resolveGrievanceRoute,
  rollbackToVersion,
} from './engine.js';
import { validateOfficialSource } from './schema.js';

describe('Public Grievance Redressal Mapping Engine (#7307)', () => {
  it('validates every official source record in catalog', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateOfficialSource(source);
      expect(result.valid, `${source.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('routes Maharashtra urban water supply to verified state-specific rule', () => {
    const res = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'urban_ulb',
      categoryId: 'water_supply',
      priorFilingStatus: 'not_filed',
    });
    expect(res.status).toBe('routed');
    expect(res.routable).toBe(true);
    expect(res.rule.id).toBe('rule-water-urban-mh');
    expect(res.portalUrl).toBe('https://grievances.maharashtra.gov.in/');
    expect(res.recommendedLevel).toBe(1);
    expect(res.rule.feeInfo).toContain('Not verified');
  });

  it('routes rural water supply to national rural fallback rule (local variation)', () => {
    const res = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'rural_panchayat',
      categoryId: 'water_supply',
      priorFilingStatus: 'not_filed',
    });
    expect(res.status).toBe('routed');
    expect(res.rule.id).toBe('rule-water-rural-national');
    expect(res.warnings.some((w) => w.includes('fallback'))).toBe(true);
  });

  it('surfaces stale warning for records last verified >180 days ago', () => {
    const res = resolveGrievanceRoute(
      {
        stateId: 'uttar_pradesh',
        localityType: 'urban_ulb',
        categoryId: 'water_supply',
        priorFilingStatus: 'not_filed',
      },
      { referenceDate: '2026-12-29' },
    );
    expect(res.status).toBe('routed_stale_warning');
    expect(res.freshness.effectiveStatus).toBe('stale');
    expect(res.freshness.isStale).toBe(true);
  });

  it('escalates recommended tier based on prior filing status and elapsed days', () => {
    const overdueShort = resolveGrievanceRoute({
      stateId: 'delhi',
      localityType: 'urban_ulb',
      categoryId: 'sanitation_waste',
      priorFilingStatus: 'overdue_no_response',
      daysSinceFiled: '12',
    });
    expect(overdueShort.recommendedLevel).toBe(2);

    const overdueLong = resolveGrievanceRoute({
      stateId: 'delhi',
      localityType: 'urban_ulb',
      categoryId: 'sanitation_waste',
      priorFilingStatus: 'overdue_no_response',
      daysSinceFiled: '45',
    });
    expect(overdueLong.recommendedLevel).toBe(3);

    const wrongDept = resolveGrievanceRoute({
      stateId: 'karnataka',
      localityType: 'urban_ulb',
      categoryId: 'roads_streetlights',
      priorFilingStatus: 'wrong_department_closed',
    });
    expect(wrongDept.recommendedLevel).toBe(2);
  });

  it('redirects immediate safety emergencies to official emergency numbers', () => {
    const res = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'urban_ulb',
      categoryId: 'electricity_billing',
      isEmergency: true,
    });
    expect(res.status).toBe('emergency_redirect');
    expect(res.routable).toBe(false);
    expect(res.emergencyContacts.map((c) => c.number)).toContain('112');
    expect(res.emergencyContacts.map((c) => c.number)).toContain('101');
  });

  it('prevents unsupported routing for private civil disputes', () => {
    const res = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'urban_ulb',
      categoryId: 'private_neighbor_dispute',
    });
    expect(res.status).toBe('unsupported');
    expect(res.routable).toBe(false);
    expect(res.reasonCode).toBe('out_of_scope_category');
    expect(res.safeAlternative.url).toBe('https://nalsa.gov.in/');
  });

  it('prevents unsupported routing for unmapped jurisdictions and cantonments without rules', () => {
    const unmappedState = resolveGrievanceRoute({
      stateId: 'unmapped',
      localityType: 'urban_ulb',
      categoryId: 'water_supply',
    });
    expect(unmappedState.status).toBe('unsupported');
    expect(unmappedState.reasonCode).toBe('unmapped_jurisdiction');

    const unmappedLocality = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'unmapped',
      categoryId: 'water_supply',
    });
    expect(unmappedLocality.status).toBe('unsupported');

    const cantonment = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'cantonment',
      categoryId: 'water_supply',
    });
    expect(cantonment.status).toBe('unsupported');
    expect(cantonment.reasonCode).toBe('cantonment_no_verified_rule');
  });

  it('blocks auto-routing when a rule has conflicting mandates', () => {
    const res = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'urban_ulb',
      categoryId: 'stormwater_drainage',
    });
    expect(res.status).toBe('blocked_conflicting');
    expect(res.routable).toBe(false);
    expect(res.portalUrl).toBe('');
    expect(res.conflictCandidates.length).toBeGreaterThanOrEqual(2);
  });

  it('blocks auto-routing when a rule is expired/superseded', () => {
    const res = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'urban_ulb',
      categoryId: 'legacy_archived_service',
    });
    expect(res.status).toBe('blocked_expired');
    expect(res.routable).toBe(false);
    expect(res.portalUrl).toBe('');
  });

  it('returns invalid_input and unknown_category safely', () => {
    const invalid = resolveGrievanceRoute({
      stateId: '',
      localityType: 'bad_locality',
      categoryId: '',
    });
    expect(invalid.status).toBe('invalid_input');
    expect(invalid.errors.stateId).toBeTruthy();

    const unknownCat = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'urban_ulb',
      categoryId: 'does_not_exist',
    });
    expect(unknownCat.status).toBe('unsupported');
    expect(unknownCat.reasonCode).toBe('unknown_category');
  });

  it('classifies plain-language complaint descriptions deterministically', () => {
    const waterMatches = classifyComplaintText('No drinking water supply and sewage mix in tap');
    expect(waterMatches[0].categoryId).toBe('water_supply');
    expect(waterMatches[0].matchedKeywords.length).toBeGreaterThan(0);

    const disputeMatches = classifyComplaintText('Dispute over neighbor boundary wall and inheritance');
    expect(disputeMatches[0].categoryId).toBe('private_neighbor_dispute');
    expect(disputeMatches[0].supported).toBe(false);

    expect(classifyComplaintText('')).toEqual([]);
  });

  it('evaluates source freshness accurately for missing/stale/expired sources', () => {
    expect(evaluateSourceFreshness(null).effectiveStatus).toBe('unavailable');
    const aged = evaluateSourceFreshness(
      { dataStatus: 'verified', url: 'https://pgportal.gov.in/', lastVerifiedDate: '2026-01-01' },
      '2026-12-29',
    );
    expect(aged.effectiveStatus).toBe('stale');
    expect(aged.isStale).toBe(true);
  });

  it('updates versioned mapping rules and rolls back cleanly', () => {
    expect(bumpMinorVersion('2.1.0')).toBe('2.2.0');

    const bad = applyAdminRuleUpdate(DEFAULT_MAPPING_RULES, INITIAL_VERSION_HISTORY, {
      id: 'rule-bad',
      categoryId: 'water_supply',
      stateId: 'karnataka',
      localityTypes: ['urban_ulb'],
      department: 'Test Dept',
      localAuthority: 'Test Officer',
      jurisdiction: 'Karnataka ULB',
      dataStatus: 'verified',
      portalUrl: 'http://insecure.example.com',
      sourceUrl: '',
      lastVerifiedDate: 'invalid',
      changeNote: 'Too short?',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.portalUrl).toBeTruthy();
    expect(bad.errors.sourceUrl).toBeTruthy();

    const good = applyAdminRuleUpdate(DEFAULT_MAPPING_RULES, INITIAL_VERSION_HISTORY, {
      id: 'rule-water-urban-ka',
      categoryId: 'water_supply',
      stateId: 'karnataka',
      localityTypes: ['urban_ulb'],
      department: 'BWSSB / Municipal Water Supply',
      localAuthority: 'Assistant Executive Engineer',
      jurisdiction: 'Karnataka — Urban Local Body',
      dataStatus: 'verified',
      portalUrl: 'https://ipgrs.karnataka.gov.in/',
      sourceUrl: 'https://ipgrs.karnataka.gov.in/',
      lastVerifiedDate: '2026-12-29',
      priority: 110,
      changeNote: 'Verified Karnataka water supply escalation link on Janaspandana.',
    });
    expect(good.ok).toBe(true);
    expect(good.nextVersion).toBe('2.2.0');

    const routed = resolveGrievanceRoute(
      {
        stateId: 'karnataka',
        localityType: 'urban_ulb',
        categoryId: 'water_supply',
      },
      { rules: good.nextRules, activeVersion: good.nextVersion },
    );
    expect(routed.rule.id).toBe('rule-water-urban-ka');

    const rolled = rollbackToVersion(good.nextHistory, '2.1.0');
    expect(rolled.ok).toBe(true);
    expect(rolled.rules.some((r) => r.id === 'rule-water-urban-ka')).toBe(false);

    const missingRoll = rollbackToVersion(good.nextHistory, '9.9.9');
    expect(missingRoll.ok).toBe(false);

    const patch = JSON.parse(exportMappingPatchJson(good.nextVersion, good.nextRules, good.nextHistory));
    expect(patch.activeVersion).toBe('2.2.0');
    expect(patch.exportedCount).toBe(good.nextRules.length);
  });

  it('redacts personal data in draft and neutralizes CSV formula injection', () => {
    const route = resolveGrievanceRoute({
      stateId: 'maharashtra',
      localityType: 'urban_ulb',
      categoryId: 'water_supply',
    });
    const draft = buildPrivacySafeComplaintDraft(
      { description: 'Call 9876543210 or email user@example.com with Aadhaar 1234 5678 9012' },
      route,
    );
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('user@example.com');
    expect(draft).not.toContain('1234 5678 9012');

    const csv = exportFollowUpsToCsv([
      { date: '2026-12-29', title: '=CMD()', stage: 'preparing', department: 'Water', note: '+SUM(A1)' },
    ]);
    expect(csv).toContain('"\'=CMD()"');
    expect(csv).toContain('"\'+SUM(A1)"');
  });
});
