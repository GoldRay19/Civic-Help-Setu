export const version =
  'India · telecom complaint guidance snapshot 2026-12-26.2 · check current provider and TRAI notices';
export const sources = [
  {
    id: 'trai-complaint-faq',
    title: 'TRAI · complaint centre and provider appeal guidance',
    issuingAuthority: 'Telecom Regulatory Authority of India (TRAI)',
    jurisdiction: 'India · provider and service-area specific',
    recordType: 'Official guidance',
    version: 'FAQ page · page last updated 2026-12-24',
    publicationDate: null,
    effectiveDate: null,
    url: 'https://www.trai.gov.in/faqcategory/complaint',
    days: 30,
    checked: '2026-12-26',
    conflict: true,
    context:
      'The FAQ still says an appeal may be filed within 30 days after the applicable Regulation 8 time limit. This conflicts with the effective 2026 Fourth Amendment, which substitutes 15 days in Regulation 9(3). Verify the applicable rule and current provider notice; do not rely on the older FAQ deadline.',
  },
  {
    id: 'trai-tccrr-fourth-amendment-2026',
    title: 'TRAI · Telecom Consumers Complaint Redressal (Fourth Amendment) Regulations, 2026 (07 of 2026)',
    issuingAuthority: 'Telecom Regulatory Authority of India (TRAI)',
    jurisdiction: 'India · access and internet services, subject to the regulation’s stated scope and exceptions',
    recordType: 'Binding regulation',
    version: 'Fourth Amendment to the 2012 Regulations',
    publicationDate: '2026-11-02',
    effectiveDate: '2026-12-02',
    url: 'https://www.trai.gov.in/sites/default/files/2026-11/Regulation_02112026.pdf#page=1',
    days: 90,
    checked: '2026-12-26',
    conflict: false,
    context:
      'Most provisions commence after 30 days; specified provisions commence after 60 or 90 days. The amendment changes the Regulation 9(3) appeal period from 30 days to 15 days after the applicable Regulation 8 limit. Some internet providers at or below 10,000 subscribers are excepted from these regulations but must maintain a suitable complaint mechanism.',
  },
  {
    id: 'dot-public-grievance',
    title: 'Department of Telecommunications · telecom grievance redressal and DoT Public Grievance Wing',
    issuingAuthority: 'Department of Telecommunications, Government of India',
    jurisdiction: 'India · central public grievance route after provider-level channels',
    recordType: 'Official guidance',
    version: 'Annual Report 2024–25 · section 7.2.2',
    publicationDate: null,
    effectiveDate: null,
    url: 'https://www.dot.gov.in/static/uploads/2025/07/ede9c96ddd5253a339f3c6f4cabbcc7d.pdf#page=260',
    days: 365,
    checked: '2026-12-26',
    conflict: false,
    context:
      'DoT identifies the provider as primarily responsible for service, billing and quality grievances and says its Public Grievance Wing may be approached after exhausting provider-level channels. The wing acts as a facilitator; no outcome is guaranteed.',
  },
  {
    id: 'cpgrams',
    title: 'CPGRAMS · official public grievance portal',
    issuingAuthority: 'Department of Administrative Reforms and Public Grievances, Government of India',
    jurisdiction: 'India · public grievances concerning government organisations',
    recordType: 'Official service information',
    version: 'Live portal · confirm current routing before use',
    publicationDate: null,
    effectiveDate: null,
    url: 'https://pgportal.gov.in/',
    days: 30,
    checked: '2026-12-26',
    conflict: false,
    context:
      'Use only where the DoT public-grievance route applies. CPGRAMS is not a replacement for the telecom provider complaint centre or appellate authority.',
  },
];

export function indiaNow(date = new Date()) {
  return new Date(date.getTime() + 330 * 60000).toISOString().slice(0, 16);
}
function valid(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value + 'Z')) &&
    new Date(value + 'Z').toISOString().slice(0, 16) === value
  );
}
export function sourceState(s, today, broken = false) {
  if (broken) return 'Link reported unavailable · check the issuing agency';
  if (
    !valid(s.checked + 'T00:00') ||
    !valid(today + 'T00:00') ||
    s.checked > today ||
    typeof s.url !== 'string' ||
    !s.url.startsWith('https://') ||
    !s.issuingAuthority ||
    !s.jurisdiction ||
    !s.recordType ||
    !Number.isInteger(s.days) ||
    s.days < 1
  )
    return 'Unverified';
  if (s.conflict) return 'Conflicting official guidance · check the current amendment';
  return Date.parse(today) - Date.parse(s.checked) >= s.days * 86400000
    ? 'Stale · recheck before use'
    : 'Checked official source';
}

export const services = ['Mobile', 'Broadband', 'Landline'];
export const responses = ['Awaiting response', 'Unresolved after response', 'Resolved'];
export const appeals = [
  'Not appealed',
  'Appeal pending',
  'Provider stages exhausted, still unresolved',
  'Resolved on appeal',
];
export const kinds = ['Speed test', 'Provider notice', 'Screenshot'];
export const windowRow = () => ({ start: '', end: '', impact: '' });
export const ticketRow = () => ({
  date: '',
  ref: '',
  ack: '',
  promised: '',
  response: responses[0],
  reply: '',
  replyNote: '',
  elapsed: false,
  appeal: appeals[0],
  appealed: '',
});
export const evidenceRow = () => ({
  date: '',
  kind: kinds[0],
  speed: '',
  upload: '',
  latency: '',
  note: '',
  image: '',
  include: false,
});
export const newCase = () => ({
  provider: '',
  locality: '',
  area: '',
  service: services[0],
  windows: [{ ...windowRow(), id: 0 }],
  tickets: [],
  files: [],
  broken: [],
  includeNotes: false,
});

// Treat local minute strings as a single fixed-offset time scale. Never project open windows.
export function duration(windows) {
  const ranges = windows
    .filter((w) => valid(w.start) && valid(w.end) && w.end > w.start)
    .map((w) => [Date.parse(w.start + 'Z'), Date.parse(w.end + 'Z')])
    .sort((a, b) => a[0] - b[0]);
  let minutes = 0,
    until = -Infinity,
    overlap = false;
  for (const [start, end] of ranges) {
    if (start < until) overlap = true;
    minutes += Math.max(0, end - Math.max(start, until)) / 60000;
    until = Math.max(until, end);
  }
  return { minutes, overlap };
}

export function nextStep(t, today) {
  if (t.appeal === appeals[3] || t.response === responses[2])
    return 'Check restoration and keep the closure record.';
  if (t.appeal === appeals[2])
    return 'Check the DoT public grievance route on CPGRAMS with both provider-stage records.';
  if (t.appeal === appeals[1]) return 'Track the provider appeal and retain the decision.';
  if (t.response === responses[1] || t.elapsed)
    return 'Review the provider appellate authority route for this service area. Verify current filing limits promptly.';
  if (t.promised && t.promised < today)
    return 'Promised date passed. Follow up and confirm the applicable resolution period before assessing an appeal.';
  return 'Track the complaint centre response and confirm the applicable resolution period.';
}

export function build(d, now = indiaNow()) {
  const today = now.slice(0, 10);
  const errors = [],
    tasks = new Set(),
    events = [];
  const note = (s) => (d.includeNotes && s.trim() ? ' · ' + s.trim() : '');
  const add = (date, text) => {
    if (!valid(date) || date > now)
      errors.push(text.split(' · ')[0] + ' needs a valid time up to now.');
    else events.push({ date, text });
  };
  if (!d.provider.trim() || !d.locality.trim() || !d.area)
    tasks.add('Confirm provider, service area and coarse locality.');
  d.windows.forEach((w, i) => {
    const name = 'Outage ' + (i + 1);
    add(w.start, name + ' began' + note(w.impact));
    if (w.end) {
      add(w.end, name + ' ended');
      if (w.end <= w.start) errors.push(name + ' must end after it starts.');
    } else tasks.add(name + ' · end unknown, excluded from duration.');
  });
  const { minutes, overlap } = duration(d.windows);
  if (overlap) tasks.add('Check overlapping observations. Shared minutes counted once.');
  if (!d.tickets.length) tasks.add('Contact the provider complaint centre and request a docket.');
  const seen = new Set();
  d.tickets.forEach((t, i) => {
    const name = 'Ticket ' + (i + 1);
    const ref = t.ref.toUpperCase();
    if (!ref) tasks.add(name + ' · request the missing docket reference.');
    else if (seen.has(ref))
      tasks.add('Matching suffixes · check whether these are distinct tickets.');
    seen.add(ref);
    add(t.date, name + ' logged' + (ref ? ' · ••••' + ref : ''));
    if (t.ack) add(t.ack, name + ' acknowledged');
    else tasks.add(name + ' · obtain acknowledgement and expected resolution time.');
    if (t.promised) {
      if (!valid(t.promised + 'T00:00') || t.promised < t.date.slice(0, 10))
        errors.push(name + ' has an invalid promised date.');
      else events.push({ date: t.promised, text: name + ' · provider target only' });
    }
    if (t.response !== responses[0]) add(t.reply, name + ' · ' + t.response + note(t.replyNote));
    if (t.appeal !== appeals[0])
      add(t.appealed, name + ' · appeal filed · current status: ' + t.appeal);
    if ([t.ack, t.reply, t.appealed].some((date) => date && date < t.date))
      errors.push(name + ' has activity before filing.');
    if (t.response === responses[2] && [appeals[1], appeals[2]].includes(t.appeal))
      errors.push(name + ' has conflicting closure and appeal statuses.');
    const incomplete =
      !valid(t.date) ||
      t.date > now ||
      (t.response !== responses[0] && (!valid(t.reply) || t.reply < t.date || t.reply > now)) ||
      (t.appeal !== appeals[0] && (!valid(t.appealed) || t.appealed < t.date || t.appealed > now));
    tasks.add(
      name +
        ' · ' +
        (incomplete ? 'Confirm the ticket history before choosing a stage.' : nextStep(t, today)),
    );
  });
  if (d.tickets.filter((t) => t.response !== responses[2] && t.appeal !== appeals[3]).length > 1)
    tasks.add(
      'Cross-reference unresolved tickets for this provider. Keep separate docket histories.',
    );
  if (!d.files.length) tasks.add('Gather relevant provider notices, screenshots or test results.');
  d.files.forEach((f, i) => {
    const speed = f.kind === kinds[0];
    if (
      speed &&
      (!/^\d{1,6}(\.\d{1,3})?$/.test(f.speed) ||
        (f.upload && !/^\d{1,6}(\.\d{1,3})?$/.test(f.upload)) ||
        (f.latency && !/^\d{1,5}(\.\d{1,2})?$/.test(f.latency)))
    )
      errors.push('Enter non-negative speed and latency values for evidence ' + (i + 1) + '.');
    if (!f.image && f.kind === 'Screenshot')
      tasks.add(
        'Evidence ' + (i + 1) + ' · screenshot unavailable. Retain the original privately.',
      );
    add(
      f.date,
      'E' +
        (i + 1) +
        ' · ' +
        f.kind +
        (speed
          ? ' · ' +
            f.speed +
            ' Mbps down' +
            (f.upload ? ' · ' + f.upload + ' Mbps up' : '') +
            (f.latency ? ' · ' + f.latency + ' ms latency' : '')
          : '') +
        note(f.note),
    );
  });
  const lines = [
    version,
    'Prepared ' + today + ' · All times IST',
    d.service + ' · ' + (d.area || 'Service area unknown') + note(d.provider) + note(d.locality),
    'Reported availability only. Provider fault is unverified. No complaint filed.',
    'Completed intervals · ' + minutes + ' unique minutes',
    ...events
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => e.date.replace('T', ' ') + ' · ' + e.text),
    'Follow-up checklist',
    ...[...tasks].map((s) => '[ ] ' + s),
    'Verify current routes and deadlines. Provider promises do not establish statutory limits.',
    ...sources.map((s) =>
      [
        s.title,
        'Issuing authority: ' + s.issuingAuthority,
        'Jurisdiction: ' + s.jurisdiction,
        'Type: ' + s.recordType,
        'Version: ' + s.version,
        'Publication date: ' + (s.publicationDate || 'not shown'),
        'Effective date: ' + (s.effectiveDate || 'not separately stated'),
        'Last verified: ' + s.checked,
        'Status: ' + sourceState(s, today, d.broken.includes(s.url)),
        s.context,
        s.url,
      ].join(' · '),
    ),
  ];
  return {
    errors: [...new Set(errors)],
    tasks: [...tasks],
    minutes,
    text: errors.length ? '' : lines.join('\n'),
  };
}
