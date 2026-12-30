import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8136-emergency-public-sanitation-worker-safety-complaint-support-navigator.js';
import { sanitationSupportFixtures } from '../../features/nsoc26-8136-sanitation-worker/domainFixtures';
import * as rules from '../../features/nsoc26-8136-sanitation-worker/domainRules';

describe('issue #8136 sanitation worker safety and support workflow', () => {
  const workflow = guide.workspaceConfig.domainWorkflow;
  it('registers the specialist panel and issue-specific rule module', () => {
    expect(workflow.domainKey).toBe('sanitation-worker');
    expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);
  });
  it('does not request worker names, phone numbers or identity documents', () => {
    expect(JSON.stringify(workflow.fields)).not.toMatch(/worker name|phone number|aadhaar|employee id/i);
  });
  it('separates workplace safety, wage/relief and service grievance pathways', () => {
    expect(workflow.fields.find((field) => field.name === 'issueCategory').options).toEqual(expect.arrayContaining(['Protective support unavailable','Wage or relief delay']));
    expect(rules.suggestSupportRoute('Wage or relief delay')).toContain('Labour department');
  });
  it('includes synthetic examples only', () => {
    expect(sanitationSupportFixtures.length).toBeGreaterThanOrEqual(3);
    expect(sanitationSupportFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
  it('states that hazardous work instructions are out of scope', () => {
    expect(workflow.boundary).toMatch(/does not provide hazardous work instructions/i);
  });
});
