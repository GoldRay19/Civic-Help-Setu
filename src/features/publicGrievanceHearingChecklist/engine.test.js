import { describe, expect, it } from 'vitest';
import {
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PRESET_QUESTIONS,
  PRESET_RECORDS,
} from './catalog.js';
import {
  buildPrintableText,
  computeReadiness,
  detectSensitiveData,
  evaluateSourceFreshness,
  parseIsoDate,
  resolveJurisdictionProfile,
  scanAllSensitiveFields,
  sortChronology,
  validateChronologyEntry,
  validateOfficialUrl,
  validateQuestionItem,
  validateRecordItem,
  validateReferenceEntry,
} from './engine.js';
import { STORAGE_KEY, clearChecklist, loadSavedChecklist, saveChecklist } from './storage.js';

describe('catalog provenance integrity', () => {
  it('uses unique IDs and credential-free HTTPS official .gov.in/.nic.in URLs', () => {
    const ids = OFFICIAL_SOURCES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const src of OFFICIAL_SOURCES) {
      const parsed = new URL(src.url);
      expect(parsed.protocol).toBe('https:');
      expect(parsed.username).toBe('');
      expect(parsed.password).toBe('');
      expect(/\.(gov|nic)\.in$/i.test(parsed.hostname)).toBe(true);
      expect(parseIsoDate(src.lastVerifiedDate)).not.toBeNull();
    }
  });

  it('has unique jurisdiction IDs and includes an explicit unavailable fallback', () => {
    const ids = JURISDICTION_PROFILES.map((j) => j.id);
    expect(new Set(ids).size).toBe(ids.length);
    const fallback = JURISDICTION_PROFILES.find((j) => j.id === 'other_unavailable');
    expect(fallback?.hasVerifiedPrimarySource).toBe(false);
  });
});

describe('date parsing and source freshness', () => {
  it('strictly validates ISO calendar dates', () => {
    expect(parseIsoDate('2026-12-30')).not.toBeNull();
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2026-02-29')).toBeNull();
    expect(parseIsoDate('30-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('classifies verified, stale, outdated, conflicting, partial, and unavailable sources honestly', () => {
    expect(
      evaluateSourceFreshness(
        { url: 'https://pgportal.gov.in/', status: 'verified', lastVerifiedDate: '2026-12-01' },
        '2026-12-30',
      ).state,
    ).toBe('verified');

    const stale = evaluateSourceFreshness(
      { url: 'https://pgportal.gov.in/', status: 'verified', lastVerifiedDate: '2026-08-01' },
      '2026-12-30',
    );
    expect(stale.state).toBe('stale');
    expect(stale.daysSinceVerified).toBeGreaterThan(90);

    expect(
      evaluateSourceFreshness(
        { url: 'https://darpg.gov.in/', status: 'outdated', lastVerifiedDate: '2026-06-15' },
        '2026-12-30',
      ).state,
    ).toBe('outdated');

    expect(
      evaluateSourceFreshness(
        { url: 'https://pgms.delhi.gov.in/', status: 'conflicting', lastVerifiedDate: '2026-12-30' },
        '2026-12-30',
      ).state,
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness(
        { url: 'https://sakala.kar.nic.in/', status: 'partial', lastVerifiedDate: '2026-12-30' },
        '2026-12-30',
      ).state,
    ).toBe('partial');

    expect(evaluateSourceFreshness(null, '2026-12-30').state).toBe('unavailable');
    expect(
      evaluateSourceFreshness(
        { url: 'https://pgportal.gov.in/', status: 'verified', lastVerifiedDate: null },
        '2026-12-30',
      ).state,
    ).toBe('stale');
  });

  it('resolves known and unavailable jurisdictions without inventing details', () => {
    const central = resolveJurisdictionProfile('central', '2026-12-30');
    expect(central.hasUnavailablePrimary).toBe(false);
    expect(central.hasOutdatedOrConflicting).toBe(true);
    expect(central.primarySources.some((s) => s.freshness.state === 'outdated')).toBe(true);

    const unavailable = resolveJurisdictionProfile('unknown_state_id', '2026-12-30');
    expect(unavailable.profile.id).toBe('other_unavailable');
    expect(unavailable.hasUnavailablePrimary).toBe(true);
    expect(unavailable.primarySources).toHaveLength(0);
    expect(unavailable.generalSources.length).toBeGreaterThan(0);
  });
});

describe('URL validation and sensitive-data detection', () => {
  it('accepts blank or clean HTTPS URLs and rejects insecure or credentialed URLs', () => {
    expect(validateOfficialUrl('').valid).toBe(true);
    expect(validateOfficialUrl('https://pgportal.gov.in/').valid).toBe(true);
    expect(validateOfficialUrl('http://pgportal.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@pgportal.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('not a url').valid).toBe(false);
  });

  it('flags Aadhaar-like, PAN, card/bank, email, and OTP/password strings', () => {
    expect(detectSensitiveData('ID 1234 5678 9012')).toHaveLength(1);
    expect(detectSensitiveData('PAN ABCDE1234F')).toHaveLength(1);
    expect(detectSensitiveData('Account 123456789012345')).toHaveLength(1);
    expect(detectSensitiveData('Contact resident@example.org')).toHaveLength(1);
    expect(detectSensitiveData('My OTP is 445566')).toHaveLength(1);
    expect(detectSensitiveData('Ending 4821 — Diary 114/2026')).toHaveLength(0);
  });
});

describe('entry validators, sorting, readiness, and text export', () => {
  it('validates and sorts chronology events chronologically', () => {
    expect(validateChronologyEntry({ date: '', summary: '' }).valid).toBe(false);
    expect(
      validateChronologyEntry({ date: '2026-11-10', summary: 'Shared PAN ABCDE1234F' }).valid,
    ).toBe(false);
    expect(
      validateChronologyEntry({ date: '2026-11-10', summary: 'Filed complaint at counter.' }).valid,
    ).toBe(true);

    const sorted = sortChronology([
      { id: 'b', date: '2026-12-01', summary: 'Second' },
      { id: 'a', date: '2026-10-15', summary: 'First' },
    ]);
    expect(sorted.map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('validates references, records, and questions', () => {
    expect(validateReferenceEntry({ type: '', value: '' }).valid).toBe(false);
    expect(
      validateReferenceEntry({ type: 'Inward / Diary Number', value: 'Ending 4821' }).valid,
    ).toBe(true);
    expect(
      validateReferenceEntry({ type: 'Inward / Diary Number', value: '1234 5678 9012' }).valid,
    ).toBe(false);

    expect(validateRecordItem({ label: '' }).valid).toBe(false);
    expect(validateRecordItem({ label: 'Copy of water bill' }).valid).toBe(true);

    expect(validateQuestionItem({ text: '' }).valid).toBe(false);
    expect(validateQuestionItem({ text: 'When will minutes be issued?' }).valid).toBe(true);
  });

  it('computes readiness, scans state for sensitive data, and generates printable text', () => {
    const state = {
      jurisdictionId: 'bihar',
      officeLabel: 'District PGRO Office',
      hearingFormat: 'in_person',
      hearingDate: '2027-01-12',
      hearingVenue: 'Room 12',
      customPortalUrl: 'https://lokshikayat.bihar.gov.in/',
      chronology: [
        { id: '2', date: '2026-12-05', summary: 'Received reminder slip', recordNote: 'Slip' },
        { id: '1', date: '2026-11-01', summary: 'Filed written grievance', recordNote: 'Receipt' },
      ],
      references: [{ id: 'r1', type: 'Inward / Diary Number', value: 'Diary 42/2026', note: '' }],
      records: PRESET_RECORDS.map((item, idx) => ({ ...item, checked: idx === 0 })),
      questions: PRESET_QUESTIONS.map((item) => ({ ...item })),
    };

    const readiness = computeReadiness(state);
    expect(readiness.completedCount).toBe(5);
    expect(readiness.readyRecords).toBe(1);
    expect(scanAllSensitiveFields(state)).toEqual([]);

    const text = buildPrintableText(state, '2026-12-30');
    expect(text).toContain('PUBLIC GRIEVANCE HEARING PREPARATION CHECKLIST');
    expect(text).toContain(GUIDE_META.disclaimerFull);
    expect(text).toContain('https://lokshikayat.bihar.gov.in/');
    expect(text).toContain('last verified: 2026-12-30');
    expect(text.indexOf('2026-11-01')).toBeLessThan(text.indexOf('2026-12-05'));
    expect(text).toContain('[READY]');
    expect(text).toContain('[PRIORITY]');
    expect(text).toContain('Officer name / designation:');
  });
});

describe('storage failure and recovery handling', () => {
  it('handles missing, corrupt, throwing, and working storage cleanly', () => {
    expect(loadSavedChecklist(null)).toEqual({ ok: false, reason: 'unavailable', data: null });
    expect(saveChecklist({ test: true }, null).ok).toBe(false);
    expect(clearChecklist(null).ok).toBe(false);

    const store = new Map();
    const mockStorage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    };

    expect(loadSavedChecklist(mockStorage)).toEqual({ ok: true, reason: 'empty', data: null });
    expect(saveChecklist({ jurisdictionId: 'up' }, mockStorage).ok).toBe(true);
    expect(loadSavedChecklist(mockStorage)).toEqual({
      ok: true,
      reason: 'loaded',
      data: { jurisdictionId: 'up' },
    });
    expect(clearChecklist(mockStorage).ok).toBe(true);
    expect(loadSavedChecklist(mockStorage).reason).toBe('empty');

    mockStorage.setItem(STORAGE_KEY, '{bad-json');
    expect(loadSavedChecklist(mockStorage).ok).toBe(false);

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    expect(saveChecklist({ ok: false }, quotaStorage).ok).toBe(false);
    expect(clearChecklist(quotaStorage).ok).toBe(false);
  });
});
