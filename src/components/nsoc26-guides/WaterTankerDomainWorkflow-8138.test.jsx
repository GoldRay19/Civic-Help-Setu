import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8138-emergency-water-tanker-schedule-supply-failure.js';
import { waterTankerFixtures } from '../../features/nsoc26-8138-water-tanker/domainFixtures';
import * as rules from '../../features/nsoc26-8138-water-tanker/domainRules';

describe('issue #8138 integrated tanker schedule workspace', () => {
  const workflow = guide.workspaceConfig.domainWorkflow;
  it('is exposed as an interactive specialist tab inside the guide workspace', () => {
    expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');
    expect(workflow.domainKey).toBe('water-tanker');
    expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);
  });
  it('provides locality, provider, distribution point, date and window fields', () => {
    const names = workflow.fields.map((field) => field.name);
    for (const key of ['serviceArea','ward','provider','servicePoint','scheduledDate','windowStart','windowEnd']) expect(names).toContain(key);
  });
  it('does not request household identity or live vehicle location', () => {
    const labels = JSON.stringify(workflow.fields);
    expect(labels).not.toMatch(/aadhaar|phone number|house number|live tanker location|driver contact/i);
  });
  it('includes sample records that are clearly synthetic', () => {
    expect(waterTankerFixtures.length).toBeGreaterThanOrEqual(3);
    expect(waterTankerFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
    expect(waterTankerFixtures.every((record) => record.summary.toLowerCase().includes('synthetic'))).toBe(true);
  });
  it('has an explicit no-live-feed disclaimer and local-only workflow statuses', () => {
    expect(guide.workspaceConfig.liveFeedConnected).toBe(false);
    expect(workflow.statuses).toContain('unverified');
    expect(workflow.disclaimer).toMatch(/not transmitted|not submitted/i);
  });
  it('provides overlapping schedule reconciliation and freshness handling', () => {
    expect(rules.findScheduleConflicts(waterTankerFixtures).length).toBeGreaterThan(0);
    expect(rules.classifyRecord(waterTankerFixtures[1], workflow, '2026-12-30').state).toBe('stale');
  });
  it('does not make schedule status equivalent to guaranteed supply', () => {
    expect(workflow.boundary).toMatch(/does not guarantee/i);
  });
});
