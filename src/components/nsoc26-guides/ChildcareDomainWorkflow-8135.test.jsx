import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8135-emergency-public-childcare-safe-temporary-care-service-navigator.js';
import { childcareFixtures } from '../../features/nsoc26-8135-childcare/domainFixtures';
import * as rules from '../../features/nsoc26-8135-childcare/domainRules';

describe('issue #8135 safe temporary childcare navigator',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the childcare-specific specialist workflow',()=>{
  expect(workflow.domainKey).toBe('childcare');
  expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);
 });
 it('requires provider authorisation and official source metadata',()=>{
  const names=workflow.fields.map((field)=>field.name);
  expect(names).toContain('authorisation');
  expect(names).toContain('sourceUrl');
  expect(workflow.boundary).toMatch(/authorised provider/i);
 });
 it('does not collect child-level identity, health or case data',()=>{
  expect(JSON.stringify(workflow.fields)).not.toMatch(/child name|date of birth|medical record|school roll/i);
 });
 it('uses synthetic sample providers only',()=>{
  expect(childcareFixtures.length).toBeGreaterThanOrEqual(3);
  expect(childcareFixtures.every((record)=>record.id.startsWith('sample-'))).toBe(true);
 });
 it('distinguishes authority confirmation from local status',()=>{
  expect(workflow.statuses).toContain('authority-confirmed');
  expect(workflow.statuses).toContain('unverified');
  expect(workflow.disclaimer).toMatch(/not submitted|not stored/i);
 });
});
