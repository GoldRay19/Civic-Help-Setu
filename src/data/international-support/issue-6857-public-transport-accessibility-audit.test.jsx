import { describe, expect, it } from 'vitest';
import journey, {
  AUTHORITIES_6857,
  CHECKLIST_GROUPS_6857,
  FRESHNESS_STATUSES_6857,
  buildPreparationSummary_6857,
  validateWorkflowValues_6857,
} from './issue-6857-public-transport-accessibility-audit.js';

describe('Issue #6857 public-transport-accessibility-audit (enhanced by #6877)', () => {
  it('exports complete issue metadata, route path, and official https links', () => {
    expect(journey.issue).toBe(6857);
    expect(journey.enhancedByIssue).toBe(6877);
    expect(journey.id).toBe('public-transport-accessibility-audit');
    expect(journey.routePath).toBe('/learn/public-transport-accessibility-audit');
    expect(journey.tasks.length).toBeGreaterThanOrEqual(5);
    expect(journey.resources.length).toBeGreaterThanOrEqual(6);
    journey.resources.forEach((resource) => expect(resource.url).toMatch(/^https:\/\//));
    expect(typeof journey.tool).toBe('function');
  });

  it('defines authority matrix, checklist groups, and freshness statuses', () => {
    expect(AUTHORITIES_6857.length).toBeGreaterThanOrEqual(4);
    expect(CHECKLIST_GROUPS_6857.length).toBeGreaterThanOrEqual(3);
    expect(FRESHNESS_STATUSES_6857.length).toBeGreaterThan(0);
  });

  it('validates required workflow fields accurately', () => {
    const missing = validateWorkflowValues_6857({});
    expect(missing.length).toBeGreaterThan(0);

    const complete = {};
    journey.workflow.fields.forEach((field) => {
      if (field.required) {
        complete[field.id] = field.options ? field.options[0] : 'Sample Value';
      }
    });
    expect(validateWorkflowValues_6857(complete)).toEqual([]);
  });

  it('generates a structured, PII-redacted preparation summary', () => {
    const sampleValues = {
      jurisdiction: 'Maharashtra — Pune Municipal limits',
      transportMode: 'City / Municipal Bus & Bus Stop',
      referenceId: 'DEPOT-ACK-2026-XX04',
      stage: 'Submitted / awaiting official response',
      authorityLevel: 'Local / Field',
      summaryNotes:
        'Passenger name: Ravi Sample, Aadhaar 2345 6789 0123, UDID: KA1234567890, PNR: 4512345678, MH12AB1234, phone 9876543210, email commuter@example.com',
    };
    const firstGroup = CHECKLIST_GROUPS_6857[0];
    const checked = { [`${firstGroup.heading}:0`]: true };
    const summary = buildPreparationSummary_6857(sampleValues, checked);

    expect(summary).toContain('Issue: #6857 (enhanced by #6877)');
    expect(summary).toContain('AUTHORITY & ESCALATION PATHWAY');
    expect(summary).toContain(`[x] ${firstGroup.items[0]}`);
    expect(summary).toContain('DISCLAIMER');
    expect(summary).not.toContain('Ravi Sample');
    expect(summary).not.toContain('2345 6789 0123');
    expect(summary).not.toContain('KA1234567890');
    expect(summary).not.toContain('4512345678');
    expect(summary).not.toContain('MH12AB1234');
    expect(summary).not.toContain('9876543210');
    expect(summary).not.toContain('commuter@example.com');
  });
});
