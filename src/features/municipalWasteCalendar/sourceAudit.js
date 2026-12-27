import { freshness } from './engine.js';

export function classifySource(source, now = Date.now()) {
  const state = freshness(source, now);
  const requiredFields = [
    source?.authority,
    source?.jurisdiction,
    source?.reference,
    source?.url,
    source?.publishedAt,
    source?.verifiedAt,
  ];
  const missing = requiredFields.filter((value) => !String(value || '').trim());

  return {
    state,
    missingCount: missing.length,
    complete: missing.length === 0,
    presentableAsCurrent: state === 'current' && missing.length === 0,
    explanation: state === 'current'
      ? 'Verification date is within the review window.'
      : state === 'stale'
        ? 'The verification date is older than the review window.'
        : state === 'superseded'
          ? 'This source has been marked as superseded.'
          : 'This source has not been fully verified.',
  };
}

export function summarizeSources(sources = [], now = Date.now()) {
  const audits = sources.map((source) => classifySource(source, now));

  return {
    total: audits.length,
    current: audits.filter((audit) => audit.state === 'current').length,
    stale: audits.filter((audit) => audit.state === 'stale').length,
    unverified: audits.filter((audit) => audit.state === 'unverified').length,
    superseded: audits.filter((audit) => audit.state === 'superseded').length,
    incomplete: audits.filter((audit) => !audit.complete).length,
  };
}

export function sourceStatusLabel(audit) {
  if (!audit.complete) return 'Incomplete metadata';
  if (audit.state === 'current') return 'Current verification';
  if (audit.state === 'stale') return 'Review overdue';
  if (audit.state === 'superseded') return 'Superseded source';
  return 'Unverified source';
}
