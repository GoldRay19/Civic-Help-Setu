import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8135-emergency-public-childcare-safe-temporary-care-service-navigator.js';
import { validateIncidentFields, validateNoticeRecord, getWorkspaceAvailability } from './emergencyCivicResponseEngine';
import { childcareFixtures } from '../../features/nsoc26-8135-childcare/domainFixtures';
import * as domainRules from '../../features/nsoc26-8135-childcare/domainRules';
const config=guide.workspaceConfig;
describe('issue #8135 safeguarding workflow',()=>{
 it('registers a dedicated catalogue page',()=>{expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');expect(config.issueId).toBe(8135);});
 it('requires a locality but avoids child or resident identity fields',()=>{expect(config.reportFields.some((f)=>f.name==='area'&&f.required)).toBe(true);expect(config.reportFields.some((f)=>/child name|resident name|aadhaar|phone number|medical record/i.test(f.label))).toBe(false);});
 it('validates report context and source-backed service notices',()=>{expect(Object.keys(validateIncidentFields(config.reportFields,{})).length).toBeGreaterThan(0);expect(Object.keys(validateNoticeRecord(config.noticeFields,{})).length).toBeGreaterThan(0);});
 it('does not imply a live provider directory or current capacity',()=>{expect(getWorkspaceAvailability(config).state).toBe('unavailable');});
 it('includes safeguarding, authority routes and issue-specific scenarios',()=>{expect(config.safetySteps.length).toBeGreaterThanOrEqual(3);expect(config.authorityRoutes.length).toBeGreaterThanOrEqual(3);expect(config.scenarios.length).toBeGreaterThanOrEqual(3);});
});
