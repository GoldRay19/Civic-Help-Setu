/**
 * @file engine.js
 * @description Pure logic for Emergency Notice Translation & Plain-Language Review:
 * - Official source freshness and advisory expiry checks
 * - Omitted-warning detection (required terms + negation/time-window preservation)
 * - Metadata parity checks (authority, affected area, issue time, expiry)
 * - Stale-translation detection and source-revision line diffing
 * - Strict editorial state machine & human-review approval gate
 * - CWE-1236-safe CSV audit export
 * - Consent-gated localStorage wrapper with in-memory fallback
 */

import { WORKSPACE_META } from './catalog.js';
import { escapeCsvCell, redactSensitiveText, safeOfficialUrl } from './privacy.js';

export const ALLOWED_TRANSITIONS = Object.freeze({
  machine_draft: ['human_review_required', 'changes_requested', 'stale_source_revised', 'superseded'],
  human_review_required: ['approved_for_sharing', 'changes_requested', 'stale_source_revised', 'superseded'],
  changes_requested: ['human_review_required', 'stale_source_revised', 'superseded'],
  stale_source_revised: ['human_review_required', 'changes_requested', 'superseded'],
  approved_for_sharing: ['changes_requested', 'stale_source_revised', 'superseded'],
  superseded: [],
});

const MS_PER_DAY = 86_400_000;

export function evaluateSourceHealth(source, referenceIso = WORKSPACE_META.referenceIso) {
  if (!source) {
    return {
      status: 'unavailable',
      label: 'Source unavailable',
      ageDays: null,
      safeUrl: null,
      reason: 'No official source record is linked to this advisory.',
    };
  }
  const safeUrl = safeOfficialUrl(source.url);
  if (!safeUrl) {
    return {
      status: 'unavailable',
      label: 'Unverified source URL',
      ageDays: null,
      safeUrl: null,
      reason: 'Linked URL failed the official HTTPS allowlist check.',
    };
  }
  if (source.declaredStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Source feed unavailable',
      ageDays: null,
      safeUrl,
      reason: source.scopeNote || 'Official source cannot be verified in this snapshot.',
    };
  }
  const refMs = Date.parse(referenceIso);
  const verifiedMs = Date.parse(`${source.lastVerifiedDate}T00:00:00Z`);
  if (Number.isNaN(refMs) || Number.isNaN(verifiedMs)) {
    return {
      status: 'stale',
      label: 'Unverified date',
      ageDays: null,
      safeUrl,
      reason: 'Last-verified date is missing or invalid.',
    };
  }
  const ageDays = Math.max(0, Math.floor((refMs - verifiedMs) / MS_PER_DAY));
  if (ageDays > WORKSPACE_META.staleAfterDays) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d since check)`,
      ageDays,
      safeUrl,
      reason: `Source verification is older than ${WORKSPACE_META.staleAfterDays} days. Re-check directly on the official portal.`,
    };
  }
  if (ageDays > WORKSPACE_META.agingAfterDays) {
    return {
      status: 'aging',
      label: `Aging (${ageDays}d since check)`,
      ageDays,
      safeUrl,
      reason: `Source verification is older than ${WORKSPACE_META.agingAfterDays} days. Confirm updates before sharing.`,
    };
  }
  return {
    status: 'verified',
    label: `Verified ${ageDays}d ago`,
    ageDays,
    safeUrl,
    reason: 'Official portal link verified within the freshness window.',
  };
}

export function evaluateAdvisoryExpiry(advisory, referenceIso = WORKSPACE_META.referenceIso) {
  if (!advisory?.expiryTimeIso) {
    return { isExpired: false, label: 'Expiry unavailable', detail: 'Verify expiry directly on the official portal.' };
  }
  const refMs = Date.parse(referenceIso);
  const expMs = Date.parse(advisory.expiryTimeIso);
  if (Number.isNaN(refMs) || Number.isNaN(expMs)) {
    return { isExpired: false, label: 'Expiry unparsed', detail: 'Verify expiry time on the official source notice.' };
  }
  if (refMs > expMs) {
    return {
      isExpired: true,
      label: 'Expired advisory',
      detail: `Expired after ${advisory.expiryTimeDisplay}. Do not share as an active emergency alert.`,
    };
  }
  return {
    isExpired: false,
    label: 'Active window (snapshot)',
    detail: `Valid until ${advisory.expiryTimeDisplay} in this static snapshot.`,
  };
}

export function isTranslationStale(advisory, translation) {
  if (!advisory || !translation) return false;
  return Number(translation.translatedFromRevision || 0) < Number(advisory.sourceRevision || 1);
}

export function checkMetadataParity(advisory, translation) {
  const checks = [
    {
      field: 'authority',
      label: 'Issuing authority',
      expected: advisory?.authorityName || '',
      actual: translation?.preservedAuthority || '',
    },
    {
      field: 'area',
      label: 'Affected area',
      expected: advisory?.affectedArea || '',
      actual: translation?.preservedArea || '',
    },
    {
      field: 'issueTime',
      label: 'Issue time',
      expected: advisory?.issueTimeDisplay || '',
      actual: translation?.preservedIssueTime || '',
    },
    {
      field: 'expiryTime',
      label: 'Expiry time',
      expected: advisory?.expiryTimeDisplay || '',
      actual: translation?.preservedExpiryTime || '',
    },
  ];
  const results = checks.map((c) => {
    const normExpected = c.expected.trim().toLowerCase();
    const normActual = c.actual.trim().toLowerCase();
    const matches = Boolean(normExpected) && normExpected === normActual;
    return { ...c, matches };
  });
  return {
    allMatch: results.every((r) => r.matches),
    mismatches: results.filter((r) => !r.matches),
    results,
  };
}

export function detectOmittedWarnings(advisory, langCode, translatedText) {
  const warnings = Array.isArray(advisory?.criticalWarnings) ? advisory.criticalWarnings : [];
  const text = typeof translatedText === 'string' ? translatedText.trim() : '';
  const lower = text.toLowerCase();

  if (!text) {
    return {
      complete: warnings.length === 0,
      omitted: warnings.map((w) => ({
        id: w.id,
        label: w.label,
        severity: w.severity,
        missingTerms: w.requiredTermsByLang?.[langCode] || w.anyOfTokens || [],
        reason: 'Translation text is empty.',
      })),
      preserved: [],
    };
  }

  const omitted = [];
  const preserved = [];

  for (const warning of warnings) {
    const langTerms = warning.requiredTermsByLang?.[langCode];
    const missingTerms = [];

    if (Array.isArray(langTerms) && langTerms.length > 0) {
      for (const term of langTerms) {
        if (!lower.includes(term.toLowerCase())) {
          missingTerms.push(term);
        }
      }
      if (missingTerms.length > 0) {
        omitted.push({
          id: warning.id,
          label: warning.label,
          severity: warning.severity,
          missingTerms,
          reason: `Missing required warning cue(s): ${missingTerms.join(', ')}`,
        });
      } else {
        preserved.push(warning);
      }
    } else if (Array.isArray(warning.anyOfTokens) && warning.anyOfTokens.length > 0) {
      const hasAny = warning.anyOfTokens.some((tok) => lower.includes(tok.toLowerCase()));
      if (!hasAny) {
        omitted.push({
          id: warning.id,
          label: warning.label,
          severity: warning.severity,
          missingTerms: warning.anyOfTokens,
          reason: 'No matching warning cue detected. Human reviewer must confirm manually.',
        });
      } else {
        preserved.push(warning);
      }
    } else {
      preserved.push(warning);
    }
  }

  return {
    complete: omitted.length === 0,
    omitted,
    preserved,
  };
}

export function diffSourceRevisions(previousText, currentText) {
  const splitSentences = (txt) =>
    String(txt || '')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const prevSet = new Set(splitSentences(previousText));
  const currSet = new Set(splitSentences(currentText));
  const removed = [...prevSet].filter((s) => !currSet.has(s));
  const added = [...currSet].filter((s) => !prevSet.has(s));
  const unchanged = [...currSet].filter((s) => prevSet.has(s));
  return { hasChanges: removed.length > 0 || added.length > 0, removed, added, unchanged };
}

export function evaluateApprovalReadiness({
  advisory,
  source,
  langCode,
  translation,
  referenceIso = WORKSPACE_META.referenceIso,
}) {
  const blockers = [];
  const sourceHealth = evaluateSourceHealth(source, referenceIso);
  const expiry = evaluateAdvisoryExpiry(advisory, referenceIso);
  const parity = checkMetadataParity(advisory, translation);
  const warnings = detectOmittedWarnings(advisory, langCode, translation?.text || '');
  const stale = isTranslationStale(advisory, translation);

  if (sourceHealth.status === 'unavailable') {
    blockers.push('Official source is unavailable — do not approve unverified advice.');
  }
  if (sourceHealth.status === 'stale') {
    blockers.push('Official source verification is stale — re-verify against the official portal first.');
  }
  if (expiry.isExpired) {
    blockers.push('Advisory has expired — mark as superseded instead of approving for active sharing.');
  }
  if (!translation?.text || !translation.text.trim()) {
    blockers.push('Translation text is empty.');
  }
  if (translation?.origin === 'machine_draft') {
    blockers.push(
      'Machine-generated translations cannot be approved as final. A human reviewer must verify and switch origin to human-reviewed.',
    );
  }
  if (stale) {
    blockers.push(
      `Translation is stale (covers source revision ${translation?.translatedFromRevision || 0}, current source is revision ${advisory?.sourceRevision || 1}).`,
    );
  }
  if (!parity.allMatch) {
    blockers.push(
      `Preserved metadata mismatch: ${parity.mismatches.map((m) => m.label).join(', ')}.`,
    );
  }
  if (!warnings.complete) {
    blockers.push(
      `Omitted critical warning(s): ${warnings.omitted.map((w) => w.label).join('; ')}.`,
    );
  }
  if (!translation?.precedenceAcknowledged) {
    blockers.push(
      'Original-notice precedence acknowledgement is required before approval.',
    );
  }

  return {
    canApprove: blockers.length === 0,
    blockers,
    sourceHealth,
    expiry,
    parity,
    warnings,
    stale,
  };
}

export function transitionTranslationStatus({
  advisory,
  source,
  langCode,
  translation,
  nextStatus,
  actorRole = 'Editorial reviewer',
  note = '',
  referenceIso = WORKSPACE_META.referenceIso,
  atDisplay = WORKSPACE_META.referenceDisplayIst,
}) {
  const currentStatus = translation.status;
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Cannot transition from "${currentStatus}" to "${nextStatus}".`,
      translation,
    };
  }

  if (nextStatus === 'approved_for_sharing') {
    const readiness = evaluateApprovalReadiness({
      advisory,
      source,
      langCode,
      translation,
      referenceIso,
    });
    if (!readiness.canApprove) {
      return {
        ok: false,
        error: readiness.blockers.join(' '),
        blockers: readiness.blockers,
        translation,
      };
    }
  }

  const redactedNote = redactSensitiveText(note).sanitized.trim();
  const redactedRole = redactSensitiveText(actorRole).sanitized.trim() || 'Editorial reviewer';
  const nextOrigin =
    nextStatus === 'approved_for_sharing' ? 'human_reviewed' : translation.origin;

  const history = Array.isArray(translation.revisionHistory) ? translation.revisionHistory : [];
  const nextRev = history.length + 1;

  return {
    ok: true,
    translation: {
      ...translation,
      origin: nextOrigin,
      status: nextStatus,
      reviewerRole: redactedRole,
      lastUpdatedDisplay: atDisplay,
      revisionHistory: [
        ...history,
        {
          rev: nextRev,
          at: atDisplay,
          sourceRev: advisory.sourceRevision,
          origin: nextOrigin,
          status: nextStatus,
          actorRole: redactedRole,
          note: redactedNote || `Status changed from ${currentStatus} to ${nextStatus}.`,
        },
      ],
    },
  };
}

export function simulateSourceRevision(advisory, { revisedText, revisedArea, revisedExpiryDisplay, note, atDisplay }) {
  const nextRev = Number(advisory.sourceRevision || 1) + 1;
  const updatedTranslations = {};
  Object.entries(advisory.translations || {}).forEach(([lang, entry]) => {
    const history = Array.isArray(entry.revisionHistory) ? entry.revisionHistory : [];
    updatedTranslations[lang] = {
      ...entry,
      status: entry.status === 'superseded' ? 'superseded' : 'stale_source_revised',
      lastUpdatedDisplay: atDisplay || WORKSPACE_META.referenceDisplayIst,
      revisionHistory: [
        ...history,
        {
          rev: history.length + 1,
          at: atDisplay || WORKSPACE_META.referenceDisplayIst,
          sourceRev: nextRev,
          origin: entry.origin,
          status: entry.status === 'superseded' ? 'superseded' : 'stale_source_revised',
          actorRole: 'Source revision watch',
          note:
            redactSensitiveText(note).sanitized.trim() ||
            `Source notice revised to v${nextRev}; existing translation marked stale for re-review.`,
        },
      ],
    };
  });

  return {
    ...advisory,
    previousSourceRevision: advisory.sourceRevision,
    previousSourceText: advisory.authoritativeText,
    sourceRevision: nextRev,
    authoritativeText: revisedText || advisory.authoritativeText,
    affectedArea: revisedArea || advisory.affectedArea,
    expiryTimeDisplay: revisedExpiryDisplay || advisory.expiryTimeDisplay,
    sourceRevisedAtDisplay: atDisplay || WORKSPACE_META.referenceDisplayIst,
    sourceRevisionNote:
      redactSensitiveText(note).sanitized.trim() ||
      `Source updated from v${advisory.sourceRevision} to v${nextRev}.`,
    translations: updatedTranslations,
  };
}

export function buildReviewAuditCsv(advisories, sourceMap, referenceIso = WORKSPACE_META.referenceIso) {
  const header = [
    'advisory_code',
    'authority',
    'source_url',
    'source_status',
    'source_revision',
    'language',
    'origin',
    'review_status',
    'translated_from_revision',
    'stale_translation',
    'metadata_parity',
    'omitted_warnings_count',
  ];
  const rows = [header.map(escapeCsvCell).join(',')];

  for (const adv of advisories) {
    const source = sourceMap.get(adv.sourceId);
    const health = evaluateSourceHealth(source, referenceIso);
    for (const [langCode, tr] of Object.entries(adv.translations || {})) {
      const parity = checkMetadataParity(adv, tr);
      const warnings = detectOmittedWarnings(adv, langCode, tr.text);
      rows.push(
        [
          adv.code,
          adv.authorityName,
          health.safeUrl || 'unavailable',
          health.status,
          adv.sourceRevision,
          langCode,
          tr.origin,
          tr.status,
          tr.translatedFromRevision,
          isTranslationStale(adv, tr) ? 'yes' : 'no',
          parity.allMatch ? 'pass' : 'mismatch',
          warnings.omitted.length,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
  }
  return rows.join('\n');
}

const memoryFallback = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSavedWorkspaceState() {
  const store = getStorage();
  const raw = store
    ? store.getItem(WORKSPACE_META.storageKey)
    : memoryFallback.get(WORKSPACE_META.storageKey) || null;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== WORKSPACE_META.schemaVersion || !parsed.advisories) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveWorkspaceState(advisories, consented) {
  if (!consented) return { saved: false, reason: 'consent_required' };
  const payload = JSON.stringify({
    schemaVersion: WORKSPACE_META.schemaVersion,
    savedAt: WORKSPACE_META.referenceIso,
    advisories,
  });
  const store = getStorage();
  if (store) {
    try {
      store.setItem(WORKSPACE_META.storageKey, payload);
      return { saved: true, backend: 'localStorage' };
    } catch {
      memoryFallback.set(WORKSPACE_META.storageKey, payload);
      return { saved: true, backend: 'memory' };
    }
  }
  memoryFallback.set(WORKSPACE_META.storageKey, payload);
  return { saved: true, backend: 'memory' };
}

export function clearWorkspaceState() {
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(WORKSPACE_META.storageKey);
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
  }
  memoryFallback.delete(WORKSPACE_META.storageKey);
}
