import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { validReview } from '../../services/sourceReviewContract.js';
import { matchJurisdiction } from '../districtHealthReferralNetwork/ingestion.js';
import { authorities, charters, hospitals, standards, topics } from './sources.js';

export const reviewDays = 90;
const label = s => typeof s === 'string' && s.trim().length > 0 && s.length <= 600 && !/[<>]/.test(s);
const key = s => typeof s === 'string' && /^[a-z][a-z0-9-]{2,59}$/.test(s);
const dayOrNull = d => d === null || !!parseDay(d);

// Only editors can supply sources. Validate the issuer and the document, including query parameters.
function officialLink(url, issuer) {
  if (!label(url)) return false;
  if (issuer === 'nha' && url === 'https://nha.gov.in/img/resources/Bronze_Booklet.pdf#page=39') return true;
  try {
    const link = new URL(url);
    if (link.origin !== 'https://' + authorities[issuer].host || link.username || link.password ||
        link.pathname === '/' || link.href !== url) return false;
    if (issuer === 'aiims') return link.pathname === '/index.php/en/citizen-charter' &&
      /^\?id=\d+$/.test(link.search) && !link.hash;
    return !link.search && (!link.hash || /^#page=[1-9]\d*$/.test(link.hash));
  } catch { return false; }
}

/** @typedef {{id:string, version:number, previous:number|null, authority:string,
 * hospital:string|null, title:string, url:string, published:string|null, effective:string|null,
 * expires:string|null, checked:string, availability:'available'|'unavailable',
 * sections:Record<string,string>}} Snapshot */
export function validSnapshot(doc) {
  if (!doc || !key(doc.id) || !key(doc.authority) || !Object.hasOwn(authorities, doc.authority) ||
    !Number.isSafeInteger(doc.version) || doc.version < 1 || doc.previous !== (doc.version === 1 ? null : doc.version - 1) ||
    !label(doc.title) || !officialLink(doc.url, doc.authority) ||
    !['available', 'unavailable'].includes(doc.availability) || !parseDay(doc.checked) ||
    ![doc.published, doc.effective, doc.expires].every(dayOrNull) ||
    (doc.published && doc.published > doc.checked) ||
    (doc.effective && doc.expires && doc.expires < doc.effective)) return false;
  const issuer = authorities[doc.authority];
  if (doc.hospital === null) {
    if (issuer.state !== 'India') return false;
  } else {
    if (!key(doc.hospital) || !Object.hasOwn(hospitals, doc.hospital)) return false;
    const hospital = hospitals[doc.hospital];
    if (hospital.authority !== doc.authority || hospital.state !== issuer.state) return false;
  }
  return !!doc.sections && typeof doc.sections === 'object' && !Array.isArray(doc.sections) &&
    Object.keys(doc.sections).length > 0 && Object.entries(doc.sections)
      .every(([topic, value]) => Object.hasOwn(topics, topic) && label(value));
}

// Normalise the two editorial formats. Only public snapshot fields enter the review store.
function snapshot(raw, standard) {
  const { id, authority, version, previous, published, effective, expires, checked, availability, title, url } = raw;
  const sections = standard ? { [raw.topic]: raw.extract } : raw.sections;
  const doc = { id, authority, hospital: standard ? null : raw.hospital, version, previous, published,
    effective, expires, checked, availability, title, url, sections };
  if (!validSnapshot(doc) || (standard ? raw.hospital != null : !raw.hospital)) return null;
  return Object.freeze({ ...doc, sections: Object.freeze(Object.fromEntries(
    Object.keys(topics).filter(k => Object.hasOwn(sections, k)).map(k => [k, sections[k]]),
  )) });
}

export function ingest(pages, notices = []) {
  const series = new Map();
  const issues = new Map();
  for (const [feed, standard] of [[pages, false], [notices, true]]) {
    if (!Array.isArray(feed)) {
      issues.set('feed', 'Source feed unavailable');
      continue;
    }
    for (const raw of feed) {
      const doc = raw && snapshot(raw, standard);
      if (!doc) {
        issues.set(key(raw?.id) ? raw.id : 'invalid', 'Missing or invalid record');
        continue;
      }
      if (!series.has(doc.id)) series.set(doc.id, new Map());
      const versions = series.get(doc.id);
      const prior = versions.get(doc.version);
      if (prior && JSON.stringify(prior) !== JSON.stringify(doc)) issues.set(doc.id, 'Conflicting versions');
      else versions.set(doc.version, doc);
    }
  }
  const records = [];
  for (const [id, versions] of series) {
    const history = [...versions.values()].sort((a, b) => a.version - b.version);
    const source = history.at(-1);
    if (history.some((v, i) => v.version !== i + 1 || v.authority !== source.authority ||
      v.hospital !== source.hospital || v.checked < history[i - 1]?.checked)) {
      issues.set(id, 'Conflicting scope or incomplete history');
    }
    if (issues.has(id)) continue;
    const state = authorities[source.authority].state;
    records.push(Object.freeze({ id, state, jurisdiction: state, version: source.version,
      source, history: Object.freeze(history) }));
  }
  return { records: Object.freeze(records), partial: issues.size > 0,
    issues: Array.from(issues, ([id, reason]) => ({ id, reason })) };
}

export const directory = ingest(charters, standards);

export function assess(record, review, day) {
  const { source } = record;
  const valid = validReview(review, record);
  const checked = valid && review.checked || source.checked;
  const alerts = [];
  if (!valid) alerts.push('Review unavailable');
  if (source.availability === 'unavailable') alerts.push('Source unavailable');
  if (!parseDay(day) || checked > day || checked < source.checked) alerts.push('Conflicting verification dates');
  if (Date.parse(day) - Date.parse(checked) > reviewDays * 86400000) alerts.push('Stale source');
  if (source.effective && source.effective > day) alerts.push('Future effective date');
  if (source.expires && source.expires < day) alerts.push('Expired source');
  if (valid && review.publication === 'withheld') alerts.push('Withheld by editors');
  const pending = valid ? review.pending : [];
  if (pending.includes('conflict')) alerts.push('Conflicting guidance reported');
  if (pending.includes('broken')) alerts.push('Broken link reported');
  if (pending.includes('changed') || pending.includes('appeal')) alerts.push('Recheck requested');
  return { ...record, checked, alerts, pending, review: valid ? review : null,
    visible: !alerts.some(a => a !== 'Review unavailable') };
}

export function findPolicies(rows, { state, hospital, topic, query, reviewOnly }) {
  const term = query.trim().toLowerCase();
  return rows.filter(row => {
    const doc = row.source;
    if (!matchJurisdiction(row, { state }).matched || (hospital && hospital !== doc.hospital) ||
        (topic && !Object.hasOwn(doc.sections, topic)) || (reviewOnly && !row.alerts.length)) return false;
    return [row.state, hospitals[doc.hospital]?.name, authorities[doc.authority].name, doc.title,
      ...Object.keys(doc.sections).map(k => topics[k]), ...(row.visible ? Object.values(doc.sections) : [])]
      .join(' ').toLowerCase().includes(term);
  }).sort((a, b) => a.state.localeCompare(b.state, 'en') || a.id.localeCompare(b.id, 'en'));
}
