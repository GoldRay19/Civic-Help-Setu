import { describe, expect, it } from 'vitest';
import guide from './issue-7886-rural-transformer-fault-reporting.js';

describe('issue 7886 rural transformer fault guide', () => {
  it('provides a session-only report workflow with utility and location fields', () => {
    expect(guide.id).toBe('7886');
    expect(guide.workflow.fields.map((field) => field.name)).toEqual(expect.arrayContaining(['state', 'district', 'village', 'utility', 'faultType']));
  });
  it('includes safety-first instructions and escalation without invented DISCOM contacts', () => {
    expect(guide.focus).toMatch(/never touch|never approach/i);
    expect(guide.steps.map((step) => step.detail).join(' ')).toMatch(/Consumer Grievance|Ombudsman|SERC/i);
    expect(guide.sourceHints.join(' ')).toMatch(/cea.nic.in/);
    expect(guide.sourceHints.join(' ')).not.toMatch(/1800[- ]?\d{6,}/);
  });
  it('does not request credentials or full consumer identifiers', () => {
    const labels = guide.workflow.fields.map((field) => field.label).join(' ');
    expect(labels).not.toMatch(/password|OTP|Aadhaar|bank account/i);
  });

  it('keeps checklist identifiers unique and every prompt actionable', () => {
    const ids = guide.checklist.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(guide.checklist.every((item) => item.label.trim() && item.detail.trim())).toBe(true);
  });
  it('provides usable workflow controls with unique names and select options', () => {
    const fields = guide.workflow.fields;
    expect(new Set(fields.map((field) => field.name)).size).toBe(fields.length);
    expect(fields.filter((field) => field.type === 'select').every((field) => field.options?.length >= 2)).toBe(true);
    expect(guide.workflow.nextSteps.length).toBeGreaterThanOrEqual(4);
  });
  it('keeps all source hints as navigable HTTP(S) references', () => {
    expect(guide.sourceHints.every((hint) => /https?:\/\//.test(hint))).toBe(true);
  });

});
