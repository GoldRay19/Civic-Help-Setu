import { describe, it, expect } from 'vitest';
import {
  buildEvidenceChecklist,
  buildExportSummary,
  buildSourceUpdateDraft,
  evaluateEmergencyTriage,
  evaluateFreshness,
  filterSourcesAndHealth,
  resolveApplicabilityAndPathway,
  validateObservationInput,
} from './engine.js';

describe('evaluateFreshness', () => {
  it('flags dates older than 180 days as outdated', () => {
    const res = evaluateFreshness({ lastVerifiedAt: '2026-03-01', declaredState: 'verified' }, '2026-12-29');
    expect(res.state).toBe('outdated');
    expect(res.badge).toBe('[OUTDATED]');
    expect(res.ageDays).toBeGreaterThan(180);
  });

  it('marks recent dates as verified and preserves explicit uncertainty states', () => {
    expect(
      evaluateFreshness({ lastVerifiedAt: '2026-12-01', declaredState: 'verified' }, '2026-12-29').state,
    ).toBe('verified');
    expect(
      evaluateFreshness({ lastVerifiedAt: '2026-12-01', declaredState: 'incomplete' }, '2026-12-29').badge,
    ).toBe('[INCOMPLETE]');
    expect(
      evaluateFreshness({ lastVerifiedAt: '2026-12-01', declaredState: 'conflicting' }, '2026-12-29').badge,
    ).toBe('[CONFLICT]');
    expect(
      evaluateFreshness({ lastVerifiedAt: null, declaredState: 'unavailable' }, '2026-12-29').badge,
    ).toBe('[UNAVAILABLE]');
  });

  it('handles missing, invalid, or future verification dates safely', () => {
    expect(evaluateFreshness({ lastVerifiedAt: 'bad-date', declaredState: 'verified' }, '2026-12-29').state).toBe('unavailable');
    expect(evaluateFreshness({ lastVerifiedAt: '2027-01-15', declaredState: 'verified' }, '2026-12-29').state).toBe('outdated');
  });
});

describe('evaluateEmergencyTriage', () => {
  it('prioritizes 101/112 when any active emergency symptom is selected', () => {
    const active = evaluateEmergencyTriage(['active_fire_smoke']);
    expect(active.isEmergency).toBe(true);
    expect(active.priorityAction).toContain('101');
    expect(active.priorityAction).toContain('112');

    const calm = evaluateEmergencyTriage([]);
    expect(calm.isEmergency).toBe(false);
  });

  it('ignores unknown symptom identifiers', () => {
    const res = evaluateEmergencyTriage(['not_a_real_symptom']);
    expect(res.isEmergency).toBe(false);
    expect(res.activeSymptomIds).toEqual([]);
  });
});

describe('jurisdiction variations and branching in resolveApplicabilityAndPathway', () => {
  it('routes Mumbai to local_body (BMC/Mumbai Fire Brigade) and never invents fees', () => {
    const res = resolveApplicabilityAndPathway(
      {
        jurisdictionId: 'maharashtra_mumbai',
        occupancyId: 'residential',
        heightBandId: 'high_rise',
        goalId: 'renewal_inspection',
        recordStatusId: 'provisional_only',
      },
      '2026-12-29',
    );
    expect(res.liveIntegration).toBe(false);
    expect(res.primaryAuthorityLabel).toContain('Mumbai Fire Brigade');
    expect(res.feeInfo.value).toBeNull();
    expect(res.feeInfo.availability).toBe('missing_or_portal_only');
    expect(res.advisories.some((a) => a.code === 'OUTDATED_REFERENCE')).toBe(true);
    expect(res.advisories.some((a) => a.code === 'PROVISIONAL_NOT_FINAL')).toBe(true);
    expect(res.pathwayStages.find((s) => s.id === 'stage_renewal').highlighted).toBe(true);
  });

  it('surfaces incomplete UP linkage, conflicting Cantonment guidance, and unavailable unlisted state', () => {
    const up = resolveApplicabilityAndPathway({ jurisdictionId: 'uttar_pradesh' }, '2026-12-29');
    expect(up.freshness.state).toBe('incomplete');
    expect(up.advisories.some((a) => a.code === 'INCOMPLETE_SOURCE')).toBe(true);

    const cantt = resolveApplicabilityAndPathway({ jurisdictionId: 'cantonment_area' }, '2026-12-29');
    expect(cantt.freshness.state).toBe('conflicting');
    expect(cantt.advisories.some((a) => a.code === 'CONFLICTING_JURISDICTION')).toBe(true);

    const unlisted = resolveApplicabilityAndPathway({ jurisdictionId: 'other_unlisted' }, '2026-12-29');
    expect(unlisted.freshness.state).toBe('unavailable');
    expect(unlisted.turnaroundInfo.value).toBeNull();
    expect(unlisted.advisories.some((a) => a.code === 'UNAVAILABLE_LOCAL_RULE')).toBe(true);
  });

  it('branches applicability logic across height bands and occupancy types', () => {
    const lowHospital = resolveApplicabilityAndPathway({
      occupancyId: 'institutional',
      heightBandId: 'low_rise',
    });
    expect(lowHospital.applicabilityLevel).toBe('likely_covered_even_low_rise');

    const lowHome = resolveApplicabilityAndPathway({
      occupancyId: 'residential',
      heightBandId: 'low_rise',
    });
    expect(lowHome.applicabilityLevel).toBe('check_local_exemption');

    const unsureHeight = resolveApplicabilityAndPathway({
      occupancyId: 'educational',
      heightBandId: 'unsure',
    });
    expect(unsureHeight.applicabilityLevel).toBe('unknown_height_confirm');
  });

  it('adds advisories for missing, conflicting, and expired observed portal states', () => {
    expect(
      resolveApplicabilityAndPathway({ recordStatusId: 'missing_unavailable' }).advisories.some(
        (a) => a.code === 'MISSING_ONLINE_RECORD',
      ),
    ).toBe(true);
    expect(
      resolveApplicabilityAndPathway({ recordStatusId: 'conflicting_records' }).advisories.some(
        (a) => a.code === 'CONFLICTING_PORTAL_DATA',
      ),
    ).toBe(true);
    expect(
      resolveApplicabilityAndPathway({ recordStatusId: 'expired_lapsed' }).advisories.some(
        (a) => a.code === 'PAST_VALIDITY_OBSERVED',
      ),
    ).toBe(true);
  });
});

describe('checklist, observation validation, source filtering, and export', () => {
  it('computes tailored evidence checklist completion excluding avoid items', () => {
    const empty = buildEvidenceChecklist({ goalId: 'report_hazard', checkedIds: [] });
    expect(empty.completedCount).toBe(0);
    expect(empty.totalActionable).toBeGreaterThan(0);

    const firstId = empty.items.find((i) => i.group !== 'avoid').id;
    const partial = buildEvidenceChecklist({ goalId: 'report_hazard', checkedIds: [firstId] });
    expect(partial.completedCount).toBe(1);
    expect(partial.completionPercent).toBeGreaterThan(0);
  });

  it('rejects invalid inputs, upload keys, and warns on sensitive/judgmental text', () => {
    const invalid = validateObservationInput({
      buildingLabel: 'A',
      hazardCategoryId: 'bad',
      observedDate: '2026-13-40',
      observationText: 'short',
      files: ['photo.png'],
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.uploads).toBeTruthy();
    expect(invalid.errors.buildingLabel).toBeTruthy();
    expect(invalid.errors.hazardCategoryId).toBeTruthy();
    expect(invalid.errors.observedDate).toBeTruthy();
    expect(invalid.errors.observationText).toBeTruthy();

    const warned = validateObservationInput({
      buildingLabel: 'Central Plaza Block B',
      hazardCategoryId: 'blocked_exits',
      observedDate: '2026-12-28',
      observationText:
        'Ground floor east stairwell door appeared locked; call 9876543210 — looks unsafe.',
    });
    expect(warned.valid).toBe(true);
    expect(warned.sensitiveWarning).toContain('phone number');
    expect(warned.judgmentalWarning).toContain('unsafe');
    expect(warned.sanitizedDraft.observationText).not.toContain('9876543210');
  });

  it('filters official sources and computes health counts accurately', () => {
    const { filtered, health } = filterSourcesAndHealth(
      undefined,
      { tier: 'central', query: 'CPGRAMS' },
      '2026-12-29',
    );
    expect(filtered.length).toBe(1);
    expect(filtered[0].id).toBe('src_cpgrams');
    expect(health.total).toBeGreaterThanOrEqual(15);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.outdated).toBeGreaterThan(0);
  });

  it('generates redacted local source update drafts and txt/json export summaries', () => {
    const draft = buildSourceUpdateDraft({
      issueType: 'outdated_url',
      geography: 'Karnataka',
      officialUrl: 'https://ksfes.karnataka.gov.in/',
      summary: 'Portal link updated; contact 9876543210 if needed for confirmation.',
    });
    expect(draft.valid).toBe(true);
    expect(draft.draft.status).toBe('LOCAL_UNSENT_DRAFT');
    expect(draft.draft.summary).not.toContain('9876543210');

    const resolution = resolveApplicabilityAndPathway({ jurisdictionId: 'delhi_nct' }, '2026-12-29');
    const checklist = buildEvidenceChecklist({ goalId: 'verify_certificate', checkedIds: ['ev_exact_address'] });
    const txt = buildExportSummary(
      {
        resolution,
        checklist,
        observationDraft: {
          buildingLabel: 'Public Market Flat 101',
          hazardCategoryId: 'blocked_exits',
          observedDate: '2026-12-28',
          observationText: 'Corridor obstructed; contact me@example.com.',
        },
      },
      'txt',
    );
    expect(txt).toContain('101 or 112');
    expect(txt).toContain('Delhi (NCT)');
    expect(txt).not.toContain('me@example.com');
    expect(txt).not.toContain('Flat 101');

    const json = JSON.parse(buildExportSummary({ resolution, checklist }, 'json'));
    expect(json.jurisdiction).toBe('Delhi (NCT)');
    expect(Array.isArray(json.officialSources)).toBe(true);
  });
});
