/**
 * @file engine.js
 * @description Reusable, pure, deterministic Cross-State Civic Service
 * Eligibility Rules and Jurisdiction Engine (#7339).
 *
 * Reuses core declarative engine primitives from:
 *  - src/services/versionedEligibilityPolicyService.js
 *    (validateRuleSet, evaluate, detectConflicts)
 *  - src/data/jurisdictions.js (INDIAN_STATES_AND_UTS)
 *
 * Design guarantees:
 *  - Pure & deterministic: no network calls, no hidden clock access (`asOfDate`
 *    is always explicit or defaults to `catalog.meta.referenceDate`).
 *  - Strict provenance: every criterion, fee, deadline, authority, portal link,
 *    and evidence item links back to its official source record.
 *  - Transparency: expired, not-yet-effective, stale, conflicting, missing, and
 *    unavailable values are explicitly surfaced — never guessed or hidden.
 *  - Advisory only: `requiresHumanDecision: true`, `advisoryOnly: true`,
 *    `liveIntegration: false`.
 */

import {
  detectConflicts,
  evaluate as evaluateCoreRuleSet,
  validateRuleSet,
} from '../../services/versionedEligibilityPolicyService.js';
import { CATALOG_META, DEFAULT_CATALOG } from './catalog.js';
import { SAFEGUARD_NOTICES, detectSensitiveData, redactText } from './privacy.js';
import {
  INDIAN_STATES_AND_UTS,
  LAYER_PRECEDENCE,
  LAYER_SCOPE_LABELS,
  isOfficialUrl,
  isValidIsoDate,
  validateApplicantInput,
  validateRuleLayer,
  validateSourceRecord,
} from './schema.js';

const DAY_MS = 86400000;

export const STATUS_LABELS = Object.freeze({
  verified: { code: '[VERIFIED]', label: 'Verified Official Source', tone: 'ok' },
  stale: { code: '[STALE]', label: 'Needs Re-Verification (>180d)', tone: 'warn' },
  expired: { code: '[EXPIRED]', label: 'Expired / Superseded', tone: 'danger' },
  not_yet_effective: { code: '[UPCOMING]', label: 'Not Yet Effective', tone: 'muted' },
  conflicting: { code: '[CONFLICT]', label: 'Conflicting Official Sources', tone: 'warn' },
  missing: { code: '[MISSING]', label: 'Not Published / Missing', tone: 'muted' },
  unavailable: { code: '[UNAVAILABLE]', label: 'Not Locally Indexed', tone: 'muted' },
});

export const OUTCOME_META = Object.freeze({
  meets_criteria: {
    label: 'Appears to Meet Published Criteria (Advisory)',
    tone: 'ok',
    summary:
      'Based on your answers and the active rule layers below, you appear to meet the checked criteria. Final eligibility is determined solely by the official authority.',
  },
  does_not_meet_criteria: {
    label: 'Does Not Meet One or More Active Criteria (Advisory)',
    tone: 'warn',
    summary:
      'Based on your answers, at least one active eligibility condition is not met. Review the criterion trace and official appeal/escalation path below.',
  },
  needs_information: {
    label: 'More Information Needed',
    tone: 'muted',
    summary:
      'One or more required answers are missing or unconfirmed. Civic Help Setu does not treat missing information as a failure.',
  },
  not_in_effect: {
    label: 'No Active Rules in Effect on Selected Date',
    tone: 'muted',
    summary:
      'None of the indexed rule layers for this service and jurisdiction are active on the selected effective date.',
  },
  conflicting_rules: {
    label: 'Conflicting Active Rules Detected',
    tone: 'warn',
    summary:
      'Two or more active eligibility rules contradict each other. Civic Help Setu does not silently choose a winner; verify directly with the official authority.',
  },
  jurisdiction_unresolved: {
    label: 'Jurisdiction Could Not Be Resolved',
    tone: 'danger',
    summary:
      'The selected state, district, or municipality is unrecognised or incomplete. Rules from another jurisdiction will never be applied silently.',
  },
  unavailable: {
    label: 'Service or Rules Unavailable',
    tone: 'danger',
    summary:
      'No valid rule catalog entry could be loaded for the requested service.',
  },
});

function sameText(a, b) {
  return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
}

export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / DAY_MS);
}

/**
 * Evaluates a source record's freshness and effective window against `asOfDate`.
 */
export function evaluateSourceFreshness(
  source,
  asOfDate = CATALOG_META.referenceDate,
  staleThresholdDays = CATALOG_META.staleThresholdDays
) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'unavailable',
      badge: STATUS_LABELS.unavailable,
      ageDays: null,
      isStale: false,
      isExpired: false,
      isOfficial: false,
      lastVerifiedAt: null,
      note: 'Source record unavailable.',
    };
  }

  const isOfficial = isOfficialUrl(source.url);
  const ageDays = daysBetweenIso(source.lastVerifiedAt, asOfDate);
  let effectiveStatus = source.status || 'missing';

  if (
    isValidIsoDate(source.effectiveFrom) &&
    isValidIsoDate(asOfDate) &&
    asOfDate < source.effectiveFrom
  ) {
    effectiveStatus = 'not_yet_effective';
  } else if (
    isValidIsoDate(source.effectiveTo) &&
    isValidIsoDate(asOfDate) &&
    asOfDate >= source.effectiveTo
  ) {
    effectiveStatus = 'expired';
  } else if (
    effectiveStatus === 'verified' &&
    (ageDays === null || ageDays > staleThresholdDays)
  ) {
    effectiveStatus = 'stale';
  }

  const badge = STATUS_LABELS[effectiveStatus] || STATUS_LABELS.missing;
  return {
    effectiveStatus,
    badge,
    ageDays,
    isStale: effectiveStatus === 'stale',
    isExpired: effectiveStatus === 'expired',
    isOfficial,
    lastVerifiedAt: source.lastVerifiedAt || null,
    note: source.note || '',
  };
}

/**
 * Resolves a user's jurisdiction input into a validated scope chain.
 * Never falls back silently to an unrelated state/district.
 */
export function resolveJurisdictionPath(input = {}) {
  const state = typeof input.state === 'string' ? input.state.trim() : '';
  const district = typeof input.district === 'string' ? input.district.trim() : '';
  const municipality = typeof input.municipality === 'string' ? input.municipality.trim() : '';

  if (!state) {
    return {
      resolved: true,
      level: 'national',
      state: '',
      district: '',
      municipality: '',
      label: 'National (All-India — no state selected)',
      warning:
        'Only national baseline rules are shown. Select a State/UT, District, and Municipality for localized routing.',
    };
  }

  const canonicalState = INDIAN_STATES_AND_UTS.find((s) => sameText(s, state));
  if (!canonicalState) {
    return {
      resolved: false,
      level: 'unresolved',
      state,
      district,
      municipality,
      label: `Unrecognised jurisdiction: ${state}`,
      error: `"${state}" is not a recognised Indian State or Union Territory.`,
    };
  }

  if (municipality && !district) {
    return {
      resolved: false,
      level: 'unresolved',
      state: canonicalState,
      district: '',
      municipality,
      label: `${municipality}, ${canonicalState} (missing district)`,
      error: 'Select a District when specifying a Municipality / Local Body.',
    };
  }

  if (municipality && district) {
    return {
      resolved: true,
      level: 'municipality',
      state: canonicalState,
      district,
      municipality,
      label: `${municipality}, ${district}, ${canonicalState}`,
      warning: null,
    };
  }

  if (district) {
    return {
      resolved: true,
      level: 'district',
      state: canonicalState,
      district,
      municipality: '',
      label: `${district}, ${canonicalState}`,
      warning: null,
    };
  }

  return {
    resolved: true,
    level: 'state',
    state: canonicalState,
    district: '',
    municipality: '',
    label: `${canonicalState} (State / UT)`,
    warning: null,
  };
}

/**
 * Checks whether a single layer applies geographically / categorically.
 */
export function layerMatchesContext(layer, jurisdiction, applicantCategory) {
  if (!layer) return false;
  if (layer.scope === 'national') return true;
  if (layer.scope === 'applicant_category') {
    return (
      Boolean(applicantCategory) &&
      sameText(layer.applicantCategory, applicantCategory)
    );
  }
  const lj = layer.jurisdiction || {};
  const states = Array.isArray(lj.states) ? lj.states : [];
  if (!jurisdiction.state || !states.some((s) => sameText(s, jurisdiction.state))) {
    return false;
  }
  if (layer.scope === 'state') return true;

  const districts = Array.isArray(lj.districts) ? lj.districts : [];
  if (
    !jurisdiction.district ||
    !districts.some((d) => sameText(d, jurisdiction.district))
  ) {
    return false;
  }
  if (layer.scope === 'district') return true;

  if (layer.scope === 'municipality') {
    const mun = lj.municipality || lj.localBody || '';
    return Boolean(jurisdiction.municipality) && sameText(mun, jurisdiction.municipality);
  }

  return false;
}

/**
 * Checks whether a layer is active on `asOfDate` using half-open [effectiveFrom, effectiveTo).
 */
export function getLayerTemporalState(layer, asOfDate) {
  if (!isValidIsoDate(layer?.effectiveFrom) || !isValidIsoDate(asOfDate)) {
    return 'invalid_date';
  }
  if (asOfDate < layer.effectiveFrom) return 'not_yet_effective';
  if (layer.effectiveTo !== null && layer.effectiveTo !== undefined) {
    if (!isValidIsoDate(layer.effectiveTo)) return 'invalid_date';
    if (asOfDate >= layer.effectiveTo) return 'expired';
  }
  return 'active';
}

/**
 * Partitions all layers for a service into active, expired, notYetEffective, and excluded,
 * sorted deterministically by specificity precedence.
 */
export function selectApplicableLayers({
  layers = [],
  serviceId,
  jurisdiction,
  applicantCategory = 'general',
  asOfDate = CATALOG_META.referenceDate,
}) {
  const active = [];
  const expired = [];
  const notYetEffective = [];
  const invalid = [];
  const excluded = [];

  layers
    .filter((layer) => layer && layer.serviceId === serviceId)
    .forEach((layer) => {
      if (!layerMatchesContext(layer, jurisdiction, applicantCategory)) {
        excluded.push({ layer, reason: 'outside_scope' });
        return;
      }
      const temporal = getLayerTemporalState(layer, asOfDate);
      if (temporal === 'active') active.push(layer);
      else if (temporal === 'expired') expired.push(layer);
      else if (temporal === 'not_yet_effective') notYetEffective.push(layer);
      else invalid.push({ layer, reason: 'invalid_effective_window' });
    });

  const bySpecificity = (a, b) => {
    const diff = (LAYER_PRECEDENCE[a.scope] || 0) - (LAYER_PRECEDENCE[b.scope] || 0);
    if (diff !== 0) return diff;
    return String(a.id).localeCompare(String(b.id));
  };

  active.sort(bySpecificity);
  expired.sort(bySpecificity);
  notYetEffective.sort(bySpecificity);

  return { active, expired, notYetEffective, invalid, excluded };
}

function attachSourceInfo(sourceId, sourcesById, asOfDate, staleThresholdDays) {
  const source = sourcesById.get(sourceId) || null;
  const freshness = evaluateSourceFreshness(source, asOfDate, staleThresholdDays);
  return {
    sourceId: sourceId || null,
    title: source?.title || 'Unknown source',
    authority: source?.authority || 'Unverified authority',
    url: source?.url || null,
    locator: source?.locator || null,
    jurisdictionLabel: source?.jurisdictionLabel || 'Jurisdiction unspecified',
    lastVerifiedAt: freshness.lastVerifiedAt,
    effectiveStatus: freshness.effectiveStatus,
    ageDays: freshness.ageDays,
    isStale: freshness.isStale,
    isExpired: freshness.isExpired,
    isOfficial: freshness.isOfficial,
    badge: freshness.badge,
  };
}

/**
 * Merges fee, deadline, authority, and portal across active layers using
 * specificity precedence. Detects same-precedence divergence and preserves
 * explicit source-level conflicts and override history.
 */
export function mergePolicyDetails(
  activeLayers,
  sourcesById,
  asOfDate = CATALOG_META.referenceDate,
  staleThresholdDays = CATALOG_META.staleThresholdDays
) {
  const fields = ['fee', 'deadline', 'authority', 'portal'];
  const details = {};
  const overrides = [];
  const conflicts = [];

  fields.forEach((fieldKey) => {
    const candidates = activeLayers
      .filter((layer) => layer[fieldKey])
      .map((layer) => ({
        layerId: layer.id,
        layerTitle: layer.title,
        scope: layer.scope,
        scopeLabel: LAYER_SCOPE_LABELS[layer.scope] || layer.scope,
        precedence: LAYER_PRECEDENCE[layer.scope] || 0,
        entry: layer[fieldKey],
        source: attachSourceInfo(
          layer[fieldKey].sourceId,
          sourcesById,
          asOfDate,
          staleThresholdDays
        ),
      }));

    if (candidates.length === 0) {
      details[fieldKey] = {
        value: null,
        status: 'missing',
        badge: STATUS_LABELS.missing,
        note: 'No indexed record specifies this detail. Confirm directly with the official authority.',
        layerId: null,
        layerTitle: null,
        scope: null,
        scopeLabel: null,
        source: null,
        competingClaims: [],
      };
      return;
    }

    const maxPrecedence = Math.max(...candidates.map((c) => c.precedence));
    const topCandidates = candidates.filter((c) => c.precedence === maxPrecedence);
    const superseded = candidates.filter((c) => c.precedence < maxPrecedence);

    // Record override audit trail and preserve inherited source conflicts
    if (superseded.length > 0 && topCandidates.length > 0) {
      const winner = topCandidates[topCandidates.length - 1];
      superseded.forEach((prev) => {
        overrides.push({
          field: fieldKey,
          overriddenLayerId: prev.layerId,
          overriddenScope: prev.scopeLabel,
          overriddenValue: prev.entry.value ?? null,
          winningLayerId: winner.layerId,
          winningScope: winner.scopeLabel,
          winningValue: winner.entry.value ?? null,
        });
        if (prev.entry.status === 'conflicting') {
          const inheritedClaims = Array.isArray(prev.entry.competingClaims)
            ? prev.entry.competingClaims.map((cc) => ({
                claim: cc.claim,
                source: attachSourceInfo(cc.sourceId, sourcesById, asOfDate, staleThresholdDays),
              }))
            : [];
          conflicts.push({
            kind: 'inherited_source_conflict',
            field: fieldKey,
            severity: 'warning',
            message: `${prev.scopeLabel} (${prev.layerTitle}): ${prev.entry.note}`,
            competingClaims: inheritedClaims,
          });
        }
      });
    }

    // Check equal-precedence divergence across layers
    const distinctTopValues = new Set(
      topCandidates.map((c) => JSON.stringify(c.entry.value ?? null))
    );
    if (topCandidates.length > 1 && distinctTopValues.size > 1) {
      const claims = topCandidates.map((c) => ({
        claim: c.entry.value === null ? 'Not published / missing' : String(c.entry.value),
        layerId: c.layerId,
        layerTitle: c.layerTitle,
        source: c.source,
      }));
      conflicts.push({
        kind: 'cross_layer_divergence',
        field: fieldKey,
        severity: 'warning',
        message: `Multiple active ${topCandidates[0].scopeLabel} layers disagree on ${fieldKey}. Verify with the official authority before proceeding.`,
        competingClaims: claims,
      });
      details[fieldKey] = {
        value: null,
        status: 'conflicting',
        badge: STATUS_LABELS.conflicting,
        note: `Conflicting active layers disagree on ${fieldKey}. Review competing official claims below.`,
        layerId: topCandidates[0].layerId,
        layerTitle: topCandidates.map((c) => c.layerTitle).join(' vs '),
        scope: topCandidates[0].scope,
        scopeLabel: topCandidates[0].scopeLabel,
        source: topCandidates[0].source,
        competingClaims: claims,
      };
      return;
    }

    const chosen = topCandidates[topCandidates.length - 1];
    let effectiveStatus = chosen.entry.status || 'missing';
    if (effectiveStatus === 'verified' && chosen.source.isStale) {
      effectiveStatus = 'stale';
    } else if (effectiveStatus === 'verified' && chosen.source.isExpired) {
      effectiveStatus = 'expired';
    }

    const competingClaims = Array.isArray(chosen.entry.competingClaims)
      ? chosen.entry.competingClaims.map((cc) => ({
          claim: cc.claim,
          source: attachSourceInfo(cc.sourceId, sourcesById, asOfDate, staleThresholdDays),
        }))
      : [];

    if (effectiveStatus === 'conflicting') {
      conflicts.push({
        kind: 'source_conflict',
        field: fieldKey,
        severity: 'warning',
        message: chosen.entry.note,
        competingClaims,
      });
    }

    details[fieldKey] = {
      value: chosen.entry.value ?? null,
      status: effectiveStatus,
      badge: STATUS_LABELS[effectiveStatus] || STATUS_LABELS.missing,
      note: chosen.entry.note,
      layerId: chosen.layerId,
      layerTitle: chosen.layerTitle,
      scope: chosen.scope,
      scopeLabel: chosen.scopeLabel,
      source: chosen.source,
      competingClaims,
    };
  });

  // Merge evidence checklist items (deduplicated by id, most specific last wins)
  const checklistMap = new Map();
  activeLayers.forEach((layer) => {
    if (!Array.isArray(layer.evidenceChecklist)) return;
    layer.evidenceChecklist.forEach((item) => {
      checklistMap.set(item.id, {
        ...item,
        layerId: layer.id,
        scope: layer.scope,
        scopeLabel: LAYER_SCOPE_LABELS[layer.scope] || layer.scope,
        source: attachSourceInfo(item.sourceId, sourcesById, asOfDate, staleThresholdDays),
      });
    });
  });

  // Merge follow-up steps (deduplicated while preserving order)
  const followUpSteps = [];
  const seenSteps = new Set();
  activeLayers.forEach((layer) => {
    if (!Array.isArray(layer.followUpSteps)) return;
    layer.followUpSteps.forEach((step) => {
      const normalized = String(step || '').trim();
      if (normalized && !seenSteps.has(normalized.toLowerCase())) {
        seenSteps.add(normalized.toLowerCase());
        followUpSteps.push({
          text: normalized,
          layerId: layer.id,
          scopeLabel: LAYER_SCOPE_LABELS[layer.scope] || layer.scope,
          source: attachSourceInfo(layer.sourceId, sourcesById, asOfDate, staleThresholdDays),
        });
      }
    });
  });

  return {
    details,
    overrides,
    conflicts,
    evidenceChecklist: [...checklistMap.values()],
    followUpSteps,
  };
}

/**
 * Validates an entire catalog object before use.
 */
export function validateCatalog(catalog) {
  const errors = [];
  if (!catalog || typeof catalog !== 'object') {
    return { ok: false, errors: ['Catalog must be an object.'] };
  }
  const sources = Array.isArray(catalog.sources) ? catalog.sources : [];
  const layers = Array.isArray(catalog.layers) ? catalog.layers : [];
  const services = Array.isArray(catalog.services) ? catalog.services : [];

  const sourceIds = new Set();
  sources.forEach((src, i) => {
    const res = validateSourceRecord(src);
    if (!res.ok) {
      res.errors.forEach((e) => errors.push(`sources[${i}]: ${e}`));
    } else if (sourceIds.has(src.id)) {
      errors.push(`Duplicate source id "${src.id}".`);
    } else {
      sourceIds.add(src.id);
    }
  });

  const serviceIds = new Set(services.map((s) => s?.id).filter(Boolean));
  layers.forEach((layer, i) => {
    const res = validateRuleLayer(layer, sourceIds);
    if (!res.ok) {
      res.errors.forEach((e) => errors.push(`layers[${i}] (${layer?.id || 'unknown'}): ${e}`));
    }
    if (layer?.serviceId && !serviceIds.has(layer.serviceId)) {
      errors.push(`layers[${i}] references unknown serviceId "${layer.serviceId}".`);
    }
  });

  return { ok: errors.length === 0, errors };
}

/**
 * Evaluates eligibility, jurisdiction routing, conflicts, provenance, checklist,
 * and follow-up guidance for a given service/jurisdiction/applicant context.
 */
export function evaluateEligibilityRules({
  catalog = DEFAULT_CATALOG,
  serviceId,
  jurisdiction: jurisdictionInput = {},
  applicantCategory = 'general',
  applicantInput = {},
  asOfDate = catalog?.meta?.referenceDate || CATALOG_META.referenceDate,
} = {}) {
  const staleThresholdDays =
    catalog?.meta?.staleThresholdDays ?? CATALOG_META.staleThresholdDays;
  const effectiveAsOf = isValidIsoDate(asOfDate)
    ? asOfDate
    : catalog?.meta?.referenceDate || CATALOG_META.referenceDate;

  const baseMeta = {
    engine: 'cross-state-eligibility-rules-engine',
    catalogVersion: catalog?.meta?.version || CATALOG_META.version,
    asOfDate: effectiveAsOf,
    asOfDateInvalid: !isValidIsoDate(asOfDate),
    advisoryOnly: true,
    requiresHumanDecision: true,
    liveIntegration: false,
    safeguards: SAFEGUARD_NOTICES,
  };

  if (!catalog || !Array.isArray(catalog.services) || !Array.isArray(catalog.layers)) {
    return {
      ...baseMeta,
      ok: false,
      outcome: 'unavailable',
      outcomeMeta: OUTCOME_META.unavailable,
      service: null,
      jurisdiction: resolveJurisdictionPath(jurisdictionInput),
      validationErrors: { _form: 'Rule catalog is unavailable or malformed.' },
      sensitiveFindings: [],
      layers: { active: [], expired: [], notYetEffective: [], invalid: [], excluded: [] },
      details: {},
      overrides: [],
      conflicts: [],
      criterionTrace: [],
      missingFields: [],
      evidenceChecklist: [],
      followUpSteps: [],
      dataGaps: [],
    };
  }

  const service = catalog.services.find((s) => s.id === serviceId) || null;
  const jurisdiction = resolveJurisdictionPath(jurisdictionInput);
  const sourcesById = new Map((catalog.sources || []).map((s) => [s.id, s]));

  if (!service) {
    return {
      ...baseMeta,
      ok: false,
      outcome: 'unavailable',
      outcomeMeta: OUTCOME_META.unavailable,
      service: null,
      jurisdiction,
      validationErrors: { serviceId: 'Select a valid civic service.' },
      sensitiveFindings: [],
      layers: { active: [], expired: [], notYetEffective: [], invalid: [], excluded: [] },
      details: {},
      overrides: [],
      conflicts: [],
      criterionTrace: [],
      missingFields: [],
      evidenceChecklist: [],
      followUpSteps: [],
      dataGaps: [],
    };
  }

  // Check for sensitive/forbidden data entered by the user
  const sensitiveCheck = detectSensitiveData(applicantInput);
  const validation = validateApplicantInput(applicantInput, service.fieldSpecs || []);

  if (!isValidIsoDate(asOfDate)) {
    validation.fieldErrors.asOfDate = 'Enter a valid effective date (YYYY-MM-DD).';
    validation.ok = false;
  }

  if (!jurisdiction.resolved) {
    return {
      ...baseMeta,
      ok: false,
      outcome: 'jurisdiction_unresolved',
      outcomeMeta: OUTCOME_META.jurisdiction_unresolved,
      service,
      jurisdiction,
      applicantCategory,
      validationErrors: { ...validation.fieldErrors, jurisdiction: jurisdiction.error },
      sensitiveFindings: sensitiveCheck.findings,
      layers: { active: [], expired: [], notYetEffective: [], invalid: [], excluded: [] },
      details: {},
      overrides: [],
      conflicts: [],
      criterionTrace: [],
      missingFields: [],
      evidenceChecklist: [],
      followUpSteps: [],
      dataGaps: [],
    };
  }

  const layerPartitions = selectApplicableLayers({
    layers: catalog.layers,
    serviceId: service.id,
    jurisdiction,
    applicantCategory,
    asOfDate: effectiveAsOf,
  });

  const merged = mergePolicyDetails(
    layerPartitions.active,
    sourcesById,
    effectiveAsOf,
    staleThresholdDays
  );

  // Collect and evaluate declarative ruleSets using core versionedEligibilityPolicyService
  const validatedRuleSets = [];
  const layerEvaluations = [];
  const criterionTrace = [];
  const missingFields = new Set();
  const invalidFields = new Set(Object.keys(validation.fieldErrors));
  const missingEvidence = new Set();
  const allConflicts = [...merged.conflicts];
  const appealPaths = [];

  layerPartitions.active.forEach((layer) => {
    if (!layer.ruleSet) return;
    const check = validateRuleSet(layer.ruleSet);
    if (!check.ok) {
      allConflicts.push({
        kind: 'invalid_rule_set',
        field: layer.id,
        severity: 'error',
        message: `Rule set "${layer.id}" failed validation and was not executed.`,
        competingClaims: [],
      });
      return;
    }

    validatedRuleSets.push(check.value);
    const evalResult = evaluateCoreRuleSet(check.value, validation.sanitized, {
      asOf: effectiveAsOf,
    });
    layerEvaluations.push({ layer, evalResult });
    if (check.value.appealPath) {
      appealPaths.push({
        text: check.value.appealPath,
        layerTitle: layer.title,
        source: attachSourceInfo(layer.sourceId, sourcesById, effectiveAsOf, staleThresholdDays),
      });
    }

    evalResult.missingFields.forEach((f) => missingFields.add(f));
    (evalResult.missingEvidence || []).forEach((e) => missingEvidence.add(e));
    (evalResult.invalidFields || []).forEach((f) => invalidFields.add(f));

    const matchedIds = new Set(evalResult.matched.map((m) => m.id));
    const unmetIds = new Set(evalResult.unmet.map((u) => u.id));
    const citations = layer.criterionSources || {};

    const walkLeaves = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node.all)) node.all.forEach(walkLeaves);
      else if (Array.isArray(node.any)) node.any.forEach(walkLeaves);
      else if (node.not) walkLeaves(node.not);
      else if (typeof node.id === 'string') {
        let status = 'needs_information';
        if (matchedIds.has(node.id)) status = 'met';
        else if (unmetIds.has(node.id)) status = 'not_met';
        criterionTrace.push({
          id: node.id,
          field: node.field,
          text: node.text,
          status,
          layerId: layer.id,
          layerTitle: layer.title,
          scopeLabel: LAYER_SCOPE_LABELS[layer.scope] || layer.scope,
          source: attachSourceInfo(
            citations[node.id] || layer.sourceId,
            sourcesById,
            effectiveAsOf,
            staleThresholdDays
          ),
        });
      }
    };
    walkLeaves(check.value.rule);
  });

  // Static intra-rule and cross-version conflict detection from core engine
  if (validatedRuleSets.length > 0) {
    const coreConflicts = detectConflicts(validatedRuleSets);
    coreConflicts.forEach((cc) => {
      allConflicts.push({
        kind: 'rule_logic_conflict',
        field: cc.ruleSetId || cc.service || 'ruleSet',
        severity: cc.severity || 'error',
        message: cc.message || `Rule conflict detected (${cc.code}).`,
        code: cc.code,
        competingClaims: [],
      });
    });
  }

  // Determine synthesized overall outcome
  const hasBlockingRuleConflict = allConflicts.some(
    (c) =>
      (c.kind === 'rule_logic_conflict' || c.kind === 'invalid_rule_set') &&
      c.severity === 'error'
  );

  let outcome = 'not_in_effect';
  if (layerPartitions.active.length === 0) {
    outcome = 'not_in_effect';
  } else if (hasBlockingRuleConflict) {
    outcome = 'conflicting_rules';
  } else if (layerEvaluations.length === 0) {
    outcome = 'unavailable';
  } else {
    const outcomes = layerEvaluations.map((le) => le.evalResult.outcome);
    if (outcomes.includes('does_not_meet_criteria')) {
      outcome = 'does_not_meet_criteria';
    } else if (outcomes.includes('needs_information')) {
      outcome = 'needs_information';
    } else if (outcomes.every((o) => o === 'not_in_effect')) {
      outcome = 'not_in_effect';
    } else if (outcomes.includes('meets_criteria')) {
      outcome = 'meets_criteria';
    }
  }

  // Summarize data gaps (missing, unavailable, stale, expired, conflicting)
  const dataGaps = [];
  Object.entries(merged.details).forEach(([fieldKey, detail]) => {
    if (['missing', 'unavailable', 'stale', 'expired', 'conflicting'].includes(detail.status)) {
      dataGaps.push({
        field: fieldKey,
        status: detail.status,
        badge: detail.badge,
        message: detail.note,
      });
    }
  });
  layerPartitions.expired.forEach((layer) => {
    dataGaps.push({
      field: 'rule_layer',
      status: 'expired',
      badge: STATUS_LABELS.expired,
      message: `${layer.title} expired on ${layer.effectiveTo} and was NOT applied on ${effectiveAsOf}.`,
    });
  });
  layerPartitions.notYetEffective.forEach((layer) => {
    dataGaps.push({
      field: 'rule_layer',
      status: 'not_yet_effective',
      badge: STATUS_LABELS.not_yet_effective,
      message: `${layer.title} takes effect on ${layer.effectiveFrom} and was NOT applied on ${effectiveAsOf}.`,
    });
  });

  // Enrich layer partition list with source metadata for UI display
  const decorateLayer = (layer) => ({
    id: layer.id,
    title: layer.title,
    scope: layer.scope,
    scopeLabel: LAYER_SCOPE_LABELS[layer.scope] || layer.scope,
    effectiveFrom: layer.effectiveFrom,
    effectiveTo: layer.effectiveTo,
    source: attachSourceInfo(layer.sourceId, sourcesById, effectiveAsOf, staleThresholdDays),
  });

  return {
    ...baseMeta,
    ok: validation.ok && !hasBlockingRuleConflict,
    outcome,
    outcomeMeta: OUTCOME_META[outcome] || OUTCOME_META.unavailable,
    service,
    jurisdiction,
    applicantCategory,
    validationErrors: validation.fieldErrors,
    sensitiveFindings: sensitiveCheck.findings,
    layers: {
      active: layerPartitions.active.map(decorateLayer),
      expired: layerPartitions.expired.map(decorateLayer),
      notYetEffective: layerPartitions.notYetEffective.map(decorateLayer),
      invalid: layerPartitions.invalid.map((item) => ({
        ...decorateLayer(item.layer),
        reason: item.reason,
      })),
      excluded: layerPartitions.excluded.map((item) => ({
        ...decorateLayer(item.layer),
        reason: item.reason,
      })),
    },
    details: merged.details,
    overrides: merged.overrides,
    conflicts: allConflicts,
    criterionTrace,
    missingFields: [...missingFields].sort(),
    invalidFields: [...invalidFields].sort(),
    missingEvidence: [...missingEvidence].sort(),
    evidenceChecklist: merged.evidenceChecklist,
    followUpSteps: merged.followUpSteps,
    appealPaths,
    dataGaps,
  };
}

/**
 * Reusable factory allowing any civic workspace in Civic Help Setu to plug in
 * its own catalog of services, layers, and official sources.
 */
export function createWorkspaceEngine(customCatalog = DEFAULT_CATALOG) {
  return {
    catalog: customCatalog,
    validate: () => validateCatalog(customCatalog),
    evaluate: (params = {}) =>
      evaluateEligibilityRules({ ...params, catalog: customCatalog }),
    resolveJurisdiction: resolveJurisdictionPath,
    getServices: () => customCatalog.services || [],
    getCategories: () => customCatalog.applicantCategories || [],
    getJurisdictionDirectory: () => customCatalog.jurisdictionDirectory || [],
  };
}

/**
 * Produces a privacy-redacted plain-text summary suitable for copying or saving.
 */
export function buildPlainTextSummary(evaluation) {
  if (!evaluation) return '';
  const lines = [
    'Civic Help Setu — Cross-State Eligibility & Jurisdiction Summary (Advisory)',
    '==========================================================================',
    SAFEGUARD_NOTICES.independence,
    SAFEGUARD_NOTICES.noLiveStatus,
    '',
    `Service: ${evaluation.service?.title || 'Unknown'}`,
    `Jurisdiction: ${evaluation.jurisdiction?.label || 'Unresolved'}`,
    `Applicant Category: ${evaluation.applicantCategory || 'general'}`,
    `Effective Date Checked: ${evaluation.asOfDate}`,
    `Outcome: ${evaluation.outcomeMeta?.label || evaluation.outcome}`,
    '',
    'Key Routing Details:',
  ];

  ['fee', 'deadline', 'authority', 'portal'].forEach((key) => {
    const d = evaluation.details?.[key];
    if (!d) return;
    const val = d.value !== null && d.value !== undefined ? d.value : d.badge.label;
    const src = d.source?.url ? ` (${d.source.url}, verified ${d.source.lastVerifiedAt || 'n/a'})` : '';
    lines.push(`- ${key.toUpperCase()}: ${val} ${d.badge.code}${src}`);
  });

  if (evaluation.criterionTrace?.length) {
    lines.push('', 'Criterion Trace:');
    evaluation.criterionTrace.forEach((c) => {
      lines.push(`- [${c.status.toUpperCase()}] ${c.text} (${c.scopeLabel})`);
    });
  }

  if (evaluation.conflicts?.length) {
    lines.push('', 'Conflicts & Ambiguities:');
    evaluation.conflicts.forEach((c) => {
      lines.push(`- ${c.message}`);
    });
  }

  if (evaluation.evidenceChecklist?.length) {
    lines.push('', 'Document / Evidence Checklist:');
    evaluation.evidenceChecklist.forEach((item) => {
      lines.push(`- [${item.required ? 'Required' : 'Optional/If applicable'}] ${item.label}`);
    });
  }

  if (evaluation.followUpSteps?.length) {
    lines.push('', 'Recommended Follow-Up Steps:');
    evaluation.followUpSteps.forEach((step, idx) => {
      lines.push(`${idx + 1}. ${step.text}`);
    });
  }

  return redactText(lines.join('\n'));
}
