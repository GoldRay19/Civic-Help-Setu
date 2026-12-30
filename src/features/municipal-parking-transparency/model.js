export const CONTRACT_STATUSES = Object.freeze({
  CURRENT: 'current',
  EXPIRING: 'expiring',
  EXPIRED: 'expired',
  UNDATED: 'undated',
  UNVERIFIED: 'unverified',
});

export const FEE_TYPES = Object.freeze([
  'Hourly parking',
  'Daily parking',
  'Monthly pass',
  'Two-wheeler',
  'Four-wheeler',
  'Commercial vehicle',
  'Penalty / towing',
  'Other',
]);

export const SOURCE_STATES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'unverified',
  'unavailable',
  'conflicting',
]);

export function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export function contractStatus(contract, today = new Date()) {
  const start = parseDate(contract?.startDate);
  const end = parseDate(contract?.endDate);
  if (!end) return contract?.endDate ? CONTRACT_STATUSES.UNVERIFIED : CONTRACT_STATUSES.UNDATED;
  const now = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (end < now) return CONTRACT_STATUSES.EXPIRED;
  const days = Math.ceil((end.getTime() - now.getTime()) / 86400000);
  if (days <= 90) return CONTRACT_STATUSES.EXPIRING;
  if (start && start > now) return CONTRACT_STATUSES.UNVERIFIED;
  return CONTRACT_STATUSES.CURRENT;
}

export function normalizeAmount(value) {
  if (value === '' || value === null || value === undefined) return null;
  const amount = Number(String(value).replace(/[₹,\s]/g, ''));
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) / 100 : null;
}

export function compareFeeNotice({ publishedFee, displayedFee, feeType, contractStatus: status }) {
  const published = normalizeAmount(publishedFee);
  const displayed = normalizeAmount(displayedFee);
  if (published === null || displayed === null) {
    return { result: 'incomplete', difference: null, message: 'Enter both amounts from dated, attributable sources before comparing.' };
  }
  if (status === CONTRACT_STATUSES.EXPIRED) {
    return { result: 'expired-source', difference: displayed - published, message: 'The referenced contract is expired. Do not treat it as proof of the currently authorised fee.' };
  }
  if (published === displayed) {
    return { result: 'match', difference: 0, message: `The amounts match for ${feeType || 'the selected fee type'}; confirm vehicle class, time band and effective date.` };
  }
  return {
    result: 'difference',
    difference: Math.round((displayed - published) * 100) / 100,
    message: displayed > published
      ? 'The displayed amount is higher than the entered published amount. Ask the issuing authority to confirm the current schedule and any lawful add-ons.'
      : 'The displayed amount is lower than the entered published amount. Confirm whether a concession, time band or revised schedule applies.',
  };
}

export function sourceFreshness(source, today = new Date()) {
  const verified = parseDate(source?.lastVerified);
  if (!verified || source?.state === 'unavailable' || source?.state === 'conflicting') return source?.state || 'unverified';
  const age = Math.floor((Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - verified.getTime()) / 86400000);
  if (age < 0) return 'unverified';
  if (age > 365) return 'stale';
  if (age > 180) return 'aging';
  return 'verified';
}

export function validateContract(input) {
  const errors = [];
  if (!String(input?.municipality || '').trim()) errors.push('Municipality or local body is required.');
  if (!String(input?.location || '').trim()) errors.push('Parking location or zone is required.');
  if (!String(input?.operator || '').trim()) errors.push('Operator name is required, or enter “Not disclosed”.');
  if (!String(input?.contractReference || '').trim()) errors.push('Contract or tender reference is required.');
  if (input?.startDate && !parseDate(input.startDate)) errors.push('Start date must be a real date in YYYY-MM-DD format.');
  if (input?.endDate && !parseDate(input.endDate)) errors.push('End date must be a real date in YYYY-MM-DD format.');
  if (input?.startDate && input?.endDate && parseDate(input.startDate) && parseDate(input.endDate) && parseDate(input.endDate) < parseDate(input.startDate)) errors.push('End date cannot be earlier than start date.');
  if (input?.sourceUrl && !isAllowedSourceUrl(input.sourceUrl)) errors.push('Source URL must use HTTPS and must not contain credentials.');
  return errors;
}

export function isAllowedSourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function buildClarificationDraft({ municipality, location, feeType, publishedFee, displayedFee, date, evidence, contractReference }) {
  const safe = (value) => String(value || '').trim().replace(/[<>]/g, '').slice(0, 500);
  const comparison = compareFeeNotice({ publishedFee, displayedFee, feeType });
  return [
    'Subject: Request for clarification of municipal parking fee and contract details',
    '',
    `To: ${safe(municipality) || '[Municipal authority / parking department]'}`,
    '',
    'I request clarification regarding a parking fee displayed or collected at the location below.',
    `Location / zone: ${safe(location) || '[Location]'}`,
    `Fee category: ${safe(feeType) || '[Fee category]'}`,
    `Date observed: ${safe(date) || '[Date]'}`,
    `Published fee entered: ${publishedFee === '' || publishedFee == null ? '[Not available]' : `₹${normalizeAmount(publishedFee)}`}`,
    `Displayed / collected fee entered: ${displayedFee === '' || displayedFee == null ? '[Not available]' : `₹${normalizeAmount(displayedFee)}`}`,
    `Contract / tender reference: ${safe(contractReference) || '[Not disclosed]'}`,
    '',
    comparison.message,
    `Evidence available: ${safe(evidence) || 'Not specified'}`,
    '',
    'Please identify the current contract period, authorised operator, applicable fee schedule and effective date, and the official channel for disputing an incorrect charge. Please also clarify whether any additional fee, penalty or towing charge is authorised and where that authority is published.',
    '',
    'I am requesting information and review, not making an allegation of misconduct. Please provide the relevant public record or explain how it may be accessed.',
    '',
    'Regards,',
    '[Name / contact details to be added by the sender]',
  ].join('\n');
}

export function filterContracts(records, filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  return records.filter((record) => {
    const haystack = [record.municipality, record.location, record.operator, record.contractReference].join(' ').toLowerCase();
    const matchesQuery = !query || haystack.includes(query);
    const matchesStatus = !filters.status || contractStatus(record, filters.today) === filters.status;
    const matchesRegion = !filters.region || record.region === filters.region;
    return matchesQuery && matchesStatus && matchesRegion;
  });
}

export function summarizeContracts(records, today = new Date()) {
  return records.reduce((summary, record) => {
    const status = contractStatus(record, today);
    summary.total += 1;
    summary[status] = (summary[status] || 0) + 1;
    return summary;
  }, { total: 0, current: 0, expiring: 0, expired: 0, undated: 0, unverified: 0 });
}
