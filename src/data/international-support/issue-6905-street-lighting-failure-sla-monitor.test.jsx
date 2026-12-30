import { describe, expect, it } from 'vitest';
import journey, {
  AUTHORITIES_6905,
  CHECKLIST_GROUPS_6905,
  FRESHNESS_STATUSES_6905,
  buildPreparationSummary_6905,
  validateWorkflowValues_6905,
} from './issue-6905-street-lighting-failure-sla-monitor.js';

describe('Issue #6905 street-lighting-failure-sla-monitor', () => {
  it('exports complete issue metadata and official https links', () => {
    expect(journey.issue).toBe(6905);
    expect(journey.id).toBe('street-lighting-failure-sla-monitor');
    expect(journey.tasks.length).toBeGreaterThanOrEqual(5);
    expect(journey.resources.length).toBeGreaterThanOrEqual(2);
    journey.resources.forEach((resource) => expect(resource.url).toMatch(/^https:\/\//));
    expect(typeof journey.tool).toBe('function');
  });

  it('defines authority matrix, checklist groups, and freshness statuses', () => {
    expect(AUTHORITIES_6905.length).toBeGreaterThanOrEqual(4);
    expect(CHECKLIST_GROUPS_6905.length).toBeGreaterThanOrEqual(3);
    expect(FRESHNESS_STATUSES_6905.length).toBeGreaterThan(0);
  });

  it('validates required workflow fields accurately', () => {
    const missing = validateWorkflowValues_6905({});
    expect(missing.length).toBeGreaterThan(0);

    const complete = {};
    journey.workflow.fields.forEach((field) => {
      if (field.required) {
        complete[field.id] = field.options ? field.options[0] : 'Sample Value';
      }
    });
    expect(validateWorkflowValues_6905(complete)).toEqual([]);
  });

  it('generates a structured, privacy-safe preparation summary', () => {
    const sampleValues = {};
    journey.workflow.fields.forEach((field) => {
      sampleValues[field.id] = field.options ? field.options[0] : 'Test entry';
    });
    const firstGroup = CHECKLIST_GROUPS_6905[0];
    const checked = { [firstGroup.heading + ':0']: true };
    const summary = buildPreparationSummary_6905(sampleValues, checked);

    expect(summary).toContain('Issue: #6905');
    expect(summary).toContain('AUTHORITY & ESCALATION PATHWAY');
    expect(summary).toContain('[x] ' + firstGroup.items[0]);
    expect(summary).toContain('DISCLAIMER');
  });
});