import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8134-emergency-shelter-overcrowding-service-gap-authority-escalation.js';
import {shelterGapFixtures} from '../../features/nsoc26-8134-shelter/domainFixtures';
import * as rules from '../../features/nsoc26-8134-shelter/domainRules';
describe('issue #8134 shelter service-gap escalation workflow',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the issue-specific specialist workflow',()=>{expect(workflow.domainKey).toBe('shelter-gap');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('does not ask for occupancy, room counts or shelter security details',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/occupancy|bed count|room number|security code/i);});
 it('keeps community reports distinct from authority-verified updates',()=>{expect(workflow.statuses).toContain('community-reported');expect(workflow.statuses).toContain('verified-update');expect(workflow.boundary).toMatch(/unverified until reviewed/i);});
 it('uses synthetic fixtures and no live occupancy estimates',()=>{expect(shelterGapFixtures.length).toBeGreaterThanOrEqual(3);expect(shelterGapFixtures.every((r)=>r.id.startsWith('sample-'))).toBe(true);});
 it('detects duplicate gap reports without merging them automatically',()=>{expect(rules.findDuplicate(shelterGapFixtures[0],[shelterGapFixtures[0]],workflow)).toBeTruthy();});
});
