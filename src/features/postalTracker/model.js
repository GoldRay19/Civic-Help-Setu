import { safeHttpUrl } from '../../utils/safeContent';
function route(title, event, second, optional) {
  return {
    title,
    scopes: ['tracking', 'rules', 'complaint', 'office'],
    actions: [
      'Parcel posted',
      'Tracking checked',
      event,
      'Post office contacted',
      'Complaint lodged externally',
      'Acknowledgement received',
      'Written claim sent',
      'Reply received',
      'Follow-up requested',
    ],
    tasks: [
      'Keep valid proof of booking privately. Check the posting date, service and insurance on the receipt.',
      second,
      'Prepare a written compensation request with proof of booking. Check the current procedure and time limits with India Post.',
      optional,
      'Optional · Retain the complaint acknowledgement and any written reply separately.',
    ],
  };
}
export const paths = {
  missing: route(
    'Parcel not received',
    'Non-delivery reported',
    'Compare the expected delivery with the last available scan. Note any tracking gap without treating it as proof of loss.',
    'Optional · Keep a dated tracking screenshot and any delivery enquiry reply.',
  ),
  damage: route(
    'Damage or missing contents',
    'Parcel received',
    'Record the receipt date and condition immediately. Keep the wrapping, label and contents for inspection.',
    'Optional · Keep private photos of packaging and damage and an invoice showing value.',
  ),
  delivery: route(
    'Marked delivered but not received',
    'Delivery scan disputed',
    'Check the delivery scan date and ask the office to verify delivery proof. Describe what you observed without assigning blame.',
    'Optional · Keep the disputed tracking entry and delivery enquiry response.',
  ),
};
const scopes = {
  tracking: ['India · India Post tracking', 'www.indiapost.gov.in', '/'],
  rules: [
    'India · domestic postal items',
    'www.indiapost.gov.in',
    '/documents/documents/actsandpolicies/PORegulationAct2024.pdf',
  ],
  complaint: [
    'India · Department of Posts complaints',
    'www.indiapost.gov.in',
    '/grievance-redressal/file-a-complaint',
  ],
  office: [
    'India · local post office routing',
    'www.indiapost.gov.in',
    '/grievance-redressal/guidelines',
  ],
};
const text = (x) => typeof x === 'string' && !!x.trim();
const day = (x) =>
  text(x) &&
  /^\d{4}-\d\d-\d\d$/.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().startsWith(x);
const time = (x) => text(x) && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
export function review(rows, now = Date.now()) {
  const used = new Set(),
    ids = new Set(),
    urls = new Map();
  return rows.map(({ id, scope, versions }) => {
    if (
      used.has(scope) ||
      !Object.hasOwn(scopes, scope) ||
      !text(id) ||
      ids.has(id) ||
      !Array.isArray(versions) ||
      !versions.length
    )
      throw Error('Invalid or duplicate record');
    used.add(scope);
    ids.add(id);
    const [jurisdiction, host, pathname] = scopes[scope];
    const history = versions.map((v, i) => {
      const url = new URL(safeHttpUrl(v.url));
      url.hash = '';
      if (
        url.origin !== 'https://' + host ||
        url.pathname !== pathname ||
        url.search ||
        url.username ||
        url.password ||
        (urls.has(url.href) && urls.get(url.href) !== id) ||
        v.version !== i + 1 ||
        ![v.title, v.authority, v.summary, v.note, v.reviewer].every(text) ||
        ![
          'verified',
          'incomplete',
          'superseded',
          'conflicting',
          'unavailable',
          'unverified',
        ].includes(v.status) ||
        ![v.published, v.effective].every((x) => x === null || day(x)) ||
        !day(v.checked.slice(0, 10)) ||
        !time(v.checked.slice(11, 16)) ||
        !/^.{10}T.{5}:[0-5]\dZ$/.test(v.checked)
      )
        throw Error('Invalid source');
      urls.set(url.href, id);
      const flags = new Set();
      if (v.status !== 'verified') flags.add(v.status);
      if (i < versions.length - 1) flags.add('superseded');
      if (
        v.checked < versions[i - 1]?.checked ||
        (v.published && versions[i - 1]?.published > v.published) ||
        v.published > v.checked.slice(0, 10) ||
        (v.effective &&
          v.effective >
            new Date(now + 330 * 60000).toISOString().slice(0, 10)) ||
        Date.parse(v.checked) > now
      )
        flags.add('conflicting');
      if (now - Date.parse(v.checked) >= 30 * 86400000) flags.add('stale');
      if (!v.published || !v.effective) flags.add('dates incomplete');
      return { ...v, flags: [...flags] };
    });
    return { id, scope, jurisdiction, history, latest: history.at(-1) };
  });
}
export function selectRecords(records, path) {
  return paths[path].scopes
    .map((scope) => records.find((r) => r.scope === scope))
    .filter(Boolean);
}
export function timeline(entries, actions) {
  if (!Array.isArray(entries) || entries.length > 30) throw Error();
  const unique = new Set();
  return entries
    .map(({ date, action }) => {
      if (
        !day(date) ||
        date > new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10) ||
        !actions.includes(action) ||
        unique.has(date + action)
      )
        throw Error();
      unique.add(date + action);
      return { date, action };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function restore(raw, key, { tasks, actions }) {
  const d = JSON.parse(raw);
  if (
    d.key !== key ||
    !Array.isArray(d.checks) ||
    d.checks.length !== tasks.length ||
    d.checks.some((x) => typeof x !== 'boolean')
  )
    throw Error();
  return {
    checks: d.checks,
    entries: timeline(d.entries, actions),
  };
}
