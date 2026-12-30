import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8117-emergency-fuel-supply-interruption-essential-service-priority-information-hub.js';
import { validateIncidentFields, validateNoticeRecord, getWorkspaceAvailability } from './emergencyCivicResponseEngine';
import { fuelSupplyFixtures } from '../../features/nsoc26-8117-fuel/domainFixtures';
import * as domainRules from '../../features/nsoc26-8117-fuel/domainRules';
const config=guide.workspaceConfig;
describe('issue #8117 fuel / LPG information workflow',()=>{
 it('registers the dedicated guide in the catalogue',()=>{expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');expect(config.issueId).toBe(8117);});
 it('requires a locality but avoids consumer credentials',()=>{expect(config.reportFields.some((f)=>f.name==='area'&&f.required)).toBe(true);expect(config.reportFields.some((f)=>/consumer id|password|otp|pin|bank account/i.test(f.label))).toBe(false);});
 it('validates report context and official notice fields',()=>{expect(Object.keys(validateIncidentFields(config.reportFields,{})).length).toBeGreaterThan(0);expect(Object.keys(validateNoticeRecord(config.noticeFields,{})).length).toBeGreaterThan(0);});
 it('does not claim live availability',()=>{expect(getWorkspaceAvailability(config).state).toBe('unavailable');});
 it('contains issue-specific safety guidance and escalation routes',()=>{expect(config.safetySteps.length).toBeGreaterThanOrEqual(3);expect(config.authorityRoutes.length).toBeGreaterThanOrEqual(3);expect(config.scenarios.length).toBeGreaterThanOrEqual(3);});
});
