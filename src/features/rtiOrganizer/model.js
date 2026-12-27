import { safeHttpUrl } from '../../utils/safeContent';
const receipt = 'Request received by authority',
  decision = 'Decision received';
const special = [
  'Transfer notice received',
  'Receiving office acknowledged',
  'Additional fee notice dispatched',
  'Additional fee paid',
  'Special procedure identified',
];
function route(title, scopes, fee) {
  return {
    title,
    scopes,
    actions: [
      receipt,
      decision,
      ...special,
      'Application fee paid',
      'First appeal filed',
      'Appeal acknowledged',
    ],
    tasks: [
      'Keep your request copy and proof of the date the public authority received it.',
      fee,
      'Keep any transfer notice and receiving office acknowledgement. Record the reply or check for no response.',
      'Optional · Prepare a dated list of missing answers and reasons for review.',
      'Optional · Keep your appeal copy and acknowledgement.',
    ],
  };
}
export const paths = {
  central: route(
    'Central authority',
    ['timing', 'portal', 'act'],
    'Check your application fee receipt or exemption evidence and any later fee demand against payment proof.',
  ),
  state: route(
    'Kerala state or local authority',
    ['kerala', 'act'],
    'Confirm local fees, exemptions and appeal channel with the state or local office. Keep receipts or exemption proof.',
  ),
};
const scopes = {
  kerala: [
    'Kerala · training guidance',
    'rti.img.kerala.gov.in',
    '/rti/pdf/RTIe-Handbook_eng.pdf',
  ],
  timing: ['India · central RTI guidance', 'depwd.gov.in', '/en/faqs/'],
  portal: ['Central RTI Online only', 'rtionline.gov.in', '/faq.php'],
  act: [
    'India · national legislation',
    'www.indiacode.nic.in',
    '/bitstream/123456789/18971/1/rti_act%2C_2005_%28amended%29-english_version_22_pages.pdf',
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

export function estimate(entries, records, path) {
  if (path !== 'central')
    return 'Check the applicable state procedure and dates with the receiving office. Central portal instructions do not apply.';
  const timing = records.find((r) => r.scope === 'timing');
  if (!timing || timing.latest.flags.some((f) => f !== 'dates incomplete'))
    return 'Timing source needs review. Confirm dates with the authority.';
  if (entries.some((e) => special.includes(e.action)))
    return 'Manual review needed. Confirm the receiving office date and any extra fee interval from dispatch to payment. Do not count from the transfer notice. Ask about special time limits.';
  const starts = entries.filter((e) => e.action === receipt),
    replies = entries.filter((e) => e.action === decision);
  if (!starts.length)
    return 'Add the authority receipt date for an ordinary direct request. For transfers, additional fees, assistant officers, third parties or life and liberty matters, add a special event and check directly.';
  const start = starts[0].date,
    reply = replies[0]?.date;
  if (starts.length !== 1 || replies.length > 1 || reply < start)
    return 'Conflicting dates. Check your acknowledgement and decision.';
  const add = (date, n) =>
    new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
  return (
    'Indicative only · ordinary direct requests only (central RTI guidance, questions 13–15). ' +
    (reply
      ? 'If dissatisfied, first appeal reminder (receipt of decision + 30 days) ' +
        add(reply, 30)
      : 'Response reminder (+30 days) ' +
        add(start, 30) +
        '. If no response, first appeal reminder (expiry + 30 days) ' +
        add(start, 60))
  );
}
