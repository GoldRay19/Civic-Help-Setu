import { describe, expect, it } from 'vitest';
import {
  RELIEF_FIELDS, RELIEF_CHECKLIST_GROUPS, RELIEF_SCENARIOS,
  buildReliefPreparationNote, detectSensitiveContent, getFormFreshness,
  isOfficialHttpsUrl, validateChronology, validateReliefPreparation,
} from './emergencyReliefPreparationEngine';

const valid = {
  jurisdiction: 'Example district',
  reliefType: 'Temporary shelter support',
  preferredLanguage: 'Hindi',
  formTitle: 'Relief application form',
  issuingAuthority: 'Example district office',
  publicationDate: '2026-12-01',
  officialFormUrl: 'https://example.gov.in/form',
  difficulty: 'The form asks for a scheme reference that is not explained.',
};

describe('relief language assistance preparation engine', () => {
  it('defines unique, bounded fields and meaningful checklist groups', () => {
    expect(new Set(RELIEF_FIELDS.map((field) => field.name)).size).toBe(RELIEF_FIELDS.length);
    expect(RELIEF_FIELDS.every((field) => field.maxLength > 0)).toBe(true);
    expect(new Set(RELIEF_CHECKLIST_GROUPS.map((group) => group.id)).size).toBe(RELIEF_CHECKLIST_GROUPS.length);
    expect(RELIEF_CHECKLIST_GROUPS.every((group) => group.items.length > 0)).toBe(true);
  });
  it('offers distinct scenarios for translation, version, portal and jurisdiction issues', () => {
    expect(new Set(RELIEF_SCENARIOS.map((scenario) => scenario.id)).size).toBe(RELIEF_SCENARIOS.length);
    expect(RELIEF_SCENARIOS.map((scenario) => scenario.id)).toEqual(expect.arrayContaining([
      'no-translation', 'conflicting-versions', 'portal-language', 'wrong-office',
    ]));
  });
  it('accepts a complete non-sensitive preparation record', () => {
    const result = validateReliefPreparation(valid);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });
  it.each(RELIEF_FIELDS.filter((field) => field.required))('requires $name', (field) => {
    const candidate = { ...valid, [field.name]: '' };
    expect(validateReliefPreparation(candidate).errors[field.name]).toBeTruthy();
  });
  it.each([
    ['Aadhaar-like number', '123456789012'],
    ['OTP keyword', 'Please share the OTP'],
    ['bank identifier', 'IFSC code is requested'],
    ['password', 'My password is requested'],
    ['PIN', 'Enter your PIN'],
  ])('rejects sensitive content: %s', (_label, text) => {
    expect(detectSensitiveContent(text).length).toBeGreaterThan(0);
    expect(validateReliefPreparation({ ...valid, difficulty: text }).valid).toBe(false);
  });
  it.each([
    'http://example.gov.in/form',
    'javascript:alert(1)',
    'https://user:pass@example.gov.in/form',
    'not-a-url',
  ])('rejects unsafe official form URL %s', (url) => {
    expect(isOfficialHttpsUrl(url)).toBe(false);
    expect(validateReliefPreparation({ ...valid, officialFormUrl: url }).errors.officialFormUrl).toBeTruthy();
  });
  it('allows a blank optional URL while warning when form identity is incomplete', () => {
    const result = validateReliefPreparation({ ...valid, officialFormUrl: '', publicationDate: '', formTitle: '' });
    expect(result.valid).toBe(true);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
  it.each(['2026-02-30', '2026-13-01', 'not-a-date', '2027-01-01'])('rejects invalid or future publication date %s', (date) => {
    expect(validateReliefPreparation({ ...valid, publicationDate: date }).errors.publicationDate).toBeTruthy();
  });
  it('classifies missing, invalid, future, recent and stale form dates', () => {
    expect(getFormFreshness('').state).toBe('unknown');
    expect(getFormFreshness('2026-02-30').state).toBe('invalid');
    expect(getFormFreshness('2027-01-01', '2026-12-01').state).toBe('future');
    expect(getFormFreshness('2026-11-30', '2026-12-01').state).toBe('recorded');
    expect(getFormFreshness('2024-01-01', '2026-12-01').state).toBe('stale');
  });
  it('validates chronology rows and prevents unsafe text in generated notes', () => {
    expect(validateChronology([{ date: '2026-12-01', event: 'Application guidance requested' }])).toEqual({});
    expect(validateChronology([{ date: '', event: 'Missing date' }])[0]).toBeTruthy();
    expect(validateChronology([{ date: '2026-12-01', event: '123456789012' }])[0]).toBeTruthy();
  });
  it('does not create a note when required fields or chronology are invalid', () => {
    const result = buildReliefPreparationNote({ ...valid, jurisdiction: '' }, [], [{ date: '', event: 'Incomplete' }]);
    expect(result.ok).toBe(false);
    expect(result.text).toBe('');
    expect(result.errors.jurisdiction).toBeTruthy();
    expect(result.chronologyErrors[0]).toBeTruthy();
  });
  it('creates a locally labelled note with checklist status and no submission claim', () => {
    const result = buildReliefPreparationNote(valid, ['source:0'], [{ date: '2026-12-01', event: 'Asked for an accessible copy' }]);
    expect(result.ok).toBe(true);
    expect(result.text).toContain('[x]');
    expect(result.text).toContain('has not been');
    expect(result.text).toContain('2026-12-01');
  });
  it('keeps all generated checklist references tied to declared group identifiers', () => {
    const keys = RELIEF_CHECKLIST_GROUPS.flatMap((group) => group.items.map((_, index) => group.id + ':' + index));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('source:0');
  });
  it('does not imply that machine translation is an official translation', () => {
    expect(RELIEF_SCENARIOS.find((scenario) => scenario.id === 'no-translation').guidance).toMatch(/machine-translated/i);
  });
});
