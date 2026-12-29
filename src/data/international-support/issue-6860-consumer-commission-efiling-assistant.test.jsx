import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import journey, {
  AUTHORITIES_6860,
  CHECKLIST_GROUPS_6860,
  FRESHNESS_STATUSES_6860,
  buildPreparationSummary_6860,
  validateWorkflowValues_6860,
} from './issue-6860-consumer-commission-efiling-assistant.js';

describe('Issue #6860 consumer-commission-efiling-assistant', () => {
  it('exports complete issue metadata and official https links', () => {
    expect(journey.issue).toBe(6860);
    expect(journey.enhancedByIssue).toBe(6880);
    expect(journey.id).toBe('consumer-commission-efiling-assistant');
    expect(journey.routePath).toBe('/learn/consumer-commission-efiling-assistant');
    expect(journey.tasks.length).toBeGreaterThanOrEqual(5);
    expect(journey.resources.length).toBeGreaterThanOrEqual(2);
    expect(journey.resources[0].url).toBe('https://e-jagriti.gov.in/');
    journey.resources.forEach((resource) => expect(resource.url).toMatch(/^https:\/\//));
    expect(typeof journey.tool).toBe('function');
  });

  it('defines authority matrix, checklist groups, and freshness statuses', () => {
    expect(AUTHORITIES_6860.length).toBeGreaterThanOrEqual(4);
    expect(CHECKLIST_GROUPS_6860.length).toBeGreaterThanOrEqual(3);
    expect(FRESHNESS_STATUSES_6860.length).toBeGreaterThan(0);
  });

  it('validates required workflow fields accurately', () => {
    const missing = validateWorkflowValues_6860({});
    expect(missing.length).toBeGreaterThan(0);

    const complete = {};
    journey.workflow.fields.forEach((field) => {
      if (field.required) {
        complete[field.id] = field.options ? field.options[0] : 'Sample Value';
      }
    });
    expect(validateWorkflowValues_6860(complete)).toEqual([]);
  });

  it('generates a structured, privacy-safe preparation summary with redaction', () => {
    const sampleValues = {};
    journey.workflow.fields.forEach((field) => {
      sampleValues[field.id] = field.options
        ? field.options[0]
        : 'Test entry OTP: 987654 phone 9876543210';
    });
    const firstGroup = CHECKLIST_GROUPS_6860[0];
    const checked = { [firstGroup.heading + ':0']: true };
    const summary = buildPreparationSummary_6860(sampleValues, checked);

    expect(summary).toContain('Issue: #6860 (enhanced by #6880)');
    expect(summary).toContain('AUTHORITY & ESCALATION PATHWAY');
    expect(summary).toContain('[x] ' + firstGroup.items[0]);
    expect(summary).toContain('DISCLAIMER');
    expect(summary).not.toContain('987654');
    expect(summary).not.toContain('9876543210');
  });

  it('embeds the dedicated jurisdiction-aware workspace cleanly with zero h1 tags', () => {
    const Tool = journey.tool;
    const html = renderToStaticMarkup(<Tool />);
    expect(html).toContain('Consumer Commission E-Filing Readiness and Case Progress Assistant');
    expect((html.match(/<h1/g) || []).length).toBe(0);
  });
});
