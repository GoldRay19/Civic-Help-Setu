import { describe, it, expect } from 'vitest';
import {
  buildCorrectionDraft,
  buildLocalSummaryText,
  detectChangedRules,
  detectOverlappingSchemes,
  evaluateSourceFreshness,
  filterSources,
  resolveNavigatorGuidance,
  summarizeSourceHealth,
} from './engine.js';
import { NAVIGATOR_META, OFFICIAL_SOURCES } from './catalog.js';

describe('disasterReliefCampNavigator engine', () => {
  it('always returns entitlementDetermination as not_determined', () => {
    const res = resolveNavigatorGuidance({
      jurisdictionId: 'odisha',
      pathwayIds: ['camp_registration', 'compensation'],
    });
    expect(res.entitlementDetermination).toBe('not_determined');
    expect(res.status).toBe('ready');
    expect(res.confirmedDocuments.length).toBeGreaterThan(0);
    expect(res.unconfirmedDocuments.length).toBeGreaterThan(0);
  });

  it('returns empty state when no pathways are selected', () => {
    const res = resolveNavigatorGuidance({
      jurisdictionId: 'kerala',
      pathwayIds: [],
    });
    expect(res.status).toBe('empty');
    expect(res.confirmedDocuments).toEqual([]);
    expect(res.stages).toEqual([]);
    expect(res.entitlementDetermination).toBe('not_determined');
  });

  it('promotes sources older than 180 days from verified to stale', () => {
    const delhiSource = OFFICIAL_SOURCES.find((src) => src.id === 'src-delhi-dm');
    const freshness = evaluateSourceFreshness(delhiSource, '2026-12-30', 180);
    expect(freshness.status).toBe('stale');
    expect(freshness.ageDays).toBeGreaterThan(180);
  });

  it('detects superseded, stale, and conflicting rules by jurisdiction', () => {
    const upChanges = detectChangedRules('uttar_pradesh');
    expect(upChanges.some((c) => c.changeType === 'superseded_source')).toBe(true);

    const delhiChanges = detectChangedRules('delhi');
    expect(delhiChanges.some((c) => c.changeType === 'stale_verification')).toBe(true);

    const mhChanges = detectChangedRules('maharashtra');
    expect(mhChanges.some((c) => c.changeType === 'jurisdiction_conflict')).toBe(true);

    const upGuidance = resolveNavigatorGuidance({
      jurisdictionId: 'uttar_pradesh',
      pathwayIds: ['camp_registration'],
    });
    expect(upGuidance.status).toBe('stale');
  });

  it('flags overlapping schemes across relief pathways and external aid', () => {
    const overlaps = detectOverlappingSchemes(
      ['camp_registration', 'temporary_assistance', 'compensation', 'rehabilitation'],
      { includeExternalAid: true },
    );
    const ids = overlaps.map((o) => o.id);
    expect(ids).toContain('ovl-camp-temp');
    expect(ids).toContain('ovl-temp-comp');
    expect(ids).toContain('ovl-comp-rehab');
    expect(ids).toContain('ovl-external-aid');
    expect(ids).toContain('ovl-temp-rehab');
  });

  it('withholds confirmed documents when jurisdiction source is unavailable', () => {
    const res = resolveNavigatorGuidance({
      jurisdictionId: 'other_state_ut',
      pathwayIds: ['camp_registration', 'compensation'],
    });
    expect(res.status).toBe('unavailable');
    expect(res.confirmedDocuments).toEqual([]);
    expect(res.unconfirmedDocuments.length).toBeGreaterThan(0);
  });

  it('filters sources accurately and supports empty results', () => {
    const staleOnly = filterSources(OFFICIAL_SOURCES, { freshness: 'stale' });
    expect(staleOnly.some((s) => s.id === 'src-delhi-dm')).toBe(true);

    const none = filterSources(OFFICIAL_SOURCES, { query: 'zz-no-such-portal-999' });
    expect(none).toEqual([]);

    const health = summarizeSourceHealth(OFFICIAL_SOURCES, NAVIGATOR_META.referenceDate);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.stale).toBeGreaterThanOrEqual(1);
    expect(health.superseded).toBeGreaterThanOrEqual(1);
    expect(health.conflict).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
  });

  it('redacts sensitive identifiers in local summary text and correction drafts', () => {
    const guidance = resolveNavigatorGuidance({
      jurisdictionId: 'uttar_pradesh',
      pathwayIds: ['temporary_assistance', 'compensation'],
    });
    const text = buildLocalSummaryText(
      guidance,
      'Aadhaar 2345 6789 0123 IFSC SBIN0001234 mail test@example.com',
    );
    expect(text).not.toContain('2345 6789 0123');
    expect(text).not.toContain('SBIN0001234');
    expect(text).not.toContain('test@example.com');
    expect(text).toContain('does not register anyone in a camp');

    const bad = buildCorrectionDraft({
      category: 'changed_rule',
      jurisdiction: 'UP',
      officialUrl: 'http://example.com/bad',
      summary: 'short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.officialUrl).toBeTruthy();
    expect(bad.errors.summary).toBeTruthy();

    const good = buildCorrectionDraft({
      category: 'changed_rule',
      jurisdiction: 'Uttar Pradesh',
      officialUrl: 'https://rahat.up.gov.in/',
      summary: 'Circular updated on portal; contact user@example.com IFSC HDFC0004321.',
    });
    expect(good.valid).toBe(true);
    expect(good.draft.submitted).toBe(false);
    expect(good.draft.summary).not.toContain('user@example.com');
    expect(good.draft.summary).not.toContain('HDFC0004321');
  });
});
