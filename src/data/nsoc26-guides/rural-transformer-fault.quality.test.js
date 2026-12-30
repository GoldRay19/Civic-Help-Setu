import { describe, expect, it } from 'vitest';
import guide from './issue-7886-rural-transformer-fault-reporting.js';

const requiredText = (value) => typeof value === 'string' && value.trim().length > 12;
const allText = (items) => items.every((item) => requiredText(item));

describe('Rural Transformer Fault Reporting guide content quality', () => {
  it('exports a complete guide object', () => {
    expect(guide).toBeTruthy();
    expect(guide).toEqual(expect.objectContaining({ id: expect.any(String), title: expect.any(String), summary: expect.any(String), steps: expect.any(Array), checklist: expect.any(Array), scenarios: expect.any(Array), sourceHints: expect.any(Array), workflow: expect.any(Object) }));
  });
  it('has a stable page component and a descriptive title', () => {
    expect(guide.pageComponent).toBeTruthy();
    expect(guide.title.toLowerCase()).toContain('rural');
  });
  it('explains the scope without promising a government outcome', () => {
    expect(requiredText(guide.summary)).toBe(true);
    expect(requiredText(guide.focus)).toBe(true);
    expect(requiredText(guide.jurisdictionNote)).toBe(true);
  });
  it('provides a multi-step process with actionable details', () => {
    expect(guide.steps.length).toBeGreaterThanOrEqual(5);
    guide.steps.forEach((step) => {
      expect(requiredText(step.title)).toBe(true);
      expect(requiredText(step.detail)).toBe(true);
    });
    expect(new Set(guide.steps.map((step) => step.title)).size).toBe(guide.steps.length);
  });
  it('provides distinct checklist items with explanatory detail', () => {
    expect(guide.checklist.length).toBeGreaterThanOrEqual(6);
    guide.checklist.forEach((item) => {
      expect(requiredText(item.id)).toBe(true);
      expect(requiredText(item.label)).toBe(true);
      expect(requiredText(item.detail)).toBe(true);
    });
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
  it('covers realistic exception scenarios', () => {
    expect(guide.scenarios.length).toBeGreaterThanOrEqual(3);
    guide.scenarios.forEach((scenario) => {
      expect(requiredText(scenario.title)).toBe(true);
      expect(requiredText(scenario.response)).toBe(true);
    });
    expect(new Set(guide.scenarios.map((scenario) => scenario.title)).size).toBe(guide.scenarios.length);
  });
  it('identifies source hints without fabricating contact numbers', () => {
    expect(guide.sourceHints.length).toBeGreaterThanOrEqual(2);
    expect(allText(guide.sourceHints)).toBe(true);
    guide.sourceHints.forEach((hint) => expect(hint).not.toMatch(/\b\d{10}\b/));
  });
  it('defines a complete local workflow', () => {
    expect(requiredText(guide.workflow.heading)).toBe(true);
    expect(requiredText(guide.workflow.description)).toBe(true);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(5);
    expect(guide.workflow.nextSteps.length).toBeGreaterThanOrEqual(4);
    guide.workflow.fields.forEach((field) => {
      expect(requiredText(field.name)).toBe(true);
      expect(requiredText(field.label)).toBe(true);
      expect(typeof field.required).toBe('boolean');
    });
    expect(new Set(guide.workflow.fields.map((field) => field.name)).size).toBe(guide.workflow.fields.length);
    expect(allText(guide.workflow.nextSteps)).toBe(true);
  });
  it('uses supported field types and non-empty select choices', () => {
    guide.workflow.fields.forEach((field) => {
      if (field.type) expect(['text', 'date', 'select', 'textarea', 'number', 'email', 'tel'].includes(field.type)).toBe(true);
      if (field.type === 'select') {
        expect(Array.isArray(field.options)).toBe(true);
        expect(field.options.length).toBeGreaterThan(1);
        expect(allText(field.options)).toBe(true);
      }
    });
  });
  it('does not embed private personal data in sample content', () => {
    const text = JSON.stringify(guide);
    expect(text).not.toMatch(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/);
    expect(text).not.toMatch(/\b\d{12}\b/);
    expect(text).not.toMatch(/\b\d{10}\b/);
    expect(text).not.toMatch(/password\s*[:=]/i);
  });
  it('uses unique stable identifiers across all checklist entries', () => {
    const ids = guide.checklist.map((item) => item.id);
    expect(ids.every((id) => /^[a-z0-9-]+$/.test(id))).toBe(true);
    expect(ids.length).toBe(new Set(ids).size);
  });
  it('keeps all step titles concise enough for a guide interface', () => {
    guide.steps.forEach((step) => expect(step.title.length).toBeLessThan(100));
  });
  it('keeps checklist labels concise enough for responsive layouts', () => {
    guide.checklist.forEach((item) => expect(item.label.length).toBeLessThan(120));
  });
  it('keeps scenario titles concise and responses useful', () => {
    guide.scenarios.forEach((scenario) => {
      expect(scenario.title.length).toBeLessThan(110);
      expect(scenario.response.length).toBeGreaterThan(30);
    });
  });
  it('has no empty workflow instructions', () => {
    expect(guide.workflow.nextSteps.every((step) => step.trim().length > 20)).toBe(true);
  });
  it('provides enough information to support an offline preparation session', () => {
    const words = [guide.summary, guide.focus, guide.jurisdictionNote, ...guide.steps.map((s) => s.detail), ...guide.checklist.map((c) => c.detail), ...guide.scenarios.map((s) => s.response), ...guide.workflow.nextSteps].join(' ').split(/\s+/);
    expect(words.length).toBeGreaterThan(220);
  });
});
