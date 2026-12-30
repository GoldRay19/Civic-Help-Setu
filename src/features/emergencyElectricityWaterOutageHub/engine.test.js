import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  RECORD_CLASSES,
  SAMPLE_DATA_FEEDS,
  SAMPLE_DISRUPTION_NOTICES,
} from './catalog.js';
import {
  analyzeNotices,
  buildOfflineSummary,
  detectConflictingEtas,
  detectDuplicateIncidents,
  detectMissingFeeds,
  evaluateFreshness,
  evaluateSourceFreshness,
  filterNotices,
  separateVerifiedAndUnverified,
  validateImpactReport,
} from './engine.js';

const REF = '2026-12-30T11:00:00Z';

describe('emergencyElectricityWaterOutageHub engine', () => {
  it('separates confirmed official estimates from unverified observations and downgrades missing URLs', () => {
    const custom = [
      ...SAMPLE_DISRUPTION_NOTICES,
      {
        id: 'ntc-no-url',
        utility: 'water',
        recordClass: RECORD_CLASSES.CONFIRMED_OFFICIAL,
        locality: 'Central Ward',
        title: 'Claimed official without link',
        sourceUrl: 'javascript:alert(1)',
      },
    ];
    const { confirmedOfficial, unverifiedObservations } = separateVerifiedAndUnverified(custom);
    expect(confirmedOfficial.every((n) => n.sourceUrl.startsWith('https://'))).toBe(true);
    expect(unverifiedObservations.some((n) => n.id === 'ntc-no-url')).toBe(true);
    expect(unverifiedObservations.some((n) => n.id === 'ntc-dl-elec-103')).toBe(true);
  });

  it('filters notices by locality search, jurisdiction, utility, and record class', () => {
    expect(filterNotices(SAMPLE_DISRUPTION_NOTICES, { search: 'Okhla' })).toHaveLength(2);
    expect(filterNotices(SAMPLE_DISRUPTION_NOTICES, { utility: 'water' })).toHaveLength(2);
    expect(
      filterNotices(SAMPLE_DISRUPTION_NOTICES, { jurisdiction: 'Uttar Pradesh (IN-UP)' })
    ).toHaveLength(1);
    expect(
      filterNotices(SAMPLE_DISRUPTION_NOTICES, {
        utility: 'electricity',
        recordClass: RECORD_CLASSES.UNVERIFIED_OBSERVATION,
      })
    ).toHaveLength(1);
  });

  it('detects duplicate incidents sharing locality, utility, and corridor or time window', () => {
    const { duplicateGroups, duplicateGroupByNoticeId } = detectDuplicateIncidents(
      SAMPLE_DISRUPTION_NOTICES
    );
    expect(duplicateGroups.length).toBeGreaterThanOrEqual(2);
    const elecGroup = duplicateGroups.find((g) => g.utility === 'electricity');
    expect(elecGroup).toBeDefined();
    expect(elecGroup.noticeIds).toContain('ntc-dl-elec-101');
    expect(elecGroup.noticeIds).toContain('ntc-dl-elec-102');
    expect(elecGroup.hasOfficialAndUnverified).toBe(true);
    expect(duplicateGroupByNoticeId['ntc-dl-elec-101'].groupId).toBe(elecGroup.groupId);
  });

  it('detects conflicting ETAs and restored-vs-active status disagreements', () => {
    const { conflictGroups } = detectConflictingEtas(SAMPLE_DISRUPTION_NOTICES);
    const elecConflict = conflictGroups.find((g) => g.utility === 'electricity');
    expect(elecConflict).toBeDefined();
    expect(elecConflict.etaSpreadHours).toBe(4.5);
    expect(elecConflict.reasons.some((r) => r.includes('4.5 hours'))).toBe(true);

    const waterConflict = conflictGroups.find((g) => g.utility === 'water');
    expect(waterConflict).toBeDefined();
    expect(waterConflict.reasons.some((r) => r.includes('restored'))).toBe(true);
  });

  it('does not flag ETA conflict when estimates agree within threshold', () => {
    const aligned = [
      {
        id: 'a',
        utility: 'electricity',
        locality: 'West Zone',
        status: 'active',
        etaAt: '2026-12-30T14:00:00Z',
      },
      {
        id: 'b',
        utility: 'electricity',
        locality: 'West Zone',
        status: 'active',
        etaAt: '2026-12-30T15:30:00Z',
      },
    ];
    expect(detectConflictingEtas(aligned).conflictGroups).toHaveLength(0);
  });

  it('detects unavailable, missing-URL, missing-timestamp, and stale data feeds', () => {
    const health = detectMissingFeeds(SAMPLE_DATA_FEEDS, REF, 24);
    expect(health.unavailableFeeds.map((f) => f.id)).toEqual(
      expect.arrayContaining(['feed-ka-water', 'feed-mh-water'])
    );
    expect(health.staleFeeds.map((f) => f.id)).toContain('feed-up-elec');
    expect(health.healthyFeeds.map((f) => f.id)).toEqual(
      expect.arrayContaining(['feed-dl-elec', 'feed-dl-water'])
    );
  });

  it('evaluates notice and source freshness accurately', () => {
    expect(evaluateFreshness('2026-12-30T10:00:00Z', REF, 24).status).toBe('fresh');
    expect(evaluateFreshness('2026-12-28T06:00:00Z', REF, 24).status).toBe('stale');
    expect(evaluateFreshness(null, REF, 24).status).toBe('missing');
    expect(evaluateSourceFreshness('2025-02-01', REF, 90).status).toBe('stale');
    expect(evaluateSourceFreshness('2026-11-25', REF, 90).status).toBe('verified');
  });

  it('validates impact reports, rejects sensitive disclosures, and warns on duplicates', () => {
    const blocked = validateImpactReport(
      {
        utility: 'electricity',
        jurisdiction: 'Delhi (IN-DL)',
        locality: 'Mayur Vihar Phase 1',
        impactCategory: 'complete_outage',
        scope: 'neighbourhood',
        observedAt: '2026-12-30T10:00',
        notes: 'Household needs dialysis machine and elderly living alone.',
      },
      SAMPLE_DISRUPTION_NOTICES
    );
    expect(blocked.valid).toBe(false);
    expect(blocked.privacyCheck.hasBlockedData).toBe(true);
    expect(blocked.privacyCheck.categories).toEqual(
      expect.arrayContaining(['health', 'vulnerability'])
    );

    const clean = validateImpactReport(
      {
        utility: 'electricity',
        jurisdiction: 'Delhi (IN-DL)',
        locality: 'Mayur Vihar Phase 1',
        impactCategory: 'complete_outage',
        scope: 'neighbourhood',
        observedAt: '2026-12-30T10:00',
        notes: 'Streetlights and feeder supply off since 10:00.',
      },
      SAMPLE_DISRUPTION_NOTICES
    );
    expect(clean.valid).toBe(true);
    expect(clean.sanitizedReport.recordClass).toBe(RECORD_CLASSES.UNVERIFIED_OBSERVATION);
    expect(clean.possibleDuplicates.length).toBeGreaterThanOrEqual(1);
  });

  it('builds plain-text offline summary separating confirmed and unverified records and listing flags', () => {
    const analysis = analyzeNotices(SAMPLE_DISRUPTION_NOTICES, SAMPLE_DATA_FEEDS, {}, { referenceIso: REF });
    const text = buildOfflineSummary({
      analysis,
      sources: OFFICIAL_SOURCES,
      referenceIso: REF,
      filters: {},
    });
    expect(text).toContain('CONFIRMED OFFICIAL ESTIMATES (4)');
    expect(text).toContain('UNVERIFIED OBSERVATIONS (2)');
    expect(text).toContain('Duplicate incident groups:');
    expect(text).toContain('Conflicting ETA groups:');
    expect(text).toContain('Unavailable or missing feeds: 2');
    expect(text).toContain('https://delhijalboard.delhi.gov.in');
  });
});
