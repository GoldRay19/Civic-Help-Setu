import { safeHttpUrl } from '../../utils/safeContent.js';

/**
 * Schema v1: Jurisdiction -> Authority -> Facility/Work -> Document revisions.
 * Document provenance and review belong to a particular revision, never just a URL.
 * See docs/municipal-accessibility-retrofit.md for field contracts and migration rules.
 */
export const KINDS = {
  announcement: 'Announcement', budget_estimate: 'Budget estimate', budget_approval: 'Budget approval',
  tender: 'Tender', work_order: 'Work order', progress: 'Progress record',
  completion: 'Completion document', access_change: 'Published access assessment', correction: 'Official correction',
};
export const STATES = {
  missing: 'Missing evidence', conflicting: 'Conflicting records', unavailable: 'Source unavailable',
  stale: 'Stale — recheck required', historical: 'Historical period', future: 'Future period',
  pending: 'Awaiting human review', revise: 'Revision requested', rejected: 'Rejected', retired: 'Retired',
  superseded: 'Superseded revision',
  reviewed: 'Reviewed publication', uncertain: 'Uncertain — editorial review required',
};
export const OBSERVATIONS = {
  missing_document: 'A source document may be missing',
  budget_difference: 'A budget figure may need correction',
  access_barrier: 'An access barrier may remain at a listed site',
  completion_disputed: 'A published completion claim needs clarification',
};
const REVIEW_STATES = ['pending', 'approved', 'revise', 'rejected', 'retired'];
const ID = /^[a-z0-9][a-z0-9-]{0,100}$/;
const isText = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 1500;
export const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const isTimestamp = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v) && isDay(v.slice(0, 10)) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === (v.includes('.') ? v : v.replace('Z', '.000Z'));
const canonical = (v) => JSON.stringify(v, function (_key, value) {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))) : value;
});
export const documentKey = (d) => `${d.id}@${d.revision}`;
export const matchesJurisdiction = (a, b) => Boolean(a && b && a === b);
export const formatAmount = (budget) => budget ? `${new Intl.NumberFormat('en-IN', { style: 'currency', currency: budget.currency, maximumFractionDigits: 2 }).format(budget.amount)} (${budget.basis.replaceAll('_', ' ')})` : 'Not published in indexed record';

export function validateCatalog(data, now = new Date().toISOString()) {
  const errors = [];
  const check = (ok, path) => { if (!ok) errors.push(path); };
  const fields = (item, allowed, path) => check(item && typeof item === 'object' && Object.keys(item).every((key) => allowed.split(' ').includes(key)), `${path}.unknownFields`);
  if (!data || data.schemaVersion !== 1 || !['jurisdictions', 'authorities', 'facilities', 'works', 'documents'].every((key) => Array.isArray(data[key]))) return ['Invalid schema version or collection'];
  for (const collection of ['jurisdictions', 'authorities', 'facilities', 'works']) {
    const seen = new Set();
    data[collection].forEach((item, i) => {
      check(item && typeof item.id === 'string' && ID.test(item.id) && !seen.has(item.id), `${collection}[${i}].id`);
      seen.add(item?.id);
    });
  }
  if (errors.length) return errors;
  const jurisdictions = new Map(data.jurisdictions.map((j) => [j.id, j]));
  const authorities = new Map(data.authorities.map((a) => [a.id, a]));
  const facilities = new Map(data.facilities.map((f) => [f.id, f]));
  const works = new Map(data.works.map((w) => [w.id, w]));
  fields(data, 'schemaVersion jurisdictions authorities facilities works documents', 'catalog');
  data.jurisdictions.forEach((j) => {
    fields(j, 'id country state locality', 'jurisdiction');
    check([j.country, j.state, j.locality].every(isText), `jurisdiction:${j.id}`);
  });
  data.authorities.forEach((a) => {
    fields(a, 'id name jurisdictionId sourceHosts', 'authority');
    check(isText(a.name) && jurisdictions.has(a.jurisdictionId), `authority:${a.id}`);
    check(Array.isArray(a.sourceHosts) && a.sourceHosts.length > 0 && a.sourceHosts.every((host) => typeof host === 'string' && /^[a-z0-9.-]+\.(gov\.in|nic\.in)$/.test(host)), `authority:${a.id}.sourceHosts`);
  });
  const location = (record) => authorities.has(record.authorityId) && jurisdictions.has(record.jurisdictionId) && matchesJurisdiction(authorities.get(record.authorityId).jurisdictionId, record.jurisdictionId);
  data.facilities.forEach((f) => {
    fields(f, 'id name authorityId jurisdictionId', 'facility');
    check(isText(f.name) && location(f), `facility:${f.id}`);
  });
  data.works.forEach((w) => {
    fields(w, 'id title scope authorityId jurisdictionId facilityIds', 'work');
    check(isText(w.title) && isText(w.scope) && location(w) && Array.isArray(w.facilityIds) && w.facilityIds.length > 0 && new Set(w.facilityIds).size === w.facilityIds.length && w.facilityIds.every((id) => facilities.has(id) && matchesJurisdiction(facilities.get(id).jurisdictionId, w.jurisdictionId) && facilities.get(id).authorityId === w.authorityId), `work:${w.id}`);
  });
  const documents = new Map(data.documents.filter(Boolean).map((d) => [documentKey(d), d]));
  const sourceIdentities = new Map();
  data.documents.forEach((d, i) => {
    const path = `document[${i}]`;
    if (!d || typeof d !== 'object') { errors.push(path); return; }
    fields(d, 'id revision workId authorityId jurisdictionId facilityIds kind title summary url locator publicationDate effectiveFrom effectiveTo retrievedAt lastCheckedAt refreshDays availability budget parent review', path);
    check(typeof d.id === 'string' && ID.test(d.id) && Number.isSafeInteger(d.revision) && d.revision >= 1, `${path}.identity`);
    check([d.title, d.summary, d.locator].every(isText) && Object.hasOwn(KINDS, d.kind), `${path}.content`);
    const work = works.get(d.workId);
    check(work && location(d) && matchesJurisdiction(work.jurisdictionId, d.jurisdictionId) && work.authorityId === d.authorityId, `${path}.jurisdiction`);
    check(Array.isArray(d.facilityIds) && d.facilityIds.length > 0 && new Set(d.facilityIds).size === d.facilityIds.length && d.facilityIds.every((id) => work?.facilityIds.includes(id)), `${path}.facilityScope`);
    const url = safeHttpUrl(d.url);
    const hosts = authorities.get(d.authorityId)?.sourceHosts;
    check(url && url.startsWith('https:') && !new URL(url).port && Array.isArray(hosts) && hosts.includes(new URL(url).hostname), `${path}.officialUrl`);
    ['publicationDate', 'effectiveFrom', 'effectiveTo'].forEach((key) => check(d[key] === null || isDay(d[key]), `${path}.${key}`));
    check(!d.publicationDate || d.publicationDate <= now.slice(0, 10), `${path}.futurePublication`);
    check(!d.effectiveTo || (d.effectiveFrom && d.effectiveFrom <= d.effectiveTo), `${path}.effectivePeriod`);
    check(isTimestamp(d.retrievedAt) && isTimestamp(d.lastCheckedAt) && Date.parse(d.retrievedAt) <= Date.parse(d.lastCheckedAt) && Date.parse(d.lastCheckedAt) <= Date.parse(now), `${path}.retrievalDates`);
    check(Number.isInteger(d.refreshDays) && d.refreshDays >= 1 && d.refreshDays <= 366, `${path}.refreshDays`);
    check(['available', 'unavailable'].includes(d.availability), `${path}.availability`);
    const review = d.review;
    fields(review, 'state at reviewer reason flags', `${path}.review`);
    check(review && REVIEW_STATES.includes(review.state) && isText(review.reason) && Array.isArray(review.flags) && review.flags.every((f) => ['conflict', 'privacy', 'legal'].includes(f)), `${path}.review`);
    if (review && review.state !== 'pending') check(isText(review.reviewer) && isTimestamp(review.at) && Date.parse(review.at) >= Date.parse(d.retrievedAt) && Date.parse(review.at) <= Date.parse(now), `${path}.reviewDecision`);
    if (review?.state === 'pending') check(review.at === null && review.reviewer === null, `${path}.pendingReview`);
    if (review?.state === 'approved') check(review.flags?.length === 0 && d.availability === 'available', `${path}.approvalBlockers`);
    if (d.budget !== null) {
      fields(d.budget, 'amount currency basis', `${path}.budget`);
      check(d.budget && Number.isSafeInteger(d.budget.amount) && d.budget.amount >= 0 && d.budget.currency === 'INR' && ['estimate', 'revised_estimate', 'approved', 'tender_value', 'reported_spend'].includes(d.budget.basis), `${path}.budget`);
      const bases = { budget_estimate: ['estimate', 'revised_estimate'], budget_approval: ['approved'], tender: ['tender_value'], progress: ['reported_spend'], completion: ['reported_spend'] };
      check(bases[d.kind]?.includes(d.budget?.basis), `${path}.budgetBasis`);
    }
    if (d.parent !== null) {
      fields(d.parent, 'id revision', `${path}.parent`);
      const parent = documents.get(documentKey(d.parent || {}));
      check(parent && parent.workId === d.workId && documentKey(parent) !== documentKey(d), `${path}.parent`);
    }
    if (['completion', 'access_change'].includes(d.kind)) check(isDay(d.publicationDate), `${path}.completionDate`);
    if (d.kind === 'correction') check(d.parent !== null, `${path}.correctionReference`);
    if (d.kind === 'access_change') {
      const parent = documents.get(documentKey(d.parent || {}));
      check(parent?.kind === 'completion' && Array.isArray(d.facilityIds) && d.facilityIds.every((id) => parent.facilityIds?.includes(id)), `${path}.completionReference`);
    }
    // Prevent circular source dependencies, including multi-record cycles.
    const seen = new Set([documentKey(d)]);
    let parent = d.parent;
    while (parent && documents.has(documentKey(parent))) {
      const key = documentKey(parent);
      if (seen.has(key)) { errors.push(`${path}.cyclicReference`); break; }
      seen.add(key);
      parent = documents.get(key).parent;
    }
    const identity = canonical([d.workId, d.kind, Array.isArray(d.facilityIds) ? [...d.facilityIds].sort() : [], url, d.locator, d.publicationDate, d.effectiveFrom, d.effectiveTo, d.budget?.basis]);
    check(!sourceIdentities.has(identity) || sourceIdentities.get(identity) === d.id, `${path}.duplicateSourceIdentity`);
    sourceIdentities.set(identity, d.id);
  });
  return errors;
}

/** Pure, atomic import. Same identity and content is a no-op; collisions are quarantined. */
export function ingestCatalog(input, previous = null, now = new Date().toISOString()) {
  const errors = validateCatalog(input, now);
  if (errors.length) throw new Error(`Invalid retrofit catalog: ${errors.join(', ')}`);
  if (previous && validateCatalog(previous.catalog, now).length) throw new Error('Invalid previous catalog');
  const result = structuredClone(input);
  if (previous) {
    for (const collection of ['jurisdictions', 'authorities', 'facilities', 'works']) {
      const old = new Map(previous.catalog[collection].map((item) => [item.id, item]));
      for (const item of result[collection]) {
        if (old.has(item.id) && canonical(old.get(item.id)) !== canonical(item)) throw new Error(`Registry identity changed: ${collection}`);
        old.set(item.id, item);
      }
      result[collection] = [...old.values()];
    }
  }
  const documents = new Map();
  const conflicts = [...(previous?.conflicts || [])];
  let duplicates = 0;
  for (const doc of [...(previous?.catalog.documents || []), ...result.documents]) {
    const key = documentKey(doc);
    const old = documents.get(key);
    const lineage = [...documents.values()].find((item) => item.id === doc.id);
    if (lineage && ['workId', 'authorityId', 'jurisdictionId', 'kind'].some((field) => lineage[field] !== doc[field])) throw new Error('Document identity cannot move between works, authorities or categories');
    if (old && canonical(old) === canonical(doc)) { duplicates++; continue; }
    if (old) {
      if (!conflicts.some((c) => c.key === key && canonical(c.incoming) === canonical(doc))) conflicts.push({ key, reason: 'Different content for the same immutable revision', incoming: structuredClone(doc) });
      continue;
    }
    documents.set(key, structuredClone(doc));
  }
  result.documents = [...documents.values()].sort((a, b) => a.id.localeCompare(b.id) || a.revision - b.revision);
  if (validateCatalog(result, now).length) throw new Error('Merged catalog contains invalid references or duplicate source identities');
  return { catalog: result, conflicts, duplicates };
}

export function latestDocuments(data, workId) {
  const latest = new Map();
  data.documents.filter((d) => !workId || d.workId === workId).forEach((d) => {
    if (!latest.has(d.id) || latest.get(d.id).revision < d.revision) latest.set(d.id, d);
  });
  return [...latest.values()];
}

function publicDocument(doc) {
  if (!doc.review.flags.includes('privacy')) return structuredClone(doc);
  return { id: doc.id, revision: doc.revision, workId: doc.workId, kind: doc.kind, withheld: 'Content withheld for privacy review', reviewState: doc.review.state };
}

export function documentStates(doc, imported, now = new Date().toISOString()) {
  const states = [];
  const peers = latestDocuments(imported.catalog, doc.workId);
  if (peers.some((other) => other.id === doc.id && other.revision > doc.revision)) states.push('superseded');
  const contradictory = doc.budget && peers.some((other) => other.id !== doc.id && other.kind === doc.kind && canonical([...other.facilityIds].sort()) === canonical([...doc.facilityIds].sort()) && other.budget?.basis === doc.budget.basis && other.effectiveFrom === doc.effectiveFrom && other.effectiveTo === doc.effectiveTo && other.budget.amount !== doc.budget.amount && !['retired', 'rejected'].includes(other.review.state));
  const corrected = peers.some((other) => other.kind === 'correction' && other.parent && documentKey(other.parent) === documentKey(doc) && !['retired', 'rejected'].includes(other.review.state));
  if (imported.conflicts.some((c) => c.key === documentKey(doc)) || doc.review.flags.includes('conflict') || contradictory || corrected) states.push('conflicting');
  if (doc.review.flags.some((f) => ['privacy', 'legal'].includes(f))) states.push('uncertain');
  if (doc.availability === 'unavailable') states.push('unavailable');
  const oldestCheck = Math.min(Date.parse(doc.lastCheckedAt), doc.review.at ? Date.parse(doc.review.at) : Infinity);
  if (Date.parse(now) - oldestCheck > doc.refreshDays * 86400000) states.push('stale');
  if (doc.effectiveTo && doc.effectiveTo < now.slice(0, 10)) states.push('historical');
  if (doc.effectiveFrom && doc.effectiveFrom > now.slice(0, 10)) states.push('future');
  states.push(doc.review.state === 'approved' ? 'reviewed' : doc.review.state);
  return states;
}

export function workSummary(work, imported, now) {
  const docs = latestDocuments(imported.catalog, work.id).filter((d) => !['retired', 'rejected'].includes(d.review.state));
  const usable = docs.filter((d) => documentStates(d, imported, now).every((s) => ['reviewed', 'historical'].includes(s)));
  const evidence = (kind) => usable.filter((d) => d.kind === kind).sort((a, b) => (b.publicationDate || '').localeCompare(a.publicationDate || '') || a.id.localeCompare(b.id))[0];
  const completion = evidence('completion');
  const completedSites = new Set(usable.filter((d) => d.kind === 'completion').flatMap((d) => d.facilityIds));
  const supporting = completion || evidence('progress') || evidence('work_order') || evidence('tender') || evidence('budget_approval') || evidence('budget_estimate') || evidence('announcement');
  const stage = completion ? work.facilityIds.every((id) => completedSites.has(id)) ? 'Completion reported by authority' : 'Partial completion reported — remaining sites unverified' : supporting?.kind === 'progress' ? 'Work reported in progress' : supporting?.kind === 'work_order' ? 'Work ordered — completion not established' : supporting ? 'Planned — completion not established' : 'Status unverified — completion not established';
  const missing = ['budget_approval', 'tender', 'work_order', 'completion', 'access_change', 'correction'].filter((kind) => !docs.some((d) => d.kind === kind));
  return { stage, supporting, missing, documents: docs, access: evidence('access_change'), completedSites: [...completedSites] };
}

export function searchWorks(imported, { query = '', jurisdiction = '', status = '', kind = '', sort = 'title' } = {}, now) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return imported.catalog.works.filter((work) => {
    if (jurisdiction && !matchesJurisdiction(work.jurisdictionId, jurisdiction)) return false;
    const docs = latestDocuments(imported.catalog, work.id);
    const names = imported.catalog.facilities.filter((f) => work.facilityIds.includes(f.id)).map((f) => f.name);
    const haystack = [work.title, work.scope, ...names, ...docs.filter((d) => !d.review.flags.includes('privacy')).map((d) => `${d.title} ${d.summary} ${d.locator}`)].join(' ').toLowerCase();
    return words.every((word) => haystack.includes(word)) && docs.some((d) => (!kind || d.kind === kind) && (!status || documentStates(d, imported, now).includes(status))) || (!words.length && !kind && !status && !docs.length);
  }).sort((a, b) => {
    if (sort === 'latest') {
      const latest = (work) => latestDocuments(imported.catalog, work.id).map((d) => d.publicationDate || d.effectiveFrom || '').sort().at(-1) || '';
      const dates = latest(b).localeCompare(latest(a));
      if (dates) return dates;
    }
    return a.title.localeCompare(b.title, 'en') || a.id.localeCompare(b.id);
  });
}

export function compareVersions(before, after) {
  if (before.id !== after.id || before.revision >= after.revision) throw new Error('Select increasing revisions of the same document');
  return ['title', 'summary', 'url', 'locator', 'facilityIds', 'publicationDate', 'effectiveFrom', 'effectiveTo', 'budget', 'availability', 'lastCheckedAt', 'review', 'parent'].filter((field) => canonical(before[field]) !== canonical(after[field])).map((field) => ({ field, before: before[field], after: after[field] }));
}

/** Repository maintainer helper; never exposed as a browser privilege switch. */
export function reviewRevision(doc, { state, reviewer, reason, at, flags = [] }) {
  if (!['approved', 'revise', 'rejected', 'retired'].includes(state) || !isText(reviewer) || !isText(reason) || !isTimestamp(at) || Date.parse(at) < Date.parse(doc.lastCheckedAt) || !Array.isArray(flags) || flags.some((f) => !['conflict', 'privacy', 'legal'].includes(f))) throw new Error('A dated reviewer decision and reason are required');
  if (state === 'approved' && (flags.length || doc.review.flags.length || doc.availability !== 'available' || Date.parse(at) - Date.parse(doc.lastCheckedAt) > doc.refreshDays * 86400000)) throw new Error('Resolve review blockers and refresh the source before approval');
  return { ...structuredClone(doc), revision: doc.revision + 1, review: { state, reviewer, reason, at, flags } };
}

export function createObservation(workId, category, date, data) {
  if (!data.works.some((w) => w.id === workId) || !Object.hasOwn(OBSERVATIONS, category) || !isDay(date)) throw new Error('Select a listed work, correction category and valid date');
  return { workId, category, date, status: 'Unverified resident observation — not an official inspection' };
}

export function evidenceBundle(imported, workIds, observations = [], now = new Date().toISOString()) {
  const works = imported.catalog.works.filter((w) => workIds.includes(w.id));
  const documents = imported.catalog.documents.filter((d) => workIds.includes(d.workId));
  // Whitelist observation fields: arbitrary notes, identities and attachments cannot enter exports.
  const safeObservations = observations.filter((o) => workIds.includes(o.workId)).map((o) => createObservation(o.workId, o.category, o.date, imported.catalog));
  return {
    schemaVersion: 1, generatedAt: now,
    notice: 'Published claims with source and review dates. No compliance certification or official submission. Missing evidence does not prove that work was not done. Amounts are not summed across scopes or periods.',
    jurisdictions: imported.catalog.jurisdictions.filter((j) => works.some((w) => w.jurisdictionId === j.id)),
    authorities: imported.catalog.authorities.filter((a) => works.some((w) => w.authorityId === a.id)),
    facilities: imported.catalog.facilities.filter((f) => works.some((w) => w.facilityIds.includes(f.id))),
    works: works.map((w) => ({ ...w, stage: workSummary(w, imported, now).stage, missingEvidence: workSummary(w, imported, now).missing })),
    documents: documents.map((d) => ({ ...publicDocument(d), states: documentStates(d, imported, now) })),
    conflicts: imported.conflicts.filter((c) => documents.some((d) => documentKey(d) === c.key)).map((c) => ({ key: c.key, reason: c.reason, incoming: publicDocument(c.incoming) })),
    residentObservations: safeObservations,
  };
}
