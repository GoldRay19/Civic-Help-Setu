import { describe, expect, it } from 'vitest';
import guide from '../../data/nsoc26-guides/8139-emergency-roadwork-excavation-hazard-reporting.js';
import * as domainRules from '../../features/nsoc26-8139-roadwork/domainRules.js';
import { roadworkFixtures } from '../../features/nsoc26-8139-roadwork/domainFixtures.js';
import {
  classifyRoadworkUrgency,
  classifyRoadworkNoticeStatus,
  findRoadworkIncidentDuplicate,
  resolveRoadworkAuthority,
  validateRoadworkEvidenceMetadata,
} from './emergencyCivicResponseEngine';

const config = guide.workspaceConfig;
describe('issue #8139 roadwork hazard feature integration', () => {
  it('registers a dedicated detail page in the NSOC26 guide catalogue', () => {
    expect(guide.pageComponent).toBe('EmergencyCivicResponseWorkspace');
    expect(config.issueId).toBe(8139);
    expect(config.domainWorkflow.domainKey).toBe('roadwork');
    expect(config.domainRules.validateEntry).toBe(domainRules.validateEntry);
    expect(roadworkFixtures.length).toBeGreaterThanOrEqual(3);
    expect(config.reportFields.length).toBeGreaterThanOrEqual(5);
  });
  it('captures an approximate public area without asking for a home address', () => {
    expect(config.reportFields.some((field) => /approximate location|area/i.test(field.label))).toBe(true);
    expect(config.reportFields.some((field) => /home address|aadhaar|bank|otp|password/i.test(field.label))).toBe(false);
  });
  it('includes safe-distance instructions and does not direct entry into a worksite', () => {
    expect(config.safetyNotice).toMatch(/do not approach/i);
    expect(config.safetySteps.some((step) => /do not enter/i.test(step))).toBe(true);
  });
  it('describes road, municipal, utility and highway ownership routes', () => {
    const roles = config.authorityRoutes.map((route) => route.role.toLowerCase()).join(' ');
    expect(roles).toContain('road');
    expect(roles).toContain('utility');
    expect(roles).toContain('highway');
  });
  it('provides at least three jurisdiction scenarios', () => {
    expect(config.scenarios.length).toBeGreaterThanOrEqual(3);
  });
  it('uses only HTTPS starting points and no invented contact numbers', () => {
    expect(config.officialStartingPoints.every((source) => source.url.startsWith('https://'))).toBe(true);
    expect(JSON.stringify(config)).not.toMatch(/\+91\s?\d{10}/);
  });
  it('keeps unconfirmed authority routing unresolved', () => {
    expect(resolveRoadworkAuthority({ roadOwner: '' }).state).toBe('needs-official-confirmation');
  });
  it('distinguishes withdrawn notices from active notices', () => {
    expect(classifyRoadworkNoticeStatus({ status: 'withdrawn', verifiedAt: '2026-12-29' }, '2026-12-30').state).toBe('withdrawn');
  });
  it('warns on same hazard type, approximate area and date', () => {
    const report = { hazardType: 'Unmarked excavation', area: 'Ward 4', observedDate: '2026-12-29' };
    expect(findRoadworkIncidentDuplicate(report, [report])).toBeTruthy();
  });
  it('routes immediate danger away from ordinary form submission', () => {
    expect(classifyRoadworkUrgency({ immediateThreat: true }).state).toBe('leave-and-contact-emergency-service');
  });
  it('keeps evidence optional and requires safe capture plus redaction', () => {
    expect(validateRoadworkEvidenceMetadata({ provided: false }).allowed).toBe(true);
    expect(validateRoadworkEvidenceMetadata({ provided: true, safeToCapture: false, redacted: false }).allowed).toBe(false);
  });
});
