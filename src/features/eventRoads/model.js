import { safeHttpUrl } from '../../utils/safeContent';
import { parseAsOfTimestamp } from '../../services/publicNoticeArchiveService';
export const authorities = {
  northGoa: {
    name: 'District Magistrate, North Goa',
    jurisdiction: 'District · North Goa, Goa',
    host: 'dip.goa.gov.in',
  },
  goaPolice: {
    name: 'Goa Police',
    jurisdiction: 'State agency · Panaji, Goa',
    host: 'www.goa.gov.in',
  },
};
export const emergencySource = {
  authority: 'Government of Goa',
  jurisdiction: 'State · Goa',
  url: 'https://www.goa.gov.in/department/goa-police/',
  published: null,
  effective: null,
  checked: '2026-12-27T06:13:00Z',
  status: 'verified',
};
const text = (s) => typeof s === 'string' && !!s.trim();
export function day(s) {
  return (
    text(s) &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(parseAsOfTimestamp(s)) &&
    new Date(parseAsOfTimestamp(s)).toISOString().startsWith(s)
  );
}
export function today(now = Date.now()) {
  return new Date(now + 330 * 60000).toISOString().slice(0, 10);
}
export function buildIndex(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Missing index');
  const ids = new Set(),
    seen = new Map();
  return rows.map((row) => {
    if (
      !Object.hasOwn(authorities, row.scope) ||
      !text(row.title) ||
      !text(row.id) ||
      ids.has(row.id) ||
      !Array.isArray(row.versions) ||
      !row.versions.length
    )
      throw Error('Invalid notice');
    ids.add(row.id);
    const authority = authorities[row.scope];
    const versions = row.versions.map((v, i) => {
      const url = safeHttpUrl(v.url);
      const u = new URL(url);
      u.hash = '';
      if (
        u.username ||
        u.password ||
        (v.endCondition != null && !text(v.endCondition)) ||
        u.protocol !== 'https:' ||
        u.host !== authority.host ||
        (seen.has(u.href) && seen.get(u.href) !== row.id) ||
        v.version !== i + 1 ||
        ![v.note, v.reviewer].every(text) ||
        ![
          'verified',
          'unavailable',
          'conflicting',
          'cancelled',
          'unverified',
          'superseded',
          'incomplete',
        ].includes(v.status) ||
        ![v.published, v.effective, v.lastDay].every(
          (d) => d === null || day(d),
        ) ||
        (v.start !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.start)) ||
        !day(v.checked.slice(0, 10)) ||
        !/^.{10}T([01]\d|2[0-3]):[0-5]\d:[0-5]\dZ$/.test(v.checked)
      )
        throw Error('Invalid source');
      seen.set(u.href, row.id);
      const previous = row.versions[i - 1];
      const flags = [];
      if (i < row.versions.length - 1) flags.push('superseded');
      if (v.status !== 'verified') flags.push(v.status);
      if (
        ![
          v.published,
          v.effective,
          v.lastDay,
          v.start,
          v.endCondition,
          v.road,
          v.from,
          v.to,
          v.restriction,
          v.direction,
          v.emergency,
        ].every(text) ||
        !Array.isArray(v.via) ||
        !v.via.length ||
        !v.via.every(text)
      )
        flags.push('incomplete');
      if (
        (v.lastDay && v.effective > v.lastDay) ||
        v.published > today(Date.parse(v.checked)) ||
        Date.parse(v.checked) > now ||
        (previous &&
          (previous.checked > v.checked ||
            (v.published && previous.published > v.published)))
      )
        flags.push('conflicting dates');
      const historical = !!v.lastDay && v.lastDay < today(now);
      const showMap = !flags.length;
      if (historical) flags.push('historical');
      if (now - Date.parse(v.checked) >= 86400000) flags.push('stale');
      return {
        ...v,
        url,
        flags,
        showMap: showMap && (historical || !flags.length),
      };
    });
    return {
      id: row.id,
      title: row.title,
      scope: row.scope,
      authority,
      versions,
      latest: versions.at(-1),
    };
  });
}
export function filterEvents(rows, scope, date) {
  return rows.filter(
    (r) =>
      (!scope || scope === r.scope) &&
      (!date ||
        (day(date) &&
          r.latest.effective &&
          r.latest.effective <= date &&
          date <= r.latest.lastDay)),
  );
}
export const tasks = [
  'Match the event date, affected road and direction.',
  'Read the latest order and check for amendments with the authority.',
  'Check emergency access instructions before sharing.',
  'Optional · Retain a dated copy of the order privately.',
  'Optional · Keep any response or correction receipt.',
];
export const events = [
  'Notice reviewed',
  'Authority contacted',
  'Correction requested',
  'Reply received',
];
export function append(history, date, event) {
  if (
    !day(date) ||
    date > today() ||
    !events.includes(event) ||
    history.length >= 30 ||
    history.some((x) => x.date === date && x.event === event)
  )
    throw Error('Invalid entry');
  return [...history, { date, event }].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}
export function restore(raw, row) {
  const d = JSON.parse(raw);
  if (
    d.schema !== 1 ||
    d.id !== row.id ||
    d.version !== row.latest.version ||
    !Array.isArray(d.checks) ||
    d.checks.length !== tasks.length ||
    d.checks.some((c) => typeof c !== 'boolean') ||
    !Array.isArray(d.history)
  )
    throw Error('Invalid draft');
  return {
    checks: d.checks,
    history: d.history.reduce((a, e) => append(a, e.date, e.event), []),
  };
}
