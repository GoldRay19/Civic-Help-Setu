import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8119-emergency-cold-chain-public-vaccine-service-continuity-tracker.js';
import {coldChainFixtures} from '../../features/nsoc26-8119-cold-chain/domainFixtures';
import * as rules from '../../features/nsoc26-8119-cold-chain/domainRules';
describe('issue #8119 cold-chain and public vaccine continuity workflow',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the cold-chain specialist panel',()=>{expect(workflow.domainKey).toBe('cold-chain');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('does not collect patient or cold-chain operational data',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/patient name|batch number|storage temperature|stock quantity/i);});
 it('does not make vaccine viability claims',()=>{expect(workflow.boundary).toMatch(/does not assess vaccine storage or viability/i);});
 it('uses synthetic fixtures only',()=>{expect(coldChainFixtures.length).toBeGreaterThanOrEqual(3);expect(coldChainFixtures.every((r)=>r.id.startsWith('sample-'))).toBe(true);});
 it('exposes viability-claim validation',()=>{expect(rules.containsVaccineViabilityClaim('The vaccine is safe')).toBe(true);});
});
