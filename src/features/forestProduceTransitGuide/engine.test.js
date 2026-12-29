import { describe, expect, it } from 'vitest';
import {
  AUTHORITATIVE_SOURCES,
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_LADDER,
  PROCESS_STEPS,
  PRODUCE_CATALOG,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildCsvExport,
  buildJsonExport,
  buildPlainTextPacket,
  calculateChecklistReadiness,
  compareProduceLocations,
  createTransitPrepDraft,
  evaluateSourceFreshness,
  resolveTransitWorkflow,
} from './engine.js';
import { validateOfficialSource } from './schema.js';

describe('catalog referential integrity & source freshness auditing (#6452)', () => {
  it('validates every official source record and confirms all referenced sourceIds exist', () => {
    const sourceIds = new Set(AUTHORITATIVE_SOURCES.map((s) => s.id));

    for (const src of AUTHORITATIVE_SOURCES) {
      const check = validateOfficialSource(src);
      expect(check.errors, `Source ${src.id} failed`).toEqual([]);
      expect(check.valid).toBe(true);
    }

    for (const state of STATE_PROFILES) {
      for (const sid of state.sourceIds) {
        expect(sourceIds.has(sid)).toBe(true);
      }
    }
    for (const produce of Object.values(PRODUCE_CATALOG)) {
      for (const sid of produce.sourceIds) {
        expect(sourceIds.has(sid)).toBe(true);
      }
    }
    for (const doc of DOCUMENT_CHECKLIST_ITEMS) {
      expect(sourceIds.has(doc.sourceId)).toBe(true);
    }
    for (const step of PROCESS_STEPS) {
      expect(sourceIds.has(step.sourceId)).toBe(true);
    }
    for (const tier of ESCALATION_LADDER) {
      expect(sourceIds.has(tier.sourceId)).toBe(true);
    }
  });

  it('flags stale (>180d), unavailable, conflicting, incomplete, and superseded sources accurately', () => {
    const byId = new Map(AUTHORITATIVE_SOURCES.map((s) => [s.id, s]));

    const ntps = evaluateSourceFreshness(byId.get('src-central-ntps'), '2026-12-29');
    expect(ntps.status).toBe('verified');
    expect(ntps.needsCaution).toBe(false);
    expect(ntps.clickableUrl).toBe('https://ntps.nic.in/');

    // When referenceDate moves 250 days forward, verified source automatically becomes stale
    const ntpsFuture = evaluateSourceFreshness(byId.get('src-central-ntps'), '2027-09-01');
    expect(ntpsFuture.status).toBe('stale');
    expect(ntpsFuture.needsCaution).toBe(true);

    const kerala = evaluateSourceFreshness(byId.get('src-kl-forest-stale'), '2026-12-29');
    expect(kerala.status).toBe('stale');
    expect(kerala.symbol).toBe('[STALE]');

    const odisha = evaluateSourceFreshness(byId.get('src-od-tt-unavailable'), '2026-12-29');
    expect(odisha.status).toBe('unavailable');
    expect(odisha.clickableUrl).toBe('');
    expect(odisha.symbol).toBe('[UNAVAIL]');

    const cg = evaluateSourceFreshness(byId.get('src-cg-forest-conflicting'), '2026-12-29');
    expect(cg.status).toBe('conflicting');
    expect(cg.symbol).toBe('[CONFLICT]');

    const hp = evaluateSourceFreshness(byId.get('src-hp-forest'), '2026-12-29');
    expect(hp.status).toBe('incomplete');
    expect(hp.symbol).toBe('[MISSING-DATE]');

    const legacyBamboo = evaluateSourceFreshness(byId.get('src-central-ifa-bamboo-pre2017'), '2026-12-29');
    expect(legacyBamboo.status).toBe('superseded');
    expect(legacyBamboo.symbol).toBe('[SUPERSEDED]');
  });
});

describe('multi-jurisdiction routing, non-uniformity & safe exports (#6452)', () => {
  it('routes CFR bamboo in Maharashtra differently from private bamboo in MP and forest salvage timber', () => {
    const cfrMh = resolveTransitWorkflow({
      stateId: 'maharashtra',
      produceCategory: 'bamboo_forest_cfr',
      originTenure: 'cfr_gram_sabha',
      movementScope: 'intra_district_vehicle',
      districtTier: 'fifth_schedule_pesa',
      departmentTrack: 'gram_sabha_tribal',
      serviceVariation: 'gram_sabha_frc',
    });
    expect(cfrMh.authorityPosture.postureCode).toBe('gram_sabha_transit_pass');
    expect(cfrMh.checklist.some((d) => d.id === 'doc_gram_sabha_transit_book')).toBe(true);

    const privateMp = resolveTransitWorkflow({
      stateId: 'madhya_pradesh',
      produceCategory: 'bamboo_private',
      originTenure: 'private_revenue_land',
      movementScope: 'inter_district_state',
      districtTier: 'revenue_agroforestry_belt',
      departmentTrack: 'forest_department',
      serviceVariation: 'ntps_online',
    });
    expect(privateMp.authorityPosture.postureCode).toBe('non_forest_bamboo_exemption');
    expect(privateMp.checklist.some((d) => d.id === 'doc_private_ror_patta')).toBe(true);

    const salvageTimber = resolveTransitWorkflow({
      stateId: 'karnataka',
      produceCategory: 'timber_forest_salvage',
      originTenure: 'reserved_protected_forest',
      movementScope: 'intra_district_vehicle',
      districtTier: 'non_scheduled_fringe',
      departmentTrack: 'forest_department',
      serviceVariation: 'range_dfo_counter',
    });
    expect(salvageTimber.authorityPosture.postureCode).toBe('strict_forest_tp_required');

    const cmp = compareProduceLocations(cfrMh.selection, privateMp.selection);
    expect(cmp.differences.length).toBeGreaterThanOrEqual(2);
  });

  it('falls back gracefully to other_state_ut for unknown state IDs and computes checklist readiness', () => {
    const unknownState = resolveTransitWorkflow({ stateId: 'unknown_ut' });
    expect(unknownState.stateProfile.id).toBe('other_state_ut');
    expect(unknownState.nonUniformityWarnings.some((w) => w.includes('Generic State/UT fallback'))).toBe(true);

    const requiredIds = unknownState.checklist
      .filter((d) => d.priority === 'required')
      .map((d) => d.id);
    const readiness = calculateChecklistReadiness(unknownState.checklist, requiredIds);
    expect(readiness.percentRequired).toBe(100);
  });

  it('creates masked drafts and exports redacted plain-text, CSV, JSON, and correction text', () => {
    const workflow = resolveTransitWorkflow({ stateId: 'maharashtra' });
    const draftRes = createTransitPrepDraft({
      shortLabel: 'Bamboo Lot Check',
      districtHint: 'Sample Block',
      rawReference: 'CFR-2026-8834',
      plannedDate: '2026-12-30',
      quantityValue: '15',
      quantityUnit: 'quintal',
      notes: '=FORMULA phone 9876543210 vehicle MH12AB1234',
      ...workflow.selection,
    });
    expect(draftRes.ok).toBe(true);
    expect(draftRes.record.maskedReference).toBe('[MASKED_REF:***34]');
    expect(draftRes.sensitiveFindings.length).toBeGreaterThan(0);

    const txt = buildPlainTextPacket(workflow, [draftRes.record], ['doc_origin_cfr_title']);
    expect(txt).toContain('does NOT submit transit pass applications');
    expect(txt).toContain('[MASKED_REF:***34]');
    expect(txt).not.toContain('9876543210');

    const csv = buildCsvExport([draftRes.record]);
    expect(csv).not.toContain('MH12AB1234');
    expect(csv).toContain(`"'=FORMULA`);

    const json = JSON.parse(buildJsonExport(workflow, [draftRes.record]));
    expect(json.disclaimer).toContain('NOT');
    expect(json.preparationNotes[0].maskedReference).toBe('[MASKED_REF:***34]');

    const corr = buildCorrectionDraft(
      {
        category: 'broken_link',
        replacementUrl: 'https://ntps.nic.in/?debug=token',
        description: 'Official NTPS state schedule page updated in December 2026.',
      },
      workflow
    );
    expect(corr.ok).toBe(true);
    expect(corr.draftText).toContain('https://ntps.nic.in/');
    expect(corr.draftText).not.toContain('debug=token');
  });
});
