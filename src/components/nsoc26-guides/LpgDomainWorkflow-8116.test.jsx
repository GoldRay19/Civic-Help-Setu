import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8116-public-gas-cylinder-supply-disruption-emergency-complaint-routing-guide.js';
import {lpgFixtures} from '../../features/nsoc26-8116-lpg/domainFixtures';
import * as rules from '../../features/nsoc26-8116-lpg/domainRules';
describe('issue #8116 public LPG supply disruption and complaint routing',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the LPG-specific workflow',()=>{expect(workflow.domainKey).toBe('lpg-disruption');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('does not collect consumer or booking identifiers',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/consumer number|booking id|phone number|otp/i);});
 it('does not give cylinder/regulator repair advice',()=>{expect(workflow.boundary).toMatch(/do not attempt repairs/i);});
 it('uses synthetic examples only',()=>{expect(lpgFixtures.length).toBeGreaterThanOrEqual(3);expect(lpgFixtures.every((r)=>r.id.startsWith('sample-'))).toBe(true);});
 it('requires official source for service restoration',()=>{expect(rules.canTransition({status:'supply-interrupted',sourceUrl:''},'service-restored',workflow).allowed).toBe(false);});
});
