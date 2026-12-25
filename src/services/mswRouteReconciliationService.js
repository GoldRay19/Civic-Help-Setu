/**
 * mswRouteReconciliationService.js
 *
 * Municipal Solid Waste Collection Route and Missed-Pickup Reconciliation System (#4345)
 *
 * Responsibilities:
 *  - Compare published collection schedules with resident observations per ward/route/street
 *  - Identify recurring missed streets (streets with >= RECURRENCE_THRESHOLD clusters in the
 *    rolling window) and surface them separately from one-off misses
 *  - Track ward-level corrective actions raised by sanitation authorities
 *  - Maintain a source-review queue with approval, correction, rejection, and retirement states
 *  - Enforce source review intervals and surface stale sources
 *  - Export a reconciliation checklist (evidence index) without requiring registration
 *  - Role/jurisdiction authorisation identical to the reliability service pattern
 *  - Zero-PII enforcement throughout; append-only audit log
 *  - Schema versioning on all records
 *
 * This service is distinct from wasteCollectionReliabilityService, which tracks individual
 * cluster-level observations. This service operates at the street / route-pattern level
 * to support ward-level corrective action planning as required by issue #4345.
 */

import { safeHttpUrl } from '../utils/safeContent.js';

// ─── Constants ────────────────────────────────────────────────────────────────

export const SCHEMA_VERSION = '1.0.0';

/** Minimum number of missed-pickup clusters on the same street within the rolling window
 *  before a street is classified as "recurring". */
export const RECURRENCE_THRESHOLD = 3;

/** Rolling window in days for recurring-miss detection. */
export const RECURRENCE_WINDOW_DAYS = 90;

/** Source review intervals in days, keyed by policy-change likelihood. */
export const SOURCE_REVIEW_INTERVALS = {
  high: 30,
  medium: 90,
  low: 180,
};

export const SOURCE_REVIEW_STATES = {
  PENDING_REVIEW: 'pending_review',
  APPROVED: 'approved',
  CORRECTION_REQUIRED: 'correction_required',
  REJECTED: 'rejected',
  RETIRED: 'retired',
};

export const CORRECTIVE_ACTION_STATES = {
  RAISED: 'raised',
  ASSIGNED: 'assigned',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  ESCALATED: 'escalated',
  CLOSED_NO_ACTION: 'closed_no_action',
};

export const ALLOWED_RECONCILIATION_ROLES = [
  'sanitation_officer',
  'ward_supervisor',
  'contractor_lead',
  'operator',
  'admin',
  'reviewer',
];

// ─── PII guard (same policy as wasteCollectionReliabilityService) ──────────────

const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
const PHONE_RE = /(?:\+91[\s-]?)?[6-9]\d{9}\b/;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const SENSITIVE_RE = /\b(?:otp|password|biometric|fingerprint|iris)\b/i;

export function hasForbiddenReconciliationPII(payload) {
  const str = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  return (
    AADHAAR_RE.test(str) ||
    PAN_RE.test(str) ||
    PHONE_RE.test(str) ||
    EMAIL_RE.test(str) ||
    SENSITIVE_RE.test(str)
  );
}

// ─── Authorization ─────────────────────────────────────────────────────────────

export function authorizeReconciliationActor(actor, targetJurisdiction) {
  if (!actor || !actor.userId) {
    return { allowed: false, reason: 'authentication_required' };
  }
  const role = String(actor.role || '').toLowerCase();
  if (!ALLOWED_RECONCILIATION_ROLES.includes(role)) {
    return { allowed: false, reason: 'insufficient_role' };
  }
  const actorJurisdiction = String(actor.jurisdiction || '').trim();
  if (
    actorJurisdiction &&
    actorJurisdiction !== '*' &&
    targetJurisdiction &&
    !String(targetJurisdiction).toLowerCase().includes(actorJurisdiction.toLowerCase())
  ) {
    return { allowed: false, reason: 'jurisdiction_mismatch' };
  }
  return { allowed: true };
}

// ─── Responsible Authorities ──────────────────────────────────────────────────

/**
 * Returns the responsible authority hierarchy for municipal solid waste management
 * based on the Solid Waste Management Rules, 2016 and SWM Amendment Rules, 2024.
 * Sources are cited with authority, jurisdiction, URL, and last-checked date.
 *
 * NOTE: These represent the regulatory framework, not operational contacts.
 * Always verify current contacts with the local municipal office before use.
 */
export const RESPONSIBLE_AUTHORITIES = Object.freeze([
  {
    level: 'central',
    name: 'Ministry of Environment, Forest and Climate Change (MoEFCC)',
    role: 'Prescribes Solid Waste Management Rules; reviews compliance reports from states',
    jurisdiction: 'India',
    sourceUrl: 'https://cpcb.nic.in/solid-waste-management/',
    sourceName: 'CPCB / MoEFCC Solid Waste Management Rules 2016',
    issuedDate: '2016-04-08',
    lastChecked: '2025-01-10',
    isBinding: true,
    note: 'Binding on all urban local bodies under the Environment (Protection) Act, 1986.'
  },
  {
    level: 'central',
    name: 'Central Pollution Control Board (CPCB)',
    role: 'Monitors compliance; issues technical guidelines and annual reports',
    jurisdiction: 'India',
    sourceUrl: 'https://cpcb.nic.in/solid-waste-management/',
    sourceName: 'CPCB Annual SWM Report',
    issuedDate: null,
    lastChecked: '2025-01-10',
    isBinding: false,
    note: 'Technical guidelines; monitoring role. Not an operational waste-collection body.'
  },
  {
    level: 'state',
    name: 'State Pollution Control Board / Committee',
    role: 'Grants authorisation to processing and disposal facilities; monitors ULBs',
    jurisdiction: 'State-level (each state has its own board)',
    sourceUrl: 'https://cpcb.nic.in/introduction-spcbs/',
    sourceName: 'SWM Rules 2016, Rule 22',
    issuedDate: '2016-04-08',
    lastChecked: '2025-01-10',
    isBinding: true,
    note: 'State-specific. Verify the board name and contact for your state.'
  },
  {
    level: 'municipal',
    name: 'Urban Local Body (ULB) / Municipal Corporation',
    role: 'Primary responsibility: door-to-door collection, transport, processing, disposal; publishes schedules; runs grievance redressal',
    jurisdiction: 'City / ward level',
    sourceUrl: 'https://swachhbharatmission.gov.in/',
    sourceName: 'SWM Rules 2016, Rule 15–17; Swachh Bharat Mission-Urban guidelines',
    issuedDate: '2016-04-08',
    lastChecked: '2025-01-10',
    isBinding: true,
    note: 'The ULB (BBMP, MCD, MCGM, etc.) is the primary operational authority for collection routes.'
  },
  {
    level: 'district',
    name: 'District Collector / District Magistrate',
    role: 'Coordination in rural/peri-urban areas; disaster response; escalation pathway',
    jurisdiction: 'District',
    sourceUrl: null,
    sourceName: 'SWM Rules 2016, Rule 24 — Inter-municipal coordination',
    issuedDate: '2016-04-08',
    lastChecked: '2025-01-10',
    isBinding: false,
    note: 'Relevant mainly for areas outside municipal limits or in multi-jurisdiction disputes.'
  },
]);

// ─── Seed data ────────────────────────────────────────────────────────────────

function seedScheduleSources() {
  return [
    {
      sourceId: 'src-blr-swm-2026',
      wardId: 'BLR-W151',
      wardName: 'Koramangala Ward 151',
      routeCode: 'KRM-R04',
      jurisdiction: 'Bengaluru, Karnataka',
      title: 'BBMP SWM Door-to-Door Collection Schedule — Ward 151 Version 2',
      sourceUrl: 'https://bbmp.gov.in/swm-schedules',
      sourceName: 'BBMP Solid Waste Management Department',
      authority: 'ULB / BBMP',
      issuedDate: '2026-02-01',
      lastVerifiedAt: '2026-11-25T08:00:00Z',
      reviewIntervalKey: 'medium',
      reviewState: SOURCE_REVIEW_STATES.APPROVED,
      reviewNote: 'Verified against published BBMP portal on 2026-11-25.',
      isBinding: true,
      schemaVersion: SCHEMA_VERSION,
    },
    {
      sourceId: 'src-del-mcds-2026',
      wardId: 'DEL-S12',
      wardName: 'Saket Ward S-12',
      routeCode: 'SKT-R02',
      jurisdiction: 'South Delhi, Delhi',
      title: 'South Delhi Municipal Corporation SWM Schedule — Ward S-12',
      sourceUrl: 'https://mcdonline.nic.in',
      sourceName: 'South Delhi Municipal Corporation',
      authority: 'ULB / SDMC',
      issuedDate: '2026-01-15',
      lastVerifiedAt: '2026-11-20T09:15:00Z',
      reviewIntervalKey: 'medium',
      reviewState: SOURCE_REVIEW_STATES.APPROVED,
      reviewNote: 'Verified against SDMC portal.',
      isBinding: true,
      schemaVersion: SCHEMA_VERSION,
    },
    {
      sourceId: 'src-mum-mcgm-unverified',
      wardId: 'MUM-GN05',
      wardName: 'Dadar East Ward G/N-05',
      routeCode: 'DDR-R01',
      jurisdiction: 'Mumbai, Maharashtra',
      title: 'MCGM SWM Schedule — Ward G/N-05 (Unverified)',
      sourceUrl: null,
      sourceName: 'MCGM Solid Waste Management Department (unverified)',
      authority: 'ULB / MCGM',
      issuedDate: null,
      lastVerifiedAt: null,
      reviewIntervalKey: 'high',
      reviewState: SOURCE_REVIEW_STATES.PENDING_REVIEW,
      reviewNote: 'No official schedule URL confirmed. Awaiting municipal clarification.',
      isBinding: false,
      schemaVersion: SCHEMA_VERSION,
    },
  ];
}

function seedRouteObservations() {
  const base = new Date('2026-10-01').getTime();
  const day = 86400000;
  const observations = [];

  // Recurring missed street: BLR-W151 / KRM-R04 / 4th Cross Lane — 4 occurrences over 60 days
  for (let i = 0; i < 4; i++) {
    observations.push({
      observationId: `obs-blr-4th-cross-${i + 1}`,
      wardId: 'BLR-W151',
      wardName: 'Koramangala Ward 151',
      routeCode: 'KRM-R04',
      jurisdiction: 'Bengaluru, Karnataka',
      streetLabel: '4th Cross Lane',
      missedDate: new Date(base + i * 15 * day).toISOString().slice(0, 10),
      wasteStream: 'wet',
      observationCount: i + 1,
      notes: 'Morning tipper skipped 4th Cross lane.',
      recordCategory: 'resident_observation',
      schemaVersion: SCHEMA_VERSION,
      createdAt: new Date(base + i * 15 * day + 3600000).toISOString(),
    });
  }

  // Single miss: DEL-S12 / SKT-R02 / Block J
  observations.push({
    observationId: 'obs-del-block-j-1',
    wardId: 'DEL-S12',
    wardName: 'Saket Ward S-12',
    routeCode: 'SKT-R02',
    jurisdiction: 'South Delhi, Delhi',
    streetLabel: 'Block J',
    missedDate: '2026-11-30',
    wasteStream: 'wet',
    observationCount: 4,
    notes: 'Auto-tipper skipped Block J.',
    recordCategory: 'resident_observation',
    schemaVersion: SCHEMA_VERSION,
    createdAt: '2026-11-30T05:30:00Z',
  });

  return observations;
}

function seedCorrectiveActions() {
  return [
    {
      actionId: 'ca-blr-4th-cross-001',
      wardId: 'BLR-W151',
      wardName: 'Koramangala Ward 151',
      routeCode: 'KRM-R04',
      streetLabel: '4th Cross Lane',
      jurisdiction: 'Bengaluru, Karnataka',
      title: 'Route KRM-R04 — Recurring skip of 4th Cross Lane',
      description:
        'Four consecutive missed pickups on 4th Cross Lane identified over 60 days. Tipper ' +
        'assigned to adjust approach angle for narrow lane entry.',
      raisedBy: 'ward_supervisor',
      assignedTo: 'contractor_lead',
      status: CORRECTIVE_ACTION_STATES.IN_PROGRESS,
      statusHistory: [
        {
          entryId: 'cah-1',
          status: CORRECTIVE_ACTION_STATES.RAISED,
          note: 'Pattern identified from clustered resident observations.',
          actorRole: 'ward_supervisor',
          timestamp: '2026-11-01T08:00:00Z',
        },
        {
          entryId: 'cah-2',
          status: CORRECTIVE_ACTION_STATES.ASSIGNED,
          note: 'Assigned to contractor for route adjustment.',
          actorRole: 'ward_supervisor',
          timestamp: '2026-11-03T10:00:00Z',
        },
        {
          entryId: 'cah-3',
          status: CORRECTIVE_ACTION_STATES.IN_PROGRESS,
          note: 'Contractor submitted revised approach plan.',
          actorRole: 'contractor_lead',
          timestamp: '2026-11-10T09:00:00Z',
        },
      ],
      nextReviewDate: '2026-12-15',
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-10T09:00:00Z',
      schemaVersion: SCHEMA_VERSION,
    },
  ];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysBetween(isoA, isoB) {
  const a = new Date(isoA).getTime();
  const b = new Date(isoB).getTime();
  return Math.abs(a - b) / 86400000;
}

function isStaleSource(source, nowIso = new Date().toISOString()) {
  if (!source.lastVerifiedAt) return true;
  const intervalDays = SOURCE_REVIEW_INTERVALS[source.reviewIntervalKey] ?? SOURCE_REVIEW_INTERVALS.medium;
  return daysBetween(source.lastVerifiedAt, nowIso) > intervalDays;
}

// ─── Main Service ─────────────────────────────────────────────────────────────

export class MswRouteReconciliationService {
  constructor({ seed = true } = {}) {
    this.scheduleSources = seed ? seedScheduleSources() : [];
    this.observations = seed ? seedRouteObservations() : [];
    this.correctiveActions = seed ? seedCorrectiveActions() : [];
    this.auditLog = [];
  }

  // ── Source-review queue ───────────────────────────────────────────────────

  submitScheduleSource({
    wardId,
    wardName,
    routeCode,
    jurisdiction,
    title,
    sourceUrl,
    sourceName,
    authority,
    issuedDate,
    reviewIntervalKey = 'medium',
    isBinding = false,
    actor,
  }) {
    if (!wardId || !wardName || !routeCode || !title || !sourceName || !authority) {
      throw new Error('wardId, wardName, routeCode, title, sourceName, and authority are required.');
    }
    if (hasForbiddenReconciliationPII({ wardId, wardName, routeCode, title, sourceName })) {
      throw new Error('Rejected: source submission contains forbidden PII.');
    }
    const safeUrl = sourceUrl ? safeHttpUrl(sourceUrl) : null;
    if (sourceUrl && !safeUrl) {
      throw new Error('Invalid sourceUrl: must be a valid http/https URL or omitted.');
    }
    if (!SOURCE_REVIEW_INTERVALS[reviewIntervalKey]) {
      throw new Error('Invalid reviewIntervalKey; use "high", "medium", or "low".');
    }

    const nowIso = new Date().toISOString();
    const sourceId = `src-${wardId}-${routeCode}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');

    const source = {
      sourceId,
      wardId,
      wardName,
      routeCode,
      jurisdiction: jurisdiction || 'Unverified',
      title,
      sourceUrl: safeUrl,
      sourceName,
      authority,
      issuedDate: issuedDate || null,
      lastVerifiedAt: null,
      reviewIntervalKey,
      reviewState: SOURCE_REVIEW_STATES.PENDING_REVIEW,
      reviewNote: 'Submitted for review; awaiting moderator approval.',
      isBinding,
      schemaVersion: SCHEMA_VERSION,
    };

    this.scheduleSources.unshift(source);
    this._appendAudit({
      action: 'source_submitted',
      sourceId,
      wardId,
      routeCode,
      actorRole: actor?.role || 'citizen',
      timestamp: nowIso,
    });

    return { ...source };
  }

  reviewScheduleSource({ sourceId, newState, reviewNote, actor }) {
    const auth = authorizeReconciliationActor(actor);
    if (!auth.allowed) throw new Error(`Unauthorized source review: ${auth.reason}`);

    const validTransitions = [
      SOURCE_REVIEW_STATES.APPROVED,
      SOURCE_REVIEW_STATES.CORRECTION_REQUIRED,
      SOURCE_REVIEW_STATES.REJECTED,
      SOURCE_REVIEW_STATES.RETIRED,
    ];
    if (!validTransitions.includes(newState)) {
      throw new Error(`Invalid review state. Use one of: ${validTransitions.join(', ')}.`);
    }

    const source = this.scheduleSources.find((s) => s.sourceId === sourceId);
    if (!source) throw new Error('Schedule source not found.');
    if (hasForbiddenReconciliationPII(reviewNote)) {
      throw new Error('Review note must not contain PII.');
    }

    const nowIso = new Date().toISOString();
    source.reviewState = newState;
    source.reviewNote = String(reviewNote || '').slice(0, 300);
    if (newState === SOURCE_REVIEW_STATES.APPROVED) {
      source.lastVerifiedAt = nowIso;
    }

    this._appendAudit({
      action: 'source_reviewed',
      sourceId,
      newState,
      actorRole: actor.role,
      timestamp: nowIso,
    });

    return { ...source };
  }

  // ── Observation ingestion ─────────────────────────────────────────────────

  recordObservation({
    wardId,
    wardName = '',
    routeCode,
    jurisdiction = 'Unverified',
    streetLabel,
    missedDate,
    wasteStream = 'mixed',
    notes = '',
  }) {
    if (!wardId || !routeCode || !missedDate || !streetLabel) {
      throw new Error('wardId, routeCode, missedDate, and streetLabel are required.');
    }
    if (hasForbiddenReconciliationPII({ wardId, routeCode, notes, streetLabel })) {
      throw new Error('Rejected: observation must not contain Aadhaar, PAN, phone, email, OTP, or biometrics.');
    }

    // Deduplication: same ward/route/street/date/stream = increment count on existing record
    const existing = this.observations.find(
      (o) =>
        o.wardId === wardId &&
        o.routeCode === routeCode &&
        o.streetLabel === streetLabel &&
        o.missedDate === missedDate &&
        o.wasteStream === wasteStream
    );

    const nowIso = new Date().toISOString();

    if (existing) {
      existing.observationCount += 1;
      if (notes) existing.notes = String(notes).slice(0, 200);
      existing.updatedAt = nowIso;
      return { duplicate: true, observation: { ...existing } };
    }

    const sourceForWard = this.scheduleSources.find(
      (s) => s.wardId === wardId && s.routeCode === routeCode
    );
    const obs = {
      observationId: `obs-${wardId}-${routeCode}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      wardId,
      wardName: wardName || sourceForWard?.wardName || wardId,
      routeCode,
      jurisdiction: sourceForWard?.jurisdiction || jurisdiction,
      streetLabel: String(streetLabel).slice(0, 100),
      missedDate,
      wasteStream,
      observationCount: 1,
      notes: String(notes || '').slice(0, 200),
      recordCategory: 'resident_observation',
      schemaVersion: SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.observations.unshift(obs);
    return { duplicate: false, observation: { ...obs } };
  }

  // ── Reconciliation: schedule vs observations ──────────────────────────────

  /**
   * Compares published (approved) schedule sources with recorded observations
   * per ward. Returns a reconciliation summary with:
   *  - schedulePresent: whether an approved schedule source exists
   *  - totalObservations: how many distinct missed-pickup observations exist
   *  - recurringStreets: streets that exceed RECURRENCE_THRESHOLD within RECURRENCE_WINDOW_DAYS
   *  - sourceStale: whether the schedule source is stale
   *  - scheduleUncertainty: 'none' | 'stale' | 'missing' | 'pending'
   */
  reconcile({ wardId = 'all', windowDays = RECURRENCE_WINDOW_DAYS } = {}) {
    const nowIso = new Date().toISOString();

    const sources =
      wardId === 'all'
        ? this.scheduleSources
        : this.scheduleSources.filter((s) => s.wardId === wardId);

    const observations =
      wardId === 'all'
        ? this.observations
        : this.observations.filter((o) => o.wardId === wardId);

    // Group observations by wardId + routeCode + streetLabel
    const streetKey = (o) => `${o.wardId}::${o.routeCode}::${o.streetLabel}`;
    const streetMap = new Map();

    for (const obs of observations) {
      const cutoff = new Date(new Date(nowIso).getTime() - windowDays * 86400000).toISOString().slice(0, 10);
      if (obs.missedDate < cutoff) continue; // outside rolling window
      const key = streetKey(obs);
      if (!streetMap.has(key)) {
        streetMap.set(key, {
          wardId: obs.wardId,
          wardName: obs.wardName,
          routeCode: obs.routeCode,
          streetLabel: obs.streetLabel,
          jurisdiction: obs.jurisdiction,
          occurrenceCount: 0,
          totalObservations: 0,
          lastMissedDate: obs.missedDate,
        });
      }
      const entry = streetMap.get(key);
      entry.occurrenceCount += 1;
      entry.totalObservations += obs.observationCount;
      if (obs.missedDate > entry.lastMissedDate) {
        entry.lastMissedDate = obs.missedDate;
      }
    }

    const recurringStreets = [];
    const nonRecurringStreets = [];

    for (const street of streetMap.values()) {
      if (street.occurrenceCount >= RECURRENCE_THRESHOLD) {
        recurringStreets.push({ ...street, isRecurring: true });
      } else {
        nonRecurringStreets.push({ ...street, isRecurring: false });
      }
    }

    // Build ward-level summaries
    const wardIds =
      wardId === 'all'
        ? [...new Set([...sources.map((s) => s.wardId), ...observations.map((o) => o.wardId)])]
        : [wardId];

    const wardSummaries = wardIds.map((wId) => {
      const wardSources = sources.filter((s) => s.wardId === wId);
      const approvedSource = wardSources.find((s) => s.reviewState === SOURCE_REVIEW_STATES.APPROVED);
      const pendingSource = wardSources.find((s) => s.reviewState === SOURCE_REVIEW_STATES.PENDING_REVIEW);

      let scheduleUncertainty = 'missing';
      if (approvedSource) {
        scheduleUncertainty = isStaleSource(approvedSource, nowIso) ? 'stale' : 'none';
      } else if (pendingSource) {
        scheduleUncertainty = 'pending';
      }

      const wardRecurring = recurringStreets.filter((s) => s.wardId === wId);
      const wardNonRecurring = nonRecurringStreets.filter((s) => s.wardId === wId);
      const wardObs = observations.filter((o) => o.wardId === wId);
      const wardActions = this.correctiveActions.filter((a) => a.wardId === wId);

      return {
        wardId: wId,
        wardName: approvedSource?.wardName || pendingSource?.wardName || wardObs[0]?.wardName || wId,
        schedulePresent: !!approvedSource,
        scheduleUncertainty,
        sourceStale: approvedSource ? isStaleSource(approvedSource, nowIso) : null,
        approvedSourceId: approvedSource?.sourceId || null,
        totalObservations: wardObs.length,
        recurringStreetCount: wardRecurring.length,
        nonRecurringStreetCount: wardNonRecurring.length,
        openCorrectiveActions: wardActions.filter(
          (a) =>
            a.status !== CORRECTIVE_ACTION_STATES.COMPLETED &&
            a.status !== CORRECTIVE_ACTION_STATES.CLOSED_NO_ACTION
        ).length,
      };
    });

    return {
      generatedAt: nowIso,
      windowDays,
      wardSummaries,
      recurringStreets,
      nonRecurringStreets,
    };
  }

  // ── Corrective actions ────────────────────────────────────────────────────

  raiseCorrectiveAction({
    wardId,
    wardName = '',
    routeCode,
    streetLabel,
    jurisdiction = 'Unverified',
    title,
    description = '',
    actor,
  }) {
    if (!wardId || !routeCode || !streetLabel || !title) {
      throw new Error('wardId, routeCode, streetLabel, and title are required.');
    }
    const auth = authorizeReconciliationActor(actor, jurisdiction);
    if (!auth.allowed) throw new Error(`Unauthorized corrective action: ${auth.reason}`);
    if (hasForbiddenReconciliationPII({ wardId, routeCode, streetLabel, title, description })) {
      throw new Error('Rejected: corrective action contains forbidden PII.');
    }

    const nowIso = new Date().toISOString();
    const actionId = `ca-${wardId}-${routeCode}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');

    const action = {
      actionId,
      wardId,
      wardName: wardName || wardId,
      routeCode,
      streetLabel: String(streetLabel).slice(0, 100),
      jurisdiction,
      title: String(title).slice(0, 200),
      description: String(description).slice(0, 500),
      raisedBy: actor.role,
      assignedTo: null,
      status: CORRECTIVE_ACTION_STATES.RAISED,
      statusHistory: [
        {
          entryId: `cah-${Date.now()}`,
          status: CORRECTIVE_ACTION_STATES.RAISED,
          note: 'Corrective action raised from reconciliation findings.',
          actorRole: actor.role,
          timestamp: nowIso,
        },
      ],
      nextReviewDate: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      schemaVersion: SCHEMA_VERSION,
    };

    this.correctiveActions.unshift(action);
    this._appendAudit({
      action: 'corrective_action_raised',
      actionId,
      wardId,
      routeCode,
      actorRole: actor.role,
      timestamp: nowIso,
    });

    return { ...action };
  }

  updateCorrectiveAction({ actionId, newStatus, note, assignedTo, nextReviewDate, actor }) {
    const action = this.correctiveActions.find((a) => a.actionId === actionId);
    if (!action) throw new Error('Corrective action not found.');

    const auth = authorizeReconciliationActor(actor, action.jurisdiction);
    if (!auth.allowed) throw new Error(`Unauthorized corrective action update: ${auth.reason}`);
    if (!Object.values(CORRECTIVE_ACTION_STATES).includes(newStatus)) {
      throw new Error('Invalid corrective action status.');
    }
    if (hasForbiddenReconciliationPII(note)) {
      throw new Error('Update note must not contain PII.');
    }

    const nowIso = new Date().toISOString();
    action.status = newStatus;
    if (assignedTo) action.assignedTo = String(assignedTo).slice(0, 100);
    if (nextReviewDate) action.nextReviewDate = nextReviewDate;

    action.statusHistory.push({
      entryId: `cah-${Date.now()}`,
      status: newStatus,
      note: String(note || '').slice(0, 300),
      actorRole: actor.role,
      timestamp: nowIso,
    });
    action.updatedAt = nowIso;

    this._appendAudit({
      action: 'corrective_action_updated',
      actionId,
      newStatus,
      actorRole: actor.role,
      timestamp: nowIso,
    });

    return { ...action };
  }

  // ── Export ────────────────────────────────────────────────────────────────

  /**
   * Returns a plain-text evidence checklist for the given wardId (or all wards)
   * that can be copied or downloaded without requiring authentication.
   * Source citations and verification dates are included in the output.
   * Generated text should be reviewed by the user before sharing.
   */
  exportReconciliationChecklist({ wardId = 'all', includeNonRecurring = false } = {}) {
    const reconciliation = this.reconcile({ wardId });
    const lines = [];

    lines.push('MUNICIPAL SOLID WASTE COLLECTION — ROUTE RECONCILIATION CHECKLIST');
    lines.push(`Generated: ${reconciliation.generatedAt}`);
    lines.push(`Rolling window: ${reconciliation.windowDays} days`);
    lines.push(`Recurrence threshold: ${RECURRENCE_THRESHOLD} observations`);
    lines.push('');
    lines.push(
      'NOTE: This checklist is based on resident observations and official schedule sources ' +
      'recorded in this system. It is NOT a verified government document. Review before sharing. ' +
      'Source citations include authority, URL, and last-verified date.'
    );
    lines.push('');

    for (const ws of reconciliation.wardSummaries) {
      lines.push(`WARD: ${ws.wardName} (${ws.wardId})`);
      lines.push(
        `  Schedule source: ${ws.schedulePresent ? 'Approved' : 'Not present'} | ` +
        `Uncertainty: ${ws.scheduleUncertainty} | ` +
        `Recurring missed streets: ${ws.recurringStreetCount}`
      );

      const approvedSrc = this.scheduleSources.find(
        (s) => s.sourceId === ws.approvedSourceId
      );
      if (approvedSrc) {
        lines.push(`  Source: ${approvedSrc.sourceName} | URL: ${approvedSrc.sourceUrl || 'N/A'}`);
        lines.push(`  Authority: ${approvedSrc.authority} | Last verified: ${approvedSrc.lastVerifiedAt || 'Unknown'}`);
      }
      lines.push('');
    }

    if (reconciliation.recurringStreets.length > 0) {
      lines.push('RECURRING MISSED STREETS (require corrective action):');
      for (const rs of reconciliation.recurringStreets) {
        lines.push(`  [${rs.wardId}] Route ${rs.routeCode} — ${rs.streetLabel}`);
        lines.push(`    Occurrences in window: ${rs.occurrenceCount} | Total observations: ${rs.totalObservations} | Last missed: ${rs.lastMissedDate}`);
      }
      lines.push('');
    } else {
      lines.push('No recurring missed streets identified in the current window.');
      lines.push('');
    }

    if (includeNonRecurring && reconciliation.nonRecurringStreets.length > 0) {
      lines.push('NON-RECURRING OBSERVATIONS (single or below threshold):');
      for (const ns of reconciliation.nonRecurringStreets) {
        lines.push(`  [${ns.wardId}] Route ${ns.routeCode} — ${ns.streetLabel} (${ns.occurrenceCount} occurrence${ns.occurrenceCount > 1 ? 's' : ''})`);
      }
      lines.push('');
    }

    const openActions = this.correctiveActions.filter(
      (a) =>
        (wardId === 'all' || a.wardId === wardId) &&
        a.status !== CORRECTIVE_ACTION_STATES.COMPLETED &&
        a.status !== CORRECTIVE_ACTION_STATES.CLOSED_NO_ACTION
    );

    if (openActions.length > 0) {
      lines.push('OPEN CORRECTIVE ACTIONS:');
      for (const ca of openActions) {
        lines.push(`  [${ca.wardId}] ${ca.title} — Status: ${ca.status}`);
      }
      lines.push('');
    }

    lines.push('RESPONSIBLE AUTHORITIES (Solid Waste Management Rules 2016):');
    for (const auth of RESPONSIBLE_AUTHORITIES) {
      lines.push(`  [${auth.level.toUpperCase()}] ${auth.name}`);
      lines.push(`    Role: ${auth.role}`);
      if (auth.sourceUrl) lines.push(`    Source: ${auth.sourceUrl} (last checked: ${auth.lastChecked})`);
    }

    return lines.join('\n');
  }

  // ── Stale-source detection ────────────────────────────────────────────────

  getStaleSources(nowIso = new Date().toISOString()) {
    return this.scheduleSources
      .filter(
        (s) =>
          s.reviewState === SOURCE_REVIEW_STATES.APPROVED &&
          isStaleSource(s, nowIso)
      )
      .map((s) => ({ ...s }));
  }

  // ── List helpers ──────────────────────────────────────────────────────────

  listDashboardData({ wardId = 'all' } = {}) {
    const sources =
      wardId === 'all'
        ? this.scheduleSources
        : this.scheduleSources.filter((s) => s.wardId === wardId);

    const observations =
      wardId === 'all'
        ? this.observations
        : this.observations.filter((o) => o.wardId === wardId);

    const correctiveActions =
      wardId === 'all'
        ? this.correctiveActions
        : this.correctiveActions.filter((a) => a.wardId === wardId);

    const reconciliation = this.reconcile({ wardId });
    const staleSources = this.getStaleSources();

    return {
      sources: sources.map((s) => ({ ...s })),
      observations: observations.map((o) => ({ ...o })),
      correctiveActions: correctiveActions.map((a) => ({ ...a })),
      reconciliation,
      staleSources: staleSources.map((s) => ({ ...s })),
      authorities: RESPONSIBLE_AUTHORITIES,
    };
  }

  getAuditLog() {
    return [...this.auditLog];
  }

  // ── Internal ──────────────────────────────────────────────────────────────

  _appendAudit(entry) {
    this.auditLog.unshift({
      auditId: `mswrec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
    });
  }
}

export const mswRouteReconciliationService = new MswRouteReconciliationService({ seed: true });
