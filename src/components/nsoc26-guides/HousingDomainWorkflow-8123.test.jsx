import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8123-emergency-public-housing-habitability-inspection-temporary-accommodation-referral.js';
import { housingFixtures } from '../../features/nsoc26-8123-housing/domainFixtures';
import * as rules from '../../features/nsoc26-8123-housing/domainRules';

describe('issue #8123 housing habitability and temporary accommodation navigator', () => {
  const workflow = guide.workspaceConfig.domainWorkflow;

  it('registers the specialist housing workflow', () => {
    expect(workflow.domainKey).toBe('housing-habitability');
    expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);
  });

  it('uses broad-area fields and avoids private addresses', () => {
    expect(JSON.stringify(workflow.fields)).not.toMatch(/home address|flat number|tenant name/i);
  });

  it('does not make structural or habitability safety determinations', () => {
    expect(workflow.boundary).toMatch(/does not certify/i);
  });

  it('uses synthetic records only', () => {
    expect(housingFixtures.length).toBeGreaterThanOrEqual(3);
    expect(housingFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });

  it('exposes safe-observation rules', () => {
    expect(rules.containsUnsafeHousingAdvice('Enter the damaged building')).toBe(true);
  });
});
