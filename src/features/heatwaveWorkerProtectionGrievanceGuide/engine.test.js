import { describe, expect, it } from 'vitest';
import {
  buildRedactedDraftSummary,
  buildRoutingPlan,
  evaluateRecordFreshness,
  filterProvenanceRecords,
  filterResources,
  getDaysSince,
  resolveJurisdictionProfile,
} from './engine.js';
import { RULE_PROVENANCE_RECORDS } from './catalog.js';

describe('heatwaveWorkerProtectionGrievanceGuide engine', () => {
  it('computes calendar day differences and handles invalid dates safely', () => {
    expect(getDaysSince('2026-12-26', '2026-12-29')).toBe(3);
    expect(getDaysSince('2026-02-30', '2026-12-29')).toBeNull();
    expect(getDaysSince(null, '2026-12-29')).toBeNull();
  });

  it('flags records older than maxAgeDays as outdated while preserving explicit statuses', () => {
    const outdatedDemo = RULE_PROVENANCE_RECORDS.find((r) => r.id === 'demo-outdated-advisory');
    const conflictDemo = RULE_PROVENANCE_RECORDS.find((r) => r.id === 'demo-conflicting-water-rule');
    const incompleteDemo = RULE_PROVENANCE_RECORDS.find((r) => r.id === 'demo-incomplete-cooling-center');
    const unavailableDemo = RULE_PROVENANCE_RECORDS.find((r) => r.id === 'demo-unavailable-portal');
    const supersededDemo = RULE_PROVENANCE_RECORDS.find((r) => r.id === 'demo-superseded-order');

    expect(evaluateRecordFreshness(outdatedDemo, '2026-12-29').effectiveStatus).toBe('outdated');
    expect(evaluateRecordFreshness(conflictDemo, '2026-12-29').effectiveStatus).toBe('conflicting');
    expect(evaluateRecordFreshness(incompleteDemo, '2026-12-29').effectiveStatus).toBe('incomplete');
    expect(evaluateRecordFreshness(unavailableDemo, '2026-12-29').effectiveStatus).toBe('unavailable');
    expect(evaluateRecordFreshness(supersededDemo, '2026-12-29').effectiveStatus).toBe('superseded');
  });

  it('falls back cleanly to central directories for unlisted jurisdictions', () => {
    const resolved = resolveJurisdictionProfile('ZZ');
    expect(resolved.found).toBe(false);
    expect(resolved.isFallback).toBe(true);
    expect(resolved.profile.stateCode).toBe('OTHER');
    expect(resolved.profile.links.some((l) => l.url.includes('clc.gov.in'))).toBe(true);
    expect(resolved.profile.links.some((l) => l.url.includes('state-samadhan'))).toBe(true);
  });

  it('branches recommended links by worker setting and jurisdiction', () => {
    const delhiConstruction = buildRoutingPlan({
      category: 'unsafe_work_hours',
      workerSetting: 'construction_site',
      stateCode: 'DL',
    });
    expect(delhiConstruction.recommendedLinks.some((l) => l.url.includes('bocw.delhi.gov.in'))).toBe(true);
    expect(delhiConstruction.recommendedLinks.some((l) => l.url.includes('apps.labour.gov.in/bocw'))).toBe(true);

    const kaFactory = buildRoutingPlan({
      category: 'unsafe_work_hours',
      workerSetting: 'factory_industrial',
      stateCode: 'KA',
    });
    expect(kaFactory.recommendedLinks.some((l) => l.url.includes('dgfasli.gov.in'))).toBe(true);

    const tnGig = buildRoutingPlan({
      category: 'missing_drinking_water',
      workerSetting: 'unorganised_gig',
      stateCode: 'TN',
    });
    expect(tnGig.recommendedLinks.some((l) => l.url.includes('gms.eshram.gov.in'))).toBe(true);
    expect(tnGig.recommendedLinks.some((l) => l.url.includes('cmwssb.tn.gov.in'))).toBe(true);

    const odRural = buildRoutingPlan({
      category: 'missing_shade_rest',
      workerSetting: 'rural_public_works',
      stateCode: 'OD',
      localBodyType: 'gram_panchayat',
    });
    expect(odRural.recommendedLinks.some((l) => l.url.includes('mnregaweb4.nic.in'))).toBe(true);
  });

  it('emits emergency, retaliation, unlisted-state, and unsure-local-body warnings appropriately', () => {
    const plan = buildRoutingPlan({
      category: 'missing_drinking_water',
      workerSetting: 'unorganised_gig',
      stateCode: 'ZZ',
      localBodyType: 'unsure',
      retaliationConcern: true,
      isEmergencyNow: true,
    });
    const codes = plan.warnings.map((w) => w.code);
    expect(codes).toContain('emergency_first');
    expect(codes).toContain('retaliation_protection');
    expect(codes).toContain('unlisted_jurisdiction');
    expect(codes).toContain('unsure_local_body');
    expect(plan.primaryPath).toBe('labour');
    expect(plan.feeStatus.amount).toBeNull();
    expect(plan.deadlineStatus.days).toBeNull();
  });

  it('recovers gracefully from invalid category, worker setting, or local body inputs', () => {
    const plan = buildRoutingPlan({
      category: 'invalid_category',
      workerSetting: 'invalid_setting',
      localBodyType: 'invalid_body',
    });
    expect(plan.category.key).toBe('missing_drinking_water');
    expect(plan.workerSetting.key).toBe('construction_site');
    expect(plan.localBody.key).toBe('unsure');
  });

  it('filters verified resources and provenance records cleanly', () => {
    expect(filterResources({ query: 'DGFASLI' }).length).toBe(1);
    expect(filterResources({ query: 'no-such-xyz-portal' }).length).toBe(0);

    const demos = filterProvenanceRecords({ origin: 'illustrative_demo' });
    expect(demos.length).toBe(5);
    expect(demos.every((d) => d.sourceUrl === null)).toBe(true);

    const conflicting = filterProvenanceRecords({ status: 'conflicting' });
    expect(conflicting.length).toBe(1);
  });

  it('redacts sensitive details and masks ticket numbers in generated summary text', () => {
    const summary = buildRedactedDraftSummary({
      category: 'missing_drinking_water',
      workerSetting: 'construction_site',
      stateCode: 'MH',
      wardOrLandmark: 'Near Ward 4, Flat No 12B, 9876543210',
      summaryText: 'No water; contact raju@example.org or Aadhaar 1234 5678 9012, OTP 4567.',
      ticketRef: 'GRV-2026-884422',
      checkedChecklistIds: ['mdw-1', 'mdw-2'],
    });
    expect(summary).not.toContain('9876543210');
    expect(summary).not.toContain('raju@example.org');
    expect(summary).not.toContain('1234 5678 9012');
    expect(summary).not.toContain('4567');
    expect(summary).not.toContain('GRV-2026-884422');
    expect(summary).toContain('4422');
    expect(summary).toContain('2/4');
  });
});
