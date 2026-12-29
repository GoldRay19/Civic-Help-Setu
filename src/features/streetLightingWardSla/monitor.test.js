import { describe, expect, it } from 'vitest';
import { areas } from './catalog.js';
import { blank, cells, evidence, getGuidance, instant, istTime, kinds, plan, sourceState, timeline, validWard, validateEvent, validateLocation } from './monitor.js';

const now = Date.parse('2026-12-29T12:00:00+05:30');
const location = { area: 'mumbai', ward: 'K1', cell: 'NW', fault: 'Light out', events: [] };
const ack = { kind: kinds[1], date: '2026-12-28T12:00', proof: evidence[2] };

describe('ward guidance', () => {
  it.each([['mumbai', 24], ['delhi', 72], ['chennai', null], ['panchayat', null], ['national', null]])(
    'uses only published targets for %s', (area, hours) => {
      const result = getGuidance(area, now);
      expect(result.ready).toBe(true);
      expect(result.hours).toBe(hours);
      expect(result.sources.every((s) => s.state === 'Checked')).toBe(true);
    },
  );
  it('blocks stale, conflicting, unavailable and unsafe sources', () => {
    const source = areas.mumbai.sources[0];
    expect(sourceState(source, Date.parse('2027-04-01T00:00:00Z'))).toBe('Outdated');
    expect(sourceState({ ...source, checked: '2027-01-01' }, now)).toBe('Conflicting');
    expect(sourceState({ ...source, status: 'unavailable' }, now)).toBe('Unavailable');
    expect(sourceState({ ...source, status: 'conflicting' }, now)).toBe('Conflicting');
    expect(sourceState({ ...source, url: 'https://www.mcgm.gov.in.evil.example' }, now)).toBe('Incomplete');
    expect(sourceState({ ...source, checked: '2026-02-30' }, now)).toBe('Incomplete');
    const catalog = { ...areas, mumbai: { ...areas.mumbai, sources: [{ ...source, status: 'conflicting' }] } };
    expect(getGuidance('mumbai', now, catalog).hours).toBeNull();
    expect(getGuidance('__proto__', now)).toBeNull();
  });
  it('validates coarse ward codes and refuses private fields', () => {
    expect(validWard('K1')).toBe(true);
    for (const ward of ['', '123456789012', 'name@example.org', '12 34']) expect(validWard(ward)).toBe(false);
    expect(validateLocation(blank)).toMatch(/authority/);
    expect(validateLocation({ ...location, cell: 'exact GPS' })).toMatch(/map cell/);
    expect(validateLocation(location)).toBe('');
    expect(cells).toHaveLength(9);
  });
});

describe('repair events and service target comparisons', () => {
  it('interprets dates in IST and rejects invalid, future or unsupported events', () => {
    expect(instant('2026-12-28T12:00')).toBe(Date.parse('2026-12-28T06:30:00Z'));
    expect(istTime(now)).toBe('2026-12-29T12:00');
    expect(instant('2026-02-30T12:00')).toBeNull();
    expect(validateEvent({ ...ack, date: '2026-12-30T12:00' }, [], now)).toMatch(/valid date/);
    expect(validateEvent({ ...ack, proof: evidence[0] }, [], now)).toMatch(/receipt/);
    expect(validateEvent(ack, [ack], now)).toMatch(/already/);
    const repair = { kind: kinds[3], date: '2026-12-29T10:00', proof: evidence[3] };
    expect(validateEvent(repair, [], now)).toMatch(/acknowledgement/);
    expect(validateEvent(repair, [ack], now)).toBe('');
  });
  it('starts the clock at acknowledgement and stops treating reported repairs as overdue', () => {
    const draft = { ...location, events: [ack] };
    expect(timeline(draft, now).deadline).toBe(now);
    expect(timeline(draft, now + 1).clock).toMatch(/elapsed/);
    expect(timeline({ ...draft, area: 'chennai' }, now).clock).toMatch(/No verified/);
    const repaired = { kind: kinds[3], date: '2026-12-29T11:00', proof: evidence[3] };
    expect(timeline({ ...draft, events: [repaired, ack] }, now).clock).toMatch(/Repair reported/);
    const reopened = { ...ack, date: '2026-12-29T11:30' };
    expect(timeline({ ...draft, events: [repaired, ack, reopened] }, now).clock).toMatch(/Within/);
  });
  it('exports only the selected ward cell, status and cited guidance', () => {
    const output = plan({ ...location, events: [ack] }, now);
    expect(output).toContain('K1');
    expect(output).toContain('https://www.mcgm.gov.in/');
    expect(output).toContain('No complaint has been submitted');
    expect(plan(blank, now)).toBe('');
  });
});
