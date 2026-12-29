/**
 * @file engine.js
 * @description Deterministic governance workflow engine for Issue #7509:
 * - Source freshness & record uncertainty state calculation
 * - Separation-of-duties (SoD) enforcement and RBAC transition guards
 * - Multi-review gate sign-off & blocking-ambiguity hold handling
 * - Immutable version history, snapshot diffs & non-destructive rollback drafts
 * - New draft creation with allowlisted URLs, credential-prompt blocking & PII redaction
 * - Governance summary metrics, redacted correction draft & JSON/CSV/TXT exports
 */

import {
  AGING_AFTER_DAYS,
  AMBIGUITY_SEVERITIES,
  AMBIGUITY_TYPES,
  CATALOG_RULE_VERSION,
  DEFAULT_REFERENCE_DATE,
  GOVERNANCE_TIER_LABELS,
  MIN_RATIONALE_LENGTH,
  RECORD_PROVENANCE_TYPES,
  REVIEW_GATES,
  ROLE_DEFINITIONS,
  STALE_AFTER_DAYS,
  WORKFLOW_ROLES,
  WORKFLOW_STAGE_META,
  WORKFLOW_TRANSITIONS,
  isIsoDate,
  isValidServiceCode,
  validateContentRecordSchema,
} from './schema.js';
import {
  containsCredentialRequestPrompt,
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizePlainLine,
  scanSensitiveText,
  validateMaskedHandle,
  validateOfficialUrl,
} from './privacy.js';

function parseUtcDate(isoDate) {
  if (!isIsoDate(isoDate)) return null;
  return new Date(`${isoDate}T00:00:00Z`);
}

function diffDaysUtc(fromIso, toIso) {
  const from = parseUtcDate(fromIso);
  const to = parseUtcDate(toIso);
  if (!from || !to) return null;
  return Math.floor((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}

export function bumpSemver(version, part = 'minor') {
  const [majorRaw = '0', minorRaw = '1', patchRaw = '0'] = String(version || '0.1.0').split('.');
  const major = Number.parseInt(majorRaw, 10) || 0;
  const minor = Number.parseInt(minorRaw, 10) || 0;
  const patch = Number.parseInt(patchRaw, 10) || 0;
  if (part === 'major') return `${major + 1}.0.0`;
  if (part === 'patch') return `${major}.${minor}.${patch + 1}`;
  return `${major}.${minor + 1}.0`;
}

function makeId(prefix) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function getJurisdictionConfigForTier(configs, tier) {
  if (!Array.isArray(configs)) return null;
  return configs.find((cfg) => cfg.tier === tier) || null;
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      tone: 'danger',
      caution: 'Source metadata is missing or unreadable.',
    };
  }
  if (source.dataQualityStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting',
      ageDays: source.lastVerifiedDate ? diffDaysUtc(source.lastVerifiedDate, referenceDate) : null,
      tone: 'warning',
      caution: 'Conflicting rules detected across official circulars or jurisdiction tiers.',
    };
  }
  if (source.dataQualityStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: source.lastVerifiedDate ? diffDaysUtc(source.lastVerifiedDate, referenceDate) : null,
      tone: 'danger',
      caution: 'Official source feed is intermittently unreachable; use offline fallback.',
    };
  }
  if (!source.lastVerifiedDate || !isIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays: null,
      tone: 'warning',
      caution: 'Last-verified date is missing; source verification gate cannot pass.',
    };
  }
  const ageDays = diffDaysUtc(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'verified',
      label: 'Verified',
      ageDays: 0,
      tone: 'success',
      caution: '',
    };
  }
  if (ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      label: `Stale (>${STALE_AFTER_DAYS} days)`,
      ageDays,
      tone: 'danger',
      caution: `Source was verified ${ageDays} days ago, exceeding the ${STALE_AFTER_DAYS}-day maximum.`,
    };
  }
  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      label: `Aging (${ageDays}d)`,
      ageDays,
      tone: 'warning',
      caution: `Source was verified ${ageDays} days ago; re-verification is recommended.`,
    };
  }
  if (!source.publishedDate || !source.effectiveDate) {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays,
      tone: 'warning',
      caution: 'Published or effective date is missing from source provenance.',
    };
  }
  return {
    status: 'verified',
    label: 'Verified',
    ageDays,
    tone: 'success',
    caution: '',
  };
}

export function getRecordUncertaintyState(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record || !Array.isArray(record.sources) || record.sources.length === 0) {
    return 'incomplete';
  }
  const openAmbiguities = Array.isArray(record.ambiguities)
    ? record.ambiguities.filter((a) => a.status === 'open')
    : [];
  const hasConflict = openAmbiguities.some((a) => a.type === 'conflicting_circular');
  const evaluations = record.sources.map((src) => evaluateSourceFreshness(src, referenceDate).status);

  if (hasConflict || evaluations.includes('conflicting')) return 'conflicting';
  if (evaluations.includes('unavailable')) return 'unavailable';
  if (evaluations.includes('stale')) return 'stale';
  if (evaluations.includes('incomplete')) return 'incomplete';
  if (evaluations.includes('aging')) return 'aging';
  return 'verified';
}

export function checkSeparationOfDuties(record, actorHandle, actorRole) {
  const normalizedHandle = sanitizePlainLine(actorHandle || '', 32).toUpperCase();
  const authorHandle = sanitizePlainLine(record?.authorHandle || '', 32).toUpperCase();
  const ownerHandle = sanitizePlainLine(record?.ownerHandle || '', 32).toUpperCase();

  if (!normalizedHandle) {
    return { allowed: false, reason: 'A masked role handle is required to enforce separation of duties.' };
  }
  if (actorRole === 'contributor_drafter' || actorRole === 'content_owner') {
    return { allowed: false, reason: 'Drafters and content owners cannot approve review or publish gates.' };
  }
  if (normalizedHandle === authorHandle || normalizedHandle === ownerHandle) {
    return {
      allowed: false,
      reason: `Separation-of-duties conflict: ${normalizedHandle} authored or owns this record and cannot approve it.`,
    };
  }
  return { allowed: true, reason: '' };
}

export function evaluateRecordReadiness(record, config = null, referenceDate = DEFAULT_REFERENCE_DATE) {
  const blockers = [];
  const warnings = [];
  const sources = Array.isArray(record?.sources) ? record.sources : [];
  const ambiguities = Array.isArray(record?.ambiguities) ? record.ambiguities : [];
  const reviews = record?.reviews || {};

  if (sources.length === 0) {
    blockers.push('At least one allowlisted HTTPS official source is required.');
  }
  sources.forEach((src) => {
    const urlCheck = validateOfficialUrl(src.sourceUrl);
    if (!urlCheck.valid) {
      blockers.push(`Source "${src.title}" has an invalid URL: ${urlCheck.reason}`);
    }
    const freshness = evaluateSourceFreshness(src, referenceDate);
    if (freshness.status === 'stale') {
      blockers.push(`Source "${src.title}" is stale (${freshness.ageDays} days old). Re-verify before publishing.`);
    } else if (freshness.status === 'unavailable') {
      blockers.push(`Source "${src.title}" is marked unavailable.`);
    } else if (freshness.status === 'incomplete') {
      blockers.push(`Source "${src.title}" is missing required published, effective, or verified dates.`);
    } else if (freshness.status === 'conflicting') {
      warnings.push(`Source "${src.title}" carries a conflicting-circular uncertainty flag.`);
    } else if (freshness.status === 'aging') {
      warnings.push(`Source "${src.title}" is aging (${freshness.ageDays} days old).`);
    }
    if (config?.requireOfflineFallback && !sanitizePlainLine(src.fallbackChannel || '', 240)) {
      blockers.push(`Offline fallback channel is required for "${src.title}".`);
    }
  });

  if (config?.requireBilingualCheck) {
    const langs = Array.isArray(record?.languageCoverage) ? record.languageCoverage : [];
    if (!langs.includes('hi')) {
      warnings.push(`Jurisdiction tier "${config.label}" recommends bilingual (EN/HI) legal-meaning verification.`);
    }
  }

  const openBlocking = ambiguities.filter((a) => a.status === 'open' && a.severity === 'blocking');
  if (openBlocking.length > 0) {
    blockers.push(`${openBlocking.length} open blocking ambiguity flag(s) must be resolved or formally accepted with disclaimer.`);
  }
  const openCaution = ambiguities.filter((a) => a.status === 'open' && a.severity === 'caution');
  if (openCaution.length > 0) {
    warnings.push(`${openCaution.length} open caution ambiguity flag(s) require visible disclaimer.`);
  }

  if (containsCredentialRequestPrompt(`${record?.title || ''} ${record?.summary || ''}`)) {
    blockers.push('Content text appears to request user credentials or sensitive IDs (privacy-by-design violation).');
  }

  if (!record?.publicDisclaimer || sanitizePlainLine(record.publicDisclaimer, 360).length < 15) {
    blockers.push('An explicit informational-only public disclaimer is required.');
  }

  const passedGates = [];
  const pendingGates = [];
  REVIEW_GATES.forEach((gate) => {
    const entry = reviews[gate.id];
    if (entry?.decision === 'approved') passedGates.push(gate.id);
    else pendingGates.push(gate.id);
  });

  const priorThreePassed = ['source_review', 'domain_review', 'accessibility_legal_review'].every((g) =>
    passedGates.includes(g),
  );

  const uniqueReviewers = new Set(
    ['source_review', 'domain_review', 'accessibility_legal_review']
      .map((g) => reviews[g]?.reviewerHandle)
      .filter(Boolean),
  );
  const minReviewers = config?.minIndependentReviewers || 2;
  if (priorThreePassed && uniqueReviewers.size < minReviewers) {
    blockers.push(`At least ${minReviewers} distinct reviewer handles are required for this jurisdiction tier.`);
  }

  const reviewDueDays = record?.nextReviewDue ? diffDaysUtc(referenceDate, record.nextReviewDue) : null;
  const isReviewOverdue = reviewDueDays !== null && reviewDueDays < 0;
  if (isReviewOverdue) {
    warnings.push(`Scheduled review due date (${record.nextReviewDue}) is overdue by ${Math.abs(reviewDueDays)} day(s).`);
  }

  return {
    blockers,
    warnings,
    passedGates,
    pendingGates,
    openBlockingAmbiguities: openBlocking,
    openCautionAmbiguities: openCaution,
    uniqueReviewerCount: uniqueReviewers.size,
    isReviewOverdue,
    reviewDueDays,
    isReadyForFinalApproval: priorThreePassed && blockers.length === 0,
    isReadyToPublish:
      priorThreePassed &&
      passedGates.includes('final_publish_approval') &&
      blockers.length === 0,
  };
}

export function getAvailableTransitions(
  record,
  actorRole,
  actorHandle,
  config = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const raw = WORKFLOW_TRANSITIONS[record?.stage] || [];
  const readiness = evaluateRecordReadiness(record, config, referenceDate);

  return raw.map((rule) => {
    const reasons = [];
    if (!rule.allowedRoles.includes(actorRole)) {
      const roleLabels = rule.allowedRoles.map((r) => ROLE_DEFINITIONS[r]?.shortLabel || r).join(', ');
      reasons.push(`Requires role: ${roleLabels}.`);
    }
    if (rule.enforceSoD) {
      const sod = checkSeparationOfDuties(record, actorHandle, actorRole);
      if (!sod.allowed) reasons.push(sod.reason);
    }
    if (rule.requireSources && (!Array.isArray(record?.sources) || record.sources.length === 0)) {
      reasons.push('At least one official HTTPS source is required.');
    }
    if (rule.requiredGate && record?.reviews?.[rule.requiredGate]?.decision !== 'approved') {
      const gateObj = REVIEW_GATES.find((g) => g.id === rule.requiredGate);
      reasons.push(`Complete "${gateObj?.label || rule.requiredGate}" approval first.`);
    }
    if (rule.requireAllPriorGates) {
      const missing = ['source_review', 'domain_review', 'accessibility_legal_review'].filter(
        (g) => record?.reviews?.[g]?.decision !== 'approved',
      );
      if (missing.length > 0) {
        reasons.push(`Missing prior review approval(s): ${missing.join(', ')}.`);
      }
    }
    if (rule.requireZeroBlockingAmbiguities && readiness.openBlockingAmbiguities.length > 0) {
      reasons.push('Resolve or formally accept blocking ambiguity flag(s) first.');
    }
    if (rule.to === 'published' && readiness.blockers.length > 0) {
      readiness.blockers.forEach((b) => {
        if (!reasons.includes(b)) reasons.push(b);
      });
    }
    return {
      ...rule,
      enabled: reasons.length === 0,
      reasons,
    };
  });
}

export function recordGateReview(
  record,
  { gateId, decision, actorRole, actorHandle, note, referenceDate = DEFAULT_REFERENCE_DATE },
) {
  const gate = REVIEW_GATES.find((g) => g.id === gateId);
  if (!gate) {
    return { ok: false, error: 'Unknown review gate.' };
  }
  if (!['approved', 'changes_requested', 'rejected'].includes(decision)) {
    return { ok: false, error: 'Decision must be approved, changes_requested, or rejected.' };
  }
  if (actorRole !== gate.requiredRole) {
    return {
      ok: false,
      error: `Only ${ROLE_DEFINITIONS[gate.requiredRole]?.label || gate.requiredRole} can sign off ${gate.label}.`,
    };
  }
  const handleCheck = validateMaskedHandle(actorHandle);
  if (!handleCheck.valid) {
    return { ok: false, error: handleCheck.reason };
  }
  const sod = checkSeparationOfDuties(record, handleCheck.value, actorRole);
  if (!sod.allowed) {
    return { ok: false, error: sod.reason };
  }
  const cleanedNote = redactSensitiveText(sanitizePlainLine(note, 400));
  if (cleanedNote.sanitized.length < MIN_RATIONALE_LENGTH) {
    return {
      ok: false,
      error: `Provide a review rationale of at least ${MIN_RATIONALE_LENGTH} characters.`,
    };
  }
  if (containsCredentialRequestPrompt(cleanedNote.sanitized)) {
    return { ok: false, error: 'Review notes must not request credentials or sensitive IDs.' };
  }

  const nextReviews = {
    ...(record.reviews || {}),
    [gateId]: {
      decision,
      reviewerHandle: handleCheck.value,
      role: actorRole,
      date: referenceDate,
      note: cleanedNote.sanitized,
    },
  };
  const nextAudit = [
    {
      id: makeId('aud'),
      timestamp: `${referenceDate}T12:00:00Z`,
      actorHandle: handleCheck.value,
      actorRole,
      action: `gate_${decision}`,
      fromStage: record.stage,
      toStage: record.stage,
      rationale: `[${gate.label}] ${cleanedNote.sanitized}`,
    },
    ...(record.auditLog || []),
  ];

  return {
    ok: true,
    redactions: cleanedNote.findings,
    record: {
      ...record,
      reviews: nextReviews,
      auditLog: nextAudit,
    },
  };
}

export function transitionRecordStage(
  record,
  {
    toStage,
    actorRole,
    actorHandle,
    rationale,
    config = null,
    referenceDate = DEFAULT_REFERENCE_DATE,
  },
) {
  const handleCheck = validateMaskedHandle(actorHandle);
  if (!handleCheck.valid) {
    return { ok: false, error: handleCheck.reason };
  }
  const cleanedRationale = redactSensitiveText(sanitizePlainLine(rationale, 400));
  if (cleanedRationale.sanitized.length < MIN_RATIONALE_LENGTH) {
    return {
      ok: false,
      error: `Provide a transition rationale of at least ${MIN_RATIONALE_LENGTH} characters.`,
    };
  }
  const options = getAvailableTransitions(record, actorRole, handleCheck.value, config, referenceDate);
  const chosen = options.find((opt) => opt.to === toStage);
  if (!chosen) {
    return {
      ok: false,
      error: `Transition from "${record.stage}" to "${toStage}" is not allowed by workflow rules.`,
    };
  }
  if (!chosen.enabled) {
    return { ok: false, error: chosen.reasons.join(' ') };
  }

  const nextVersion = chosen.bumpVersion
    ? bumpSemver(record.version, chosen.bumpVersion)
    : record.version;

  let nextReviews = record.reviews;
  if (toStage === 'draft' && chosen.bumpVersion) {
    nextReviews = Object.fromEntries(
      REVIEW_GATES.map((g) => [
        g.id,
        { decision: 'pending', reviewerHandle: '', role: g.requiredRole, date: '', note: '' },
      ]),
    );
  }

  const nextHistory = [
    ...(record.versionHistory || []),
    {
      version: nextVersion,
      date: referenceDate,
      actorHandle: handleCheck.value,
      actorRole,
      changeType: toStage === 'published' ? 'published' : toStage === 'suspended_stale' ? 'suspend' : 'transition',
      stageAtChange: toStage,
      summary: cleanedRationale.sanitized,
      snapshot: {
        title: record.title,
        summary: record.summary,
        sourceCount: (record.sources || []).length,
        effectiveFrom: record.effectiveFrom || '',
        stage: toStage,
      },
    },
  ];

  const nextAudit = [
    {
      id: makeId('aud'),
      timestamp: `${referenceDate}T12:00:00Z`,
      actorHandle: handleCheck.value,
      actorRole,
      action: `stage_${toStage}`,
      fromStage: record.stage,
      toStage,
      rationale: cleanedRationale.sanitized,
    },
    ...(record.auditLog || []),
  ];

  const nextDisclaimer =
    toStage === 'suspended_stale'
      ? `SUSPENDED — ${cleanedRationale.sanitized}. Verify directly with the competent government office.`
      : record.publicDisclaimer;

  return {
    ok: true,
    redactions: cleanedRationale.findings,
    record: {
      ...record,
      stage: toStage,
      version: nextVersion,
      reviews: nextReviews,
      publicDisclaimer: nextDisclaimer,
      versionHistory: nextHistory,
      auditLog: nextAudit,
    },
  };
}

export function raiseAmbiguityFlag(
  record,
  {
    type,
    severity,
    summary,
    sourceRef,
    actorRole,
    actorHandle,
    placeOnHold = false,
    referenceDate = DEFAULT_REFERENCE_DATE,
  },
) {
  const handleCheck = validateMaskedHandle(actorHandle);
  if (!handleCheck.valid) return { ok: false, error: handleCheck.reason };
  if (!AMBIGUITY_TYPES.some((t) => t.id === type)) {
    return { ok: false, error: 'Select a valid ambiguity type.' };
  }
  if (!AMBIGUITY_SEVERITIES.some((s) => s.id === severity)) {
    return { ok: false, error: 'Select a valid ambiguity severity.' };
  }
  const cleanedSummary = redactSensitiveText(sanitizePlainLine(summary, 360));
  if (cleanedSummary.sanitized.length < MIN_RATIONALE_LENGTH) {
    return { ok: false, error: `Describe the ambiguity in at least ${MIN_RATIONALE_LENGTH} characters.` };
  }
  const newFlag = {
    id: makeId('amb'),
    type,
    severity,
    status: 'open',
    summary: cleanedSummary.sanitized,
    sourceRef: sanitizePlainLine(sourceRef || '', 120),
    raisedByHandle: handleCheck.value,
    raisedByRole: actorRole,
    raisedDate: referenceDate,
    resolutionNote: '',
  };

  const canHold =
    placeOnHold &&
    severity === 'blocking' &&
    ['in_source_review', 'in_domain_review', 'in_accessibility_legal_review', 'ready_for_publish'].includes(
      record.stage,
    );
  const nextStage = canHold ? 'ambiguity_hold' : record.stage;

  return {
    ok: true,
    redactions: cleanedSummary.findings,
    record: {
      ...record,
      stage: nextStage,
      ambiguities: [newFlag, ...(record.ambiguities || [])],
      auditLog: [
        {
          id: makeId('aud'),
          timestamp: `${referenceDate}T12:00:00Z`,
          actorHandle: handleCheck.value,
          actorRole,
          action: 'ambiguity_raised',
          fromStage: record.stage,
          toStage: nextStage,
          rationale: `[${severity}:${type}] ${cleanedSummary.sanitized}`,
        },
        ...(record.auditLog || []),
      ],
    },
  };
}

export function resolveAmbiguityFlag(
  record,
  {
    ambiguityId,
    resolutionStatus,
    resolutionNote,
    actorRole,
    actorHandle,
    referenceDate = DEFAULT_REFERENCE_DATE,
  },
) {
  const handleCheck = validateMaskedHandle(actorHandle);
  if (!handleCheck.valid) return { ok: false, error: handleCheck.reason };
  if (!['resolved', 'accepted_with_disclaimer'].includes(resolutionStatus)) {
    return { ok: false, error: 'Resolution must be resolved or accepted_with_disclaimer.' };
  }
  const target = (record.ambiguities || []).find((a) => a.id === ambiguityId);
  if (!target) return { ok: false, error: 'Ambiguity flag not found.' };
  if (resolutionStatus === 'accepted_with_disclaimer' && actorRole !== 'publishing_approver') {
    return {
      ok: false,
      error: 'Only Publishing Approver can accept an unresolved ambiguity with a public disclaimer.',
    };
  }
  if (actorRole === 'contributor_drafter') {
    return { ok: false, error: 'Contributors cannot unilaterally close ambiguity flags.' };
  }
  const cleanedNote = redactSensitiveText(sanitizePlainLine(resolutionNote, 360));
  if (cleanedNote.sanitized.length < MIN_RATIONALE_LENGTH) {
    return {
      ok: false,
      error: `Provide a resolution note of at least ${MIN_RATIONALE_LENGTH} characters.`,
    };
  }

  const nextAmbiguities = record.ambiguities.map((item) =>
    item.id === ambiguityId
      ? {
          ...item,
          status: resolutionStatus,
          resolutionNote: cleanedNote.sanitized,
          resolvedByHandle: handleCheck.value,
          resolvedByRole: actorRole,
          resolvedDate: referenceDate,
        }
      : item,
  );

  const nextDisclaimer =
    resolutionStatus === 'accepted_with_disclaimer'
      ? `${record.publicDisclaimer} [Uncertainty notice: ${cleanedNote.sanitized}]`
      : record.publicDisclaimer;

  return {
    ok: true,
    redactions: cleanedNote.findings,
    record: {
      ...record,
      ambiguities: nextAmbiguities,
      publicDisclaimer: sanitizePlainLine(nextDisclaimer, 420),
      auditLog: [
        {
          id: makeId('aud'),
          timestamp: `${referenceDate}T12:00:00Z`,
          actorHandle: handleCheck.value,
          actorRole,
          action: `ambiguity_${resolutionStatus}`,
          fromStage: record.stage,
          toStage: record.stage,
          rationale: `[${ambiguityId}] ${cleanedNote.sanitized}`,
        },
        ...(record.auditLog || []),
      ],
    },
  };
}

export function createDraftRecord(input, config = null, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const serviceCode = sanitizePlainLine(input?.serviceCode || '', 24).toUpperCase();
  if (!isValidServiceCode(serviceCode)) {
    errors.push('Service code must follow pattern like CEN-CPG-101 or MUN-CRS-512.');
  }

  const rawTitle = sanitizePlainLine(input?.title || '', 180);
  const rawSummary = sanitizePlainLine(input?.summary || '', 600);
  const rawOwnerUnit = sanitizePlainLine(input?.ownerUnit || '', 140);
  const rawFallback = sanitizePlainLine(input?.fallbackChannel || '', 240);

  if (containsCredentialRequestPrompt(`${rawTitle} ${rawSummary}`)) {
    errors.push('Draft text cannot request passwords, OTPs, Aadhaar numbers, or login credentials.');
  }

  const handleCheck = validateMaskedHandle(input?.authorHandle || 'DRAFT-90');
  if (!handleCheck.valid) errors.push(handleCheck.reason);

  const ownerHandleCheck = validateMaskedHandle(input?.ownerHandle || input?.authorHandle || 'OWN-90');
  if (!ownerHandleCheck.valid) errors.push(ownerHandleCheck.reason);

  const urlCheck = validateOfficialUrl(input?.sourceUrl || '');
  if (!urlCheck.valid) errors.push(urlCheck.reason);

  const titleRes = redactSensitiveText(rawTitle);
  const summaryRes = redactSensitiveText(rawSummary);
  const ownerUnitRes = redactSensitiveText(rawOwnerUnit);
  const fallbackRes = redactSensitiveText(rawFallback);

  if (titleRes.sanitized.length < 5) errors.push('Title must be at least 5 characters.');
  if (summaryRes.sanitized.length < 15) errors.push('Summary must be at least 15 characters.');
  if (ownerUnitRes.sanitized.length < 3) errors.push('Responsible owner unit is required.');
  if (fallbackRes.sanitized.length < 5) errors.push('Offline/physical fallback channel is required.');

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const redactions = [
    ...titleRes.findings,
    ...summaryRes.findings,
    ...ownerUnitRes.findings,
    ...fallbackRes.findings,
  ];

  const pubDate = isIsoDate(input?.publishedDate) ? input.publishedDate : null;
  const effDate = isIsoDate(input?.effectiveDate) ? input.effectiveDate : null;
  const verDate = isIsoDate(input?.lastVerifiedDate) ? input.lastVerifiedDate : null;
  const cadenceDays = config?.reviewCadenceDays || 90;

  const dueDateObj = parseUtcDate(referenceDate);
  if (dueDateObj) dueDateObj.setUTCDate(dueDateObj.getUTCDate() + cadenceDays);
  const nextReviewDue = dueDateObj ? dueDateObj.toISOString().slice(0, 10) : referenceDate;

  const source = {
    id: makeId('src'),
    title: sanitizePlainLine(input?.sourceTitle || '', 160) || 'Official Source Reference',
    authority: sanitizePlainLine(input?.authority || '', 160) || 'Competent Government Authority',
    sourceUrl: urlCheck.normalized,
    tier: input?.jurisdictionTier || 'state',
    geography: sanitizePlainLine(input?.geography || '', 120) || GOVERNANCE_TIER_LABELS[input?.jurisdictionTier || 'state'],
    publishedDate: pubDate,
    effectiveDate: effDate,
    lastVerifiedDate: verDate,
    ruleVersion: sanitizePlainLine(input?.ruleVersion || '', 60) || 'Pending verification',
    dataQualityStatus: pubDate && effDate && verDate ? 'verified' : 'incomplete',
    fallbackChannel: fallbackRes.sanitized,
    verificationNote: 'Added locally for workflow practice; awaiting independent Source Verification gate.',
  };

  const candidate = {
    id: makeId('rec'),
    serviceCode,
    title: titleRes.sanitized,
    summary: summaryRes.sanitized,
    domain: sanitizePlainLine(input?.domain || '', 80) || 'Civic Guidance',
    jurisdictionTier: input?.jurisdictionTier || 'state',
    stateCode: sanitizePlainLine(input?.stateCode || 'IN', 8).toUpperCase(),
    localBodyType: sanitizePlainLine(input?.localBodyType || '', 48),
    ownerRole: 'content_owner',
    ownerUnit: ownerUnitRes.sanitized,
    backupOwnerUnit: sanitizePlainLine(input?.backupOwnerUnit || '', 140) || 'Designated Backup Stewardship Cell',
    authorHandle: handleCheck.value,
    ownerHandle: ownerHandleCheck.value,
    stage: 'draft',
    version: '0.1.0',
    effectiveFrom: effDate || '',
    nextReviewDue,
    reviewCadenceDays: cadenceDays,
    languageCoverage: input?.includeHindi ? ['en', 'hi'] : ['en'],
    informationalOnly: true,
    isOfficialGovernmentRecord: false,
    doesNotSubmitOrDecide: true,
    publicDisclaimer:
      'Local practice draft — informational guidance only. Not an official government record, decision, or submission.',
    provenance: RECORD_PROVENANCE_TYPES.USER_LOCAL_DRAFT,
    sources: [source],
    reviews: Object.fromEntries(
      REVIEW_GATES.map((g) => [
        g.id,
        { decision: 'pending', reviewerHandle: '', role: g.requiredRole, date: '', note: '' },
      ]),
    ),
    ambiguities: [],
    versionHistory: [
      {
        version: '0.1.0',
        date: referenceDate,
        actorHandle: handleCheck.value,
        actorRole: 'contributor_drafter',
        changeType: 'created',
        stageAtChange: 'draft',
        summary: 'Created local practice draft via privacy-checked intake.',
        snapshot: {
          title: titleRes.sanitized,
          summary: summaryRes.sanitized,
          sourceCount: 1,
          effectiveFrom: effDate || '',
          stage: 'draft',
        },
      },
    ],
    auditLog: [
      {
        id: makeId('aud'),
        timestamp: `${referenceDate}T12:00:00Z`,
        actorHandle: handleCheck.value,
        actorRole: 'contributor_drafter',
        action: 'draft_created',
        fromStage: '',
        toStage: 'draft',
        rationale: 'Local practice draft created with allowlisted official URL and privacy check.',
      },
    ],
  };

  const schemaCheck = validateContentRecordSchema(candidate);
  if (!schemaCheck.valid) {
    return { ok: false, errors: schemaCheck.errors };
  }
  return { ok: true, record: candidate, redactions };
}

export function buildVersionDiff(fromEntry, toEntry) {
  if (!fromEntry?.snapshot || !toEntry?.snapshot) {
    return [];
  }
  const fields = [
    { key: 'stage', label: 'Workflow Stage' },
    { key: 'title', label: 'Title' },
    { key: 'summary', label: 'Summary' },
    { key: 'sourceCount', label: 'Official Sources Count' },
    { key: 'effectiveFrom', label: 'Effective From Date' },
  ];
  return fields.map(({ key, label }) => {
    const before = String(fromEntry.snapshot[key] ?? '—');
    const after = String(toEntry.snapshot[key] ?? '—');
    return {
      key,
      label,
      before,
      after,
      changed: before !== after,
    };
  });
}

export function createRollbackDraft(
  record,
  targetVersion,
  actorHandle,
  actorRole,
  rationale,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  if (!['content_owner', 'publishing_approver'].includes(actorRole)) {
    return { ok: false, error: 'Only Content Owner or Publishing Approver can initiate a rollback draft.' };
  }
  const handleCheck = validateMaskedHandle(actorHandle);
  if (!handleCheck.valid) return { ok: false, error: handleCheck.reason };
  const target = (record.versionHistory || []).find((v) => v.version === targetVersion);
  if (!target?.snapshot) {
    return { ok: false, error: `Version ${targetVersion} snapshot not found.` };
  }
  const cleanedRationale = redactSensitiveText(sanitizePlainLine(rationale, 360));
  if (cleanedRationale.sanitized.length < MIN_RATIONALE_LENGTH) {
    return { ok: false, error: `Provide a rollback rationale of at least ${MIN_RATIONALE_LENGTH} characters.` };
  }
  const nextVersion = bumpSemver(record.version, 'minor');
  return {
    ok: true,
    record: {
      ...record,
      title: target.snapshot.title || record.title,
      summary: target.snapshot.summary || record.summary,
      effectiveFrom: target.snapshot.effectiveFrom || '',
      stage: 'draft',
      version: nextVersion,
      reviews: Object.fromEntries(
        REVIEW_GATES.map((g) => [
          g.id,
          { decision: 'pending', reviewerHandle: '', role: g.requiredRole, date: '', note: '' },
        ]),
      ),
      versionHistory: [
        ...(record.versionHistory || []),
        {
          version: nextVersion,
          date: referenceDate,
          actorHandle: handleCheck.value,
          actorRole,
          changeType: 'rollback_draft',
          stageAtChange: 'draft',
          summary: `Rollback draft created from v${targetVersion}: ${cleanedRationale.sanitized}`,
          snapshot: {
            title: target.snapshot.title || record.title,
            summary: target.snapshot.summary || record.summary,
            sourceCount: (record.sources || []).length,
            effectiveFrom: target.snapshot.effectiveFrom || '',
            stage: 'draft',
          },
        },
      ],
      auditLog: [
        {
          id: makeId('aud'),
          timestamp: `${referenceDate}T12:00:00Z`,
          actorHandle: handleCheck.value,
          actorRole,
          action: 'rollback_draft_created',
          fromStage: record.stage,
          toStage: 'draft',
          rationale: `Restored v${targetVersion} snapshot into new draft v${nextVersion}. ${cleanedRationale.sanitized}`,
        },
        ...(record.auditLog || []),
      ],
    },
  };
}

export function buildGovernanceSummary(records, referenceDate = DEFAULT_REFERENCE_DATE) {
  const list = Array.isArray(records) ? records : [];
  let published = 0;
  let inReview = 0;
  let ambiguityHold = 0;
  let suspendedOrStale = 0;
  let openBlockingAmbiguities = 0;
  let readyForPublish = 0;

  list.forEach((rec) => {
    if (rec.stage === 'published') published += 1;
    if (['in_source_review', 'in_domain_review', 'in_accessibility_legal_review'].includes(rec.stage)) {
      inReview += 1;
    }
    if (rec.stage === 'ambiguity_hold') ambiguityHold += 1;
    if (rec.stage === 'ready_for_publish') readyForPublish += 1;
    const uncertainty = getRecordUncertaintyState(rec, referenceDate);
    if (rec.stage === 'suspended_stale' || uncertainty === 'stale' || uncertainty === 'unavailable') {
      suspendedOrStale += 1;
    }
    openBlockingAmbiguities += (rec.ambiguities || []).filter(
      (a) => a.status === 'open' && a.severity === 'blocking',
    ).length;
  });

  return {
    total: list.length,
    published,
    inReview,
    readyForPublish,
    ambiguityHold,
    suspendedOrStale,
    openBlockingAmbiguities,
  };
}

export function filterRecords(records, { stage = 'all', tier = 'all', uncertainty = 'all', query = '' } = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const normalizedQuery = sanitizePlainLine(query || '', 120).toLowerCase();
  return (Array.isArray(records) ? records : []).filter((rec) => {
    if (stage !== 'all' && rec.stage !== stage) return false;
    if (tier !== 'all' && rec.jurisdictionTier !== tier) return false;
    if (uncertainty !== 'all' && getRecordUncertaintyState(rec, referenceDate) !== uncertainty) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${rec.serviceCode} ${rec.title} ${rec.ownerUnit} ${rec.domain} ${rec.stateCode}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

export function buildCorrectionDraft({ serviceCode, issueType, replacementUrl = '', description = '' }) {
  const errors = [];
  if (!serviceCode || !isValidServiceCode(serviceCode)) {
    errors.push('Select a valid service record code.');
  }
  const cleanedDesc = redactSensitiveText(sanitizePlainLine(description, 500));
  if (cleanedDesc.sanitized.length < MIN_RATIONALE_LENGTH) {
    errors.push(`Describe the correction in at least ${MIN_RATIONALE_LENGTH} characters.`);
  }
  let normalizedUrl = '';
  if (replacementUrl && replacementUrl.trim()) {
    const check = validateOfficialUrl(replacementUrl);
    if (!check.valid) errors.push(check.reason);
    else normalizedUrl = check.normalized;
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  const findings = scanSensitiveText(description);
  return {
    ok: true,
    findings,
    draft: {
      schemaVersion: '1.0.0',
      catalogVersion: CATALOG_RULE_VERSION,
      issueRef: '#7509',
      transmitted: false,
      serviceCode: serviceCode.toUpperCase(),
      issueType: issueType || 'rule_update',
      officialReplacementUrl: normalizedUrl || null,
      redactedDescription: cleanedDesc.sanitized,
      note: 'Review this local draft before pasting it manually into a public repository issue. Never attach credentials or personal case files.',
    },
  };
}

export function exportRecordsAsJson(records, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeRecords = (Array.isArray(records) ? records : []).map((rec) => ({
    serviceCode: rec.serviceCode,
    title: redactSensitiveText(rec.title).sanitized,
    stage: rec.stage,
    version: rec.version,
    jurisdictionTier: rec.jurisdictionTier,
    stateCode: rec.stateCode,
    ownerUnit: rec.ownerUnit,
    uncertaintyState: getRecordUncertaintyState(rec, referenceDate),
    informationalOnly: true,
    isOfficialGovernmentRecord: false,
    sources: (rec.sources || []).map((s) => ({
      title: s.title,
      authority: s.authority,
      sourceUrl: s.sourceUrl,
      publishedDate: s.publishedDate,
      effectiveDate: s.effectiveDate,
      lastVerifiedDate: s.lastVerifiedDate,
      ruleVersion: s.ruleVersion,
    })),
  }));
  return JSON.stringify(
    {
      exportedAt: referenceDate,
      catalogVersion: CATALOG_RULE_VERSION,
      informationalOnly: true,
      transmitted: false,
      records: safeRecords,
    },
    null,
    2,
  );
}

export function exportAuditLogAsCsv(records) {
  const headers = ['ServiceCode', 'Timestamp', 'ActorHandle', 'ActorRole', 'Action', 'FromStage', 'ToStage', 'Rationale'];
  const rows = [headers.map(neutralizeCsvCell).join(',')];
  (Array.isArray(records) ? records : []).forEach((rec) => {
    (rec.auditLog || []).forEach((entry) => {
      rows.push(
        [
          rec.serviceCode,
          entry.timestamp,
          entry.actorHandle,
          entry.actorRole,
          entry.action,
          entry.fromStage,
          entry.toStage,
          redactSensitiveText(entry.rationale || '').sanitized,
        ]
          .map(neutralizeCsvCell)
          .join(','),
      );
    });
  });
  return rows.join('\n');
}

export function exportRecordBriefAsText(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const uncertainty = getRecordUncertaintyState(record, referenceDate);
  const stageLabel = WORKFLOW_STAGE_META[record.stage]?.label || record.stage;
  const lines = [
    `Civic Help Setu — Informational Content Governance Brief (#7509)`,
    `Service Code: ${record.serviceCode}`,
    `Title: ${redactSensitiveText(record.title).sanitized}`,
    `Stage: ${stageLabel} | Version: v${record.version} | Uncertainty: ${uncertainty.toUpperCase()}`,
    `Jurisdiction: ${GOVERNANCE_TIER_LABELS[record.jurisdictionTier]} (${record.stateCode})`,
    `Owner Unit: ${record.ownerUnit} (Backup: ${record.backupOwnerUnit})`,
    `Informational Only: YES (Not an official decision, application, or submission)`,
    `Disclaimer: ${redactSensitiveText(record.publicDisclaimer).sanitized}`,
    `Official Sources:`,
  ];
  (record.sources || []).forEach((src) => {
    lines.push(
      `  - ${src.title} | ${src.authority} | ${src.sourceUrl} | Verified: ${src.lastVerifiedDate || 'pending'} | Fallback: ${src.fallbackChannel}`,
    );
  });
  if ((record.ambiguities || []).length > 0) {
    lines.push(`Ambiguity Flags:`);
    record.ambiguities.forEach((amb) => {
      lines.push(`  - [${amb.severity.toUpperCase()} / ${amb.status}] ${amb.type}: ${amb.summary}`);
    });
  }
  return lines.join('\n');
}

export function isValidRole(role) {
  return WORKFLOW_ROLES.includes(role);
}
