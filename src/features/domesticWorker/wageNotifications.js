import { validDate } from './catalog';

// These records are provenance only. They deliberately do not contain wage
// amounts or imply that a listed notification covers domestic work.
export const WAGE_SOURCE_REVIEW_DAYS = 30;
export const BOARD_SOURCE_REVIEW_DAYS = 90;

export const WAGE_NOTIFICATION_SOURCES = Object.freeze([
  Object.freeze({
    version: 1,
    id: 'dl-minimum-wage-index-april',
    jurisdiction: Object.freeze({ country: 'IN', state: 'DL', district: null }),
    scope: 'state',
    recordType: 'minimum-wage-order-index',
    authority: 'Labour Commissioner, Government of NCT of Delhi',
    title: 'Current Minimum Wage Rate · order dated 15 April 2025',
    url: 'https://labour.delhi.gov.in/labour/current-minimum-wage-rate',
    publicationDate: '2025-04-15',
    effectiveFrom: '2025-04-01',
    effectiveUntil: null,
    lastVerified: '2026-12-25',
    reviewDays: WAGE_SOURCE_REVIEW_DAYS,
    applicability: 'unconfirmed-for-domestic-work',
    note: 'The official index lists this order for scheduled employments. It does not confirm domestic-work coverage or a worker-specific rate.',
  }),
  Object.freeze({
    version: 1,
    id: 'mh-domestic-worker-board-establishment',
    jurisdiction: Object.freeze({ country: 'IN', state: 'MH', district: null }),
    scope: 'state',
    recordType: 'board-establishment-reference',
    authority: 'Labour Department, Government of Maharashtra',
    title: 'Development Commissioner of Unorganized Labour · board history',
    url: 'https://labour.maharashtra.gov.in/en/node/1195',
    publicationDate: '2011-08-12',
    effectiveFrom: '2011-08-12',
    effectiveUntil: null,
    lastVerified: '2026-12-25',
    reviewDays: BOARD_SOURCE_REVIEW_DAYS,
    applicability: 'board-history-only',
    note: 'The page records establishment of a state-level board. It does not confirm current registration steps, individual eligibility, benefits, fees, or deadlines.',
  }),
]);

export const CENTRAL_WORKER_SOURCES = Object.freeze([
  Object.freeze({
    version: 1,
    id: 'in-eshram-registration-reference',
    jurisdiction: Object.freeze({ country: 'IN', state: null, district: null }),
    scope: 'central',
    recordType: 'public-registration-portal-reference',
    authority: 'Ministry of Labour and Employment, Government of India',
    title: 'e-Shram · portal for unorganised workers',
    url: 'https://eshram.gov.in/',
    publicationDate: null,
    effectiveFrom: null,
    effectiveUntil: null,
    lastVerified: '2026-12-25',
    reviewDays: BOARD_SOURCE_REVIEW_DAYS,
    applicability: 'portal-reference-only',
    note: 'This portal reference does not establish an individual registration, welfare-board eligibility, wage coverage, benefit, fee, or deadline.',
  }),
]);

export function sourceFreshness(source, asOf) {
  if (
    !source ||
    !validDate(source.lastVerified) ||
    !validDate(asOf) ||
    source.lastVerified > asOf ||
    !Number.isInteger(source.reviewDays) ||
    source.reviewDays < 1
  ) {
    return 'unverified';
  }
  const elapsedDays = Math.floor((Date.parse(asOf) - Date.parse(source.lastVerified)) / 86400000);
  return elapsedDays >= source.reviewDays ? 'stale' : 'checked';
}

export function wageSourcesForState(state) {
  const stateSources = state === 'DL'
    ? WAGE_NOTIFICATION_SOURCES.filter((source) => source.jurisdiction.state === 'DL')
    : state === 'MH'
      ? WAGE_NOTIFICATION_SOURCES.filter((source) => source.jurisdiction.state === 'MH')
      : [];
  return [...CENTRAL_WORKER_SOURCES, ...stateSources];
}

export function wageSourcesAsReviewRecords() {
  return [...CENTRAL_WORKER_SOURCES, ...WAGE_NOTIFICATION_SOURCES].map((source) => ({
    id: source.id,
    area: source.jurisdiction.state || 'IN',
    topic: 'Wages',
    title: source.title,
    authority: source.authority,
    url: source.url,
    tip: source.note,
    version: source.version,
    published: source.publicationDate,
    checked: source.lastVerified,
    days: source.reviewDays,
  }));
}

export function isOfficialSourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      (url.hostname === 'labour.delhi.gov.in' || url.hostname === 'labour.maharashtra.gov.in' ||
        url.hostname === 'eshram.gov.in');
  } catch {
    return false;
  }
}
