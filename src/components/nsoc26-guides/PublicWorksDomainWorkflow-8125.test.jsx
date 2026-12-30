import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8125-emergency-public-works-contractor-failure-urgent-repair-escalation-tracker.js';
import {publicWorksFixtures} from '../../features/nsoc26-8125-public-works/domainFixtures';
import * as rules from '../../features/nsoc26-8125-public-works/domainRules';
describe('issue #8125 public works contractor failure escalation',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the public works specialist panel',()=>{expect(workflow.domainKey).toBe('public-works');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('separates resident observation from authority-confirmed contractor failure',()=>{expect(workflow.fields.find((f)=>f.name==='claimType').options).toContain('Resident observation');expect(workflow.boundary).toMatch(/not proof of contractor failure/i);});
 it('does not request contractor personal contacts',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/contractor phone|personal mobile|home address/i);});
 it('uses synthetic public works fixtures',()=>{expect(publicWorksFixtures.length).toBeGreaterThanOrEqual(3);expect(publicWorksFixtures.every((r)=>r.id.startsWith('sample-'))).toBe(true);});
 it('exposes domain rules to the shared workspace',()=>{expect(guide.workspaceConfig.domainRules.classifyRecord).toBe(rules.classifyRecord);});
});
