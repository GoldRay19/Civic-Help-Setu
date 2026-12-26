import { describe, expect, it } from 'vitest';
import { append, createRegister, optionsFor, plain, portable, restore, stageOf, summary } from './register';
import { governmentLink, routesFor, sourceDetails } from './sources';

// Synthetic records. No requests are sent to the fixture URLs.
const now = '2026-12-26';
const site = { site: 'Example resurfacing', area: 'Delhi', district: 'Example district',
  work: 'Road or footpath', office: 'State or UT department' };
const base = createRegister(site);
const notice = { kind: 'notice', title: 'Example board', authority: 'Example division',
  date: now, note: 'Surface work', category: 'Work order or amendment',
  url: 'https://example.gov.in/test', checked: now, availability: 'Accessible when checked' };
const enter = (data, kind, fields) => append(data, { date: now, note: 'Local record',
  office: 'Example division', kind, ...fields }, now);

describe('Worksite register', () => {
  it('uses the work, jurisdiction and authority together', () => {
    expect(routesFor(base)[0].title).toBe('Roads with PWD');
    expect(routesFor({ ...base, work: 'Public building' }).map(r => r.title)).not.toContain('Roads with PWD');
    expect(routesFor({ ...base, area: 'Maharashtra' })[0].title).toContain('Aaple');
    expect(routesFor({ ...base, office: 'Central department' })[0].title).toBe('CPGRAMS');
    expect(routesFor({ ...base, office: 'Unsure' })).toEqual([]);
    expect(() => createRegister({ ...site, area: 'Other state or UT' })).toThrow();
  });

  it('tracks a reply without inventing acknowledgement or closure', () => {
    expect(() => enter(base, 'ack')).toThrow();
    let data = enter(base, 'sent', { date: '2026-12-01' });
    expect(() => enter(data, 'ack', { date: '2026-11-30' })).toThrow();
    expect(() => enter(data, 'closed')).toThrow();
    data = enter(data, 'response');
    data = enter(data, 'community', { category: 'Dated observation' });
    expect(stageOf(data)).toBe('response');
    expect(optionsFor(data)).toContain('closed');
    data = enter(enter(data, 'closed'), 'follow');
    data = enter(data, 'ack', { reference: 'Second letter' });
    expect(stageOf(data)).toBe('ack');
    expect(summary(data, now)).toContain('Second letter');
  });

  it('keeps linked evidence across a private-note-free round trip', () => {
    let data = enter(base, 'private', { note: 'Excluded memo' });
    data = append(data, notice, now);
    data = enter(data, 'visit', { notice: 'R2', category: 'Dated observation' });
    const file = JSON.stringify(portable(data, now));
    expect(file).not.toContain('Excluded memo');
    expect(summary(data, now)).not.toContain('Excluded memo');
    const copy = restore(file, now);
    expect(copy.entries[1].notice).toBe(copy.entries[0].id);
    expect(() => restore(file.replace('R1', 'bad'), now)).toThrow();
    expect(() => restore('null', now)).toThrow();
    expect(() => restore(file.replace('Surface work', 'OTP 123456'), now)).toThrow();
  });

  it('validates public sources, freshness, unavailable notices and duplicates', () => {
    const data = append(base, notice, now);
    expect(() => append(data, notice, now)).toThrow(/already/);
    expect(() => append(base, { ...notice, published: '2026-02-29' }, now)).toThrow();
    expect(() => append(base, { ...notice, checked: '2027-01-01' }, now)).toThrow();
    const missing = append(base, { ...notice, availability: 'Unavailable', url: '', checked: '' }, now);
    expect(summary(missing, now)).toContain('Unavailable');
    expect(sourceDetails({ ...notice, checked: '2026-09-27' }, now)).not.toContain('Stale');
    expect(sourceDetails({ ...notice, checked: '2026-09-26' }, now)).toContain('Stale');
    expect(sourceDetails({ ...notice, availability: 'Conflicting' }, now)).toContain('Conflicting');
    expect(() => enter(data, 'community', { category: 'Dated observation', notice: 'R3' })).toThrow();
  });

  it.each(['https://example.gov.in.invalid/', 'http://test.nic.in', 'https://user@test.gov.in/',
    'https://test.gov.in/?id=8', 'https://test.gov.in/%31', 'javascript:alert(1)'])('rejects unsafe URLs %s', url => {
    expect(governmentLink(url)).toBe('');
  });

  it.each(['otp 123456', 'Password=secret', '1234 5678 9012', 'abcde1234a', 'person@example.com',
    '१२३४ ५६७८ ९०१२', '<b>hidden</b>'])('blocks private or invalid content in form fields', value => {
    expect(() => plain(value)).toThrow();
    expect(() => enter(base, 'sent', { reference: value })).toThrow();
  });
});
