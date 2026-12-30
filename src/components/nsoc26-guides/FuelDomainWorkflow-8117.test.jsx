import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8117-emergency-fuel-supply-interruption-essential-service-priority-information-hub.js';
import {fuelSupplyFixtures} from '../../features/nsoc26-8117-fuel/domainFixtures';
import * as rules from '../../features/nsoc26-8117-fuel/domainRules';
describe('issue #8117 fuel supply interruption and priority information',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the fuel priority specialist tab',()=>{expect(workflow.domainKey).toBe('fuel-priority');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('does not collect vehicle or driver personal details',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/vehicle registration|driver name|phone number/i);});
 it('requires authority-published priority information',()=>{expect(rules.canTransition({status:'authority-review',sourceUrl:''},'priority-guidance-published',workflow).allowed).toBe(false);});
 it('does not expose fuel stock or depot access details',()=>{expect(workflow.boundary).toMatch(/no stock quantities/i);});
 it('uses synthetic examples only',()=>{expect(fuelSupplyFixtures.length).toBeGreaterThanOrEqual(3);expect(fuelSupplyFixtures.every((r)=>r.id.startsWith('sample-'))).toBe(true);});
});
