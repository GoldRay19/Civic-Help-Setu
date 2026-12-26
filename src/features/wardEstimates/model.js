import { formatMonetaryWithUnit, MONETARY_UNIT } from '../../services/budgetToServiceExplainerService';

export const authority = 'Municipal Corporation of Greater Mumbai · Mechanical and Electrical Department';
export const jurisdiction = 'Mumbai, Maharashtra · Municipal works only';
const projects = new Map([
  ['503400348', 'G/North · Shivaji Park cemetery water scrubber, phase II'],
  ['503400654', 'K/West · Varsova cemetery CNG pipeline'],
]);
export const fields = { budget: 'Budget estimate', revised: 'Revised estimate', spent: 'Expenditure' };
export const tasks = [
  'Match the ward, project ledger code and cost centre.',
  'Check both estimates and the expenditure cut-off against the cited statements.',
  'Ask the municipal department for missing statements or explanations of changed codes.',
  'Keep the matching work order or inspection report separately.',
];

export function money(value) {
  return value == null ? 'Unavailable' : formatMonetaryWithUnit(value * 1000, MONETARY_UNIT.INR);
}

function validate(row, now) {
  const url = new URL(row.url);
  if (row.scope !== 'mcgm-me' || !projects.has(row.gl) || row.unit !== 'INR thousands' ||
      !['www.mcgm.gov.in', 'portal.mcgm.gov.in'].includes(url.host) ||
      url.protocol !== 'https:' || url.username || url.password || !url.pathname.endsWith('.pdf') ||
      typeof row.centre !== 'string' || !/^\d{10}$/.test(row.centre) ||
      !['budget', 'revised'].includes(row.column) || !Number.isSafeInteger(row.version) ||
      !['verified', 'unavailable', 'unverified', 'conflicting', 'superseded', 'incomplete'].includes(row.status) ||
      typeof row.review !== 'string' || !row.review.trim() ||
      !Number.isFinite(Date.parse(row.asOf)) || new Date(row.asOf).toISOString().slice(0, 10) !== row.asOf ||
      !Number.isFinite(Date.parse(row.checked)) || new Date(row.checked).toISOString().replace('.000Z', 'Z') !== row.checked ||
      Date.parse(row.checked) > now || row.checked.slice(0, 10) < row.asOf ||
      ![row.estimate, row.spent].every(n => n === null || (Number.isSafeInteger(n * 1000) && typeof n === 'number' && n >= 0)))
    throw Error('Invalid municipal statement');
}

export function buildIndex(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Invalid ledger');
  const groups = new Map();
  const seen = new Set();
  for (const row of rows) {
    validate(row, now);
    const id = [row.gl, row.asOf, row.column, row.version].join('/');
    if (seen.has(id)) throw Error('Duplicate statement');
    seen.add(id);
    const group = groups.get(row.gl) || { gl: row.gl, name: projects.get(row.gl), years: [] };
    const start = Number(row.asOf.slice(0, 4)) - Number(row.asOf.slice(5, 7) < '04');
    let year = group.years.find(y => y.start === start);
    if (!year) {
      year = { start, label: start + '–' + (start + 1), history: [] };
      group.years.push(year);
    }
    const flags = new Set();
    if (row.status !== 'verified') flags.add(row.status);
    if (row.estimate === null || row.spent === null) flags.add('incomplete');
    if (now - Date.parse(row.checked) >= 90 * 86400000) flags.add('stale');
    year.history.push({ ...row, flags });
    groups.set(row.gl, group);
  }
  for (const group of groups.values()) {
    group.years.sort((a, b) => a.start - b.start);
    for (const year of group.years) {
      year.history.sort((a, b) => a.asOf.localeCompare(b.asOf) || a.version - b.version);
      for (const row of year.history) {
        const prior = year[row.column];
        if (row.version !== (prior?.version ?? 0) + 1 || (prior && row.checked <= prior.checked))
          throw Error('Missing or unordered revision');
        if (prior) prior.flags.add('superseded');
        year[row.column] = row;
        year.spent = row;
      }
      if (year.budget && year.revised && year.budget.centre !== year.revised.centre) {
        year.budget.flags.add('conflicting');
        year.revised.flags.add('conflicting');
      }
    }
  }
  return [...groups.values()];
}

export function value(row, field) {
  return row?.[field === 'spent' ? 'spent' : 'estimate'] ?? null;
}

export function difference(a, b, field) {
  if (!Object.hasOwn(fields, field) || ![a, b].every(row => row && row.status === 'verified' && value(row, field) !== null &&
      [...row.flags].every(flag => flag === 'incomplete')) ||
      ['scope', 'gl', 'unit', 'centre'].some(k => a[k] !== b[k]) ||
      (field === 'spent' && a.asOf.slice(5) !== b.asOf.slice(5))) return null;
  return value(b, field) - value(a, field);
}

export function readChecks(raw) {
  const list = JSON.parse(raw);
  if (!Array.isArray(list) || list.length !== tasks.length || !list.every(v => typeof v === 'boolean'))
    throw Error('Invalid checks');
  return list;
}
