import { minimizeForExternal } from './dataMinimization.js';

/**
 * The one place that decides what a diagnostic event may contain.
 *
 * Today nothing leaves the browser (docs/INTEGRATIONS.md): there is no error tracker, and the
 * events built here only go to a "sink" if someone registers one with setDiagnosticsSink. Whatever
 * sink is added later receives only what this file lets through, so it cannot capture form
 * contents, contact or identity details, reference IDs, tokens, query strings or request bodies.
 *
 *   buildErrorEvent   an error as { name, code, status, message, route }
 *   describeRequest   a request as { method, target, hasBody }: never the body or the headers
 *   routeOf           the route *pattern* for a URL ("/services/:id"), never the real path
 *   redactValue       any object, keeping only allow-listed keys
 *   logDiagnostic     replacement for console.error(label, error) in app code
 *
 * Rules: deny by default (unknown object keys are removed, not scanned for bad values), URLs are cut
 * to route names, and text goes through the same patterns as everything else we hand to a third
 * party (dataMinimization.js).
 */

/** Route patterns of the app. Anything else is reported as "/[other]" so odd paths are not echoed. */
export const ROUTE_PATTERNS = [
  '/',
  '/login',
  '/signup',
  '/sso-callback',
  '/signup/sso-callback',
  '/verify-email',
  '/assistant',
  '/services',
  '/services/aadhaar-guide',
  '/aadhaar-guide',
  '/services/property-tax-no-dues',
  '/property-tax-no-dues',
  '/services/business-licence-checklist',
  '/business-licence-checklist',
  '/services/trade-licence-noc-planner',
  '/trade-licence-noc-planner',
  '/services/fire-noc-guide',
  '/fire-noc-guide',
  '/services/transgender-certificate-welcome',
  '/transgender-certificate-welcome',
  '/services/transgender-certificate-welfare',
  '/transgender-certificate-welfare',
  '/services/tree-permission-guide',
  '/tree-permission-guide',
  '/services/ward-issue-heatmap',
  '/ward-issue-heatmap',
  '/civic-issue-heatmap',
  '/services/catalogue-visual-qa',
  '/catalogue-visual-qa',
  '/visual-qa',
  '/services/ward-budget-proposal',
  '/ward-budget',
  '/ward-budget/:id',
  '/market-fire-safety-tracker',
  '/local-market-fire-safety',
  '/services/market-fire-safety-tracker',
  '/services/:id',
  '/acronyms',
  '/eligibility',
  '/eligibility/rules-check',
  '/eligibility/policy-workspace',
  '/nearby',
  '/nearby-offices',
  '/crematorium-directory',
  '/crematoriums',
  '/cremation-booking-fee-audit',
  '/services/cremation-booking-fee-audit',
  '/crematorium-environmental-compliance',
  '/burial-ground-environmental-compliance',
  '/cremation-environmental-hub',
  '/pds-shops',
  '/fair-price-shops',
  '/tenders',
  '/tender-readiness',
  '/procurement-monitor',
  '/tender-accessibility-monitor',
  '/public-works-tracker',
  '/tender-milestone-tracker',

  '/services/ward-budget-proposal',
  '/ward-budget',
  '/ward-budget/:id',
  '/fee-evidence',
  '/fee-evidence-assistant',
  '/service-centre-fees',
  '/parking-fee-dispute',
  '/parking-receipt-verification',
  '/services/parking-fee-dispute',

  '/open-contracting',
  '/procurement-analytics',
  '/open-contracting/:id',

  '/community-facilities',
  '/facility-directory',
  '/community-hall-dispute-assistant',
  '/community-hall-booking-rules',
  '/hall-fee-cancellation-dispute',
  '/water-tanker',
  '/water-tankers',
  '/water-standpost-repair',
  '/standpost-repair',
  '/services/water-quality-register',
  '/water-quality',
  '/water-quality-register',
  '/groundwater-compliance',
  '/borewell-compliance',
  '/rental-checklist',
  '/rental-transition',
  '/rental-records',
  '/library-directory',
  '/libraries',
  '/address-change-planner',
  '/address-change',
  '/move-planner',
  '/citizen-drafts',
  '/draft-sync',
  '/provenance',
  '/provenance/:id',
  '/lineage-explorer',
  '/counter-demand',
  '/counter-demand-forecasting',
  '/handwritten-intake',
  '/counter-intake',
  '/queue-staffing',
  '/surveys',
  '/survey-builder',
  '/civic-surveys',
  '/heatwave-action-dashboard',
  '/accessible-shelter-readiness',
  '/public-evacuation-accessibility-audit',
  '/document-verification',
  '/document-verification/issuers',
  '/verify-document',
  '/document-issuer-dashboard',
  '/public-toilets',
  '/toilet-directory',
  '/toilets',
  '/toilet-status-board',
  '/public-toilet-status-board',
  '/public-toilet-audit-network',
  '/toilet-audit-network',
  '/services/public-toilet-audit-network',
  '/public-toilet-reporter',
  '/report-public-toilet',
  '/duplicate-grievances',
  '/complaint-duplicates',
  '/toilet-inspections',
  '/public-toilet-inspections',
  '/pedestrian-barrier-map',
  '/accessible-routes',
  '/pedestrian-routes',
  '/bench-inventory',
  '/rest-points',
  '/building-accessibility-audits',
  '/public-building-accessibility-audit',
  '/stray-animal-workspace',
  '/rabies-pep-tracker',
  '/animal-birth-control',
  '/animal-carcass-removal',
  '/services/animal-carcass-removal',
  '/noise-pollution-workspace',
  '/decibel-logger',
  '/noise-curfew-auditor',
  '/solid-waste-workspace',
  '/bulk-waste-audit',
  '/bulk-waste-pickup',
  '/bwg-compliance-tracker',
  '/samarth-navigator',
  '/services/samarth-navigator',
  '/caregiver-benefits',
  '/services/caregiver-benefits',
  '/caregiver-allowance-directory',
  '/gharaunda-guide',
  '/services/gharaunda-guide',
  '/legal-guardianship-planner',
  '/services/legal-guardianship-planner',
  '/services/bulk-waste-pickup',
  '/services/bwg-compliance-tracker',
  '/ngt-compensation',
  '/clinical-establishment-workspace',
  '/clinical-establishment-explorer',
  '/facility-disclosure-explorer',
  '/services/clinical-establishment-explorer',
  '/public-childcare-explorer',
  '/childcare-facility-explorer',
  '/services/public-childcare-explorer',
  '/anganwadi-supply-navigator',
  '/anganwadi-supply-monitor',
  '/school-midday-meal-oversight',
  '/school-meal-oversight',
  '/services/school-midday-meal-oversight',
  '/school-meal-inspection-register',
  '/services/school-meal-inspection-register',
  '/learn/5231-public-government-school-meal-quality-inspection',
  '/footpath-resolution',
  '/footpath-encroachment-planner',
  '/services/footpath-resolution',

  '/pension-family-transition',
  '/services/pension-family-transition',
  '/learn/5233-public-government-pension-family-benefit-transition',

  '/traffic-signal-junction-safety',
  '/junction-safety-coordinator',
  '/services/traffic-signal-junction-safety',

  '/patient-rights-workflow',
  '/medical-record-access-workflow',
  '/services/patient-rights-workflow',
  '/hospital-queue-navigator',
  '/government-hospital-queue-navigator',
  '/services/hospital-queue-navigator',
  '/medicine-price-control',
  '/essential-drug-price-comparison',
  '/services/medicine-price-control',
  '/patient-rights-charter',
  '/hospital-billing-audit',
  '/continuity-planner',
  '/continuity-planner/:id',
  '/incident-drills',
  '/senior-citizen-tribunal',
  '/senior-tribunal',
  '/rera-dispute-workspace',
  '/rera-homebuyer-rights',
  '/track',
  '/civic-works',
  '/micro-volunteer-board',
  '/micro-volunteer',
  '/services/micro-volunteer-board',
  '/public-projects',
  '/projects',
  '/public-projects/:id',
  '/road-safety',
  '/blackspots',
  '/road-excavation-tracker',
  '/road-excavation-compliance',
  '/services/road-excavation-tracker',
  '/tree-health',
  '/tree-inventory',
  '/tree-health-reports',
  '/streetlights',
  '/streetlight-outages',
  '/services/streetlight-outages',
  '/streetlight-repair-monitor',
  '/streetlight-failure-monitor',
  '/services/streetlight-repair-monitor',
  '/relief-operations',
  '/disaster-relief',
  '/services/relief-operations',
  '/ghg-inventory',
  '/emissions-inventory',
  '/services/ghg-inventory',
  '/shared-checklist/:token',
  '/shared-directory/:token',
  '/app-status/:token',
  '/shared-profile/:token',
  '/synthetic-datasets',
  '/dataset-generator',
  '/street-vendor-workspace',
  '/vendor-eviction-immunity',
  '/goods-seizure-reconciler',
  '/electricity-consumer-workspace',
  '/discom-outage-audit',
  '/cgrf-compensation-drafter',
  '/rte-quota-workspace',
  '/rte-admission-audit',
  '/rte-screening-redressal',
  '/public-asset-damage',
  '/report-damaged-bench',
  '/bus-stop-defect-reporter',
  '/bus-stop-amenity-defects',
  '/bus-contract-performance',
  '/services/bus-contract-performance',
  '/bus-missed-trip-evidence',
  '/bus-depot-fitness',
  '/services/bus-depot-fitness',
  '/bus-depot-maintenance',
  '/signal-outage-reports',
  '/traffic-signal-outages',
  '/saved',
  '/vault',
  '/profile',
  '/open-source',
  '/contributor-certificates',
  '/certificates',
  '/verify-certificate',
  '/verify-certificate/:certificateId',
  '/privacy',
  '/admin',
  '/admin/bulk-edit',
  '/tenants',
  '/tenants/:tenantId',
  '/tenant-workspace',
  '/form-ocr-review',
  '/government-form-review',
  '/complaint-triage',
  '/report-complaint',
  '/weighbridge-measurement-guide',
  '/market-measurement-complaint-guide',
  '/weighbridge-calibration-guide',
  '/packaged-goods-evidence-guide',
  '/legal-metrology-packaged-goods',
  '/public-weighbridge-calibration',
  '/weighbridge-complaint-guide',
  '/street-vendor-hygiene-directory',
  '/vendor-hygiene-training',
  '/street-food-municipal-support',
  '/urban-tree-census-register',
  '/tree-census-register',
  '/tree-objection-register',
  '/municipal-abc-coverage-map',
  '/abc-coverage-map',
  '/sterilization-transparency-map',
  '/pds-weighing-scale-tracker',
  '/ration-scale-verification',
  '/fps-scale-complaint-tracker',
  '/market-auction-transparency',
  '/inland-port-customs-directory',
  '/inland-port-customs',
  '/customs-facilitation-directory',
  '/mandi-auction-transparency',
  '/trader-licence-transparency',
  '/agricultural-procurement-dispute',
  '/procurement-weighment-dispute',
  '/farmer-payment-deduction-dispute',
  '/bus-pass-navigator',
  '/bus-pass-eligibility-renewal',
  '/bus-concession-dispute',
  '/library-facility-feedback',
  '/office-signage-reporter',
  '/environmental-consultation-builder',
  '/services/environmental-consultation-builder',
  '/unclaimed-property-guide',
  '/services/unclaimed-property-guide',
  '/fare-revision-explainer',
  '/services/fare-revision-explainer',
  '/property-tax-reassessment-planner',
  '/services/property-tax-reassessment-planner',
  '/scholarship-reconciliation',
  '/scholarship-verification',
  '/cooperative-housing',
  '/cooperative-housing-records',
  '/registrar-complaint-prep',
  '/public-housing-allotment',
  '/housing-allotment-explorer',
  '/waitlist-correction-explorer',
  '/irrigation-canal',
  '/canal-rotation-schedule',
  '/tail-end-water-grievance',

  '/inland-waterways',
  '/waterway-terminals',
  '/waterway-notices',

  '/drainage-catchment-audit',
  '/desilting-measurement-audit',

  '/cemetery-navigator',
  '/cemetery-land-records',
  '/cemetery-grievance-guide',
  '/data-quality-lineage',
  '/dataset-quality-portal',
  '/dataset-version-lineage',
  '/product-safety-workspace',
  '/product-safety-routing',
  '/consumer-product-incident-prep',
  '/consumer-facilitation-directory',
  '/consumer-facilitation-centres',
  '/district-consumer-facilitation',
  '/mediation-directory',
  '/mediation-suitability',
  '/community-mediation-directory',
  '/utility-meter-evidence',
  '/meter-bill-correction',
  '/estimated-bill-evidence',
  '/planned-shutdown-monitor',
  '/utility-shutdown-accuracy',
  '/shutdown-restoration-timeline',
  '/benefit-payment-reversal',
  '/failed-credit-reconciliation',
  '/dbt-payment-reversal',
  '/exam-accommodation-planner',
  '/services/exam-accommodation-planner',
  '/pwd-disaster-support',
  '/services/pwd-disaster-support',
  '/land-mutation-planner',
  '/mutation-case-planner',
  '/revenue-record-correction',
  '/tenant-deposit-dispute',
  '/deposit-dispute-ledger',
  '/rent-authority-routes',
  '/fisherfolk-closure-relief',
  '/marine-accident-support',
  '/fisher-registration-navigator',
  '/crop-loss-compensation-tracker',
  '/crop-loss-evidence-tracker',
  '/multi-agency-crop-claim-tracker',
  '/rti-preparation-engine',
  '/rti-first-appeal',
  '/rti-workflow',
  '/legal-aid-guide',
  '/legal-services-authority',
  '/free-legal-aid',
  '/disability-grievance-navigator',
  '/services/disability-grievance-navigator',
  '/public-health-insurance-guide',
  '/services/public-health-insurance-guide',
  '/migrant-welfare-portability',
  '/interstate-welfare-handover',
  '/migrant-case-handover',
  '/gig-worker-registration-journey',
  '/unorganised-worker-welfare',
  '/gig-platform-worker-journey',
  '/platform-worker-social-security',
  '/bocw-benefit-reconciliation',
  '/bocw-reconciliation',
  '/construction-worker-benefits',
  '/forest-rights-workspace',
  '/fra-claim-workspace',
  '/gram-sabha-resolution-workspace',
  '/disability-tax-deduction',
  '/services/disability-tax-deduction',
  '/international-services',
  '/international-services-access',
  '/overseas-services-guide',
  '/overseas-rule-verification',
  '/overseas-source-registry',
  '/international-rule-changes',
  '/overseas-tax-residency',
  '/dtaa-navigator',
  '/services/overseas-tax-residency',
  '/family-emergency-vault',
  '/overseas-emergency-vault',
  '/services/family-emergency-vault',
  '/cross-border-scam-guide',
  '/overseas-scam-reporting',
  '/services/cross-border-scam-guide',
  '/ddrs-directory',
  '/services/ddrs-directory',
  '/university-grievance-ombudsperson',
  '/student-grievance-tracker',
  '/services/university-grievance-ombudsperson',
  '/university-affiliation-monitor',
  '/college-recognition-monitor',
  '/services/university-affiliation-monitor',
  '/waterbody-safety-directory',
  '/waterbody-recreation-notices',
  '/waterbody-access-restrictions',
  '/community-pond-encroachment',
  '/pond-encroachment-evidence',
  '/pond-restoration-follow-up',
  '/apprenticeship-compliance-explorer',
  '/apprenticeship-evidence-explorer',
  '/services/apprenticeship-compliance-explorer',

  '/traffic-echallan-review',
  '/echallan-evidence-review',
  '/services/traffic-echallan-review',

  '/government-school-building-safety',
  '/school-building-safety-audit',
  '/services/government-school-building-safety',
  '/msw-facility-compliance',
  '/msw-facility-compliance-explorer',
  '/services/msw-facility-compliance-explorer',

  '/government-college-anti-ragging-navigator',
  '/college-anti-ragging-navigator',
  '/services/government-college-anti-ragging-navigator',

];

export const UNKNOWN_ROUTE = '/[other]';

/** Object keys whose values may appear in an event. Everything else is replaced. */
export const SAFE_KEYS = ['code', 'status', 'statusCode', 'route', 'type', 'kind', 'method', 'level', 'event', 'reason', 'count', 'size', 'length', 'attempt'];

export const REDACTED = '[REDACTED]';
export const OMITTED = '[OMITTED]';

const SAFE_ERROR_NAMES = ['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'EvalError', 'URIError', 'AbortError', 'NetworkError', 'QuotaExceededError', 'SecurityError', 'NotAllowedError', 'NotFoundError', 'DOMException'];
const SAFE_METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

const MAX_MESSAGE = 200;
const MAX_DEPTH = 4;
const MAX_ITEMS = 20;

const matchesPattern = (pattern, segments) => {
  const parts = pattern.split('/').filter(Boolean);
  if (parts.length !== segments.length) return false;
  return parts.every((part, i) => part.startsWith(':') || part === segments[i]);
};

/** The route pattern for a path or URL: "/services/:id" for "/services/ration-card?x=1". */
export const routeOf = (input) => {
  if (typeof input !== 'string') return UNKNOWN_ROUTE;
  let pathname;
  try {
    pathname = new URL(input, 'http://localhost').pathname;
  } catch {
    return UNKNOWN_ROUTE;
  }
  const segments = pathname.split('/').filter(Boolean);
  const hit = ROUTE_PATTERNS.find((pattern) => matchesPattern(pattern, segments));
  return hit ?? UNKNOWN_ROUTE;
};

/**
 * A URL cut down to what is safe to log: the origin for other sites, and only the route pattern
 * for this app. No query string, fragment, credentials or path parameters.
 */
export const redactUrl = (input, base = globalThis.location?.origin ?? 'http://localhost') => {
  try {
    const url = new URL(String(input), base);
    if (url.origin === new URL(base).origin) return routeOf(url.pathname);
    return url.origin;
  } catch {
    return OMITTED;
  }
};

const URL_IN_TEXT = /\bhttps?:\/\/[^\s"'<>)\]]+/gi;
const SCHEMELESS_QUERY = /(\/[\w./-]*)\?[^\s"'<>)\]]*/g;

/** Text with URLs cut to their origin and personal data and secrets masked. */
export const redactText = (value, max = MAX_MESSAGE) => {
  if (value === null || value === undefined) return '';
  const text = String(value)
    .replace(URL_IN_TEXT, (match) => redactUrl(match))
    .replace(SCHEMELESS_QUERY, '$1');
  return minimizeForExternal(text).replace(/\s+/g, ' ').trim().slice(0, max);
};

/**
 * Deep copy that keeps only SAFE_KEYS. Strings are masked, numbers and booleans pass, Errors are
 * reduced to their safe fields, deep or large structures are cut off, and cycles are safe.
 */
export const redactValue = (value, depth = 0, seen = new WeakSet()) => {
  if (value === null || value === undefined) return value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return redactText(value);
  if (typeof value !== 'object') return OMITTED; // functions, symbols, bigint
  if (seen.has(value)) return '[CIRCULAR]';
  if (depth >= MAX_DEPTH) return OMITTED;
  seen.add(value);

  if (value instanceof Error) return buildErrorEvent(value);
  if (Array.isArray(value)) return value.slice(0, MAX_ITEMS).map((item) => redactValue(item, depth + 1, seen));

  const out = {};
  for (const key of Object.keys(value).slice(0, MAX_ITEMS * 2)) {
    out[key] = SAFE_KEYS.includes(key) ? redactValue(value[key], depth + 1, seen) : REDACTED;
  }
  return out;
};

const safeCode = (error) => {
  const raw = error?.errors?.[0]?.code ?? error?.code;
  return typeof raw === 'string' && /^[A-Za-z0-9_.:-]{1,64}$/.test(raw) ? raw : undefined;
};

const safeStatus = (error) => {
  const status = error?.status ?? error?.statusCode;
  return Number.isInteger(status) && status >= 100 && status < 600 ? status : undefined;
};

/**
 * An error as a plain, safe object. The stack, `cause`, `errors` array and any extra properties
 * (a response, a request, form state) are never copied.
 * @param {unknown} error
 * @param {{ route?: string }} [context] route is a URL or path; only its pattern is kept
 */
export function buildErrorEvent(error, { route } = {}) {
  const name = typeof error?.name === 'string' && SAFE_ERROR_NAMES.includes(error.name) ? error.name : 'Error';
  const event = { type: 'error', name };
  const code = safeCode(error);
  const status = safeStatus(error);
  if (code) event.code = code;
  if (status) event.status = status;
  event.message = redactText(typeof error === 'string' ? error : error?.message);
  event.route = routeOf(route ?? globalThis.location?.pathname ?? '/');
  return event;
}

/**
 * A request as { method, target, hasBody }. The body and the headers (which carry Authorization
 * and cookies) are never included, and neither is the query string.
 */
export const describeRequest = ({ method = 'GET', url, body } = {}) => {
  const upper = typeof method === 'string' ? method.toUpperCase() : 'GET';
  return {
    type: 'request',
    method: SAFE_METHODS.includes(upper) ? upper : 'OTHER',
    target: url === undefined ? OMITTED : redactUrl(url),
    hasBody: body !== undefined && body !== null,
  };
};

let sink = null;

/** Plug in an error tracker later: it receives only redacted events. Pass null to remove it. */
export const setDiagnosticsSink = (fn) => {
  sink = typeof fn === 'function' ? fn : null;
};

/** Builds a safe event for `error` and hands it to the sink, if there is one. Never throws. */
export const reportError = (error, context = {}) => {
  const event = buildErrorEvent(error, context);
  if (sink) {
    try {
      sink(event);
    } catch {
      // a broken tracker must not break the app
    }
  }
  return event;
};

const isDev = () => Boolean(import.meta.env?.DEV);

/**
 * Use instead of console.error(label, error). Production logs the fixed label and nothing else;
 * the error can carry a slice of the stored data (JSON.parse errors quote it). Development adds the
 * safe fields so problems can still be found.
 * @param {string} label short fixed text, never built from user data
 * @param {unknown} [error]
 * @param {{ dev?: boolean, log?: Function }} [options] overridable for tests
 */
export const logDiagnostic = (label, error, { dev = isDev(), log = console.error } = {}) => {
  if (!dev || error === undefined) {
    log(label);
    return;
  }
  log(label, buildErrorEvent(error));
};
