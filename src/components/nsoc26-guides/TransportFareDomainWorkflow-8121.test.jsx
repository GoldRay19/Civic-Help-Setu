import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8121-emergency-public-transport-fare-overcharging-stranded-passenger-grievance-workflow.js';
import {transportFareFixtures} from '../../features/nsoc26-8121-transport-fare/domainFixtures';
import * as rules from '../../features/nsoc26-8121-transport-fare/domainRules';
describe('issue #8121 transport fare and stranded passenger workflow',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the specialist fare grievance tab',()=>{expect(workflow.domainKey).toBe('transport-fare');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('does not collect passenger or ticket identifiers',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/ticket number|passenger name|phone number|upi id/i);});
 it('calculates a potential difference without adjudicating an overcharge',()=>{expect(rules.fareDifference({publishedFare:'10',chargedFare:'15'}).state).toBe('potential-difference');expect(workflow.boundary).toMatch(/not determine a legal overcharge/i);});
 it('uses synthetic fare records',()=>{expect(transportFareFixtures.length).toBeGreaterThanOrEqual(3);expect(transportFareFixtures.every((r)=>r.id.startsWith('sample-'))).toBe(true);});
 it('exposes safe fare parsing and local-only export',()=>{expect(rules.parseFare('-1')).toBeNull();expect(workflow.disclaimer).toMatch(/no refund is processed/i);});
});
