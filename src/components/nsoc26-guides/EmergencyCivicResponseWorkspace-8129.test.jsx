import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8129-emergency-waste-accumulation-biomedical-waste-collection-escalation-directory.js';
import { validateIncidentFields, validateNoticeRecord, getWorkspaceAvailability } from './emergencyCivicResponseEngine';
import { wasteFixtures } from '../../features/nsoc26-8129-waste/domainFixtures';
import * as domainRules from '../../features/nsoc26-8129-waste/domainRules';
const config=guide.workspaceConfig;
describe('issue #8129 public facility workflow',()=>{
 it('registers the issue as an interactive catalogue guide',()=>{expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');expect(config.issueId).toBe(8129);});
 it('requires area and non-sensitive context',()=>{expect(config.reportFields.some((f)=>f.name==='area'&&f.required)).toBe(true);expect(config.reportFields.some((f)=>/patient name|family name|aadhaar|bank|password/i.test(f.label))).toBe(false);});
 it('validates reports and official notice records',()=>{expect(Object.keys(validateIncidentFields(config.reportFields,{})).length).toBeGreaterThan(0);expect(Object.keys(validateNoticeRecord(config.noticeFields,{})).length).toBeGreaterThan(0);});
 it('shows the live feed as unavailable rather than claiming current status',()=>{expect(getWorkspaceAvailability(config).state).toBe('unavailable');});
 it('includes distinct authority roles, safety steps and scenarios',()=>{expect(config.authorityRoutes.length).toBeGreaterThanOrEqual(3);expect(config.safetySteps.length).toBeGreaterThanOrEqual(3);expect(config.scenarios.length).toBeGreaterThanOrEqual(3);});
});
