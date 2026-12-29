import { describe, expect, it } from 'vitest';
import { addDays } from '../../services/recordWorkspaceService.js';
import sources from './sources.js';
import { guidanceFor, periodAdvice, reviewDays, validateStep } from './guidance.js';

const checked = '2026-12-29';
const kerala = sources.find((row) => row.id === 'kerala');
const routeWith = (patch, day = checked) =>
  guidanceFor('kerala', sources.map((row) => row === kerala ? { ...row, ...patch } : row), day);

describe('road maintenance jurisdiction and publication checks', () => {
  it.each([
    ['nhai', ['nhai.gov.in', 'www.pib.gov.in'], 'MargMitra'],
    ['kerala', ['www.pwd.kerala.gov.in', 'pwdrmms.kerala.gov.in'], 'PWD4U'],
    ['dhule', ['zpdhule.maharashtra.gov.in', 'grievances.maharashtra.gov.in'], 'District Level'],
    ['chennai', ['portal.chennaicorporation.gov.in'], '1913'],
  ])('limits %s guidance and links to the relevant agencies', (owner, hosts, action) => {
    const route = guidanceFor(owner, sources, checked);
    expect(route.verifyFirst).toBe(false);
    expect(route.records.map((source) => new URL(source.url).hostname)).toEqual(hosts);
    expect(route.records.map((source) => source.guidance).join(' ')).toContain(action);
  });

  it.each([
    ['unknown', /identify the maintainer/],
    ['conflict', /both offices/],
  ])('avoids assuming an agency for %s ownership', (owner, nextStep) => {
    const route = guidanceFor(owner, sources, checked);
    expect(route.verifyFirst).toBe(true);
    expect(route.records.map((source) => source.id)).toEqual(['directory']);
    expect(route.warning).toMatch(nextStep);
  });

  it('checks the exact freshness boundary and exposes missing or duplicated citations', () => {
    expect(routeWith({}, addDays(checked, reviewDays)).blocked).toBe(false);
    expect(routeWith({}, addDays(checked, reviewDays + 1)).records[0].state).toBe('outdated');
    expect(guidanceFor('kerala', [kerala], checked).records[1].state).toBe('incomplete');
    expect(guidanceFor('kerala', [...sources, kerala], checked).records[0].state).toBe('conflicting');
  });

  it.each([
    [{ status: 'unavailable' }, 'unavailable'],
    [{ status: 'conflicting' }, 'conflicting'],
    [{ issuer: null }, 'incomplete'],
    [{ version: ' ' }, 'incomplete'],
    [{ checked: '2026-02-30' }, 'incomplete'],
    [{ checked: '2026-12-30' }, 'conflicting'],
  ])('withholds directions for %j', (patch, state) => {
    const result = routeWith(patch);
    expect(result.blocked).toBe(true);
    expect(result.records[0]).toMatchObject({ state, guidance: '' });
  });

  it.each([
    'https://www.pwd.kerala.gov.in.example.org/app', 'http://www.pwd.kerala.gov.in/',
    'https://user@www.pwd.kerala.gov.in/', 'javascript:alert(1)', 'https://nhai.gov.in/',
  ])('suppresses unsafe or wrong-authority URLs such as %s', (url) => {
    expect(routeWith({ url }).records[0].url).toBe('');
  });
});

describe('contract period comparison', () => {
  const entry = { observation: 'repeat', record: 'dates', start: '2024-02-29', end: '2025-03-01' };

  it.each([
    ['2024-02-28', 'predates'], ['2024-02-29', 'boundary'], ['2025-02-28', 'between'],
    ['2025-03-01', 'boundary'], ['2025-03-02', 'extension'], ['', 'No observation date'],
  ])('treats %s as a date comparison only', (observed, expected) => {
    expect(periodAdvice({ ...entry, observed })).toContain(expected);
  });

  it('rejects invalid ranges and arbitrary choices without reflecting user input', () => {
    expect(validateStep(1, { ...entry, end: '2024-02-28' }, checked)).toMatch(/precedes/);
    expect(validateStep(1, { ...entry, end: '2025-02-29' }, checked)).toMatch(/both/);
    expect(validateStep(1, { ...entry, observed: '2027-01-01' }, checked)).toMatch(/today/);
    expect(validateStep(0, { owner: '__proto__' }, checked)).toMatch(/authority/);
    expect(validateStep(2, { stage: 'private-id-1234' }, checked)).not.toContain('private-id');
    expect(validateStep(2, { stage: 'private-id-1234' }, checked)).toMatch(/stage/);
  });
});
