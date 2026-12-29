// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CATEGORY_CORRECTION_REASONS,
  ESCALATION_LADDER,
  EVIDENCE_CHECKLIST_ITEMS,
  MUNICIPALITY_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizeCaseRecordForStorage,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAssessmentInput,
  validateCategoryCorrectionInput,
  validatePaymentEntry,
  validateSourceCorrectionDraft,
  validateSourceEntry,
} from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState, STORAGE_KEY } from './storage.js';

describe('catalog referential integrity & schema validation', () => {
  it('validates every entry in OFFICIAL_SOURCES', () => {
    const ids = new Set();
    for (const source of OFFICIAL_SOURCES) {
      expect(ids.has(source.id)).toBe(false);
      ids.add(source.id);
      const result = validateSourceEntry(source);
      expect(result.valid, `${source.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('links every municipality, rebate, correction reason, checklist item, and escalation step to a valid source', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const profile of MUNICIPALITY_PROFILES) {
      expect(sourceIds.has(profile.portalSourceId)).toBe(true);
      expect(sourceIds.has(profile.rulesSourceId)).toBe(true);
      for (const rebate of profile.rebates) {
        expect(sourceIds.has(rebate.sourceId)).toBe(true);
      }
    }
    for (const reason of CATEGORY_CORRECTION_REASONS) {
      expect(sourceIds.has(reason.sourceId)).toBe(true);
    }
    for (const ev of EVIDENCE_CHECKLIST_ITEMS) {
      expect(sourceIds.has(ev.sourceId)).toBe(true);
    }
    for (const step of ESCALATION_LADDER) {
      expect(sourceIds.has(step.sourceId)).toBe(true);
    }
  });

  it('rejects impossible calendar dates and malformed inputs', () => {
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-12-29')).toBe(true);

    expect(validateAssessmentInput({ areaSqFt: '0' }).valid).toBe(false);
    expect(validateAssessmentInput({ areaSqFt: '1200', claimedRebatePercent: '120' }).valid).toBe(false);
    expect(validateAssessmentInput({ areaSqFt: '1200', claimedRebatePercent: '60' }).warnings.length).toBeGreaterThan(0);

    expect(validateCategoryCorrectionInput({ currentCategory: 'a', claimedCategory: 'b', noticeDate: '2026-02-30' }).valid).toBe(false);
    expect(validatePaymentEntry({ amount: '-10' }).valid).toBe(false);
    expect(validatePaymentEntry({ amount: '100', date: '2026-04-01', financialYear: '2026' }).valid).toBe(false);
    expect(validateSourceCorrectionDraft({ jurisdiction: 'MCD', issueType: 'broken', officialUrl: 'http://example.com', summary: 'Long enough description text.' }).valid).toBe(false);
  });
});

describe('privacy & redaction helpers', () => {
  it('redacts Aadhaar, PAN, phone, email, UPI, IFSC, OTP, property refs, bank accounts, and house numbers', () => {
    const raw =
      'Flat 12B Aadhaar 2345 6789 0123 PAN ABCDE1234F phone +91 9876543210 email citizen@example.com UPI rahul@okicici IFSC HDFC0001234 OTP: 482910 A/C: 123456789012 PID-99887766 UPIC12345678 CHALLAN: 77889900';
    const findings = detectSensitiveData(raw);
    expect(findings.length).toBeGreaterThanOrEqual(5);

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.com');
    expect(redacted).not.toContain('rahul@okicici');
    expect(redacted).not.toContain('HDFC0001234');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('PID-99887766');
    expect(redacted).not.toContain('UPIC12345678');
  });

  it('allows only HTTPS URLs without credentials and neutralizes CSV formulas', () => {
    expect(safeHttpsUrl('https://mcdonline.nic.in/')).toBe('https://mcdonline.nic.in/');
    expect(safeHttpsUrl('http://mcdonline.nic.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('https://user:pass@mcdonline.nic.in/')).toBe('');
    expect(escapeCsvCell('=CMD("x")')).toMatch(/^"'=CMD/);
  });
});

describe('storage persistence & corruption recovery', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGuideState();
  });

  it('redacts sensitive fields before saving and recovers from corrupt JSON', () => {
    saveGuideState({
      municipalityId: 'ka-bbmp',
      applicantRole: 'authorised_representative',
      freeTextSummary: 'Call 9876543210 PAN ABCDE1234F',
      payments: [{ id: '1', label: 'May receipt', note: 'UTR1234567890', amount: '1200', status: 'settled' }],
      cases: [
        sanitizeCaseRecordForStorage({
          id: 'c1',
          title: 'Case PID123456',
          applicantRole: 'authorised_representative',
          note: 'email a@b.com',
        }),
      ],
    });

    const rawSaved = window.localStorage.getItem(STORAGE_KEY);
    expect(rawSaved).not.toContain('9876543210');
    expect(rawSaved).not.toContain('ABCDE1234F');
    expect(rawSaved).not.toContain('UTR1234567890');
    expect(rawSaved).not.toContain('PID123456');

    const loaded = loadGuideState();
    expect(loaded.recoveredFromError).toBe(false);
    expect(loaded.state.municipalityId).toBe('ka-bbmp');
    expect(loaded.state.applicantRole).toBe('authorised_representative');

    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    const recovered = loadGuideState();
    expect(recovered.recoveredFromError).toBe(true);
    expect(recovered.state.municipalityId).toBe('dl-mcd');
  });
});
