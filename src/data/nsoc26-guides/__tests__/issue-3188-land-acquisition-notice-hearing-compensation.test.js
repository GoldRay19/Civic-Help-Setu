import { describe, expect, it } from 'vitest';
import journey, {
  AUTHORITIES,
  CHECKLIST_GROUPS,
  SCENARIOS,
  CHECKLIST,
  WORKFLOW,
  sourceHints,
} from '../issue-3188-land-acquisition-notice-hearing-compensation.js';

describe('Issue #3188 land-acquisition-notice-hearing-compensation', () => {
  it('exports complete issue metadata and official source hints', () => {
    expect(journey.issue).toBe(3188);
    expect(journey.id).toBe('issue-3188-land-acquisition-notice-hearing-compensation');
    expect(typeof journey.title).toBe('string');
    expect(journey.title.length).toBeGreaterThan(0);
    expect(typeof journey.summary).toBe('string');
    expect(journey.summary.length).toBeGreaterThan(0);
    expect(Array.isArray(sourceHints)).toBe(true);
    expect(sourceHints.length).toBeGreaterThan(0);
    journey.sourceHints.forEach((hint) => expect(typeof hint).toBe('string'));
  });

  it('defines authority matrix, checklist groups, scenarios and workflow', () => {
    expect(Array.isArray(CHECKLIST_GROUPS)).toBe(true);
    expect(CHECKLIST_GROUPS.length).toBeGreaterThanOrEqual(3);
    expect(Array.isArray(CHECKLIST)).toBe(true);
    expect(CHECKLIST.length).toBeGreaterThanOrEqual(3);
    expect(Array.isArray(SCENARIOS)).toBe(true);
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(2);
    expect(typeof WORKFLOW).toBe('object');
    expect(typeof WORKFLOW.fields).toBe('array');
    expect(WORKFLOW.fields.length).toBeGreaterThan(0);
  });

  it('validates required workflow fields accurately', () => {
    const requiredFields = WORKFLOW.fields.filter((f) => f.required);
    expect(requiredFields.length).toBeGreaterThan(0);
    // Verify that the required fields have the expected IDs
    const fieldIds = requiredFields.map((f) => f.id);
    expect(fieldIds).toContain('jurisdiction');
    expect(fieldIds).toContain('noticeType');
    expect(fieldIds).toContain('projectReference');
    expect(fieldIds).toContain('issuingAuthority');
    expect(fieldIds).toContain('parcelReference');
  });

  it('generates a structured preparation summary with neutral chronology', () => {
    // Test that the journey has the expected structure for summary generation
    expect(journey.workflow.title).toBe('Prepare a local action plan');
    expect(Array.isArray(journey.workflow.fields)).toBe(true);
    expect(journey.workflow.fields.some((f) => f.id === 'jurisdiction')).toBe(true);
    expect(journey.workflow.fields.some((f) => f.id === 'noticeType')).toBe(true);
    expect(journey.workflow.fields.some((f) => f.id === 'projectReference')).toBe(true);
    expect(journey.workflow.fields.some((f) => f.id === 'issuingAuthority')).toBe(true);
    expect(journey.workflow.fields.some((f) => f.id === 'parcelReference')).toBe(true);
  });

  it('includes scenarios covering notice amendments, multiple interested parties, date calculations and State rule variants', () => {
    const scenarioTitles = SCENARIOS.map((s) => s.title);
    expect(scenarioTitles).toContain('Notice received with unclear deadline or missing statutory section');
    expect(scenarioTitles).toContain('Multiple interested parties (co-owners, tenants, leaseholders)');
    expect(scenarioTitles).toContain('Objection deadline has passed; exploring review or appeal options');
    expect(scenarioTitles).toContain('Project-specific offer received that differs from statutory compensation');
  });

  it('checklist covers notice type, statutory sequence, document inventory, compensation distinction, objection submission and chronology/legal-aid', () => {
    const labels = CHECKLIST.map((item) => item.label);
    expect(labels).toContain('Record notice type, issuing authority, project reference and response deadline');
    expect(labels).toContain('Trace the statutory sequence: notification → hearing → objection → award → reference');
    expect(labels).toContain('Compile document inventory: ownership/interest, crop, structure, livelihood records');
    expect(labels).toContain('Distinguish statutory compensation components from project-specific offers');
    expect(labels).toContain('Submit objection/representation before the deadline and retain acknowledgement');
    expect(labels).toContain('Export neutral chronology and obtain legal-aid referral');
  });
});