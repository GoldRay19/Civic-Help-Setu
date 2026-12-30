import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8136-emergency-public-sanitation-worker-safety-complaint-support-navigator.js';
import { validateIncidentFields, validateNoticeRecord, getWorkspaceAvailability } from './emergencyCivicResponseEngine';
import { sanitationSupportFixtures } from '../../features/nsoc26-8136-sanitation-worker/domainFixtures';
import * as domainRules from '../../features/nsoc26-8136-sanitation-worker/domainRules';
const config=guide.workspaceConfig;
describe('issue #8136 configuration and workflow',()=>{
 it('is registered as a dedicated interactive guide',()=>{expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');expect(config.issueId).toBe(8136);});
 it('requires useful issue context but no direct identity or credential data',()=>{expect(config.reportFields.length).toBeGreaterThanOrEqual(5);expect(config.reportFields.some((f)=>f.name==='area'&&f.required)).toBe(true);expect(config.reportFields.some((f)=>/aadhaar|otp|password|bank account|patient name/i.test(f.label))).toBe(false);});
 it('validates required fields and source-backed notice records',()=>{expect(Object.keys(validateIncidentFields(config.reportFields,{})).length).toBeGreaterThan(0);expect(Object.keys(validateNoticeRecord(config.noticeFields,{})).length).toBeGreaterThan(0);});
 it('shows no live feed as unavailable rather than inventing current status',()=>{expect(getWorkspaceAvailability(config).state).toBe('unavailable');});
 it('documents authority routes, scenarios and safety guidance',()=>{expect(config.authorityRoutes.length).toBeGreaterThanOrEqual(3);expect(config.scenarios.length).toBeGreaterThanOrEqual(3);expect(config.safetySteps.length).toBeGreaterThanOrEqual(3);expect(config.officialStartingPoints.every((s)=>s.url.startsWith('https://'))).toBe(true);});
});
