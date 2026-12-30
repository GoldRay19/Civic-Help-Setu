import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8121-emergency-public-transport-fare-overcharging-stranded-passenger-grievance-workflow.js';
import { validateIncidentFields, validateNoticeRecord, getWorkspaceAvailability } from './emergencyCivicResponseEngine';
import { transportFareFixtures } from '../../features/nsoc26-8121-transport-fare/domainFixtures';
import * as domainRules from '../../features/nsoc26-8121-transport-fare/domainRules';
const config=guide.workspaceConfig;
describe('issue #8121 housing / transport workflow',()=>{
 it('registers the issue-specific catalogue workspace',()=>{expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');expect(config.issueId).toBe(8121);});
 it('requires area and non-sensitive issue context',()=>{expect(config.reportFields.some((f)=>f.name==='area'&&f.required)).toBe(true);expect(config.reportFields.some((f)=>/aadhaar|password|otp|payment card|upi pin|ticket barcode/i.test(f.label))).toBe(false);});
 it('validates report and official notice fields',()=>{expect(Object.keys(validateIncidentFields(config.reportFields,{})).length).toBeGreaterThan(0);expect(Object.keys(validateNoticeRecord(config.noticeFields,{})).length).toBeGreaterThan(0);});
 it('does not claim live availability or authoritative status',()=>{expect(getWorkspaceAvailability(config).state).toBe('unavailable');});
 it('includes safety steps, authority routing and conflict scenarios',()=>{expect(config.safetySteps.length).toBeGreaterThanOrEqual(3);expect(config.authorityRoutes.length).toBeGreaterThanOrEqual(3);expect(config.scenarios.length).toBeGreaterThanOrEqual(3);});
});
