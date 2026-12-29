import { describe, expect, it } from 'vitest';
import journey, {
  AUTHORITIES_6859,
  CHECKLIST_GROUPS_6859,
  FRESHNESS_STATUSES_6859,
  buildPreparationSummary_6859,
  validateWorkflowValues_6859,
} from './issue-6859-child-protection-service-referral.js';

describe('Issue #6859 child-protection-service-referral (enhanced by #6879)', () => {
  it('exports complete issue metadata, route path, and official https links', () => {
    expect(journey.issue).toBe(6859);
    expect(journey.enhancedByIssue).toBe(6879);
    expect(journey.id).toBe('child-protection-service-referral');
    expect(journey.routePath).toBe('/learn/child-protection-service-referral');
    expect(journey.tasks.length).toBeGreaterThanOrEqual(5);
    expect(journey.resources.length).toBeGreaterThanOrEqual(4);
    journey.resources.forEach((resource) => expect(resource.url).toMatch(/^https:\/\//));
    expect(typeof journey.tool).toBe('function');
  });

  it('defines authority matrix, checklist groups, and freshness statuses', () => {
    expect(AUTHORITIES_6859.length).toBeGreaterThanOrEqual(4);
    expect(CHECKLIST_GROUPS_6859.length).toBeGreaterThanOrEqual(3);
    expect(FRESHNESS_STATUSES_6859.length).toBeGreaterThan(0);
  });

  it('validates required workflow fields accurately', () => {
    const missing = validateWorkflowValues_6859({});
    expect(missing.length).toBeGreaterThan(0);

    const complete = {};
    journey.workflow.fields.forEach((field) => {
      if (field.required) {
        complete[field.id] = field.options ? field.options[0] : 'Sample Value';
      }
    });
    expect(validateWorkflowValues_6859(complete)).toEqual([]);
  });

  it('generates a structured, PII-redacted preparation summary with JJ Act Sec 74 notice', () => {
    const sampleValues = {
      jurisdiction: 'Maharashtra — Pune',
      referenceId: 'REF-MH-2026-XX04',
      stage: 'Confirm official authority & local route',
      authorityLevel: 'District',
      summaryNotes: 'Child: Test Minor, phone 9876543210, Aadhaar 1234 5678 9012, email a@b.com',
    };
    const firstGroup = CHECKLIST_GROUPS_6859[0];
    const checked = { [`${firstGroup.heading}:0`]: true };
    const summary = buildPreparationSummary_6859(sampleValues, checked);

    expect(summary).toContain('Issue: #6859 (enhanced by #6879)');
    expect(summary).toContain('AUTHORITY & ESCALATION PATHWAY');
    expect(summary).toContain(`[x] ${firstGroup.items[0]}`);
    expect(summary).toContain('JJ Act Section 74');
    expect(summary).toContain('DISCLAIMER');
    expect(summary).not.toContain('Test Minor');
    expect(summary).not.toContain('9876543210');
    expect(summary).not.toContain('1234 5678 9012');
    expect(summary).not.toContain('a@b.com');
  });
});
