import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  SHELTER_DIRECTORY_DEMO,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildExportSummary,
  computeDirectoryHealth,
  evaluateShelterCapacity,
  evaluateSourceStatus,
  filterShelters,
  filterSources,
  getEscalationLadder,
  getStagesWithProvenance,
  resolveAuthorityPathway,
  validateEnquiryNote,
} from './engine.js';

describe('freshness & capacity evaluation', () => {
  it('flags verified records older than 180 days as outdated', () => {
    const res = evaluateSourceStatus(
      { lastVerifiedAt: '2026-03-01', freshnessState: 'verified' },
      { referenceDate: '2026-12-28' },
    );
    expect(res.effectiveState).toBe('outdated');
    expect(res.isStale).toBe(true);
    expect(res.needsWarning).toBe(true);
  });

  it('preserves conflicting, unavailable, and incomplete transparency states', () => {
    expect(
      evaluateSourceStatus({ lastVerifiedAt: '2026-12-28', freshnessState: 'conflicting' }).effectiveState,
    ).toBe('conflicting');
    expect(
      evaluateSourceStatus({ lastVerifiedAt: '2026-12-28', freshnessState: 'unavailable' }).effectiveState,
    ).toBe('unavailable');
    expect(
      evaluateSourceStatus({ lastVerifiedAt: '2026-12-28', freshnessState: 'incomplete' }).effectiveState,
    ).toBe('incomplete');
  });

  it('never fabricates remaining capacity for conflicting, outdated, or unavailable shelters', () => {
    const conflictShelter = SHELTER_DIRECTORY_DEMO.find((s) => s.id === 'demo_tn_nag_02');
    const outdatedShelter = SHELTER_DIRECTORY_DEMO.find((s) => s.id === 'demo_wb_24p_03');
    const unavailShelter = SHELTER_DIRECTORY_DEMO.find((s) => s.id === 'demo_od_bal_07');
    const openShelter = SHELTER_DIRECTORY_DEMO.find((s) => s.id === 'demo_kl_ekm_01');

    expect(evaluateShelterCapacity(conflictShelter).remainingEstimate).toBeNull();
    expect(evaluateShelterCapacity(outdatedShelter).remainingEstimate).toBeNull();
    expect(evaluateShelterCapacity(unavailShelter).remainingEstimate).toBeNull();
    expect(evaluateShelterCapacity(openShelter).remainingEstimate).toBe(85);
    expect(evaluateShelterCapacity(openShelter).isLiveConfirmed).toBe(false);
  });
});

describe('jurisdiction routing & variation', () => {
  it('routes all four tiers and adds explicit variation/overlap flags', () => {
    const cantonmentMedical = resolveAuthorityPathway({
      stateId: 'maharashtra',
      bodyType: 'cantonment',
      hazardId: 'flood_cyclone',
      priorityId: 'medical_chronic',
    });
    expect(cantonmentMedical.tiers.map((t) => t.id)).toEqual([
      'central',
      'state',
      'district',
      'local_body',
    ]);
    expect(cantonmentMedical.primaryTier).toBe('local_body');
    expect(cantonmentMedical.uncertaintyFlags.some((f) => /Cantonment/i.test(f))).toBe(true);
    expect(cantonmentMedical.uncertaintyFlags.some((f) => /oxygen|ICU/i.test(f))).toBe(true);
    expect(cantonmentMedical.separationNotices.some((n) => /112/.test(n))).toBe(true);

    const revenueLandslide = resolveAuthorityPathway({
      stateId: 'kerala',
      bodyType: 'revenue_camp',
      hazardId: 'landslide_flashflood',
      priorityId: 'service_animal_pet',
    });
    expect(revenueLandslide.primaryTier).toBe('district');
    expect(revenueLandslide.uncertaintyFlags.some((f) => /pet/i.test(f))).toBe(true);

    const unspecified = resolveAuthorityPathway({ stateId: 'all_india' });
    expect(unspecified.provenance.freshnessState).toBe('incomplete');
  });
});

describe('filtering, checklists, exports, and correction drafts', () => {
  it('filters shelter directory by state, accessibility, service, freshness, and query', () => {
    expect(filterShelters(SHELTER_DIRECTORY_DEMO, { freshnessState: 'conflicting' }).length).toBe(1);
    expect(filterShelters(SHELTER_DIRECTORY_DEMO, { stateId: 'kerala' }).length).toBe(1);
    expect(filterShelters(SHELTER_DIRECTORY_DEMO, { accessibilityFeature: 'tactile_signage' }).length).toBe(1);
    expect(filterShelters(SHELTER_DIRECTORY_DEMO, { query: 'Ernakulam' }).length).toBe(1);
    expect(filterShelters(SHELTER_DIRECTORY_DEMO, { query: 'nonexistent-xyz' }).length).toBe(0);
  });

  it('filters official sources and computes health summary accurately', () => {
    const health = computeDirectoryHealth(OFFICIAL_SOURCES);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
    expect(filterSources(OFFICIAL_SOURCES, { tier: 'central' }).every((s) => s.tier === 'central')).toBe(true);
  });

  it('builds priority-specific checklists and attaches provenance to stages and escalation', () => {
    const mobilityList = buildDocumentChecklist('mobility_wheelchair');
    expect(mobilityList.some((i) => i.id === 'doc_no_barrier')).toBe(true);
    expect(mobilityList.some((i) => i.id === 'doc_disability_needs')).toBe(true);

    const stages = getStagesWithProvenance();
    expect(stages.length).toBe(6);
    expect(stages.every((s) => Boolean(s.source))).toBe(true);

    const ladder = getEscalationLadder();
    expect(ladder.length).toBe(4);
    expect(ladder.every((l) => Boolean(l.source))).toBe(true);
  });

  it('redacts sensitive data in enquiry notes, exports, and correction drafts', () => {
    const noteCheck = validateEnquiryNote('Need ramp near 9876543210, UDID: KA123456789');
    expect(noteCheck.hasSensitiveData).toBe(true);
    expect(noteCheck.cleaned).not.toContain('9876543210');

    const pathway = resolveAuthorityPathway({ stateId: 'kerala', bodyType: 'municipal_corp' });
    const exported = buildExportSummary({
      pathway,
      checkedIds: ['doc_no_barrier'],
      enquiryNote: 'Contact 9876543210 about drinking water',
    });
    expect(exported.text).not.toContain('9876543210');
    expect(exported.json).not.toContain('9876543210');
    expect(exported.payload.redactionApplied).toBe(true);

    const draft = buildCorrectionReportDraft({
      category: 'capacity_mismatch',
      geography: 'Nagapattinam District, Tamil Nadu',
      officialUrl: 'https://nagapattinam.nic.in/disaster-management/?ref=123',
      summary: 'Two notices conflict on upper floor count; call 9876543210 to verify.',
    });
    expect(draft.valid).toBe(false); // rejects query string on officialUrl

    const validDraft = buildCorrectionReportDraft({
      category: 'capacity_mismatch',
      geography: 'Nagapattinam District, Tamil Nadu',
      officialUrl: 'https://nagapattinam.nic.in/disaster-management/',
      summary: 'Two notices conflict on upper floor count; call 9876543210 to verify.',
    });
    expect(validDraft.valid).toBe(true);
    expect(validDraft.draft.transmitted).toBe(false);
    expect(validDraft.draft.redactionApplied).toBe(true);
    expect(validDraft.draft.summary).not.toContain('9876543210');
  });
});
