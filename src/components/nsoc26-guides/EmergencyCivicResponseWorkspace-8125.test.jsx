import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8125-emergency-public-works-contractor-failure-urgent-repair-escalation-tracker.js';
import { validateIncidentFields, validateNoticeRecord, getWorkspaceAvailability } from './emergencyCivicResponseEngine';
import { publicWorksFixtures } from '../../features/nsoc26-8125-public-works/domainFixtures';
import * as domainRules from '../../features/nsoc26-8125-public-works/domainRules';
const config=guide.workspaceConfig;
describe('issue #8125 public works / transport workflow',()=>{
 it('registers a dedicated interactive catalogue guide',()=>{expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');expect(config.issueId).toBe(8125);});
 it('requires route / asset context and non-sensitive details',()=>{expect(config.reportFields.length).toBeGreaterThanOrEqual(5);expect(config.reportFields.some((f)=>f.name==='area'&&f.required)).toBe(true);expect(config.reportFields.some((f)=>/aadhaar|password|otp|bank account/i.test(f.label))).toBe(false);});
 it('validates required report and official notice fields',()=>{expect(Object.keys(validateIncidentFields(config.reportFields,{})).length).toBeGreaterThan(0);expect(Object.keys(validateNoticeRecord(config.noticeFields,{})).length).toBeGreaterThan(0);});
 it('does not claim a live work-order or crossing status',()=>{expect(getWorkspaceAvailability(config).state).toBe('unavailable');});
 it('includes distinct authority routes, safety steps and conflict scenarios',()=>{expect(config.authorityRoutes.length).toBeGreaterThanOrEqual(3);expect(config.safetySteps.length).toBeGreaterThanOrEqual(3);expect(config.scenarios.length).toBeGreaterThanOrEqual(3);});
});
