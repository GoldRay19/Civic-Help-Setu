import { describe, expect, it } from 'vitest';
import { DATA_QUALITY_DEMOS, OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  analyzeCatalogHealth,
  buildChecklistCsv,
  buildPrintableSummaryText,
  evaluateSourceFreshness,
  filterSources,
  resolveJurisdictionGuide,
} from './engine.js';

describe('freshness & catalog health analysis', () => {
  it('classifies fresh, aging, stale, unknown, and invalid dates accurately', () => {
    expect(evaluateSourceFreshness({ lastVerifiedDate: '2026-12-20' }, '2026-12-28').status).toBe('fresh');
    expect(evaluateSourceFreshness({ lastVerifiedDate: '2026-07-30' }, '2026-12-28').status).toBe('aging');
    expect(evaluateSourceFreshness({ lastVerifiedDate: '2026-01-01' }, '2026-12-28').status).toBe('stale');
    expect(evaluateSourceFreshness({ lastVerifiedDate: null }, '2026-12-28').status).toBe('unknown');
    expect(evaluateSourceFreshness({ lastVerifiedDate: 'bad-date' }, '2026-12-28').status).toBe('invalid_date');
  });

  it('tracks data quality caveats across official sources and demo edge cases', () => {
    const health = analyzeCatalogHealth(OFFICIAL_SOURCES, DATA_QUALITY_DEMOS, '2026-12-28');
    expect(health.totalOfficialSources).toBe(OFFICIAL_SOURCES.length);
    expect(health.demoCounts.incomplete).toBeGreaterThanOrEqual(1);
    expect(health.demoCounts.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.demoCounts.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.demoCounts.outdated).toBeGreaterThanOrEqual(1);
    expect(health.demoCounts.superseded).toBeGreaterThanOrEqual(1);
    expect(health.hasDataCaveats).toBe(true);
  });
});

describe('jurisdiction-aware 4-tier authority routing', () => {
  it('resolves central, state, district, and local-body tiers for every coastal profile', () => {
    for (const profile of STATE_PROFILES) {
      const guide = resolveJurisdictionGuide({
        stateId: profile.id,
        trackId: 'permission_pathway',
        localBodyType: 'gram_panchayat',
      });
      expect(guide.tiers.map((t) => t.tier)).toEqual([
        'central',
        'state',
        'district',
        'local_body',
      ]);
      expect(guide.relevantSources.length).toBeGreaterThan(0);
    }
  });

  it('falls back transparently for unlisted states / Island UTs and flags partial coverage', () => {
    const unlisted = resolveJurisdictionGuide({ stateId: 'lakshadweep_unknown' });
    expect(unlisted.isUnlisted).toBe(true);
    expect(unlisted.warnings.some((w) => w.code === 'unlisted_jurisdiction')).toBe(true);

    const goa = resolveJurisdictionGuide({ stateId: 'goa' });
    expect(goa.warnings.some((w) => w.code === 'partial_state_coverage')).toBe(true);
  });

  it('shows emergency safety redirect when urgency is immediate_safety_emergency', () => {
    const guide = resolveJurisdictionGuide({
      stateId: 'odisha',
      trackId: 'fisher_grievance',
      urgencyLevel: 'immediate_safety_emergency',
    });
    const alert = guide.warnings.find((w) => w.code === 'emergency_redirect');
    expect(alert).toBeTruthy();
    expect(alert.severity).toBe('danger');
  });

  it('differentiates rule version guidance for transitional 2011 CZMP vs CRZ 2019', () => {
    const g2011 = resolveJurisdictionGuide({
      stateId: 'tamil_nadu',
      ruleVersionPreference: 'crz_2011_transitional',
    });
    const g2019 = resolveJurisdictionGuide({
      stateId: 'tamil_nadu',
      ruleVersionPreference: 'crz_2019_gsr_37e',
    });
    expect(g2011.ruleVersionGuidance).toContain('2011 CZMP');
    expect(g2019.ruleVersionGuidance).toContain('G.S.R. 37(E)');
  });

  it('filters official sources cleanly and returns empty array when no match', () => {
    const mczma = filterSources({ query: 'MCZMA' });
    expect(mczma.some((s) => s.id === 'src-mh-mczma')).toBe(true);

    const aging = filterSources({ freshnessFilter: 'aging', referenceDate: '2026-12-28' });
    expect(aging.length).toBeGreaterThan(0);
    expect(aging.every((s) => s.freshness.status === 'aging')).toBe(true);

    expect(filterSources({ query: 'no-such-authority-xyz' })).toEqual([]);
  });

  it('builds redacted printable summary and formula-safe CSV checklist', () => {
    const guide = resolveJurisdictionGuide({
      stateId: 'kerala',
      district: 'Ernakulam',
      trackId: 'fisher_grievance',
    });
    const summary = buildPrintableSummaryText({
      guide,
      draft: {
        checkedDate: '2026-12-28',
        referenceCode: 'ACK-2026-9912',
        note: 'Contact 9876543210 regarding harbour gate',
      },
      checkedDocIds: [guide.checklist[0].id],
    });
    expect(summary).toContain('NOT a government submission');
    expect(summary).toContain('****9912');
    expect(summary).not.toContain('ACK-2026');
    expect(summary).not.toContain('9876543210');

    const csv = buildChecklistCsv({ guide, checkedDocIds: [guide.checklist[0].id] });
    expect(csv.split('\n')[0]).toContain('"Document"');
    expect(csv).toContain('"Ready"');
  });
});
