// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DOCUMENT_CHECKLIST,
  ELIGIBILITY_RULES,
  EMERGENCY_HELPLINES,
  LOCAL_AVAILABILITY_LIMITS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  detectSensitiveContent,
  getSafeQuickExitUrl,
  redactSensitiveText,
  safeHelplineHref,
  safeOfficialHref,
  stripDisallowedKeys,
  validateOfficialGovUrl,
} from './privacy.js';
import { isValidIsoDate, validateSourceRecordShape } from './schema.js';
import { getDefaultState, loadState, purgeState, saveState, STORAGE_KEY } from './storage.js';

describe('schema & date validation', () => {
  it('validates real ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('requires blank URL for unavailable sources and non-empty URL for verified sources', () => {
    expect(
      validateSourceRecordShape({
        id: 'src-unavail',
        title: 'Unavail',
        authority: 'Dept',
        jurisdiction: 'State',
        ruleVersion: 'v1',
        dataStatus: 'unavailable',
        url: 'https://wcd.gov.in/',
      }).valid,
    ).toBe(false);

    expect(
      validateSourceRecordShape({
        id: 'src-ver',
        title: 'Ver',
        authority: 'Dept',
        jurisdiction: 'State',
        ruleVersion: 'v1',
        dataStatus: 'verified',
        lastVerifiedDate: '2026-12-01',
        url: '',
      }).valid,
    ).toBe(false);
  });
});

describe('privacy & URL safeguards', () => {
  it('redacts sensitive personal identifiers, case refs, and secrets', () => {
    const out = redactSensitiveText(
      'Call 9876543210 email a@b.com Aadhaar 1234 5678 9012 PAN ABCDE1234F FIR No 123/2026 IFSC SBIN0001234 otp: 9988',
    );
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('a@b.com');
    expect(out).not.toContain('1234 5678 9012');
    expect(out).not.toContain('ABCDE1234F');
    expect(out).not.toContain('123/2026');
    expect(out).not.toContain('SBIN0001234');
    expect(out).not.toContain('9988');
  });

  it('detects sensitive content categories without echoing raw input', () => {
    const result = detectSensitiveContent('My husband hit me last night at 10 pm phone 9876543210');
    expect(result.flagged).toBe(true);
    expect(result.categories).toEqual(expect.arrayContaining(['phone', 'possible_narrative']));
    expect(JSON.stringify(result)).not.toContain('9876543210');
    expect(JSON.stringify(result)).not.toContain('husband');
  });

  it('strips disallowed sensitive keys recursively', () => {
    const cleaned = stripDisallowedKeys({
      safeKey: 'ok',
      incidentNarrative: 'private',
      nested: { survivorName: 'Alice', firNumber: '12/2026', kept: true },
    });
    expect(cleaned).toEqual({ safeKey: 'ok', nested: { kept: true } });
  });

  it('enforces official HTTPS .gov.in / .nic.in allowlisting and strips query params', () => {
    expect(validateOfficialGovUrl('https://missionshakti.wcd.gov.in/').valid).toBe(true);
    expect(validateOfficialGovUrl('https://www.indiacode.nic.in/').valid).toBe(true);
    expect(validateOfficialGovUrl('http://wcd.gov.in/').status).toBe('insecure_http');
    expect(validateOfficialGovUrl('https://example.org/').status).toBe('unlisted_host');
    expect(validateOfficialGovUrl('https://user:pass@wcd.gov.in/').status).toBe('invalid_url');
    expect(validateOfficialGovUrl('javascript:alert(1)').valid).toBe(false);
    expect(safeOfficialHref('https://wcd.gov.in/path?token=secret#frag')).toBe('https://wcd.gov.in/path');
  });

  it('validates safe helpline hrefs and safe Quick-Exit destinations', () => {
    expect(safeHelplineHref('112')).toBe('tel:112');
    expect(safeHelplineHref('abc')).toBe('');
    expect(getSafeQuickExitUrl('https://www.wikipedia.org/wiki/Weather')).toBe('https://www.wikipedia.org/');
    expect(getSafeQuickExitUrl('https://evil.example.com/phish')).toBe('https://www.google.com/');
    expect(getSafeQuickExitUrl('javascript:alert(1)')).toBe('https://www.google.com/');
  });
});

describe('storage privacy-first guarantees', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('writes zero bytes to localStorage in default session-only mode', () => {
    const state = getDefaultState();
    const res = saveState(state);
    expect(res.persisted).toBe(false);
    expect(res.mode).toBe('session_only');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('persists only after explicit opt-in consent and purges cleanly', () => {
    const optedIn = {
      ...getDefaultState(),
      persistConsent: true,
      checkedChecklist: { 'doc-safety-note': true },
      incidentNarrative: 'MUST NOT SAVE',
    };
    const saved = saveState(optedIn);
    expect(saved.persisted).toBe(true);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('MUST NOT SAVE');

    const loaded = loadState();
    expect(loaded.checkedChecklist['doc-safety-note']).toBe(true);

    purgeState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers safely from corrupted JSON in localStorage', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupted json');
    const loaded = loadState();
    expect(loaded.intake.stateId).toBe(getDefaultState().intake.stateId);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('catalog traceability integrity', () => {
  const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));

  it('validates every catalog source record shape', () => {
    for (const source of OFFICIAL_SOURCES) {
      expect(validateSourceRecordShape(source)).toEqual({ valid: true, errors: [] });
    }
  });

  it('ensures every helpline, state profile, rule, checklist item, and limit links to a valid source', () => {
    for (const h of EMERGENCY_HELPLINES) expect(sourceIds.has(h.sourceId)).toBe(true);
    for (const s of STATE_PROFILES) {
      expect(s.sourceIds.length).toBeGreaterThan(0);
      for (const id of s.sourceIds) expect(sourceIds.has(id)).toBe(true);
    }
    for (const r of ELIGIBILITY_RULES) expect(sourceIds.has(r.sourceId)).toBe(true);
    for (const c of DOCUMENT_CHECKLIST) expect(sourceIds.has(c.sourceId)).toBe(true);
    for (const l of LOCAL_AVAILABILITY_LIMITS) expect(sourceIds.has(l.sourceId)).toBe(true);
  });
});
