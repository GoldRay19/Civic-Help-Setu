/**
 * Domain Models & Enums for the City Bus Depot Vehicle Fitness
 * and Preventive Maintenance Disclosure Portal (#6232).
 *
 * Design principles:
 * - Strict separation between official fleet-level disclosures and individual citizen defect reports.
 * - Explicit provenance on every notice and policy reference (jurisdiction, officialSourceUrl,
 *   publishedAt, effectiveDate, lastVerifiedAt, statusHistory).
 * - Never invent government rules, contact numbers, accessible-fleet availability, or legal status.
 * - Aggregate-only maintenance and fitness data — no per-vehicle security vulnerabilities or live tracking.
 */

export const PORTAL_SCHEMA_VERSION = 'bus-depot-fitness/v1';
export const DEFAULT_STALENESS_THRESHOLD_DAYS = 180;

export const SOURCE_RECORD_STATUSES = Object.freeze({
  CURRENT: 'current',
  AMENDED: 'amended',
  SUPERSEDED: 'superseded',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  SCHEDULED: 'scheduled',
  RESOLVED: 'resolved',
});

export const SOURCE_FEED_STATES = Object.freeze({
  READY: 'ready',
  LOADING: 'loading',
  EMPTY: 'empty',
  ERROR: 'error',
  UNAVAILABLE: 'unavailable',
});

export const STATUS_HISTORY_ACTIONS = Object.freeze({
  PUBLISHED: 'published',
  VERIFIED: 'verified',
  AMENDED: 'amended',
  SUPERSEDED: 'superseded',
  RENAMED: 'renamed',
  FLEET_TRANSFERRED: 'fleet_transferred',
  CONFLICT_FLAGGED: 'conflict_flagged',
  RESOLVED: 'resolved',
  MARKED_UNAVAILABLE: 'marked_unavailable',
});

export const DEFECT_CATEGORIES = Object.freeze([
  {
    id: 'accessibility_ramp_lift',
    label: 'Accessibility ramp, lift, or kneeling system',
    plainHint: 'Recurring difficulty boarding with a wheelchair, walker, or mobility aid.',
  },
  {
    id: 'recurring_safety',
    label: 'Recurring braking, steering, or tyre safety concern',
    plainHint: 'Repeated safety issue observed on a route corridor (do not include driver names or live tracking).',
  },
  {
    id: 'door_or_step_hazard',
    label: 'Door mechanism or step hazard',
    plainHint: 'Doors closing unexpectedly, worn anti-slip steps, or loose entry grab-rails.',
  },
  {
    id: 'emergency_exit_signage',
    label: 'Blocked emergency exit or missing safety signage',
    plainHint: 'Obstructed emergency exits, missing first-aid/extinguisher notices, or unreadable route boards.',
  },
  {
    id: 'interior_handrail_seating',
    label: 'Interior handrails, seating, or priority-seat markings',
    plainHint: 'Broken straps, damaged seats, or missing priority seating signage for seniors and persons with disabilities.',
  },
  {
    id: 'emission_or_fume_concern',
    label: 'Excessive smoke, exhaust fumes, or cabin ventilation issue',
    plainHint: 'Recurring visible smoke or poor cabin ventilation reported along a corridor.',
  },
  {
    id: 'other_recurring',
    label: 'Other recurring maintenance or accessibility defect',
    plainHint: 'Any other repeat passenger safety or accessibility issue needing authority review.',
  },
]);

export const RECURRING_FREQUENCIES = Object.freeze([
  { id: 'single_observed', label: 'Observed once (may affect others)' },
  { id: 'multiple_this_week', label: 'Repeated multiple times this week' },
  { id: 'recurring_this_month', label: 'Recurring pattern over the past month' },
  { id: 'ongoing_long_term', label: 'Ongoing issue across several months' },
]);

export const NON_SECURITY_DISCLOSURE_POLICY = Object.freeze({
  summary:
    'Public disclosures are aggregate fleet and depot maintenance summaries only. Exact live vehicle locations, VIN/chassis identifiers, security camera blind spots, depot gate protocols, charging/fuel vault details, and staff personal information are intentionally excluded.',
  noLiveClaim:
    'Civic Help Setu does not connect to live depot telemetry or submit complaints directly to transport authorities. Confirm current official notices directly with the responsible authority.',
});

export function createStatusHistoryEntry({
  date,
  action,
  summary,
  documentRef = null,
  sourceUrl = null,
  previousValue = null,
  newValue = null,
}) {
  return Object.freeze({
    date: date ?? null,
    action: action ?? STATUS_HISTORY_ACTIONS.PUBLISHED,
    summary: summary ?? '',
    documentRef,
    sourceUrl,
    previousValue,
    newValue,
  });
}

export function createPolicyReference({
  id,
  title,
  jurisdiction,
  authorityName,
  officialSourceUrl = null,
  documentRef = null,
  publishedAt = null,
  effectiveDate = null,
  lastVerifiedAt = null,
  status = SOURCE_RECORD_STATUSES.CURRENT,
  plainSummary = '',
  scopeNote = '',
  statusHistory = [],
}) {
  return Object.freeze({
    id,
    title,
    jurisdiction,
    authorityName,
    officialSourceUrl,
    documentRef,
    publishedAt,
    effectiveDate,
    lastVerifiedAt,
    status,
    plainSummary,
    scopeNote,
    statusHistory: Object.freeze(statusHistory.map(createStatusHistoryEntry)),
  });
}

export function createMaintenanceBlock({
  id,
  programName,
  cadenceLabel,
  scopeLevel = 'Aggregate fleet level',
  summary,
  windowLabel = null,
  lastPublishedAt = null,
  effectiveDate = null,
  lastVerifiedAt = null,
  officialSourceUrl = null,
  status = SOURCE_RECORD_STATUSES.UNAVAILABLE,
  supersededById = null,
  supersedesId = null,
  statusHistory = [],
}) {
  return Object.freeze({
    id,
    programName,
    cadenceLabel,
    scopeLevel,
    summary,
    windowLabel,
    lastPublishedAt,
    effectiveDate,
    lastVerifiedAt,
    officialSourceUrl,
    status,
    supersededById,
    supersedesId,
    statusHistory: Object.freeze(statusHistory.map(createStatusHistoryEntry)),
  });
}

export function createDisruptionNotice({
  id,
  depotId,
  title,
  corridorSummary,
  reasonSummary,
  passengerImpact,
  status = SOURCE_RECORD_STATUSES.CURRENT,
  jurisdiction,
  officialSourceUrl = null,
  documentRef = null,
  publishedAt = null,
  effectiveDate = null,
  effectiveTo = null,
  lastVerifiedAt = null,
  supersedesNoticeId = null,
  supersededByNoticeId = null,
  conflictNote = null,
  statusHistory = [],
}) {
  return Object.freeze({
    id,
    depotId,
    title,
    corridorSummary,
    reasonSummary,
    passengerImpact,
    status,
    jurisdiction,
    officialSourceUrl,
    documentRef,
    publishedAt,
    effectiveDate,
    effectiveTo,
    lastVerifiedAt,
    supersedesNoticeId,
    supersededByNoticeId,
    conflictNote,
    statusHistory: Object.freeze(statusHistory.map(createStatusHistoryEntry)),
  });
}

export function createFleetTransferRecord({
  id,
  fromDepotId,
  fromDepotLabel,
  toDepotId,
  toDepotLabel,
  effectiveDate,
  publishedAt = null,
  lastVerifiedAt = null,
  vehicleBandSummary,
  disclosedBatchCount = null,
  officialSourceUrl = null,
  documentRef = null,
  status = SOURCE_RECORD_STATUSES.CURRENT,
  doubleCountWarning = 'Counts reflect aggregate transfer notices only; do not add transferred batches to both depot totals.',
  statusHistory = [],
}) {
  return Object.freeze({
    id,
    fromDepotId,
    fromDepotLabel,
    toDepotId,
    toDepotLabel,
    effectiveDate,
    publishedAt,
    lastVerifiedAt,
    vehicleBandSummary,
    disclosedBatchCount,
    officialSourceUrl,
    documentRef,
    status,
    doubleCountWarning,
    statusHistory: Object.freeze(statusHistory.map(createStatusHistoryEntry)),
  });
}

export function createDepotDisclosureModel({
  id,
  depotCode,
  name,
  formerNames = [],
  authorityId,
  authorityName,
  authorityShortCode,
  jurisdiction,
  serviceRegion,
  city,
  dataDisclosureStatus = SOURCE_RECORD_STATUSES.UNAVAILABLE,
  isReferenceFixture = true,
  officialPortalUrl = null,
  officialSourceUrl = null,
  publishedAt = null,
  effectiveDate = null,
  lastVerifiedAt = null,
  stalenessThresholdDays = DEFAULT_STALENESS_THRESHOLD_DAYS,
  corridorsServed = [],
  grievanceChannel = {},
  accessibleFleet = {},
  maintenanceSchedule = [],
  policyReferenceIds = [],
  conflictNote = null,
  sourceNote = '',
  statusHistory = [],
}) {
  return Object.freeze({
    id,
    depotCode,
    name,
    formerNames: Object.freeze([...formerNames]),
    authorityId,
    authorityName,
    authorityShortCode,
    jurisdiction,
    serviceRegion,
    city,
    dataDisclosureStatus,
    isReferenceFixture: Boolean(isReferenceFixture),
    officialPortalUrl,
    officialSourceUrl,
    publishedAt,
    effectiveDate,
    lastVerifiedAt,
    stalenessThresholdDays,
    corridorsServed: Object.freeze([...corridorsServed]),
    grievanceChannel: Object.freeze({
      authorityPortalUrl: grievanceChannel.authorityPortalUrl ?? officialPortalUrl ?? null,
      grievancePortalUrl: grievanceChannel.grievancePortalUrl ?? null,
      helpline: grievanceChannel.helpline ?? null,
      email: grievanceChannel.email ?? null,
      channelLabel: grievanceChannel.channelLabel ?? 'Confirm grievance channel on the official authority website',
      responseTimelineNote:
        grievanceChannel.responseTimelineNote ??
        'No guaranteed resolution timeline is inferred here; check the authority citizen charter.',
      lastVerifiedAt: grievanceChannel.lastVerifiedAt ?? lastVerifiedAt ?? null,
    }),
    accessibleFleet: Object.freeze({
      supportedByCurrentOfficialData: Boolean(accessibleFleet.supportedByCurrentOfficialData),
      disclosedLowFloorCount:
        typeof accessibleFleet.disclosedLowFloorCount === 'number'
          ? accessibleFleet.disclosedLowFloorCount
          : null,
      disclosedAccessibleShareNote: accessibleFleet.disclosedAccessibleShareNote ?? null,
      officialSourceUrl: accessibleFleet.officialSourceUrl ?? null,
      publishedAt: accessibleFleet.publishedAt ?? null,
      lastVerifiedAt: accessibleFleet.lastVerifiedAt ?? null,
      unavailableReason:
        accessibleFleet.unavailableReason ??
        'Current official depot-level accessible bus availability is not published via a connected feed.',
    }),
    maintenanceSchedule: Object.freeze(maintenanceSchedule.map(createMaintenanceBlock)),
    policyReferenceIds: Object.freeze([...policyReferenceIds]),
    conflictNote,
    sourceNote,
    statusHistory: Object.freeze(statusHistory.map(createStatusHistoryEntry)),
  });
}
