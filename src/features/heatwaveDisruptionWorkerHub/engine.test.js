import { describe, it, expect } from 'vitest';
import { RULE_CATALOG } from './catalog.js';
import {
  buildGuidedRecommendation,
  buildPrintableSummary,
  evaluateRecordFreshness,
  filterRuleRecords,
  parseAndEnrichCatalog,
  resolveJurisdictionProfile,
  summarizeCatalogMetrics,
} from './engine.js';

const TODAY = '2026-12-28';

describe('heatwave disruption & worker protection engine', () => {
  const enriched = parseAndEnrichCatalog(RULE_CATALOG, TODAY);

  it('flags outdated records past their maxAgeDays review window', () => {
    const staleDemo = enriched.find((r) => r.id === 'demo-gj-outdated-piyau');
    expect(staleDemo.freshness.isOutdated).toBe(true);
    expect(staleDemo.freshness.effectiveStatus).toBe('outdated');

    const freshCheck = evaluateRecordFreshness(
      { status: 'current', lastVerified: '2026-12-26', maxAgeDays: 14, effectiveFrom: null, effectiveTo: null },
      TODAY,
    );
    expect(freshCheck.isOutdated).toBe(false);
    expect(freshCheck.effectiveStatus).toBe('current');
  });

  it('preserves conflicting, incomplete, and unavailable statuses transparently', () => {
    expect(enriched.find((r) => r.id === 'dl-hap-conflict').freshness.effectiveStatus).toBe('conflicting');
    expect(enriched.find((r) => r.id === 'od-dhenkanal-water').freshness.effectiveStatus).toBe('incomplete');
    expect(enriched.find((r) => r.id === 'od-sambalpur-unavailable').freshness.effectiveStatus).toBe('unavailable');
  });

  it('provides explicit central fallback for unlisted states/UTs', () => {
    const profile = resolveJurisdictionProfile('ZZ');
    expect(profile.isFallback).toBe(true);
    expect(profile.links.length).toBeGreaterThan(0);
    expect(profile.tierSummary.central).toContain('NDMA');
  });

  it('routes retaliation-sensitive wage disputes to central escalation tier and adds privacy warnings', () => {
    const rec = buildGuidedRecommendation(
      {
        emergency: 'no',
        role: 'outdoor_worker',
        category: 'wage_shift_dispute',
        stateCode: 'MH',
        localBodyType: 'municipal_corporation',
        retaliationRisk: 'yes',
      },
      enriched,
    );
    expect(rec.primaryTier).toBe('central');
    expect(rec.warnings.some((w) => w.code === 'retaliation_privacy')).toBe(true);
    expect(rec.escalationLadder[3].safeUrl).toBe('https://apps.labour.gov.in/state-samadhan/');
  });

  it('escalates rural Gram Panchayat water issues to district tier and warns on Delhi HAP conflict', () => {
    const rural = buildGuidedRecommendation(
      {
        emergency: 'yes',
        role: 'resident',
        category: 'water_supply',
        stateCode: 'ZZ',
        localBodyType: 'gram_panchayat',
        retaliationRisk: 'no',
      },
      enriched,
    );
    expect(rural.isEmergency).toBe(true);
    expect(rural.primaryTier).toBe('district');
    expect(rural.warnings.some((w) => w.code === 'emergency')).toBe(true);
    expect(rural.warnings.some((w) => w.code === 'unlisted_state')).toBe(true);

    const delhi = buildGuidedRecommendation(
      {
        emergency: 'no',
        role: 'outdoor_worker',
        category: 'outdoor_work_safety',
        stateCode: 'DL',
        localBodyType: 'municipal_corporation',
        retaliationRisk: 'no',
      },
      enriched,
    );
    expect(delhi.warnings.some((w) => w.code === 'conflicting_data')).toBe(true);
  });

  it('filters records accurately and computes summary metrics', () => {
    const metrics = summarizeCatalogMetrics(enriched);
    expect(metrics.total).toBe(RULE_CATALOG.length);
    expect(metrics.conflicting).toBeGreaterThanOrEqual(1);
    expect(metrics.outdated).toBeGreaterThanOrEqual(1);
    expect(metrics.unavailable).toBeGreaterThanOrEqual(1);
    expect(metrics.incomplete).toBeGreaterThanOrEqual(1);
    expect(metrics.demo).toBeGreaterThanOrEqual(1);

    const dlOnly = filterRuleRecords(enriched, { stateCode: 'DL', tier: 'local_body' });
    expect(dlOnly.some((r) => r.id === 'dl-djb-water')).toBe(true);

    const none = filterRuleRecords(enriched, { search: 'definitely-no-match-xyz' });
    expect(none).toHaveLength(0);
  });

  it('produces a redacted printable summary without unmasked ticket IDs', () => {
    const rec = buildGuidedRecommendation({ stateCode: 'DL', category: 'water_supply' }, enriched);
    const text = buildPrintableSummary({
      recommendation: rec,
      checkedDocIds: ['water_ward'],
      savedNotes: [{ maskedReference: '*********9912', note: 'Dry kiosk [REDACTED_PHONE]' }],
      referenceDate: TODAY,
      lang: 'en',
    });
    expect(text).toContain('Not a government service');
    expect(text).toContain('*********9912');
    expect(text).toContain('[x]');
  });
});
