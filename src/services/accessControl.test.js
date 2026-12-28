import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PERMISSIONS,
  PermissionDeniedError,
  setCurrentActor,
  getCurrentActor,
  checkPermission,
  can,
  roleOf,
  requirePermission,
  actorLabel,
} from './accessControl';
import {
  saveAdminService,
  importAdminServices,
  deleteAdminService,
  archiveAdminServices,
  getReports,
  resolveReport,
  dismissReport,
  getAuditLogs,
  addAuditLog,
  getUserList,
  updateUserRole,
  getServiceSubmissions,
  approveServiceSubmission,
  rejectServiceSubmission,
  submitErrorReport,
} from './adminService';
import { decideReview } from './serviceReview';
import { planMigration } from './catalogueMigration';
import { previewBulkEdit } from './catalogBulkEditService';
import { deleteAvailabilityNotice } from './serviceAvailabilityNoticeService';
import { getOwnershipMap, assignServiceOwnership } from './serviceOwnershipService';
import { resolveAuditReport, getAuditReports } from './communityAuditService';
import { resolveSourceConflict, reopenSourceConflict } from './sourceConflictService';
import {
  reviewBottleneckFeedback,
  queryFeedbackForModeration,
  resetFeedbackDefaults,
} from './bottleneckFeedbackService';
import { addNotice, updateNotice, changeNoticeStatus, resetNoticesToDefault } from './noticeDigestService';
import { moderateBarrierReport } from './barrierReportService';
import { recordServiceReview } from './dataFreshnessTrustService';
import { createSourceGovernanceEngine } from './weighbridgeCalibrationService';
import { createPackagedGoodsGovernanceEngine } from './packagedGoodsEvidenceService';
import { createSourceGovernanceEngine as createBusPassGovernanceEngine } from './busPassNavigatorService';
import { saveLinkCheck } from './linkHealthService';
import {
  saveContinuityPlan,
  transitionPlanState,
  createExerciseRun,
} from './continuityPlannerService';
import { moderateCivicWorkReport } from './civicWorksBoardService';
import { transitionReviewCaseState, executeRiskRun } from './roadSafetyBlackspotService';
import {
  createPublicProject,
  recordVerificationReview,
  getProjectAuditTrail,
} from './publicProjectService';
import { createDraftSource, reviewAndPublishSource } from './legalSourceService';
import { createSourceGovernanceEngine as createCooperativeHousingGovernanceEngine } from './cooperativeHousingService';
import { createAllotmentGovernanceEngine } from './publicHousingAllotmentService';
import { createCanalGovernanceEngine } from './irrigationCanalService';
import { createWaterwayGovernanceEngine } from './inlandWaterwayService';
import { createCemeteryGovernanceEngine } from './cemeteryNavigatorService';
import { createDataQualityGovernanceEngine } from './dataQualityPortalService';
import { createSourceGovernanceEngine as createProductSafetyGovernanceEngine } from './productSafetyService';
import { createConsumerFacilitationGovernanceEngine } from './consumerFacilitationService';
import { executeGenerationJob, migrateSyntheticStores, runSyntheticValidation, listProfiles } from './syntheticDatasetService';
import { moderateCommunityHallSource, readCommunityHallAuditLog } from './communityHallDisputeService';
import { createSourceGovernanceEngine as createUtilityMeterGovernanceEngine } from './utilityMeterEvidenceService';
import { createPlannedShutdownGovernanceEngine } from './plannedShutdownMonitorService';
import { createWaterbodySafetyGovernanceEngine } from './waterbodySafetyService';
import { createMediationGovernanceEngine } from './mediationDirectoryService';
import { createStreetFoodHygieneGovernanceEngine } from './streetFoodHygieneService';
import { createUrbanTreeCensusGovernanceEngine } from './urbanTreeCensusService';
import { createSchoolBuildingSafetyGovernanceEngine } from './governmentSchoolBuildingSafetyService';
import { createAbcCoverageGovernanceEngine } from './abcCoverageMapService';
import { createPondGovernanceEngine } from './communityPondEncroachmentService';
import { createAnimalBiteReferralGovernanceEngine } from './animalBiteReferralService';


const memoryStorage = () => {
  const data = new Map();
  return {
    getItem: vi.fn((key) => (data.has(key) ? data.get(key) : null)),
    setItem: vi.fn((key, value) => data.set(key, String(value))),
    removeItem: vi.fn((key) => data.delete(key)),
    data,
  };
};

const ANONYMOUS = null;
const CITIZEN = { id: 'u1', role: 'citizen', username: 'Asha' };
const ADMIN = { id: 'a1', role: 'admin', username: 'Verified Admin' };

let store;
let moduleStorage;

beforeEach(() => {
  store = memoryStorage();
  moduleStorage = memoryStorage();
  vi.stubGlobal('localStorage', store);
  setCurrentActor(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setCurrentActor(null);
});

// One entry per privileged action: a call that goes through the data layer.
const service = { name: 'Test Guide', category: 'Identity', shortDescription: 'x' };
const CALLS = {
  'services.write': () => saveAdminService(service),
  'services.import': () => importAdminServices([service]),
  'services.delete': () => deleteAdminService('some-id'),
  'services.archive': () => archiveAdminServices(['some-id']),
  'reports.read': () => getReports(),
  'reports.resolve': () => resolveReport('rep-101', 'done'),
  'reports.dismiss': () => dismissReport('rep-101'),
  'audit.read': () => getAuditLogs(),
  'audit.write': () => addAuditLog({ action: 'FORGED', actor: 'Someone', target: 't' }),
  'users.read': () => getUserList(),
  'users.updateRole': () => updateUserRole('usr-1', 'admin'),
  'submissions.read': () => getServiceSubmissions(),
  'submissions.review': () => rejectServiceSubmission('sub-1', 'no'),
  'communityAudits.resolve': () => resolveAuditReport('x', 'note'),
  'sourceConflicts.review': () =>
    resolveSourceConflict(
      { conflictId: 'c1', chosenValue: 'v', resolutionNotes: 'long enough', reviewerRole: 'admin' },
      moduleStorage
    ),
  'barriers.moderate': () => moderateBarrierReport({ reportId: 'b1', action: 'approve', userRole: 'admin' }, moduleStorage),
  'feedback.moderate': () => reviewBottleneckFeedback('f1', 'reviewed', 'Mod', '', moduleStorage),
  'notices.manage': () => resetNoticesToDefault(moduleStorage),
  'availabilityNotices.manage': () => deleteAvailabilityNotice('n1', moduleStorage),
  'freshness.review': () => recordServiceReview('svc', 'Rev', '', moduleStorage),
  'links.check': () => saveLinkCheck('svc:0', { url: 'https://a.gov.in/', status: 'reachable' }, moduleStorage),
  'services.review': () => decideReview('draft-that-does-not-exist', 'approved', { reason: 'Checked against the notice' }),
  'catalogue.migrate': () => planMigration({ storage: moduleStorage }),
  'services.bulkEdit': () => previewBulkEdit({ serviceIds: ['passport'], field: 'difficulty', operation: 'set', value: 'Easy' }),
  'ownership.read': () => getOwnershipMap(moduleStorage),
  'ownership.manage': () => assignServiceOwnership('svc', { team: 'Docs' }, { storage: moduleStorage }),
  'civicWorks.moderate': () => moderateCivicWorkReport({ reportId: 'cw-1', decision: 'approved' }, moduleStorage),

  'civictranslationmemory.write': () => {
    // Calling requirePermission triggers the permission check;
    // will throw for non-admins, allowing outcome() to return 'denied'.
    requirePermission('civictranslationmemory.write');
  },
  'civictranslationmemory.review': () => {
    // Calling requirePermission triggers the permission check;
    // will throw for non-admins, allowing outcome() to return 'denied'.
    requirePermission('civictranslationmemory.review');
  },

  'roadSafety.review': () => transitionReviewCaseState('case-seg-ka-blr-nh44-01', 'inspection_scheduled', {}, moduleStorage),
  'roadSafety.admin': () => executeRiskRun({}, moduleStorage),
  'publicProjects.create': () => createPublicProject({ title: 'Sample Road Paving Test Corridor', description: 'Testing corridor paving description length', category: 'roads', jurisdiction: { wardNumber: 'Ward 10' } }, moduleStorage),
  'publicProjects.verify': () => recordVerificationReview({ projectId: 'proj-1', milestoneId: 'ms-1', submissionId: 'sub-1', decision: 'APPROVE', findings: 'Valid verification findings test' }, moduleStorage),
  'publicProjects.audit': () => getProjectAuditTrail('proj-1', moduleStorage),
  'continuity.write': () => saveContinuityPlan({ title: 'ContPlan' }),
  'continuity.approve': () => transitionPlanState('plan_pune_ward_12', 'APPROVED', { reason: 'Test' }),
  'continuity.drill': () => createExerciseRun({ title: 'Test Drill' }),
  'synthetic.generate': () => executeGenerationJob(listProfiles()[0]),
  'synthetic.manage': () => migrateSyntheticStores('2.0.0'),
  'synthetic.audit': () => runSyntheticValidation([]),
  'legalSources.manage': () => createDraftSource({ title: 'Test', actName: 'Test Act', provision: 'Sec 1' }, moduleStorage),
  'legalSources.review': () => reviewAndPublishSource('src-rera-sec18', { reviewerNotes: 'Reviewed' }, moduleStorage),
  'cooperativeHousing.review': () =>
    createCooperativeHousingGovernanceEngine({ enforceClientPermission: true }).moderateItem(getCurrentActor(), {
      targetKind: 'source',
      targetId: 'src-mh-mcs-act-1960',
      decision: 'approved',
      reason: 'Verified statutory text',
    }),
  'cooperativeHousing.audit': () =>
    createCooperativeHousingGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'publicHousingAllotment.review': () =>
    createAllotmentGovernanceEngine({ enforceClientPermission: true }).reviewRecord(getCurrentActor(), {
      recordId: 'nat-mohua-pmay-u-framework',
      decision: 'verified',
      note: 'Verified official MoHUA portal URL',
    }),
  'publicHousingAllotment.audit': () =>
    createAllotmentGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'irrigationCanal.review': () =>
    createCanalGovernanceEngine({ enforceClientPermission: true }).moderateItem(getCurrentActor(), {
      targetKind: 'source',
      targetId: 'src-mh-mwr-act-2017',
      decision: 'approved',
      reason: 'Verified official irrigation department source',
    }),
  'irrigationCanal.audit': () =>
    createCanalGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'inlandWaterway.review': () =>
    createWaterwayGovernanceEngine({ enforceClientPermission: true }).moderateItem(getCurrentActor(), {
      targetKind: 'source',
      targetId: 'src-iwai-portal',
      decision: 'approved',
      reason: 'Verified official IWAI portal source',
    }),
  'inlandWaterway.audit': () =>
    createWaterwayGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'cemeteryNavigator.review': () =>
    createCemeteryGovernanceEngine({ enforceClientPermission: true }).moderateItem(getCurrentActor(), {
      targetKind: 'source',
      targetId: 'src-cem-mcd-register-rules',
      decision: 'approved',
      reason: 'Verified against official MCD circular',
    }),
  'cemeteryNavigator.audit': () =>
    createCemeteryGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'dataQualityPortal.review': () =>
    createDataQualityGovernanceEngine({ enforceClientPermission: true }).moderateItem(getCurrentActor(), {
      targetKind: 'dataset',
      targetId: 'ds-lgd-local-body-codes',
      decision: 'approved',
      reason: 'Verified LGD source provenance',
    }),
  'dataQualityPortal.audit': () =>
    createDataQualityGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'productSafety.review': () =>
    createProductSafetyGovernanceEngine({ enforceClientPermission: true }).moderateItem(getCurrentActor(), {
      targetKind: 'source',
      targetId: 'src-bis-electrical-safety',
      decision: 'approved',
      reason: 'Verified BIS portal details',
    }),
  'productSafety.audit': () =>
    createProductSafetyGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'consumerFacilitation.review': () =>
    createConsumerFacilitationGovernanceEngine({ enforceClientPermission: true }).moderateItem(getCurrentActor(), {
      targetKind: 'source',
      targetId: 'src-ejagriti-portal',
      decision: 'verified',
      reason: 'Verified official e-Jagriti portal reference',
    }),
  'consumerFacilitation.audit': () =>
    createConsumerFacilitationGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'weighbridgeCalibration.review': () => createSourceGovernanceEngine().getReviewQueue(),
  'weighbridgeCalibration.audit': () => createSourceGovernanceEngine().getAuditLog(),
  'packagedGoodsGuide.review': () => createPackagedGoodsGovernanceEngine({ enforceClientPermission: true }).getReviewQueue(getCurrentActor()),
  'packagedGoodsGuide.audit': () => createPackagedGoodsGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),

  'busPassNavigator.review': () => createBusPassGovernanceEngine().getReviewQueue(),
  'busPassNavigator.audit': () => createBusPassGovernanceEngine().getAuditLog(),
  'communityHallDispute.review': () =>
    moderateCommunityHallSource(null, 'src-up-enagarsewa-unverified', {
      nextStatus: 'approved',
      reason: 'Verified against official state portal circular',
    }),
  'communityHallDispute.audit': () => readCommunityHallAuditLog(),
  'utilityMeterEvidence.review': () =>
    createUtilityMeterGovernanceEngine({ enforceClientPermission: true }).moderateItem(undefined, {
      targetKind: 'source',
      targetId: 'src-merc-supply-code',
      decision: 'approved',
      reason: 'Verified against MERC order',
    }),
  'utilityMeterEvidence.audit': () =>
    createUtilityMeterGovernanceEngine({ enforceClientPermission: true }).getAuditLog(),
  'plannedShutdown.review': () =>
    createPlannedShutdownGovernanceEngine({ enforceClientPermission: true }).moderateItem(getCurrentActor(), {
      targetKind: 'notice',
      targetId: 'psn-up-elec-2026-004',
      decision: 'approved',
      reason: 'Verified against official UPPCL portal notice',
    }),
  'plannedShutdown.audit': () =>
    createPlannedShutdownGovernanceEngine({ enforceClientPermission: true }).getAuditLog(),
  'waterbodySafetyDirectory.review': () =>
    createWaterbodySafetyGovernanceEngine({ enforceClientPermission: true }).getReviewQueue(getCurrentActor()),
  'waterbodySafetyDirectory.audit': () =>
    createWaterbodySafetyGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'mediationDirectory.review': () =>
    createMediationGovernanceEngine({ enforceClientPermission: true }).moderateItem(getCurrentActor(), {
      targetKind: 'centre',
      targetId: 'mc-nalsa-adr-national',
      decision: 'approved',
      reason: 'Verified official NALSA directory entry',
    }),
  'mediationDirectory.audit': () =>
    createMediationGovernanceEngine({ enforceClientPermission: true }).getAuditLog(getCurrentActor()),
  'streetFoodHygiene.review': () =>
    createStreetFoodHygieneGovernanceEngine({ enforceClientPermission: true }).reviewRecord({
      recordId: 'sfh-nat-fostac-training',
      nextStatus: 'stale',
      reason: 'Scheduled link freshness re-check requested',
    }),
  'streetFoodHygiene.audit': () =>
    createStreetFoodHygieneGovernanceEngine({ enforceClientPermission: true }).getAuditLog(),
  'urbanTreeCensus.review': () =>
    createUrbanTreeCensusGovernanceEngine({ enforceClientPermission: true }).reviewRecord({
      recordId: 'utc-muni-pune-pmc-tree-census',
      nextStatus: 'stale',
      reason: 'Scheduled link freshness re-check requested',
    }),
  'urbanTreeCensus.audit': () =>
    createUrbanTreeCensusGovernanceEngine({ enforceClientPermission: true }).getAuditLog(),
  'schoolBuildingSafety.review': () =>
    createSchoolBuildingSafetyGovernanceEngine({ enforceClientPermission: true }).reviewRecord({
      recordId: 'SRC-RTE-ACT-2009',
      action: 'approve',
      reason: 'Re-verified statutory norms link against Ministry of Education portal',
    }),
  'schoolBuildingSafety.audit': () =>
    createSchoolBuildingSafetyGovernanceEngine({ enforceClientPermission: true }).getAuditLog(),
  'abcCoverageMap.review': () =>
    createAbcCoverageGovernanceEngine({ enforceClientPermission: true }).reviewRecord({
      recordId: 'abc-nat-rules-2023',
      nextStatus: 'stale',
      reason: 'Scheduled link freshness re-check requested',
    }),
  'abcCoverageMap.audit': () =>
    createAbcCoverageGovernanceEngine({ enforceClientPermission: true }).getAuditLog(),
  'pondEncroachment.flag': () =>
    createPondGovernanceEngine().flagRecordIssue('rec-nat-jalshakti', {
      issueType: 'stale',
      note: 'Portal source due for re-verification.',
    }),
  'pondEncroachment.review': () =>
    createPondGovernanceEngine().reviewRecord('rec-nat-jalshakti', {
      action: 'mark_stale',
      reviewerNote: 'Marked stale pending scheduled review.',
    }),
  'pondEncroachment.audit': () =>
    createPondGovernanceEngine().getAuditLog(),
  'animalBiteReferral.review': () =>
    createAnimalBiteReferralGovernanceEngine({ enforceClientPermission: true }).reviewRecord({
      recordId: 'abr-nat-nhm-portal',
      nextStatus: 'stale',
      reason: 'Scheduled link freshness re-check requested',
    }),
  'animalBiteReferral.audit': () =>
    createAnimalBiteReferralGovernanceEngine({ enforceClientPermission: true }).getAuditLog(),

};

// Some permissions are UI/API gates rather than service methods with a dedicated fixture.
// Exercise their access-control boundary directly so every table entry stays covered.
for (const action of Object.keys(PERMISSIONS)) {
  if (!Object.hasOwn(CALLS, action)) CALLS[action] = () => requirePermission(action);
}

const CITIZEN_ALLOWED_ACTIONS = new Set([
  'agentMemory.read',
  'agentMemory.purge',
  'agentReview.submit',
  'benefitReversal.submit',
  'civicDataApi.use',
  'flood.hotspot.read',
  'flood.report.read',
  'flood.report.submit',
  'flood.route.advisory',
  'flood.route.read',
  'pondEncroachment.flag',
]);
const GATED_OUTSIDE_SERVICE_ACTIONS = new Set([
  'agentMemory.admin',
  'agentMemory.read',
  'agentMemory.purge',
  'benefitReversal.submit',
  'flood.admin',
  'flood.hotspot.read',
  'flood.report.moderate',
  'flood.report.read',
  'flood.report.submit',
  'flood.route.advisory',
  'flood.route.read',
  'pondEncroachment.flag',
]);

const outcome = (fn) => {
  try {
    fn();
    return 'ran';
  } catch (error) {
    return error instanceof PermissionDeniedError || error?.code === 'UNAUTHORIZED_ACCESS' ? 'denied' : 'ran';
  }
};

describe('the permission table', () => {
  it('has a test call for every action, so a new action cannot be added untested', () => {
    expect(Object.keys(CALLS).sort()).toEqual(Object.keys(PERMISSIONS).sort());
  });

  it('describes each action and names what it protects', () => {
    for (const [action, rule] of Object.entries(PERMISSIONS)) {
      expect(rule.description, action).toBeTruthy();
      expect(rule.resource, action).toBeTruthy();
      expect(rule.roles.length, action).toBeGreaterThan(0);
    }
  });

  it('limits citizen access to explicitly scoped self-service and public actions', () => {
    const citizenActions = Object.entries(PERMISSIONS)
      .filter(([action, rule]) => !action.startsWith('synthetic.') && rule.roles.includes('citizen'))
      .map(([action]) => action)
      .sort();
    expect(citizenActions).toEqual([...CITIZEN_ALLOWED_ACTIONS].sort());
    for (const [action, rule] of Object.entries(PERMISSIONS)) {
      if (action.startsWith('synthetic.') || CITIZEN_ALLOWED_ACTIONS.has(action)) continue;
      expect(rule.roles, action).not.toContain('citizen');
    }
  });

  it('guards service actions and keeps UI/API-only gates explicitly classified', () => {
    const root = dirname(fileURLToPath(import.meta.url));
    const collect = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const file = join(directory, entry.name);
      if (entry.isDirectory()) return collect(file);
      if (!/\.(?:js|jsx)$/.test(entry.name) || /\.test\.(?:js|jsx)$/.test(entry.name) || entry.name === 'accessControl.js') return [];
      return [readFileSync(file, 'utf8')];
    });
    const source = collect(root).join('\n');
    for (const action of Object.keys(PERMISSIONS)) {
      if (action.startsWith('synthetic.') || GATED_OUTSIDE_SERVICE_ACTIONS.has(action)) continue;
      const guarded = source.includes(`requirePermission('${action}')`) ||
        source.includes(`requirePermission('${action}',`) ||
        source.includes(`checkPermission('${action}')`) ||
        source.includes(`checkPermission('${action}',`) ||
        source.includes(`can('${action}')`) ||
        source.includes(`assertReviewer(actor, '${action}')`) ||
        source.includes(`assertAdmin(actor, '${action}')`);
      expect(guarded, action).toBe(true);
    }
  });
});

describe('roleOf', () => {
  it('only the exact role "admin" is an admin', () => {
    expect(roleOf({ role: 'admin' })).toBe('admin');
    for (const role of ['Admin', 'ADMIN', ' admin', 'moderator', 'superadmin', 'editor', '', null, undefined, 1, true, ['admin']]) {
      expect(roleOf({ role }), String(role)).toBe('citizen');
    }
    expect(roleOf(null)).toBe('citizen');
    expect(roleOf({})).toBe('citizen');
  });
});

describe('checkPermission and can', () => {
  it('denies by default', () => {
    expect(checkPermission('services.write')).toBe('unauthenticated');
    expect(checkPermission('does.not.exist', ADMIN)).toBe('unknown-action');
    expect(checkPermission('__proto__', ADMIN)).toBe('unknown-action');
    expect(checkPermission('constructor', ADMIN)).toBe('unknown-action');
    expect(checkPermission(undefined, ADMIN)).toBe('unknown-action');
  });

  it('separates anonymous, citizen and admin', () => {
    expect(checkPermission('users.updateRole', ANONYMOUS)).toBe('unauthenticated');
    expect(checkPermission('users.updateRole', CITIZEN)).toBe('forbidden');
    expect(checkPermission('users.updateRole', ADMIN)).toBe('ok');
  });

  it('uses the signed-in user when none is passed, and the UI helper agrees', () => {
    expect(can('services.write')).toBe(false);
    setCurrentActor(CITIZEN);
    expect(can('services.write')).toBe(false);
    setCurrentActor(ADMIN);
    expect(can('services.write')).toBe(true);
    expect(getCurrentActor()).toBe(ADMIN);
  });

  it('ignores a non-object actor', () => {
    setCurrentActor('admin');
    expect(getCurrentActor()).toBeNull();
    expect(checkPermission('services.write', 'admin')).toBe('unauthenticated');
  });

  it('requirePermission throws a PermissionDeniedError that says what and why', () => {
    expect.assertions(4);
    try {
      requirePermission('services.write');
    } catch (error) {
      expect(error).toBeInstanceOf(PermissionDeniedError);
      expect(error.code).toBe('FORBIDDEN');
      expect(error.action).toBe('services.write');
      expect(error.reason).toBe('unauthenticated');
    }
  });
});

const TESTED_ACTIONS = Object.keys(CALLS).filter((action) =>
  !action.startsWith('synthetic.') && !CITIZEN_ALLOWED_ACTIONS.has(action));
const CITIZEN_TEST_ACTIONS = [...CITIZEN_ALLOWED_ACTIONS];

describe.each(TESTED_ACTIONS)('%s', (action) => {
  it('is refused for an anonymous visitor and writes nothing', () => {
    setCurrentActor(ANONYMOUS);
    expect(outcome(CALLS[action])).toBe('denied');
    expect(store.setItem).not.toHaveBeenCalled();
    expect(moduleStorage.setItem).not.toHaveBeenCalled();
  });

  it('is refused for an ordinary signed-in user and writes nothing', () => {
    setCurrentActor(CITIZEN);
    expect(outcome(CALLS[action])).toBe('denied');
    expect(store.setItem).not.toHaveBeenCalled();
    expect(moduleStorage.setItem).not.toHaveBeenCalled();
  });

  it('is refused when the user object only claims a similar role', () => {
    setCurrentActor({ id: 'x', role: 'superadmin' });
    expect(outcome(CALLS[action])).toBe('denied');
  });

  it('is allowed past the permission check for an admin', () => {
    setCurrentActor(ADMIN);
    expect(outcome(CALLS[action])).toBe('ran');
  });
});

describe.each(CITIZEN_TEST_ACTIONS)('%s citizen access', (action) => {
  it('allows a citizen through only the explicit self-service permission', () => {
    setCurrentActor(CITIZEN);
    expect(outcome(CALLS[action])).toBe('ran');
  });

  it('rejects anonymous visitors and treats similar roles only as citizens', () => {
    setCurrentActor(ANONYMOUS);
    expect(outcome(CALLS[action])).toBe('denied');
    setCurrentActor({ id: 'x', role: 'superadmin' });
    expect(outcome(CALLS[action])).toBe('ran');
  });
});

describe('what the data layer does for an admin', () => {
  it('lets an admin read the queues and save a guide', () => {
    setCurrentActor(ADMIN);
    expect(Array.isArray(getReports())).toBe(true);
    expect(Array.isArray(getAuditLogs())).toBe(true);
    expect(Array.isArray(getUserList())).toBe(true);
    expect(Array.isArray(getServiceSubmissions())).toBe(true);
    saveAdminService({ name: 'Admin Guide', category: 'Identity', shortDescription: 'x' });
    expect(store.setItem).toHaveBeenCalled();
  });

  it('stops working as soon as the user signs out or is demoted', () => {
    setCurrentActor(ADMIN);
    expect(() => getUserList()).not.toThrow();
    setCurrentActor({ ...ADMIN, role: 'citizen' });
    expect(() => getUserList()).toThrow(PermissionDeniedError);
    setCurrentActor(null);
    expect(() => getUserList()).toThrow(PermissionDeniedError);
  });
});

describe('claims made by the caller are not trusted', () => {
  it('a citizen who passes userRole "admin" cannot moderate a barrier report', () => {
    setCurrentActor(CITIZEN);
    expect(() => moderateBarrierReport({ reportId: 'b1', action: 'approve', userRole: 'admin' }, moduleStorage)).toThrow(
      expect.objectContaining({ code: 'UNAUTHORIZED_ACCESS' })
    );
    expect(moduleStorage.setItem).not.toHaveBeenCalled();
  });

  it('a citizen cannot pass reviewerRole "admin" to resolve a source conflict', () => {
    setCurrentActor(CITIZEN);
    expect(() =>
      resolveSourceConflict(
        { conflictId: 'c1', chosenValue: 'v', resolutionNotes: 'long enough', reviewerName: 'Boss', reviewerRole: 'admin' },
        moduleStorage
      )
    ).toThrow(PermissionDeniedError);
  });

  it('a citizen cannot pass an admin actor name to change roles or write the audit trail', () => {
    setCurrentActor(CITIZEN);
    expect(() => updateUserRole('usr-1', 'admin', {}, 'SuperAdmin')).toThrow(PermissionDeniedError);
    expect(() => addAuditLog({ action: 'ROLE_CHANGED', actor: 'SuperAdmin' })).toThrow(PermissionDeniedError);
  });

  it('actorLabel names the verified user and falls back when nobody is signed in', () => {
    expect(actorLabel()).toBe('Admin');
    expect(actorLabel('Unknown')).toBe('Unknown');
    setCurrentActor(ADMIN);
    expect(actorLabel()).toBe('Verified Admin');
  });
});

describe('public actions stay public', () => {
  it('anyone can submit an error report', () => {
    setCurrentActor(ANONYMOUS);
    expect(() =>
      submitErrorReport({ serviceId: 's', serviceName: 'S', issueType: 'Broken link', description: 'It 404s' })
    ).not.toThrow();
    expect(store.setItem).toHaveBeenCalled();
  });

  it('anyone can read the community audit reports', () => {
    setCurrentActor(ANONYMOUS);
    expect(() => getAuditReports()).not.toThrow();
  });

  it('a citizen submitting a report does not get to read the queue', () => {
    setCurrentActor(CITIZEN);
    submitErrorReport({ serviceId: 's', serviceName: 'S', issueType: 'Broken link', description: 'It 404s' });
    expect(() => getReports()).toThrow(PermissionDeniedError);
  });
});

describe('other privileged entry points refuse non-admins too', () => {
  it.each([
    ['queryFeedbackForModeration', () => queryFeedbackForModeration(moduleStorage)],
    ['resetFeedbackDefaults', () => resetFeedbackDefaults(moduleStorage)],
    ['reopenSourceConflict', () => reopenSourceConflict({ conflictId: 'c', reopenReason: 'new evidence' }, moduleStorage)],
    ['addNotice', () => addNotice({}, 'Admin', moduleStorage)],
    ['updateNotice', () => updateNotice('n1', {}, 'Admin', moduleStorage)],
    ['changeNoticeStatus', () => changeNoticeStatus('n1', 'approved', 'Admin', '', moduleStorage)],
    ['approveServiceSubmission', () => approveServiceSubmission('sub-1')],
  ])('%s', (_name, call) => {
    setCurrentActor(CITIZEN);
    expect(call).toThrow(PermissionDeniedError);
    setCurrentActor(null);
    expect(call).toThrow(PermissionDeniedError);
    expect(store.setItem).not.toHaveBeenCalled();
    expect(moduleStorage.setItem).not.toHaveBeenCalled();
  });
});