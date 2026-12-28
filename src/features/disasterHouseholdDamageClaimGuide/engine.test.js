import { describe, it, expect } from 'vitest';
import {
  ASSESSMENT_STAGES,
  CHECKLIST_ITEMS,
  DAMAGE_TYPE_OPTIONS,
  ELIGIBILITY_FACTORS,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  HAZARD_OPTIONS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  OUTCOME_OPTIONS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildEvidenceChecklist,
  buildExportPayload,
  buildExportText,
  computeCatalogHealth,
  evaluateSourceStatus,
  filterSources,
  getEscalationLadder,
  getSourceById,
  resolveClaimPathway,
} from './engine.js';

describe('disasterHouseholdDamageClaimGuide engine', () => {
  it('links every catalog rule, option, stage, checklist, escalation, and glossary record to an existing sourceId', () => {
    const validIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    const check = (list, key = 'sourceId') => {
      for (const item of list) {
        expect(validIds.has(item[key]), `Missing sourceId: ${item[key]}`).toBe(true);
      }
    };

    check(TIER_OPTIONS);
    check(HAZARD_OPTIONS);
    check(DAMAGE_TYPE_OPTIONS);
    check(OUTCOME_OPTIONS);
    check(CHECKLIST_ITEMS);
    check(ASSESSMENT_STAGES);
    check(ESCALATION_LADDER);
    check(ELIGIBILITY_FACTORS);
    check(GLOSSARY_TERMS);
    check(JURISDICTION_PROFILES, 'primarySourceId');
    check(JURISDICTION_PROFILES, 'grievanceSourceId');
    check(JURISDICTION_PROFILES, 'localSourceId');
  });

  it('auto-promotes verified sources older than 180 days to outdated and flags future dates as conflicting', () => {
    const stale = evaluateSourceStatus(
      {
        id: 'old',
        freshnessState: 'verified',
        lastVerifiedAt: '2026-04-01',
      },
      '2026-12-29',
    );
    expect(stale.effectiveStatus).toBe('outdated');
    expect(stale.badge.code).toBe('[OUTDATED]');
    expect(stale.isStale).toBe(true);

    const future = evaluateSourceStatus(
      {
        id: 'future',
        freshnessState: 'verified',
        lastVerifiedAt: '2027-02-01',
      },
      '2026-12-29',
    );
    expect(future.effectiveStatus).toBe('conflicting');
    expect(future.badge.code).toBe('[CONFLICT]');

    const missing = getSourceById('does_not_exist');
    expect(missing.effectiveStatus).toBe('unavailable');
    expect(missing.sourceUrl).toBe('');
  });

  it('handles jurisdiction variations and transparent caveats without guaranteeing relief', () => {
    const up = resolveClaimPathway({ jurisdictionId: 'uttar_pradesh' });
    expect(up.primarySource.effectiveStatus).toBe('conflicting');
    expect(up.warnings.some((w) => w.code === '[CONFLICT]')).toBe(true);
    expect(up.hasLiveStatusIntegration).toBe(false);
    expect(up.reliefGuaranteed).toBe(false);
    expect(up.isGovernmentPortal).toBe(false);

    const delhi = resolveClaimPathway({ jurisdictionId: 'delhi' });
    expect(delhi.primarySource.effectiveStatus).toBe('outdated');
    expect(delhi.warnings.some((w) => w.code === '[OUTDATED]')).toBe(true);

    const maharashtra = resolveClaimPathway({ jurisdictionId: 'maharashtra' });
    expect(maharashtra.primarySource.effectiveStatus).toBe('incomplete');
    expect(maharashtra.warnings.some((w) => w.code === '[INCOMPLETE]')).toBe(true);

    const other = resolveClaimPathway({ jurisdictionId: 'other_state_ut' });
    expect(other.jurisdiction.freshnessState).toBe('incomplete');
    expect(other.warnings.some((w) => w.code === '[INCOMPLETE]')).toBe(true);
  });

  it('branches warnings for drought+house mismatch, tenant dwellings, and DBT bank failure', () => {
    const mismatch = resolveClaimPathway({
      hazardId: 'drought_heatwave',
      damageTypeId: 'kutcha_or_pucca_house',
    });
    expect(mismatch.warnings.some((w) => w.message.includes('drought or heatwave'))).toBe(true);

    const tenant = resolveClaimPathway({
      damageTypeId: 'rental_or_informal_home',
    });
    expect(tenant.warnings.some((w) => w.message.includes('Tenant'))).toBe(true);

    const dbtFail = resolveClaimPathway({
      outcomeId: 'bank_dbt_failed',
    });
    expect(dbtFail.warnings.some((w) => w.code === '[UNAVAILABLE]')).toBe(true);
  });

  it('adapts evidence checklists across hazard, damage type, and pathway branches', () => {
    const fireReport = buildEvidenceChecklist({
      hazardId: 'fire_lightning',
      damageTypeId: 'kutcha_or_pucca_house',
      pathwayId: 'eligibility_evidence',
    });
    expect(fireReport.some((i) => i.id === 'doc_fire_police_report')).toBe(true);
    expect(fireReport.some((i) => i.id === 'doc_water_health_record')).toBe(false);

    const drought = buildEvidenceChecklist({
      hazardId: 'drought_heatwave',
      damageTypeId: 'kutcha_or_pucca_house',
      pathwayId: 'report_damage',
    });
    expect(drought.some((i) => i.id === 'doc_water_health_record')).toBe(true);
    expect(drought.some((i) => i.id === 'doc_fire_police_report')).toBe(false);

    const appeal = buildEvidenceChecklist({
      hazardId: 'flood_inundation',
      damageTypeId: 'household_belongings',
      pathwayId: 'appeal_rejection',
    });
    expect(appeal.some((i) => i.id === 'doc_rejection_order')).toBe(true);
    expect(appeal.some((i) => i.id === 'doc_panchnama_copy')).toBe(true);
  });

  it('highlights relevant escalation steps per outcome', () => {
    const steps = getEscalationLadder({ outcomeId: 'bank_dbt_failed' });
    expect(steps.find((s) => s.level === 4)?.recommendedForOutcome).toBe(true);
    expect(steps.find((s) => s.level === 1)?.recommendedForOutcome).toBe(false);
  });

  it('filters sources accurately and reports catalog health counts', () => {
    const health = computeCatalogHealth();
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.illustrative).toBeGreaterThanOrEqual(1);

    const demoOnly = filterSources({ dataKind: 'illustrative_demo' });
    expect(demoOnly.every((s) => s.dataKind === 'illustrative_demo')).toBe(true);

    const none = filterSources({ query: 'zzz_nonexistent_portal_xyz' });
    expect(none).toHaveLength(0);
  });

  it('redacts sensitive data in exported JSON/text summaries and correction drafts', () => {
    const payload = buildExportPayload({
      selection: { jurisdictionId: 'kerala', hazardId: 'flood_inundation' },
      checkedIds: ['doc_safety_first'],
      note: 'Call 9876543210 Aadhaar 1234 5678 9012 IFSC SBIN0001234 GPS 10.1234, 76.5432',
    });
    expect(payload.transmitted).toBe(false);
    expect(payload.reliefGuaranteed).toBe(false);
    expect(payload.sensitiveDataRedacted).toBe(true);
    expect(payload.redactedNote).not.toContain('9876543210');
    expect(payload.redactedNote).not.toContain('1234 5678 9012');
    expect(payload.redactedNote).not.toContain('SBIN0001234');
    expect(payload.redactedNote).not.toContain('10.1234');

    const text = buildExportText({
      selection: { jurisdictionId: 'odisha' },
      note: 'Claim CLM-2026-9999 OTP 456789',
    });
    expect(text).toContain('Transmitted: NO');
    expect(text).not.toContain('CLM-2026-9999');
    expect(text).not.toContain('456789');

    const draft = buildCorrectionReportDraft({
      category: 'outdated_url',
      geography: 'Kerala',
      officialUrl: 'https://sdma.kerala.gov.in/',
      summary: 'Circular changed. Contact demo@example.com or 9876543210 for context.',
    });
    expect(draft.ok).toBe(true);
    expect(draft.draft.transmitted).toBe(false);
    expect(draft.draft.redactionApplied).toBe(true);
    expect(draft.draft.summary).not.toContain('demo@example.com');
    expect(draft.draft.summary).not.toContain('9876543210');
  });
});
