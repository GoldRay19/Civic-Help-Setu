import { describe, expect, it } from 'vitest';
import { DATA_FEEDS, HUB_META, OFFICIAL_SOURCES, SAMPLE_NOTICES } from './catalog.js';
import {
  buildHubView,
  buildOfflineSummaryText,
  detectConflictingEtas,
  detectDuplicateNotices,
  evaluateNoticeFreshness,
  summarizeFeedHealth,
} from './engine.js';

const NOW_MS = Date.parse(HUB_META.referenceAsOf);

describe('emergencyElectricityWaterOutageImpactHub engine', () => {
  it('detects duplicate notices sharing a reference code without deleting them', () => {
    const { annotated, duplicateGroups } = detectDuplicateNotices(SAMPLE_NOTICES);
    expect(annotated.length).toBe(SAMPLE_NOTICES.length);

    const dupNotice = annotated.find((item) => item.id === 'ntc-dl-elec-01-dup');
    expect(dupNotice.isDuplicate).toBe(true);
    expect(dupNotice.duplicateOfId).toBe('ntc-dl-elec-01');
    expect(dupNotice.duplicateReason).toContain('DL-PWR-2026-410');

    const refGroup = duplicateGroups.find((g) => g.canonicalId === 'ntc-dl-elec-01');
    expect(refGroup.duplicateIds).toContain('ntc-dl-elec-01-dup');
  });

  it('groups overlapping unverified observations for the same utility and locality within 45 minutes', () => {
    const { annotated, duplicateGroups } = detectDuplicateNotices(SAMPLE_NOTICES);
    const dupObs = annotated.find((item) => item.id === 'obs-dl-water-02');
    expect(dupObs.isDuplicate).toBe(true);
    expect(dupObs.duplicateOfId).toBe('obs-dl-water-01');

    const obsGroup = duplicateGroups.find((g) => g.canonicalId === 'obs-dl-water-01');
    expect(obsGroup.duplicateIds).toEqual(['obs-dl-water-02']);
  });

  it('does not group unreferenced observations outside the 45-minute duplicate window', () => {
    const records = [
      {
        id: 'obs-a',
        utility: 'water',
        jurisdictionId: 'IN-DL',
        locality: 'Rohini Sector 7',
        verificationStatus: 'unverified',
        issuedAt: '2026-12-30T07:00:00Z',
      },
      {
        id: 'obs-b',
        utility: 'water',
        jurisdictionId: 'IN-DL',
        locality: 'Rohini Sector 7',
        verificationStatus: 'unverified',
        issuedAt: '2026-12-30T09:00:00Z',
      },
    ];
    const { annotated, duplicateGroups } = detectDuplicateNotices(records);
    expect(duplicateGroups).toHaveLength(0);
    expect(annotated.every((item) => !item.isDuplicate)).toBe(true);
  });

  it('detects conflicting confirmed ETAs and excludes unverified rumour ETAs', () => {
    const { annotated } = detectDuplicateNotices(SAMPLE_NOTICES);
    const conflicts = detectConflictingEtas(annotated);

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].utility).toBe('electricity');
    expect(conflicts[0].locality).toBe('Central Delhi · Karol Bagh Corridor');
    expect(conflicts[0].noticeIds).toEqual(['ntc-dl-elec-01', 'ntc-dl-elec-02']);
    expect(conflicts[0].etaValues.join(' ')).toContain('14:00');
    expect(conflicts[0].etaValues.join(' ')).toContain('17:30');
    expect(conflicts[0].etaValues.join(' ')).not.toContain('20:00');
  });

  it('flags missing, unavailable, and stale data feeds and stale official sources', () => {
    const health = summarizeFeedHealth(DATA_FEEDS, OFFICIAL_SOURCES, { nowMs: NOW_MS });

    expect(health.hasMissingOrUnavailableFeeds).toBe(true);
    expect(health.unavailableFeedCount).toBe(2);
    expect(health.unavailableFeeds.map((f) => f.feedId)).toEqual(
      expect.arrayContaining(['feed-mh-water', 'feed-up-elec'])
    );
    expect(health.hasStaleData).toBe(true);
    expect(health.staleFeedCount).toBe(1);
    expect(health.staleSourceCount).toBe(1);
  });

  it('evaluates notice freshness and flags missing or old timestamps as stale', () => {
    expect(evaluateNoticeFreshness('2026-12-30T08:00:00Z', 6, NOW_MS)).toEqual({
      isStale: false,
      ageHours: 2,
      status: 'current',
    });
    expect(evaluateNoticeFreshness('2026-12-29T18:00:00Z', 6, NOW_MS)).toEqual({
      isStale: true,
      ageHours: 16,
      status: 'stale',
    });
    expect(evaluateNoticeFreshness(null, 6, NOW_MS).status).toBe('unknown');
  });

  it('separates confirmed estimates from unverified observations and respects locality filters', () => {
    const view = buildHubView(
      SAMPLE_NOTICES,
      DATA_FEEDS,
      OFFICIAL_SOURCES,
      {
        jurisdictionId: 'IN-DL',
        locality: 'Central Delhi · Karol Bagh Corridor',
        utility: 'electricity',
      },
      { nowMs: NOW_MS }
    );

    expect(view.confirmedNotices.every((n) => n.verificationStatus === 'confirmed')).toBe(true);
    expect(view.unverifiedObservations.every((n) => n.verificationStatus === 'unverified')).toBe(true);
    expect(view.confirmedNotices.map((n) => n.id)).toEqual(
      expect.arrayContaining(['ntc-dl-elec-01', 'ntc-dl-elec-01-dup', 'ntc-dl-elec-02'])
    );
    expect(view.unverifiedObservations.map((n) => n.id)).toEqual(['obs-dl-elec-01']);
    expect(view.etaConflicts).toHaveLength(1);
  });

  it('builds a safe offline plain-text summary containing conflicts, unavailable feeds, and redacted drafts', () => {
    const view = buildHubView(SAMPLE_NOTICES, DATA_FEEDS, OFFICIAL_SOURCES, {}, { nowMs: NOW_MS });
    const text = buildOfflineSummaryText({
      jurisdictionLabel: 'All indexed jurisdictions',
      utilityLabel: 'Electricity & Water',
      localityLabel: 'All localities',
      hubView: view,
      localReports: [
        {
          utility: 'water',
          locality: 'Rohini Sector 7',
          impactScope: 'multiple_blocks',
          summary: 'Call 9876543210; oxygen concentrator needed at Flat 12',
        },
      ],
    });

    expect(text).toContain('CONFIRMED ESTIMATES & ANNOUNCEMENTS');
    expect(text).toContain('CONFLICTING ETAS (1)');
    expect(text).toContain('UNAVAILABLE / MISSING FEEDS (2)');
    expect(text).toContain('UNVERIFIED OBSERVATIONS');
    expect(text).toContain('Immediate life-safety emergency: 112');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('oxygen concentrator');
    expect(text).toContain('[REDACTED_PHONE]');
    expect(text).toContain('[REDACTED_HEALTH_DETAIL]');
  });
});
