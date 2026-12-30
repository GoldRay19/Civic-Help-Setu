import {describe,expect,it} from 'vitest';
import guide from '../../data/nsoc26-guides/8127-emergency-public-internet-telecom-outage-grievance-relief-access-navigator.js';
import {telecomFixtures} from '../../features/nsoc26-8127-telecom/domainFixtures';
import * as rules from '../../features/nsoc26-8127-telecom/domainRules';
describe('issue #8127 telecom outage grievance and relief access',()=>{
 const workflow=guide.workspaceConfig.domainWorkflow;
 it('registers the specialist telecom outage tab',()=>{expect(workflow.domainKey).toBe('telecom-outage');expect(guide.workspaceConfig.domainRules.validateEntry).toBe(rules.validateEntry);});
 it('does not collect subscriber credentials or personal phone numbers',()=>{expect(JSON.stringify(workflow.fields)).not.toMatch(/subscriber id|phone number|imei|otp|password/i);});
 it('distinguishes outage reports from provider-confirmed restoration',()=>{expect(workflow.statuses).toContain('provider-confirmed');expect(workflow.statuses).toContain('restored');});
 it('uses synthetic fixtures and no live network feed',()=>{expect(telecomFixtures.length).toBeGreaterThanOrEqual(3);expect(workflow.boundary).toMatch(/no live network feed/i);});
 it('exposes privacy validation to the workspace',()=>{expect(guide.workspaceConfig.domainRules.containsSubscriberData).toBe(rules.containsSubscriberData);});
});
