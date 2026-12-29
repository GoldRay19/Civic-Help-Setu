import { describe, it, expect } from 'vitest';
import { AUTHORITATIVE_SOURCES } from './catalog.js';
import {
  buildChecklistCsv,
  buildCorrectionReportDraft,
  buildGuidedOutcome,
  buildSafeFollowUpDraft,
  calculateChecklistProgress,
  estimateAppealWindow,
  evaluateSourceFreshness,
  getChecklistForSelection,
  getEscalationOptionsForStatus,
  resolveJurisdictionBundle,
  resolveViewStateDescriptor,
} from './engine.js';

describe('forestRightsClaimStatusNavigator engine', () => {
  it('evaluates complete, outdated, superseded, conflicting, incomplete, and unavailable sources accurately', () => {
    const byId = new Map(AUTHORITATIVE_SOURCES.map((s) => [s.id, s]));

    const central = evaluateSourceFreshness(byId.get('src-central-fra-act-2006'), '2026-12-28');
    expect(central.effectiveQuality).toBe('complete');
    expect(central.isExpired).toBe(false);
    expect(central.isSafeUrl).toBe(true);

    const expired = evaluateSourceFreshness(
      { ...byId.get('src-state-mh-portal'), lastVerifiedDate: '2025-01-01', reviewCycleDays: 180 },
      '2026-12-28'
    );
    expect(expired.effectiveQuality).toBe('outdated');
    expect(expired.isExpired).toBe(true);

    const odOutdated = evaluateSourceFreshness(byId.get('src-state-od-outdated-note'), '2026-12-28');
    expect(odOutdated.effectiveQuality).toBe('outdated');
    expect(odOutdated.needsAttention).toBe(true);

    const jhSuperseded = evaluateSourceFreshness(byId.get('src-state-jh-superseded-format'), '2026-12-28');
    expect(jhSuperseded.effectiveQuality).toBe('superseded');

    const cgConflict = evaluateSourceFreshness(byId.get('src-district-cg-conflict-note'), '2026-12-28');
    expect(cgConflict.effectiveQuality).toBe('conflicting');

    const genericIncomplete = evaluateSourceFreshness(byId.get('src-district-generic-incomplete'), '2026-12-28');
    expect(genericIncomplete.effectiveQuality).toBe('incomplete');

    const mpUnavailable = evaluateSourceFreshness(byId.get('src-district-mp-unavailable'), '2026-12-28');
    expect(mpUnavailable.effectiveQuality).toBe('unavailable');
    expect(mpUnavailable.isSafeUrl).toBe(false);
  });

  it('groups central, state, district, and local_body tiers for state jurisdictions', () => {
    const mh = resolveJurisdictionBundle('maharashtra', '2026-12-28');
    expect(mh.byTier.central.length).toBeGreaterThan(0);
    expect(mh.byTier.state.length).toBeGreaterThan(0);
    expect(mh.byTier.district.length).toBeGreaterThan(0);
    expect(mh.byTier.local_body.length).toBeGreaterThan(0);

    const od = resolveJurisdictionBundle('odisha', '2026-12-28');
    expect(od.qualityWarnings).toContain('outdated');
    expect(od.hasDataQualityAlert).toBe(true);

    const cg = resolveJurisdictionBundle('chhattisgarh', '2026-12-28');
    expect(cg.qualityWarnings).toContain('conflicting');

    const jh = resolveJurisdictionBundle('jharkhand', '2026-12-28');
    expect(jh.qualityWarnings).toContain('superseded');

    const mp = resolveJurisdictionBundle('madhya-pradesh', '2026-12-28');
    expect(mp.qualityWarnings).toContain('unavailable');
  });

  it('flags jurisdiction and governance edge cases in guided outcomes', () => {
    const urban = buildGuidedOutcome({
      jurisdiction: 'odisha',
      claimType: 'ifr_form_a',
      claimantCategory: 'unsure',
      localBodyType: 'urban_fringe_body',
      claimStatus: 'portal_conflict_or_missing',
    });
    const flagIds = urban.edgeCaseFlags.map((f) => f.id);
    expect(flagIds).toContain('edge-urban-fringe');
    expect(flagIds).toContain('edge-category-unsure');
    expect(flagIds).toContain('edge-data-quality');

    const otfd = buildGuidedOutcome({
      jurisdiction: 'chhattisgarh',
      claimType: 'ifr_form_a',
      claimantCategory: 'otfd',
      localBodyType: 'forest_village_hamlet',
      claimStatus: 'sdlc_review_or_remand',
    });
    expect(otfd.edgeCaseFlags.map((f) => f.id)).toContain('edge-forest-village');
    expect(otfd.edgeCaseFlags.map((f) => f.id)).toContain('edge-otfd-75');
  });

  it('filters documentation checklist by claim type and claimant category', () => {
    const otfdDocs = getChecklistForSelection('ifr_form_a', 'otfd');
    expect(otfdDocs.some((d) => d.id === 'doc-otfd-three-gen')).toBe(true);

    const fdstDocs = getChecklistForSelection('ifr_form_a', 'fdst');
    expect(fdstDocs.some((d) => d.id === 'doc-otfd-three-gen')).toBe(false);

    const habitatDocs = getChecklistForSelection('habitat_rights', 'pvtg');
    expect(habitatDocs.some((d) => d.id === 'doc-pvtg-habitat-note')).toBe(true);

    const progress = calculateChecklistProgress(fdstDocs, [fdstDocs[0].id]);
    expect(progress.completed).toBe(1);
    expect(progress.total).toBe(fdstDocs.length);
    expect(progress.percent).toBeGreaterThan(0);
  });

  it('prioritizes escalation pathways and routes Maharashtra RTI requests to state portal', () => {
    const districtEsc = getEscalationOptionsForStatus('reasoned_rejection', 'maharashtra');
    expect(districtEsc[0].isRecommended).toBe(true);
    expect(districtEsc[0].tier).toBe('district');

    const mhRti = districtEsc.find((e) => e.id === 'esc-rti-pio');
    expect(mhRti.resolvedSourceIds[0]).toBe('src-state-mh-rti');

    const odRti = getEscalationOptionsForStatus('dlc_approved_no_copy', 'odisha').find(
      (e) => e.id === 'esc-rti-pio'
    );
    expect(odRti.resolvedSourceIds).toEqual(['src-escalation-rti-central']);
  });

  it('computes indicative 60-day appeal window without fabricating missing dates', () => {
    const missing = estimateAppealWindow('', '2026-12-28');
    expect(missing.available).toBe(false);
    expect(missing.deadlineDate).toBeNull();

    const active = estimateAppealWindow('2026-12-01', '2026-12-28');
    expect(active.available).toBe(true);
    expect(active.status).toBe('within_window');
    expect(active.deadlineDate).toBe('2027-01-30');

    const elapsed = estimateAppealWindow('2026-08-01', '2026-12-28');
    expect(elapsed.status).toBe('window_elapsed');
    expect(elapsed.daysRemaining).toBeLessThan(0);
  });

  it('redacts sensitive data in follow-up drafts, correction reports, and formula-safe CSV exports', () => {
    const followUp = buildSafeFollowUpDraft({
      jurisdiction: 'maharashtra',
      claimType: 'cfr_form_c',
      maskedRef: 'FRA-2026-00491',
      submissionDate: '2026-11-10',
      redactedNote: 'Shri Ramesh Kumar Aadhaar 1234 5678 9012 near Compartment B-42',
    });
    expect(followUp).toContain('***********491');
    expect(followUp).not.toContain('Ramesh Kumar');
    expect(followUp).not.toContain('1234 5678 9012');
    expect(followUp).not.toContain('B-42');

    const correction = buildCorrectionReportDraft({
      sourceId: 'src-state-od-outdated-note',
      category: 'outdated_rule',
      officialRefUrl: 'https://stsc.odisha.gov.in',
      summary: 'Call 9876543210 regarding new notification',
      referenceDate: '2026-12-28',
    });
    expect(correction).toContain('https://stsc.odisha.gov.in');
    expect(correction).not.toContain('9876543210');

    const csv = buildChecklistCsv(
      {
        jurisdiction: 'national',
        claimType: 'ifr_form_a',
        claimantCategory: 'fdst',
        maskedRef: '=SUM(A1:A2)',
      },
      []
    );
    expect(csv).not.toContain(',=SUM');
  });

  it('resolves loading, empty, offline, error, and normal view descriptors', () => {
    expect(resolveViewStateDescriptor('loading').mode).toBe('loading');
    expect(resolveViewStateDescriptor('empty').canRetry).toBe(true);
    expect(resolveViewStateDescriptor('error').canRetry).toBe(true);
    expect(resolveViewStateDescriptor('normal', false).mode).toBe('offline');
    expect(resolveViewStateDescriptor('offline', true).mode).toBe('offline');
    expect(resolveViewStateDescriptor('normal', true).mode).toBe('normal');
  });
});
