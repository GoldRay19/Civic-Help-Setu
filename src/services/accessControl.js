/**
 * Who may do what, enforced where the data is read and written.
 *
 * Hiding an admin button or wrapping a route in <ProtectedRoute> only decides what a page
 * *shows*. Every function that reads or changes admin-only records calls `requirePermission` first,
 * so a direct call (a stale tab, a bug in another component, a test) is refused too.
 *
 * Rules:
 *  - Deny by default: an action that is not in PERMISSIONS, a missing user and an unknown role are
 *    all refused.
 *  - The caller never passes its own role. The signed-in user is registered once by AuthProvider
 *    (`setCurrentActor`) and read from here.
 *  - The role is exactly "admin" or "citizen" (see roleService.js); anything else is a citizen.
 *
 * Limit, stated plainly: this app has no server and keeps its records in the browser's
 * localStorage, so someone using the browser's developer tools can still edit those records or
 * call these functions from the console. These checks stop mistakes and UI-only gating; real
 * enforcement for shared data needs a backend or Firebase rules (see docs/ACCESS_CONTROL.md).
 */

/** Translation Memory privileged actions: who may do what. Add new features here. */
export const TRANSLATION_MEMORY_PERMISSIONS = {
  'civictranslationmemory.write': {
    roles: ['admin'],
    resource: 'civic_translation_memory',
    description: 'Submit, rollback or manage translation memory entries',
  },
  'civictranslationmemory.review': {
    roles: ['admin'],
    resource: 'civic_translation_memory',
    description: 'Approve or reject translation memory proposals',
  },
};

/** Every privileged action: who may do it, and what it touches. Add new admin features here. */
export const PERMISSIONS = {
  'services.write': { roles: ['admin'], resource: 'civicbridge_custom_services', description: 'Add or edit a service guide' },
  'services.import': { roles: ['admin'], resource: 'civicbridge_custom_services', description: 'Bulk import service guides' },
  'services.delete': { roles: ['admin'], resource: 'civicbridge_custom_services', description: 'Remove a service guide' },
  'services.archive': { roles: ['admin'], resource: 'civicbridge_custom_services', description: 'Archive or restore service guides' },
  'services.review': { roles: ['admin'], resource: 'civicbridge_service_drafts_v1', description: 'Approve or return a high-impact service change sent for second review' },
  'services.bulkEdit': { roles: ['admin'], resource: 'civicbridge_custom_services', description: 'Preview, propose, apply, roll back or discard a bulk edit of service guides' },
  'catalogue.migrate': { roles: ['admin'], resource: 'civicbridge_custom_services', description: 'Preview, apply or roll back a catalogue data migration' },
  'reports.read': { roles: ['admin'], resource: 'civicbridge_error_reports', description: 'Read the error report queue (holds reporter emails)' },
  'reports.resolve': { roles: ['admin'], resource: 'civicbridge_error_reports', description: 'Resolve an error report' },
  'reports.dismiss': { roles: ['admin'], resource: 'civicbridge_error_reports', description: 'Dismiss an error report' },
  'audit.write': { roles: ['admin'], resource: 'civicbridge_audit_logs', description: 'Add an entry to the admin audit trail' },
  'audit.read': { roles: ['admin'], resource: 'civicbridge_audit_logs', description: 'Read the admin audit trail' },
  'users.read': { roles: ['admin'], resource: 'civicbridge_rbac_users', description: 'Read the role list' },
  'users.updateRole': { roles: ['admin'], resource: 'civicbridge_rbac_users', description: 'Change a user role or permissions' },
  'submissions.read': { roles: ['admin'], resource: 'civicbridge_service_submissions', description: 'Read community service submissions (hold contributor emails)' },
  'submissions.review': { roles: ['admin'], resource: 'civicbridge_service_submissions', description: 'Approve or reject a submission' },
  'communityAudits.resolve': { roles: ['admin'], resource: 'civicbridge_community_audits', description: 'Resolve a community audit report' },
  'sourceConflicts.review': { roles: ['admin'], resource: 'civicbridge_source_conflicts', description: 'Resolve or reopen a source conflict' },
  'barriers.moderate': { roles: ['admin'], resource: 'civicbridge_barrier_reports', description: 'Moderate a barrier report' },
  'feedback.moderate': { roles: ['admin'], resource: 'bottleneck feedback', description: 'Review, list for moderation or reset bottleneck feedback' },
  'notices.manage': { roles: ['admin'], resource: 'notice digest', description: 'Add, edit, change the status of or reset notices' },
  'links.check': { roles: ['admin'], resource: 'link health records', description: 'Check an official application link and record the result' },
  'availabilityNotices.manage': { roles: ['admin'], resource: 'service availability notices', description: 'Add, edit, publish or withdraw a service availability notice' },
  'shelterStatus.publish': { roles: ['admin'], resource: 'civicbridge_shelter_status_publications_v1', description: 'Publish or review source-owner-confirmed emergency shelter status, services and accessibility information' },
  'shelterStatus.audit': { roles: ['admin'], resource: 'civicbridge_shelter_status_publications_v1', description: 'Read the emergency shelter status publication and review audit history' },
  'healthContinuity.publish': { roles: ['admin'], resource: 'civicbridge_health_facility_continuity_v1', description: 'Verify and publish public health facility service status, disruptions and referral notices' },
  'healthContinuity.audit': { roles: ['admin'], resource: 'civicbridge_health_facility_continuity_v1', description: 'Read the public health facility continuity publication and gap-review audit history' },
  'freshness.review': { roles: ['admin'], resource: 'service review overrides', description: 'Record that a service guide was reviewed' },
  'ownership.read': { roles: ['admin'], resource: 'civicbridge_service_ownership_v1', description: 'Read who is assigned to review each service guide, with private notes' },
  'ownership.manage': { roles: ['admin'], resource: 'civicbridge_service_ownership_v1', description: 'Assign, reassign or clear the reviewer of a service guide' },
  'civicWorks.moderate': { roles: ['admin'], resource: 'civicbridge_civic_works_reports_v1', description: 'Moderate ward-level civic work reports, cluster duplicates, record official acknowledgements and verify completion evidence' },
  'parks.moderate': { roles: ['admin'], resource: 'civicbridge_public_park_directory_v1', description: 'Approve, reject, or request corrections for public park records and maintenance reports' },
  'grievanceRedaction.review': { roles: ['admin'], resource: 'civicbridge_grievance_redaction_v1', description: 'Approve redacted grievance drafts, resolve source conflicts and review correction appeals before publication' },

  'civictranslationmemory.write': { roles: ['admin'], resource: 'civic_translation_memory', description: 'Submit, rollback or manage translation memory entries' },
  'civictranslationmemory.review': { roles: ['admin'], resource: 'civic_translation_memory', description: 'Approve or reject translation memory proposals' },


  'civicDataApi.use': { roles: ['admin', 'citizen'], resource: 'civicbridge_api_clients_v1', description: 'Create and use scoped developer sandbox credentials' },
  'civicDataApi.admin': { roles: ['admin'], resource: 'civicbridge_access_audits_v1', description: 'Approve production API clients, inspect usage anomalies and read API audit logs' },

  'synthetic.generate': { roles: ['admin', 'citizen'], resource: 'civicbridge_synthetic_profiles_v1', description: 'Generate reproducible synthetic civic datasets' },
  'synthetic.manage': { roles: ['admin'], resource: 'civicbridge_synthetic_profiles_v1', description: 'Configure schema catalog and synthetic profiles' },
  'synthetic.audit': { roles: ['admin', 'citizen'], resource: 'civicbridge_synthetic_validation_runs_v1', description: 'Audit PII detection and validation runs' },
  'roadSafety.review': { roles: ['admin'], resource: 'civicbridge_review_cases_v1', description: 'Review detected road safety blackspots, conduct site inspections, and plan interventions' },
  'roadSafety.admin': { roles: ['admin'], resource: 'civicbridge_risk_runs_v1', description: 'Configure risk weighting parameters, trigger risk runs, and archive road safety cases' },

  'agentReview.read': { roles: ['admin'], resource: 'civicbridge_agent_review_studio_v1', description: 'Inspect high-impact AI proposals, source passages, and review audit history' },
  'agentReview.decide': { roles: ['admin'], resource: 'civicbridge_agent_review_studio_v1', description: 'Approve, edit, reject, escalate, or fork versioned AI civic outputs' },
  'agentReview.submit': { roles: ['admin', 'citizen'], resource: 'civicbridge_agent_review_studio_v1', description: 'Flag and submit an untrusted AI civic output proposal for human review' },


  'agentMemory.admin': { roles: ['admin'], resource: 'chsetu:mem', description: 'Administer system-wide agent memory lifecycle sweeps and dead-letter queues' },
  'agentMemory.read': { roles: ['admin', 'citizen'], resource: 'chsetu:mem', description: 'Read scoped case memory' },
  'agentMemory.purge': { roles: ['admin', 'citizen'], resource: 'chsetu:mem', description: 'Purge scoped case memory' },

  'publicProjects.create': { roles: ['admin'], resource: 'civicbridge_public_projects_v1', description: 'Create and configure public infrastructure projects, milestones and geometries' },
  'publicProjects.verify': { roles: ['admin'], resource: 'civicbridge_verification_reviews_v1', description: 'Verify evidence and record milestone decisions for public projects' },
  'publicProjects.audit': { roles: ['admin'], resource: 'civicbridge_project_audit_logs_v1', description: 'Inspect append-only project verification audit logs and unredacted assets' },
  'continuity.write': { roles: ['admin'], resource: 'civicbridge_continuity_plans_v1', description: 'Create or update public service continuity plans and service dependencies' },
  'continuity.approve': { roles: ['admin'], resource: 'civicbridge_continuity_plans_v1', description: 'Approve, activate or supersede continuity plans' },
  'continuity.drill': { roles: ['admin'], resource: 'civicbridge_exercise_runs_v1', description: 'Schedule and facilitate incident tabletop exercises and record decisions' },
  // Flood Hotspot Forecast and Safe-Route Advisory Engine
  'flood.intelligence.execute': { roles: ['admin'], resource: 'civicbridge_flood_forecast_runs_v1', description: 'Execute flood risk model runs and generate hotspot cells' },
  'flood.report.submit': { roles: ['citizen', 'admin'], resource: 'civicbridge_flood_reports_v1', description: 'Submit a flood waterlogging observation or report' },
  'flood.report.moderate': { roles: ['admin'], resource: 'civicbridge_flood_reports_v1', description: 'Moderate flood reports: validate, reject, or flag as spam' },
  'flood.report.read': { roles: ['citizen', 'admin'], resource: 'civicbridge_flood_reports_v1', description: 'Read flood reports within jurisdiction' },
  'flood.hotspot.read': { roles: ['citizen', 'admin'], resource: 'civicbridge_flood_hotspot_cells_v1', description: 'Read computed hotspot cells and risk levels' },
  'flood.route.advisory': { roles: ['citizen', 'admin'], resource: 'civicbridge_flood_route_advisories_v1', description: 'Generate safe route advisories avoiding flood hotspots' },
  'flood.route.read': { roles: ['citizen', 'admin'], resource: 'civicbridge_flood_route_advisories_v1', description: 'Read route advisories within jurisdiction' },
  'flood.admin': { roles: ['admin'], resource: 'civicbridge_flood_forecast_runs_v1', description: 'Configure flood intelligence parameters, trigger runs, and archive data' },
  'legalSources.manage': { roles: ['admin'], resource: 'civicbridge_legal_sources_v1', description: 'Create, edit, or supersede legal sources' },
  'legalSources.review': { roles: ['admin'], resource: 'civicbridge_legal_sources_v1', description: 'Review, approve, publish or roll back legal source versions' },
  'glossary.write': { roles: ['admin'], resource: 'civicbridge_custom_glossary_v1', description: 'Add, edit, verify, or review plain-language glossary terminology entries' },
  'cooperativeHousing.review': { roles: ['admin'], resource: 'chs_cooperative_housing_v1', description: 'Approve, mark needs_correction, reject, or retire cooperative housing sources and public records' },
  'cooperativeHousing.audit': { roles: ['admin'], resource: 'chs_cooperative_housing_v1', description: 'Inspect cooperative housing society source moderation audit trails' },
  'publicHousingAllotment.review': { roles: ['admin'], resource: 'chs_public_housing_allotment_v1', description: 'Review, verify, flag, or supersede public housing allotment draw and waitlist reference records' },
  'publicHousingAllotment.audit': { roles: ['admin'], resource: 'chs_public_housing_allotment_v1', description: 'Inspect auditable change history for public housing allotment draw and waitlist records' },
  'irrigationCanal.review': { roles: ['admin'], resource: 'chs_irrigation_canal_v1', description: 'Approve, mark needs_correction, reject, or retire irrigation canal sources and public records' },
  'irrigationCanal.audit': { roles: ['admin'], resource: 'chs_irrigation_canal_v1', description: 'Inspect irrigation canal source moderation audit trails' },
  'inlandWaterway.review': { roles: ['admin'], resource: 'chs_inland_waterway_v1', description: 'Review, flag conflicts, approve, or retire inland waterway terminal, notice, and source records' },
  'inlandWaterway.audit': { roles: ['admin'], resource: 'chs_inland_waterway_v1', description: 'Inspect inland waterway directory editorial review audit logs' },
  'dataQualityPortal.review': { roles: ['admin'], resource: 'chs_data_quality_portal_v1', description: 'Moderate dataset provenance records and correction-request statuses' },
  'dataQualityPortal.audit': { roles: ['admin'], resource: 'chs_data_quality_portal_v1', description: 'Inspect hash-chained public data quality moderation audit logs' },
  'productSafety.review': { roles: ['admin'], resource: 'chs_product_safety_v1', description: 'Approve, mark needs_correction, reject, or retire consumer product safety sources and user incident submissions' },
  'productSafety.audit': { roles: ['admin'], resource: 'chs_product_safety_v1', description: 'Inspect consumer product safety source moderation audit trails' },
  'consumerFacilitation.review': { roles: ['admin'], resource: 'chs_consumer_facilitation_v1', description: 'Verify, mark needs_correction, reject, or retire consumer facilitation directory sources and review flags' },
  'consumerFacilitation.audit': { roles: ['admin'], resource: 'chs_consumer_facilitation_v1', description: 'Inspect hash-chained consumer facilitation directory moderation audit logs' },
  'weighbridgeCalibration.review': { roles: ['admin'], resource: 'chs_weighbridge_calibration_v1', description: 'Approve, request correction, reject, ingest, or retire weighbridge calibration sources and submissions' },
  'weighbridgeCalibration.audit': { roles: ['admin'], resource: 'chs_weighbridge_calibration_v1', description: 'Read weighbridge calibration source moderation audit logs' },
  'streetFoodHygiene.review': { roles: ['admin'], resource: 'chs_street_food_hygiene_v1', description: 'Validate, add, flag conflicting/stale, supersede, or review street food vendor hygiene public records' },
  'streetFoodHygiene.audit': { roles: ['admin'], resource: 'chs_street_food_hygiene_v1', description: 'Read street food vendor hygiene directory hash-chained public record audit logs' },
  'urbanTreeCensus.review': { roles: ['admin'], resource: 'chs_urban_tree_census_v1', description: 'Validate, add, flag conflicting/stale, supersede, or review urban tree census and objection register records' },
  'urbanTreeCensus.audit': { roles: ['admin'], resource: 'chs_urban_tree_census_v1', description: 'Read urban tree census and objection register hash-chained public record audit logs' },

  'abcCoverageMap.review': { roles: ['admin'], resource: 'chs_abc_coverage_map_v1', description: 'Validate, add, flag conflicting/stale/incomplete/unavailable/superseded, or review ABC transparency public records' },
  'abcCoverageMap.audit': { roles: ['admin'], resource: 'chs_abc_coverage_map_v1', description: 'Read ABC transparency map hash-chained public record audit logs' },

  'animalBiteReferral.review': { roles: ['admin'], resource: 'chs_animal_bite_referral_v1', description: 'Validate, add, flag, supersede, or review stray animal bite referral public source records' },
  'animalBiteReferral.audit': { roles: ['admin'], resource: 'chs_animal_bite_referral_v1', description: 'Read auditable change history for stray animal bite referral public source records' },

  'pdsWeighingScale.review': { roles: ['admin'], resource: 'chs_pds_weighing_scale_v1', description: 'Approve, flag conflicting/stale, supersede, or review PDS weighing scale public source records' },
  'pdsWeighingScale.audit': { roles: ['admin'], resource: 'chs_pds_weighing_scale_v1', description: 'Read PDS weighing scale public record change history audit log' },
  'packagedGoodsGuide.review': { roles: ['admin'], resource: 'chs_packaged_goods_evidence_v1', description: 'Approve, request correction, reject, supersede, or ingest Legal Metrology packaged goods sources and flags' },
  'packagedGoodsGuide.audit': { roles: ['admin'], resource: 'chs_packaged_goods_evidence_v1', description: 'Read Legal Metrology packaged goods source moderation audit logs' },
  'busPassNavigator.review': { roles: ['admin'], resource: 'chs_bus_pass_navigator_v1', description: 'Approve, request correction, reject, ingest, or retire bus pass sources and submissions' },
  'busPassNavigator.audit': { roles: ['admin'], resource: 'chs_bus_pass_navigator_v1', description: 'Read bus pass source moderation audit logs' },
  'communityHallDispute.review': { roles: ['admin'], resource: 'chs_community_hall_dispute_v1', description: 'Approve, request correction, reject, ingest, or retire community hall booking and fee sources' },
  'communityHallDispute.audit': { roles: ['admin'], resource: 'chs_community_hall_dispute_v1', description: 'Read community hall dispute moderation audit trail' },
  'utilityMeterEvidence.review': { roles: ['admin'], resource: 'chs_utility_meter_evidence_v1', description: 'Approve, request correction, reject, or retire utility meter evidence sources and submissions' },
  'utilityMeterEvidence.audit': { roles: ['admin'], resource: 'chs_utility_meter_evidence_v1', description: 'Inspect utility meter evidence source moderation audit logs' },
  'plannedShutdown.review': { roles: ['admin'], resource: 'chs_planned_shutdown_monitor_v1', description: 'Approve, request correction, reject, or retire planned shutdown notices and flag resolutions' },
  'plannedShutdown.audit': { roles: ['admin'], resource: 'chs_planned_shutdown_monitor_v1', description: 'Inspect planned shutdown notice moderation audit logs' },
  'benefitReversal.submit': { roles: ['citizen', 'admin'], resource: 'chs_benefit_payment_reversal_v1', description: 'Submit source staleness, conflict, or correction flags for review' },
  'benefitReversal.review': { roles: ['admin'], resource: 'chs_benefit_payment_reversal_v1', description: 'Approve, request correction, reject, or retire benefit payment reversal sources and submissions' },
  'benefitReversal.audit': { roles: ['admin'], resource: 'chs_benefit_payment_reversal_v1', description: 'Inspect benefit payment reversal source moderation audit logs' },
  'cemeteryNavigator.review': { roles: ['admin'], resource: 'chs_cemetery_navigator_v1', description: 'Approve, mark needs_correction, reject, or retire cemetery authorities, rules, and submissions' },
  'cemeteryNavigator.audit': { roles: ['admin'], resource: 'chs_cemetery_navigator_v1', description: 'Inspect cemetery navigator source moderation audit logs' },
  'waterbodySafetyDirectory.review': { roles: ['admin'], resource: 'chs_waterbody_safety_directory_v1', description: 'Verify, reject, or moderate public waterbody safety notices and non-official community observations' },
  'waterbodySafetyDirectory.audit': { roles: ['admin'], resource: 'chs_waterbody_safety_directory_v1', description: 'Inspect public waterbody safety directory moderation audit logs' },
  'pondEncroachment.flag': { roles: ['citizen', 'admin'], resource: 'chs_pond_encroachment_v1', description: 'Submit draft public pond record references or flag stale, conflicting, unavailable, or incomplete sources for review' },
  'pondEncroachment.review': { roles: ['admin'], resource: 'chs_pond_encroachment_v1', description: 'Approve, mark stale/conflicting/superseded/unavailable, or reject public pond encroachment records' },
  'pondEncroachment.audit': { roles: ['admin'], resource: 'chs_pond_encroachment_v1', description: 'Inspect community pond encroachment record review audit logs' },
  'mediationDirectory.review': { roles: ['admin'], resource: 'chs_mediation_directory_v1', description: 'Approve, request correction, reject, or retire mediation directory centres, sources, and correction reports' },
  'mediationDirectory.audit': { roles: ['admin'], resource: 'chs_mediation_directory_v1', description: 'Inspect mediation directory moderation and correction audit logs' },
  'schoolBuildingSafety.review': { roles: ['admin'], resource: 'chs_gov_school_building_safety_v1', description: 'Approve, correct, flag stale/conflicting, or retire government school building safety source records and resolve user corrections' },
  'schoolBuildingSafety.audit': { roles: ['admin'], resource: 'chs_gov_school_building_safety_v1', description: 'Inspect government school building safety source governance audit trail' },
  'antiRaggingNavigator.review': { roles: ['admin'], resource: 'chs_gov_college_anti_ragging_v1', description: 'Verify, amend, flag stale/conflicting, supersede, or resolve correction flags for government college anti-ragging source records' },
  'antiRaggingNavigator.audit': { roles: ['admin'], resource: 'chs_gov_college_anti_ragging_v1', description: 'Inspect append-only anti-ragging source moderation and correction audit history' },
  'bwgCompliance.review': { roles: ['admin'], resource: 'chs_bwg_compliance_tracker_v1', description: 'Draft, amend, verify, or flag public BWG compliance and notice guidance records' },
  'bwgCompliance.audit': { roles: ['admin'], resource: 'chs_bwg_compliance_tracker_v1', description: 'Inspect auditable change history for public BWG compliance records' },
  'marketFireSafety.review': { roles: ['admin'], resource: 'chs_market_fire_safety_v1', description: 'Approve, correct, flag stale/conflicting, or retire local market fire safety source records and resolve corrections' },
  'marketFireSafety.audit': { roles: ['admin'], resource: 'chs_market_fire_safety_v1', description: 'Inspect append-only audit trail for local market fire safety source governance' },
};

export class PermissionDeniedError extends Error {
  constructor(action, reason) {
    super(`Not allowed: ${action}`);
    this.name = 'PermissionDeniedError';
    this.code = 'FORBIDDEN';
    this.action = action;
    this.reason = reason;
  }
}

let currentActor = null;

const actorListeners = new Set();

/** Called by AuthProvider whenever the signed-in user changes. Pass null when signed out. */
export const setCurrentActor = (user) => {
  const previousId = currentActor?.id ?? null;
  currentActor = user && typeof user === 'object' ? user : null;
  if ((currentActor?.id ?? null) !== previousId) {
    // Deferred: AuthProvider calls this while rendering.
    queueMicrotask(() => actorListeners.forEach((listener) => listener()));
  }
};

/** Notifies when a different account signs in or out. Returns an unsubscribe function. */
export const subscribeActor = (listener) => {
  actorListeners.add(listener);
  return () => actorListeners.delete(listener);
};

export const getCurrentActor = () => currentActor;

/** The role to enforce: exactly "admin" counts as admin, everything else is a citizen. */
export const roleOf = (actor) => (actor && typeof actor.role === 'string' && actor.role === 'admin' ? 'admin' : 'citizen');

/**
 * @param {string} action a key of PERMISSIONS
 * @param {object|null} [actor] defaults to the signed-in user
 * @returns {'ok'|'unauthenticated'|'forbidden'|'unknown-action'}
 */
export const checkPermission = (action, actor = currentActor) => {
  if (!Object.prototype.hasOwnProperty.call(PERMISSIONS, action)) return 'unknown-action';
  if (!actor || typeof actor !== 'object') return 'unauthenticated';
  return PERMISSIONS[action].roles.includes(roleOf(actor)) ? 'ok' : 'forbidden';
};

/** For the UI: should this control be shown? (The data layer still enforces it.) */
export const can = (action, actor = currentActor) => checkPermission(action, actor) === 'ok';

/** Throws PermissionDeniedError unless the signed-in user may do `action`. */
export const requirePermission = (action, actor = currentActor) => {
  const result = checkPermission(action, actor);
  if (result !== 'ok') throw new PermissionDeniedError(action, result);
};

/** Name to record in the audit trail: the verified user, not whatever the caller passed in. */
export const actorLabel = (fallback = 'Admin') => {
  const actor = currentActor;
  return (actor && (actor.username || actor.fullName || actor.email)) || fallback;
};

/**
 * Resolves jurisdiction codes assigned to an actor.
 * @param {object|null} [actor] defaults to current actor
 * @returns {string[]} array of jurisdiction codes
 */
export const resolveActorJurisdictions = (actor = currentActor) => {
  if (!actor || typeof actor !== 'object') return [];
  if (Array.isArray(actor.jurisdictions)) return [...actor.jurisdictions];
  if (typeof actor.jurisdiction === 'string' && actor.jurisdiction) return [actor.jurisdiction];
  return [];
};
