/**
 * Role-aware administrative review workflow and deterministic duplicate detection
 * for submitted public centre/notice information (#5797).
 *
 * NOTE: Client-side simulation only — demonstrates governance controls without
 * claiming server authentication or official government authority.
 */

import { validatePublicSubmissionInput } from './schema.js';
import { redactSensitiveText } from './privacy.js';

export const REVIEW_PERMISSIONS = Object.freeze({
  citizen: Object.freeze({
    submit: false,
    flagDuplicate: false,
    requestEvidence: false,
    approveLocal: false,
    reject: false,
  }),
  contributor: Object.freeze({
    submit: true,
    flagDuplicate: false,
    requestEvidence: false,
    approveLocal: false,
    reject: false,
  }),
  reviewer: Object.freeze({
    submit: true,
    flagDuplicate: true,
    requestEvidence: true,
    approveLocal: false,
    reject: false,
  }),
  admin: Object.freeze({
    submit: true,
    flagDuplicate: true,
    requestEvidence: true,
    approveLocal: true,
    reject: true,
  }),
});

export function getRolePermissions(role) {
  return REVIEW_PERMISSIONS[role] || REVIEW_PERMISSIONS.citizen;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'was', 'has',
  'have', 'into', 'demo', 'record', 'update', 'centre', 'center', 'anganwadi',
  'public', 'notice', 'same', 'already', 'listed', 'reports', 'cluster',
]);

function tokenize(text) {
  const cleaned = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ');
  return new Set(
    cleaned
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t)),
  );
}

export function jaccardSimilarity(textA, textB) {
  const a = tokenize(textA);
  const b = tokenize(textB);
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : Number((intersection / union).toFixed(2));
}

function normalizeCode(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

/**
 * Checks a candidate public-info submission against existing centre records,
 * existing source documents, and other queued submissions in the SAME jurisdiction.
 */
export function detectDuplicates(candidate, centres = [], submissions = [], sources = []) {
  const matches = [];
  const candCode = normalizeCode(candidate?.noticeCode);
  const candText = `${candidate?.title || ''} ${candidate?.summary || ''} ${candidate?.proposedSchedule || ''}`;
  const candUrl = String(candidate?.sourceUrl || '').trim().toLowerCase();

  for (const centre of centres) {
    if (centre.jurisdictionId !== candidate.jurisdictionId) continue;
    const targetText = `${centre.name} ${centre.areaLabel} ${centre.growthMonitoringSchedule || ''}`;
    const score = jaccardSimilarity(candText, targetText);
    const reasons = [];
    if (score >= 0.25) {
      reasons.push(`Matching location/schedule wording (score ${score})`);
    }
    const centreSourceCodes = (centre.sourceIds || [])
      .map((sid) => sources.find((s) => s.id === sid)?.documentCode)
      .filter(Boolean)
      .map(normalizeCode);
    if (candCode && centreSourceCodes.includes(candCode)) {
      reasons.push(`Matches active/indexed notice code ${candCode}`);
    }
    if (reasons.length > 0) {
      matches.push({
        targetType: 'centre',
        targetId: centre.id,
        title: centre.name,
        score: Math.max(score, candCode && centreSourceCodes.includes(candCode) ? 0.9 : score),
        reasons,
      });
    }
  }

  for (const existing of submissions) {
    if (existing.id === candidate.id) continue;
    if (existing.jurisdictionId !== candidate.jurisdictionId) continue;
    const exCode = normalizeCode(existing.noticeCode);
    const exText = `${existing.title} ${existing.summary} ${existing.proposedSchedule || ''}`;
    const exUrl = String(existing.sourceUrl || '').trim().toLowerCase();
    const score = jaccardSimilarity(candText, exText);
    const reasons = [];
    if (candCode && exCode && candCode === exCode) {
      reasons.push(`Same notice code ${candCode} already queued`);
    }
    if (candUrl && exUrl && candUrl === exUrl && score >= 0.2) {
      reasons.push('Same official source URL with overlapping description');
    }
    if (score >= 0.45) {
      reasons.push(`High text overlap with queued submission (score ${score})`);
    }
    if (reasons.length > 0) {
      matches.push({
        targetType: 'submission',
        targetId: existing.id,
        title: existing.title,
        score: Math.max(score, candCode && exCode && candCode === exCode ? 0.92 : score),
        reasons,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return {
    hasLikelyDuplicate: matches.some((m) => m.score >= 0.45),
    matches: matches.slice(0, 5),
  };
}

export function createPublicSubmission({
  input,
  actorRole,
  jurisdictions,
  existingCentres,
  existingSubmissions,
  sources,
  timestamp = new Date().toISOString(),
}) {
  const perms = getRolePermissions(actorRole);
  if (!perms.submit) {
    return {
      ok: false,
      errors: ['Current role cannot submit public updates. Switch to Contributor, Reviewer, or Admin preview role.'],
    };
  }
  const validation = validatePublicSubmissionInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, sensitiveIssues: validation.sensitiveIssues };
  }
  const jur = (jurisdictions || []).find((j) => j.id === input.jurisdictionId);
  if (!jur) {
    return { ok: false, errors: ['Selected jurisdiction is not recognized.'] };
  }
  const draftId = `sub-local-${Date.now().toString(36)}`;
  const record = {
    id: draftId,
    title: validation.cleanTitle,
    category: input.category,
    jurisdictionId: jur.id,
    authorityId: jur.authorityId,
    noticeCode: redactSensitiveText(String(input.noticeCode || ''), { max: 48, multiline: false }).text,
    proposedSchedule: redactSensitiveText(String(input.proposedSchedule || ''), { max: 140, multiline: false }).text,
    sourceUrl: validation.cleanUrl,
    summary: validation.cleanSummary,
    submittedByRole: actorRole,
    submittedAt: timestamp,
    status: 'pending_review',
    reviewerNote: '',
    dataKind: 'illustrative_demo',
  };

  const duplicateCheck = detectDuplicates(record, existingCentres, existingSubmissions, sources);
  if (duplicateCheck.hasLikelyDuplicate) {
    record.status = 'duplicate_flagged';
  }

  return {
    ok: true,
    submission: record,
    duplicateCheck,
    auditEvent: {
      id: `evt-sub-${draftId}`,
      recordId: record.id,
      timestamp,
      previousStatus: null,
      status: record.status,
      actorType: 'public_review',
      sourceId: null,
      dataKind: 'local_draft',
      summary: duplicateCheck.hasLikelyDuplicate
        ? `Public update queued and auto-flagged as likely duplicate (${duplicateCheck.matches[0]?.targetId}).`
        : 'Public update queued for administrative review (local session only).',
    },
  };
}

export function transitionSubmission({
  submission,
  nextStatus,
  actorRole,
  reviewerNote = '',
  timestamp = new Date().toISOString(),
}) {
  const perms = getRolePermissions(actorRole);
  const roleGate = {
    duplicate_flagged: perms.flagDuplicate,
    needs_evidence: perms.requestEvidence,
    approved_local: perms.approveLocal,
    rejected: perms.reject,
  };
  if (!roleGate[nextStatus]) {
    return {
      ok: false,
      error: `Role "${actorRole}" does not have permission to move a submission to "${nextStatus}".`,
    };
  }
  const cleanNote = redactSensitiveText(String(reviewerNote || ''), {
    max: 280,
    multiline: true,
  }).text;
  if (['rejected', 'needs_evidence', 'duplicate_flagged'].includes(nextStatus) && cleanNote.length < 6) {
    return {
      ok: false,
      error: 'Provide a short non-identifying reviewer rationale (at least 6 characters).',
    };
  }
  const updated = {
    ...submission,
    status: nextStatus,
    reviewerNote: cleanNote || submission.reviewerNote || '',
    reviewedByRole: actorRole,
    reviewedAt: timestamp,
  };
  return {
    ok: true,
    submission: updated,
    auditEvent: {
      id: `evt-rev-${submission.id}-${Date.now().toString(36)}`,
      recordId: submission.id,
      timestamp,
      previousStatus: submission.status,
      status: nextStatus,
      actorType: 'public_review',
      sourceId: null,
      dataKind: 'local_draft',
      summary: `Role "${actorRole}" set submission status to ${nextStatus}.${cleanNote ? ` Note: ${cleanNote}` : ''}`,
    },
  };
}
