import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8128-emergency-public-school-meal-child-nutrition-service-continuity-navigator.js';
import {schoolMealFixtures} from '../../features/nsoc26-8128-school-meals/domainFixtures';
import * as rules from '../../features/nsoc26-8128-school-meals/domainRules';
describe('issue #8128 school meal continuity workflow',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the issue-specific specialist tab',()=>{expect(workflow.domainKey).toBe('school-meal');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('does not collect student identities or health records',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/student name|roll number|allergy|medical record/i);});
 it('distinguishes community reports from authority-confirmed continuity',()=>{expect(workflow.statuses).toContain('continuity-confirmed');expect(workflow.statuses).toContain('service-disrupted');});
 it('uses synthetic records and no meal delivery guarantee',()=>{expect(schoolMealFixtures.length).toBeGreaterThanOrEqual(3);expect(workflow.boundary).toMatch(/does not guarantee/i);});
 it('exposes the rules module to the shared workspace',()=>{expect(guide.workspaceConfig.domainRules.classifyRecord).toBe(rules.classifyRecord);});
});
