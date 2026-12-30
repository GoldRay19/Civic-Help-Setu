import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8139-emergency-roadwork-excavation-hazard-reporting.js';
import {roadworkFixtures} from '../../features/nsoc26-8139-roadwork/domainFixtures';
import * as rules from '../../features/nsoc26-8139-roadwork/domainRules';
describe('issue #8139 roadwork and excavation authority reporting',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the issue-specific specialist panel',()=>{expect(workflow.domainKey).toBe('roadwork');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('requires a broad road segment, work type, owner and source',()=>{const names=workflow.fields.map((f)=>f.name);for(const key of ['roadSegment','workType','roadOwner','sourceUrl','verifiedAt'])expect(names).toContain(key);});
 it('does not ask residents to approach the hazard or provide private details',()=>{expect(workflow.boundary).toMatch(/do not approach/i);expect(JSON.stringify(workflow.fields)).not.toMatch(/home address|phone number|vehicle registration/i);});
 it('distinguishes withdrawn, reopened and stale notices',()=>{expect(workflow.statuses).toContain('withdrawn');expect(workflow.statuses).toContain('reopened');expect(workflow.statuses).toContain('unverified');});
 it('uses synthetic notices rather than real worksite claims',()=>{expect(roadworkFixtures.length).toBeGreaterThanOrEqual(3);expect(roadworkFixtures.every((r)=>r.id.startsWith('sample-'))).toBe(true);});
});
