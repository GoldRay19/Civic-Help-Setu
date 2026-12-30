import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8138-emergency-water-tanker-schedule-supply-failure.js';
import { validateIncidentFields, validateNoticeRecord, getWorkspaceAvailability } from './emergencyCivicResponseEngine';
import { waterTankerFixtures } from '../../features/nsoc26-8138-water-tanker/domainFixtures';
import * as domainRules from '../../features/nsoc26-8138-water-tanker/domainRules';
const config = guide.workspaceConfig;
describe('issue #8138 emergency workflow configuration', () => {
  it('registers the feature in the NSOC26 guide catalogue', () => {
    expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');
    expect(config.issueId).toBe(8138);
    expect(config.domainWorkflow.domainKey).toBe('water-tanker');
    expect(config.domainRules.validateEntry).toBe(domainRules.validateEntry);
    expect(waterTankerFixtures.length).toBeGreaterThanOrEqual(3);
    expect(config.reportFields.length).toBeGreaterThanOrEqual(5);
  });
  it('requires jurisdiction-specific information without requesting identity data', () => {
    expect(config.reportFields.some((field) => field.name === 'area' && field.required)).toBe(true);
    expect(config.reportFields.some((field) => /aadhaar|bank|otp|password|patient/i.test(field.label))).toBe(false);
  });
  it('rejects missing required report context and overlong fields', () => {
    const errors = validateIncidentFields(config.reportFields, {});
    expect(Object.keys(errors).length).toBeGreaterThan(0);
    const longField = config.reportFields.find((field) => field.maxLength);
    expect(validateIncidentFields([longField], { [longField.name]: 'x'.repeat(longField.maxLength + 1) })[longField.name]).toBeTruthy();
  });
  it('requires a source-backed notice and does not claim live data', () => {
    expect(Object.keys(validateNoticeRecord(config.noticeFields, {})).length).toBeGreaterThan(0);
    expect(getWorkspaceAvailability(config).state).toBe('unavailable');
  });
  it('contains safety, authority routing, source and scenario guidance', () => {
    expect(config.safetySteps.length).toBeGreaterThanOrEqual(3);
    expect(config.authorityRoutes.length).toBeGreaterThanOrEqual(3);
    expect(config.scenarios.length).toBeGreaterThanOrEqual(3);
    expect(config.officialStartingPoints.every((source) => source.url.startsWith('https://'))).toBe(true);
  });
});
