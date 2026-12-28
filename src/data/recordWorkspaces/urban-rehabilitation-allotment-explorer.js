// Urban rehabilitation and resettlement allotment draw, eligibility and appeal record explorer (#3191).
// Domain checks are pure functions of the records so they can be read and tested independently.
// Indexes project-specific notifications, eligibility criteria, anonymized list versions, and draw outcomes;
// detects list-version transitions and duplicate anonymized IDs; enforces privacy redaction and suppresses
// personal identifiers from comparisons and packets; tracks correction/objection/appeal deadlines and
// competent authorities; distinguishes project R&R rules from general housing entitlements; and lets a
// household maintain a private checklist of its own reference numbers.
import {
  daysBetween,
  findPersonalIdentifiers,
  isIsoDay,
  val,
} from '../../services/recordWorkspaceService.js';

const CHECKED = '2026-12-28';
/** Online notices and lists older than this are flagged for re-checking (workspace choice). */
export const FRESH_DAYS = 180;
/** Days before an objection, appeal, draw, or relocation deadline when urgency is highlighted. */
export const DEADLINE_SOON_DAYS = 5;
/** Default SLA reference window when a project notice omits a disposal period for objections/appeals. */
export const DEFAULT_GRIEVANCE_SLA_DAYS = 30;
/** Approximate WGS-84 bounds covering Indian territory to flag accidental home geolocation exposure. */
export const INDIA_LAT_RANGE = [6.0, 38.0];
export const INDIA_LON_RANGE = [68.0, 98.0];

export const COMPETENT_AUTHORITIES = {
  survey_nodal_officer: 'Survey / Eligibility Verification Nodal Officer (notified project cell)',
  competent_authority_sra: 'Competent Authority / Collector / CEO (State Slum or R&R Act)',
  appellate_tribunal: 'Grievance Redressal Committee / Appellate Authority / Tribunal',
  ulb_housing_cell: 'Municipal Housing / Estate Officer (ULB Project Cell)',
  other_notified: 'Other competent authority named in the project notification',
};

export const RULE_SCOPES = {
  project_specific_rr: 'Project-specific rehabilitation & resettlement notification (this notified site only)',
  state_slum_policy: 'State / Municipal slum rehabilitation or relocation policy governing this project',
  general_housing_scheme: 'General housing scheme (e.g., PMAY-U / city housing lottery — NOT a project R&R rule)',
};

export const NOTICE_KINDS = {
  baseline_survey_notice: 'Baseline household / hutment eligibility survey notice',
  eligibility_criteria_notice: 'Notified project eligibility criteria & cut-off date order',
  draft_list_notice: 'Draft eligibility / Annexure beneficiary list notice',
  corrigendum_extension: 'Corrigendum / addendum / objection-deadline extension notice',
  final_list_notice: 'Final notified eligibility list notice',
  allotment_draw_notice: 'Allotment draw / lottery notice & unit allocation list',
  relocation_schedule: 'Transit camp / permanent tenement relocation & shifting schedule',
  grievance_appeal_order: 'Competent authority correction or appeal disposal order',
};

export const SUBMISSION_CHANNELS = {
  online_portal: 'Official project or authority online portal',
  project_camp_counter: 'Notified project site camp / facilitation counter (with stamped receipt)',
  competent_authority_office: 'Office of the Competent Authority / Appellate Authority',
  registered_post: 'Registered or speed post to notified authority address',
  multi_channel: 'Multiple official channels specified in the notice',
};

export const LIST_STAGES = {
  draft_survey: 'Baseline Survey Roll (initial unverified survey)',
  draft_v1: 'Draft Eligibility List (v1 — open to corrections/objections)',
  draft_revised: 'Revised Draft / Supplementary Eligibility List',
  final_notified: 'Final Eligibility List (notified by Competent Authority)',
  draw_outcome: 'Allotment Draw Outcome',
  relocation_order: 'Relocation / Tenement Handover Schedule',
};

export const LIST_STAGE_ORDER = [
  'draft_survey',
  'draft_v1',
  'draft_revised',
  'final_notified',
  'draw_outcome',
  'relocation_order',
];

export const DRAFT_LIST_STAGES = ['draft_survey', 'draft_v1', 'draft_revised'];
export const FINAL_LIST_STAGES = ['final_notified', 'draw_outcome', 'relocation_order'];

export const ELIGIBILITY_STATUSES = {
  eligible: 'Eligible under notified project criteria',
  provisional_pending_docs: 'Provisional / pending verification of cut-off proof',
  ineligible: 'Marked ineligible (check recorded code/reason)',
  deferred_dispute: 'Deferred / kept in abeyance (duplicate claim or dispute)',
  excluded_missing: 'Omitted / missing from this list version',
  unverified: 'Secondary note only (not verified against official published list)',
};

export const DRAW_OUTCOMES = {
  allotted: 'Permanent tenement / rehabilitation unit allotted',
  transit_only: 'Temporary transit accommodation allotted',
  waitlisted: 'Waitlisted / reserve panel',
  not_drawn: 'Not drawn in this round',
  withheld_pending_appeal: 'Allotment withheld pending eligibility or appeal order',
};

export const FILING_KINDS = {
  survey_correction: 'Survey record correction (structure class, area, or clerical error)',
  draft_objection: 'Objection to draft eligibility, ineligibility, or omission',
  duplicate_id_clarification: 'Clarification of duplicate or split anonymized ID',
  draw_allotment_grievance: 'Allotment draw discrepancy or accessibility floor request',
  statutory_appeal: 'Statutory appeal against Competent Authority order',
  relocation_grievance: 'Relocation schedule, minimum notice, or transit support grievance',
};

export const ORDER_STATUSES = {
  drafting: 'Preparing correction or appeal (not filed yet)',
  filed_pending: 'Filed; awaiting verification or hearing',
  hearing_scheduled: 'Hearing or site re-verification scheduled',
  allowed_updated: 'Order passed allowing correction / updating eligibility',
  rejected_order: 'Order passed rejecting claim (check statutory appeal deadline)',
  remanded: 'Remanded for fresh survey or document check',
};

export const OFFICIAL_PROVENANCES = [
  'projectGazette',
  'authorityPortal',
  'siteNoticeBoard',
  'officeReceipt',
  'rtiReply',
];

const PROVENANCE_DISPLAY = {
  projectGazette: 'Official Gazette / Project Notification',
  authorityPortal: 'Official Authority / ULB / Housing Portal',
  siteNoticeBoard: 'Official Project Site / Camp Notice Board',
  officeReceipt: 'Stamped Counter Receipt / Signed Authority Order',
  rtiReply: 'RTI Reply / Certified Public Record Extract',
  secondaryCopy: 'Secondary or unverified copy (needs official check)',
  own: 'Household’s own note',
};

// Patterns for personal identifiers that must never appear in anonymized public comparisons or packets.
const AADHAAR_LIKE_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /(?<![A-Za-z])[A-Z]{3}[PCHABGJLFT][A-Z]\d{4}[A-Z](?![A-Za-z0-9])/g;
const PHONE_RE = /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const IFSC_RE = /(?<![A-Za-z])[A-Z]{4}0[A-Z0-9]{6}(?![A-Za-z0-9])/g;
const DOC_LABEL_RE =
  /\b(?:aadhaar|uidai|ration\s*card|bpl\s*(?:card|no|number|#)|secc\s*id|voter\s*id|epic|passport|driving\s*licen[cs]e|bank\s*a\/?c|account\s*(?:no|number)|upi\s*id|biometric\s*id)\s*[:#-]?\s*[A-Za-z0-9/-]{3,28}/gi;
const DOC_TOKEN_RE = /\b(?:EPIC|RATION|BPL|UID)[-\s]?[A-Z0-9]{5,14}\b/gi;
const NAME_TITLE_RE =
  /\b(?:Shri|Smt\.?|Mr\.|Mrs\.|Ms\.)\s*[A-Z][A-Za-z.'-]*(?:\s+[A-Z][A-Za-z.'-]+){0,2}/g;
const NAME_KINSHIP_RE =
  /\b(?:S\/o|D\/o|W\/o|C\/o|Beneficiary\s*Name|Head\s*of\s*Household|Father(?:'s)?\s*Name|Husband(?:'s)?\s*Name|Mother(?:'s)?\s*Name)\s*[:.-]?\s*[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z.'-]+){0,3}/gi;
const COORD_PAIR_RE = /(-?\d{1,2}\.\d{4,})\s*[,;\s]\s*(-?\d{1,3}\.\d{4,})/g;
const GEO_HINT_RE = /\b(lat(?:itude)?|lng|lon(?:gitude)?|gps|plus\s*code|geo\s*tag|coordinates?)\b\s*[:=]?/i;

export const normKey = (s) => (typeof s === 'string' ? s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() : '');

function byDateAsc(field) {
  return (a, b) => {
    const da = val(a, field) || '';
    const db = val(b, field) || '';
    if (da === db) return a.id.localeCompare(b.id, 'en', { numeric: true });
    if (!da) return -1;
    if (!db) return 1;
    return da < db ? -1 : 1;
  };
}

/**
 * Normalize an anonymized beneficiary / survey / hutment code while keeping sub-division
 * suffixes ("/A", "/1", "-B") intact so parent and split household IDs stay distinct.
 */
export function normalizeAnonymizedId(raw) {
  if (typeof raw !== 'string') return '';
  const fallback = raw.toLowerCase().trim().replace(/\s*\/\s*/g, '/').replace(/[^a-z0-9/-]+/g, '-').replace(/^[-/]+|[-/]+$/g, '');
  let s = raw.toLowerCase().trim();
  s = s.replace(/\b(anon(?:ymized)?|survey|hutment|slum|sr|sl|token|beneficiary|id|code|no|number)\b\.?/gi, ' ');
  s = s.replace(/\s*\/\s*/g, '/');
  s = s.replace(/\s*-\s*/g, '-');
  s = s.replace(/[^a-z0-9/-]+/g, ' ').trim().replace(/\s+/g, '-');
  s = s.replace(/^[-/]+|[-/]+$/g, '');
  return s || fallback;
}

/** Split an anonymized ID into its full normalized form and parent stem (before "/" or last split). */
export function parseAnonymizedIdParts(raw) {
  const full = normalizeAnonymizedId(raw);
  if (!full) return { full: '', parent: '', hasSubUnit: false };
  const slashIdx = full.indexOf('/');
  return {
    full,
    parent: slashIdx === -1 ? full : full.slice(0, slashIdx),
    hasSubUnit: slashIdx !== -1,
  };
}

/**
 * Detect personal identifiers, household names, identity document references, or home geolocation
 * inside text fields so comparisons and packets never leak household identities.
 */
export function detectPersonalIdentityExposure(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const found = new Set(findPersonalIdentifiers(text));
  if (new RegExp(AADHAAR_LIKE_RE.source).test(text)) found.add('twelve_digit_id');
  if (new RegExp(DOC_LABEL_RE.source, 'i').test(text) || new RegExp(DOC_TOKEN_RE.source, 'i').test(text)) {
    found.add('identity_document_ref');
  }
  if (new RegExp(NAME_TITLE_RE.source).test(text) || new RegExp(NAME_KINSHIP_RE.source, 'i').test(text)) {
    found.add('personal_name_hint');
  }
  if (GEO_HINT_RE.test(text)) found.add('home_geolocation');
  for (const match of text.matchAll(COORD_PAIR_RE)) {
    const a = Number(match[1]);
    const b = Number(match[2]);
    const indiaNormal =
      a >= INDIA_LAT_RANGE[0] && a <= INDIA_LAT_RANGE[1] && b >= INDIA_LON_RANGE[0] && b <= INDIA_LON_RANGE[1];
    const indiaSwapped =
      b >= INDIA_LAT_RANGE[0] && b <= INDIA_LAT_RANGE[1] && a >= INDIA_LON_RANGE[0] && a <= INDIA_LON_RANGE[1];
    if (indiaNormal || indiaSwapped) found.add('home_geolocation');
  }
  return [...found];
}

/**
 * Deterministically redact personal identifiers, document IDs, personal names, and home coordinates
 * from text used in draft-vs-final comparison outputs.
 */
export function redactPersonalIdentifiers(text) {
  if (typeof text !== 'string') return '';
  let out = text;
  out = out.replace(EMAIL_RE, '[EMAIL-REDACTED]');
  out = out.replace(PAN_RE, '[PAN-REDACTED]');
  out = out.replace(IFSC_RE, '[IFSC-REDACTED]');
  out = out.replace(AADHAAR_LIKE_RE, '[ID-REDACTED]');
  out = out.replace(PHONE_RE, '[PHONE-REDACTED]');
  out = out.replace(DOC_LABEL_RE, '[DOC-ID-REDACTED]');
  out = out.replace(DOC_TOKEN_RE, '[DOC-ID-REDACTED]');
  out = out.replace(NAME_TITLE_RE, '[NAME-REDACTED]');
  out = out.replace(NAME_KINSHIP_RE, '[NAME-REDACTED]');
  out = out.replace(COORD_PAIR_RE, (full, aStr, bStr) => {
    const a = Number(aStr);
    const b = Number(bStr);
    const inIndia =
      (a >= INDIA_LAT_RANGE[0] && a <= INDIA_LAT_RANGE[1] && b >= INDIA_LON_RANGE[0] && b <= INDIA_LON_RANGE[1]) ||
      (b >= INDIA_LAT_RANGE[0] && b <= INDIA_LAT_RANGE[1] && a >= INDIA_LON_RANGE[0] && a <= INDIA_LON_RANGE[1]);
    return inIndia ? '[LOCATION-REDACTED]' : full;
  });
  return out;
}

/** Evaluate a deadline date relative to today (and optionally a notification start date). */
export function evaluateDeadline(deadlineIso, todayIso, startIso = null) {
  if (!isIsoDay(deadlineIso) || !isIsoDay(todayIso)) return null;
  const daysLeft = daysBetween(todayIso, deadlineIso);
  const windowDays = isIsoDay(startIso) ? daysBetween(startIso, deadlineIso) : null;
  let status = 'open';
  if (daysLeft === 0) status = 'due_today';
  else if (daysLeft < 0) status = 'passed';
  else if (daysLeft <= DEADLINE_SOON_DAYS) status = 'closing_soon';
  return { daysLeft, windowDays, status };
}

/**
 * Group and chronologically order project-specific notifications and corrigenda by projectKey.
 * Keeps general housing scheme records separate from project R&R notifications.
 */
export function resolveProjectNoticeVersions(notifications) {
  const groups = new Map();
  for (const n of notifications) {
    if (val(n, 'ruleScope') === 'general_housing_scheme') continue;
    const pk = normKey(val(n, 'projectKey')) || n.id;
    if (!groups.has(pk)) groups.set(pk, []);
    groups.get(pk).push(n);
  }

  const resolved = [];
  for (const [pk, list] of groups.entries()) {
    const undated = list.filter((n) => !val(n, 'notificationDate'));
    const dated = list.filter((n) => val(n, 'notificationDate')).sort(byDateAsc('notificationDate'));

    let dateConflict = false;
    if (dated.length > 1) {
      const last = dated[dated.length - 1];
      const prev = dated[dated.length - 2];
      if (val(last, 'notificationDate') === val(prev, 'notificationDate')) {
        const dlDiff = val(last, 'objectionDeadline') !== val(prev, 'objectionDeadline');
        const cutDiff = val(last, 'eligibilityCutoffDate') !== val(prev, 'eligibilityCutoffDate');
        const drawDiff = val(last, 'drawScheduledOn') !== val(prev, 'drawScheduledOn');
        if (dlDiff || cutDiff || drawDiff) dateConflict = true;
      }
    }

    const withDeadline = dated.filter((n) => val(n, 'objectionDeadline'));
    const undatedWithDeadline = undated.filter((n) => val(n, 'objectionDeadline'));
    const deadlineSettled =
      withDeadline.length <= 1 ? undatedWithDeadline.length === 0 : undatedWithDeadline.length === 0 && !dateConflict;
    const activeDeadlineNotice = deadlineSettled && withDeadline.length ? withDeadline[withDeadline.length - 1] : null;
    const latestNotice = undated.length === 0 && !dateConflict && dated.length ? dated[dated.length - 1] : null;

    resolved.push({
      projectKey: val(list[0], 'projectKey') || pk,
      list: [...undated, ...dated],
      dated,
      undated,
      dateConflict,
      deadlineSettled,
      activeDeadlineNotice,
      latestNotice,
      deadlineNotices: [...undatedWithDeadline, ...withDeadline],
    });
  }
  return resolved;
}

/**
 * Group anonymized list/draw records by (projectKey, normalized anonymizedId), ordered
 * chronologically by listPublishedOn and stage sequence.
 */
export function resolveListVersions(listEntries) {
  const groups = new Map();
  for (const r of listEntries) {
    const pk = normKey(val(r, 'projectKey')) || 'unlinked';
    const anon = normalizeAnonymizedId(val(r, 'anonymizedId')) || r.id;
    const k = `${pk}|${anon}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }

  const out = [];
  for (const entries of groups.values()) {
    const sorted = [...entries].sort((a, b) => {
      const da = val(a, 'listPublishedOn') || '';
      const db = val(b, 'listPublishedOn') || '';
      if (da !== db) {
        if (!da) return -1;
        if (!db) return 1;
        return da < db ? -1 : 1;
      }
      const sa = LIST_STAGE_ORDER.indexOf(val(a, 'listStage'));
      const sb = LIST_STAGE_ORDER.indexOf(val(b, 'listStage'));
      if (sa !== sb) return sa - sb;
      return a.id.localeCompare(b.id, 'en', { numeric: true });
    });

    const drafts = sorted.filter((e) => DRAFT_LIST_STAGES.includes(val(e, 'listStage')));
    const finals = sorted.filter((e) => FINAL_LIST_STAGES.includes(val(e, 'listStage')));
    const undated = sorted.filter((e) => !val(e, 'listPublishedOn'));

    out.push({
      projectKey: val(sorted[0], 'projectKey') || '',
      anonymizedId: val(sorted[0], 'anonymizedId') || '',
      normalizedId: normalizeAnonymizedId(val(sorted[0], 'anonymizedId')),
      entries: sorted,
      drafts,
      finals,
      undated,
      latestDraft: drafts.length ? drafts[drafts.length - 1] : null,
      latestFinal: finals.length ? finals[finals.length - 1] : null,
    });
  }
  return out;
}

/**
 * Compare draft and final anonymized records while suppressing all personal identifiers
 * and omitting private fields. Returns structured comparison rows for pure tests and findings.
 */
export function compareDraftAndFinalRecords(listEntries) {
  const groups = resolveListVersions(listEntries);
  const comparisons = [];

  for (const g of groups) {
    if (!g.latestDraft || !g.latestFinal) continue;
    const d = g.latestDraft;
    const f = g.latestFinal;
    const draftNote = val(d, 'ineligibilityOrNote');
    const finalNote = val(f, 'ineligibilityOrNote');
    const draftStatus = val(d, 'eligibilityStatus');
    const finalStatus = val(f, 'eligibilityStatus');
    const draftOutcome = val(d, 'drawOutcome');
    const finalOutcome = val(f, 'drawOutcome');
    const draftUnit = val(d, 'allottedUnitCode');
    const finalUnit = val(f, 'allottedUnitCode');

    const redactedDraftNote = draftNote ? redactPersonalIdentifiers(draftNote) : 'None';
    const redactedFinalNote = finalNote ? redactPersonalIdentifiers(finalNote) : 'None';
    const redactedId = redactPersonalIdentifiers(g.anonymizedId);

    const changes = [];
    if (draftStatus !== finalStatus) {
      changes.push(
        `Eligibility: ${ELIGIBILITY_STATUSES[draftStatus] || draftStatus} -> ${ELIGIBILITY_STATUSES[finalStatus] || finalStatus}`,
      );
    }
    if (draftOutcome !== finalOutcome) {
      changes.push(
        `Draw outcome: ${DRAW_OUTCOMES[draftOutcome] || draftOutcome || 'Not applicable'} -> ${DRAW_OUTCOMES[finalOutcome] || finalOutcome || 'Not applicable'}`,
      );
    }
    if ((draftUnit || '') !== (finalUnit || '')) {
      changes.push(`Allotted unit: ${draftUnit || 'None'} -> ${finalUnit || 'None'}`);
    }
    if (redactedDraftNote !== redactedFinalNote) {
      changes.push(`Recorded reason/note: ${redactedDraftNote} -> ${redactedFinalNote}`);
    }

    comparisons.push({
      projectKey: g.projectKey,
      anonymizedId: redactedId,
      draftRecordId: d.id,
      finalRecordId: f.id,
      draftVersion: val(d, 'listVersion') || LIST_STAGES[val(d, 'listStage')],
      finalVersion: val(f, 'listVersion') || LIST_STAGES[val(f, 'listStage')],
      draftStatus,
      finalStatus,
      draftOutcome,
      finalOutcome,
      draftUnit: draftUnit ? redactPersonalIdentifiers(draftUnit) : null,
      finalUnit: finalUnit ? redactPersonalIdentifiers(finalUnit) : null,
      redactedDraftNote,
      redactedFinalNote,
      changes,
    });
  }
  return comparisons;
}

/**
 * Detect duplicate anonymized IDs, parent-vs-split-household ambiguity,
 * double-allotted unit codes, and cross-project anonymized ID collisions.
 */
export function detectDuplicateAnonymizedIds(listEntries) {
  const out = [];
  const byProjectVersionStage = new Map();
  const byProjectVersionParent = new Map();
  const byUnitRound = new Map();
  const byAnonAcrossProjects = new Map();

  for (const r of listEntries) {
    const pk = normKey(val(r, 'projectKey'));
    const version = normKey(val(r, 'listVersion')) || 'unspecified-version';
    const stage = val(r, 'listStage') || 'unspecified-stage';
    const { full, parent, hasSubUnit } = parseAnonymizedIdParts(val(r, 'anonymizedId'));
    if (!full) continue;

    const pvsKey = `${pk}|${version}|${stage}|${full}`;
    if (!byProjectVersionStage.has(pvsKey)) byProjectVersionStage.set(pvsKey, []);
    byProjectVersionStage.get(pvsKey).push(r);

    const parentKey = `${pk}|${version}|${parent}`;
    if (!byProjectVersionParent.has(parentKey)) byProjectVersionParent.set(parentKey, []);
    byProjectVersionParent.get(parentKey).push({ record: r, full, hasSubUnit });

    const unit = normKey(val(r, 'allottedUnitCode'));
    if (unit && val(r, 'drawOutcome') === 'allotted') {
      const round = val(r, 'drawRound') ?? 'all';
      const uKey = `${pk}|${round}|${unit}`;
      if (!byUnitRound.has(uKey)) byUnitRound.set(uKey, []);
      byUnitRound.get(uKey).push({ record: r, full });
    }

    if (pk) {
      if (!byAnonAcrossProjects.has(full)) byAnonAcrossProjects.set(full, new Map());
      if (!byAnonAcrossProjects.get(full).has(pk)) byAnonAcrossProjects.get(full).set(pk, []);
      byAnonAcrossProjects.get(full).get(pk).push(r);
    }
  }

  for (const list of byProjectVersionStage.values()) {
    if (list.length < 2) continue;
    // Separate genuine official vs. secondary source comparison from same-source/official duplicate entries.
    const officialOnly = list.filter((r) => OFFICIAL_PROVENANCES.includes(r.provenance));
    if (officialOnly.length >= 2 || list.every((r) => r.provenance === list[0].provenance)) {
      const statuses = [...new Set(list.map((r) => ELIGIBILITY_STATUSES[val(r, 'eligibilityStatus')] || val(r, 'eligibilityStatus')))];
      const units = [...new Set(list.map((r) => val(r, 'allottedUnitCode')).filter(Boolean))];
      const conflictBits = [];
      if (statuses.length > 1) conflictBits.push(`statuses differ (${statuses.join(' vs ')})`);
      if (units.length > 1) conflictBits.push(`allotted units differ (${units.join(' vs ')})`);
      out.push({
        id: `${list[0].id}-duplicate-anon-id`,
        level: 'check',
        recordIds: list.map((r) => r.id),
        text: `Anonymized ID "${val(list[0], 'anonymizedId')}" appears ${list.length} times in ${val(list[0], 'listVersion') || LIST_STAGES[val(list[0], 'listStage')]} (${val(list[0], 'projectKey')})${conflictBits.length ? ` and ${conflictBits.join('; ')}` : ''}. Check with the survey nodal officer whether this is a duplicate roll entry that could withhold allotment.`,
        calculation: list.map(
          (r) => `${r.id}: ${val(r, 'anonymizedId')} · ${ELIGIBILITY_STATUSES[val(r, 'eligibilityStatus')] || '?'} (${PROVENANCE_DISPLAY[r.provenance] || r.provenance})`,
        ),
      });
    }
  }

  for (const items of byProjectVersionParent.values()) {
    const parents = items.filter((x) => !x.hasSubUnit);
    const subs = items.filter((x) => x.hasSubUnit);
    if (parents.length && subs.length) {
      out.push({
        id: `${parents[0].record.id}-split-id-ambiguity`,
        level: 'check',
        recordIds: items.map((x) => x.record.id),
        text: `Both parent anonymized ID "${val(parents[0].record, 'anonymizedId')}" and sub-unit ID "${subs.map((s) => val(s.record, 'anonymizedId')).join(', ')}" appear in the same list version. Confirm whether split-household / floor criteria apply separately so neither entry is dropped as a duplicate.`,
      });
    }
  }

  for (const items of byUnitRound.values()) {
    const distinctIds = new Set(items.map((x) => x.full));
    if (distinctIds.size > 1) {
      out.push({
        id: `${items[0].record.id}-duplicate-unit-allotted`,
        level: 'check',
        recordIds: items.map((x) => x.record.id),
        text: `Unit "${val(items[0].record, 'allottedUnitCode')}" is recorded as allotted to ${distinctIds.size} distinct anonymized IDs (${items.map((x) => val(x.record, 'anonymizedId')).join(', ')}). Check the published draw register with the Competent Authority.`,
      });
    }
  }

  for (const [full, projMap] of byAnonAcrossProjects.entries()) {
    if (projMap.size > 1) {
      const all = [...projMap.values()].flat();
      out.push({
        id: `${all[0].id}-cross-project-anon`,
        level: 'check',
        recordIds: all.map((r) => r.id),
        text: `Normalized anonymized ID "${full}" appears under ${projMap.size} different project keys (${all.map((r) => val(r, 'projectKey')).filter((v, i, a) => a.indexOf(v) === i).join(', ')}). Confirm project codes so records from separate rehabilitation sites are not mixed.`,
      });
    }
  }

  return out;
}

/**
 * Evaluate list-version changes, draft-vs-final transitions, undated/conflicting versions,
 * and draw eligibility consistency.
 */
export function listVersionFindings(listEntries) {
  const out = [];
  const groups = resolveListVersions(listEntries);
  const comparisons = compareDraftAndFinalRecords(listEntries);
  const compById = new Map(comparisons.map((c) => [`${c.draftRecordId}-${c.finalRecordId}`, c]));

  for (const g of groups) {
    if (g.entries.length > 1 && g.undated.length > 0) {
      out.push({
        id: `${g.undated[0].id}-list-undated`,
        level: 'gap',
        recordIds: g.entries.map((e) => e.id),
        text: `Anonymized ID "${g.anonymizedId}" has ${g.entries.length} list versions, but ${g.undated.length} lack a list publication date, so the chronological order cannot be settled safely.`,
      });
    }

    // Compare consecutive versions chronologically
    for (let i = 1; i < g.entries.length; i += 1) {
      const prev = g.entries[i - 1];
      const curr = g.entries[i];
      if (!OFFICIAL_PROVENANCES.includes(prev.provenance) || !OFFICIAL_PROVENANCES.includes(curr.provenance)) continue;

      const prevDate = val(prev, 'listPublishedOn');
      const currDate = val(curr, 'listPublishedOn');
      if (prevDate && currDate && prevDate === currDate && val(prev, 'listStage') === val(curr, 'listStage')) {
        if (val(prev, 'eligibilityStatus') !== val(curr, 'eligibilityStatus') || val(prev, 'drawOutcome') !== val(curr, 'drawOutcome')) {
          out.push({
            id: `${curr.id}-same-day-list-conflict`,
            level: 'check',
            recordIds: [prev.id, curr.id],
            text: `Two official entries for "${g.anonymizedId}" share the same publication date (${currDate}) and stage (${LIST_STAGES[val(curr, 'listStage')]}) with differing outcomes. Confirm with the Competent Authority which serial entry governs.`,
          });
        }
      }

      const prevStatus = val(prev, 'eligibilityStatus');
      const currStatus = val(curr, 'eligibilityStatus');
      const prevOutcome = val(prev, 'drawOutcome');
      const currOutcome = val(curr, 'drawOutcome');
      if (prevStatus !== currStatus || prevOutcome !== currOutcome || val(prev, 'listStage') !== val(curr, 'listStage')) {
        const calc = [
          `${val(prev, 'listPublishedOn') || '?'} (${val(prev, 'listVersion') || LIST_STAGES[val(prev, 'listStage')]}): ${ELIGIBILITY_STATUSES[prevStatus] || prevStatus}${prevOutcome ? ` · ${DRAW_OUTCOMES[prevOutcome]}` : ''}`,
          `${val(curr, 'listPublishedOn') || '?'} (${val(curr, 'listVersion') || LIST_STAGES[val(curr, 'listStage')]}): ${ELIGIBILITY_STATUSES[currStatus] || currStatus}${currOutcome ? ` · ${DRAW_OUTCOMES[currOutcome]}` : ''}`,
        ];
        const downgraded =
          prevStatus === 'eligible' && ['ineligible', 'excluded_missing', 'deferred_dispute'].includes(currStatus);
        out.push({
          id: `${curr.id}-version-transition`,
          level: downgraded ? 'check' : 'note',
          recordIds: [prev.id, curr.id],
          text: downgraded
            ? `Between ${val(prev, 'listVersion') || 'the earlier list'} and ${val(curr, 'listVersion') || 'the later list'}, anonymized ID "${g.anonymizedId}" changed from Eligible to "${ELIGIBILITY_STATUSES[currStatus]}". Check the written order and appeal deadline.`
            : `List-version update for "${g.anonymizedId}": ${val(prev, 'listVersion') || LIST_STAGES[val(prev, 'listStage')]} -> ${val(curr, 'listVersion') || LIST_STAGES[val(curr, 'listStage')]}.`,
          calculation: calc,
        });
      }
    }

    if (g.latestDraft && g.latestFinal) {
      const comp = compById.get(`${g.latestDraft.id}-${g.latestFinal.id}`);
      if (comp) {
        out.push({
          id: `${g.latestFinal.id}-draft-final-compare`,
          level: comp.changes.length ? 'check' : 'note',
          recordIds: [g.latestDraft.id, g.latestFinal.id],
          text: comp.changes.length
            ? `Privacy-redacted Draft vs. Final comparison for "${comp.anonymizedId}": ${comp.changes.length} difference(s) between ${comp.draftVersion} and ${comp.finalVersion} (personal identifiers suppressed).`
            : `Privacy-redacted Draft vs. Final comparison for "${comp.anonymizedId}": no eligibility or allotment changes between ${comp.draftVersion} and ${comp.finalVersion} (personal identifiers suppressed).`,
          calculation: comp.changes.length
            ? comp.changes
            : [`${comp.draftVersion} == ${comp.finalVersion}: ${ELIGIBILITY_STATUSES[comp.finalStatus] || comp.finalStatus}`],
        });
      }
    } else if (g.latestFinal && !g.latestDraft) {
      out.push({
        id: `${g.latestFinal.id}-final-without-draft`,
        level: 'note',
        recordIds: [g.latestFinal.id],
        text: `Final/draw record for "${g.anonymizedId}" has no earlier draft list entry recorded here. Add the draft roll entry if you want to check draft-to-final changes.`,
      });
    }

    for (const r of g.entries) {
      const elig = val(r, 'eligibilityStatus');
      const outcome = val(r, 'drawOutcome');
      if (outcome === 'allotted' && ['ineligible', 'provisional_pending_docs', 'deferred_dispute', 'excluded_missing'].includes(elig)) {
        out.push({
          id: `${r.id}-allotted-while-not-eligible`,
          level: 'check',
          recordIds: [r.id],
          text: `Record "${g.anonymizedId}" shows draw outcome "Allotted" while eligibility status is "${ELIGIBILITY_STATUSES[elig]}". Confirm with the Competent Authority whether a conditional clearance or corrected final list was notified.`,
        });
      }
      if (val(r, 'listStage') === 'relocation_order' && ['not_drawn', 'withheld_pending_appeal'].includes(outcome)) {
        out.push({
          id: `${r.id}-relocation-without-allotment`,
          level: 'check',
          recordIds: [r.id],
          text: `Record "${g.anonymizedId}" is tagged as a relocation schedule while draw outcome is "${DRAW_OUTCOMES[outcome]}". Check whether temporary transit accommodation applies separately from permanent tenement allotment.`,
        });
      }
    }
  }

  return out;
}

/**
 * Enforce separation between official published records and secondary/personal notes,
 * detect cross-source status discrepancies, flag missing official citations, and check freshness.
 */
export function sourceProvenanceFindings(records, notifications, listEntries, appeals, checklists, today) {
  const out = [];
  const projectKeys = new Set(
    notifications.filter((n) => val(n, 'ruleScope') !== 'general_housing_scheme').map((n) => normKey(val(n, 'projectKey'))).filter(Boolean),
  );

  for (const n of notifications) {
    if (!OFFICIAL_PROVENANCES.includes(n.provenance)) {
      out.push({
        id: `${n.id}-unverified-notice`,
        level: 'check',
        recordIds: [n.id],
        text: `Project notice "${val(n, 'versionLabel') || n.id}" is from "${PROVENANCE_DISPLAY[n.provenance] || n.provenance}". Verify deadlines, cut-off dates, and competent authority directly against the official gazette, portal, or project notice board.`,
      });
    }
    if (n.provenance === 'authorityPortal' && !val(n, 'sourceUrl')) {
      out.push({
        id: `${n.id}-portal-url-missing`,
        level: 'gap',
        recordIds: [n.id],
        text: `Portal notice "${val(n, 'versionLabel') || n.id}" is marked as from an official portal without a portal URL recorded.`,
      });
    }
  }

  // Group list entries by (projectKey, anonymizedId, listStage) to spot official vs secondary conflicts
  const stageGroups = new Map();
  for (const r of listEntries) {
    const pk = normKey(val(r, 'projectKey'));
    const anon = normalizeAnonymizedId(val(r, 'anonymizedId'));
    const stage = val(r, 'listStage');
    if (pk && projectKeys.size > 0 && !projectKeys.has(pk)) {
      out.push({
        id: `${r.id}-orphan-project`,
        level: 'gap',
        recordIds: [r.id],
        text: `List record "${val(r, 'anonymizedId')}" references project key "${val(r, 'projectKey')}", which has no project-specific notification entered yet.`,
      });
    }
    if (!OFFICIAL_PROVENANCES.includes(r.provenance)) {
      out.push({
        id: `${r.id}-unverified-list-entry`,
        level: 'note',
        recordIds: [r.id],
        text: `List entry for "${val(r, 'anonymizedId')}" comes from "${PROVENANCE_DISPLAY[r.provenance] || r.provenance}" rather than an official published roll. Keep it separate until verified on the official list.`,
      });
    } else if (FINAL_LIST_STAGES.includes(stage) && !val(r, 'sourceDocRef')) {
      out.push({
        id: `${r.id}-missing-source-ref`,
        level: 'gap',
        recordIds: [r.id],
        text: `Final/draw record for "${val(r, 'anonymizedId')}" has no published list serial or draw notice reference recorded.`,
      });
    }

    const sk = `${pk}|${anon}|${stage}`;
    if (!stageGroups.has(sk)) stageGroups.set(sk, []);
    stageGroups.get(sk).push(r);
  }

  for (const items of stageGroups.values()) {
    if (items.length < 2) continue;
    const official = items.filter((r) => OFFICIAL_PROVENANCES.includes(r.provenance));
    const nonOfficial = items.filter((r) => !OFFICIAL_PROVENANCES.includes(r.provenance));
    if (!official.length || !nonOfficial.length) continue;

    for (const o of official) {
      for (const s of nonOfficial) {
        if (
          val(o, 'eligibilityStatus') !== val(s, 'eligibilityStatus') ||
          val(o, 'drawOutcome') !== val(s, 'drawOutcome') ||
          (val(o, 'allottedUnitCode') || '') !== (val(s, 'allottedUnitCode') || '')
        ) {
          out.push({
            id: `${o.id}-${s.id}-source-conflict`,
            level: 'check',
            recordIds: [o.id, s.id],
            text: `For anonymized ID "${val(o, 'anonymizedId')}" at ${LIST_STAGES[val(o, 'listStage')]}, the official published record and the secondary/personal note differ. The official published record is kept apart as primary; ask the project cell with your receipts.`,
            calculation: [
              `Official (${PROVENANCE_DISPLAY[o.provenance]}): ${ELIGIBILITY_STATUSES[val(o, 'eligibilityStatus')] || '?'} / ${DRAW_OUTCOMES[val(o, 'drawOutcome')] || 'no draw'}`,
              `Note (${PROVENANCE_DISPLAY[s.provenance]}): ${ELIGIBILITY_STATUSES[val(s, 'eligibilityStatus')] || '?'} / ${DRAW_OUTCOMES[val(s, 'drawOutcome')] || 'no draw'}`,
            ],
          });
        }
      }
    }
  }

  for (const a of appeals) {
    const pk = normKey(val(a, 'projectKey'));
    if (pk && projectKeys.size > 0 && !projectKeys.has(pk)) {
      out.push({
        id: `${a.id}-appeal-orphan-project`,
        level: 'gap',
        recordIds: [a.id],
        text: `Appeal/objection "${a.id}" references project key "${val(a, 'projectKey')}", which has no project-specific notification entered yet.`,
      });
    }
    const status = val(a, 'orderStatus');
    if (['allowed_updated', 'rejected_order', 'remanded'].includes(status)) {
      if (!val(a, 'orderRef')) {
        out.push({
          id: `${a.id}-missing-order-ref`,
          level: 'gap',
          recordIds: [a.id],
          text: `Appeal "${val(a, 'anonymizedId')}" shows an order status ("${ORDER_STATUSES[status]}") without an order number or diary reference.`,
        });
      }
      if (!OFFICIAL_PROVENANCES.includes(a.provenance)) {
        out.push({
          id: `${a.id}-unverified-order-source`,
          level: 'check',
          recordIds: [a.id],
          text: `Appeal order for "${val(a, 'anonymizedId')}" is recorded from "${PROVENANCE_DISPLAY[a.provenance] || a.provenance}". Obtain a signed or stamped copy of the order from the Competent Authority.`,
        });
      }
    }
  }

  for (const c of checklists) {
    const pk = normKey(val(c, 'projectKey'));
    if (pk && projectKeys.size > 0 && !projectKeys.has(pk)) {
      out.push({
        id: `${c.id}-checklist-orphan-project`,
        level: 'gap',
        recordIds: [c.id],
        text: `Private household checklist "${val(c, 'householdAlias') || c.id}" references project key "${val(c, 'projectKey')}", which has no project-specific notification entered yet.`,
      });
    }
  }

  for (const r of records) {
    const seen = val(r, 'checkedOn');
    const age = seen ? daysBetween(seen, today) : null;
    if (age !== null && age > FRESH_DAYS) {
      out.push({
        id: `${r.id}-stale-online-check`,
        level: 'check',
        recordIds: [r.id],
        text: `Online record "${r.id}" was last checked ${age} days ago (over ${FRESH_DAYS} days). Check the project portal or notice board again for corrigenda or updated lists.`,
        calculation: [`${today} - ${seen} = ${age} days (re-check after ${FRESH_DAYS})`],
      });
    }
  }

  return out;
}

/**
 * Clearly separate project-specific rehabilitation/resettlement notifications from general
 * housing schemes (such as PMAY-U or city-wide affordable housing lotteries).
 */
export function projectVsGeneralRuleFindings(notifications) {
  const out = [];
  const projectSpecific = notifications.filter((n) => val(n, 'ruleScope') !== 'general_housing_scheme');
  const general = notifications.filter((n) => val(n, 'ruleScope') === 'general_housing_scheme');

  if (general.length > 0 && projectSpecific.length === 0) {
    out.push({
      id: 'only-general-housing-entered',
      level: 'gap',
      recordIds: general.map((g) => g.id),
      text: 'Only general housing scheme records are entered so far. General housing rules (such as PMAY-U income caps or city-wide housing lotteries) do not replace a notified project’s survey cut-off date, eligibility roll, or draw rules. Add the project-specific R&R notification.',
    });
  }

  for (const g of general) {
    const pk = normKey(val(g, 'projectKey'));
    const sharesProjectKey = pk && projectSpecific.some((p) => normKey(val(p, 'projectKey')) === pk);
    out.push({
      id: `${g.id}-general-vs-project-rule`,
      level: sharesProjectKey ? 'check' : 'note',
      recordIds: [g.id],
      text: sharesProjectKey
        ? `Notice "${val(g, 'versionLabel') || g.id}" is marked as a general housing scheme under project key "${val(g, 'projectKey')}". Keep general housing entitlements separate from the notified project R&R criteria, cut-off date, and statutory competent authority.`
        : `Notice "${val(g, 'versionLabel') || g.id}" is a general housing scheme record. Confirm whether your settlement is governed by a project-specific rehabilitation notification instead of a general housing scheme.`,
    });
  }

  return out;
}

/**
 * Check notice version deadlines, corrigendum extensions, date inversions, filing timeliness,
 * pending grievance elapsed days, and post-rejection statutory appeal windows.
 */
export function deadlineAndAppealFindings(notifications, listEntries, appeals, today) {
  const out = [];
  const resolvedNotices = resolveProjectNoticeVersions(notifications);
  const activeDeadlineByProject = new Map();

  for (const group of resolvedNotices) {
    if (group.undated.length > 0 && group.list.length > 1) {
      out.push({
        id: `${group.projectKey}-notice-version-undated`,
        level: 'gap',
        recordIds: group.list.map((n) => n.id),
        text: `Project "${group.projectKey}" has ${group.list.length} notifications/corrigenda, and ${group.undated.length} lack a notification date, so the latest objection deadline cannot be determined automatically.`,
      });
    } else if (group.dateConflict) {
      out.push({
        id: `${group.projectKey}-notice-version-conflict`,
        level: 'gap',
        recordIds: group.dated.map((n) => n.id),
        text: `Project "${group.projectKey}" has two notifications dated on the same day with conflicting deadlines, cut-off dates, or draw dates. Confirm with the Competent Authority which circular governs.`,
      });
    } else if (group.deadlineNotices.length > 1 && group.activeDeadlineNotice) {
      const prev = group.deadlineNotices[group.deadlineNotices.length - 2];
      const latest = group.activeDeadlineNotice;
      out.push({
        id: `${latest.id}-deadline-amended`,
        level: 'note',
        recordIds: group.deadlineNotices.map((n) => n.id),
        text: `Project "${group.projectKey}" amended its correction/objection deadline in "${val(latest, 'versionLabel')}". The latest deadline (${val(latest, 'objectionDeadline')}) is used; keep both notices.`,
        calculation: [
          `Earlier (${val(prev, 'versionLabel')}, notified ${val(prev, 'notificationDate')}): deadline ${val(prev, 'objectionDeadline')}`,
          `Latest (${val(latest, 'versionLabel')}, notified ${val(latest, 'notificationDate')}): deadline ${val(latest, 'objectionDeadline')}`,
        ],
      });
    }

    if (group.activeDeadlineNotice) {
      activeDeadlineByProject.set(normKey(group.projectKey), group.activeDeadlineNotice);
    }

    for (const n of group.list) {
      const notifDate = val(n, 'notificationDate');
      const dl = val(n, 'objectionDeadline');
      const drawDate = val(n, 'drawScheduledOn');
      const relocDate = val(n, 'relocationDate');
      const label = val(n, 'versionLabel') || n.id;

      if (notifDate && dl && dl < notifDate) {
        out.push({
          id: `${n.id}-deadline-inverted`,
          level: 'check',
          recordIds: [n.id],
          text: `Notice "${label}" lists objection deadline (${dl}) earlier than notification date (${notifDate}). Check the printed notice dates.`,
          calculation: [`notificationDate: ${notifDate}`, `objectionDeadline: ${dl}`],
        });
      }
      if (dl && drawDate && drawDate < dl) {
        out.push({
          id: `${n.id}-draw-before-deadline`,
          level: 'check',
          recordIds: [n.id],
          text: `Notice "${label}" lists an allotment draw (${drawDate}) earlier than the correction/objection deadline (${dl}). Confirm with the Competent Authority whether objections close before the draw.`,
          calculation: [`drawScheduledOn (${drawDate}) < objectionDeadline (${dl})`],
        });
      }
      if (drawDate && relocDate && relocDate < drawDate) {
        out.push({
          id: `${n.id}-relocation-before-draw`,
          level: 'check',
          recordIds: [n.id],
          text: `Notice "${label}" lists a relocation date (${relocDate}) earlier than the allotment draw date (${drawDate}). Confirm whether temporary transit shifting precedes the final tenement draw.`,
          calculation: [`relocationDate (${relocDate}) < drawScheduledOn (${drawDate})`],
        });
      }
    }

    if (group.activeDeadlineNotice) {
      const n = group.activeDeadlineNotice;
      const dl = val(n, 'objectionDeadline');
      const ev = evaluateDeadline(dl, today, val(n, 'notificationDate'));
      if (ev) {
        const windowNote = ev.windowDays !== null ? [`Notice-to-deadline window: ${dl} - ${val(n, 'notificationDate')} = ${ev.windowDays} days`] : [];
        if (ev.status === 'due_today') {
          out.push({
            id: `${n.id}-objection-deadline`,
            level: 'check',
            recordIds: [n.id],
            text: `Today (${today}) is the published last date to submit corrections or objections for "${group.projectKey}" to ${COMPETENT_AUTHORITIES[val(n, 'competentAuthority')] || 'the Competent Authority'}. Keep a stamped receipt or portal acknowledgement.`,
            calculation: [`${dl} - ${today} = 0 days`, ...windowNote],
          });
        } else if (ev.status === 'closing_soon') {
          out.push({
            id: `${n.id}-objection-deadline`,
            level: 'check',
            recordIds: [n.id],
            text: `${ev.daysLeft} day(s) left before the correction/objection deadline (${dl}) for "${group.projectKey}".`,
            calculation: [`${dl} - ${today} = ${ev.daysLeft} days`, ...windowNote],
          });
        } else if (ev.status === 'open') {
          out.push({
            id: `${n.id}-objection-deadline`,
            level: 'note',
            recordIds: [n.id],
            text: `Correction/objection window for "${group.projectKey}" is open until ${dl} (${ev.daysLeft} days remaining, inclusive).`,
            calculation: [`${dl} - ${today} = ${ev.daysLeft} days`, ...windowNote],
          });
        } else {
          const ago = Math.abs(ev.daysLeft);
          out.push({
            id: `${n.id}-objection-deadline`,
            level: 'note',
            recordIds: [n.id],
            text: `The published correction/objection deadline (${dl}) for "${group.projectKey}" closed ${ago} day${ago === 1 ? '' : 's'} ago. Check for a corrigendum extension or the statutory appeal route before the Appellate Authority.`,
            calculation: [`${today} - ${dl} = ${ago} day(s) ago`, ...windowNote],
          });
        }
      }
    }

    const latestDrawNotice = [...group.dated].filter((n) => val(n, 'drawScheduledOn')).pop();
    if (latestDrawNotice) {
      const dEv = evaluateDeadline(val(latestDrawNotice, 'drawScheduledOn'), today);
      if (dEv && dEv.daysLeft >= 0) {
        out.push({
          id: `${latestDrawNotice.id}-draw-schedule`,
          level: dEv.daysLeft <= DEADLINE_SOON_DAYS ? 'check' : 'note',
          recordIds: [latestDrawNotice.id],
          text:
            dEv.daysLeft === 0
              ? `Today (${today}) is the scheduled allotment draw date for "${group.projectKey}".`
              : `Allotment draw for "${group.projectKey}" is scheduled on ${val(latestDrawNotice, 'drawScheduledOn')} (${dEv.daysLeft} days from ${today}).`,
          calculation: [`${val(latestDrawNotice, 'drawScheduledOn')} - ${today} = ${dEv.daysLeft} days`],
        });
      }
    }
  }

  const listIdsByProject = new Map();
  for (const r of listEntries) {
    const pk = normKey(val(r, 'projectKey'));
    const anon = normalizeAnonymizedId(val(r, 'anonymizedId'));
    if (!pk || !anon) continue;
    if (!listIdsByProject.has(pk)) listIdsByProject.set(pk, new Set());
    listIdsByProject.get(pk).add(anon);
  }

  for (const a of appeals) {
    const pk = normKey(val(a, 'projectKey'));
    const anon = normalizeAnonymizedId(val(a, 'anonymizedId'));
    const anonDisplay = val(a, 'anonymizedId') || a.id;
    const filedOn = val(a, 'filedOn');
    const hearingOn = val(a, 'hearingOn');
    const orderOn = val(a, 'orderOn');
    const appealClose = val(a, 'appealWindowClosesOn');
    const status = val(a, 'orderStatus');

    if (pk && anon && listIdsByProject.has(pk) && !listIdsByProject.get(pk).has(anon)) {
      out.push({
        id: `${a.id}-appeal-orphan-id`,
        level: 'gap',
        recordIds: [a.id],
        text: `Correction/appeal record for "${anonDisplay}" does not match any anonymized list entry under "${val(a, 'projectKey')}". Add the published list entry (even if omitted/ineligible) to keep draft-to-appeal tracking linked.`,
      });
    }

    if (filedOn && hearingOn && hearingOn < filedOn) {
      out.push({
        id: `${a.id}-hearing-before-filing`,
        level: 'check',
        recordIds: [a.id],
        text: `Appeal "${anonDisplay}" shows hearing date (${hearingOn}) earlier than filing date (${filedOn}). Check both dates.`,
      });
    }
    if (filedOn && orderOn && orderOn < filedOn) {
      out.push({
        id: `${a.id}-order-before-filing`,
        level: 'check',
        recordIds: [a.id],
        text: `Appeal "${anonDisplay}" shows order date (${orderOn}) earlier than filing date (${filedOn}).`,
      });
    }
    if (orderOn && appealClose && appealClose < orderOn) {
      out.push({
        id: `${a.id}-appeal-close-before-order`,
        level: 'check',
        recordIds: [a.id],
        text: `Appeal "${anonDisplay}" shows statutory appeal deadline (${appealClose}) earlier than the order date (${orderOn}).`,
      });
    }

    const activeNotice = activeDeadlineByProject.get(pk);
    if (activeNotice && filedOn && ['survey_correction', 'draft_objection', 'duplicate_id_clarification'].includes(val(a, 'filingKind'))) {
      const dl = val(activeNotice, 'objectionDeadline');
      const diff = daysBetween(dl, filedOn);
      if (diff !== null) {
        if (diff === 0) {
          out.push({
            id: `${a.id}-filed-on-deadline`,
            level: 'note',
            recordIds: [a.id, activeNotice.id],
            text: `Objection for "${anonDisplay}" was filed on ${filedOn}, the exact published deadline (${dl}). Keep the dated counter or portal receipt.`,
            calculation: [`${filedOn} - ${dl} = 0 days`],
          });
        } else if (diff > 0) {
          out.push({
            id: `${a.id}-filed-after-deadline`,
            level: 'check',
            recordIds: [a.id, activeNotice.id],
            text: `Objection for "${anonDisplay}" was filed on ${filedOn}, which is ${diff} day(s) after the active deadline (${dl}). Check whether delay condonation or a statutory appeal is needed.`,
            calculation: [`${filedOn} - ${dl} = +${diff} days`],
          });
        } else {
          out.push({
            id: `${a.id}-filed-before-deadline`,
            level: 'note',
            recordIds: [a.id, activeNotice.id],
            text: `Objection for "${anonDisplay}" was filed on ${filedOn}, ${Math.abs(diff)} day(s) before the active deadline (${dl}).`,
            calculation: [`${dl} - ${filedOn} = ${Math.abs(diff)} days before deadline`],
          });
        }
      }
    }

    if (filedOn && ['filed_pending', 'hearing_scheduled', 'remanded'].includes(status)) {
      const elapsed = daysBetween(filedOn, today);
      if (elapsed !== null && elapsed >= 0) {
        out.push({
          id: `${a.id}-grievance-elapsed`,
          level: elapsed > DEFAULT_GRIEVANCE_SLA_DAYS ? 'check' : 'note',
          recordIds: [a.id],
          text:
            elapsed > DEFAULT_GRIEVANCE_SLA_DAYS
              ? `Objection/appeal for "${anonDisplay}" has been pending ${elapsed} days since ${filedOn} (over ${DEFAULT_GRIEVANCE_SLA_DAYS} days). Follow up with ${COMPETENT_AUTHORITIES[val(a, 'competentAuthority')] || 'the Competent Authority'} quoting your acknowledgement reference.`
              : `Objection/appeal for "${anonDisplay}" has been pending ${elapsed} days since ${filedOn}.`,
          calculation: [`${today} - ${filedOn} = ${elapsed} days (reference window: ${DEFAULT_GRIEVANCE_SLA_DAYS} days)`],
        });
      }
    }

    if (status === 'rejected_order') {
      if (!appealClose) {
        out.push({
          id: `${a.id}-appeal-window-missing`,
          level: 'gap',
          recordIds: [a.id],
          text: `Order for "${anonDisplay}" is marked rejected, without an appeal deadline entered. Check the rejection order and governing State Act for the statutory appeal limit (often 15–30 days from service of order).`,
        });
      } else {
        const aEv = evaluateDeadline(appealClose, today, orderOn);
        if (aEv) {
          out.push({
            id: `${a.id}-appeal-window`,
            level: aEv.status === 'passed' ? 'note' : 'check',
            recordIds: [a.id],
            text:
              aEv.status === 'passed'
                ? `The statutory appeal deadline (${appealClose}) entered for "${anonDisplay}" passed ${Math.abs(aEv.daysLeft)} day(s) ago. Check with a legal-aid clinic (NALSA 15100) whether delay condonation or revision is permitted.`
                : aEv.daysLeft === 0
                  ? `Today (${today}) is the last day entered to file a statutory appeal for "${anonDisplay}" before the Appellate Authority.`
                  : `${aEv.daysLeft} day(s) left in the statutory appeal window (${appealClose}) entered for "${anonDisplay}".`,
            calculation: [`${appealClose} - ${today} = ${aEv.daysLeft} days`],
          });
        }
      }
    }
  }

  return out;
}

/**
 * Scan non-private fields for personal identifier exposure, verify private household reference
 * checklists against recorded list/appeal stages, and summarize checklist readiness without
 * exposing private reference numbers.
 */
export function privacyAndChecklistFindings(records, listEntries, appeals, checklists) {
  const out = [];

  for (const r of records) {
    const exposed = new Set();
    const isChecklist = r.type === 'householdRefChecklist';
    for (const [fieldId, entry] of Object.entries(r.values || {})) {
      if (!entry || entry.state !== 'value' || typeof entry.value !== 'string') continue;
      // Private fields stay off packets/comparisons, though still block Aadhaar/PAN/phone/email/IFSC on input.
      if (fieldId === 'privateNote' || (isChecklist && fieldId.endsWith('Ref'))) continue;
      for (const kind of detectPersonalIdentityExposure(entry.value)) exposed.add(kind);
    }
    if (exposed.size > 0) {
      out.push({
        id: `${r.id}-privacy-exposure`,
        level: 'check',
        recordIds: [r.id],
        text: `Record "${r.id}" appears to contain personal identifiers (${[...exposed].join(', ')}). Replace names, identity document numbers, or coordinates with anonymized project codes so household identities stay protected.`,
      });
    }
  }

  const listByAnon = new Map();
  for (const r of listEntries) {
    const k = `${normKey(val(r, 'projectKey'))}|${normalizeAnonymizedId(val(r, 'anonymizedId'))}`;
    if (!listByAnon.has(k)) listByAnon.set(k, []);
    listByAnon.get(k).push(r);
  }
  const appealsByAnon = new Map();
  for (const a of appeals) {
    const k = `${normKey(val(a, 'projectKey'))}|${normalizeAnonymizedId(val(a, 'anonymizedId'))}`;
    if (!appealsByAnon.has(k)) appealsByAnon.set(k, []);
    appealsByAnon.get(k).push(a);
  }

  for (const c of checklists) {
    const alias = val(c, 'householdAlias') || c.id;
    const pk = normKey(val(c, 'projectKey'));
    const anon = normalizeAnonymizedId(val(c, 'linkedAnonymizedId'));
    const key = `${pk}|${anon}`;
    const linkedLists = listByAnon.get(key) || [];
    const linkedAppeals = appealsByAnon.get(key) || [];

    const hasAllotment = linkedLists.some((l) => val(l, 'drawOutcome') === 'allotted');
    const hasSurveyRef = Boolean(val(c, 'surveyTokenRef')) || val(c, 'hasSurveyReceipt') === 'yes';
    const hasObjectionRef = Boolean(val(c, 'objectionDiaryRef')) || val(c, 'hasObjectionReceipt') === 'yes';
    const hasDrawRef = Boolean(val(c, 'drawSlipRef')) || val(c, 'hasDrawSlip') === 'yes';

    if (hasAllotment && !hasDrawRef) {
      out.push({
        id: `${c.id}-checklist-missing-draw-slip`,
        level: 'check',
        recordIds: [c.id],
        text: `Private checklist "${alias}" is linked to an allotted draw outcome (${val(c, 'linkedAnonymizedId')}), but no private draw slip reference or confirmation is ticked yet. Save your allotment slip number privately.`,
      });
    }
    if (linkedAppeals.some((a) => val(a, 'orderStatus') !== 'drafting') && !hasObjectionRef) {
      out.push({
        id: `${c.id}-checklist-missing-objection-ref`,
        level: 'check',
        recordIds: [c.id],
        text: `Private checklist "${alias}" has a filed objection or appeal without a stamped receipt / diary reference recorded in your private checklist.`,
      });
    }

    const doneCount = [
      hasSurveyRef,
      val(c, 'hasCutoffProof') === 'yes',
      hasObjectionRef,
      hasDrawRef,
      Boolean(val(c, 'relocationPassRef')) || val(c, 'hasRelocationOrder') === 'yes',
    ].filter(Boolean).length;

    out.push({
      id: `${c.id}-checklist-status`,
      level: 'note',
      recordIds: [c.id],
      text: `Private checklist "${alias}" (${val(c, 'linkedAnonymizedId') || 'unlinked ID'}): ${doneCount} of 5 reference milestones marked ready. Private reference numbers stay on this page only and are excluded from shared packets.`,
      calculation: [`Milestones marked ready: ${doneCount} / 5 (survey receipt, cut-off proof, objection diary, draw slip, relocation pass)`],
    });
  }

  return out;
}

export function analyseRehabilitationExplorer(records, ctx = {}) {
  const today = isIsoDay(ctx.today) ? ctx.today : CHECKED;
  const of = (typeId) => records.filter((r) => r.type === typeId);
  const notifications = of('projectNotification');
  const listEntries = of('anonymizedListEntry');
  const appeals = of('appealGrievanceRecord');
  const checklists = of('householdRefChecklist');

  return [
    ...privacyAndChecklistFindings(records, listEntries, appeals, checklists),
    ...projectVsGeneralRuleFindings(notifications),
    ...detectDuplicateAnonymizedIds(listEntries),
    ...listVersionFindings(listEntries),
    ...sourceProvenanceFindings(records, notifications, listEntries, appeals, checklists, today),
    ...deadlineAndAppealFindings(notifications, listEntries, appeals, today),
  ];
}

export function routeRehabilitation(answers = {}) {
  const { stage, ruleType, authorityClarity } = answers;
  const unsure =
    !stage ||
    stage === 'unsure' ||
    !ruleType ||
    ruleType === 'unsure' ||
    !authorityClarity ||
    authorityClarity === 'unsure';

  if (ruleType === 'general_housing') {
    return {
      title: 'Distinguish general housing schemes from project-specific rehabilitation notices',
      text: 'General housing schemes (such as PMAY-U BLC/AHP or city-wide housing lotteries) use separate application criteria and portals. If your settlement is covered by a notified urban rehabilitation or resettlement project, obtain that project’s own survey notification, cut-off date, and Competent Authority order rather than relying on general housing scheme leaflets.',
      reasons: [
        'General housing entitlements do not establish eligibility in a notified project-specific rehabilitation roll.',
        'Check the implementing project authority and State Act named on the site notice board or gazette.',
      ],
      sourceIds: ['mohua', 'code'],
      uncertain: unsure,
    };
  }

  const stageGuidance = {
    survey_draft: [
      'Baseline survey & draft eligibility list stage',
      'Check the notified cut-off date and document criteria in the project notification, verify your anonymized survey code on the draft list, and submit factual corrections or objections with a stamped receipt before the objection deadline closes.',
    ],
    final_or_draw: [
      'Final eligibility list & allotment draw stage',
      'Compare the draft list version against the final notified list using only anonymized IDs. If your ID was dropped, marked ineligible, or duplicated, check whether a Competent Authority order was issued and confirm the statutory appeal deadline.',
    ],
    relocation: [
      'Relocation & tenement handover stage',
      'Check the notified relocation schedule, transit accommodation terms, and shifting notice period against your allotment outcome record. Keep your shifting pass and possession receipt numbers in your private checklist.',
    ],
    appeal_order: [
      'Correction, objection & statutory appeal stage',
      'Record the Competent Authority order number, date of service, and statutory appeal deadline, and submit a factual appeal citing your anonymized ID, list version, and cut-off proof receipts to the notified Appellate Authority or GRC.',
    ],
  };

  if (unsure || !stageGuidance[stage]) {
    return {
      title: 'Confirm the project notification, competent authority, and published deadline first',
      text: 'Obtain the latest project-specific rehabilitation notification (and any corrigendum) from the official authority portal or site facilitation camp, locate your anonymized survey code, and confirm which Competent Authority receives objections or appeals before acting on oral updates.',
      reasons: [
        'One or more questions are missing or marked "not sure", so the exact stage or authority remains unsettled.',
      ],
      sourceIds: ['mohua', 'code', 'nalsa'],
      uncertain: true,
    };
  }

  const [title, text] = stageGuidance[stage];
  const authorityNote =
    authorityClarity === 'yes_stated'
      ? 'Follow the exact submission channel, office address, and closing date printed in the latest notification or corrigendum.'
      : 'Ask at the project facilitation camp or under the RTI Act, 2005 for the written notification naming the Competent Authority, Appellate Authority, and closing date.';

  return {
    title,
    text: `${text} ${authorityNote}`,
    reasons: [
      `Stage: ${stage}`,
      'Project-specific rehabilitation rules govern this site (distinct from general housing schemes).',
      authorityClarity === 'yes_stated'
        ? 'Competent authority and deadline are stated in the written notice.'
        : 'Written authority and deadline need confirmation before relying on oral timelines.',
    ],
    sourceIds: ['mohua', 'code', 'cpgrams', 'nalsa'],
    uncertain: false,
  };
}

export default {
  slug: 'urban-rehabilitation-allotment-explorer',
  issue: 3191,
  title: 'Urban rehabilitation and resettlement: allotment draw, eligibility and appeal record explorer',
  summary:
    'Index project-specific rehabilitation notifications, eligibility criteria, anonymized list versions, draw outcomes, and correction/appeal deadlines, compare draft and final records while suppressing personal identifiers, distinguish project rules from general housing entitlements, and keep a private household checklist of reference numbers.',
  jurisdiction:
    'India. Urban rehabilitation, slum redevelopment, and project resettlement follow project-specific notifications issued under State Slum Areas Acts, Urban Development / Municipal Acts, or the RFCTLARR Act, 2013. Local project rules, cut-off dates, tenement norms, and appellate authorities vary by State and project and were not individually verified.',
  reviewNote:
    'A qualified practitioner or legal-aid clinic has not reviewed this workspace. Always verify eligibility rules, list versions, draw notices, and appeal periods against the official notification of your specific project.',
  persistence: 'device',
  quickExit: true,
  evidence: true,
  evidenceNote:
    'Optional photos of public notice boards or anonymized draw sheets may be checked here (hidden EXIF/GPS metadata is stripped in memory and photos are never saved). Never upload Aadhaar, ration cards, PAN, or private identity documents.',
  findingsNote:
    'Worked out only from the notifications, anonymized list versions, appeal records, and checklists entered here. Calculations show date differences and version changes without predicting eligibility or allotment.',
  exportNote:
    'Private household reference numbers and private notes are automatically excluded from copied, downloaded, and printed packets.',
  intro: [
    'Families affected by notified urban rehabilitation and resettlement projects often face multiple draft beneficiary lists, corrigenda, computerized allotment draws, relocation notices, and short objection windows. General housing scheme pages (such as PMAY-U overviews) do not explain project-specific survey rolls or statutory R&R appeals.',
    'Use this explorer to index official project notifications and anonymized list versions (never personal names, Aadhaar, phone numbers, or ration card numbers), compare draft and final outcomes with personal identifiers suppressed, and maintain a private on-device checklist of your own receipt and reference numbers.',
  ],
  provenance: [
    { id: 'projectGazette', label: PROVENANCE_DISPLAY.projectGazette },
    { id: 'authorityPortal', label: PROVENANCE_DISPLAY.authorityPortal },
    { id: 'siteNoticeBoard', label: PROVENANCE_DISPLAY.siteNoticeBoard },
    { id: 'officeReceipt', label: PROVENANCE_DISPLAY.officeReceipt },
    { id: 'rtiReply', label: PROVENANCE_DISPLAY.rtiReply },
    { id: 'secondaryCopy', label: PROVENANCE_DISPLAY.secondaryCopy },
    { id: 'own', label: PROVENANCE_DISPLAY.own },
  ],
  questionsTitle: 'Find which rehabilitation stage and authority apply',
  questionsNote: 'Your answers stay on this page only and help identify the stage, competent authority, and distinction from general housing schemes.',
  questions: [
    {
      id: 'stage',
      text: 'Which stage of the rehabilitation or resettlement project are you reviewing?',
      options: [
        { id: 'survey_draft', label: 'Baseline survey or draft eligibility list (objections open)' },
        { id: 'final_or_draw', label: 'Final eligibility list or allotment draw outcome' },
        { id: 'relocation', label: 'Relocation, transit accommodation, or tenement handover schedule' },
        { id: 'appeal_order', label: 'Correction request or statutory appeal against an order' },
        { id: 'unsure', label: 'Not sure' },
      ],
    },
    {
      id: 'ruleType',
      text: 'Are the documents you have from a project-specific rehabilitation notification or a general housing scheme?',
      options: [
        { id: 'project_notification', label: 'A notified project-specific rehabilitation / slum / R&R order for this site' },
        { id: 'general_housing', label: 'A general housing scheme (such as PMAY-U or a city-wide housing lottery)' },
        { id: 'unsure', label: 'Not sure' },
      ],
    },
    {
      id: 'authorityClarity',
      text: 'Does the notice clearly name the competent authority and the objection or appeal deadline?',
      options: [
        { id: 'yes_stated', label: 'Yes, both the authority and closing date are printed' },
        { id: 'missing_or_oral', label: 'No, or I only received an oral update at the camp' },
        { id: 'unsure', label: 'Not sure' },
      ],
    },
  ],
  route: routeRehabilitation,
  sections: [
    {
      id: 'projectVsGeneralRules',
      title: 'Project-specific rehabilitation rules vs. general housing entitlements',
      paragraphs: [
        '1. Project-specific rehabilitation & resettlement (R&R) rules apply only to households surveyed or covered inside a notified project boundary. Eligibility depends on the notified cut-off date, structure/occupancy class, and verified survey roll (e.g., Annexure-II), and disputes go to the project’s notified Competent Authority or Appellate Tribunal.',
        '2. General housing entitlements (such as PMAY-U beneficiary-led construction/subsidy or regular municipal/housing-board lotteries) have separate income limits, city-wide applications, and allotment rules. Qualifying or failing under a general housing scheme does not automatically determine eligibility or allotment in a notified rehabilitation project.',
      ],
    },
    {
      id: 'authorityAndDeadlines',
      title: 'Correction deadlines, competent authority, and identity protection',
      paragraphs: [
        'Draft beneficiary lists normally carry a fixed objection window (often extended by corrigenda). Corrections to survey entries go to the Survey Nodal Officer or Competent Authority with a stamped acknowledgement; rejections of eligibility are challenged before the statutory Appellate Authority or Grievance Redressal Committee within the deadline printed in the order or governing Act.',
        'Published lists often carry an anonymized survey or token ID alongside sensitive details. Enter only anonymized IDs in list comparison records and keep your household’s personal reference numbers inside the Private Household Reference Checklist, which is never included in exported packets.',
      ],
    },
  ],
  glossary: [
    { term: 'Anonymized List ID', also: 'अनाम सूची क्रमांक', meaning: 'A survey serial, hutment token, or coded reference used to track a published list entry without revealing household names or identity document numbers.' },
    { term: 'Cut-off Date', also: 'कट-ऑफ तिथि', meaning: 'The notified date on or before which residence or occupancy must be shown by documentary proof to qualify under project-specific rehabilitation criteria.' },
    { term: 'Draft vs. Final Eligibility List', also: 'प्रारूप बनाम अंतिम पात्रता सूची', meaning: 'The provisional beneficiary roll published for public objections versus the revised final list notified after the Competent Authority hears corrections.' },
    { term: 'Competent Authority', also: 'सक्षम प्राधिकारी', meaning: 'The statutory officer (e.g., Collector, SRA Competent Authority, or Project Administrator) empowered to decide eligibility and pass reasoned orders.' },
    { term: 'Allotment Draw', also: 'आवंटन लॉटरी', meaning: 'The randomized or categorized allocation of numbered tenements or plots among eligible households, published with round and unit codes.' },
    { term: 'Corrigendum', also: 'शुद्धिपत्र', meaning: 'An official correction notice extending objection deadlines, updating cut-off instructions, or amending draw and relocation schedules.' },
  ],
  sources: [
    {
      id: 'mohua',
      label: 'Ministry of Housing and Urban Affairs (MoHUA)',
      url: 'https://mohua.gov.in/',
      checkedOn: CHECKED,
      covers: 'National urban housing schemes (including PMAY-U) and urban slum redevelopment / rehabilitation policy frameworks, distinct from site-specific project notifications.',
    },
    {
      id: 'code',
      label: 'India Code: RFCTLARR Act, 2013 & State Urban / Slum Acts',
      url: 'https://indiacode.gov.in/',
      checkedOn: CHECKED,
      covers: 'Official database of Central and State Acts, including the Right to Fair Compensation and Transparency in Land Acquisition, Rehabilitation and Resettlement Act, 2013 and State Slum Areas / Urban Development Acts.',
    },
    {
      id: 'lgd',
      label: 'Local Government Directory (LGD)',
      url: 'https://lgdirectory.gov.in/',
      checkedOn: CHECKED,
      covers: 'Official urban local body (ULB) and ward directory for verifying municipal jurisdiction names in rehabilitation project notices.',
    },
    {
      id: 'cpgrams',
      label: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
      checkedOn: CHECKED,
      covers: 'Central public grievance portal for central agencies; State rehabilitation projects use the notified Competent Authority and State grievance/appellate channels.',
    },
    {
      id: 'nalsa',
      label: 'National Legal Services Authority (NALSA)',
      url: 'https://nalsa.gov.in/',
      checkedOn: CHECKED,
      covers: 'Free legal aid through State and District Legal Services Authorities (helpline 15100) for households preparing objections or statutory appeals.',
    },
  ],
  steps: [
    {
      title: 'Index the project-specific notification and distinguish it from general housing',
      what: 'Record the project notification reference, cut-off date, eligibility criteria summary, and competent authority, and confirm you are not mixing general housing scheme rules with project R&R rules.',
      who: 'Notified Project Cell / Urban Local Body / Slum Rehabilitation Authority',
      sources: ['mohua', 'code', 'lgd'],
    },
    {
      title: 'Track list versions and watch for duplicate anonymized IDs',
      what: 'Enter your anonymized survey/list code across baseline survey, draft v1, revised draft, final list, and draw outcomes so version changes and duplicate or split IDs surface clearly.',
      who: 'Survey Nodal Officer / Project Facilitation Camp',
      sources: ['mohua'],
    },
    {
      title: 'File corrections or objections before the active deadline (including corrigenda)',
      what: 'Submit factual corrections with cut-off proof copies via the notified channel before the latest extended deadline, and obtain a stamped diary acknowledgement.',
      who: 'Competent Authority / Survey Verification Officer',
      sources: ['code'],
    },
    {
      title: 'Keep personal reference numbers private and escalate unresolved orders',
      what: 'Keep survey tokens, diary receipts, and draw slip numbers in your private household checklist (never in shared lists), and file statutory appeals or seek legal aid before order appeal deadlines close.',
      who: 'Appellate Authority / Grievance Redressal Committee / NALSA (15100)',
      sources: ['cpgrams', 'nalsa'],
    },
  ],
  checklists: [
    {
      id: 'householdPapers',
      title: 'Household private reference-number & record checklist (keep private on device/paper)',
      note: 'Do not enter Aadhaar, PAN, phone numbers, or ration card numbers in shared text. Use the Private Household Reference Checklist record type below for personal receipt numbers.',
      items: [
        'Notified project notification, cut-off date circular, and any corrigendum extensions',
        'Baseline survey token / biometric acknowledgement number (recorded privately)',
        'Draft list version number and anonymized household serial/code',
        'Cut-off date occupancy/residence proof inventory (kept offline, never uploaded)',
        'Correction/objection diary acknowledgement receipt with submission date',
        'Competent authority written order copy and statutory appeal deadline note',
        'Allotment draw notice, round number, and draw slip reference',
        'Relocation / transit accommodation schedule and possession pass reference',
      ],
    },
    {
      id: 'privacyCheck',
      title: 'Privacy check before copying, downloading, or sharing a comparison packet',
      items: [
        'All shared list entries use anonymized IDs rather than household head or family names',
        'No Aadhaar, PAN, Voter ID, Ration Card, phone number, bank IFSC, or home GPS coordinates appear in non-private fields',
        'Private household reference numbers and private reminders are stored only in private fields (excluded from packet)',
      ],
    },
  ],
  recordTypes: [
    {
      id: 'projectNotification',
      label: 'Project notification & eligibility rule',
      plural: 'project notifications & eligibility rules',
      description: 'Index official project notifications, corrigenda, cut-off dates, eligibility criteria, competent authority, and draw/relocation dates.',
      provenance: ['projectGazette', 'authorityPortal', 'siteNoticeBoard', 'rtiReply', 'secondaryCopy'],
      compare: true,
      compareNote: 'Compare an earlier draft notice and a corrigendum or final notification field by field.',
      dates: [
        { field: 'notificationDate', label: 'Project notice issued' },
        { field: 'eligibilityCutoffDate', label: 'Eligibility cut-off date' },
        { field: 'objectionDeadline', label: 'Correction/objection deadline' },
        { field: 'drawScheduledOn', label: 'Allotment draw date' },
        { field: 'relocationDate', label: 'Relocation / handover schedule' },
      ],
      summary: (r) => `${val(r, 'versionLabel') || val(r, 'projectTitle') || r.id} (${val(r, 'projectKey') || '?'})`,
      fields: [
        { id: 'projectKey', label: 'Project key (links lists, appeals & checklist)', kind: 'ref', required: true, maxLength: 60, help: 'Use one short project code (e.g., URP-W14-PH1) across all related records.' },
        { id: 'projectTitle', label: 'Notified project or scheme title', kind: 'text', required: true, maxLength: 200 },
        { id: 'implementingAuthority', label: 'Implementing authority or department', kind: 'text', required: true, maxLength: 160 },
        { id: 'competentAuthority', label: 'Competent authority for corrections/appeals', kind: 'select', required: true, options: Object.entries(COMPETENT_AUTHORITIES).map(([id, label]) => ({ id, label })) },
        { id: 'ruleScope', label: 'Rule scope (project R&R vs. general housing)', kind: 'select', required: true, options: Object.entries(RULE_SCOPES).map(([id, label]) => ({ id, label })) },
        { id: 'noticeKind', label: 'Notification or order type', kind: 'select', required: true, options: Object.entries(NOTICE_KINDS).map(([id, label]) => ({ id, label })) },
        { id: 'versionLabel', label: 'Notice version or corrigendum label', kind: 'text', required: true, maxLength: 80, help: 'For example "Draft Notification v1" or "Corrigendum 2".' },
        { id: 'notificationRef', label: 'Official gazette / circular / notice reference', kind: 'ref', required: true, maxLength: 100 },
        { id: 'notificationDate', label: 'Notification or publication date', kind: 'date', states: ['unknown', 'unreadable'] },
        { id: 'eligibilityCutoffDate', label: 'Project eligibility cut-off date (if stated)', kind: 'date', states: ['na', 'unknown', 'blank'] },
        { id: 'eligibilityCriteriaSummary', label: 'Published eligibility criteria summary (no PII)', kind: 'longtext', states: ['unknown', 'blank'] },
        { id: 'objectionDeadline', label: 'Correction or objection closing date', kind: 'date', states: ['na', 'unknown', 'blank', 'unreadable'] },
        { id: 'submissionChannel', label: 'Notified submission channel', kind: 'select', states: ['na', 'unknown'], options: Object.entries(SUBMISSION_CHANNELS).map(([id, label]) => ({ id, label })) },
        { id: 'drawScheduledOn', label: 'Scheduled allotment draw date (if notified)', kind: 'date', states: ['na', 'unknown', 'blank'] },
        { id: 'relocationDate', label: 'Relocation / shifting schedule date (if notified)', kind: 'date', states: ['na', 'unknown', 'blank'] },
        { id: 'sourceUrl', label: 'Official authority portal or gazette URL', kind: 'text', maxLength: 200, states: ['na', 'unknown'] },
        { id: 'checkedOn', label: 'Checked online on', kind: 'date', states: ['na', 'unknown'] },
      ],
    },
    {
      id: 'anonymizedListEntry',
      label: 'Anonymized list & draw record',
      plural: 'anonymized list & draw records',
      description: 'Record draft, revised, final, and draw entries using only anonymized list codes — never personal names, Aadhaar, or ration card numbers.',
      provenance: ['authorityPortal', 'siteNoticeBoard', 'projectGazette', 'rtiReply', 'secondaryCopy', 'own'],
      compare: true,
      compareNote: 'Compare a draft list entry against a revised or final list entry. Private notes are suppressed automatically.',
      dates: [
        { field: 'listPublishedOn', label: 'List version published' },
        { field: 'drawHeldOn', label: 'Allotment draw held' },
        { field: 'relocationScheduledOn', label: 'Relocation / handover scheduled' },
      ],
      summary: (r) => `${val(r, 'anonymizedId') || '?'} · ${val(r, 'listVersion') || LIST_STAGES[val(r, 'listStage')] || '?'}`,
      fields: [
        { id: 'projectKey', label: 'Project key', kind: 'ref', required: true, maxLength: 60 },
        { id: 'anonymizedId', label: 'Anonymized survey / list ID (no personal names)', kind: 'ref', required: true, maxLength: 60, help: 'Use published anonymized codes such as ANON-W14-0108; keep sub-units like /A intact.' },
        { id: 'listStage', label: 'List or draw stage', kind: 'select', required: true, options: Object.entries(LIST_STAGES).map(([id, label]) => ({ id, label })) },
        { id: 'listVersion', label: 'Published list version label', kind: 'text', required: true, maxLength: 80 },
        { id: 'listPublishedOn', label: 'List publication date', kind: 'date', states: ['unknown', 'unreadable'] },
        { id: 'eligibilityStatus', label: 'Eligibility status in this list version', kind: 'select', required: true, options: Object.entries(ELIGIBILITY_STATUSES).map(([id, label]) => ({ id, label })) },
        { id: 'ineligibilityOrNote', label: 'Published remark or coded reason (no PII)', kind: 'text', maxLength: 240, states: ['na', 'unknown', 'blank'] },
        { id: 'drawRound', label: 'Allotment draw round (if applicable)', kind: 'number', min: 1, max: 50, states: ['na', 'unknown'] },
        { id: 'drawHeldOn', label: 'Allotment draw date', kind: 'date', states: ['na', 'unknown'] },
        { id: 'drawOutcome', label: 'Draw or allotment outcome', kind: 'select', states: ['na', 'unknown'], options: Object.entries(DRAW_OUTCOMES).map(([id, label]) => ({ id, label })) },
        { id: 'allottedUnitCode', label: 'Allotted unit / tenement / plot code (if drawn)', kind: 'ref', maxLength: 60, states: ['na', 'unknown', 'blank'] },
        { id: 'relocationScheduledOn', label: 'Scheduled relocation / possession date', kind: 'date', states: ['na', 'unknown', 'blank'] },
        { id: 'sourceDocRef', label: 'Published list serial or draw notice reference', kind: 'ref', maxLength: 100, states: ['unknown', 'blank'] },
        { id: 'checkedOn', label: 'Checked online on', kind: 'date', states: ['na', 'unknown'] },
        { id: 'privateNote', label: 'Private household note (excluded from packet)', kind: 'longtext', private: true, states: ['na', 'unknown'] },
      ],
    },
    {
      id: 'appealGrievanceRecord',
      label: 'Correction, objection or appeal record',
      plural: 'corrections, objections & appeals',
      description: 'Track survey corrections, draft-list objections, and statutory appeals against deadlines and competent authorities.',
      provenance: ['officeReceipt', 'authorityPortal', 'rtiReply', 'own', 'secondaryCopy'],
      compare: true,
      compareNote: 'Compare two correction or appeal updates side by side.',
      dates: [
        { field: 'filedOn', label: 'Correction/appeal filed' },
        { field: 'hearingOn', label: 'Hearing / verification date' },
        { field: 'orderOn', label: 'Competent authority order' },
        { field: 'appealWindowClosesOn', label: 'Statutory appeal deadline' },
      ],
      summary: (r) => `${val(r, 'anonymizedId') || '?'} — ${FILING_KINDS[val(r, 'filingKind')] || 'Filing'}`,
      fields: [
        { id: 'projectKey', label: 'Project key', kind: 'ref', required: true, maxLength: 60 },
        { id: 'anonymizedId', label: 'Anonymized survey / list ID', kind: 'ref', required: true, maxLength: 60 },
        { id: 'filingKind', label: 'Correction, objection, or appeal type', kind: 'select', required: true, options: Object.entries(FILING_KINDS).map(([id, label]) => ({ id, label })) },
        { id: 'competentAuthority', label: 'Authority approached', kind: 'select', required: true, options: Object.entries(COMPETENT_AUTHORITIES).map(([id, label]) => ({ id, label })) },
        { id: 'submissionMode', label: 'Submission channel used', kind: 'select', required: true, options: Object.entries(SUBMISSION_CHANNELS).map(([id, label]) => ({ id, label })) },
        { id: 'filedOn', label: 'Date filed (Not applicable while drafting)', kind: 'date', states: ['na', 'unknown'] },
        { id: 'acknowledgementRef', label: 'Diary / acknowledgement receipt reference', kind: 'ref', maxLength: 80, states: ['na', 'unknown', 'blank'] },
        { id: 'hearingOn', label: 'Hearing or re-survey date', kind: 'date', states: ['na', 'unknown'] },
        { id: 'orderStatus', label: 'Current disposal status', kind: 'select', required: true, options: Object.entries(ORDER_STATUSES).map(([id, label]) => ({ id, label })) },
        { id: 'orderRef', label: 'Competent authority order reference (if passed)', kind: 'ref', maxLength: 100, states: ['na', 'unknown', 'blank'] },
        { id: 'orderOn', label: 'Order date', kind: 'date', states: ['na', 'unknown'] },
        { id: 'appealWindowClosesOn', label: 'Statutory appeal deadline from order', kind: 'date', states: ['na', 'unknown'] },
        { id: 'factualGrounds', label: 'Factual grounds (list version, criteria & proof class, no PII)', kind: 'longtext', required: true },
        { id: 'privateNote', label: 'Private note (excluded from packet)', kind: 'longtext', private: true, states: ['na', 'unknown'] },
      ],
    },
    {
      id: 'householdRefChecklist',
      label: 'Private household reference checklist',
      plural: 'private household reference checklists',
      description: 'Maintain your household’s own receipt and token reference numbers privately on this device. All reference-number fields below stay off exported packets.',
      provenance: ['own', 'officeReceipt', 'authorityPortal'],
      compare: false,
      summary: (r) => `${val(r, 'householdAlias') || 'Household'} (${val(r, 'linkedAnonymizedId') || '?'})`,
      fields: [
        { id: 'projectKey', label: 'Project key', kind: 'ref', required: true, maxLength: 60 },
        { id: 'householdAlias', label: 'Private household label (e.g., Household A)', kind: 'text', required: true, maxLength: 40, help: 'Use an alias such as "Household A", never a person’s name.' },
        { id: 'linkedAnonymizedId', label: 'Published anonymized list ID', kind: 'ref', required: true, maxLength: 60 },
        { id: 'surveyTokenRef', label: 'Private survey / biometric token number (kept off packet)', kind: 'ref', maxLength: 60, private: true, states: ['na', 'unknown'] },
        { id: 'objectionDiaryRef', label: 'Private correction / objection diary number (kept off packet)', kind: 'ref', maxLength: 60, private: true, states: ['na', 'unknown'] },
        { id: 'drawSlipRef', label: 'Private draw slip / allotment letter number (kept off packet)', kind: 'ref', maxLength: 60, private: true, states: ['na', 'unknown'] },
        { id: 'relocationPassRef', label: 'Private transit / shifting pass reference (kept off packet)', kind: 'ref', maxLength: 60, private: true, states: ['na', 'unknown'] },
        { id: 'appealDocketRef', label: 'Private statutory appeal docket number (kept off packet)', kind: 'ref', maxLength: 60, private: true, states: ['na', 'unknown'] },
        { id: 'hasSurveyReceipt', label: 'Baseline survey receipt held offline', kind: 'yesno', states: ['unknown'] },
        { id: 'hasCutoffProof', label: 'Cut-off date proof bundle ready offline', kind: 'yesno', states: ['unknown'] },
        { id: 'hasObjectionReceipt', label: 'Objection acknowledgement receipt held offline', kind: 'yesno', states: ['na', 'unknown'] },
        { id: 'hasDrawSlip', label: 'Draw / allotment intimation slip held offline', kind: 'yesno', states: ['na', 'unknown'] },
        { id: 'hasRelocationOrder', label: 'Relocation schedule / possession notice held offline', kind: 'yesno', states: ['na', 'unknown'] },
        { id: 'privateNote', label: 'Private folder & appointment reminder (kept off packet)', kind: 'longtext', private: true, states: ['na', 'unknown'] },
      ],
    },
  ],
  analyse: analyseRehabilitationExplorer,
  example: {
    title:
      'an invented urban rehabilitation project with a corrigendum extending the objection deadline, a general housing scheme reference kept separate, an anonymized ID tracked from provisional draft to allotted final order, and a private household reference checklist',
    today: CHECKED,
    records: [
      {
        type: 'projectNotification',
        provenance: 'projectGazette',
        values: {
          projectKey: 'URP-W14-PH1',
          projectTitle: 'Example East Canal Rehabilitation & Resettlement Project (Phase 1)',
          implementingAuthority: 'Example Slum Rehabilitation & Urban Housing Authority',
          competentAuthority: 'competent_authority_sra',
          ruleScope: 'project_specific_rr',
          noticeKind: 'draft_list_notice',
          versionLabel: 'Draft Eligibility Notice v1',
          notificationRef: 'ESRA/URP-W14/2026/104',
          notificationDate: '2026-11-01',
          eligibilityCutoffDate: '2011-01-01',
          eligibilityCriteriaSummary: 'Verified pre-2011 continuous structure/occupancy on baseline survey roll; in-situ or Phase-1 tenement allotment under project R&R rules.',
          objectionDeadline: '2026-12-15',
          submissionChannel: 'multi_channel',
          drawScheduledOn: '2026-12-24',
          relocationDate: { state: 'na' },
          sourceUrl: 'https://mohua.gov.in/',
          checkedOn: '2026-12-10',
        },
      },
      {
        type: 'projectNotification',
        provenance: 'projectGazette',
        values: {
          projectKey: 'URP-W14-PH1',
          projectTitle: 'Example East Canal Rehabilitation & Resettlement Project (Phase 1)',
          implementingAuthority: 'Example Slum Rehabilitation & Urban Housing Authority',
          competentAuthority: 'competent_authority_sra',
          ruleScope: 'project_specific_rr',
          noticeKind: 'corrigendum_extension',
          versionLabel: 'Corrigendum 1 (Supplementary Objection Window)',
          notificationRef: 'ESRA/URP-W14/2026/128',
          notificationDate: '2026-12-10',
          eligibilityCutoffDate: '2011-01-01',
          eligibilityCriteriaSummary: 'Extends supplementary correction/objection window for omitted or provisional anonymized codes until 2026-12-31.',
          objectionDeadline: '2026-12-31',
          submissionChannel: 'project_camp_counter',
          drawScheduledOn: '2027-01-15',
          relocationDate: '2027-02-15',
          sourceUrl: 'https://mohua.gov.in/',
          checkedOn: '2026-12-20',
        },
      },
      {
        type: 'projectNotification',
        provenance: 'authorityPortal',
        values: {
          projectKey: 'URP-W14-PH1',
          projectTitle: 'General Municipal Affordable Housing & PMAY-U Scheme Guidelines',
          implementingAuthority: 'State Urban Housing Mission',
          competentAuthority: 'ulb_housing_cell',
          ruleScope: 'general_housing_scheme',
          noticeKind: 'eligibility_criteria_notice',
          versionLabel: 'General Housing Guidelines 2026',
          notificationRef: 'SUHM/PMAY/2026/08',
          notificationDate: '2026-07-15',
          eligibilityCutoffDate: { state: 'na' },
          eligibilityCriteriaSummary: 'City-wide general housing income thresholds and credit-linked subsidy; does not govern East Canal project-specific cut-off roll.',
          objectionDeadline: { state: 'na' },
          submissionChannel: 'online_portal',
          drawScheduledOn: { state: 'na' },
          relocationDate: { state: 'na' },
          sourceUrl: 'https://mohua.gov.in/',
          checkedOn: '2026-12-20',
        },
      },
      {
        type: 'anonymizedListEntry',
        provenance: 'authorityPortal',
        values: {
          projectKey: 'URP-W14-PH1',
          anonymizedId: 'ANON-W14-0108',
          listStage: 'draft_v1',
          listVersion: 'Draft-2026-v1',
          listPublishedOn: '2026-11-05',
          eligibilityStatus: 'provisional_pending_docs',
          ineligibilityOrNote: 'Code C-04: Pre-2011 municipal tax or utility occupancy proof pending verification.',
          drawRound: { state: 'na' },
          drawHeldOn: { state: 'na' },
          drawOutcome: { state: 'na' },
          allottedUnitCode: { state: 'na' },
          relocationScheduledOn: { state: 'na' },
          sourceDocRef: 'ESRA/DRAFT-ANNX-II/v1/108',
          checkedOn: '2026-11-06',
          privateNote: { state: 'na' },
        },
      },
      {
        type: 'anonymizedListEntry',
        provenance: 'projectGazette',
        values: {
          projectKey: 'URP-W14-PH1',
          anonymizedId: 'ANON-W14-0108',
          listStage: 'final_notified',
          listVersion: 'Final-2026-v1',
          listPublishedOn: '2026-12-20',
          eligibilityStatus: 'eligible',
          ineligibilityOrNote: 'Cut-off occupancy proof verified under Competent Authority order.',
          drawRound: '1',
          drawHeldOn: '2026-12-24',
          drawOutcome: 'allotted',
          allottedUnitCode: 'TOWER-B-304',
          relocationScheduledOn: '2027-02-15',
          sourceDocRef: 'ESRA/FINAL-DRAW/2026/R1-108',
          checkedOn: '2026-12-25',
          privateNote: 'Verify lift access status before shifting day',
        },
      },
      {
        type: 'appealGrievanceRecord',
        provenance: 'officeReceipt',
        values: {
          projectKey: 'URP-W14-PH1',
          anonymizedId: 'ANON-W14-0108',
          filingKind: 'draft_objection',
          competentAuthority: 'competent_authority_sra',
          submissionMode: 'project_camp_counter',
          filedOn: '2026-11-20',
          acknowledgementRef: 'CAMP-W14-OBJ-441',
          hearingOn: '2026-12-08',
          orderStatus: 'allowed_updated',
          orderRef: 'CA/URP-W14/ORD-2026-77',
          orderOn: '2026-12-18',
          appealWindowClosesOn: { state: 'na' },
          factualGrounds: 'Submitted pre-2011 utility and municipal assessment extract matching survey code ANON-W14-0108 in Draft-2026-v1.',
          privateNote: { state: 'na' },
        },
      },
      {
        type: 'householdRefChecklist',
        provenance: 'own',
        values: {
          projectKey: 'URP-W14-PH1',
          householdAlias: 'Household A',
          linkedAnonymizedId: 'ANON-W14-0108',
          surveyTokenRef: 'PRIV-SURV-8841',
          objectionDiaryRef: 'PRIV-DIARY-209',
          drawSlipRef: 'PRIV-DRAW-304',
          relocationPassRef: { state: 'na' },
          appealDocketRef: { state: 'na' },
          hasSurveyReceipt: 'yes',
          hasCutoffProof: 'yes',
          hasObjectionReceipt: 'yes',
          hasDrawSlip: 'yes',
          hasRelocationOrder: 'no',
          privateNote: 'Blue folder on top shelf with stamped camp receipt',
        },
      },
    ],
  },
};
