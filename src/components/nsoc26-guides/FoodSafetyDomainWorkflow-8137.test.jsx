import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8137-emergency-public-food-safety-incident-notice-inspection-authority-tracker.js';
import { foodSafetyFixtures } from '../../features/nsoc26-8137-food-safety/domainFixtures';
import * as rules from '../../features/nsoc26-8137-food-safety/domainRules';

describe('issue #8137 food-safety incident notice workspace', () => {
  const workflow = guide.workspaceConfig.domainWorkflow;

  it('registers the issue-specific specialist tab and rules', () => {
    expect(workflow.domainKey).toBe('food-safety');
    expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);
  });

  it('captures issuing authority, affected area, facility, date, status and source', () => {
    const keys = workflow.fields.map((field) => field.name);
    for (const key of ['authority', 'affectedArea', 'facilityType', 'noticeDate', 'noticeStatus', 'sourceUrl', 'verifiedAt']) {
      expect(keys).toContain(key);
    }
  });

  it('does not collect patient identifiers or make safety determinations', () => {
    expect(JSON.stringify(workflow.fields)).not.toMatch(/patient name|phone number|aadhaar/i);
    expect(workflow.boundary).toMatch(/does not declare food safe or unsafe/i);
  });

  it('uses synthetic records and not live incident claims', () => {
    expect(foodSafetyFixtures.length).toBeGreaterThanOrEqual(3);
    expect(foodSafetyFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });

  it('includes correction, withdrawal and inspection-pending states', () => {
    expect(workflow.statuses).toContain('withdrawn');
    expect(workflow.statuses).toContain('corrected');
    expect(workflow.statuses).toContain('authority-review');
  });

  it('includes a conflict detector for contradictory notices', () => {
    expect(rules.findConflictingNotices(foodSafetyFixtures, workflow).length).toBeGreaterThan(0);
  });
});
