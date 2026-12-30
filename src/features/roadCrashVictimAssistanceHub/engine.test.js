import { describe, expect, it } from 'vitest';
import { HUB_META, OFFICIAL_SOURCES } from './catalog.js';
import {
  assessSourceRecord,
  buildRedactedObservationSummary,
  filterGuidanceByAudience,
  filterSources,
  getJurisdictionSummary,
  hasRedactedTokens,
  parseIsoDateUtc,
  redactSensitiveNote,
  safeHelplineHref,
  safeOfficialHttpsUrl,
  summarizeSourceHealth,
} from './engine.js';

describe('roadCrashVictimAssistanceHub engine', () => {
  it('enforces strict HTTPS URLs and valid tel: helpline links', () => {
    expect(safeOfficialHttpsUrl('https://112.gov.in/')).toBe('https://112.gov.in/');
    expect(safeOfficialHttpsUrl('http://112.gov.in/')).toBe('');
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialHttpsUrl('https://user:pass@example.gov.in/')).toBe('');
    expect(safeHelplineHref('112')).toBe('tel:112');
    expect(safeHelplineHref('1033')).toBe('tel:1033');
    expect(safeHelplineHref('abc')).toBe('');
  });

  it('parses UTC dates strictly and flags stale, conflicting, and unavailable sources', () => {
    expect(parseIsoDateUtc('2026-02-30')).toBeNull();
    expect(parseIsoDateUtc('2026-12-30')).not.toBeNull();

    const verified = OFFICIAL_SOURCES.find((s) => s.id === 'src-erss-112');
    const stale = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-up-stale');
    const conflicting = OFFICIAL_SOURCES.find((s) => s.id === 'src-sc-sec166-limitation');
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-rj-unavailable');

    expect(assessSourceRecord(verified, HUB_META.referenceDate).status).toBe('verified');
    expect(assessSourceRecord(stale, HUB_META.referenceDate).status).toBe('stale');
    expect(assessSourceRecord(conflicting, HUB_META.referenceDate).status).toBe('conflicting');
    const unavailResult = assessSourceRecord(unavailable, HUB_META.referenceDate);
    expect(unavailResult.status).toBe('unavailable');
    expect(unavailResult.isAccessible).toBe(false);
    expect(unavailResult.safeUrl).toBe('');

    expect(assessSourceRecord(verified, '2028-01-01').isStale).toBe(true);
    expect(assessSourceRecord(null, HUB_META.referenceDate).status).toBe('unavailable');
    expect(
      assessSourceRecord({ ...verified, url: 'http://insecure.gov.in/' }, HUB_META.referenceDate)
        .status,
    ).toBe('unavailable');
  });

  it('returns fallback Pan-India channels for stale (UP) and unavailable (RJ) jurisdictions', () => {
    const mh = getJurisdictionSummary('MH');
    expect(mh.overallState).toBe('verified');
    expect(mh.fallbackSources).toHaveLength(0);

    const up = getJurisdictionSummary('UP');
    expect(up.overallState).toBe('stale');
    expect(up.hasStale).toBe(true);
    expect(up.fallbackSources.length).toBeGreaterThanOrEqual(2);

    const rj = getJurisdictionSummary('RJ');
    expect(rj.overallState).toBe('unavailable');
    expect(rj.hasUnavailable).toBe(true);
    expect(rj.fallbackSources.length).toBeGreaterThanOrEqual(2);

    const unknown = getJurisdictionSummary('ZZ');
    expect(unknown.jurisdiction.code).toBe('ALL');
  });

  it('filters sources by jurisdiction, status, category, and search query', () => {
    expect(filterSources({ statusFilter: 'unavailable' })).toHaveLength(1);
    expect(filterSources({ statusFilter: 'stale' }).length).toBeGreaterThanOrEqual(2);
    expect(filterSources({ query: 'zzz-does-not-exist' })).toHaveLength(0);
    expect(filterSources({ jurisdictionCode: 'MH', categoryFilter: 'state_portal' })).toHaveLength(
      1,
    );

    const health = summarizeSourceHealth(OFFICIAL_SOURCES, HUB_META.referenceDate);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.verified).toBeGreaterThan(0);
    expect(health.stale).toBeGreaterThan(0);
    expect(health.conflicting).toBeGreaterThan(0);
    expect(health.unavailable).toBeGreaterThan(0);
  });

  it('filters guidance by audience cleanly', () => {
    const items = [
      { id: 'a', audiences: ['witness'] },
      { id: 'b', audiences: ['family'] },
      { id: 'c', audiences: ['witness', 'family'] },
    ];
    expect(filterGuidanceByAudience(items, 'witness').map((i) => i.id)).toEqual(['a', 'c']);
    expect(filterGuidanceByAudience(items, 'family').map((i) => i.id)).toEqual(['b', 'c']);
  });

  it('redacts personal data, plates, DL numbers, case IDs, and HTML tags in local notes', () => {
    const raw =
      'Call 9876543210, plate MH 12 AB 1234, FIR no: 123/2026, user@example.com <script>alert(1)</script>';
    expect(hasRedactedTokens(raw)).toBe(true);
    const clean = redactSensitiveNote(raw);
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('MH 12 AB 1234');
    expect(clean).not.toContain('123/2026');
    expect(clean).not.toContain('user@example.com');
    expect(clean).not.toContain('<script>');

    const summary = buildRedactedObservationSummary({
      audience: 'witness',
      jurisdictionCode: 'KA',
      roadType: 'National Highway',
      generalLocation: 'Near toll plaza landmark',
      timeWindow: 'Around 10:00 AM',
      note: 'Witness plate KA-01-MN-4321 phone 9876543210',
    });
    expect(summary).toContain('LOCAL DRAFT — NOT SUBMITTED');
    expect(summary).toContain('Karnataka');
    expect(summary).not.toContain('KA-01-MN-4321');
    expect(summary).not.toContain('9876543210');
  });
});
