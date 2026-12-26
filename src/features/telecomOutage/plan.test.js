import { it, expect } from 'vitest';
import {
  build,
  duration,
  newCase,
  ticketRow,
  appeals,
  responses,
  sourceState,
  sources,
  nextStep,
  evidenceRow,
} from './plan';
const now = '2026-12-26T12:00';
const period = (a, b) => ({
  start: '2026-12-25T' + a,
  end: b ? '2026-12-25T' + b : '',
  impact: 'secret',
});
const record = {
  ...newCase(),
  provider: 'Private',
  area: 'Delhi',
  locality: 'Private',
  windows: [period('08:00', '09:00')],
};
const ticket = { ...ticketRow(), date: '2026-12-25T08:10', promised: '2026-12-25' };

it('merges duplicate, nested and overlapping observations while retaining gaps', () => {
  const windows = [
    period('10:00', '11:00'),
    period('08:00', '09:00'),
    period('08:10', '08:15'),
    period('08:30', '09:30'),
    period('10:00', '11:00'),
    period('11:30'),
  ];
  expect(duration(windows)).toEqual({ minutes: 150, overlap: true });
  expect(build({ ...record, windows }, now).text).toContain('end unknown');
});
it('flags missing references and repeated unresolved tickets without inferring an appeal', () => {
  const { text } = build({ ...record, tickets: [ticket, { ...ticket, ref: 'AB12' }] }, now);
  expect(text).toContain('missing docket');
  expect(text).toContain('Cross-reference');
  expect(text).toContain('Promised date passed');
  expect(text).not.toContain('Private');
  expect(text).not.toContain('secret');
  expect(text.indexOf('08:10')).toBeLessThan(text.indexOf('09:00'));
});
it('distinguishes provider response, verified expiry, appeal and public follow-up', () => {
  expect(nextStep({ ...ticket, response: responses[1] }, now)).toContain('appellate');
  expect(nextStep({ ...ticket, elapsed: true }, now)).toContain('appellate');
  expect(nextStep({ ...ticket, appeal: appeals[1] }, now)).toContain('Track');
  expect(nextStep({ ...ticket, appeal: appeals[2] }, now)).toContain('CPGRAMS');
  expect(nextStep({ ...ticket, appeal: appeals[3] }, now)).toContain('restoration');
});
it('rejects reversed and future dates and invalid measurements', () => {
  for (const patch of [
    { windows: [period('09:00', '08:00')] },
    { tickets: [{ ...ticket, ack: '2026-12-24T11:00' }] },
    { tickets: [{ ...ticket, date: '2027-01-01T12:00' }] },
    { files: [{ ...evidenceRow(), date: now, speed: '-3' }] },
  ]) {
    expect(build({ ...record, ...patch }, now).text).toBe('');
  }
});
it('distinguishes stale, undated and unavailable sources in the export', () => {
  const s = sources[2];
  expect(sourceState(s, '2027-01-23')).toMatch(/Checked/);
  expect(sourceState(s, '2027-01-24')).toMatch(/Stale/);
  expect(sourceState({ ...s, checked: '' }, '2027-01-01')).toMatch(/Unverified/);
  expect(build({ ...record, broken: [s.url] }, now).text).toContain('reported unavailable');
});

it('withholds escalation on incomplete appeal history and omits private response text', () => {
  const recorded = {
    ...ticket,
    response: responses[1],
    reply: '2026-12-25T10:00',
    replyNote: 'private reply',
  };
  expect(build({ ...record, tickets: [recorded] }, now).text).not.toContain('private reply');
  expect(build({ ...record, includeNotes: true, tickets: [recorded] }, now).text).toContain(
    'private reply',
  );
  const pending = build({ ...record, tickets: [{ ...recorded, appeal: appeals[2] }] }, now);
  expect(pending.tasks.join()).toContain('Confirm the ticket history');
  expect(pending.tasks.join()).not.toContain('CPGRAMS');
});
