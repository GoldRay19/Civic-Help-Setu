export const BILLING_UNITS = Object.freeze([
  { id: 'per-entry', label: 'Per entry' },
  { id: 'per-hour', label: 'Per hour' },
  { id: 'per-30-minutes', label: 'Per 30 minutes' },
  { id: 'per-day', label: 'Per day' },
  { id: 'per-night', label: 'Per night' },
  { id: 'flat', label: 'Flat charge' },
]);

export const FEE_SCHEDULE_FIELDS = Object.freeze([
  'scheduleReference',
  'effectiveFrom',
  'effectiveTo',
  'vehicleClass',
  'billingUnit',
  'baseAmount',
  'graceMinutes',
  'maximumAmount',
  'issuingAuthority',
  'sourceUrl',
]);

export function validateFeeSchedule(schedule) {
  const errors = [];
  for (const field of FEE_SCHEDULE_FIELDS) {
    if (schedule?.[field] === undefined || schedule?.[field] === null || schedule?.[field] === '') {
      errors.push(`${field} is required.`);
    }
  }
  const amount = Number(schedule?.baseAmount);
  if (schedule?.baseAmount !== '' && (!Number.isFinite(amount) || amount < 0)) {
    errors.push('Base amount must be a non-negative number.');
  }
  const maximum = schedule?.maximumAmount === '' ? null : Number(schedule?.maximumAmount);
  if (maximum !== null && (!Number.isFinite(maximum) || maximum < 0)) {
    errors.push('Maximum amount must be a non-negative number.');
  }
  if (Number.isFinite(amount) && Number.isFinite(maximum) && maximum !== null && maximum < amount) {
    errors.push('Maximum amount cannot be lower than the base amount.');
  }
  if (!Number.isInteger(Number(schedule?.graceMinutes)) || Number(schedule?.graceMinutes) < 0) {
    errors.push('Grace period must be a non-negative whole number of minutes.');
  }
  if (schedule?.effectiveFrom && schedule?.effectiveTo && schedule.effectiveTo < schedule.effectiveFrom) {
    errors.push('Effective-to date cannot precede effective-from date.');
  }
  if (schedule?.sourceUrl) {
    try {
      const url = new URL(schedule.sourceUrl);
      if (url.protocol !== 'https:' || url.username || url.password) errors.push('Schedule source must be a public HTTPS URL without credentials.');
    } catch {
      errors.push('Schedule source URL is invalid.');
    }
  }
  return [...new Set(errors)];
}

export function isScheduleEffective(schedule, date) {
  if (!schedule?.effectiveFrom || !date) return false;
  if (date < schedule.effectiveFrom) return false;
  if (schedule.effectiveTo && date > schedule.effectiveTo) return false;
  return true;
}

export function findApplicableSchedules(schedules, context = {}) {
  return schedules.filter((schedule) => {
    if (context.vehicleClass && schedule.vehicleClass !== context.vehicleClass) return false;
    if (context.billingUnit && schedule.billingUnit !== context.billingUnit) return false;
    if (context.date && !isScheduleEffective(schedule, context.date)) return false;
    if (context.location && schedule.location && schedule.location !== context.location) return false;
    return true;
  });
}

export function calculateIndicativeCharge(schedule, duration = {}) {
  const base = Number(schedule?.baseAmount);
  const minutes = Number(duration.minutes);
  const grace = Number(schedule?.graceMinutes || 0);
  if (!Number.isFinite(base) || base < 0 || !Number.isFinite(minutes) || minutes < 0) {
    return { valid: false, amount: null, reason: 'Enter a valid non-negative amount and duration.' };
  }
  if (minutes <= grace) return { valid: true, amount: 0, billableUnits: 0, reason: 'Duration is within the entered grace period.' };
  let units = 1;
  switch (schedule.billingUnit) {
    case 'per-hour':
      units = Math.ceil(minutes / 60);
      break;
    case 'per-30-minutes':
      units = Math.ceil(minutes / 30);
      break;
    case 'per-day':
      units = Math.ceil(minutes / 1440);
      break;
    case 'per-night':
    case 'per-entry':
    case 'flat':
      units = 1;
      break;
    default:
      return { valid: false, amount: null, reason: 'Unknown billing unit.' };
  }
  const raw = Math.round(base * units * 100) / 100;
  const maximum = schedule.maximumAmount === '' || schedule.maximumAmount == null ? null : Number(schedule.maximumAmount);
  const amount = Number.isFinite(maximum) && maximum >= 0 ? Math.min(raw, maximum) : raw;
  return {
    valid: true,
    amount,
    rawAmount: raw,
    billableUnits: units,
    capped: amount !== raw,
    reason: amount !== raw ? 'The entered maximum amount caps the indicative total.' : 'Calculated from the entered schedule fields only.',
  };
}

export function compareScheduleAndReceipt(schedule, receipt = {}) {
  const expected = calculateIndicativeCharge(schedule, { minutes: receipt.minutes });
  const actual = Number(receipt.amount);
  if (!expected.valid || !Number.isFinite(actual) || actual < 0) {
    return { status: 'incomplete', expected, actual: null, difference: null, explanation: 'A valid duration and receipt amount are required.' };
  }
  const difference = Math.round((actual - expected.amount) * 100) / 100;
  return {
    status: difference === 0 ? 'match' : 'difference',
    expected,
    actual,
    difference,
    explanation: difference === 0
      ? 'The entered receipt amount matches this indicative calculation.'
      : 'The entered receipt amount differs from this calculation. Verify schedule applicability, taxes, concessions, rounding and amendments with the issuing authority.',
  };
}

export function scheduleVersionWarnings(schedules) {
  const warnings = [];
  const byReference = new Map();
  for (const schedule of schedules) {
    const key = String(schedule.scheduleReference || '').trim();
    if (!key) continue;
    if (byReference.has(key)) warnings.push(`Duplicate schedule reference: ${key}.`);
    else byReference.set(key, schedule);
  }
  for (let left = 0; left < schedules.length; left += 1) {
    for (let right = left + 1; right < schedules.length; right += 1) {
      const a = schedules[left];
      const b = schedules[right];
      if (a.vehicleClass !== b.vehicleClass || a.billingUnit !== b.billingUnit) continue;
      const aEnd = a.effectiveTo || '9999-12-31';
      const bEnd = b.effectiveTo || '9999-12-31';
      if (a.effectiveFrom <= bEnd && b.effectiveFrom <= aEnd) {
        warnings.push(`Overlapping effective periods for ${a.vehicleClass} (${a.scheduleReference || 'unnamed'} / ${b.scheduleReference || 'unnamed'}).`);
      }
    }
  }
  return warnings;
}

export function buildScheduleQuestionList(schedule, receipt = {}) {
  return [
    `Please confirm whether schedule ${schedule?.scheduleReference || '[reference]'} applies to the observed location.`,
    `Please confirm the applicable vehicle class: ${schedule?.vehicleClass || '[class not recorded]'}.`,
    `Please confirm the billing unit and grace period: ${schedule?.billingUnit || '[unit not recorded]'} / ${schedule?.graceMinutes ?? '[unknown]'} minutes.`,
    `Please confirm the effective period: ${schedule?.effectiveFrom || '[start unknown]'} to ${schedule?.effectiveTo || '[end not stated]'}.`,
    `Please explain any difference between the indicative amount and the receipt amount of ${receipt.amount ?? '[not supplied]'}.`,
    'Please identify any amendment, concession, tax or additional charge that changes the calculation.',
  ];
}

export function buildScheduleAuditRow(schedule, dateChecked = '') {
  return {
    scheduleReference: String(schedule?.scheduleReference || '').slice(0, 120),
    issuingAuthority: String(schedule?.issuingAuthority || '').slice(0, 180),
    effectiveFrom: schedule?.effectiveFrom || '',
    effectiveTo: schedule?.effectiveTo || '',
    vehicleClass: String(schedule?.vehicleClass || '').slice(0, 80),
    billingUnit: schedule?.billingUnit || '',
    baseAmount: Number.isFinite(Number(schedule?.baseAmount)) ? Number(schedule.baseAmount) : null,
    sourceUrl: String(schedule?.sourceUrl || '').slice(0, 500),
    dateChecked,
    verifiedByUser: false,
  };
}
