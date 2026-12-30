import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8127-emergency-public-internet-telecom-outage-grievance-relief-access-navigator.js';
import { validateIncidentFields, validateNoticeRecord, getWorkspaceAvailability } from './emergencyCivicResponseEngine';
import { telecomFixtures } from '../../features/nsoc26-8127-telecom/domainFixtures';
import * as domainRules from '../../features/nsoc26-8127-telecom/domainRules';
const config=guide.workspaceConfig;
describe('issue #8127 continuity navigator',()=>{
 it('registers a dedicated catalogue workspace',()=>{expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');expect(config.issueId).toBe(8127);});
 it('requires locality and avoids subscriber or child identity fields',()=>{expect(config.reportFields.some((f)=>f.name==='area'&&f.required)).toBe(true);expect(config.reportFields.some((f)=>/password|otp|subscriber number|aadhaar|child name/i.test(f.label))).toBe(false);});
 it('validates report context and official notice records',()=>{expect(Object.keys(validateIncidentFields(config.reportFields,{})).length).toBeGreaterThan(0);expect(Object.keys(validateNoticeRecord(config.noticeFields,{})).length).toBeGreaterThan(0);});
 it('shows unavailable live status rather than inventing current service',()=>{expect(getWorkspaceAvailability(config).state).toBe('unavailable');});
 it('contains offline/safety instructions and distinct authority routes',()=>{expect(config.safetySteps.length).toBeGreaterThanOrEqual(3);expect(config.authorityRoutes.length).toBeGreaterThanOrEqual(3);expect(config.scenarios.length).toBeGreaterThanOrEqual(3);});
});
