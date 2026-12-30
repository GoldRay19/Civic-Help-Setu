import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8118-emergency-public-building-structural-hazard-complaint-inspection-followup-tracker.js';
import { buildingHazardFixtures } from '../../features/nsoc26-8118-building-hazard/domainFixtures';
import * as rules from '../../features/nsoc26-8118-building-hazard/domainRules';

describe('issue #8118 public building structural hazard workflow', () => {
  const workflow = guide.workspaceConfig.domainWorkflow;
  it('registers the specialist building hazard panel', () => {
    expect(workflow.domainKey).toBe('building-hazard');
    expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);
  });
  it('does not ask residents to inspect or test structures', () => {
    expect(workflow.boundary).toMatch(/do not enter/i);
    expect(JSON.stringify(workflow.fields)).not.toMatch(/crack measurement|structural test|home address/i);
  });
  it('requires authority source for inspection outcomes', () => {
    expect(rules.canTransition({ status: 'inspection-requested', sourceUrl: '' }, 'inspected', workflow).allowed).toBe(false);
  });
  it('uses synthetic public notice fixtures', () => {
    expect(buildingHazardFixtures.length).toBeGreaterThanOrEqual(3);
    expect(buildingHazardFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
