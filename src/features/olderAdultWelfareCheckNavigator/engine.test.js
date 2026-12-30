import { describe, expect, it } from 'vitest';
import { OFFICIAL_CHANNELS } from './catalog.js';
import {
  buildPrintableCardData,
  buildSpeechSummary,
  detectSensitiveOrMedicalInput,
  evaluateFreshness,
  filterChannels,
  isAllowedOfficialUrl,
  routeSituation,
  summarizeChannels,
} from './engine.js';

describe('isAllowedOfficialUrl', () => {
  it('accepts official HTTPS .gov.in and .nic.in domains', () => {
    expect(isAllowedOfficialUrl('https://112.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://elderline.dosje.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://nsap.nic.in/')).toBe(true);
  });

  it('rejects spoofed, insecure, credentialed, IP, and shortener URLs', () => {
    expect(isAllowedOfficialUrl('http://112.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://gov.in.evil.example/')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@112.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://127.0.0.1/')).toBe(false);
    expect(isAllowedOfficialUrl('https://bit.ly/fake')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('detectSensitiveOrMedicalInput', () => {
  it('allows safe channel search queries', () => {
    expect(detectSensitiveOrMedicalInput('Elderline legal aid')).toEqual({
      hasWarning: false,
      findings: [],
    });
  });

  it('flags medical details, residential addresses, phone numbers, and status posts', () => {
    expect(detectSensitiveOrMedicalInput('diabetes medication needed').hasWarning).toBe(true);
    expect(detectSensitiveOrMedicalInput('Flat No 402 MG Road').hasWarning).toBe(true);
    expect(detectSensitiveOrMedicalInput('call 9876543210').hasWarning).toBe(true);
    expect(detectSensitiveOrMedicalInput('senior name: Asha').hasWarning).toBe(true);
  });
});

describe('evaluateFreshness & stale contacts', () => {
  it('marks records current, stale, unavailable, and unverified accurately', () => {
    const erss = OFFICIAL_CHANNELS.find((entry) => entry.id === 'erss-112');
    const staleEntry = OFFICIAL_CHANNELS.find((entry) => entry.id === 'mha-ndm-portal');
    const unavailableEntry = OFFICIAL_CHANNELS.find(
      (entry) => entry.id === 'district-social-welfare-feed',
    );

    expect(evaluateFreshness(erss, '2026-12-30').status).toBe('current');
    expect(evaluateFreshness(staleEntry, '2026-12-30').status).toBe('stale');
    expect(evaluateFreshness(staleEntry, '2026-12-30').needsVerification).toBe(true);
    expect(evaluateFreshness(unavailableEntry, '2026-12-30').status).toBe('unavailable');
    expect(
      evaluateFreshness(
        {
          id: 'bad',
          sourceStatus: 'verified',
          sourceUrl: 'https://example.com/',
          lastVerifiedDate: '2026-12-30',
        },
        '2026-12-30',
      ).status,
    ).toBe('unverified');
  });

  it('summarizes channel statuses including stale and unavailable records', () => {
    const summary = summarizeChannels(OFFICIAL_CHANNELS, '2026-12-30');
    expect(summary.total).toBe(OFFICIAL_CHANNELS.length);
    expect(summary.stale).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
  });
});

describe('routeSituation', () => {
  it('routes urgent danger to 112 first without promising a welfare visit', () => {
    const result = routeSituation({
      urgency: 'urgent_danger',
      locationTier: 'district',
      situationType: 'immediate_safety',
      asOfDate: '2026-12-30',
    });
    expect(result.mode).toBe('urgent');
    expect(result.recommendedChannels[0].id).toBe('erss-112');
    expect(result.promisesWelfareVisit).toBe(false);
    expect(result.collectsMedicalDetails).toBe(false);
    expect(result.publishesPersonalStatus).toBe(false);
  });

  it('distinguishes routine support from urgent dispatch and flags unavailable local sources', () => {
    const result = routeSituation({
      urgency: 'routine_support',
      locationTier: 'district',
      situationType: 'local_office_lookup',
      asOfDate: '2026-12-30',
    });
    expect(result.mode).toBe('routine');
    expect(result.recommendedChannels.some((entry) => entry.id === 'erss-112')).toBe(false);
    expect(
      result.recommendedChannels.some((entry) => entry.id === 'district-social-welfare-feed'),
    ).toBe(true);
    expect(result.warnings.some((w) => w.includes('unavailable'))).toBe(true);
  });

  it('flags stale matched sources when routing crisis isolation', () => {
    const result = routeSituation({
      urgency: 'unclear_no_contact',
      locationTier: 'district',
      situationType: 'crisis_isolation',
      asOfDate: '2026-12-30',
    });
    expect(result.warnings.some((w) => w.includes('review cycle'))).toBe(true);
    expect(result.recommendedChannels.some((entry) => entry.id === 'erss-112')).toBe(true);
    expect(result.recommendedChannels.some((entry) => entry.id === 'elderline-14567')).toBe(true);
  });
});

describe('filterChannels, speech summary, and printable cards', () => {
  it('returns empty results when no channels match search query', () => {
    const empty = filterChannels(OFFICIAL_CHANNELS, {
      query: 'nonexistent-xyz-contact',
      asOfDate: '2026-12-30',
    });
    expect(empty).toHaveLength(0);
  });

  it('filters specifically to stale contacts', () => {
    const stale = filterChannels(OFFICIAL_CHANNELS, {
      freshnessFilter: 'stale',
      asOfDate: '2026-12-30',
    });
    expect(stale.length).toBeGreaterThanOrEqual(1);
    expect(stale.every((entry) => entry.freshness.status === 'stale')).toBe(true);
  });

  it('builds plain-language speech summary without promising a welfare visit', () => {
    const route = routeSituation({
      urgency: 'unclear_no_contact',
      situationType: 'crisis_isolation',
      asOfDate: '2026-12-30',
    });
    const script = buildSpeechSummary(route);
    expect(script).toContain('1-1-2');
    expect(script).toContain('1-4-5-6-7');
    expect(script).toContain('does not collect medical details');
    expect(script).toContain('promise a welfare visit');
  });

  it('builds printable contact cards with paper-only blank slots', () => {
    const printable = buildPrintableCardData(OFFICIAL_CHANNELS, 'all', '2026-12-30');
    expect(printable.officialCards.some((card) => card.id === 'erss-112')).toBe(true);
    expect(printable.officialCards.some((card) => card.id === 'elderline-14567')).toBe(true);
    expect(printable.blankSlots.length).toBeGreaterThanOrEqual(4);
    expect(printable.privacyNotice).toContain('paper');
  });
});
