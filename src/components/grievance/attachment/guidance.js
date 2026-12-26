import { safeHttpUrl } from '../../../utils/safeContent';

export const history = [{
  version: 1, scope: 'IN-CPGRAMS', authority: 'Department of Administrative Reforms & Public Grievances',
  jurisdiction: 'India · CPGRAMS only', title: 'CPGRAMS grievance portal',
  url: 'https://pgportal.gov.in/', updated: '2026-12-24', checked: '2026-12-26T06:15:54Z',
  status: 'verified', note: 'Portal reference only. Check the receiving office’s current attachment requirements separately.',
}];

export function reviewHistory(rows, now = Date.now()) {
  if (!Array.isArray(rows) || !rows.length) throw Error('Missing source');
  const seen = new Set();
  return rows.map((row, i) => {
    if (row.scope !== 'IN-CPGRAMS' || row.version !== i + 1 || seen.has(row.updated) ||
        safeHttpUrl(row.url) !== 'https://pgportal.gov.in/' ||
        ![row.authority, row.title, row.note, row.jurisdiction].every(s => typeof s === 'string' && s.trim()) ||
        row.jurisdiction !== 'India · CPGRAMS only' ||
        !Number.isFinite(Date.parse(row.updated)) || new Date(row.updated).toISOString().slice(0, 10) !== row.updated ||
        !Number.isFinite(Date.parse(row.checked)) || new Date(row.checked).toISOString().replace('.000Z', 'Z') !== row.checked ||
        row.checked.slice(0, 10) < row.updated || Date.parse(row.checked) > now ||
        (i && rows[i - 1].updated >= row.updated) ||
        !['verified', 'unverified', 'conflicting', 'unavailable', 'incomplete', 'superseded'].includes(row.status))
      throw Error('Invalid source');
    seen.add(row.updated);
    const flags = [];
    if (i < rows.length - 1) flags.push('superseded');
    if (row.status !== 'verified') flags.push(row.status);
    if (now - Date.parse(row.checked) >= 90 * 86400000) flags.push('stale');
    return { ...row, label: flags.join(' · ') || 'verified historical reference' };
  });
}
