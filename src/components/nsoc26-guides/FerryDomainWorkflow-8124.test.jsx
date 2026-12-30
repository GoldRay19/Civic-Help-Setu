import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8124-public-emergency-ferry-river-crossing-suspension-notice-directory.js';
import { ferryFixtures } from '../../features/nsoc26-8124-ferry/domainFixtures';
import * as rules from '../../features/nsoc26-8124-ferry/domainRules';

describe('issue #8124 ferry and river crossing suspension directory', () => {
  const workflow = guide.workspaceConfig.domainWorkflow;

  it('registers the ferry specialist workflow', () => {
    expect(workflow.domainKey).toBe('ferry-crossing');
    expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);
  });

  it('captures route, operator, crossing point and notice date', () => {
    const fields = workflow.fields.map((field) => field.name);
    for (const key of ['routeName', 'operator', 'crossingPoint', 'noticePublishedAt']) expect(fields).toContain(key);
  });

  it('does not recommend unofficial crossing options', () => {
    expect(workflow.boundary).toMatch(/do not use unofficial/i);
  });

  it('uses synthetic notice fixtures', () => {
    expect(ferryFixtures.length).toBeGreaterThanOrEqual(3);
    expect(ferryFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });

  it('keeps reopened notices distinct from safe/navigable status', () => {
    expect(rules.classifyRecord({ ...ferryFixtures[1], status: 'reopened' }, workflow).label).toMatch(/verify the exact route/i);
  });
});
