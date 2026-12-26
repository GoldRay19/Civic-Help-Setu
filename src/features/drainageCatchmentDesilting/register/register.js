import { isValidIsoDate } from '../../../services/stormwaterAccountabilityEngine.js';
import { FRESHNESS_MAX_AGE_DAYS } from '../../../constants/stormwaterAccountability.js';
import { maskReferenceCode, scanSensitiveInput } from '../privacy.js';
import { assets, sheet, tender, wards } from './assets.js';

export const types = {
  observation: 'Resident observation',
  plan: 'Planned desilting date',
  inspection: 'Inspection record',
  order: 'Work order',
  partial: 'Partial work reported',
  completion: 'Completion reported',
  check: 'Post-work inspection',
};
export const findings = {
  clear: 'No visible obstruction',
  silt: 'Silt still visible',
  blocked: 'Visible blockage',
  uncertain: 'Could not assess',
  disputed: 'Completion disputed',
};
export const phases = { before: 'Before work', after: 'After work', unknown: 'Timing uncertain' };
export const reviewDays = FRESHNESS_MAX_AGE_DAYS.work_order_status;
const day = value => typeof value === 'string' && value.length === 10 && isValidIsoDate(value);
const age = (date, today) => (Date.parse(today) - Date.parse(date)) / 86400000;
const negative = e => ['blocked', 'silt', 'disputed'].includes(e.finding);

function reference(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!/^(?=.*[0-9])[A-Z0-9][A-Z0-9./-]{1,30}$/.test(code) || /\d{8}|(?:OTP|PAN|PIN|AADHAAR)/.test(code) ||
      scanSensitiveInput(code).blocked) throw new Error('Use a short public reference code with a digit. Omit names and personal numbers.');
  return code;
}

// Construct from a whitelist on entry and on restore. Residents cannot choose
// an official verification flag, supply map coordinates or attach private files.
export function append(records, input, today) {
  const { asset, type, date } = input;
  if (!assets.has(asset) || !Object.hasOwn(types, type)) throw new Error('Select a listed stretch and record type.');
  if (!day(today) || !day(date) || date < '2024-01-01' || date.slice(0, 4) > today.slice(0, 4) ||
      (type !== 'plan' && date > today)) throw new Error('Check the date. Only a plan can be future-dated within this year.');
  const entry = { asset, type, date };
  if (type !== 'observation') entry.ref = reference(input.ref);
  if (type === 'order' && input.contractor) entry.contractor = reference(input.contractor);
  if (['observation', 'inspection', 'check'].includes(type)) {
    if (!Object.hasOwn(findings, input.finding)) throw new Error('Choose the recorded condition.');
    entry.finding = input.finding;
    entry.phase = type === 'check' ? 'after' : input.phase;
    if (!Object.hasOwn(phases, entry.phase) || (entry.finding === 'disputed' && entry.phase !== 'after')) {
      throw new Error('For a disputed completion, select After work. Otherwise choose the timing of your evidence.');
    }
  }
  if (records.some(row => row.asset === asset && row.date === date && row.type === type &&
      row.ref === entry.ref && row.finding === entry.finding && row.phase === entry.phase)) {
    throw new Error('This record is already in the log.');
  }
  return [...records, entry];
}

export function restore(data, today) {
  if (data?.version !== 1 || !Array.isArray(data.records)) throw new Error('Unsupported saved register.');
  return data.records.reduce((rows, input) => append(rows, input, today), []);
}

export const provenance = row => row.type === 'observation'
  ? 'Resident · unverified' : 'Resident-cited document · unverified';

export function label(row) {
  return [row.date, types[row.type], phases[row.phase], findings[row.finding], provenance(row),
    row.ref && 'Ref ' + row.ref, row.contractor && 'Contractor code ' + row.contractor].filter(Boolean).join(' · ');
}

// Calendar-year views separate monsoon cycles. An observation can challenge
// a reported outcome, but cannot certify a completion or create a work order.
export function review(asset, records, year, today) {
  const rows = records.filter(e => e.asset === asset.id && e.date.startsWith(year + '-'))
    .sort((a, b) => a.date.localeCompare(b.date));
  const latest = type => rows.findLast(e => e.type === type);
  const plan = latest('plan');
  const order = latest('order');
  const completion = latest('completion');
  const partial = latest('partial');
  const before = rows.filter(e => e.phase === 'before');
  const after = rows.filter(e => e.phase === 'after');
  const relevant = after.filter(e => !completion || e.date >= completion.date);
  const timingConflict = !!completion && (before.some(e => e.date > completion.date) ||
    (after.length > 0 && !relevant.length));
  const stale = !!order && age(order.date, today) > reviewDays;
  const disputed = relevant.some(e => e.finding === 'disputed') ||
    (completion && (relevant.some(negative) || partial?.date >= completion.date));
  const conflicting = timingConflict || (relevant.some(negative) && relevant.some(e => e.finding === 'clear'));
  const check = relevant.findLast(e => e.type === 'check');
  const planDate = plan?.date || (year === '2024' ? tender.target : null);
  let status = planDate ? 'Planned · completion unknown' : 'No work status recorded';
  if (order) status = 'Work order recorded';
  if (partial) status = 'Partial work reported';
  if (completion) status = 'Completion reported · check needed';
  if (completion && check?.finding === 'clear') status = 'Post-work check recorded';
  if (completion && order?.date > completion.date) status = 'Newer order · confirm work scope';
  if (conflicting) status = 'Conflicting observations';
  if (disputed) status = 'Disputed completion';
  const unresolved = status !== 'Post-work check recorded' || stale;
  return { asset, rows, plan, planDate, order, completion, before, after, check, stale,
    conflicting, status, unresolved };
}

export function wardRows(ward, records, year, today) {
  return [...assets.values()].filter(asset => asset.ward === ward)
    .map(asset => review(asset, records, year, today));
}

// Rebuild from fixed public fields and controlled labels. Never serialize raw entries.
export function wardSummary(ward, records, year, today) {
  if (!Object.hasOwn(wards, ward) || !day(today) || !/^\d{4}$/.test(year) || year < '2024' || year > today.slice(0, 4)) {
    throw new Error('Choose a valid ward and year.');
  }
  const open = wardRows(ward, records, year, today).filter(item => item.unresolved);
  const lines = [
    'Mumbai · Ward ' + wards[ward] + ' · ' + year + ' · unresolved records · ' + today,
    tender.owner, 'Selected stretches only. Missing evidence does not establish unfinished work.',
    'Resident reports and cited documents are unverified. Confirm with the ward office.',
    'Asset inventory · ' + tender.title + ' · ' + tender.id + ' · checked ' + tender.checked,
    'Unresolved stretches · ' + open.length,
  ];
  for (const item of open) {
    const { asset, plan, planDate, order, completion, rows } = item;
    lines.push('', asset.id + ' · ' + asset.name, sheet(asset.page), item.status,
      'Plan · ' + (plan ? plan.date + ' · resident-cited schedule' : planDate ? planDate + ' · historical ward tender p.165' : 'unknown'),
      'Work order · ' + (order ? order.date + ' · ' + maskReferenceCode(order.ref) + ' · resident-cited' : 'unknown'),
      'Completion · ' + (completion ? completion.date + ' · resident-cited' : 'unconfirmed'));
    if (item.stale) lines.push('Stale work order · check for revisions');
    if (item.conflicting) lines.push('Evidence conflicts · request human review');
    for (const row of rows.filter(e => e.finding || e.type === 'partial')) {
      lines.push([row.type === 'observation' ? row.date.slice(0, 7) : row.date,
        types[row.type], phases[row.phase], findings[row.finding], provenance(row)].filter(Boolean).join(' · '));
    }
  }
  return lines.join('\n');
}
