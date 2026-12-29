import { describe, expect, it } from 'vitest';
import {
  assessCrowdSafetyPlan,
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  evaluateNoiseRuleCheck,
  evaluateSafetyConcern,
  evaluateSourceStatus,
  filterSources,
  resolveCrowdSafetyPathway,
  summarizeSourceHealth,
} from './engine.js';

describe('evaluateSourceStatus', () => {
  it('promotes verified records older than 180 days to outdated', () => {
    const res = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2026-04-01' },
      '2026-12-29',
      180
    );
    expect(res.effectiveState).toBe('outdated');
    expect(res.badge).toBe('[OUTDATED]');
    expect(res.isStale).toBe(true);
  });

  it('keeps recent verified records verified', () => {
    const res = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2026-12-01' },
      '2026-12-29',
      180
    );
    expect(res.effectiveState).toBe('verified');
    expect(res.badge).toBe('[VERIFIED]');
    expect(res.isStale).toBe(false);
  });

  it('handles missing/invalid source objects transparently as unavailable', () => {
    expect(evaluateSourceStatus(null).effectiveState).toBe('unavailable');
    expect(evaluateSourceStatus({ freshnessState: 'conflicting', lastVerifiedAt: 'bad-date' }).badge).toBe(
      '[CONFLICT]'
    );
  });
});

describe('resolveCrowdSafetyPathway (branching & jurisdiction variations)', () => {
  it('routes Maharashtra Commissionerate correctly with verified badge', () => {
    const res = resolveCrowdSafetyPathway({
      jurisdictionId: 'maharashtra',
      tierId: 'district',
      pathwayId: 'permission_planning',
      venueTypeId: 'temporary_pandal',
      hasTemporaryStructure: true,
      usesLoudspeaker: true,
      crowdCount: '1200',
    });
    expect(res.provenance.badge).toBe('[VERIFIED]');
    expect(res.tierContact.name).toContain('Mumbai Police');
    expect(res.requiredAgencies.some((a) => a.includes('Fire'))).toBe(true);
    expect(res.requiredAgencies.some((a) => a.includes('loudspeaker'))).toBe(true);
    expect(res.requiredAgencies.some((a) => a.includes('DDMA'))).toBe(true);
  });

  it('flags NCT of Delhi as [OUTDATED] with transparent warning', () => {
    const res = resolveCrowdSafetyPathway({ jurisdictionId: 'delhi_nct', tierId: 'state' });
    expect(res.provenance.badge).toBe('[OUTDATED]');
    expect(res.warnings.some((w) => w.includes('[OUTDATED]'))).toBe(true);
  });

  it('flags Uttar Pradesh as [CONFLICT] due to mixed Commissionerate/DM rules', () => {
    const res = resolveCrowdSafetyPathway({ jurisdictionId: 'uttar_pradesh', tierId: 'district' });
    expect(res.provenance.badge).toBe('[CONFLICT]');
    expect(res.warnings.some((w) => w.includes('[CONFLICT]'))).toBe(true);
  });

  it('falls back safely to [INCOMPLETE] for unknown jurisdiction IDs', () => {
    const res = resolveCrowdSafetyPathway({ jurisdictionId: 'unknown_state_xyz' });
    expect(res.jurisdiction.id).toBe('other_state_ut');
    expect(res.provenance.badge).toBe('[INCOMPLETE]');
    expect(res.warnings.some((w) => w.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('flags immediate emergency when complaint concern is life-threatening', () => {
    const res = resolveCrowdSafetyPathway({
      pathwayId: 'safety_complaint',
      concernTypeId: 'immediate_crush_or_stampede',
    });
    expect(res.isImmediateEmergency).toBe(true);
  });
});

describe('evaluateNoiseRuleCheck', () => {
  it('warns on night-time PA end times after 22:00 or before 06:00', () => {
    expect(evaluateNoiseRuleCheck({ usesLoudspeaker: true, endTime24h: '23:30' }).status).toBe(
      'night_restriction_warning'
    );
    expect(evaluateNoiseRuleCheck({ usesLoudspeaker: true, endTime24h: '05:15' }).status).toBe(
      'night_restriction_warning'
    );
  });

  it('approves daytime format with written permission reminder', () => {
    expect(evaluateNoiseRuleCheck({ usesLoudspeaker: true, endTime24h: '21:00' }).status).toBe(
      'daytime_with_permission'
    );
  });

  it('flags malformed 24h time inputs', () => {
    expect(evaluateNoiseRuleCheck({ usesLoudspeaker: true, endTime24h: '25:99' }).status).toBe(
      'invalid'
    );
  });
});

describe('assessCrowdSafetyPlan & buildDocumentChecklist', () => {
  it('classifies crowd risk tiers accurately and flags temporary structures', () => {
    const mass = assessCrowdSafetyPlan({
      crowdCount: '3500',
      venueTypeId: 'open_ground',
      hasTemporaryStructure: true,
      eventDate: '2027-01-02',
      referenceDate: '2026-12-29',
    });
    expect(mass.riskTier).toBe('mass');
    expect(mass.structureWarning).toContain('structural stability');
    expect(mass.leadTimeNote).toContain('4 day(s) away');
  });

  it('handles invalid crowd count and malformed dates without crashing', () => {
    const bad = assessCrowdSafetyPlan({
      crowdCount: '-50',
      eventDate: '2026-02-31',
      endTime24h: '99:00',
    });
    expect(bad.inputValidation.valid).toBe(false);
    expect(bad.inputValidation.errors.crowdCount).toBeTruthy();
    expect(bad.inputValidation.errors.eventDate).toBeTruthy();
    expect(bad.inputValidation.errors.endTime24h).toBeTruthy();
  });

  it('adapts document checklist for public road + loudspeaker vs safety complaint', () => {
    const roadDocs = buildDocumentChecklist({
      pathwayId: 'permission_planning',
      venueTypeId: 'public_road',
      usesLoudspeaker: true,
      crowdCount: '800',
    });
    expect(roadDocs.some((d) => d.id === 'doc_route_and_barricade')).toBe(true);
    expect(roadDocs.some((d) => d.id === 'doc_pa_loudspeaker_request')).toBe(true);

    const complaintDocs = buildDocumentChecklist({ pathwayId: 'safety_complaint' });
    expect(complaintDocs.every((d) => d.id.startsWith('doc_complaint_'))).toBe(true);
  });
});

describe('evaluateSafetyConcern, source filtering & exports', () => {
  it('returns immediate emergency contacts for fire/smoke', () => {
    const triage = evaluateSafetyConcern('fire_or_smoke');
    expect(triage.isImmediateEmergency).toBe(true);
    expect(triage.contacts.map((c) => c.number)).toContain('101');
  });

  it('summarizes source health including illustrative demo fixtures', () => {
    const health = summarizeSourceHealth();
    expect(health.total).toBeGreaterThan(20);
    expect(health.official).toBeGreaterThan(15);
    expect(health.illustrativeDemo).toBe(2);
    expect(health.outdated).toBeGreaterThanOrEqual(2);
    expect(health.conflicting).toBeGreaterThanOrEqual(2);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
  });

  it('filters sources by tier, state, query, and includeDemo', () => {
    const onlyOfficialOutdated = filterSources({
      state: 'outdated',
      includeDemo: false,
    });
    expect(onlyOfficialOutdated.length).toBeGreaterThanOrEqual(2);
    expect(onlyOfficialOutdated.every((s) => s.dataKind === 'official_reference')).toBe(true);
  });

  it('redacts sensitive data in TXT and JSON exports', () => {
    const routing = resolveCrowdSafetyPathway({ jurisdictionId: 'maharashtra' });
    const assessment = assessCrowdSafetyPlan({ crowdCount: '200' });
    const checklist = buildDocumentChecklist({ pathwayId: 'permission_planning' });
    const sensitiveNotes = 'Contact 9876543210 email test@example.org FIR-2026-9988';

    const txt = buildExportText({ routing, assessment, checklist, notes: sensitiveNotes });
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('test@example.org');
    expect(txt).toContain('[REDACTED_PHONE]');
    expect(txt).toContain('[REDACTED_EMAIL]');

    const json = JSON.parse(
      buildExportJson({ routing, assessment, checklist, notes: sensitiveNotes })
    );
    expect(json.redactedNotes).not.toContain('9876543210');
    expect(json.redactedNotes).toContain('[REDACTED_CASE_REF]');
  });

  it('validates correction reports and blocks sensitive input', () => {
    const bad = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Pune',
      officialUrl: 'http://insecure.example.com',
      summary: 'short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);

    const sensitive = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Mumbai',
      officialUrl: 'https://portal.mcgm.gov.in/',
      summary: 'Updated ward office circular contact is 9876543210 for event desk.',
    });
    expect(sensitive.valid).toBe(false);
    expect(sensitive.errors.join(' ')).toContain('Remove personal or sensitive data');

    const ok = buildCorrectionReportDraft({
      issueType: 'authority_change',
      geography: 'Nagpur District, Maharashtra',
      officialUrl: 'https://mahafireservice.gov.in/',
      summary: 'Updated fire NOC portal navigation section moved under citizen approvals tab.',
    });
    expect(ok.valid).toBe(true);
    expect(ok.draft.submitted).toBe(false);
  });
});
