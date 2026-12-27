import { describe, expect, it } from 'vitest';
import { addEvent, addNote, allowedEvents, createPlan, exportText, preparation, topics } from './journey';
import { checkSource, references, sources } from './sources';

const today = '2026-12-26';
const start = (state = 'Kerala', topic = 'contribution') =>
  createPlan({ state, topic, situation: topics[topic].situations[0] });
const log = (plan, stage, date = today) => addEvent(plan, { stage, date, actor: 'Board office' }, today);

describe('Board selection and source integrity', () => {
  it('keeps jurisdiction and topic boundaries, including unknown and conflicting cases', () => {
    for (const state of ['Kerala', 'Goa']) {
      for (const topic of Object.keys(topics)) {
        const refs = references(start(state, topic), today);
        expect(refs.length).toBeGreaterThan(1);
        expect(refs.every(ref => !ref.warning && [state, 'India'].includes(ref.jurisdiction))).toBe(true);
      }
    }
    expect(references(start('Other state or UT'), today)).toEqual([]);
    expect(references(start('Jurisdiction unclear'), today)).toEqual([]);
    expect(() => start('toString')).toThrow();
    expect(() => createPlan({ ...start(), topic: 'registration' })).toThrow();
    expect(exportText(start(), today)).toContain('rates in the board overview and FAQ disagree');
    expect(exportText(start('Goa'), today)).not.toContain('Kerala');
    expect(exportText(start('Kerala', 'registration'), today)).toContain('/registration');
  });

  it('flags missing, stale, wrongly scoped, invalid and unavailable sources', () => {
    const source = sources.fund;
    for (const change of [{ available: false }, { jurisdiction: 'Goa' }, { title: null },
      { url: 'https://labourwelfarefund.in.fake.example/' }, { url: 'javascript:alert(1)' },
      { url: source.url + '?id=example' }, { checked: '2026-02-29' }, { checked: '2027-01-01' },
      { published: '2027-01-01' }]) {
      expect(checkSource({ ...source, ...change }, 'Kerala', today)).toBeTruthy();
    }
    expect(checkSource(source, 'Kerala', '2027-06-24')).toBe('');
    expect(checkSource(source, 'Kerala', '2027-06-25')).toMatch(/Stale/);
    const missing = references(start(), today, {})[0];
    expect(missing.warning).toMatch(/Unavailable/);
    expect(missing.url).toBeUndefined();
  });
});

describe('Local correspondence and privacy', () => {
  it('links only to existing updates and uses the recorded notice subject for preparation', () => {
    const request = log(start(), 'sent');
    const input = { stage: 'notice', actor: 'Board office', date: today, subject: 'Contribution period', related: 'E1' };
    expect(() => addEvent(request, { ...input, related: 'E2' }, today)).toThrow();
    expect(() => addEvent(request, { ...input, subject: 'OTP 1234' }, today)).toThrow();
    const result = exportText(addEvent(request, input, today), today);
    expect(result).toContain('Linked to E1');
    expect(result).toContain('notice details — Contribution period');
  });

  it('enforces event ordering and allows missing acknowledgements', () => {
    const data = log(start(), 'sent', '2024-02-29');
    expect(() => log(data, 'receipt', '2024-02-28')).toThrow();
    expect(() => log(data, 'receipt', '2025-02-29')).toThrow();
    expect(() => log(data, 'receipt', '2027-01-01')).toThrow();
    expect(() => log(data, 'closed')).toThrow();
    const notice = log(data, 'notice');
    expect(preparation(notice)).toContain('Match each requested item to the latest notice');
    const response = log(log(notice, 'supplied'), 'decision');
    expect(allowedEvents(response.history)).toContain('correction');
    const reply = log(log(response, 'correction'), 'receipt');
    expect(reply.history).toHaveLength(6);
    expect(log(start(), 'decision').history).toHaveLength(1);
    expect(() => log(log(data, 'follow'), 'follow')).toThrow(/already/);
  });

  it.each(['OTP 123456', 'password abc', '1234 5678 9012', '१२३४ ५६७८ ९०१२', 'abcde1234a',
    'person@example.org', 'account 0000000000', '<b>test</b>'])('rejects sensitive or unsafe notes', text => {
    expect(() => addNote(start(), { kind: 'Private note', text })).toThrow();
  });

  it('exports the dated checklist and history without free text or unverified observations', () => {
    let plan = log(start(), 'receipt');
    for (const kind of ['Private note', 'Community observation']) plan = addNote(plan, { kind, text: 'Excluded detail' });
    const result = exportText({ ...plan, checked: [preparation(plan)[0]] }, today);
    expect(result).not.toContain('Excluded detail');
    expect(result).toContain('[x]');
    expect(result).toContain('Acknowledgement received');
    expect(result).toContain(sources.fund.url);
    expect(result).toContain('Last verified ' + today);
  });
});
