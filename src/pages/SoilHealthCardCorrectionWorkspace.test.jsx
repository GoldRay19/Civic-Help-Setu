import { describe, expect, it } from 'vitest';
import {
  WORKSPACE,
  buildExport,
  buildFollowUpMessage,
  cleanText,
  createTimelineEntry,
  isValidDate,
  safeFileName,
  validateForm,
} from './SoilHealthCardCorrectionWorkspace.jsx';

describe('soil health card correction workspace validation and exports', () => {
  it('rejects calendar rollover dates rather than accepting JavaScript date normalization', () => {
    expect(isValidDate('2024-02-29')).toBe(true);
    expect(isValidDate('2025-02-29')).toBe(false);
    expect(isValidDate('2026-04-31')).toBe(false);
    expect(isValidDate('2026-13-01')).toBe(false);
    expect(isValidDate('tomorrow')).toBe(false);
    expect(isValidDate('')).toBe(true);
  });

  it('normalizes untrusted free text and removes control characters', () => {
    expect(cleanText('  Plot <script>\n  name  ')).toBe('Plot script name');
    expect(cleanText(null)).toBe('');
    expect(cleanText('Block\u0000Name')).toBe('Block Name');
  });

  it('creates filesystem-safe export names', () => {
    expect(safeFileName('Soil Health Card / Correction')).toBe('soil-health-card-correction');
    expect(safeFileName('  District #4  ')).toBe('district-4');
  });

  it('validates date fields and rejects overlong values', () => {
    const invalid = Object.fromEntries(WORKSPACE.fields.map((field) => [field, '']));
    invalid['Request date'] = '2025-02-29';
    invalid['Follow-up date'] = '2026-03-01';
    expect(validateForm(invalid)['Request date']).toMatch(/valid calendar date/i);
    const long = { ...invalid, Village: 'x'.repeat(241) };
    expect(Object.values(validateForm(long)).join(' ')).toMatch(/240 characters/i);
  });

  it('builds a neutral follow-up message without carrying markup or control characters', () => {
    const form = Object.fromEntries(WORKSPACE.fields.map((field) => [field, '']));
    form.Village = '<script>\nVillage';
    const message = buildFollowUpMessage(form);
    expect(message).toContain('Village: script Village');
    expect(message).not.toContain('<script>');
  });

  it('exports a clearly non-official preparation note with checklist and privacy notice', () => {
    const text = buildExport({}, [], '', []);
    expect(text).toContain('not an official application');
    expect(text).toContain('Aadhaar');
    expect(text).toContain('CHECKLIST');
    expect(text).toContain(WORKSPACE.title);
  });

  it('creates a dated follow-up entry with a stable record shape', () => {
    const entry = createTimelineEntry('Called the agriculture office');
    expect(entry).toMatchObject({ text: 'Called the agriculture office' });
    expect(entry.id).toBeTruthy();
    expect(isValidDate(entry.date)).toBe(true);
  });
});
