import { containsSensitivePII } from '../../services/septicDesludgingSafetyService';
import { cities, isDate, listingStatus, preparation, safety } from './directory';

export const emptyVisit = {
  city: '', planned: '', time: '', operator: '', operatorAlias: '', authorization: '', licenceEnd: '',
  facility: '', facilityAlias: '', checks: [], serviceDate: '',
  serviceMissing: false, serviceRef: '', disposalRef: '', disposalDate: '',
  disposal: 'pending', unsafe: false,
};
export const authorizations = {
  '': 'Awaiting municipal check',
  checked: 'Municipal confirmation reported by household',
  concern: 'Expired, conflicting or unconfirmed details',
};
export const disposalStates = {
  pending: 'Awaiting disposal receipt',
  missing: 'Missing disposal receipt',
  received: 'Disposal receipt reported by household',
};

export function todayInIndia(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
}

export function lookup(visit) {
  const city = cities.find(c => c.id === visit.city);
  return {
    city,
    operator: city?.operators.find(o => o.id === visit.operator),
    facility: city?.facilities.find(f => f.id === visit.facility),
  };
}

export function authorizationWarning(visit, today) {
  const day = visit.serviceDate || visit.planned || today;
  if (visit.licenceEnd && visit.licenceEnd < day) {
    return 'Reported authorization expired before this visit. Recheck with the municipality.';
  }
  const { operator } = lookup(visit);
  if (operator && (operator.unavailable || operator.validUntil < day || operator.validFrom > day)) {
    return 'Directory conflicts with the visit date or availability. Request municipal review.';
  }
  return '';
}

const normal = ref => ref.replace(/[-/]/g, '').toUpperCase();
function safeRef(ref) {
  return ref === '' || (/^[A-Za-z0-9/-]{1,20}$/.test(ref) && normal(ref) &&
    !containsSensitivePII(normal(ref)) && ref.replace(/\D/g, '').length < 9);
}
function safeAlias(text) {
  return text === '' || (/^[\p{L}\p{M} .'-]{1,40}$/u.test(text) && /\p{L}/u.test(text));
}

export function problem(v, today, draft = false) {
  if (!v || Object.keys(v).length !== Object.keys(emptyVisit).length ||
      Object.keys(emptyVisit).some(k => !Object.hasOwn(v, k) || typeof v[k] !== typeof emptyVisit[k]) ||
      !Array.isArray(v.checks) || new Set(v.checks).size !== v.checks.length ||
      v.checks.some(i => !Number.isInteger(i) || !preparation[i]) ||
      !Object.hasOwn(authorizations, v.authorization) || !Object.hasOwn(disposalStates, v.disposal)) {
    return 'Unrecognized visit details.';
  }
  const { city, operator, facility } = lookup(v);
  if (!city) return 'Select a municipality.';
  if ((!operator && !['', 'other'].includes(v.operator)) ||
      (!facility && !['', 'other'].includes(v.facility))) return 'Check the listings for this municipality.';
  if (!safeAlias(v.operatorAlias) || !safeAlias(v.facilityAlias) ||
      (v.operatorAlias && !operator?.bookingOnly && v.operator !== 'other') ||
      (v.facilityAlias && v.facility !== 'other')) return 'Use short organization labels with letters only.';
  if (!safeRef(v.serviceRef) || !safeRef(v.disposalRef)) {
    return 'Use a short receipt code with letters, digits, slash or hyphen and at most eight digits. Omit personal numbers.';
  }
  if ((v.serviceMissing && v.serviceRef) || (v.disposal !== 'received' && (v.disposalRef || v.disposalDate))) {
    return 'Check the receipt status and references.';
  }
  if (v.time && (!v.planned || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time))) return 'Check the planned visit time and date.';
  if ([v.planned, v.licenceEnd, v.serviceDate, v.disposalDate].some(day => day && !isDate(day)) ||
      v.serviceDate > today || v.disposalDate > today ||
      (v.disposalDate && v.serviceDate && v.disposalDate < v.serviceDate)) {
    return 'Check dates. Completion cannot be in the future and disposal cannot precede service.';
  }
  if (draft) return '';
  if (!v.serviceDate) return 'Enter the actual service date.';
  if (!v.operator || !v.facility) return 'Select the operator and declared facility, using unknown if necessary.';
  if (!v.serviceMissing && !v.serviceRef) return 'Enter a service receipt code or mark it missing.';
  if (v.disposal === 'received' && (!v.disposalRef || !v.disposalDate)) return 'Enter the disposal receipt code and date.';
  return '';
}

export function duplicate(a, b) {
  if (a.city !== b.city) return false;
  const sameOperator = a.operator === b.operator && a.operatorAlias.trim().toLowerCase() === b.operatorAlias.trim().toLowerCase();
  return Boolean((a.serviceRef && normal(a.serviceRef) === normal(b.serviceRef) && sameOperator) ||
    (a.disposalRef && normal(a.disposalRef) === normal(b.disposalRef) && a.facility === b.facility) ||
    (a.serviceMissing && b.serviceMissing && sameOperator && a.serviceDate === b.serviceDate));
}

export function flags(v, today = todayInIndia()) {
  return [
    v.serviceMissing && 'Missing service receipt',
    v.disposal === 'missing' && 'Missing disposal receipt',
    v.unsafe && 'Suspected unsafe disposal • household concern only',
    v.authorization === 'concern' && 'Authorization needs review',
    authorizationWarning(v, today),
  ].filter(Boolean);
}

export function summary(v, today) {
  const { city, operator, facility } = lookup(v);
  const mask = ref => ref ? '•••' + (ref.length > 3 ? ref.slice(-3) : '') : 'Unavailable';
  const label = (entry, alias) => [entry?.name || 'Unlisted / unknown', alias && 'Private label withheld'].filter(Boolean).join(' • ');
  const sources = [...new Set([city.route, operator?.source, facility?.source, safety].filter(Boolean))];
  return [
    'Desludging follow-up • prepared ' + today,
    'Household report • unverified. No dispatch, certification, filing or proof of disposal.',
    city.label + ' • ' + city.authority,
    'Planned visit: ' + (v.planned || 'Not recorded') + (v.time ? ' ' + v.time + ' IST' : ''),
    'Service reported: ' + v.serviceDate,
    'Operator: ' + label(operator, v.operatorAlias),
    'Authorization: ' + authorizations[v.authorization],
    v.licenceEnd && 'Reported authorization end: ' + v.licenceEnd,
    operator?.description,
    listingStatus(operator, v.serviceDate, today),
    'Service receipt: ' + (v.serviceMissing ? 'Missing' : mask(v.serviceRef)),
    'Declared facility: ' + label(facility, v.facilityAlias),
    facility?.description,
    listingStatus(facility, v.disposalDate || v.serviceDate, today),
    disposalStates[v.disposal],
    v.disposalRef && 'Disposal receipt: ' + mask(v.disposalRef) + ' • ' + v.disposalDate,
    'For review: ' + (flags(v, today).join(' / ') || 'No concerns marked'),
    'Please check the service record and confirm where the load was accepted.',
    'Preparation recorded by household',
    ...preparation.map((item, i) => (v.checks.includes(i) ? '[x] ' : '[ ] ') + item),
    'Directory sources only • confirm current status with the municipality',
    ...sources.map(s => s.title + ' • checked ' + s.checked + ' • ' + s.url),
  ].filter(Boolean).join('\n');
}
