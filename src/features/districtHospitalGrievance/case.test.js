import { describe, expect, it } from 'vitest';
import {
  addNote, buildExport, checklist, choices, pendingReceipts, promptFor, record, startCase, topics,
} from './case.js';
import { directory, routesFor, validDay } from './routes.js';

// Synthetic activity for workflow tests only. No actual patient or hospital events.
const today = '2026-12-26';
const initial = startCase({ area: 'satara', topic: 'BILLING_DISPUTE' });
const event = (item, type, fields = {}) =>
  record(item, { type, date: '2024-02-29', office: 'Hospital office', ...fields }, today);

describe('district routing and provenance', () => {
  it('restricts offices to the selected hospital and supplies no fallback grievance portal', () => {
    const keys = area => routesFor(area, today).map(s => s.id);
    expect(keys('satara')).toEqual(['satara', 'nhm', 'aaple']);
    expect(keys('kannur')).toEqual(['kannur', 'district', 'kerala']);
    expect(keys('other')).toEqual([]);
    expect(keys('__proto__')).toEqual([]);
    expect(() => startCase({ area: 'toString', topic: initial.topic })).toThrow();
    expect(() => startCase({ area: 'satara', topic: 'other' })).toThrow();
    expect(buildExport({ ...initial, area: 'other' }, today)).not.toContain('https://');
  });

  it('retains dates and jurisdiction on each routed source', () => {
    for (const area of ['satara', 'kannur']) {
      for (const row of routesFor(area, today)) {
        expect(row.warning).toBe('');
        expect(row.guidance).toBeTruthy();
        const draft = buildExport({ ...initial, area }, today);
        for (const field of ['url', 'scope', 'title', 'authority', 'checked']) expect(draft).toContain(row[field]);
        expect(draft).toContain('Published unknown');
      }
    }
  });

  const corrupt = [
    null, { available: false }, { url: 'https://satara.gov.in.invalid' }, { url: directory.kerala.url },
    { url: 'javascript:alert(1)' }, { authority: 'Test authority' }, { scope: 'Other district' },
    { checked: '2025-02-29' }, { checked: '2026-12-27' }, { published: 'unknown' }, { updated: '2027-01-01' },
  ];
  it.each(corrupt)('withholds guidance for a missing or inconsistent record %j', patch => {
    const records = { ...directory, satara: patch && { ...directory.satara, ...patch } };
    const [hospital, district] = routesFor('satara', today, [], records);
    expect(hospital.warning).toMatch(/unavailable/);
    expect(hospital.url).toBeUndefined();
    expect(hospital.guidance).toBeUndefined();
    expect(district.guidance).toBeTruthy();
  });

  it('keeps stale and user-disputed citations visible without recommending their procedures', () => {
    expect(routesFor('kannur', '2027-03-26')[0].warning).toBe('');
    const stale = routesFor('kannur', '2027-03-27')[0];
    expect(stale.guidance).toBe('');
    expect(stale.warning).toContain('Stale');
    const draft = buildExport({ ...initial, blocked: ['nhm'] }, today);
    expect(draft).toContain('You marked this page unavailable');
    expect(draft).toContain(directory.nhm.url);
    expect(routesFor('satara', today, ['nhm'])[1].guidance).toBe('');
    expect(routesFor('satara', today)[1].guidance).toBeTruthy();
  });
});

describe('resident event log', () => {
  it('validates calendar boundaries and rejects unsupported transitions and duplicates', () => {
    expect(validDay('2024-02-29')).toBe(true);
    expect(validDay('2025-02-29')).toBe(false);
    expect(choices(initial)).toEqual(['sent']);
    expect(() => event(initial, 'review')).toThrow();
    expect(() => event(initial, 'sent', { date: '2026-12-27' })).toThrow();
    const sent = event(initial, 'sent');
    expect(() => event(sent, 'receipt', { related: 'E2' })).toThrow();
    expect(() => event(sent, 'reply', { date: '2024-02-28' })).toThrow();
    expect(() => event(sent, 'reply', { office: 'Unknown' })).toThrow();
    expect(() => event(sent, 'notice')).toThrow();
    expect(() => event(sent, 'transfer', { to: 'Hospital office' })).toThrow();
    expect(() => event(event(sent, 'partial'), 'partial')).toThrow(/already/);
    expect(initial.history).toEqual([]);
  });

  it('links delayed receipts to the correct contact and keeps the response stage intact', () => {
    const sent = event(initial, 'sent');
    const reminder = event(sent, 'reminder');
    const reply = event(reminder, 'partial');
    const logged = event(reply, 'receipt', { related: 'E1' });
    expect(pendingReceipts(logged).map(e => e.id)).toEqual(['E2']);
    expect(() => event(logged, 'receipt', { related: 'E1' })).toThrow();
    expect(choices(logged)).toContain('review');
    expect(promptFor(logged)).toContain('outstanding');
    expect(buildExport(logged, today)).toContain('For E1');
  });

  it('tracks handoffs, notices, corrections, review and reopening in order', () => {
    const sent = event(initial, 'sent');
    const forwarded = event(sent, 'transfer', { to: 'District health office' });
    expect(promptFor(forwarded)).toContain('District health office');
    const notice = event(forwarded, 'notice', { notice: 'Clarification requested' });
    expect(promptFor(notice)).toContain('notice');
    const corrected = event(notice, 'correction');
    expect(promptFor(corrected)).toContain('confirm receipt');
    const reviewed = event(event(corrected, 'reply'), 'review');
    const closed = event(event(reviewed, 'notice', { notice: 'Closure notice' }), 'closed');
    expect(choices(closed)).toEqual(['reopened']);
    expect(() => event(closed, 'reply')).toThrow();
    expect(choices(event(closed, 'reopened'))).toContain('receipt');
    expect(checklist(closed).join()).toMatch(/Transfer notice.*clarification.*Written reply/);
  });

  it.each(Object.keys(topics))('includes topic-specific checks for %s', topic => {
    const draft = buildExport(startCase({ topic, area: 'other' }), today);
    expect(draft).toContain(topics[topic][1]);
    expect(draft).toContain(topics[topic][2]);
    expect(draft).not.toContain('undefined');
  });
});

describe('privacy boundaries', () => {
  const unsafe = ['OTP', 'password: secret', 'UHID:AABB', '1234 1234 1234', '०१२३', 'abcdE1234Z',
    'test@example.invalid', 'patient name: Example', 'https://private.invalid', '<img src=x>', ' ', 'a'.repeat(241)];
  it.each(unsafe)('rejects prohibited entry %j', text => {
    expect(() => addNote(initial, { kind: 'Private note', text }, today)).toThrow();
  });

  it('keeps notes out of exports and discards unexpected fields', () => {
    let item = event(initial, 'sent', { extra: 'sensitive data' });
    expect(item.history[0]).not.toHaveProperty('extra');
    for (const kind of ['Private note', 'Community observation']) {
      item = addNote(item, { kind, text: 'Private reminder' }, today);
    }
    const text = buildExport({ ...item, checks: checklist(item) }, today);
    expect(text).not.toContain('Private reminder');
    expect(text).toContain('unverified');
    expect(text).toContain('[x]');
  });
});
