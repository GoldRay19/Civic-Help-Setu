import { it, expect } from 'vitest';
import records from './catalog';
import {
  append,
  blank,
  checklist,
  guidance,
  reportLink,
  safeNote,
  search,
  stage,
  status,
  validate,
} from './workflow';
const now = '2026-12-25';
const r = records[0];
it('validates versioned records and rejects duplicate identifiers', () => {
  expect(validate(records)).toHaveLength(5);
  expect(() => validate([...records, r])).toThrow();
  expect(() => validate([{ ...r, office: '' }])).toThrow();
  expect(records.every((row) => status(row, now) === 'Source checked')).toBe(true);
});
it('combines filters and retains national records without substituting another state', () => {
  expect(search(records, 'Maharashtra', 'Pension', 'talathi widow').map((x) => x.id)).toEqual([
    'mh-pension',
  ]);
  expect(search(records, 'Other state or UT', '', '').map((x) => x.id)).toEqual(['in-pf']);
  expect(search(records, 'Delhi', '', 'talathi')).toEqual([]);
});
it('rejects skipped decisions and invalid, reversed or future events', () => {
  expect(() => append(blank(), 'Decision received', now, now)).toThrow();
  const start = append(blank(), 'Office contacted', '2024-02-29', now);
  for (const day of ['2024-02-28', '2025-02-29', '2026-12-26', ''])
    expect(() => append(start, 'Submitted to authority', day, now)).toThrow();
});
it('tracks notice responses and reviews without inventing outcomes', () => {
  let d = blank();
  for (const step of [
    'Submitted to authority',
    'Acknowledgement received',
    'Notice received',
    'Response provided',
    'Follow-up made',
    'Decision received',
    'Review requested',
  ]) {
    d = append(d, step, now, now);
    expect(stage(d)).toBe(step);
    if (step === 'Notice received') expect(guidance(d, r)).toMatch(/notice issuer/);
  }
  expect(d.history).toHaveLength(7);
});
it('flags stale, conflicting and unavailable sources in the checklist', () => {
  expect(status(r, '2027-03-24')).toBe('Source checked');
  expect(status(r, '2027-03-25')).toMatch(/Stale/);
  expect(status({ ...r, checked: '2026-02-30' }, now)).toMatch(/Unverified/);
  expect(status({ ...r, url: 'https://example.com' }, now)).toMatch(/unavailable/);
  expect(status({ ...r, conflict: true }, now)).toMatch(/Conflicting/);
  const text = checklist(r, { ...blank(), flag: 'Conflicting notice' }, now);
  expect(text).toMatch(/Conflicting/);
  expect(text).not.toContain(r.question);
});
it('rejects numbers and credential hints and excludes private fields', () => {
  for (const val of [
    '123456',
    'OTP is secret',
    'password',
    'user@example.com',
    '१२३४',
    'x'.repeat(241),
  ])
    expect(safeNote(val)).toBe(false);
  expect(safeNote('Call the district office')).toBe(true);
  const d = {
    ...blank(),
    note: 'Private details',
    observation: 'Private observation',
    held: [r.documents[0]],
  };
  const text = checklist(r, d, now);
  expect(text).toContain('[x]');
  expect(text).toContain(r.url);
  expect(text).toContain(r.checked);
  expect(text + reportLink(r)).not.toContain('Private');
});
it('keeps the dated notice distinct from the FAQ and withholds disputed hand-offs', () => {
  const row = records.find((item) => item.id === 'dl-pension');
  const text = checklist(row, blank(), now);
  expect(text).toContain('Department listing date 2022-10-18');
  expect(text).toContain('Effective · unavailable');
  expect(text).toContain(row.destination);
  expect(checklist(row, { ...blank(), flag: 'Conflicting notice' }, now)).not.toContain(
    row.destination,
  );
});
