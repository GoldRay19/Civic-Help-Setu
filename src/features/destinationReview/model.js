import { DEFAULT_MONITORED_PORTALS, destinationReasons } from '../../services/portalChangeMonitorService';
import { checkLink, sameDestination } from '../../services/linkHealthService';
import { requirePermission } from '../../services/accessControl';
import { safeHttpUrl } from '../../utils/safeContent';

const hosts = {
  'portal-edistrict-delhi': ['delhi.gov.in', 'revenue.delhi.gov.in', 'edistrict.delhi.gov.in', 'edistrict.delhigovt.nic.in'],
  'portal-cpgrams': ['pgportal.gov.in'],
};
const text = s => typeof s === 'string' && !!s.trim();
const day = s => text(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export function buildHistory(source, rows, now = Date.now()) {
  const entry = DEFAULT_MONITORED_PORTALS.find(p => p.sourceId === source);
  if (!entry || !Array.isArray(rows)) throw Error('Unknown portal');
  const seen = new Set();
  const history = rows.filter(r => r.id === source).sort((a, b) => a.version - b.version);
  return history.map((row, i) => {
    const key = row.citation + '/' + row.effective;
    if (seen.has(key) || row.version !== i + 1) throw Error('Duplicate or missing version');
    seen.add(key);
    for (const address of [row.citation, row.destination]) {
      const url = new URL(safeHttpUrl(address));
      if (url.protocol !== 'https:' || !hosts[source].includes(url.host) ||
          url.username || url.password || url.search || url.hash) throw Error('Invalid source');
    }
    if (row.ruleVersion != null && !text(row.ruleVersion)) throw Error("Invalid rule version");
    if (row.jurisdiction !== entry.jurisdiction || ![row.title, row.note, row.issuer].every(text) ||
        !day(row.effective) || !Number.isFinite(Date.parse(row.checked)) ||
        new Date(row.checked).toISOString().replace('.000Z', 'Z') !== row.checked ||
        row.checked.slice(0, 10) < row.effective || Date.parse(row.checked) > now ||
        (i && row.effective < history[i - 1].effective) ||
        !['verified', 'unverified', 'incomplete', 'conflicting', 'unavailable', 'superseded'].includes(row.status))
      throw Error('Invalid evidence');
    const flags = new Set();
    if (row.status !== 'verified') flags.add(row.status);
    if (now - Date.parse(row.checked) >= 90 * 86400000) flags.add('stale');
    if (!sameDestination(entry.url, row.destination)) flags.add('address mismatch');
    if (history.slice(i + 1).some(v => v.citation === row.citation)) flags.add('superseded');
    return { ...row, label: [...flags].join(' · ') || 'verified source snapshot' };
  });
}

// Only a bundled portal can be checked. Never follow or store a redirect target.
export async function probe(source, fetchImpl = fetch) {
  requirePermission('links.check');
  const portal = DEFAULT_MONITORED_PORTALS.find(p => p.sourceId === source);
  if (!portal) throw Error('Unknown portal');
  let redirect = false;
  const result = await checkLink(portal.url, {
    fetchImpl: async (url, options) => {
      const response = await fetchImpl(url, { ...options, redirect: 'manual' });
      redirect = response.type === 'opaqueredirect' || [301, 302, 303, 307, 308].includes(response.status);
      return response;
    },
  });
  const code = result.httpStatus;
  const reason = redirect || result.status === 'redirected' ? 'redirect' :
    code === 410 ? 'expired' : code === 404 ? 'missing' : result.status;
  return { reason, at: result.checkedAt, code };
}

export const tasks = [
  'Compare the listed address and issuing department with the dated official references.',
  'Record the warning or difference without entering personal information.',
  'Keep a redacted screenshot privately if useful.',
  'Ask the issuing office to confirm the current address and responsible department.',
];

export function readDraft(raw) {
  const data = JSON.parse(raw);
  if (!data || Object.keys(data).length !== 2 || !Object.hasOwn(data, 'reason') ||
      typeof data.reason !== 'string' || (data.reason && !Object.hasOwn(destinationReasons, data.reason)) ||
      !Array.isArray(data.checks) || data.checks.length !== tasks.length ||
      !data.checks.every(c => typeof c === 'boolean')) throw Error('Invalid draft');
  return data;
}

// Compare public evidence, never infer an ownership transfer from a new issuer.
export function guideChanges(history) {
  const changes = [];
  for (let i = 1; i < history.length; i++) {
    const before = history[i - 1];
    const after = history[i];
    const fields = [];
    if (!sameDestination(before.destination, after.destination)) fields.push('listed address');
    if (before.issuer !== after.issuer) fields.push('citing authority');
    if (before.status !== after.status) fields.push('verification status');
    if (before.ruleVersion !== after.ruleVersion) fields.push('rule version');
    if (fields.length) changes.push(`v${before.version} → v${after.version} · ${fields.join(', ')}`);
  }
  return changes;
}
