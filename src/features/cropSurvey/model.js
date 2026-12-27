const hosts = {
  Odisha: ['revenue.odisha.gov.in', 'agri.odisha.gov.in'],
  India: ['krishi.maharashtra.gov.in'],
};
export function day(s) {
  return (
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}
export function timestamp(value) {
  if (
    !day(value?.slice(0, 10)) ||
    !/^.{10}T([01]\d|2[0-3]):[0-5]\d$/.test(value)
  )
    return NaN;
  return Date.parse(value + ':00+05:30');
}
export function parse({ national, default: rows }) {
  if (
    national?.jurisdiction !== 'India' ||
    !national.version ||
    !Array.isArray(rows)
  )
    throw Error('Missing notices');
  const map = new Map();
  for (const r of [national, ...rows]) {
    const u = new URL(r.url);
    if (
      !hosts[r.jurisdiction]?.includes(u.host) ||
      u.protocol !== 'https:' ||
      u.username ||
      u.password ||
      !r.title.trim() ||
      !r.authority.trim() ||
      !r.effective.trim() ||
      !day(r.published) ||
      !day(r.verified)
    )
      throw Error('Invalid citation');
    if (r === national) continue;
    const id = [r.scheme, r.jurisdiction, r.season].join('/');
    const prev = map.get(id);
    if (
      r.scheme !== 'PMFBY' ||
      r.jurisdiction === 'India' ||
      !r.season.trim() ||
      r.version !== (prev?.version ?? 0) + 1 ||
      ![
        'reviewed',
        'corrected',
        'conflicting',
        'unavailable',
        'superseded',
      ].includes(r.status) ||
      !Number.isInteger(r.hours) ||
      r.hours < 1 ||
      !Array.isArray(r.years) ||
      !r.years.length ||
      !r.years.every(Number.isInteger) ||
      ![
        r.crops,
        r.evidence,
        Object.keys(r.districts),
        Object.values(r.districts),
      ].every(
        (list) =>
          Array.isArray(list) && list.length && list.every((v) => v.trim()),
      ) ||
      new Set(r.crops).size !== r.crops.length
    )
      throw Error('Invalid notice');
    map.set(id, { ...r, id, history: [...(prev?.history ?? []), r] });
  }
  return { national, records: [...map.values()] };
}
export function warning(
  r,
  n,
  today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10),
) {
  if (!['reviewed', 'corrected'].includes(r.status))
    return 'Notice ' + r.status + ' — confirm with the issuing department.';
  if (
    [n, ...r.history].some(
      (v, i) =>
        v.published > v.verified ||
        v.verified > today ||
        (i > 1 && r.history[i - 2].published > v.published),
    )
  )
    return 'Conflicting source dates — editorial review needed.';
  if (
    [r, n].some(
      (v) => Date.parse(today) - Date.parse(v.verified) > 90 * 86400000,
    )
  )
    return 'Stale guidance — recheck both documents.';
  return '';
}
export function windowText(value, hours, now = Date.now()) {
  const start = timestamp(value);
  if (!Number.isFinite(start) || start > now)
    return 'Enter a valid past event time in India.';
  const end = start + hours * 3600000;
  const local = new Date(end + 330 * 60000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');
  return (
    'Indicative reporting limit ' +
    local +
    ' IST. ' +
    (now > end
      ? 'Window elapsed. Contact the insurer or helpline immediately and ask how to record the delay.'
      : 'Report immediately. Do not wait for a survey.')
  );
}
export const milestones = [
  'Loss reported',
  'Insurer contacted',
  'Survey acknowledged',
  'Survey completed',
  'Assessment enquiry',
  'Settlement enquiry',
  'Helpline contacted',
];
export function addContact(entries, entry, now = Date.now()) {
  const { time, stage, ref } = entry;
  const when = timestamp(time);
  if (
    !Number.isFinite(when) ||
    when > now ||
    !milestones.includes(stage) ||
    !/^([a-zA-Z0-9]{1,4})?$/.test(ref)
  )
    throw Error(
      'Check the date and enter at most four letters or digits from the reference.',
    );
  if (
    entries.some((e) => e.time === time && e.stage === stage && e.ref === ref)
  )
    throw Error('This contact is already listed.');
  return [...entries, { time, stage, ref }].sort((a, b) =>
    a.time.localeCompare(b.time),
  );
}
export function missingSurvey(entries) {
  const report = entries.filter((e) => e.stage === 'Loss reported').at(-1);
  return (
    report &&
    !entries.some(
      (e) =>
        e.stage === 'Survey acknowledged' && e.time >= report.time && e.ref,
    )
  );
}
export function citation(r) {
  return [
    r.title,
    r.authority,
    r.jurisdiction,
    'v' + r.version,
    'Published ' + r.published,
    'Effective ' + r.effective,
    'Checked ' + r.verified,
    r.url,
  ].join(' · ');
}
export function summary(r, n, category, entries, missing, alert) {
  return [
    'PMFBY · personal preparation only',
    r.season,
    category,
    alert,
    ...entries.map((e) => e.time.slice(0, 10) + ' · ' + e.stage),
    'Outstanding checks',
    ...missing,
    citation(r),
    citation(n),
  ]
    .filter(Boolean)
    .join('\n');
}
