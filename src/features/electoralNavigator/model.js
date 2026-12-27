import { safeHttpUrl } from '../../utils/safeContent';
import { recommendElectoralForm } from '../../services/voterRollAssistantService';
function route(task, title, first, second) {
  const form = recommendElectoralForm(task).formCode;
  return {
    task,
    title: form + ' · ' + title,
    scopes: [form, 'portal'],
    actions: [
      'Roll checked',
      'Evidence reviewed',
      'Registration office contacted',
      'Application lodged externally',
      'Acknowledgement received',
      'Notice received',
      'Response provided',
      'Decision received',
    ],
    tasks: [
      first,
      second,
      'Check the constituency and current instructions with its registration officer.',
      'Optional · Keep a private copy of your application and receipt.',
      'Optional · Keep notices and a dated record of any response.',
    ],
  };
}
export const paths = {
  new: route(
    'new_inclusion',
    'First inclusion',
    'Check the existing roll to avoid duplicate enrolment.',
    'Review the photo, age and ordinary residence evidence in the form.',
  ),
  overseas: route(
    'nri_inclusion',
    'Overseas inclusion',
    'Identify the constituency for the Indian residence in your passport.',
    'Review passport and visa evidence and the instructions for post or in-person presentation.',
  ),
  shift: route(
    'address_shift',
    'Change of residence',
    'Compare the previous entry and new constituency.',
    'Check the accepted address evidence for the new residence.',
  ),
  correct: route(
    'detail_correction',
    'Correct an entry',
    'Compare the entry with your supporting record privately.',
    'Identify each field to change and prepare supporting proof.',
  ),
  replace: route(
    'epic_replacement',
    'Replace a voter card',
    'Identify the reason for replacement.',
    'Check the instructions for returning a damaged card or documenting a loss.',
  ),
  proposed: route(
    'deletion_objection',
    'Object to a proposed inclusion',
    'Check that the entry is proposed and identify the relevant roll.',
    'Match the objection to a listed reason and check the evidence with the officer.',
  ),
  existing: route(
    'deletion_objection',
    'Request deletion of an existing entry',
    'Check the current roll and the correct constituency.',
    'Prepare verifiable evidence for the stated reason. Do not rely on rumour.',
  ),
  own: route(
    'deletion_objection',
    'Request removal of my own entry',
    'Confirm that you intend removal. Check the shifting option separately if moving.',
    'Check the reasons listed for your own entry and supporting records.',
  ),
};
const scopes = Object.fromEntries(
  ['6', '6A', '7', '8'].map((code) => [
    'Form ' + code,
    [
      'India · national electoral roll forms',
      'voters.eci.gov.in',
      '/formspdf/Form_' + code + '_English.pdf',
    ],
  ]),
);
scopes.portal = ['India · ECI national directory', 'voters.eci.gov.in', '/'];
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
