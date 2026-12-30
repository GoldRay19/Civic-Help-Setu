import { describe, expect, it } from 'vitest';
import { areas } from './catalog.js';
import {
  blank, cells, evidence, faults, getDocumentChecklist, getGuidance, getJurisdictionLevels,
  instant, istTime, kinds, plan, safeSourceUrl, sourceState, statusExplanations,
  timeline, validWard, validateEvent, validateLocation,
} from './monitor.js';

const now = Date.parse('2026-12-29T12:00:00+05:30');
const location = { area: 'mumbai', ward: 'K1', cell: 'NW', fault: 'Light out', ownership: 'confirmed', events: [], preparedDocs: [] };
const ack = { kind: kinds[1], date: '2026-12-28T12:00', proof: evidence[2] };

describe('ward guidance and jurisdiction variations', () => {
  it.each([
    ['mumbai', 'Local body', 24],
    ['delhi', 'State / regulated utility', 72],
    ['chennai', 'Local body', null],
    ['panchayat', 'District / local', null],
    ['national', 'Central guidance', null],
  ])('represents %s (%s) with only published targets', (area, level, hours) => {
    const result = getGuidance(area, now);
    expect(result.ready).toBe(true);
    expect(result.level).toBe(level);
    expect(result.geography).toBeTruthy();
    expect(result.hours).toBe(hours);
    expect(Array.isArray(result.escalationSteps) && result.escalationSteps.length > 0).toBe(true);
    expect(result.sources.every((s) => s.state === 'Checked' && s.verifiedUrl.startsWith('https://'))).toBe(true);
  });

  it('groups central, state, district, and local-body authorities accurately', () => {
    const groups = getJurisdictionLevels(areas);
    expect(groups.map((g) => g.level)).toEqual([
      'Central guidance', 'State / regulated utility', 'District / local', 'Local body',
    ]);
    expect(groups.every((g) => g.areas.length >= 1)).toBe(true);
  });

  it('blocks stale, conflicting, unavailable, incomplete and unsafe sources', () => {
    const source = areas.mumbai.sources[0];
    expect(sourceState(source, Date.parse('2027-04-01T00:00:00Z'))).toBe('Outdated');
    expect(sourceState({ ...source, checked: '2027-01-01' }, now)).toBe('Conflicting');
    expect(sourceState({ ...source, status: 'unavailable' }, now)).toBe('Unavailable');
    expect(sourceState({ ...source, status: 'conflicting' }, now)).toBe('Conflicting');
    expect(sourceState({ ...source, url: 'http://www.mcgm.gov.in/test' }, now)).toBe('Incomplete');
    expect(sourceState({ ...source, url: 'https://www.mcgm.gov.in.evil.example' }, now)).toBe('Incomplete');
    expect(sourceState({ ...source, checked: '2026-02-30' }, now)).toBe('Incomplete');
    expect(safeSourceUrl({ ...source, status: 'unavailable' }, now)).toBe('');
    expect(safeSourceUrl(source, now)).toBe(source.url);
    const catalog = { ...areas, mumbai: { ...areas.mumbai, sources: [{ ...source, status: 'conflicting' }] } };
    expect(getGuidance('mumbai', now, catalog).hours).toBeNull();
    expect(getGuidance('mumbai', now, catalog).sources[0].verifiedUrl).toBe('');
    expect(getGuidance('__proto__', now)).toBeNull();
  });

  it('validates coarse ward codes, custom catalogs, and refuses private fields', () => {
    expect(validWard('K1')).toBe(true);
    expect(validWard('W-12')).toBe(true);
    for (const ward of ['', '12345', '123456789012', 'name@example.org', '12 34']) {
      expect(validWard(ward)).toBe(false);
    }
    expect(validateLocation(blank)).toMatch(/authority/);
    expect(validateLocation({ ...location, cell: 'exact GPS' })).toMatch(/map cell/);
    expect(validateLocation(location, {})).toMatch(/authority/);
    expect(validateLocation(location)).toBe('');
    expect(cells).toHaveLength(9);
  });

  it('prepends a safety check to document checklists for damaged poles or exposed wiring', () => {
    const standard = getDocumentChecklist('mumbai', faults[0]);
    const hazard = getDocumentChecklist('mumbai', faults[3]);
    expect(hazard.length).toBe(standard.length + 1);
    expect(hazard[0]).toMatch(/emergency services/i);
  });

  it('explains every workflow event stage', () => {
    kinds.forEach((kind) => {
      expect(typeof statusExplanations[kind]).toBe('string');
      expect(statusExplanations[kind].length).toBeGreaterThan(20);
    });
  });
});

describe('repair events, service target comparisons, and privacy', () => {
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
    expect(validateEvent({ kind: kinds[4], date: '2026-12-29T11:00', proof: evidence[2] }, [], now)).toMatch(/personal observation/);
  });

  it('starts the clock at acknowledgement and applies targets only to single light faults', () => {
    const draft = { ...location, events: [ack] };
    expect(timeline(draft, now).deadline).toBe(now);
    expect(timeline(draft, now + 1).clock).toMatch(/elapsed/);
    expect(timeline({ ...draft, fault: faults[1] }, now).clock).toMatch(/No verified/);
    expect(timeline({ ...draft, area: 'chennai' }, now).clock).toMatch(/No verified/);
    const repaired = { kind: kinds[3], date: '2026-12-29T11:00', proof: evidence[3] };
    expect(timeline({ ...draft, events: [repaired, ack] }, now).clock).toMatch(/Repair reported/);
    const reopened = { ...ack, date: '2026-12-29T11:30' };
    expect(timeline({ ...draft, events: [repaired, ack, reopened] }, now).clock).toMatch(/Within/);
  });

  it('exports only allowed ward metadata, checked static docs, and verified citations', () => {
    const validDoc = getDocumentChecklist('mumbai', faults[0])[0];
    const output = plan({
      ...location,
      ownership: 'unsure',
      preparedDocs: [validDoc, 'user@example.com 9876543210'],
      events: [ack],
    }, now);
    expect(output).toContain('Local body · Brihanmumbai Municipal Corporation');
    expect(output).toContain('K1');
    expect(output).toContain('Asset ownership: Unconfirmed');
    expect(output).toContain('[x] ' + validDoc);
    expect(output).not.toContain('user@example.com');
    expect(output).not.toContain('9876543210');
    expect(output).toContain('https://www.mcgm.gov.in/');
    expect(output).toContain('No complaint has been submitted');

    const degradedCatalog = { ...areas, mumbai: { ...areas.mumbai, sources: [{ ...areas.mumbai.sources[0], status: 'unavailable' }] } };
    const degradedOutput = plan({ ...location, events: [ack] }, now, degradedCatalog);
    expect(degradedOutput).toContain('Unavailable · link and target withheld');
    expect(degradedOutput).not.toContain('https://www.mcgm.gov.in/irj/go/km');
    expect(plan(blank, now)).toBe('');
  });
});
