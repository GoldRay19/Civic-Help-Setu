import { freshness } from './engine.js';

export function classifySource(source, now = Date.now()) {
  const state = freshness(source, now);
  const hasAuthority = Boolean(String(source?.authority || '').trim());
  const hasJurisdiction = Boolean(String(source?.jurisdiction || '').trim());
  const hasReference = Boolean(String(source?.reference || '').trim());
  const completeness = [hasAuthority, hasJurisdiction, hasReference, Boolean(source?.url), Boolean(source?.publishedAt), Boolean(source?.verifiedAt)].filter(Boolean).length;
  return {
    state,
    completeness,
    complete: completeness === 6,
    canBePresentedAsVerified: state === 'current' && completeness === 6,
    reviewReasons: [
      !hasAuthority ? 'Authority is missing.' : null,
      !hasJurisdiction ? 'Jurisdiction is missing.' : null,
      !hasReference ? 'Notice or directory reference is missing.' : null,
      !source?.publishedAt ? 'Publication date is not recorded.' : null,
      !source?.verifiedAt ? 'Last verification date is not recorded.' : null,
      state === 'stale' ? 'The recorded verification is older than the review window.' : null,
      state === 'superseded' ? 'This source is marked as superseded.' : null,
      state === 'unverified' ? 'The source has not passed verification.' : null,
    ].filter(Boolean),
  };
}

export function summarizeSourceRegister(sources = [], now = Date.now()) {
  const rows = sources.map((source) => classifySource(source, now));
  return {
    total: rows.length,
    current: rows.filter((row) => row.state === 'current').length,
    stale: rows.filter((row) => row.state === 'stale').length,
    superseded: rows.filter((row) => row.state === 'superseded').length,
    unverified: rows.filter((row) => row.state === 'unverified').length,
    incomplete: rows.filter((row) => !row.complete).length,
    verified: rows.filter((row) => row.canBePresentedAsVerified).length,
  };
}

export function sourceReviewMessage(result) {
  if (!result.total) return 'No source records have been added.';
  if (result.verified === result.total) return 'Every source record has complete metadata and a current verification date.';
  return result.verified + ' of ' + result.total + ' source records meet the completeness and freshness checks.';
}
