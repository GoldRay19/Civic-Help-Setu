import { describe, expect, it } from 'vitest';
import { complaint, indicators, observation } from './log.js';
import { referral, sources } from './sources.js';

const today = '2026-12-26';
const sample = { date: today, area: 'DL', locality: 'Example District', indicator: 'wheels', result: 'unseen' };

describe('private observations', () => {
  it.each(Object.keys(indicators))('describes visibility without alleging a violation for %s', indicator => {
    const entry = observation({ ...sample, indicator, name: 'Private', gps: 'private' }, [], today);
    expect(entry).not.toHaveProperty('name');
    expect(entry).not.toHaveProperty('gps');
    const text = complaint(entry, today);
    expect(text).toContain('Not visible from my viewpoint');
    expect(text).toContain('I cannot establish');
    expect(text).not.toContain(sample.locality);
    expect(text).not.toContain('Private person');
    expect(text).toContain('Observation month · 2026-12');
    expect(text).toContain(sources.delhiRoute.url);
    expect(complaint(entry, today, true)).toContain('Example District · 2026-12-26');
  });

  it('rejects duplicates while preserving different controls, observations and dates', () => {
    const add = patch => observation({ ...sample, ...patch }, [sample], today);
    expect(() => add({ locality: '  example   DISTRICT  ' })).toThrow(/Already logged/);
    expect(add({ result: 'seen' }).result).toBe('seen');
    expect(add({ date: '2024-02-29' }).date).toBe('2024-02-29');
    expect(add({ indicator: 'material' }).indicator).toBe('material');
  });

  const invalid = [
    { area: '__proto__' }, { date: '2025-02-29' }, { date: '2026-12-27' }, { indicator: 'offender' },
    { result: 'illegal' }, { locality: 'Flat 21' }, { locality: 'Main Street' }, { locality: '1234 1234 1234' },
    { locality: 'test@example.org' }, { locality: '28.328, 77.12' }, { locality: '<b>Area</b>' },
  ];
  it.each(invalid)('rejects invalid or unsafe data %j', patch => {
    expect(() => observation({ ...sample, ...patch }, [], today)).toThrow();
  });
});

describe('source-aware authority selection', () => {
  it('routes Greater Mumbai separately and makes no guess for an uncertain boundary', () => {
    const bmc = referral('MH', today, today);
    expect(bmc.recipient).toContain('BMC');
    expect(bmc.references.every(r => r.area === 'MH')).toBe(true);
    expect(referral('OTHER', today, today).recipient).toBeNull();
    const draft = complaint({ ...sample, area: 'OTHER' }, today);
    expect(draft).toContain('Recipient unconfirmed');
    expect(draft).not.toContain('Green Delhi');
  });

  it('checks the observation date even if a newer direction is now in effect', () => {
    const status = day => referral('DL', day, '2027-02-01').references.find(r => r.id === 'direction');
    expect(status('2027-01-31').warning).toContain('Not in effect');
    expect(status('2027-01-31').usable).toBe(false);
    expect(status('2027-02-01').usable).toBe(true);
  });

  const failures = [
    null, { available: false }, { url: 'https://example.gov.in/' }, { area: 'MH' },
    { recipient: 'Changed office' }, { lastChecked: 'invalid' }, { lastChecked: '2026-12-27' },
    { revokedDate: today },
  ];
  it.each(failures)('withholds an unavailable or changed referral %j', change => {
    const records = { ...sources, delhiRoute: change && { ...sources.delhiRoute, ...change } };
    const route = referral('DL', today, today, records);
    expect(route.recipient).toBeNull();
    expect(route.references[0].warning).toBeTruthy();
    expect(complaint(sample, today, false, records)).toContain('Recipient unconfirmed');
  });

  it('suppresses stale routing after the review window and keeps dated references', () => {
    expect(referral('DL', today, '2027-02-09').recipient).toContain('Green Delhi');
    const draft = complaint(sample, '2027-02-10');
    expect(draft).toContain('Recipient unconfirmed');
    expect(draft).toContain('Last checked 46 days ago');
    expect(draft).toContain(sources.delhiRoute.url);
  });
});
