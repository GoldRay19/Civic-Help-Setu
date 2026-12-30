/**
 * @file engine.js
 * @description Pure domain logic for Issue #8351:
 * Industrial-area public hazard reporting, configurable jurisdiction routing,
 * moderation, duplicate linking, RBAC, official advisories, SLA escalation,
 * data minimisation, public projections, and privacy-preserving aggregation.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  ADVISORY_STATUSES,
  AUTHORITY_CATEGORIES,
  DEFAULT_ROUTING_RULES,
  EVIDENCE_SENSITIVITIES,
  INCIDENT_CATEGORIES,
  MODERATION_STATUSES,
  RETENTION_WINDOWS_DAYS,
  ROLES,
  SEED_ADVISORIES,
  SEED_REPORTS,
  SEVERITY_LEVELS,
  STORAGE_KEY,
  VERIFICATION_LABELS,
  getAuthorityMeta,
} from './catalog.js';

const ROLE_PERMISSIONS = Object.freeze({
  public_resident: Object.freeze(['submit_report']),
  moderator: Object.freeze([
    'submit_report',
    'moderate_report',
    'link_duplicate',
    'refer_report',
    'corroborate_report',
    'escalate_report',
    'view_moderation_queue',
    'view_private_intake',
  ]),
  coordinator: Object.freeze([
    'submit_report',
    'moderate_report',
    'link_duplicate',
    'refer_report',
    'corroborate_report',
    'authority_update',
    'publish_advisory',
    'escalate_report',
    'configure_rules',
    'view_moderation_queue',
    'view_private_intake',
  ]),
  authority: Object.freeze([
    'submit_report',
    'refer_report',
    'corroborate_report',
    'authority_update',
    'publish_advisory',
    'escalate_report',
    'view_moderation_queue',
  ]),
});

const EXTRA_PII_PATTERNS = Object.freeze([
  // Indian vehicle licence plates (e.g., MH 12 AB 1234 or GJ01AB1234)
  [/\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi, '[REDACTED_PLATE]'],
  // Named person labels
  [
    /\b((?:my name is)\s+|(?:name|reporter|caller|victim|witness|complainant)\s*[:=-]\s*)[A-Za-z][A-Za-z'-]*(?:\s+[A-Za-z][A-Za-z'-]*){0,2}/gi,
    '$1[REDACTED_NAME]',
  ],
  // OTP / pin / passcode
  [/\b(otp|pin|passcode|password|mpin)\s*[:=-]?\s*[A-Za-z0-9]{3,16}\b/gi, '$1 [REDACTED_SECRET]'],
]);

const PROHIBITED_INSTRUCTION_PATTERNS = Object.freeze([
  /\b(neutrali[sz]e|neutrali[sz]ation\s+(?:with|using|step|procedure|guide|agent|recipe))\b/i,
  /\b(pour|apply|add|mix|spray|douse)\s+(?:bleach|ammonia|baking\s+soda|acid|alkali|lime|caustic|chlorine|solvent)\b/i,
  /\b(enter|re-?enter|go\s+inside|walk\s+into)\s+(?:the\s+)?(?:plant|factory|site|unit|facility)\s+(?:to|and|with)\b/i,
  /\b(shut\s+off|close|open|vent|purge|seal|plug|patch)\s+(?:the\s+)?(?:chemical|gas|ammonia|chlorine|pipeline|tank|cylinder|valve)\b/i,
  /\b(administer|inject)\s+(?:an?\s+)?(?:antidote|atropine|medication\s+dos)/i,
]);

const AUTHORITY_ID_SET = new Set(AUTHORITY_CATEGORIES.map((a) => a.id));
const CATEGORY_ID_SET = new Set(INCIDENT_CATEGORIES.map((c) => c.id));
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'have', 'been',
  'over', 'into', 'across', 'during', 'along', 'around', 'public', 'area',
]);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeIsoTimestamp(value, fallbackIso) {
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return fallbackIso || new Date().toISOString();
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function redactReporterPii(text = '') {
  const plain = sanitizePlainText(text, { max: 2000, multiline: true });
  let out = minimizeForExternal(plain);
  for (const [pattern, replacement] of EXTRA_PII_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function hasProhibitedInstructions(text = '') {
  const value = String(text || '');
  return PROHIBITED_INSTRUCTION_PATTERNS.some((re) => re.test(value));
}

export function validateOfficialSourceUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined || String(rawUrl).trim() === '') {
    return { valid: true, url: '' };
  }
  const safe = safeHttpUrl(String(rawUrl));
  if (!safe) {
    return { valid: false, url: '', reason: 'Source URL must be a valid HTTP(S) URL without credentials.' };
  }
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') {
      return { valid: false, url: '', reason: 'Only HTTPS official source URLs are accepted.' };
    }
    return { valid: true, url: parsed.href };
  } catch {
    return { valid: false, url: '', reason: 'Source URL could not be parsed.' };
  }
}

export function neutralizeCsvCell(value) {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function canPerform(role, action) {
  if (!ROLES.includes(role)) return false;
  const allowed = ROLE_PERMISSIONS[role];
  return Boolean(allowed && allowed.includes(action));
}

export function assertPermission(role, action) {
  if (!canPerform(role, action)) {
    const err = new Error(`Access denied: role "${role}" cannot perform "${action}".`);
    err.code = 'FORBIDDEN';
    throw err;
  }
}

export function createInitialState() {
  return {
    reports: clone(SEED_REPORTS),
    advisories: clone(SEED_ADVISORIES),
    routingRules: clone(DEFAULT_ROUTING_RULES),
    privateContactsById: {},
    nextReportSeq: 106,
    nextAdvisorySeq: 3,
    nextRuleSeq: 1,
  };
}

export function routeReport(reportInput, rules = DEFAULT_ROUTING_RULES) {
  const category = reportInput?.category || 'damaged_infrastructure';
  const jurisdiction = reportInput?.jurisdiction || 'GENERAL';
  const isEstate = Boolean(reportInput?.industrialEstate);
  const candidates = (rules || DEFAULT_ROUTING_RULES).filter((rule) => {
    const catMatch = rule.category === category || rule.category === '*';
    const jurMatch = rule.jurisdiction === jurisdiction || rule.jurisdiction === '*';
    const estateMatch = rule.industrialEstateOnly ? isEstate : true;
    return catMatch && jurMatch && estateMatch;
  });

  candidates.sort((a, b) => {
    const aJurExact = a.jurisdiction === jurisdiction ? 1 : 0;
    const bJurExact = b.jurisdiction === jurisdiction ? 1 : 0;
    if (aJurExact !== bJurExact) return bJurExact - aJurExact;
    const aCatExact = a.category === category ? 1 : 0;
    const bCatExact = b.category === category ? 1 : 0;
    if (aCatExact !== bCatExact) return bCatExact - aCatExact;
    return (b.priority || 0) - (a.priority || 0);
  });

  const matched = candidates[0];
  if (!matched) {
    const catMeta = INCIDENT_CATEGORIES.find((c) => c.id === category);
    return {
      ruleId: 'fallback-default',
      primaryAuthority: 'municipal_works',
      secondaryAuthorities: ['district_disaster_authority'],
      supervisoryAuthority: 'District Magistrate / Collector Office',
      slaHours: catMeta ? catMeta.defaultSlaHours : 24,
      sourceUrl: 'https://www.india.gov.in/',
      sourceRef: 'Fallback civic routing rule',
    };
  }

  return {
    ruleId: matched.id,
    primaryAuthority: matched.primaryAuthority,
    secondaryAuthorities: [...(matched.secondaryAuthorities || [])],
    supervisoryAuthority: matched.supervisoryAuthority || 'District Disaster Management Authority',
    slaHours: Number(matched.slaHours) > 0 ? Number(matched.slaHours) : 24,
    sourceUrl: matched.sourceUrl || 'https://www.india.gov.in/',
    sourceRef: matched.sourceRef || matched.id,
  };
}

export function validateRoutingRule(ruleInput) {
  const errors = [];
  if (!ruleInput || typeof ruleInput !== 'object') {
    return { valid: false, errors: ['Routing rule must be an object.'] };
  }
  if (!ruleInput.jurisdiction || typeof ruleInput.jurisdiction !== 'string') {
    errors.push('Jurisdiction is required.');
  }
  if (ruleInput.category !== '*' && !CATEGORY_ID_SET.has(ruleInput.category)) {
    errors.push(`Unsupported incident category: ${ruleInput.category}`);
  }
  if (!AUTHORITY_ID_SET.has(ruleInput.primaryAuthority)) {
    errors.push(`Unsupported primary authority: ${ruleInput.primaryAuthority}`);
  }
  const sla = Number(ruleInput.slaHours);
  if (!Number.isFinite(sla) || sla < 1 || sla > 720) {
    errors.push('SLA acknowledgement hours must be between 1 and 720.');
  }
  const urlCheck = validateOfficialSourceUrl(ruleInput.sourceUrl);
  if (!urlCheck.valid) {
    errors.push(urlCheck.reason);
  }
  return { valid: errors.length === 0, errors };
}

export function upsertRoutingRule(state, ruleInput, { actorRole }) {
  assertPermission(actorRole, 'configure_rules');
  const check = validateRoutingRule(ruleInput);
  if (!check.valid) {
    throw new Error(check.errors.join(' '));
  }
  const urlCheck = validateOfficialSourceUrl(ruleInput.sourceUrl);
  const existingIdx = state.routingRules.findIndex((r) => ruleInput.id && r.id === ruleInput.id);
  const ruleId =
    existingIdx >= 0
      ? state.routingRules[existingIdx].id
      : sanitizePlainText(ruleInput.id || `rule-custom-${state.nextRuleSeq}`, { max: 60, multiline: false });

  const normalized = {
    id: ruleId,
    jurisdiction: sanitizePlainText(ruleInput.jurisdiction, { max: 40, multiline: false }),
    category: ruleInput.category,
    industrialEstateOnly: Boolean(ruleInput.industrialEstateOnly),
    priority: Number.isFinite(Number(ruleInput.priority)) ? Number(ruleInput.priority) : 120,
    primaryAuthority: ruleInput.primaryAuthority,
    secondaryAuthorities: Array.isArray(ruleInput.secondaryAuthorities)
      ? ruleInput.secondaryAuthorities.filter((id) => AUTHORITY_ID_SET.has(id) && id !== ruleInput.primaryAuthority)
      : [],
    supervisoryAuthority: sanitizePlainText(
      ruleInput.supervisoryAuthority || 'District Magistrate / DDMA',
      { max: 120, multiline: false }
    ),
    slaHours: Number(ruleInput.slaHours),
    sourceUrl: urlCheck.url || 'https://www.india.gov.in/',
    sourceRef: sanitizePlainText(ruleInput.sourceRef || 'Coordinator-configured routing rule', {
      max: 140,
      multiline: false,
    }),
  };

  const nextRules = [...state.routingRules];
  if (existingIdx >= 0) {
    nextRules[existingIdx] = normalized;
  } else {
    nextRules.unshift(normalized);
  }

  return {
    state: {
      ...state,
      routingRules: nextRules,
      nextRuleSeq: existingIdx >= 0 ? state.nextRuleSeq : state.nextRuleSeq + 1,
    },
    rule: normalized,
  };
}

function makeTimelineEvent({ reportId, seq, type, at, actorRole, summary, sourceRef = null }) {
  return {
    id: `TL-${reportId}-${seq}`,
    type,
    at,
    actorRole,
    summary: redactReporterPii(summary),
    sourceRef: sourceRef ? sanitizePlainText(sourceRef, { max: 80, multiline: false }) : null,
  };
}

export function submitReport(state, input, { actorRole = 'public_resident', now } = {}) {
  assertPermission(actorRole, 'submit_report');
  const nowIso = normalizeIsoTimestamp(now);
  const category = CATEGORY_ID_SET.has(input?.category) ? input.category : null;
  if (!category) throw new Error('Please choose a valid incident category.');

  const zone = sanitizePlainText(input?.zone || '', { max: 140, multiline: false });
  if (zone.length < 3) throw new Error('Please provide a public area or landmark (at least 3 characters).');

  const rawDesc = String(input?.description || '');
  if (rawDesc.trim().length < 10) {
    throw new Error('Please describe the public observation in at least 10 characters.');
  }
  if (hasProhibitedInstructions(rawDesc)) {
    throw new Error(
      'Submissions must not include chemical-handling, neutralisation, or site-entry instructions. Call 112 for emergencies.'
    );
  }

  const description = redactReporterPii(rawDesc);
  const jurisdiction = sanitizePlainText(input?.jurisdiction || 'GENERAL', { max: 40, multiline: false });
  const severity = SEVERITY_LEVELS.includes(input?.severity) ? input.severity : 'moderate';
  const industrialEstate = Boolean(input?.industrialEstate);
  const observedAt = normalizeIsoTimestamp(input?.observedAt, nowIso);
  const routing = routeReport({ category, jurisdiction, industrialEstate }, state.routingRules);
  const reportId = `RPT-8351-${state.nextReportSeq}`;

  const evidence = [];
  if (Array.isArray(input?.evidence)) {
    input.evidence.forEach((item, index) => {
      const label = sanitizePlainText(item?.label || '', { max: 180, multiline: false });
      if (!label) return;
      const sensitivity = EVIDENCE_SENSITIVITIES.includes(item?.sensitivity)
        ? item.sensitivity
        : 'sensitive_redacted';
      const retentionDays = RETENTION_WINDOWS_DAYS.includes(Number(item?.retentionDays))
        ? Number(item.retentionDays)
        : sensitivity === 'public_safe'
          ? 90
          : 30;
      evidence.push({
        id: `EV-${state.nextReportSeq}-${index + 1}`,
        label: sensitivity === 'public_safe' ? redactReporterPii(label) : label,
        sensitivity,
        retentionDays,
      });
    });
  }

  const anonymous = input?.anonymous !== false;
  const rawContact = anonymous ? '' : sanitizePlainText(input?.reporterContact || '', { max: 160, multiline: false });
  const privateContactsById = { ...state.privateContactsById };
  if (rawContact) {
    privateContactsById[reportId] = {
      contact: rawContact,
      recordedAt: nowIso,
      retentionDays: 30,
    };
  }

  const newReport = {
    id: reportId,
    category,
    jurisdiction,
    zone: redactReporterPii(zone),
    industrialEstate,
    observedAt,
    submittedAt: nowIso,
    severity,
    description,
    moderationStatus: 'pending_review',
    moderationNote: '',
    verificationLabel: 'unverified',
    assignedRuleId: routing.ruleId,
    primaryAuthority: routing.primaryAuthority,
    secondaryAuthorities: routing.secondaryAuthorities,
    supervisoryAuthority: routing.supervisoryAuthority,
    slaHours: routing.slaHours,
    referredAt: null,
    referredSourceRef: null,
    acknowledgedAt: null,
    escalatedAt: null,
    escalationSourceRef: null,
    duplicateOfId: null,
    duplicateCount: 0,
    evidence,
    timeline: [
      makeTimelineEvent({
        reportId,
        seq: 1,
        type: 'submitted',
        at: nowIso,
        actorRole: 'public_resident',
        summary: `Report submitted for moderation review (suggested authority: ${getAuthorityMeta(routing.primaryAuthority).shortCode}, rule: ${routing.ruleId}).`,
      }),
    ],
  };

  return {
    state: {
      ...state,
      reports: [newReport, ...state.reports],
      privateContactsById,
      nextReportSeq: state.nextReportSeq + 1,
    },
    report: getPublicReportView(newReport),
  };
}

function recalculateDuplicateCounts(reports) {
  const counts = new Map();
  for (const r of reports) {
    if (r.duplicateOfId) {
      counts.set(r.duplicateOfId, (counts.get(r.duplicateOfId) || 0) + 1);
    }
  }
  return reports.map((r) => ({
    ...r,
    duplicateCount: counts.get(r.id) || 0,
  }));
}

export function moderateReport(state, { reportId, decision, note = '', actorRole, now }) {
  assertPermission(actorRole, 'moderate_report');
  if (!MODERATION_STATUSES.includes(decision) || decision === 'pending_review') {
    throw new Error(`Invalid moderation decision: ${decision}`);
  }
  const idx = state.reports.findIndex((r) => r.id === reportId);
  if (idx < 0) throw new Error(`Report not found: ${reportId}`);
  const nowIso = normalizeIsoTimestamp(now);
  const current = state.reports[idx];
  const cleanNote = redactReporterPii(note || `Moderation status set to ${decision}.`);

  const updated = {
    ...current,
    moderationStatus: decision,
    moderationNote: cleanNote,
    timeline: [
      ...current.timeline,
      makeTimelineEvent({
        reportId,
        seq: current.timeline.length + 1,
        type: 'moderated',
        at: nowIso,
        actorRole,
        summary: `Moderation decision: ${decision}. ${cleanNote}`,
      }),
    ],
  };

  const reports = [...state.reports];
  reports[idx] = updated;
  return { state: { ...state, reports }, report: getPublicReportView(updated) };
}

function tokenize(text = '') {
  return new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
  );
}

export function findDuplicateCandidates(targetReport, reports = [], { windowHours = 72, minScore = 0.35 } = {}) {
  if (!targetReport) return [];
  const targetMs = new Date(targetReport.observedAt || targetReport.submittedAt).getTime();
  const targetTokens = tokenize(`${targetReport.zone} ${targetReport.description}`);

  return reports
    .filter((candidate) => candidate.id !== targetReport.id && candidate.moderationStatus !== 'rejected')
    .map((candidate) => {
      const sameCategory = candidate.category === targetReport.category;
      const sameJurisdiction = candidate.jurisdiction === targetReport.jurisdiction;
      const sameZone = candidate.zone.toLowerCase().trim() === targetReport.zone.toLowerCase().trim();
      const candMs = new Date(candidate.observedAt || candidate.submittedAt).getTime();
      const diffHours =
        Number.isFinite(targetMs) && Number.isFinite(candMs)
          ? Math.abs(targetMs - candMs) / 3_600_000
          : 999;
      const withinWindow = diffHours <= windowHours;

      const candTokens = tokenize(`${candidate.zone} ${candidate.description}`);
      let overlap = 0;
      for (const token of targetTokens) {
        if (candTokens.has(token)) overlap += 1;
      }
      const union = new Set([...targetTokens, ...candTokens]).size || 1;
      const jaccard = overlap / union;

      const score =
        (sameCategory ? 0.35 : 0) +
        (sameJurisdiction ? 0.15 : 0) +
        (sameZone ? 0.25 : 0) +
        (withinWindow ? 0.15 : 0) +
        jaccard * 0.4;

      const canonicalId = candidate.duplicateOfId || candidate.id;
      return {
        reportId: candidate.id,
        canonicalId,
        zone: candidate.zone,
        category: candidate.category,
        observedAt: candidate.observedAt,
        score: Math.min(1, Number(score.toFixed(2))),
        reasons: [
          sameCategory ? 'same category' : null,
          sameZone ? 'same zone' : null,
          withinWindow ? `within ${windowHours}h` : null,
          jaccard >= 0.2 ? 'matching description terms' : null,
        ].filter(Boolean),
      };
    })
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score);
}

export function linkDuplicate(state, { duplicateId, primaryId, reason = '', actorRole, now }) {
  assertPermission(actorRole, 'link_duplicate');
  if (!duplicateId || !primaryId) throw new Error('Both duplicateId and primaryId are required.');
  if (duplicateId === primaryId) throw new Error('A report cannot be linked as a duplicate of itself.');

  const dup = state.reports.find((r) => r.id === duplicateId);
  const target = state.reports.find((r) => r.id === primaryId);
  if (!dup) throw new Error(`Duplicate report not found: ${duplicateId}`);
  if (!target) throw new Error(`Primary report not found: ${primaryId}`);
  if (target.moderationStatus === 'rejected') {
    throw new Error('Cannot link a report to a rejected target report.');
  }

  // Resolve to canonical root to prevent multi-hop chains and cycles.
  const visited = new Set([duplicateId]);
  let canonical = target;
  while (canonical.duplicateOfId) {
    if (visited.has(canonical.duplicateOfId)) {
      throw new Error('Duplicate link rejected: circular reference detected.');
    }
    visited.add(canonical.id);
    const parent = state.reports.find((r) => r.id === canonical.duplicateOfId);
    if (!parent) break;
    canonical = parent;
  }

  if (canonical.id === duplicateId) {
    throw new Error('Duplicate link rejected: circular reference detected.');
  }

  const nowIso = normalizeIsoTimestamp(now);
  const cleanReason = redactReporterPii(reason || `Linked to primary report ${canonical.id}.`);

  const updatedReports = state.reports.map((r) => {
    // Reparent any reports previously pointing to duplicateId so chains stay flat.
    if (r.duplicateOfId === duplicateId) {
      return {
        ...r,
        duplicateOfId: canonical.id,
        timeline: [
          ...r.timeline,
          makeTimelineEvent({
            reportId: r.id,
            seq: r.timeline.length + 1,
            type: 'duplicate_linked',
            at: nowIso,
            actorRole,
            summary: `Re-linked to canonical primary report ${canonical.id}.`,
            sourceRef: canonical.id,
          }),
        ],
      };
    }
    if (r.id === duplicateId) {
      return {
        ...r,
        duplicateOfId: canonical.id,
        verificationLabel:
          r.verificationLabel === 'unverified' ? 'community_corroborated' : r.verificationLabel,
        timeline: [
          ...r.timeline,
          makeTimelineEvent({
            reportId: r.id,
            seq: r.timeline.length + 1,
            type: 'duplicate_linked',
            at: nowIso,
            actorRole,
            summary: cleanReason,
            sourceRef: canonical.id,
          }),
        ],
      };
    }
    if (r.id === canonical.id) {
      return {
        ...r,
        verificationLabel:
          r.verificationLabel === 'unverified' ? 'community_corroborated' : r.verificationLabel,
        timeline: [
          ...r.timeline,
          makeTimelineEvent({
            reportId: r.id,
            seq: r.timeline.length + 1,
            type: 'duplicate_linked',
            at: nowIso,
            actorRole,
            summary: `Corroborating report ${duplicateId} linked as duplicate.`,
            sourceRef: duplicateId,
          }),
        ],
      };
    }
    return r;
  });

  const recounted = recalculateDuplicateCounts(updatedReports);
  return {
    state: { ...state, reports: recounted },
    canonicalId: canonical.id,
  };
}

export function unlinkDuplicate(state, { duplicateId, reason = '', actorRole, now }) {
  assertPermission(actorRole, 'link_duplicate');
  const dup = state.reports.find((r) => r.id === duplicateId);
  if (!dup) throw new Error(`Report not found: ${duplicateId}`);
  if (!dup.duplicateOfId) throw new Error(`Report ${duplicateId} is not currently linked as a duplicate.`);

  const oldPrimary = dup.duplicateOfId;
  const nowIso = normalizeIsoTimestamp(now);
  const cleanReason = redactReporterPii(reason || `Unlinked from ${oldPrimary}.`);

  const updated = state.reports.map((r) => {
    if (r.id === duplicateId) {
      return {
        ...r,
        duplicateOfId: null,
        timeline: [
          ...r.timeline,
          makeTimelineEvent({
            reportId: r.id,
            seq: r.timeline.length + 1,
            type: 'duplicate_unlinked',
            at: nowIso,
            actorRole,
            summary: cleanReason,
            sourceRef: oldPrimary,
          }),
        ],
      };
    }
    return r;
  });

  return { state: { ...state, reports: recalculateDuplicateCounts(updated) } };
}

export function referReport(state, { reportId, authorityCategory, sourceReference, note = '', actorRole, now }) {
  assertPermission(actorRole, 'refer_report');
  const idx = state.reports.findIndex((r) => r.id === reportId);
  if (idx < 0) throw new Error(`Report not found: ${reportId}`);
  const current = state.reports[idx];
  if (current.moderationStatus === 'rejected') {
    throw new Error('Rejected reports cannot be referred to an authority.');
  }
  const targetAuthority = authorityCategory || current.primaryAuthority;
  if (!AUTHORITY_ID_SET.has(targetAuthority)) {
    throw new Error(`Unsupported authority category: ${targetAuthority}`);
  }
  const cleanRef = sanitizePlainText(sourceReference || '', { max: 80, multiline: false });
  if (cleanRef.length < 3) {
    throw new Error('A source/referral reference is required to retain audit traceability.');
  }
  const nowIso = normalizeIsoTimestamp(now);
  const authMeta = getAuthorityMeta(targetAuthority);
  const cleanNote = redactReporterPii(note || `Referred to ${authMeta.name}.`);

  const updated = {
    ...current,
    primaryAuthority: targetAuthority,
    referredAt: nowIso,
    referredSourceRef: cleanRef,
    timeline: [
      ...current.timeline,
      makeTimelineEvent({
        reportId,
        seq: current.timeline.length + 1,
        type: 'referred',
        at: nowIso,
        actorRole,
        summary: `Referred to ${authMeta.name} (${current.slaHours}h acknowledgement SLA). ${cleanNote}`,
        sourceRef: cleanRef,
      }),
    ],
  };

  const reports = [...state.reports];
  reports[idx] = updated;
  return { state: { ...state, reports }, report: getPublicReportView(updated) };
}

const AUTHORITY_ONLY_LABELS = new Set([
  'authority_acknowledged',
  'inspection_pending',
  'inspection_verified',
  'resolved',
]);

export function updateVerification(state, { reportId, verificationLabel, sourceReference, note = '', actorRole, now }) {
  if (!VERIFICATION_LABELS.includes(verificationLabel)) {
    throw new Error(`Invalid verification label: ${verificationLabel}`);
  }
  const needsAuthorityPerm = AUTHORITY_ONLY_LABELS.has(verificationLabel);
  assertPermission(actorRole, needsAuthorityPerm ? 'authority_update' : 'corroborate_report');

  const cleanRef = sanitizePlainText(sourceReference || '', { max: 80, multiline: false });
  if (needsAuthorityPerm && cleanRef.length < 3) {
    throw new Error('Authority status updates require a valid source reference.');
  }

  const idx = state.reports.findIndex((r) => r.id === reportId);
  if (idx < 0) throw new Error(`Report not found: ${reportId}`);
  const current = state.reports[idx];
  const nowIso = normalizeIsoTimestamp(now);
  const cleanNote = redactReporterPii(note || `Verification status updated to ${verificationLabel}.`);

  const updated = {
    ...current,
    verificationLabel,
    acknowledgedAt:
      needsAuthorityPerm && !current.acknowledgedAt ? nowIso : current.acknowledgedAt,
    timeline: [
      ...current.timeline,
      makeTimelineEvent({
        reportId,
        seq: current.timeline.length + 1,
        type: verificationLabel === 'resolved' ? 'resolved' : 'acknowledged',
        at: nowIso,
        actorRole,
        summary: cleanNote,
        sourceRef: cleanRef || null,
      }),
    ],
  };

  const reports = [...state.reports];
  reports[idx] = updated;
  return { state: { ...state, reports }, report: getPublicReportView(updated) };
}

export function evaluateEscalation(report, nowIso = new Date().toISOString()) {
  if (!report) return { status: 'unknown', deadlineAt: null, hoursOverdue: 0, hoursRemaining: null };
  if (report.verificationLabel === 'resolved') {
    return { status: 'resolved', deadlineAt: null, hoursOverdue: 0, hoursRemaining: null };
  }
  if (report.escalatedAt) {
    return { status: 'escalated', deadlineAt: null, hoursOverdue: 0, hoursRemaining: null };
  }
  if (report.acknowledgedAt) {
    return { status: 'acknowledged', deadlineAt: null, hoursOverdue: 0, hoursRemaining: null };
  }
  if (!report.referredAt) {
    return { status: 'not_referred', deadlineAt: null, hoursOverdue: 0, hoursRemaining: null };
  }
  const refMs = new Date(report.referredAt).getTime();
  const nowMs = new Date(nowIso).getTime();
  const slaMs = (Number(report.slaHours) || 24) * 3_600_000;
  const deadlineMs = refMs + slaMs;
  const diffHours = (deadlineMs - nowMs) / 3_600_000;
  const deadlineAt = new Date(deadlineMs).toISOString();

  if (diffHours <= 0) {
    return {
      status: 'overdue',
      deadlineAt,
      hoursOverdue: Math.round(Math.abs(diffHours) * 10) / 10,
      hoursRemaining: 0,
    };
  }
  if (diffHours <= Math.max(2, (Number(report.slaHours) || 24) * 0.25)) {
    return {
      status: 'at_risk',
      deadlineAt,
      hoursOverdue: 0,
      hoursRemaining: Math.round(diffHours * 10) / 10,
    };
  }
  return {
    status: 'on_track',
    deadlineAt,
    hoursOverdue: 0,
    hoursRemaining: Math.round(diffHours * 10) / 10,
  };
}

export function escalateReport(state, { reportId, supervisoryAuthority, sourceReference, reason = '', actorRole, now }) {
  assertPermission(actorRole, 'escalate_report');
  const idx = state.reports.findIndex((r) => r.id === reportId);
  if (idx < 0) throw new Error(`Report not found: ${reportId}`);
  const current = state.reports[idx];
  const cleanRef = sanitizePlainText(sourceReference || '', { max: 80, multiline: false });
  if (cleanRef.length < 3) {
    throw new Error('Escalation requires a tracking / escalation source reference.');
  }
  const nowIso = normalizeIsoTimestamp(now);
  const targetSupervisor = sanitizePlainText(
    supervisoryAuthority || current.supervisoryAuthority || 'District Disaster Management Authority',
    { max: 140, multiline: false }
  );
  const cleanReason = redactReporterPii(
    reason || `Unacknowledged beyond ${current.slaHours}h SLA; escalated to ${targetSupervisor}.`
  );

  const updated = {
    ...current,
    supervisoryAuthority: targetSupervisor,
    escalatedAt: nowIso,
    escalationSourceRef: cleanRef,
    timeline: [
      ...current.timeline,
      makeTimelineEvent({
        reportId,
        seq: current.timeline.length + 1,
        type: 'escalated',
        at: nowIso,
        actorRole,
        summary: cleanReason,
        sourceRef: cleanRef,
      }),
    ],
  };

  const reports = [...state.reports];
  reports[idx] = updated;
  return { state: { ...state, reports }, report: getPublicReportView(updated) };
}

export function publishAdvisory(state, input, { actorRole, now }) {
  assertPermission(actorRole, 'publish_advisory');
  const nowIso = normalizeIsoTimestamp(now);
  const title = sanitizePlainText(input?.title || '', { max: 160, multiline: false });
  if (title.length < 6) throw new Error('Advisory title must be at least 6 characters.');

  const summary = sanitizePlainText(input?.summary || '', { max: 1500, multiline: true });
  if (summary.length < 15) throw new Error('Advisory summary must be at least 15 characters.');
  if (hasProhibitedInstructions(summary) || hasProhibitedInstructions(title)) {
    throw new Error(
      'Advisories must exclude chemical-handling, neutralisation, or site-entry instructions.'
    );
  }

  const sourceAuthority = sanitizePlainText(input?.sourceAuthority || '', { max: 160, multiline: false });
  const sourceReference = sanitizePlainText(input?.sourceReference || '', { max: 80, multiline: false });
  if (sourceAuthority.length < 3) throw new Error('Official source authority attribution is required.');
  if (sourceReference.length < 3) throw new Error('Official source reference number is required.');

  const urlCheck = validateOfficialSourceUrl(input?.sourceUrl);
  if (!urlCheck.valid) throw new Error(urlCheck.reason);

  const effectiveFrom = sanitizePlainText(input?.effectiveFrom || '', { max: 10, multiline: false });
  if (!isValidIsoDate(effectiveFrom)) {
    throw new Error('Valid effective-from date (YYYY-MM-DD) is required.');
  }
  const effectiveUntilRaw = sanitizePlainText(input?.effectiveUntil || '', { max: 10, multiline: false });
  if (effectiveUntilRaw && (!isValidIsoDate(effectiveUntilRaw) || effectiveUntilRaw < effectiveFrom)) {
    throw new Error('Effective-until date must be a valid YYYY-MM-DD on or after effective-from.');
  }

  const linkedReportIds = Array.isArray(input?.linkedReportIds)
    ? input.linkedReportIds.filter((id) => state.reports.some((r) => r.id === id))
    : [];

  const advisory = {
    id: `ADV-8351-${String(state.nextAdvisorySeq).padStart(2, '0')}`,
    kind: input?.kind === 'inspection_update' ? 'inspection_update' : 'advisory',
    title: redactReporterPii(title),
    category: CATEGORY_ID_SET.has(input?.category) ? input.category : 'smoke_emissions',
    jurisdiction: sanitizePlainText(input?.jurisdiction || 'GENERAL', { max: 40, multiline: false }),
    zone: redactReporterPii(input?.zone || 'District-wide'),
    status: ADVISORY_STATUSES.includes(input?.status) ? input.status : 'active',
    sourceAuthority,
    sourceReference,
    sourceUrl: urlCheck.url,
    effectiveFrom,
    effectiveUntil: effectiveUntilRaw || '',
    issuedAt: nowIso,
    summary: redactReporterPii(summary),
    linkedReportIds,
  };

  const reports = state.reports.map((r) => {
    if (!linkedReportIds.includes(r.id)) return r;
    return {
      ...r,
      acknowledgedAt: r.acknowledgedAt || nowIso,
      timeline: [
        ...r.timeline,
        makeTimelineEvent({
          reportId: r.id,
          seq: r.timeline.length + 1,
          type: advisory.kind === 'inspection_update' ? 'inspection_update' : 'advisory_published',
          at: nowIso,
          actorRole,
          summary: `${advisory.kind === 'inspection_update' ? 'Inspection update' : 'Official advisory'} published by ${sourceAuthority}: ${advisory.title} (effective ${effectiveFrom}${advisory.effectiveUntil ? ` to ${advisory.effectiveUntil}` : ''}).`,
          sourceRef: sourceReference,
        }),
      ],
    };
  });

  return {
    state: {
      ...state,
      advisories: [advisory, ...state.advisories],
      reports,
      nextAdvisorySeq: state.nextAdvisorySeq + 1,
    },
    advisory,
  };
}

/**
 * Produces a strictly minimised public projection of a report.
 * Always omits reporter contact fields and non-public_safe evidence payloads.
 */
export function getPublicReportView(report) {
  if (!report) return null;
  const publicEvidence = [];
  let omittedSensitiveEvidenceCount = 0;

  for (const item of report.evidence || []) {
    if (item && item.sensitivity === 'public_safe') {
      publicEvidence.push({
        id: item.id,
        label: redactReporterPii(item.label),
        sensitivity: 'public_safe',
        retentionDays: item.retentionDays,
      });
    } else {
      omittedSensitiveEvidenceCount += 1;
    }
  }

  return {
    id: report.id,
    category: report.category,
    jurisdiction: report.jurisdiction,
    zone: redactReporterPii(report.zone),
    industrialEstate: Boolean(report.industrialEstate),
    observedAt: report.observedAt,
    submittedAt: report.submittedAt,
    severity: report.severity,
    description: redactReporterPii(report.description),
    moderationStatus: report.moderationStatus,
    verificationLabel: report.verificationLabel,
    assignedRuleId: report.assignedRuleId,
    primaryAuthority: report.primaryAuthority,
    secondaryAuthorities: [...(report.secondaryAuthorities || [])],
    supervisoryAuthority: report.supervisoryAuthority,
    slaHours: report.slaHours,
    referredAt: report.referredAt,
    referredSourceRef: report.referredSourceRef,
    acknowledgedAt: report.acknowledgedAt,
    escalatedAt: report.escalatedAt,
    escalationSourceRef: report.escalationSourceRef,
    duplicateOfId: report.duplicateOfId,
    duplicateCount: report.duplicateCount || 0,
    evidence: publicEvidence,
    omittedSensitiveEvidenceCount,
    timeline: (report.timeline || []).map((entry) => ({
      id: entry.id,
      type: entry.type,
      at: entry.at,
      actorRole: entry.actorRole,
      summary: redactReporterPii(entry.summary),
      sourceRef: entry.sourceRef || null,
    })),
  };
}

export function getPublicReports(state, { includeAllModeration = false, actorRole = 'public_resident' } = {}) {
  const allowAll = includeAllModeration && canPerform(actorRole, 'view_moderation_queue');
  return state.reports
    .filter((r) => allowAll || r.moderationStatus === 'approved_public')
    .map(getPublicReportView);
}

function suppressBuckets(countsMap, threshold) {
  return [...countsMap.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key, rawCount]) => {
      const suppressed = rawCount > 0 && rawCount < threshold;
      return {
        key,
        count: suppressed ? null : rawCount,
        display: suppressed ? `<${threshold}` : String(rawCount),
        suppressed,
      };
    });
}

function toIsoWeekKey(isoString) {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'unknown';
  return d.toISOString().slice(0, 10);
}

/**
 * Computes privacy-preserving aggregate summaries with k-anonymity small-cell suppression.
 * Never returns reporter contact data, names, IDs, or individual evidence payloads.
 */
export function computeAggregateSummary(state, { now = new Date().toISOString(), suppressionThreshold = 3 } = {}) {
  const k = Math.max(1, Number(suppressionThreshold) || 3);
  const approved = state.reports.filter((r) => r.moderationStatus === 'approved_public');

  const byCategory = new Map();
  const byZone = new Map();
  const byAuthority = new Map();
  const byVerification = new Map();
  const byEscalation = new Map();
  const byDay = new Map();

  let unacknowledgedOverdue = 0;
  let escalatedCount = 0;
  let duplicateLinkedCount = 0;

  for (const r of approved) {
    byCategory.set(r.category, (byCategory.get(r.category) || 0) + 1);
    byZone.set(r.zone, (byZone.get(r.zone) || 0) + 1);
    byAuthority.set(r.primaryAuthority, (byAuthority.get(r.primaryAuthority) || 0) + 1);
    byVerification.set(r.verificationLabel, (byVerification.get(r.verificationLabel) || 0) + 1);

    const esc = evaluateEscalation(r, now);
    byEscalation.set(esc.status, (byEscalation.get(esc.status) || 0) + 1);
    if (esc.status === 'overdue') unacknowledgedOverdue += 1;
    if (esc.status === 'escalated') escalatedCount += 1;
    if (r.duplicateOfId) duplicateLinkedCount += 1;

    const dayKey = toIsoWeekKey(r.submittedAt);
    byDay.set(dayKey, (byDay.get(dayKey) || 0) + 1);
  }

  const activeAdvisories = state.advisories.filter(
    (a) => a.status === 'active' || a.status === 'updated'
  ).length;

  return {
    generatedAt: normalizeIsoTimestamp(now),
    suppressionThreshold: k,
    totals: {
      approvedReports: approved.length,
      pendingModerationCount: state.reports.filter((r) => r.moderationStatus === 'pending_review').length,
      duplicateLinkedCount,
      unacknowledgedOverdue,
      escalatedCount,
      activeAdvisories,
    },
    byCategory: suppressBuckets(byCategory, k),
    byZone: suppressBuckets(byZone, k),
    byAuthority: suppressBuckets(byAuthority, k),
    byVerification: suppressBuckets(byVerification, k),
    byEscalation: suppressBuckets(byEscalation, k),
    byDate: suppressBuckets(byDay, k),
  };
}

export function buildMinimizedSummaryCsv(summary) {
  const rows = [['Dimension', 'Group', 'CountOrSuppressed', 'Suppressed']];
  const push = (dimension, items) => {
    for (const item of items) {
      rows.push([dimension, item.key, item.display, item.suppressed ? 'yes' : 'no']);
    }
  };
  push('category', summary.byCategory);
  push('zone', summary.byZone);
  push('authority', summary.byAuthority);
  push('verification', summary.byVerification);
  push('escalation', summary.byEscalation);
  return rows.map((row) => row.map(neutralizeCsvCell).join(',')).join('\n');
}

export function loadWorkspaceState(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage) return { state: createInitialState(), persisted: false };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { state: createInitialState(), persisted: false };
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.reports) || !Array.isArray(parsed.advisories)) {
      return { state: createInitialState(), persisted: false };
    }
    return {
      state: {
        reports: parsed.reports,
        advisories: parsed.advisories,
        routingRules: Array.isArray(parsed.routingRules) && parsed.routingRules.length
          ? parsed.routingRules
          : clone(DEFAULT_ROUTING_RULES),
        privateContactsById: {}, // Never reload reporter contact PII from browser storage
        nextReportSeq: Number(parsed.nextReportSeq) || 200,
        nextAdvisorySeq: Number(parsed.nextAdvisorySeq) || 10,
        nextRuleSeq: Number(parsed.nextRuleSeq) || 1,
      },
      persisted: true,
    };
  } catch {
    return { state: createInitialState(), persisted: false };
  }
}

export function saveWorkspaceState(state, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage) return false;
  try {
    // Strip reporter private contact records and non-public evidence labels before local storage.
    const minimized = {
      reports: state.reports.map((report) => ({
        ...report,
        evidence: (report.evidence || []).map((item) =>
          item.sensitivity === 'public_safe'
            ? item
            : { id: item.id, label: '[Sensitive evidence withheld from local storage]', sensitivity: item.sensitivity, retentionDays: item.retentionDays }
        ),
      })),
      advisories: state.advisories,
      routingRules: state.routingRules,
      nextReportSeq: state.nextReportSeq,
      nextAdvisorySeq: state.nextAdvisorySeq,
      nextRuleSeq: state.nextRuleSeq,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(minimized));
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceState(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
