// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cities, listingStatus } from './directory';
import { duplicate, emptyVisit, flags, problem, summary, todayInIndia } from './tracker';
import { clearSnapshot, lifetime, readSnapshot, saveSnapshot } from './storage';

// Synthetic household records and validity dates. No operator credentials.
const today = '2026-12-26';
const now = Date.parse(today);
const visit = {
  ...emptyVisit, city: 'ajmer', operator: 'nagar-nigam', facility: 'khanpura',
  serviceDate: '2026-12-23', serviceRef: 'TEST-0102',
};
const data = { visit: { ...emptyVisit, city: 'bmc', checks: [1] }, history: [visit], editing: -1 };
afterEach(clearSnapshot);

describe('directory checks', () => {
  const sample = { source: { checked: today }, validUntil: today };
  it('includes the last licence day, then warns about expiry', () => {
    expect(listingStatus(sample, today, today)).toMatch(/Confirm/);
    expect(listingStatus(sample, '2026-12-27', today)).toMatch(/Expired/);
    expect(listingStatus({ ...sample, validFrom: '2026-12-27' }, today, today)).toMatch(/Invalid/);
  });
  it('distinguishes unavailable facilities, missing sources and stale listings', () => {
    expect(listingStatus({ unavailable: true }, today, today)).toMatch(/Unavailable/);
    expect(listingStatus({}, today, today)).toMatch(/missing/);
    expect(listingStatus({ source: { checked: '2026-09-26' } }, today, today)).toMatch(/stale/);
    expect(listingStatus(undefined, today, today)).toMatch(/unknown/);
    for (const city of cities) {
      for (const item of [...city.operators, ...city.facilities]) {
        expect(new URL(item.source.url).hostname).toMatch(/\.gov\.in$/);
        expect(item.source.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
  it('rejects mismatched jurisdictions and impossible dates', () => {
    expect(problem(visit, today)).toBe('');
    expect(problem({ ...visit, facility: 'basuaghai' }, today)).toMatch(/municipality/);
    expect(problem({ ...visit, serviceDate: '2026-02-29' }, today)).toMatch(/dates/);
    expect(problem({ ...visit, serviceDate: '2026-12-27' }, today)).toMatch(/dates/);
    expect(problem({ ...visit, disposal: 'received', disposalDate: '2026-12-20' }, today)).toMatch(/dates/);
    expect(todayInIndia(new Date('2026-12-25T18:30:00Z'))).toBe(today);
  });
});

describe('household evidence', () => {
  it('normalizes repeated references and scopes duplicates by municipality', () => {
    expect(duplicate(visit, { ...visit, serviceRef: 'test/0102' })).toBe(true);
    expect(duplicate(visit, { ...visit, city: 'bmc' })).toBe(false);
    expect(duplicate({ ...visit, disposalRef: 'TR-1' }, { ...visit, serviceRef: 'NEW', disposalRef: 'tr1' })).toBe(true);
  });
  it('keeps missing or disputed receipts distinct from findings and masks codes', () => {
    const disputed = { ...visit, unsafe: true, disposal: 'missing' };
    expect(flags(disputed)).toHaveLength(2);
    const text = summary(disputed, today);
    expect(text).toContain('unverified');
    expect(text).toContain('Missing disposal receipt');
    expect(text).toContain('feedback---grievances.html');
    expect(text).toContain('checked ' + today);
    expect(text).not.toContain(visit.serviceRef);
    expect(problem({ ...visit, serviceRef: '', serviceMissing: true }, today)).toBe('');
  });
  it('rejects extra data and personal numbers before local persistence', () => {
    for (const patch of [{ phone: 'private' }, { serviceRef: 'ID-1234-1234-1234' }, { serviceRef: 'a@b.com' }]) {
      expect(() => saveSnapshot({ ...data, visit: { ...visit, ...patch } }, now)).toThrow();
    }
    expect(readSnapshot(now)).toBeNull();
  });
  it('recovers incomplete drafts up to the retention boundary and purges expired storage', () => {
    expect(saveSnapshot(data, now)).toBe(now + lifetime);
    expect(readSnapshot(now + lifetime - 1)).toEqual({ ...data, savedAt: now });
    expect(readSnapshot(now + lifetime)).toBeNull();
    expect(readSnapshot(now)).toBeNull();
  });
  it('rejects corrupted storage and duplicate histories', () => {
    expect(() => saveSnapshot({ ...data, history: [visit, visit] }, now)).toThrow();
    saveSnapshot(data, now);
    localStorage.setItem(localStorage.key(0), '{');
    expect(() => readSnapshot(now)).toThrow();
    clearSnapshot();
    expect(readSnapshot(now)).toBeNull();
  });
});
