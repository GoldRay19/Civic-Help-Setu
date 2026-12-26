import { describe, expect, it } from 'vitest';
import { addEvent, addNote, addNotice, checklist, facilities, newCase, nextEvents, noticeText, summary } from './monitor.js';
import { directory, freshness, publicLink, sourcesFor, validDate } from './sources.js';

// Fictional register entries, never evidence about an actual school.
const today = '2026-12-26';
const seed = { area: 'delhi', school: 'Example School', facility: 'ramps' };
const item = newCase(seed);
const notice = {
  title: 'Sample ramp repair notice', authority: 'Example works office',
  category: 'Repair notice or work order', condition: 'Unavailable', published: '2026-01-01',
};
const update = (record, type, extra = {}) => addEvent(record, { date: today, actor: 'School office', type, ...extra }, today);

describe('official sources', () => {
  it('limits channels to the chosen authority', () => {
    const keys = area => sourcesFor(area, today).map(s => s.key);
    expect(keys('delhi')).toEqual(['school', 'inspection', 'complaint']);
    expect(keys('maharashtra')).toEqual(['school', 'grievance']);
    expect(keys('elsewhere')).toEqual(['school']);
    expect(() => newCase({ ...seed, area: 'elsewhere' })).toThrow();
    expect(() => newCase({ ...seed, facility: 'roof' })).toThrow();
    expect(sourcesFor('delhi', today).every(s => s.url && s.guidance && !s.warning)).toBe(true);
  });

  it.each([undefined, { available: false }, { title: 123 }, { jurisdiction: 'Delhi' },
    { url: directory.school.url }, { authority: 'Different office' }, { published: '2026-02-29' }])('withholds broken, incomplete or mismatched records %j', patch => {
    const record = patch && { ...directory.grievance, ...patch };
    const source = sourcesFor('maharashtra', today, { grievance: record })[1];
    expect(source.warning).toMatch(/unavailable/);
    expect(source.url).toBeUndefined();
    expect(source.guidance).toBeUndefined();
  });

  it('checks calendar dates and suppresses stale guidance after 90 days', () => {
    expect(validDate('2024-02-29')).toBe(true);
    expect(validDate('2026-02-29')).toBe(false);
    expect(freshness({ reviewedAt: '2026-09-27' }, today)).toBe('');
    expect(freshness({ reviewedAt: '2026-12-27' }, today)).toMatch(/invalid/);
    const stale = sourcesFor('delhi', '2027-03-27')[1];
    expect(stale.warning).toMatch(/Stale/);
    expect(stale.guidance).toBe('');
    expect(summary(item, '2027-03-27')).toContain('Stale source');
  });

  it.each(['javascript:alert(1)', 'https://nic.in.test/', 'https://a.nic.in/?private', 'http://a.gov.in',
    'https://user:pw@a.gov.in/', 'https://a.gov.in/%20', 'https://a.gov.in/#data'])('rejects unsafe or private source links %s', url => expect(publicLink(url)).toBe(''));
});

describe('linked notices and repair events', () => {
  it('flags missing information, contradictions and amended notices without rewriting the original', () => {
    const start = addNotice(item, notice, today);
    expect(noticeText(start, start.notices[0], today)).toContain('Link unavailable');
    expect(() => addNotice(start, notice, today)).toThrow(/already/);
    const amendment = { ...notice, title: 'Sample amendment', condition: 'Conflicting information',
      url: directory.inspection.url, replaces: 'N1', published: '2026-05-01', reviewedAt: '2026-06-01' };
    const revised = addNotice(start, amendment, today);
    expect(summary(revised, today)).toMatch(/Superseded in this register by N2/);
    expect(summary(revised, today)).toContain('Conflicting information');
    expect(checklist(revised).join()).toContain('clarify discrepancies');
    expect(() => addNotice(revised, amendment, today)).toThrow(/latest/);
    expect(() => addNotice(start, { ...amendment, reviewedAt: '2026-01-01' }, today)).toThrow();
    expect(() => addNotice(start, { ...amendment, url: '' }, today)).toThrow();
    expect(item.notices).toEqual([]);
  });

  it('requires request → acknowledgement links and distinct closure and reopening events', () => {
    expect(() => update(item, 'closed')).toThrow();
    expect(() => update(item, 'receipt')).toThrow();
    const sent = update(item, 'request');
    expect(summary(sent, today)).toContain('confirm receipt of my correspondence dated ' + today);
    expect(() => update(sent, 'request')).toThrow(/already/);
    expect(() => update(sent, 'receipt')).toThrow(/earlier request/);
    expect(() => update(sent, 'reply', { notice: 'N7' })).toThrow();
    expect(() => update(sent, 'follow', { date: '2026-12-25' })).toThrow();
    const received = update(sent, 'receipt', { related: 'E1' });
    expect(summary(received, today)).not.toContain('confirm receipt');
    expect(() => update(received, 'receipt', { related: 'E1' })).toThrow();
    const complete = update(update(received, 'progress'), 'completion');
    expect(checklist(complete).join()).toContain('reinspection');
    const closed = update(complete, 'closed');
    expect(nextEvents(closed)).toEqual(['reopened']);
    expect(nextEvents(update(closed, 'reopened'))).toContain('follow');
    expect(summary(complete, today)).toContain('For E1');
  });

  it.each(facilities)('provides a concrete question for %s', facility => {
    const draft = summary(newCase({ ...seed, facility }), today);
    expect(draft).not.toContain('undefined');
    expect(draft).toContain('?');
  });
});

describe('data minimisation', () => {
  it.each(['1234 5678 9000', '१२३४५६७८९०', 'ABCDE1234Z', 'OTP 1234', 'password', 'test@example.invalid', '<em>bad</em>'])('rejects sensitive or unsafe input %s', text => {
    expect(() => newCase({ ...seed, school: text })).toThrow();
    expect(() => addNote(item, { kind: 'Personal note', date: today, text }, today)).toThrow();
    expect(() => addNotice(item, { ...notice, title: text }, today)).toThrow();
  });

  it('exports the checklist and public references without resident or community notes', () => {
    let record = addNotice(item, notice, today);
    for (const kind of ['Personal note', 'Community observation']) {
      record = addNote(record, { kind, text: 'Synthetic sensitive detail', date: today }, today);
    }
    const draft = summary({ ...record, checks: checklist(record) }, today);
    expect(draft).not.toContain('Synthetic');
    expect(draft).toContain('[x]');
    expect(draft).toContain(directory.complaint.url);
    expect(draft).toContain('Last verified ' + today);
    expect(draft).toContain('unverified');
  });
});
