import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8118-emergency-public-building-structural-hazard-complaint-inspection-followup-tracker.js';
import { validateIncidentFields, validateNoticeRecord, getWorkspaceAvailability } from './emergencyCivicResponseEngine';
import { buildingHazardFixtures } from '../../features/nsoc26-8118-building-hazard/domainFixtures';
import * as domainRules from '../../features/nsoc26-8118-building-hazard/domainRules';
const config=guide.workspaceConfig;
describe('issue #8118 public safety continuity workflow',()=>{
 it('registers a dedicated interactive catalogue guide',()=>{expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');expect(config.issueId).toBe(8118);});
 it('requires locality context without collecting patient or identity details',()=>{expect(config.reportFields.some((f)=>f.name==='area'&&f.required)).toBe(true);expect(config.reportFields.some((f)=>/patient name|appointment id|aadhaar|password|otp|vaccine inventory/i.test(f.label))).toBe(false);});
 it('validates report and official notice records',()=>{expect(Object.keys(validateIncidentFields(config.reportFields,{})).length).toBeGreaterThan(0);expect(Object.keys(validateNoticeRecord(config.noticeFields,{})).length).toBeGreaterThan(0);});
 it('does not claim live inspection or health-service status',()=>{expect(getWorkspaceAvailability(config).state).toBe('unavailable');});
 it('includes safety guidance and at least three authority routes',()=>{expect(config.safetySteps.length).toBeGreaterThanOrEqual(3);expect(config.authorityRoutes.length).toBeGreaterThanOrEqual(3);expect(config.scenarios.length).toBeGreaterThanOrEqual(3);});
});
