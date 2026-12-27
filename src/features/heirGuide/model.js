import { safeHttpUrl } from '../../utils/safeContent';
const commonActions = [
  'Certificate purpose checked',
  'Revenue office contacted',
  'Evidence list checked',
  'Receipt obtained',
  'Reply received',
];
function route(title, scopes, action, tasks) {
  return {
    title,
    scopes,
    actions: [...commonActions, action],
    tasks: [
      ...tasks,
      'Optional · Keep a dated copy of the office instructions privately.',
      'Optional · Retain the acknowledgement and reply privately.',
    ],
  };
}
export const relationships = {
  child:
    'For a child, ask whether a birth record naming the deceased parent supports the link.',
  spouse:
    'For a spouse, ask whether a marriage record and evidence of any name change are accepted.',
  parent:
    'For a parent, ask whether the deceased person’s birth record can establish the link.',
  other:
    'For another relationship, ask which records can connect each generation or explain adoption or guardianship. Seek qualified advice for a disputed relationship.',
};
const followUp = [
  'Keep the written decision and date received privately. Identify the stated reason and any deadline.',
  'Separate a request for missing evidence from a rejection. Match each reason to the relevant record or correction.',
  'Ask the issuing office for the applicable review authority, form and time limit immediately. Follow the written order and request a receipt.',
];
export const paths = {
  delhi: route(
    'Delhi · Surviving Member Certificate',
    ['office', 'declaration'],
    'SDM instructions checked',
    [
      'Confirm the requesting department accepts this certificate and locate the SDM for your residence.',
      'Check the death certificate and ask which residence and relationship records to bring.',
      'Confirm the current declaration and attestation format directly with the SDM.',
    ],
  ),
  delhiReview: route(
    'Delhi · Rejection follow-up with the SDM',
    ['office', 'declaration'],
    'Decision clarification requested',
    followUp,
  ),
  kerala: route(
    'Kerala · Legal Heirship Certificate',
    ['local', 'gazette'],
    'Village office confirmed',
    [
      'Confirm the certificate purpose and correct village or taluk office.',
      'Ask which record of death and supporting family records the office accepts for its enquiry.',
      'Check the current application and Gazette process with the office before submitting.',
    ],
  ),
  keralaReview: route(
    'Kerala · Rejection follow-up with the issuing revenue office',
    ['local', 'gazette'],
    'Revenue decision reviewed',
    followUp,
  ),
};
const scopes = {
  office: [
    'Delhi · SDM jurisdiction',
    'revenue.delhi.gov.in',
    '/revenue/surviving-members-certificate',
  ],
  declaration: [
    'Delhi · document guidance',
    'revenue.delhi.gov.in',
    '/revenue/surviving-member',
  ],
  local: [
    'Kerala · revenue service',
    'clr.kerala.gov.in',
    '/eng/index.php/certificates-2',
  ],
  gazette: [
    'Kerala · electronic service rules',
    'edistrict.kerala.gov.in',
    '/ApplnForm/EDSRules-G.O.%28P%29No.24-2010-ITD-eDistrict-Notification.pdf',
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
      if (!day(date) || !actions.includes(action) || unique.has(date + action))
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
