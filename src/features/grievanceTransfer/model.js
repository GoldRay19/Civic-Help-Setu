import { safeHttpUrl } from '../../utils/safeContent';
const domains = {
  central: 'pgportal.gov.in',
  tn: 'cmhelpline.tnega.org',
  up: 'jansunwai.up.nic.in',
};
const text = (value) => typeof value === 'string' && value.trim();
function dateValid(value) {
  return (
    text(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function validate(rows) {
  if (!Array.isArray(rows)) throw Error('Missing directory');
  const seen = new Set();
  for (const r of rows) {
    if (
      !Object.hasOwn(domains, r?.id) ||
      seen.has(r.id) ||
      ![r.name, r.route, r.review, r.details].every(text) ||
      !Array.isArray(r.sources) ||
      !r.sources.length
    )
      throw Error('Invalid portal');
    seen.add(r.id);
    for (const s of r.sources) {
      const url = safeHttpUrl(s?.url);
      const domain = domains[r.id];
      if (
        !url ||
        !['https://' + domain, 'https://www.' + domain].includes(
          new URL(url).origin,
        ) ||
        !text(s.title) ||
        !dateValid(s.checked) ||
        !['verified', 'unverified', 'unavailable'].includes(s.status)
      )
        throw Error('Invalid reference');
    }
  }
  return rows;
}
export function health(s, now = Date.now()) {
  if (s.status !== 'verified') return s.status;
  const age = now - Date.parse(s.checked);
  return age < 0 ? 'unverified' : age >= 90 * 86400000 ? 'stale' : 'checked';
}
export const events = {
  registered: 'Registered',
  transfer: 'Transferred',
  disposed: 'Disposed (closed)',
  review: 'Feedback or appeal recorded',
  reopened: 'Reopened by portal',
};
export const offices = [
  'Revenue',
  'Municipal services',
  'Public works',
  'District administration',
  'Other or unclear',
];
export const reasons = {
  transfer: ['Subject belongs elsewhere', 'District changed', 'Reason unclear'],
  disposed: [
    'Action reported but issue remains',
    'Reply lacks details',
    'Wrong department cited',
    'Duplicate cited',
    'Satisfied with action',
  ],
};
export function check(entry, log, now = Date.now()) {
  if (
    !dateValid(entry.date) ||
    entry.date > new Date(now + 330 * 60000).toISOString().slice(0, 10)
  )
    return 'Choose a real date through today in India.';
  if (
    !Object.hasOwn(events, entry.type) ||
    !offices.includes(entry.office) ||
    (reasons[entry.type] && !reasons[entry.type].includes(entry.reason))
  )
    return 'Choose the event, handling office and applicable reason.';
  if (
    log.some((e) =>
      ['date', 'office', 'type', 'reason'].every((k) => e[k] === entry[k]),
    )
  )
    return 'Already recorded. Check the timeline.';
  return '';
}
export function advice(portal, log) {
  const last = log.at(-1);
  if (!last)
    return 'Add the events shown in your acknowledgement or portal history.';
  switch (last.type) {
    case 'registered':
      return 'Keep the registration receipt and check the assigned office on the portal.';
    case 'transfer': {
      const repeated =
        log.slice(0, -1).some((e) => e.office === last.office) &&
        last.office !== offices.at(-1);
      return (
        (repeated
          ? 'This office category appears again. Compare the exact offices before assuming a loop. '
          : '') +
        (last.reason === 'District changed'
          ? 'Confirm the receiving district and local jurisdiction. '
          : last.reason === 'Reason unclear'
            ? 'Request the transfer reason and receiving office in writing. '
            : 'Compare the issue with the receiving department’s responsibilities. ') +
        'Keep the transfer notice and check for a new reference. A transfer alone does not show resolution.'
      );
    }
    case 'disposed':
      switch (last.reason) {
        case 'Satisfied with action':
          return 'Keep the closure reply and supporting evidence for your records.';
        case 'Reply lacks details':
          return portal.details + ' ' + portal.review;
        case 'Duplicate cited':
          return (
            'Compare the linked case, dates and requested action. Explain any differences. ' +
            portal.review
          );
        case 'Wrong department cited':
          return (
            'Check whether the portal actually transferred the case. Ask which office accepted it. ' +
            portal.review
          );
        default:
          return (
            'Compare the promised action with what remains outstanding. Keep dated evidence. ' +
            portal.review
          );
      }
    case 'review':
      return 'Track the review acknowledgement. Feedback or an appeal does not establish reopening.';
    case 'reopened':
      return 'Check the new assignment and retain the reopening notice alongside the original reply.';
  }
}
