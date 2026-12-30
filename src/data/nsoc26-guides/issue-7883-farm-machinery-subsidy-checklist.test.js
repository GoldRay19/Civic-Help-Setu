import { describe, expect, it } from 'vitest';
import guide from './issue-7883-farm-machinery-subsidy-checklist.js';

describe('issue 7883 farm machinery subsidy checklist', () => {
  it('captures state, applicant, scheme year, equipment and official portal', () => {
    expect(guide.id).toBe('7883');
    expect(guide.workflow.fields.map((field) => field.name)).toEqual(expect.arrayContaining(['state', 'district', 'applicantType', 'schemeYear', 'equipment', 'officialPortal', 'windowStatus']));
  });
  it('does not hard-code subsidy rates or guarantee eligibility', () => {
    expect(guide.focus).toMatch(/state circular|scheme year/i);
    expect(guide.summary).toMatch(/never assumes a subsidy amount or approval/i);
    expect(JSON.stringify(guide)).not.toMatch(/\b\d{1,2}%\b|₹\s?\d+/);
  });
  it('uses the official mechanisation portal and protects personal data', () => {
    expect(guide.sourceHints.join(' ')).toMatch(/agrimachinery\.nic\.in/);
    expect(guide.workflow.fields.map((field) => field.label).join(' ')).not.toMatch(/Aadhaar number|bank account number|OTP/i);
  });

  it('keeps the checklist and form schema internally consistent', () => {
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
    const fields = guide.workflow.fields;
    expect(new Set(fields.map((field) => field.name)).size).toBe(fields.length);
    expect(fields.filter((field) => field.type === 'select').every((field) => field.options?.length >= 2)).toBe(true);
  });
  it('includes current scheme-year and prior-approval checks', () => {
    const allText = guide.steps.map((step) => step.detail).join(' ');
    expect(allText).toMatch(/scheme year/i);
    expect(allText).toMatch(/prior approval/i);
    expect(guide.checklist.map((item) => item.label).join(' ')).toMatch(/application window/i);
  });
  it('provides official sources without a guaranteed benefit claim', () => {
    expect(guide.sourceHints.every((hint) => /https?:\/\//.test(hint))).toBe(true);
    expect(guide.summary).not.toMatch(/guaranteed subsidy/i);
  });

});
