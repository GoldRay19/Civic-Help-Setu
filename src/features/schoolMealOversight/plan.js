import { dayOutcome } from '../../data/recordWorkspaces/school-meal-service-record';
import { areas, today, validDate } from './catalog';

const delivery = ['Unknown', 'Meal served', 'Partly served', 'No meal observed'];
const components = [
  'Unknown',
  'Rice',
  'Roti',
  'Dal or pulses',
  'Vegetables',
  'Egg',
  'Fruit',
  'Milk',
  'Other item',
];
export const fields = {
  observed: delivery,
  school: ['Unknown', 'Meal served', 'Partly served', 'No meal reported'],
  issue: ['Availability', 'Menu variation', 'Meal quality', 'Hygiene', 'Follow-up'],
  day: ['Not confirmed', 'Scheduled meal day', 'Holiday or no service scheduled'],
  menuSource: ['Not checked', 'School notice', 'Department publication', 'Conflicting menus'],
  expected: components,
  served: components,
  change: ['Not checked', 'School confirmed substitution', 'No explanation received'],
  washing: ['Not observed', 'Soap and water seen', 'Soap or water not seen'],
  storage: ['Not observed', 'Food covered', 'Food appeared uncovered'],
  utensils: ['Not observed', 'Appeared clean', 'Visible residue'],
  contact: [
    'Not contacted',
    'Head teacher',
    'School Management Committee',
    'Block or district education office',
    'State portal',
  ],
  response: [
    'No update',
    'Acknowledged',
    'Action reported',
    'Closure reported',
    'Concern observed again',
  ],
  request: [
    'Please confirm meal service for the recorded day.',
    'Please clarify the applicable menu and any substitution.',
    'Please review the hygiene observations and describe any action taken.',
    'Please provide an update on the earlier request.',
  ],
};
export const dates = { date: true, menuDate: true, raised: true, reply: true };
export const labels = {
  issue: 'Concern category',
  date: 'Meal date',
  day: 'School calendar',
  observed: 'What you observed',
  school: 'School account',
  menuSource: 'Menu source',
  menuDate: 'Menu effective from',
  expected: 'One listed item to compare',
  served: 'Corresponding item observed',
  change: 'Substitution update',
  washing: 'Handwashing facilities',
  storage: 'Food covering',
  utensils: 'Serving utensils',
  contact: 'Last contact',
  raised: 'Date contacted',
  response: 'Latest update',
  reply: 'Update date',
  request: 'Request to include',
};
export const evidence = [
  'Dated menu',
  'School calendar',
  'Observation note',
  'Redacted kitchen photo',
  'Acknowledgement',
  'Written response',
];
export const blank = {
  version: 1,
  ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v[0]])),
  ...Object.fromEntries(Object.keys(dates).map((k) => [k, ''])),
  items: [],
};
export function validate(d) {
  if (
    d?.version !== 1 ||
    typeof d.area !== 'string' ||
    !Object.hasOwn(areas, d.area) ||
    Object.keys(d).some((k) => k !== 'area' && !Object.hasOwn(blank, k)) ||
    Object.entries(fields).some(([k, v]) => !v.includes(d[k])) ||
    !Array.isArray(d.items) ||
    new Set(d.items).size !== d.items.length ||
    d.items.some((v) => !evidence.includes(v))
  )
    return 'Invalid report or unsupported version.';
  if (Object.keys(dates).some((k) => d[k] !== '' && (!validDate(d[k]) || d[k] > today())))
    return 'Use valid dates up to today.';
  return '';
}
const outcomes = ['', 'served', 'partial', 'notServed'];
function deliveryOutcome(d) {
  const accounts = ['observed', 'school'].map((k) => ({
    values: { served: { state: 'value', value: outcomes[fields[k].indexOf(d[k])] } },
  }));
  return dayOutcome(accounts).outcome;
}
export function advice(d) {
  const lines = [];
  const outcome = deliveryOutcome(d);
  if (!d.date || d.day === 'Not confirmed')
    lines.push('Confirm the meal date and service calendar before treating a meal as missed.');
  if (outcome === 'conflict')
    lines.push(
      'Accounts differ. Ask the head teacher to check the service record. Neither account is a finding.',
    );
  else if (d.day === 'Holiday or no service scheduled')
    lines.push(
      'Do not count a scheduled closure as a missed meal. Confirm any special arrangements.',
    );
  else if (outcome === 'none') lines.push('No availability information yet.');
  else if (d.date && d.day === 'Scheduled meal day' && outcome !== 'served')
    lines.push('Ask the school to clarify partial or missing service on this scheduled day.');
  if (d.menuSource === 'Conflicting menus' || (d.date && d.menuDate > d.date))
    lines.push('Menu dates or sources conflict. Confirm which menu applied.');
  else if (
    !d.menuDate ||
    !d.date ||
    d.menuSource === 'Not checked' ||
    [d.expected, d.served].some((v) => ['Unknown', 'Other item'].includes(v))
  )
    lines.push('Menu comparison incomplete. Check the dated notice and corresponding item.');
  else if (
    outcome === 'conflict' ||
    !['Meal served', 'Partly served'].includes(d.observed) ||
    d.day !== 'Scheduled meal day'
  )
    lines.push('Confirm service before comparing menu items.');
  else if (d.expected === d.served)
    lines.push('The selected item matches. This does not verify the whole meal.');
  else
    lines.push(
      d.change === 'School confirmed substitution'
        ? 'Different item with a reported substitution. Check the updated notice.'
        : 'Items differ. Ask whether there was a substitution.',
    );
  if (['washing', 'storage', 'utensils'].some((k) => d[k] === fields[k][2]))
    lines.push(
      'Share the specific observation privately with the head teacher or School Management Committee. Request a check without assigning blame.',
    );
  if ((d.raised && d.raised < d.date) || (d.reply && d.reply < d.raised))
    lines.push('Follow-up dates conflict. Check the sequence.');
  if (d.contact === 'Not contacted' && (d.raised || d.response !== 'No update'))
    lines.push('Contact details conflict. Confirm whether the concern was raised.');
  if (d.reply && d.response === 'No update')
    lines.push('An update date is present without an update. Check the record.');
  if (d.contact !== 'Not contacted' && !d.raised) lines.push('Contact date missing.');
  if (d.response !== 'No update' && !d.reply) lines.push('Update date missing.');
  if (d.response === 'Concern observed again')
    lines.push(
      'Record the new date separately. Ask the district meal office to review the earlier response.',
    );
  else if (d.response === 'Closure reported')
    lines.push('Check what changed before marking the concern resolved.');
  else if (d.contact === 'Not contacted')
    lines.push('Start with the head teacher or school committee and ask for acknowledgement.');
  else if (d.contact === 'State portal')
    lines.push('Use the state follow-up channel. Keep the receipt private.');
  else
    lines.push(
      'If unresolved, confirm the block or district education contact and use the state channel for follow-up.',
    );
  return lines;
}
export function summary(d, refs) {
  return [
    'Private midday meal report · unverified observations · ' + today(),
    areas[d.area],
    ...Object.entries(labels).map(([k, label]) => label + ' · ' + (d[k] || 'Unknown')),
    'Evidence held privately',
    ...evidence.map((v) => (d.items.includes(v) ? '[x] ' : '[ ] ') + v),
    'Preparation tips',
    ...advice(d),
    'Official references',
    ...refs,
    'No complaint has been submitted by Civic Help Setu.',
  ].join('\n');
}
