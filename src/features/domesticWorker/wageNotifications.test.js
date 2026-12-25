import { describe, expect, it } from 'vitest';
import {
  BOARD_SOURCE_REVIEW_DAYS,
  CENTRAL_WORKER_SOURCES,
  WAGE_NOTIFICATION_SOURCES,
  WAGE_SOURCE_REVIEW_DAYS,
  isOfficialSourceUrl,
  sourceFreshness,
  wageSourcesForState,
} from './wageNotifications';

describe('domestic-worker wage source provenance', () => {
  it('keeps Delhi notice dates and domestic-work coverage explicitly unconfirmed', () => {
    const source = wageSourcesForState('DL').find((record) => record.id.startsWith('dl-'));
    expect(source).toMatchObject({
      authority: 'Labour Commissioner, Government of NCT of Delhi',
      publicationDate: '2025-04-15',
      effectiveFrom: '2025-04-01',
      applicability: 'unconfirmed-for-domestic-work',
      lastVerified: '2026-12-25',
    });
    expect(source.url).toBe('https://labour.delhi.gov.in/labour/current-minimum-wage-rate');
    expect(source.note).toMatch(/does not confirm domestic-work coverage/i);
    expect(JSON.stringify(source)).not.toMatch(/₹|\b(?:\d{2,6})\s*(?:rupees|per day|per month)/i);
  });

  it('does not infer a state record for an unsupported or unknown location', () => {
    expect(wageSourcesForState('IN')).toEqual(CENTRAL_WORKER_SOURCES);
    expect(wageSourcesForState('KA')).toEqual(CENTRAL_WORKER_SOURCES);
    expect(wageSourcesForState('')).toEqual(CENTRAL_WORKER_SOURCES);
  });

  it('separates historical Maharashtra board references from current individual decisions', () => {
    const sources = wageSourcesForState('MH').filter((source) => source.scope === 'state');
    expect(sources).toHaveLength(1);
    expect(sources.every((source) => source.jurisdiction.state === 'MH')).toBe(true);
    expect(sources.map((source) => source.applicability)).toEqual(['board-history-only']);
    expect(sources.every((source) => source.url.startsWith('https://labour.maharashtra.gov.in/'))).toBe(true);
  });

  it('marks sources stale at the configured boundary and rejects bad verification dates', () => {
    const source = WAGE_NOTIFICATION_SOURCES[0];
    expect(sourceFreshness(source, '2027-01-23')).toBe('checked');
    expect(sourceFreshness(source, '2027-01-24')).toBe('stale');
    expect(sourceFreshness({ ...source, lastVerified: 'not-a-date' }, '2026-12-25')).toBe('unverified');
    expect(sourceFreshness(source, '2026-12-24')).toBe('unverified');
    expect(source.reviewDays).toBe(WAGE_SOURCE_REVIEW_DAYS);
    expect(WAGE_SOURCE_REVIEW_DAYS).toBe(30);
    expect(BOARD_SOURCE_REVIEW_DAYS).toBe(90);
  });

  it('accepts only HTTPS links on the explicitly allowlisted official domains', () => {
    expect(isOfficialSourceUrl(WAGE_NOTIFICATION_SOURCES[0].url)).toBe(true);
    expect(isOfficialSourceUrl(CENTRAL_WORKER_SOURCES[0].url)).toBe(true);
    expect(isOfficialSourceUrl('http://labour.delhi.gov.in/example')).toBe(false);
    expect(isOfficialSourceUrl('https://example.org/notice')).toBe(false);
    expect(isOfficialSourceUrl('https://user:secret@labour.delhi.gov.in/notice')).toBe(false);
    expect(isOfficialSourceUrl('not a url')).toBe(false);
  });
});
