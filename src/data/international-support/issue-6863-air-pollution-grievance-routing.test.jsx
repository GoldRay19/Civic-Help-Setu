import { describe, expect, it } from 'vitest';
import journey, {
  AUTHORITIES_6863,
  CHECKLIST_GROUPS_6863,
  FRESHNESS_STATUSES_6863,
  buildPreparationSummary_6863,
  validateWorkflowValues_6863,
} from './issue-6863-air-pollution-grievance-routing.js';

describe('Issue #6863 / #6883 air-pollution-grievance-routing journey', () => {
  it('exports complete issue metadata and verified official HTTPS source metadata', () => {
    expect(journey.issue).toBe(6863);
    expect(journey.id).toBe('air-pollution-grievance-routing');
    expect(journey.tasks.length).toBeGreaterThanOrEqual(5);
    expect(journey.resources.length).toBeGreaterThanOrEqual(4);
    journey.resources.forEach((resource) => {
      expect(resource.url).toMatch(/^https:\/\//);
      expect(resource.authority).toBeTruthy();
      expect(resource.jurisdiction).toBeTruthy();
      expect(resource.ruleVersion).toBeTruthy();
      expect(resource.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
    expect(typeof journey.tool).toBe('function');
  });

  it('defines multi-level authority matrix, checklist groups, and freshness statuses', () => {
    expect(AUTHORITIES_6863.length).toBeGreaterThanOrEqual(5);
    expect(CHECKLIST_GROUPS_6863.length).toBeGreaterThanOrEqual(3);
    expect(FRESHNESS_STATUSES_6863).toEqual(
      expect.arrayContaining(['active', 'stale', 'conflicting', 'expired', 'unverified', 'unavailable'])
    );
  });

  it('validates required workflow fields accurately', () => {
    const missing = validateWorkflowValues_6863({});
    expect(missing.length).toBe(3);

    const complete = {};
    journey.workflow.fields.forEach((field) => {
      if (field.required) {
        complete[field.id] = field.options ? field.options[0] : 'Sample Value';
      }
    });
    expect(validateWorkflowValues_6863(complete)).toEqual([]);
  });

  it('generates a structured, privacy-safe summary that redacts sensitive patterns', () => {
    const sampleValues = {
      stateId: 'Delhi (NCT)',
      categoryId: 'Construction / demolition dust or uncovered debris',
      stage: 'Preparing evidence & finding the right authority',
      referenceId: 'A1234567',
      summaryNotes: 'Contact me at resident@example.com or 9876543210; Aadhaar 1234 5678 9012',
    };
    const firstGroup = CHECKLIST_GROUPS_6863[0];
    const checked = { [`${firstGroup.heading}:0`]: true };
    const summary = buildPreparationSummary_6863(sampleValues, checked);

    expect(summary).toContain('Issue: #6863 / #6883');
    expect(summary).toContain('AUTHORITY & ESCALATION PATHWAY');
    expect(summary).toContain(`[x] ${firstGroup.items[0]}`);
    expect(summary).toContain('DISCLAIMER');
    expect(summary).toContain('PRIVACY REDACTION NOTICE');
    expect(summary).not.toContain('resident@example.com');
    expect(summary).not.toContain('9876543210');
    expect(summary).not.toContain('1234 5678 9012');
    expect(summary).not.toContain('A1234567');
  });
});
