import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8129-emergency-waste-accumulation-biomedical-waste-collection-escalation-directory.js';
import {wasteFixtures} from '../../features/nsoc26-8129-waste/domainFixtures';
import * as rules from '../../features/nsoc26-8129-waste/domainRules';
describe('issue #8129 waste and biomedical collection escalation',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the issue-specific specialist workflow',()=>{expect(workflow.domainKey).toBe('waste-collection');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('separates municipal and biomedical waste streams',()=>{expect(workflow.fields.find((f)=>f.name==='wasteStream').options).toEqual(expect.arrayContaining(['Municipal solid waste','Biomedical waste']));});
 it('requires operator authorisation for biomedical collection',()=>{expect(workflow.boundary).toMatch(/authorised operator/i);expect(rules.validateEntry({wasteStream:'Biomedical waste',operatorAuthorisation:'awaiting-confirmation',status:'collection-scheduled',sourceUrl:'https://example.gov.in',authority:'Authority'},workflow).operatorAuthorisation).toBeTruthy();});
 it('does not include patient-level fields or handling instructions',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/patient name|medical record|phone number/i);expect(workflow.boundary).toMatch(/do not handle/i);});
 it('uses synthetic starter records only',()=>{expect(wasteFixtures.length).toBeGreaterThanOrEqual(3);expect(wasteFixtures.every((r)=>r.id.startsWith('sample-'))).toBe(true);});
});
