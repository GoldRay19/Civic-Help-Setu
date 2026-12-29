import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  containsSensitiveData,
  escapeCsvCell,
  redactSensitiveText,
  safeHelplineHref,
  safeOfficialHttpsUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionDraft,
  validateNavigatorInput,
  validateSourceRecord,
} from './schema.js';
import { STORAGE_KEY, loadLocalDraft, saveLocalDraft, withdrawConsentAndClearStorage } from './storage.js';

describe('privacy, schema, and catalog integrity', () => {
  it('validates every catalog source record conforms to schema and HTTPS-only URLs', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      const check = validateSourceRecord(src);
      expect(check.valid, `${src.id}: ${check.errors.join(', ')}`).toBe(true);
      if (src.url) {
        expect(safeOfficialHttpsUrl(src.url)).toMatch(/^https:\/\//);
      }
    });
  });

  it('rejects unsafe URL protocols and allows valid emergency tel links', () => {
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialHttpsUrl('http://morth.nic.in/')).toBe('');
    expect(safeOfficialHttpsUrl('data:text/html,<script>1</script>')).toBe('');
    expect(safeOfficialHttpsUrl('https://morth.nic.in/')).toBe('https://morth.nic.in/');
    expect(safeHelplineHref('112')).toBe('tel:112');
    expect(safeHelplineHref('javascript:112')).toBe('');
  });

  it('redacts personal, financial, vehicle, licence, and FIR/MLC/TMS identifiers', () => {
    const sample =
      'Aadhaar 1234 5678 9012, DL MH1220110012345, Plate MH 12 AB 1234, IFSC SBIN0001234, UPI ram@oksbi, FIR: 123/2026, TMS-998877, email a@b.com, phone 9876543210';
    expect(containsSensitiveData(sample)).toBe(true);
    const clean = redactSensitiveText(sample);
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('MH1220110012345');
    expect(clean).not.toContain('MH 12 AB 1234');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('ram@oksbi');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('a@b.com');
  });

  it('escapes spreadsheet formula injection characters in CSV cells', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('Safe text')).toBe('"Safe text"');
  });

  it('validates ISO dates, scenario inputs, and correction drafts strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);

    expect(validateNavigatorInput({ vehicleStatus: 'bogus' }).valid).toBe(false);
    expect(validateCorrectionDraft({ category: 'broken_or_moved_link', jurisdiction: 'DL', summary: 'too short' }).valid).toBe(false);
    expect(
      validateCorrectionDraft({
        category: 'broken_or_moved_link',
        jurisdiction: 'DL',
        officialUrl: 'http://insecure.gov.in',
        summary: 'Link moved to a new official portal path.',
      }).valid,
    ).toBe(false);
  });

  it('enforces opt-in consent gate and clears memory/localStorage on withdrawal', () => {
    withdrawConsentAndClearStorage();
    expect(saveLocalDraft({ jurisdiction: 'KA' }, false).saved).toBe(false);
    expect(loadLocalDraft()).toBeNull();

    const ok = saveLocalDraft({ jurisdiction: 'KA', checkedIds: ['doc-mlc', 'bad-id'] }, true);
    expect(ok.saved).toBe(true);
    const loaded = loadLocalDraft();
    expect(loaded.jurisdiction).toBe('KA');
    expect(loaded.checkedIds).toEqual(['doc-mlc']);
    expect(STORAGE_KEY).toContain('road-accident-navigator');

    withdrawConsentAndClearStorage();
    expect(loadLocalDraft()).toBeNull();
  });
});
