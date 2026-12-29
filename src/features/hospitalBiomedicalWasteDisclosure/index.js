import { validateDocument, validDate, validTimestamp, REVIEW_REASONS } from './schema.js';

const DAY = 86400000;
const contentKeys = ['seriesId', 'version', 'authorityId', 'facilityId', 'jurisdictionId',
  'type', 'title', 'reference', 'sourceUrl', 'sourcePage', 'publishedOn', 'effectiveFrom', 'effectiveTo', 'sourceDigest'];

function contentIdentity(doc) {
  return JSON.stringify(contentKeys.map((key) => doc[key] ?? null));
}

// The adapter accepts public metadata only. Network retrieval is performed by the
// editorial source reviewer; an HTTP response alone never establishes publication.
export function stageSource(state, candidate, catalog) {
  const errors = validateDocument(candidate, catalog);
  if (errors.length) return { state, outcome: 'invalid', errors };
  const existing = [...state.documents, ...state.pending.map((item) => item.document)];
  const series = existing.filter((d) => d.seriesId === candidate.seriesId);
  if (series.some((d) => d.facilityId !== candidate.facilityId || d.authorityId !== candidate.authorityId
    || d.type !== candidate.type || d.jurisdictionId !== candidate.jurisdictionId)) {
    return { state, outcome: 'invalid', errors: ['Series identity changed'] };
  }
  const sameVersion = existing.find((d) => d.seriesId === candidate.seriesId && d.version === candidate.version);
  if (sameVersion) {
    if (contentIdentity(sameVersion) === contentIdentity(candidate)) return { state, outcome: 'duplicate' };
    const conflict = { recordId: sameVersion.id, reason: 'conflict', candidate: { ...candidate } };
    return { state: { ...state, conflicts: [...(state.conflicts ?? []), conflict] },
      outcome: 'conflict', errors: ['Version content differs; editorial review required'] };
  }
  if (existing.some((d) => d.id === candidate.id)) return { state, outcome: 'invalid', errors: ['Duplicate ID'] };
  if (series.some((d) => d.version > candidate.version)) return { state, outcome: 'older_version' };
  const reason = series.length ? 'source_update' : 'new_source';
  const item = { document: { ...candidate }, reason };
  return { state: { ...state, pending: [...state.pending, item] }, outcome: 'pending', item };
}

// Call only from a trusted editorial integration. No public UI grants this role.
export function reviewSource(state, id, decision, reviewer, catalog) {
  if (!reviewer?.roles?.includes('editor') || !validDate(reviewer.reviewedOn)) throw new Error('Editor review required');
  const item = state.pending.find((entry) => entry.document.id === id);
  if (!item) throw new Error('Unknown pending record');
  if (!['approve', 'hold', 'reject'].includes(decision)) throw new Error('Invalid decision');
  if (decision === 'hold') {
    if (!REVIEW_REASONS.includes(reviewer.holdReason)) throw new Error('Review reason required');
    return { ...state, pending: state.pending.map((entry) => entry === item
      ? { ...entry, reason: reviewer.holdReason, heldOn: reviewer.reviewedOn } : entry) };
  }
  if (decision === 'approve') {
    if (!reviewer.publicationConfirmed || reviewer.sensitive || reviewer.legalAmbiguity || reviewer.conflict) {
      throw new Error('Publication and ambiguity review required');
    }
    if ((state.conflicts ?? []).some((flag) => state.documents.some((d) => d.id === flag.recordId && d.seriesId === item.document.seriesId))) {
      throw new Error('Resolve series conflict before approval');
    }
    const doc = { ...item.document, reviewedOn: reviewer.reviewedOn };
    if (validateDocument(doc, catalog).length) throw new Error('Invalid reviewed document');
    const latest = state.documents.filter((d) => d.seriesId === doc.seriesId);
    if (latest.some((d) => d.version >= doc.version)) throw new Error('Version already published');
    if (latest.some((d) => state.checks?.[d.id]?.changed
      && state.checks[d.id].digest !== doc.sourceDigest)) throw new Error('Reviewed source digest required');
    return { ...state, documents: [...state.documents, doc],
      pending: state.pending.filter((entry) => entry !== item) };
  }
  return { ...state, pending: state.pending.filter((entry) => entry !== item) };
}

export function ingestSourceFeed(state, rows, catalog) {
  if (!Array.isArray(rows) || rows.length > 1000) throw new Error('Expected at most 1000 public metadata rows');
  const outcomes = [];
  for (const row of rows) {
    const result = stageSource(state, row, catalog);
    state = result.state;
    outcomes.push({ id: typeof row?.id === 'string' ? row.id : null, outcome: result.outcome });
  }
  return { state, outcomes };
}

export function resolveConflict(state, recordId, reviewer) {
  if (!reviewer?.roles?.includes('editor') || !validDate(reviewer.reviewedOn) || !reviewer.resolutionConfirmed) throw new Error('Editor resolution required');
  return { ...state, conflicts: (state.conflicts ?? []).filter((flag) => flag.recordId !== recordId) };
}

export function recordSourceCheck(state, id, check, reviewer) {
  if (!reviewer?.roles?.includes('editor')) throw new Error('Editor review required');
  if (!state.documents.some((d) => d.id === id) || !validTimestamp(check?.checkedAt)
    || !['available', 'unavailable', 'withdrawn'].includes(check.availability)) throw new Error('Invalid check');
  if (check.digest != null && (typeof check.digest !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(check.digest))) throw new Error('Invalid digest');
  const previous = state.checks?.[id];
  const baseline = previous?.digest ?? state.documents.find((d) => d.id === id)?.sourceDigest;
  const changed = Boolean(previous?.changed || (baseline && check.digest && baseline !== check.digest));
  if (previous && previous.checkedAt > check.checkedAt) throw new Error('Older source check');
  return { ...state, checks: { ...state.checks, [id]: {
    checkedAt: check.checkedAt, availability: check.availability, digest: check.digest ?? baseline ?? null, changed,
  } } };
}

export function documentState(doc, documents, checks = {}, today = new Date().toISOString().slice(0, 10), flaggedConflicts = []) {
  const latest = !documents.some((d) => d.seriesId === doc.seriesId && d.version > doc.version);
  const check = checks[doc.id];
  const availability = check?.availability ?? doc.availability;
  const reviewed = doc.reviewedOn;
  const lastChecked = check?.checkedAt.slice(0, 10) ?? doc.retrievedAt.slice(0, 10);
  const age = Math.floor((Date.parse(today) - Date.parse(lastChecked)) / DAY);
  const reviewAge = Math.floor((Date.parse(today) - Date.parse(reviewed)) / DAY);
  const conflicts = documents.filter((other) => other.id !== doc.id && other.seriesId === doc.seriesId
    && other.version === doc.version);
  let sourceState = 'reviewed';
  const overlapping = doc.type === 'authorization' && doc.effectiveFrom && doc.effectiveTo && documents.some((other) =>
    other.id !== doc.id && other.seriesId !== doc.seriesId && other.type === 'authorization'
    && other.facilityId === doc.facilityId && other.effectiveFrom && other.effectiveTo
    && other.effectiveFrom <= doc.effectiveTo && doc.effectiveFrom <= other.effectiveTo
    && !documents.some((newer) => newer.seriesId === other.seriesId && newer.version > other.version));
  if (conflicts.length || overlapping || flaggedConflicts.some((flag) => flag.recordId === doc.id)) sourceState = 'conflicting';
  else if (availability !== 'available') sourceState = 'unavailable';
  else if (check?.changed) sourceState = 'update_pending';
  else if (!Number.isFinite(age) || age < 0 || age > 90 || reviewAge < 0 || reviewAge > 90) sourceState = 'stale';
  const period = doc.type !== 'authorization' ? 'not_applicable'
    : doc.effectiveTo && today > doc.effectiveTo ? 'expired'
      : doc.effectiveFrom && today < doc.effectiveFrom ? 'not_yet_effective'
        : !doc.effectiveFrom || !doc.effectiveTo ? 'period_incomplete' : 'within_published_period';
  return { latest, sourceState, period, reviewedOn: reviewed, lastChecked };
}

export function searchDocuments(documents, catalog, { query = '', jurisdiction = '', type = '' } = {}) {
  const needle = query.trim().toLowerCase();
  return documents.filter((doc) => (!jurisdiction || doc.jurisdictionId === jurisdiction)
    && (!type || doc.type === type) && (!needle || [
      doc.title, doc.reference, catalog.facilities.find((f) => f.id === doc.facilityId)?.name,
      catalog.authorities.find((a) => a.id === doc.authorityId)?.name,
    ].some((value) => value?.toLowerCase().includes(needle))));
}

export function compareDocuments(a, b) {
  return contentKeys.filter((key) => (a[key] ?? null) !== (b[key] ?? null))
    .map((field) => ({ field, left: a[field] ?? null, right: b[field] ?? null }));
}

export function evidenceBundle(documents, catalog, checks = {}, today = new Date().toISOString().slice(0, 10), conflicts = [], allDocuments = documents) {
  return {
    schemaVersion: 1, exportedOn: today, notice: 'Index of published records only. No compliance certification.',
    records: documents.map((doc) => ({
      document: doc,
      facility: catalog.facilities.find((f) => f.id === doc.facilityId),
      authority: catalog.authorities.find((a) => a.id === doc.authorityId)?.name,
      jurisdiction: catalog.jurisdictions.find((j) => j.id === doc.jurisdictionId)?.name,
      indexState: documentState(doc, allDocuments, checks, today, conflicts),
      sourceCheck: checks[doc.id] ?? null,
    })),
  };
}
