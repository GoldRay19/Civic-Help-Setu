import { describe, expect, it } from 'vitest';
import guide from './issue-7881-rural-self-help-group-scheme-hub.js';

describe('issue 7881 rural self-help group scheme hub', () => {
  it('captures local jurisdiction, group stage, role and support need', () => {
    expect(guide.id).toBe('7881');
    expect(guide.workflow.fields.map((field) => field.name)).toEqual(expect.arrayContaining(['state', 'district', 'block', 'groupStage', 'role', 'supportNeed']));
  });
  it('separates group finance components and avoids guaranteed funding claims', () => {
    expect(guide.focus).toMatch(/not automatic individual cash grants/i);
    expect((guide.focus + ' ' + guide.steps.map((step) => step.detail).join(' '))).toMatch(/revolving fund, community investment fund, credit/i);
    expect(guide.scenarios.map((scenario) => scenario.response).join(' ')).toMatch(/Do not pay|Do not assume/i);
  });
  it('provides official mission sources and avoids member banking data collection', () => {
    expect(guide.sourceHints.join(' ')).toMatch(/rural.gov.in/);
    const labels = guide.workflow.fields.map((field) => field.label).join(' ');
    expect(labels).not.toMatch(/Aadhaar|account number|IFSC|OTP|password/i);
  });

  it('keeps the role-based form schema unique and usable', () => {
    const fields = guide.workflow.fields;
    expect(new Set(fields.map((field) => field.name)).size).toBe(fields.length);
    expect(fields.filter((field) => field.type === 'select').every((field) => field.options?.length >= 2)).toBe(true);
    expect(guide.workflow.nextSteps.length).toBeGreaterThanOrEqual(4);
  });
  it('keeps checklist identifiers unique and distinguishes group finance components', () => {
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
    const text = guide.steps.map((step) => step.detail).join(' ');
    expect(text).toMatch(/Revolving Fund/i);
    expect(text).toMatch(/Community Investment Fund/i);
    expect(text).toMatch(/bank linkage/i);
  });
  it('uses official source references and avoids guaranteed funding language', () => {
    expect(guide.sourceHints.every((hint) => /https?:\/\//.test(hint))).toBe(true);
    expect(guide.focus).toMatch(/not automatic individual cash grants/i);
  });

});
