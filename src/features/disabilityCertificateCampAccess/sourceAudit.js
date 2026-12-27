import { freshness } from './engine.js';

export function classifySource(source, now = Date.now()) {
  const fields = [
    source?.authority,
    source?.jurisdiction,
    source?.reference,
    source?.url,
    source?.publishedAt,
    source?.verifiedAt,
  ];
  const missingFields = fields.filter((value) => !String(value || '').trim()).length;
  const state = freshness(source, now);

  return {
    state,
    missingFields,
    complete: missingFields === 0,
    verified: state === 'current' && missingFields === 0,
    label: missingFields
      ? 'Incomplete source metadata'
      : state === 'current'
        ? 'Current verification'
        : state === 'stale'
          ? 'Verification review due'
          : state === 'superseded'
            ? 'Superseded source'
            : 'Unverified source',
  };
}

export function summarizeSources(sources = [], now = Date.now()) {
  const audits = sources.map((source) => classifySource(source, now));
  return {
    total: audits.length,
    verified: audits.filter((audit) => audit.verified).length,
    stale: audits.filter((audit) => audit.state === 'stale').length,
    unverified: audits.filter((audit) => audit.state === 'unverified').length,
    superseded: audits.filter((audit) => audit.state === 'superseded').length,
    incomplete: audits.filter((audit) => !audit.complete).length,
  };
}

export function canShowAsOfficial(source, now = Date.now()) {
  return classifySource(source, now).verified;
}
