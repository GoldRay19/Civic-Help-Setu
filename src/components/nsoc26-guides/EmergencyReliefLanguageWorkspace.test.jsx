import { describe, expect, it } from 'vitest';
import {
  RELIEF_CHECKLIST_GROUPS, RELIEF_FIELDS, buildReliefPreparationNote,
  detectSensitiveContent, getFormFreshness, isOfficialHttpsUrl,
  validateChronology, validateReliefPreparation,
} from './emergencyReliefPreparationEngine';

const valid = {
  jurisdiction: 'Example district',
  reliefType: 'Emergency relief assistance',
  preferredLanguage: 'Hindi',
  formTitle: 'District relief form v2',
  issuingAuthority: 'Example district authority',
  publicationDate: '2026-12-01',
  officialFormUrl: 'https://district.gov.in/relief-form',
  difficulty: 'The form asks for an unclear supporting document.',
};

describe('emergency relief preparation engine', () => {
  it('validates all required fields and enforces per-field length limits', () => {
    expect(Object.keys(validateReliefPreparation({}).errors)).toEqual(expect.arrayContaining(['jurisdiction', 'reliefType', 'preferredLanguage', 'difficulty']));
    expect(validateReliefPreparation({ ...valid, difficulty: 'x'.repeat(501) }).errors.difficulty).toMatch(/500/);
  });
  it('rejects HTTP, credential-bearing and malformed form URLs', () => {
    for (const url of ['http://district.gov.in/form', 'https://user:pass@district.gov.in/form', 'not a URL']) {
      expect(isOfficialHttpsUrl(url)).toBe(false);
      expect(validateReliefPreparation({ ...valid, officialFormUrl: url }).errors.officialFormUrl).toBeTruthy();
    }
  });
  it('accepts a valid HTTPS source without claiming that the source is official', () => {
    expect(isOfficialHttpsUrl(valid.officialFormUrl)).toBe(true);
    expect(validateReliefPreparation(valid).valid).toBe(true);
  });
  it('detects sensitive identifiers and credentials before drafting', () => {
    expect(detectSensitiveContent('My Aadhaar is 123456789012')).toContain('Aadhaar-like number');
    expect(detectSensitiveContent('The OTP is 123456')).toContain('OTP or one-time password');
    expect(validateReliefPreparation({ ...valid, difficulty: 'My Aadhaar is 123456789012' }).errors.difficulty).toBeTruthy();
  });
  it('rejects invalid, rollover and future form publication dates', () => {
    for (const publicationDate of ['2026-02-31', 'not-a-date', '2027-01-01']) {
      expect(validateReliefPreparation({ ...valid, publicationDate }).errors.publicationDate).toBeTruthy();
    }
  });
  it('marks missing and old form dates for authority re-check', () => {
    expect(getFormFreshness('').state).toBe('unknown');
    expect(getFormFreshness('2024-01-01', '2026-12-30').state).toBe('stale');
    expect(getFormFreshness('2026-12-01', '2026-12-30').state).toBe('recorded');
  });
  it('validates chronology rows without allowing sensitive identifiers', () => {
    expect(validateChronology([{ date: '2026-02-31', event: 'A form was rejected' }])[0]).toMatch(/valid date/);
    expect(validateChronology([{ date: '2026-12-01', event: 'Aadhaar 123456789012' }])[0]).toMatch(/sensitive/);
    expect(validateChronology([{ date: '2026-12-01', event: 'An application was redirected' }])).toEqual({});
  });
  it('creates a local-only note with real newline separators and checklist state', () => {
    const completed = ['source:0', 'language:0'];
    const result = buildReliefPreparationNote(valid, completed, [{ date: '2026-12-01', event: 'Asked for the current form version' }]);
    expect(result.ok).toBe(true);
    expect(result.text).toContain('\nIssue chronology:\n');
    expect(result.text).toContain('[x] Locate the notice');
    expect(result.text).toContain('has not been translated by an authorised translator');
    expect(result.text.split('\n').length).toBeGreaterThan(20);
  });
  it('returns validation details instead of producing a misleading draft', () => {
    const result = buildReliefPreparationNote({}, []);
    expect(result.ok).toBe(false);
    expect(result.text).toBe('');
  });
  it('keeps grouped checklists substantive and stable', () => {
    expect(RELIEF_FIELDS.length).toBeGreaterThanOrEqual(8);
    expect(RELIEF_CHECKLIST_GROUPS.map((group) => group.id)).toEqual(['source', 'language', 'documents', 'grievance']);
  });
});
