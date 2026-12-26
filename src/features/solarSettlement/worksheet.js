import { validDay } from './rules';

export const initial = {
  mode: 'net', generation: '', generationUnit: 'kWh', consumption: '', consumptionUnit: 'kWh',
  exported: '', meter: '', commissioned: '', statement: '', creditDate: '',
  billImport: '', billExport: '', credit: '', rate: '', status: 'waiting',
};
export const statuses = {
  waiting: 'Waiting for the first bill',
  checking: 'Statement received • reviewing credit',
  query: 'Asked the DISCOM to clarify',
  seen: 'Credit seen on statement',
};

// Integer milli-Wh avoids floating point residuals. Missing inputs are never zero.
const scale = { Wh: 1, kWh: 1000, MWh: 1000000 };
export function energy(value, unit = 'kWh') {
  if (!Object.hasOwn(scale, unit) || !/^\d{1,8}(\.\d{1,3})?$/.test(value)) return null;
  const result = Math.round(Number(value) * 1000) * scale[unit];
  return Number.isSafeInteger(result) ? result : null;
}

function quantity(n) {
  return (n / 1000000).toFixed(6).replace(/\.?0+$/, '') + ' kWh';
}

export function reconcile(form, today) {
  const issues = [];
  const notes = [];
  const gross = form.mode === 'gross';
  const dates = [form.meter, form.commissioned, form.statement, form.creditDate].filter(Boolean);
  if (dates.some((date, i) => !validDay(date) || date > today || date < dates[i - 1])) {
    issues.push('Check meter, commissioning, statement and credit dates. Use actual dates in that order.');
  }
  if (form.status !== 'waiting' && (!form.commissioned || !form.statement)) {
    issues.push('Add the commissioning and first statement dates to complete the timeline.');
  }
  if (form.status === 'seen' && !form.creditDate) issues.push('Record the date you saw the credit.');
  if (form.creditDate && form.status !== 'seen') issues.push('Check the credit date against the selected status.');

  function read(key, label) {
    if (form[key] === '') return null;
    const result = energy(form[key], form[key + 'Unit']);
    if (result === null) issues.push(label + ' needs a non-negative number with up to eight whole digits and three decimals.');
    return result;
  }
  const generation = read('generation', 'Generation');
  const consumption = read('consumption', 'Consumption');
  const exported = gross ? generation : read('exported', 'Measured export');
  const billImport = read('billImport', 'Statement imports');
  const billExport = read('billExport', 'Statement exports');
  const credit = read('credit', 'Statement credit');
  if (gross && form.rate && !/^\d{1,4}(\.\d{1,4})?$/.test(form.rate)) {
    issues.push('Check the feed-in rate. Use up to four whole digits and four decimals.');
  }
  if (generation === null || consumption === null || exported === null) {
    notes.push('Enter generation, consumption and, for net metering, measured export. Use 0 only if measured.');
    return { issues, notes };
  }
  const used = generation - exported;
  if (used < 0 || used > consumption) {
    issues.push('The figures do not balance. Check export, units, billing period and any battery flows.');
    return { issues, notes };
  }
  const imported = consumption - used;
  const basis = gross ? generation : Math.max(0, exported - imported);
  notes.push('Solar used on site under this model • ' + quantity(used));
  notes.push('Calculated grid import • ' + quantity(imported));
  notes.push('Grid export • ' + quantity(exported));
  if (!gross) notes.push('Import after simple offset • ' + quantity(Math.max(0, imported - exported)));
  notes.push((gross ? 'Gross generation basis' : 'Simple surplus before banking rules') + ' • ' + quantity(basis));

  function compare(label, actual, expected) {
    if (actual === null) return;
    const diff = actual - expected;
    notes.push(label + (diff === 0 ? ' matches the worksheet.' :
      ' differs by ' + quantity(Math.abs(diff)) + (diff > 0 ? ' above' : ' below') + ' the worksheet. Ask for the calculation.'));
  }
  compare('Statement import', billImport, imported);
  compare('Statement export', billExport, exported);
  compare('Statement credit quantity', credit, basis);
  if (credit === null) notes.push('No comparable credit units entered. Check the statement with your DISCOM.');
  if (gross && /^\d{1,4}(\.\d{1,4})?$/.test(form.rate)) {
    const scaledRate = BigInt(Math.round(Number(form.rate) * 10000));
    const paise = (BigInt(generation) * scaledRate + 50000000n) / 100000000n;
    notes.push('Generation × entered rate only • ₹' + (paise / 100n) + '.' + String(paise % 100n).padStart(2, '0'));
  }
  return { issues, notes };
}
