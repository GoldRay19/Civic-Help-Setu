import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8133-emergency-public-cremation-burial-facility-disruption-complaint-workflow.js';
import {cremationFixtures} from '../../features/nsoc26-8133-cremation/domainFixtures';
import * as rules from '../../features/nsoc26-8133-cremation/domainRules';
describe('issue #8133 public cremation and burial disruption workflow',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers a specialist facility disruption tab',()=>{expect(workflow.domainKey).toBe('cremation-disruption');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('does not request deceased or family identity details',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/deceased name|family phone|death certificate number/i);});
 it('covers public cremation and burial facility service disruptions',()=>{expect(workflow.fields.find((f)=>f.name==='facilityType').options).toEqual(expect.arrayContaining(['Public cremation facility','Public burial ground']));});
 it('uses synthetic fixtures and not real facility status',()=>{expect(cremationFixtures.length).toBeGreaterThanOrEqual(3);expect(cremationFixtures.every((r)=>r.id.startsWith('sample-'))).toBe(true);});
 it('keeps local status separate from official service acknowledgement',()=>{expect(workflow.disclaimer).toMatch(/not submitted|not an official/i);});
});
