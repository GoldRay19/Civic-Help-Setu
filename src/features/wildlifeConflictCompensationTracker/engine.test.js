import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  RESPONSE_TRACKER_RECORDS,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildEscalationPlan,
  buildLocalClaimExport,
  buildSourceMap,
  computeCatalogHealth,
  evaluateRecordQuality,
  evaluateSourceFreshness,
  filterResponseRecords,
  resolveJurisdictionRouting,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('treats dates within 90 days as fresh and older dates as stale', () => {
    expect(evaluateSourceFreshness('2026-12-28', '2026-12-28').status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-09-29', '2026-12-28').status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-09-29', '2026-12-28').ageDays).toBe(STALE_AFTER_DAYS);

    const stale = evaluateSourceFreshness('2026-09-28', '2026-12-28');
    expect(stale.status).toBe('stale');
    expect(stale.ageDays).toBe(91);
  });

  it('returns unknown for missing or invalid dates', () => {
    expect(evaluateSourceFreshness('', '2026-12-28').status).toBe('unknown');
    expect(evaluateSourceFreshness('2026-02-30', '2026-12-28').status).toBe('unknown');
    expect(evaluateSourceFreshness('not-a-date', '2026-12-28').status).toBe('unknown');
  });
});

describe('evaluateRecordQuality', () => {
  const sourceMap = buildSourceMap(OFFICIAL_SOURCES);

  it('identifies all six transparent data quality states accurately', () => {
    const byId = Object.fromEntries(RESPONSE_TRACKER_RECORDS.map((r) => [r.id, r]));

    expect(evaluateRecordQuality(byId['demo-hwc-mh-01'], sourceMap, '2026-12-28').effectiveStatus).toBe('verified');
    expect(evaluateRecordQuality(byId['demo-hwc-mh-02'], sourceMap, '2026-12-28').effectiveStatus).toBe('conflicting');
    expect(evaluateRecordQuality(byId['demo-hwc-od-01'], sourceMap, '2026-12-28').effectiveStatus).toBe('unavailable');
    expect(evaluateRecordQuality(byId['demo-hwc-ts-01'], sourceMap, '2026-12-28').effectiveStatus).toBe('stale');
    expect(evaluateRecordQuality(byId['demo-hwc-mp-01'], sourceMap, '2026-12-28').effectiveStatus).toBe('incomplete');
    expect(evaluateRecordQuality(byId['demo-hwc-dl-01'], sourceMap, '2026-12-28').effectiveStatus).toBe('superseded');
  });

  it('marks records missing ruleVersion or source as incomplete and non-actionable', () => {
    const result = evaluateRecordQuality(
      {
        id: 'x',
        ruleVersion: '',
        sourceId: 'non-existent',
        lastVerifiedAt: '2026-12-28',
        qualityStatus: 'verified',
      },
      sourceMap,
      '2026-12-28'
    );
    expect(result.effectiveStatus).toBe('incomplete');
    expect(result.isActionable).toBe(false);
    expect(result.reasons.length).toBeGreaterThanOrEqual(2);
  });
});

describe('resolveJurisdictionRouting', () => {
  it('returns four distinct authority tiers (central, state, district, local_body)', () => {
    const routing = resolveJurisdictionRouting({
      jurisdictionId: 'maharashtra',
      damageType: 'crop_damage',
      zoneContext: 'eco_sensitive_buffer',
    });
    expect(routing.tierBreakdown.map((t) => t.id)).toEqual([
      'central',
      'state',
      'district',
      'local_body',
    ]);
    expect(routing.tierBreakdown.find((t) => t.id === 'state').specificAuthority).toMatch(/Maharashtra/i);
    expect(routing.warnings.some((w) => w.type === 'conflict')).toBe(true);
    expect(routing.warnings.some((w) => w.type === 'overlap')).toBe(true);
    expect(routing.warnings.some((w) => w.type === 'privacy')).toBe(true);
    expect(routing.routingConfidence).toBe('limited');
  });

  it('flags unavailable portal for Odisha and incomplete circular for Madhya Pradesh', () => {
    const od = resolveJurisdictionRouting({ jurisdictionId: 'odisha', damageType: 'property_damage' });
    expect(od.warnings.some((w) => w.type === 'unavailable')).toBe(true);
    expect(od.routingConfidence).toBe('limited');

    const mp = resolveJurisdictionRouting({ jurisdictionId: 'madhya-pradesh', damageType: 'human_injury' });
    expect(mp.warnings.some((w) => w.type === 'incomplete')).toBe(true);
    expect(mp.routingConfidence).toBe('verify_locally');
  });

  it('falls back safely for unknown jurisdictions without fabricating state rules', () => {
    const fallback = resolveJurisdictionRouting({ jurisdictionId: 'unknown-state' });
    expect(fallback.jurisdiction.id).toBe('other');
    expect(fallback.routingConfidence).toBe('verify_locally');
  });
});

describe('buildDocumentChecklist & buildEscalationPlan', () => {
  it('tailors checklist items per damage type and includes privacy warnings', () => {
    const crop = buildDocumentChecklist({ damageType: 'crop_damage', zoneContext: 'outside_pa_revenue' });
    const livestock = buildDocumentChecklist({ damageType: 'livestock_loss', zoneContext: 'reserve_or_pa' });

    expect(crop.items.some((i) => i.id === 'doc-agri-assessment')).toBe(true);
    expect(livestock.items.some((i) => i.id === 'doc-vet-pm')).toBe(true);
    expect(livestock.extraBoundaryNote).toMatch(/Protected Area/i);
    expect(crop.doNotShare.length).toBeGreaterThanOrEqual(3);
  });

  it('tailors state RTI and legal aid sources in escalation plan', () => {
    const mh = buildEscalationPlan({
      jurisdictionId: 'maharashtra',
      damageType: 'human_fatality',
      statusId: 'sanctioned_awaiting_disbursement',
    });
    const step5 = mh.steps.find((s) => s.step === 5);
    const step6 = mh.steps.find((s) => s.step === 6);
    expect(step5.source.url).toBe('https://rtionline.maharashtra.gov.in/');
    expect(step5.emphasized).toBe(true);
    expect(step6.source.url).toBe('https://maharashtra.nalsa.gov.in/contact-us/');
    expect(step6.emphasized).toBe(true);
  });
});

describe('filterResponseRecords, computeCatalogHealth & buildLocalClaimExport', () => {
  const sourceMap = buildSourceMap(OFFICIAL_SOURCES);

  it('filters records by jurisdiction, quality status, and search term', () => {
    const conflicts = filterResponseRecords(
      RESPONSE_TRACKER_RECORDS,
      { qualityStatus: 'conflicting' },
      sourceMap
    );
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].record.id).toBe('demo-hwc-mh-02');

    const empty = filterResponseRecords(
      RESPONSE_TRACKER_RECORDS,
      { search: 'nonexistent-keyword-xyz' },
      sourceMap
    );
    expect(empty).toHaveLength(0);
  });

  it('computes health metrics across all sources and demo records', () => {
    const health = computeCatalogHealth(RESPONSE_TRACKER_RECORDS, OFFICIAL_SOURCES, '2026-12-28');
    expect(health.totalRecords).toBe(RESPONSE_TRACKER_RECORDS.length);
    expect(health.totalSources).toBe(OFFICIAL_SOURCES.length);
    expect(health.byQuality.conflicting).toBe(1);
    expect(health.byQuality.unavailable).toBe(1);
    expect(health.byQuality.superseded).toBe(1);
  });

  it('tags exported local notes as local_draft_unverified and redacts PII', () => {
    const routing = resolveJurisdictionRouting({ jurisdictionId: 'gujarat', damageType: 'crop_damage' });
    const checklist = buildDocumentChecklist({ damageType: 'crop_damage' });
    const text = buildLocalClaimExport(
      {
        jurisdictionId: 'gujarat',
        damageType: 'crop_damage',
        zoneContext: 'outside_pa_revenue',
        summaryNote: 'Call 9876543210 near 19.0760, 72.8777 with Aadhaar 1234 5678 9012',
      },
      routing,
      checklist
    );
    expect(text).toContain('local_draft_unverified');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('19.0760');
    expect(text).not.toContain('1234 5678 9012');
  });
});
