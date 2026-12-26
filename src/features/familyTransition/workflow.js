export const todayIndia = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const valid = (s) =>
  typeof s === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
export function official(link) {
  try {
    const url = new URL(link);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      /\.(gov|nic)\.in$/.test(url.hostname)
    );
  } catch {
    return false;
  }
}
export function validate(rows) {
  const ids = new Set();
  for (const r of rows) {
    if (
      !r ||
      ids.has(r.id) ||
      !r.id ||
      !Number.isInteger(r.version) ||
      r.version < 1 ||
      ![
        r.title,
        r.office,
        r.question,
        r.agency,
        r.category,
        r.jurisdiction,
        r.source,
        r.disclosure,
      ].every((x) => typeof x === 'string' && x.trim()) ||
      !Array.isArray(r.documents) ||
      !r.documents.length
    )
      throw Error('Incomplete catalogue');
    ids.add(r.id);
  }
  return rows;
}
export function status(r, today, flag) {
  if (!official(r.url) || flag === 'Source unavailable') return 'Source unavailable';
  if (r.conflict || flag === 'Conflicting notice') return 'Conflicting information';
  if (
    !valid(r.checked) ||
    !valid(today) ||
    r.checked > today ||
    [r.effective, r.published].some((v) => v !== null && (!valid(v) || v > today))
  )
    return 'Unverified dates';
  if (Date.parse(today) - Date.parse(r.checked) >= 90 * 86400000) return 'Stale source';
  return 'Source checked';
}
export function search(rows, area, category, query) {
  const words = query.toLowerCase().trim().split(/\s+/);
  return rows.filter(
    (r) =>
      (!area || r.jurisdiction === 'India' || r.jurisdiction === area) &&
      (!category || r.category === category) &&
      words.every((word) =>
        [
          r.title,
          r.category,
          r.jurisdiction,
          r.agency,
          r.office,
          r.source,
          r.disclosure,
          ...r.documents,
        ]
          .join(' ')
          .toLowerCase()
          .includes(word),
      ),
  );
}
export const steps = {
  Preparing: ['Office contacted', 'Submitted to authority'],
  'Office contacted': ['Office contacted', 'Submitted to authority', 'Notice received'],
  'Submitted to authority': [
    'Acknowledgement received',
    'Notice received',
    'Follow-up made',
    'Decision received',
  ],
  'Acknowledgement received': ['Notice received', 'Follow-up made', 'Decision received'],
  'Notice received': [
    'Notice received',
    'Response provided',
    'Follow-up made',
    'Decision received',
  ],
  'Response provided': ['Notice received', 'Follow-up made', 'Decision received'],
  'Follow-up made': [
    'Acknowledgement received',
    'Notice received',
    'Response provided',
    'Follow-up made',
    'Decision received',
    'Submitted to authority',
  ],
  'Decision received': ['Review requested', 'Closed by family'],
  'Review requested': ['Follow-up made', 'Notice received', 'Decision received'],
  'Closed by family': ['Review requested'],
};
export const blank = () => ({
  held: [],
  history: [],
  note: '',
  flag: '',
  observation: '',
  reminder: '',
});
export const stage = (d) => d.history.at(-1)?.label || 'Preparing';
export function append(d, label, date, today) {
  if (!steps[stage(d)].includes(label)) throw Error('Choose an available next step.');
  if (!valid(date) || date > today || date < (d.history.at(-1)?.date || ''))
    throw Error('Use a valid date from the latest entry through today.');
  return { ...d, history: [...d.history, { label, date }] };
}
export function guidance(d, r) {
  switch (stage(d)) {
    case 'Preparing':
    case 'Office contacted':
      return r.question;
    case 'Notice received':
      return 'Check the notice issuer, requested records, reply channel and any date printed on the notice. Verify changes directly with the office.';
    case 'Submitted to authority':
      return 'Keep the submission receipt and confirm the tracking channel.';
    case 'Decision received':
      return 'Read the written reasons and verify any review options and dates directly with the issuing authority.';
    case 'Closed by family':
      return 'Keep the final correspondence privately. This personal status does not confirm an official outcome.';
    default:
      return 'Check progress with the responsible office. Keep a dated copy of each communication and confirm any next step in writing.';
  }
}
export function safeNote(value) {
  return (
    typeof value === 'string' &&
    value.length <= 240 &&
    !/[\p{N}@]|\b(password|otp|pin|cvv|passcode|iban|ifsc|aadhaar)\b/iu.test(value)
  );
}
export function reportLink(r) {
  const url = new URL('https://github.com/GoldRay19/Civic-Help-Setu/issues/new');
  url.searchParams.set('title', 'Guidance correction · ' + r.id + ' v' + r.version);
  url.searchParams.set(
    'body',
    'Describe the public source issue and link the updated government notice. Do not include personal information.',
  );
  return url.href;
}
export function checklist(r, d, today) {
  const state = status(r, today, d.flag);
  return [
    r.title,
    r.jurisdiction + ' · Guidance v' + r.version + ' · Prepared ' + today,
    r.agency,
    r.office,
    'Preparation checklist · confirm current requirements with the office',
    ...r.documents.map((doc) => (d.held.includes(doc) ? '[x] ' : '[ ] ') + doc),
    '[ ] Confirm the current form and submission channel',
    '[ ] Retain a dated receipt and any verification notice',
    '[ ] Review the written decision and follow-up instructions',
    'My reported history · unverified',
    ...d.history.map((e) => e.date + ' · ' + e.label),
    'Personal stage · ' + stage(d),
    d.reminder ? 'My reminder (not an official deadline) · ' + d.reminder : '',
    state === 'Source checked'
      ? guidance(d, r)
      : 'Recheck this source with the authority before relying on it.',
    'Official reference · ' + r.source,
    official(r.url) ? r.url : 'URL unavailable',
    'Publication · ' +
      (r.published || 'unavailable') +
      ' · Effective · ' +
      (r.effective || 'unavailable'),
    r.dateNote,
    r.notice &&
      official(r.notice.url) &&
      [r.notice.title, 'Department listing date ' + r.notice.listed, r.notice.url].join(' · '),
    state === 'Source checked' && official(r.destination) && r.channel + ' · ' + r.destination,
    'Last checked · ' + (r.checked || 'unknown') + ' · ' + state,
    'Only the authority can decide a claim. Nothing is filed here.',
  ]
    .filter(Boolean)
    .join('\n');
}
