import { safeHttpUrl } from '../../utils/safeContent';
const commonActions = [
  'Public record checked',
  'Condition compared',
  'Office contacted',
  'Receipt obtained',
  'Correction requested',
];
export const paths = {
  building: {
    title: 'Delhi · Read a floodplain building notice',
    actions: [...commonActions, 'Map requested'],
    scopes: ['municipal', 'plan'],
    tasks: [
      'Keep the complete notice privately. Check issuer, reference, date of receipt and all attachments.',
      'Compare the cited section and map revision. A show-cause notice asks for an explanation. Check for a separate order directing action.',
      'Confirm the response date, recipient and delivery method with the issuing office. Ask for clarification immediately if a page is missing.',
      'Optional · Keep a redacted map extract and corrections.',
      'Optional · Retain the delivery receipt or reply.',
    ],
  },
  drain: {
    title: 'Delhi · Identify the drain maintenance office',
    actions: [...commonActions, 'Stretch confirmation requested'],
    scopes: ['division', 'coordination'],
    tasks: [
      'Identify the drain name and public landmarks at both ends. Distinguish a rainwater drain from a wastewater sewer.',
      'Compare the stretch against the division list. Ask the local works office for its asset record if no match is listed.',
      'Confirm the responsible agency in writing before relying on a historical assignment.',
      'Optional · Keep the public work order or transfer reference.',
      'Optional · Record a dated observation from a safe location.',
    ],
  },
};
const scopes = {
  municipal: ['Delhi · municipal building law', 'mcdonline.nic.in'],
  plan: ['Delhi · DDA planning zone', 'dda.gov.in'],
  division: ['Delhi · I&FC division directory', 'ifc.delhi.gov.in'],
  coordination: ['Delhi · inter-agency order', 'ifc.delhi.gov.in'],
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
    const [jurisdiction, host] = scopes[scope];
    const history = versions.map((v, i) => {
      const url = new URL(safeHttpUrl(v.url));
      url.hash = '';
      if (
        url.origin !== 'https://' + host ||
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
