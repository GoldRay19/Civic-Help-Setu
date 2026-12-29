import { describe, expect, it } from 'vitest';
import { ILLUSTRATIVE_EDGE_CASES, OFFICIAL_SOURCES } from './catalog.js';
import {
  analyzeCatalogHealth,
  buildChecklistCsv,
  buildPrintableSummaryText,
  evaluateFreshness,
  filterSources,
  resolveNavigatorGuide,
} from './engine.js';

describe('freshness and catalog health', () => {
  it('classifies UTC freshness tiers accurately across boundaries', () => {
    expect(evaluateFreshness('2026-12-29', '2026-12-29').tier).toBe('fresh');
    expect(evaluateFreshness('2026-09-30', '2026-12-29').tier).toBe('fresh');
    expect(evaluateFreshness('2026-09-29', '2026-12-29').tier).toBe('aging');
    expect(evaluateFreshness('2026-06-30', '2026-12-29').tier).toBe('stale');
    expect(evaluateFreshness('2027-01-10', '2026-12-29').tier).toBe('unknown');
    expect(evaluateFreshness(null, '2026-12-29').tier).toBe('unknown');
  });

  it('computes catalog health counts and never mixes demo entries into official totals', () => {
    const healthFresh = analyzeCatalogHealth(
      [...OFFICIAL_SOURCES, ...ILLUSTRATIVE_EDGE_CASES],
      '2026-12-29'
    );
    expect(healthFresh.total).toBe(OFFICIAL_SOURCES.length);
    expect(healthFresh.fresh).toBe(OFFICIAL_SOURCES.length);
    expect(healthFresh.missingFeeProfiles).toBeGreaterThanOrEqual(13);

    const healthStale = analyzeCatalogHealth(OFFICIAL_SOURCES, '2027-08-01');
    expect(healthStale.stale).toBe(OFFICIAL_SOURCES.length);
  });
});

describe('jurisdiction routing and branching', () => {
  it('assigns West Coast ban window to Maharashtra and East Coast to Tamil Nadu', () => {
    const mh = resolveNavigatorGuide({
      stateId: 'maharashtra',
      trackId: 'seasonal_restrictions',
      vesselClass: 'mechanized_boat',
    });
    expect(mh.banWindow.dates).toContain('1 June to 31 July');

    const tn = resolveNavigatorGuide({
      stateId: 'tamil_nadu',
      trackId: 'seasonal_restrictions',
      vesselClass: 'mechanized_boat',
    });
    expect(tn.banWindow.dates).toContain('15 April to 14 June');
  });

  it('surfaces enclave caveat for Puducherry and fallback warning for unlisted/unknown state', () => {
    const py = resolveNavigatorGuide({ stateId: 'puducherry' });
    expect(py.warnings.some((w) => w.includes('Mahe'))).toBe(true);

    const fallback = resolveNavigatorGuide({ stateId: 'does_not_exist' });
    expect(fallback.state.id).toBe('unlisted');
    expect(fallback.warnings.some((w) => w.includes('unlisted'))).toBe(true);
  });

  it('tailors document checklist by vessel class and workflow track', () => {
    const nonMotorized = resolveNavigatorGuide({
      stateId: 'kerala',
      trackId: 'vessel_crew',
      vesselClass: 'traditional_non_motorized',
    });
    expect(nonMotorized.checklist.some((d) => d.id === 'doc-fishing-licence')).toBe(false);

    const mechanized = resolveNavigatorGuide({
      stateId: 'kerala',
      trackId: 'vessel_crew',
      vesselClass: 'mechanized_boat',
    });
    expect(mechanized.checklist.some((d) => d.id === 'doc-fishing-licence')).toBe(true);
    expect(mechanized.checklist.some((d) => d.id === 'doc-safety-equipment')).toBe(true);

    const shoreCrew = resolveNavigatorGuide({
      stateId: 'goa',
      trackId: 'welfare_schemes',
      vesselClass: 'shore_based_crew',
    });
    expect(shoreCrew.checklist.some((d) => d.id === 'doc-crew-attestation')).toBe(true);
    expect(shoreCrew.checklist.some((d) => d.id === 'doc-realcraft-reg')).toBe(false);
  });

  it('filters sources and redacts sensitive text in district label', () => {
    const guide = resolveNavigatorGuide({
      stateId: 'gujarat',
      district: 'Veraval 9876543210',
    });
    expect(guide.districtLabel).not.toContain('9876543210');

    const centralOnly = filterSources(OFFICIAL_SOURCES, { tier: 'central' });
    expect(centralOnly.length).toBeGreaterThan(0);
    expect(centralOnly.every((s) => s.tier === 'central')).toBe(true);

    const noMatch = filterSources(OFFICIAL_SOURCES, { query: 'zzz-no-such-portal-zzz' });
    expect(noMatch).toEqual([]);
  });

  it('builds redacted printable summary and formula-safe CSV export', () => {
    const guide = resolveNavigatorGuide({
      stateId: 'odisha',
      trackId: 'grievance_redressal',
      vesselClass: 'shore_based_crew',
    });
    const summary = buildPrintableSummaryText(guide, ['doc-grievance-dossier']);
    expect(summary).toContain('Odisha');
    expect(summary).toContain('No Live Status');
    expect(summary).toContain('[x] Dated Written Representation');
    expect(summary).toContain('https://pgportal.gov.in/');

    const csv = buildChecklistCsv(guide, ['doc-grievance-dossier']);
    expect(csv.split('\n')[0]).toContain('"Jurisdiction"');
    expect(csv).toContain('"Yes"');
  });
});
