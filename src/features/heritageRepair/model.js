import { safeHttpUrl } from '../../utils/safeContent';
import { parseAsOfTimestamp } from '../../services/publicNoticeArchiveService';
export const scopes = {
  delhi: {
    authority: 'Government of NCT of Delhi',
    jurisdiction: 'State / UT · NDMC area, Delhi',
    hosts: ['www.ndmc.gov.in'],
  },
  committee: {
    authority: 'Heritage Conservation Committee',
    jurisdiction: 'Agency · Delhi',
    hosts: ['hccdelhi.in'],
  },
  ndmc: {
    authority: 'New Delhi Municipal Council',
    jurisdiction: 'Municipal · NDMC area only',
    hosts: ['onlineservices.ndmc.gov.in'],
  },
  national: {
    authority: 'National Monuments Authority',
    jurisdiction: 'National · protected monument areas in India',
    hosts: ['www.nma.gov.in', 'nma.gov.in'],
  },
};
const text = (v) => typeof v === 'string' && !!v.trim();
export function day(value) {
  return (
    text(value) &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(parseAsOfTimestamp(value)) &&
    new Date(parseAsOfTimestamp(value)).toISOString().startsWith(value)
  );
}
export function buildIndex(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Missing records');
  const ids = new Set(),
    urls = new Map();
  return rows.map((r) => {
    if (
      !Object.hasOwn(scopes, r.scope) ||
      !text(r.id) ||
      ids.has(r.id) ||
      !text(r.title) ||
      !Array.isArray(r.versions) ||
      !r.versions.length
    )
      throw Error('Invalid record');
    ids.add(r.id);
    const scope = scopes[r.scope];
    const versions = r.versions.map((v, i) => {
      const url = safeHttpUrl(v.url);
      const parsed = new URL(url);
      parsed.hash = '';
      if (
        !scope.hosts.includes(parsed.host) ||
        parsed.protocol !== 'https:' ||
        (urls.has(parsed.href) && urls.get(parsed.href) !== r.id) ||
        v.version !== i + 1 ||
        ![v.reviewer, v.note, v.summary].every(text) ||
        ![
          'verified',
          'historical',
          'conflicting',
          'unavailable',
          'unverified',
          'superseded',
          'incomplete',
        ].includes(v.status) ||
        ![v.published, v.effective].every((d) => d === null || day(d)) ||
        !day(v.checked.slice(0, 10)) ||
        !/^.{10}T([01]\d|2[0-3]):[0-5]\d:[0-5]\dZ$/.test(v.checked)
      )
        throw Error('Invalid version');
      urls.set(parsed.href, r.id);
      const previous = r.versions[i - 1];
      const flags = new Set();
      if (v.status !== 'verified') flags.add('check with issuer');
      if (!v.published || !v.effective) flags.add('incomplete dates');
      if (i < r.versions.length - 1) flags.add('superseded in part');
      if (
        v.published > v.checked.slice(0, 10) ||
        Date.parse(v.checked) > now ||
        (previous &&
          (v.checked < previous.checked ||
            (v.published && previous.published > v.published)))
      )
        flags.add('conflicting dates');
      if (now - Date.parse(v.checked) >= 90 * 86400000) flags.add('stale');
      if (v.effective && v.effective > new Date(now).toISOString().slice(0, 10))
        flags.add('future effect');
      return { ...v, url, flags: [...flags] };
    });
    return { id: r.id, title: r.title, scope: r.scope, ...scope, versions };
  });
}
export const tasks = [
  'Confirm the local body, structure listing and any protected area overlap.',
  'Match the repair description to the latest notice and check for amendments.',
  'Confirm the documents, filing channel and any open deadline with the issuing office.',
  'Optional · Keep a dated public notice copy or a photograph without people.',
  'Optional · Retain a submission receipt or written reply privately.',
];
export const events = [
  'Notice seen',
  'Repair record requested',
  'Authority contacted',
  'Acknowledgement received',
  'Correction requested',
];
export function addEvent(
  history,
  date,
  event,
  today = new Date().toISOString().slice(0, 10),
) {
  if (
    !day(date) ||
    date > today ||
    !events.includes(event) ||
    history.length >= 40 ||
    history.some((e) => e.date === date && e.event === event)
  )
    throw Error('Invalid or repeated event');
  return [...history, { date, event }].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}
export function readDraft(raw) {
  const { checks, history, version } = JSON.parse(raw);
  if (
    version !== 1 ||
    !Array.isArray(checks) ||
    checks.length !== tasks.length ||
    checks.some((x) => typeof x !== 'boolean') ||
    !Array.isArray(history)
  )
    throw Error('Invalid draft');
  return {
    checks,
    history: history.reduce((a, e) => addEvent(a, e.date, e.event), []),
  };
}
