import { areas, sources, sourceState } from './sources';
export { sourceState };
export const segment = () => ({
  alias: '',
  from: '',
  to: '',
  opening: '',
  closing: '',
  factor: '',
  rollover: false,
  capacity: '',
});
export const charges = {
  energy: 'Energy',
  fixed: 'Fixed charges',
  tax: 'Taxes and duties',
  arrears: 'Arrears',
  adjustment: 'Net adjustments',
  other: 'Other charges',
};
export const bill = () => ({
  start: '',
  end: '',
  basis: 'Unknown',
  units: '',
  total: '',
  disputed: '',
  ...Object.fromEntries(Object.keys(charges).map((k) => [k, ''])),
  meters: [segment()],
});
export const todayIndia = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const validDate = (s) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;

// Integer thousandths for displays and factors, paise for money. Blank is never zero.
function parse(value, places, signed = false) {
  if (
    typeof value !== 'string' ||
    !/^(-?)\d{1,10}(\.\d+)?$/.test(value) ||
    (!signed && value.startsWith('-'))
  )
    return null;
  const [whole, fraction = ''] = value.replace('-', '').split('.');
  if (fraction.length > places) return null;
  return BigInt(whole + fraction.padEnd(places, '0')) * (value.startsWith('-') ? -1n : 1n);
}
function format(n, places = 6) {
  const digits = (n < 0n ? -n : n).toString().padStart(places + 1, '0');
  const decimal = digits.slice(-places);
  return (
    (n < 0n ? '-' : '') +
    digits.slice(0, -places) +
    '.' +
    (places === 2 ? decimal : decimal.replace(/0+$/, '') || '0')
  );
}
export function reconcile(b, today = todayIndia()) {
  const warnings = [],
    steps = [],
    events = [];
  const display = (value) => (parse(value, 3) === null ? 'unknown' : value);
  const periodValid = validDate(b.start) && validDate(b.end) && b.start <= b.end && b.end <= today;
  if (!periodValid)
    warnings.push(
      'Check the billing dates. Both are required in order and cannot be in the future.',
    );
  let measured = 0n,
    complete = periodValid && b.meters.length > 0;
  const aliases = new Set();
  b.meters.forEach((m, i) => {
    const label = 'Meter ' + (i + 1);
    const fail = (reason) => {
      warnings.push(label + ' · ' + reason);
      complete = false;
    };
    const alias = m.alias.trim().toLowerCase();
    if (!alias || aliases.has(alias)) fail('Use a distinct alias for each meter.');
    aliases.add(alias);
    const dates = validDate(m.from) && validDate(m.to) && m.from <= m.to && m.to <= today;
    if (!dates) fail('Check missing, reversed or future reading dates.');
    else {
      if ((i === 0 && m.from !== b.start) || (i === b.meters.length - 1 && m.to !== b.end))
        fail('Reading dates do not cover the exact billing interval.');
      if (i && m.from !== b.meters[i - 1].to)
        fail(
          'The replacement opening date must match the previous removal date. Check the gap or overlap.',
        );
      events.push(
        [m.from, label + (i ? ' installed' : ' opening') + ' · ' + display(m.opening) + ' kWh'],
        [
          m.to,
          label +
            (i === b.meters.length - 1 ? ' closing' : ' removed') +
            ' · ' +
            display(m.closing) +
            ' kWh',
        ],
      );
    }
    const open = parse(m.opening, 3),
      close = parse(m.closing, 3),
      factor = parse(m.factor, 3);
    if (open === null || close === null) fail('Missing or invalid readings.');
    if (factor === null || factor <= 0n) fail('Confirm a positive multiplying factor on the bill.');
    if (open === null || close === null || factor === null || factor <= 0n) return;
    let delta = close - open;
    if (m.rollover) {
      const cap = parse(m.capacity, 3);
      if (cap === null || cap <= open || cap <= close || close >= open)
        return fail('Confirm a single rollover and a reset threshold above both readings.');
      delta += cap;
    } else if (delta < 0n)
      return fail('Reading decreased. Check rollover or replacement records before comparing.');
    const usage = delta * factor;
    measured += usage;
    steps.push(
      label +
        ' · (' +
        (m.rollover
          ? m.capacity + ' − ' + m.opening + ' + ' + m.closing
          : m.closing + ' − ' + m.opening) +
        ') × ' +
        m.factor +
        ' = ' +
        format(usage) +
        ' kWh',
    );
  });
  const billed = parse(b.units, 3);
  if (billed === null) warnings.push('Missing or invalid billed kWh.');
  if (b.basis === 'Estimated')
    warnings.push(
      'Estimated bill. Request the estimate basis and check the next actual bill for reconciliation.',
    );
  const parts = Object.keys(charges).map((key) => parse(b[key], 2, key === 'adjustment'));
  const total = parse(b.total, 2);
  const sum = parts.includes(null) ? null : parts.reduce((a, v) => a + v, 0n);
  if (sum === null || total === null)
    warnings.push(
      'Incomplete or invalid bill amounts. Confirm each line, including any zero amounts.',
    );
  const disputed = parse(b.disputed, 2);
  if (disputed === null)
    warnings.push('Disputed amount missing or invalid. No claim amount inferred.');
  const comparison = complete && billed !== null ? format(billed * 1000n - measured) : null;
  const difference = sum !== null && total !== null ? format(total - sum, 2) : null;
  const lines = [
    'Bill basis · ' + b.basis,
    ...steps,
    'Meter consumption · ' + (complete ? format(measured) + ' kWh' : 'unconfirmed'),
    'Billed units · ' + (billed === null ? 'unknown' : b.units + ' kWh'),
    'Billed minus measured · ' + (comparison === null ? 'not calculated' : comparison + ' kWh'),
    ...Object.values(charges).map(
      (name, i) => name + ' · ' + (parts[i] === null ? 'unknown' : '₹' + format(parts[i], 2)),
    ),
    'Printed total · ' + (total === null ? 'unknown' : '₹' + format(total, 2)),
    'Line item sum · ' + (sum === null ? 'not calculated' : '₹' + format(sum, 2)),
    'Printed total minus line items · ' +
      (difference === null ? 'not calculated' : '₹' + difference),
    'Amount disputed by consumer · ' + (disputed === null ? 'unknown' : '₹' + format(disputed, 2)),
  ];
  return {
    warnings,
    lines,
    events,
    comparison,
    difference,
    periodValid,
    measured: complete ? format(measured) : null,
    billed: billed === null ? null : b.units,
  };
}
export function history(bills, area, today = todayIndia()) {
  const records = bills
    .map((b, i) => ({ b, i, ...reconcile(b, today) }))
    .sort((a, b) => a.b.start.localeCompare(b.b.start));
  const tasks = new Set([
    'Keep an itemised bill and dated display photos for each period.',
    'Retain complaint acknowledgements, replies and any official test report.',
  ]);
  const chronology = [];
  let prior;
  for (const r of records) {
    const { b, i } = r;
    if (b.meters.length > 1)
      tasks.add(
        'Attach the replacement memo, old final reading, new opening reading and both multiplying factors.',
      );
    if (b.meters.some((m) => m.rollover))
      tasks.add('Confirm the register reset threshold and rollover count with the licensee.');
    if (b.basis === 'Estimated')
      tasks.add('Request the estimate calculation and subsequent actual reading.');
    if (prior && r.periodValid) {
      if (b.start < prior.end)
        r.warnings.push('Billing periods overlap. Check the dates before comparing usage.');
      else if (Date.parse(b.start) - Date.parse(prior.end) > 86400000)
        r.warnings.push('Gap between billing periods. Check for a missing bill.');
      const first = b.meters[0],
        last = prior.meters.at(-1);
      if (
        first.alias &&
        last.alias &&
        first.alias.trim().toLowerCase() !== last.alias.trim().toLowerCase()
      )
        r.warnings.push('Meter alias changed between periods. Check the exchange record.');
      else if (
        last.to &&
        last.to === first.from &&
        parse(last.closing, 3) !== parse(first.opening, 3)
      )
        r.warnings.push('Readings at the shared boundary differ. Verify both bills.');
    }
    if (r.periodValid) prior = b;
    for (const [date, label] of r.events)
      chronology.push(date + ' · Period ' + (i + 1) + ' · ' + label);
    if (r.warnings.length)
      tasks.add('Period ' + (i + 1) + ' · resolve flagged questions with the licensee.');
  }
  const refs = sources(area, today);
  const text = [
    'Smart meter complaint preparation · ' + today,
    areas[area],
    'Arithmetic checks only. No official meter test, finding or complaint submission.',
    'Reading chronology · aliases withheld',
    ...chronology.sort((a, b) => a.slice(0, 10).localeCompare(b.slice(0, 10))),
    ...records.flatMap((r) => [
      '',
      'Period ' +
        (r.i + 1) +
        ' · ' +
        (validDate(r.b.start) ? r.b.start : '?') +
        ' to ' +
        (validDate(r.b.end) ? r.b.end : '?'),
      ...r.lines,
      ...r.warnings.map((w) => 'Check · ' + w),
    ]),
    'Evidence checklist',
    ...[...tasks].map((t) => '[ ] ' + t),
    'Official sources',
    ...(refs.length
      ? refs.map((s) => s.citation)
      : ['Local channels unverified. Check the licensee printed on the bill.']),
  ].join('\n');
  return { records, tasks: [...tasks], refs, text };
}
