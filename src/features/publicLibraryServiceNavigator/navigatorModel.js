/**
 * @file navigatorModel.js
 * @description Domain model, validation, privacy helpers, and local persistence
 * for the Public Library Membership, Accessible Resources & Facility Complaint
 * Navigator (#8356). Reuses verified library seed data and shared privacy
 * redaction utilities from the repository.
 */

import { VERIFIED_LIBRARY_FACILITIES } from '../../data/libraryFacilities.js';
import {
  FACILITY_GOVERNANCE_OVERLAYS,
  OFFICIAL_SYSTEM_SOURCES,
} from '../publicLibraryAccessibilityDirectory/catalog.js';
import {
  containsReadingHistoryReference,
  detectPrivacyWarnings,
  redactLibraryNote,
  safeHttpsUrl,
} from '../publicLibraryAccessibilityDirectory/privacy.js';
import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const STORAGE_KEY = 'civic-help-setu:public-library-navigator:v1';
export const DEFAULT_LAST_REVIEWED = '2026-12-30';
export const AGING_DAYS = 90;
export const STALE_DAYS = 180;
export const MAX_LOCAL_UPDATES = 40;
export const MAX_ACKNOWLEDGEMENTS = 40;

export const NAVIGATOR_META = Object.freeze({
  issueRef: '#8356',
  title: 'Public Library Service Navigator',
  subtitle:
    'Find typical membership and renewal guidance, locate or update accessible reading and digital-learning resources, or follow a separate pathway for facility complaints and follow-up.',
  lastReviewedDate: DEFAULT_LAST_REVIEWED,
  disclaimer:
    'Civic Help Setu is an independent guide, not a government or library portal. Membership rules, fees, documents, and service hours vary by local library authority and must be confirmed with the official source before visiting.',
  privacyNotice:
    'Privacy first: Do not enter your full name, phone number, email address, home address, Aadhaar, PAN, library card number, password, OTP, or reading/borrowing history. Everything stays in this browser only and is never sent to a server.',
});

export const TYPICAL_MEMBERSHIP_BASELINE = Object.freeze({
  scopeLabel: 'Typical baseline — not a universal rule',
  authorityNote:
    'Public libraries in India are run by municipal bodies, district committees, state directorates, or national institutions. Treat these items as a general starting checklist and always confirm with your branch.',
  eligibility: [
    'Many public libraries allow local residents (adults) to join; some offer separate categories for students, children (with parent/guardian consent), senior citizens, or researchers.',
    'Reference reading-room access is free at several public libraries, while home-lending membership may require a local subscription fee or refundable caution deposit.',
    'Address, age, or institutional proof rules depend on the specific local library authority.',
  ],
  documents: [
    {
      id: 'id-proof',
      label: 'Accepted photo identity proof',
      detail: 'Bring a government-accepted ID specified by your local library notice (do not upload ID numbers here).',
    },
    {
      id: 'address-proof',
      label: 'Local residence or address proof',
      detail: 'Some libraries accept utility bills, rental agreements, or an alternate verification letter if you live in rented housing.',
    },
    {
      id: 'category-proof',
      label: 'Category proof (only if claiming a concession)',
      detail: 'Examples: current student ID for student tiers, age proof for senior-citizen tiers, or guardian signature for children.',
    },
    {
      id: 'application-form',
      label: 'Official branch form and photographs (if required)',
      detail: 'Check whether your authority uses an online portal, physical form, or passport-size photographs before visiting.',
    },
  ],
  renewalSteps: [
    'Check your due date or membership expiry notice on your official library receipt, card sleeve, or authority OPAC portal.',
    'Confirm whether the authority offers online renewal, desk renewal, or advance request windows (for example, a few days before the due date).',
    'Verify whether any item is reserved by another reader or whether late charges/no-dues checks apply under local rules.',
    'Ask for an updated receipt, stamped due-date slip, or portal confirmation message after renewal.',
  ],
});

export const ACCESSIBILITY_CATEGORY_OPTIONS = Object.freeze([
  { id: 'accessible_reading', label: 'Accessible reading materials' },
  { id: 'assistive_facility', label: 'Assistive facilities' },
  { id: 'digital_learning', label: 'Digital-learning resources' },
]);

export const ACCESSIBILITY_STATUS_OPTIONS = Object.freeze([
  { id: 'available', label: 'Available' },
  { id: 'unavailable', label: 'Not available' },
  { id: 'unknown', label: 'Unknown — verify with branch' },
]);

export const COMPLAINT_CATEGORIES = Object.freeze([
  {
    id: 'closure_notice',
    label: 'Closure notice or unannounced closure',
    shortDesc: 'Sudden shut doors, missing holiday notice, or hours that do not match the published schedule.',
    checkFirst: [
      'Check the branch notice board and the official library portal for planned maintenance, stock verification, or public-holiday notices.',
      'Compare posted hours with the managing authority’s official schedule.',
    ],
    evidenceToNote: [
      'Branch name, date, and approximate time of your visit.',
      'What the posted notice said (or note clearly if no notice was posted).',
      'Do not include photos of staff or visitor faces, IDs, or personal records.',
    ],
    typicalChannel: 'Branch Librarian / Officer-in-Charge, then the managing State/Municipal Library Authority.',
  },
  {
    id: 'damaged_facility',
    label: 'Damaged facility or safety hazard',
    shortDesc: 'Broken seating or fans, leaking roof, poor lighting, unsafe steps, or unusable washrooms.',
    checkFirst: [
      'Avoid using unsafe electrical fittings, wet floors, or damaged stairs; alert on-duty staff immediately if a hazard is urgent.',
      'Note the exact room or floor (for example, Ground Floor Reading Room) so maintenance teams can locate it.',
    ],
    evidenceToNote: [
      'General area/floor description and the date observed.',
      'Short factual description of the damage and whether it creates a safety issue.',
    ],
    typicalChannel: 'Facility maintenance desk or Branch Officer-in-Charge, then the municipal/state building or library authority.',
  },
  {
    id: 'unavailable_service',
    label: 'Unavailable service',
    shortDesc: 'Out-of-order OPAC/catalogue, paused lending or renewals, closed reading room, or missing digital access.',
    checkFirst: [
      'Check whether the service is scheduled for temporary downtime or requires a specific membership category.',
      'Ask the desk whether a manual or alternate service option is available while the system is down.',
    ],
    evidenceToNote: [
      'Which service was unavailable (for example, lending counter, OPAC kiosk, Wi-Fi, or photocopy desk).',
      'Date and time observed, plus any restoration estimate shared publicly by the desk.',
    ],
    typicalChannel: 'Branch service desk, then the managing authority’s public grievance portal (such as CPGRAMS for central institutions).',
  },
  {
    id: 'accessibility_barrier',
    label: 'Accessibility barrier',
    shortDesc: 'Blocked ramp, non-working lift, locked accessible washroom, broken screen-reader PC, or missing accessible format.',
    checkFirst: [
      'Ask on-duty staff if an alternate step-free route, ground-floor reading space, or backup assistive workstation is available today.',
      'Check whether the branch publishes an accessibility contact or format-request process.',
    ],
    evidenceToNote: [
      'Barrier type and general location (for example, main entrance ramp or accessible restroom on floor 1).',
      'Whether an alternate accessible option was offered during your visit.',
    ],
    typicalChannel: 'Branch Head and managing authority first; for unresolved disability-access barriers, refer to the State Commissioner for Persons with Disabilities or CCPD (central jurisdiction).',
  },
]);

export const FOLLOW_UP_STATUSES = Object.freeze([
  { id: 'draft', label: 'Draft (not submitted yet)' },
  { id: 'submitted_externally', label: 'Submitted to library / portal' },
  { id: 'acknowledged', label: 'Acknowledgement received' },
  { id: 'escalated', label: 'Escalated to higher authority' },
  { id: 'resolved', label: 'Resolved' },
]);

export const ACCESSIBILITY_FIELD_MAP = Object.freeze([
  { key: 'wheelchairAccessible', label: 'Wheelchair / step-free entry', category: 'assistive_facility' },
  { key: 'accessibleRestrooms', label: 'Accessible restrooms', category: 'assistive_facility' },
  { key: 'brailleSection', label: 'Braille reading section', category: 'accessible_reading' },
  { key: 'audioBooksAvailable', label: 'Audio books', category: 'accessible_reading' },
  { key: 'screenReaderWorkstations', label: 'Screen-reader workstations', category: 'assistive_facility' },
]);

export const NATIONAL_ACCESSIBLE_RESOURCES = Object.freeze([
  {
    id: 'nat-sugamya',
    category: 'accessible_reading',
    title: 'Sugamya Pustakalaya Accessible Digital Library',
    provider: 'DAISY Forum of India & Ministry of Social Justice',
    status: 'available',
    description: 'Accessible books in DAISY, Braille, and audio formats for persons with print disabilities. Eligibility and publisher terms apply.',
    sourceUrl: 'https://sugamyapustakalaya.in',
    lastReviewed: '2026-10-15',
    scope: 'National (Online)',
  },
  {
    id: 'nat-ndli',
    category: 'digital_learning',
    title: 'National Digital Library of India (NDLI)',
    provider: 'Ministry of Education & IIT Kharagpur',
    status: 'available',
    description: 'Open-access discovery across multiple Indian languages. Some licensed collections require free registration or institutional access.',
    sourceUrl: 'https://ndl.iitkgp.ac.in/faq',
    lastReviewed: '2026-12-24',
    scope: 'National (Online)',
  },
  {
    id: 'nat-nvli',
    category: 'digital_learning',
    title: 'National Virtual Library of India (NVLI)',
    provider: 'Ministry of Culture, Government of India',
    status: 'available',
    description: 'Digital cultural archive featuring rare manuscripts, historical maps, and public records.',
    sourceUrl: 'https://nvli.in',
    lastReviewed: '2026-09-10',
    scope: 'National (Online)',
  },
  {
    id: 'nat-swayam',
    category: 'digital_learning',
    title: 'SWAYAM Open Online Learning Portal',
    provider: 'Ministry of Education, Government of India',
    status: 'available',
    description: 'Free online learning courses across subjects. Optional proctored certification exams may charge separate published fees.',
    sourceUrl: 'https://swayam.gov.in',
    lastReviewed: '2026-10-15',
    scope: 'National (Online)',
  },
]);

export const NATIONAL_ESCALATION_CHANNELS = Object.freeze([
  {
    id: 'esc-cpgrams',
    label: 'CPGRAMS Public Grievance Portal',
    whenToUse: 'For Ministry of Culture and other central-government library institutions.',
    url: 'https://pgportal.gov.in/',
    lastReviewed: '2026-12-24',
  },
  {
    id: 'esc-ccpd',
    label: 'Chief Commissioner for Persons with Disabilities (CCPD)',
    whenToUse: 'For disability-access complaints under central jurisdiction (RPwD Act, 2016). State-run libraries use the respective State Commissioner.',
    url: 'https://ccdisabilities.nic.in/',
    lastReviewed: '2026-12-20',
  },
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function classifyFreshness(isoDate, referenceDate = DEFAULT_LAST_REVIEWED) {
  if (!isValidIsoDate(isoDate)) {
    return { status: 'unverified', label: 'Unverified date', tone: 'neutral', daysAgo: null };
  }
  const ref = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_LAST_REVIEWED;
  const dateMs = new Date(`${isoDate}T00:00:00.000Z`).getTime();
  const refMs = new Date(`${ref}T00:00:00.000Z`).getTime();
  if (dateMs > refMs) {
    return { status: 'check_date', label: 'Check review date', tone: 'warning', daysAgo: 0 };
  }
  const daysAgo = Math.floor((refMs - dateMs) / 86400000);
  if (daysAgo > STALE_DAYS) {
    return { status: 'stale', label: `Needs re-check (${daysAgo}d old)`, tone: 'danger', daysAgo };
  }
  if (daysAgo > AGING_DAYS) {
    return { status: 'aging', label: `Review soon (${daysAgo}d old)`, tone: 'warning', daysAgo };
  }
  return { status: 'fresh', label: `Recently reviewed (${daysAgo}d old)`, tone: 'success', daysAgo };
}

function normalizeAccessibilityStatus(value) {
  if (value === true || value === 'available') return 'available';
  if (value === false || value === 'unavailable') return 'unavailable';
  return 'unknown';
}

export function getAuthorityPresets(referenceDate = DEFAULT_LAST_REVIEWED) {
  return VERIFIED_LIBRARY_FACILITIES.map((facility) => {
    const overlay = FACILITY_GOVERNANCE_OVERLAYS[facility.id] || {};
    const lastReviewed = facility.auditMetadata?.lastVerified || '';
    const freshness = classifyFreshness(lastReviewed, referenceDate);
    const accessibilityFeatures = ACCESSIBILITY_FIELD_MAP.map((field) => ({
      key: field.key,
      label: field.label,
      category: field.category,
      status: normalizeAccessibilityStatus(facility.accessibility?.[field.key]),
    }));

    const digitalResources = (facility.digitalLearningResources || []).map((res, idx) => ({
      id: `${facility.id}-res-${idx}`,
      title: res.name,
      provider: res.provider || facility.managingAuthority,
      description: res.description || '',
      accessType: res.accessType || 'unknown',
      sourceUrl: safeHttpsUrl(res.url || ''),
      lastReviewed,
    }));

    const fallbackChannels = [
      {
        level: 'Library Authority',
        channel: facility.managingAuthority,
        url: safeHttpsUrl(facility.officialContact?.portalUrl || ''),
        jurisdiction: facility.state || 'Verify locally',
        responseSla: 'Not published in verified source',
      },
    ];

    const complaintChannels = (overlay.complaintChannels || fallbackChannels).map((ch) => ({
      ...ch,
      url: safeHttpsUrl(ch.url || ''),
    }));

    return {
      id: facility.id,
      name: facility.name,
      managingAuthority: facility.managingAuthority,
      state: facility.state || 'Not listed',
      district: facility.district || '',
      libraryType: facility.libraryType || 'public_library',
      address: facility.address || '',
      hours: facility.operatingHours?.hours || 'Confirm with branch',
      closedDays: facility.operatingHours?.closedDays || [],
      portalUrl: safeHttpsUrl(facility.officialContact?.portalUrl || ''),
      opacUrl: safeHttpsUrl(facility.officialContact?.opacCatalogueUrl || ''),
      sourceUrl: safeHttpsUrl(
        facility.auditMetadata?.sourceUrl || facility.officialContact?.portalUrl || ''
      ),
      lastReviewed,
      freshness,
      membershipCategories: facility.membershipCategories || [],
      requiredDocuments: facility.requiredDocuments || [],
      renewalRules: facility.renewalRules || null,
      statutoryCharges: facility.statutoryCharges || null,
      accessibilityFeatures,
      disabilityAccessNote:
        overlay.disabilityAccessNote || 'Confirm step-free access and assistive facilities directly with the branch.',
      assistiveTechNote:
        overlay.assistiveTechNote || 'Confirm current assistive software and accessible format availability before visiting.',
      digitalResources,
      complaintChannels,
    };
  });
}

export function getOfficialSources(referenceDate = DEFAULT_LAST_REVIEWED) {
  return OFFICIAL_SYSTEM_SOURCES.filter(
    (src) => src.dataKind === 'official_reference' && Boolean(safeHttpsUrl(src.url))
  ).map((src) => ({
    id: src.id,
    title: src.title,
    authority: src.authority,
    jurisdiction: src.jurisdiction,
    url: safeHttpsUrl(src.url),
    lastReviewed: src.lastVerifiedDate,
    freshness: classifyFreshness(src.lastVerifiedDate, referenceDate),
    notes: src.notes,
  }));
}

export function createEmptyLocalRuleConfig() {
  return {
    authorityName: '',
    jurisdiction: '',
    eligibilityNote: '',
    requiredDocuments: '',
    feeAndDepositNote: '',
    loanPeriodDays: '',
    maxRenewals: '',
    onlineRenewal: 'unknown',
    renewalNote: '',
    sourceUrl: '',
    lastReviewedDate: DEFAULT_LAST_REVIEWED,
  };
}

export function validateLocalRuleConfig(config) {
  const errors = [];
  if (!String(config?.authorityName || '').trim()) {
    errors.push('Enter the local library authority or branch name.');
  }
  if (!String(config?.jurisdiction || '').trim()) {
    errors.push('Enter the state, district, or municipal area for these local rules.');
  }
  if (config?.sourceUrl && !safeHttpsUrl(config.sourceUrl)) {
    errors.push('Source link must be a valid HTTPS URL without embedded credentials.');
  }
  if (config?.lastReviewedDate && !isValidIsoDate(config.lastReviewedDate)) {
    errors.push('Last-reviewed date must be a valid calendar date (YYYY-MM-DD).');
  }
  if (config?.loanPeriodDays !== '' && config?.loanPeriodDays !== undefined && config?.loanPeriodDays !== null) {
    const num = Number(config.loanPeriodDays);
    if (!Number.isInteger(num) || num < 0 || num > 365) {
      errors.push('Loan period days must be a whole number between 0 and 365.');
    }
  }
  if (config?.maxRenewals !== '' && config?.maxRenewals !== undefined && config?.maxRenewals !== null) {
    const num = Number(config.maxRenewals);
    if (!Number.isInteger(num) || num < 0 || num > 20) {
      errors.push('Max renewals must be a whole number between 0 and 20.');
    }
  }
  return errors;
}

export function normalizeLocalRuleConfig(config) {
  return {
    authorityName: redactLibraryNote(String(config?.authorityName || ''), { max: 140, multiline: false }),
    jurisdiction: redactLibraryNote(String(config?.jurisdiction || ''), { max: 120, multiline: false }),
    eligibilityNote: redactLibraryNote(String(config?.eligibilityNote || ''), { max: 400, multiline: true }),
    requiredDocuments: redactLibraryNote(String(config?.requiredDocuments || ''), { max: 400, multiline: true }),
    feeAndDepositNote: redactLibraryNote(String(config?.feeAndDepositNote || ''), { max: 240, multiline: false }),
    loanPeriodDays:
      config?.loanPeriodDays === '' || config?.loanPeriodDays === null || config?.loanPeriodDays === undefined
        ? ''
        : String(Math.max(0, Math.min(365, Math.floor(Number(config.loanPeriodDays) || 0)))),
    maxRenewals:
      config?.maxRenewals === '' || config?.maxRenewals === null || config?.maxRenewals === undefined
        ? ''
        : String(Math.max(0, Math.min(20, Math.floor(Number(config.maxRenewals) || 0)))),
    onlineRenewal: ['yes', 'no', 'unknown'].includes(config?.onlineRenewal) ? config.onlineRenewal : 'unknown',
    renewalNote: redactLibraryNote(String(config?.renewalNote || ''), { max: 400, multiline: true }),
    sourceUrl: config?.sourceUrl ? safeHttpsUrl(config.sourceUrl) : '',
    lastReviewedDate: isValidIsoDate(config?.lastReviewedDate) ? config.lastReviewedDate : DEFAULT_LAST_REVIEWED,
  };
}

export function validateAccessibilityEntry(entry) {
  const errors = [];
  if (!String(entry?.title || '').trim()) {
    errors.push('Enter a clear resource or facility title.');
  }
  if (!ACCESSIBILITY_CATEGORY_OPTIONS.some((c) => c.id === entry?.category)) {
    errors.push('Choose a valid resource category.');
  }
  if (!ACCESSIBILITY_STATUS_OPTIONS.some((s) => s.id === entry?.status)) {
    errors.push('Choose a valid availability status.');
  }
  if (entry?.sourceUrl && !safeHttpsUrl(entry.sourceUrl)) {
    errors.push('Official source link must use HTTPS without embedded credentials.');
  }
  if (!isValidIsoDate(entry?.lastReviewed)) {
    errors.push('Enter a valid last-reviewed date (YYYY-MM-DD).');
  }
  return errors;
}

export function createAccessibilityEntry(entry, idOverride) {
  return {
    id: idOverride || `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category: entry.category,
    title: redactLibraryNote(String(entry.title || ''), { max: 140, multiline: false }),
    libraryName: redactLibraryNote(String(entry.libraryName || 'Local library (unspecified)'), {
      max: 120,
      multiline: false,
    }),
    status: entry.status,
    description: redactLibraryNote(String(entry.description || ''), { max: 400, multiline: true }),
    sourceUrl: entry.sourceUrl ? safeHttpsUrl(entry.sourceUrl) : '',
    lastReviewed: entry.lastReviewed,
    isLocalUpdate: true,
    scope: 'Community / local update (browser session)',
  };
}

export function buildUnifiedAccessibilityItems(authorityPresets, localUpdates = [], referenceDate = DEFAULT_LAST_REVIEWED) {
  const base = NATIONAL_ACCESSIBLE_RESOURCES.map((item) => ({
    ...item,
    libraryName: 'National / Online',
    isLocalUpdate: false,
    freshness: classifyFreshness(item.lastReviewed, referenceDate),
  }));

  const seenNationalUrls = new Set(
    base.map((item) => item.sourceUrl).filter(Boolean)
  );

  const fromPresets = authorityPresets.flatMap((preset) => {
    const facilityItems = preset.accessibilityFeatures.map((feat) => ({
      id: `${preset.id}-feat-${feat.key}`,
      category: feat.category,
      title: `${feat.label}`,
      libraryName: preset.name,
      provider: preset.managingAuthority,
      status: feat.status,
      description:
        feat.category === 'assistive_facility'
          ? preset.disabilityAccessNote
          : preset.assistiveTechNote,
      sourceUrl: preset.sourceUrl || preset.portalUrl,
      lastReviewed: preset.lastReviewed,
      isLocalUpdate: false,
      scope: `${preset.state} verified record`,
      freshness: preset.freshness,
    }));

    const digitalItems = preset.digitalResources
      .filter((res) => !res.sourceUrl || !seenNationalUrls.has(res.sourceUrl))
      .map((res) => ({
        id: res.id,
        category: 'digital_learning',
        title: res.title,
        libraryName: preset.name,
        provider: res.provider,
        status: 'available',
        description: res.description,
        sourceUrl: res.sourceUrl || preset.portalUrl,
        lastReviewed: res.lastReviewed,
        isLocalUpdate: false,
        scope: `${preset.state} authority resource`,
        freshness: preset.freshness,
      }));

    return [...facilityItems, ...digitalItems];
  });

  const normalizedLocal = localUpdates.map((item) => ({
    ...item,
    freshness: classifyFreshness(item.lastReviewed, referenceDate),
  }));

  return [...normalizedLocal, ...base, ...fromPresets];
}

export function filterAccessibilityItems(items, { query = '', category = 'all', status = 'all' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (status !== 'all' && item.status !== status) return false;
    if (!q) return true;
    const haystack = [item.title, item.libraryName, item.provider, item.description, item.scope]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Sanitizes a user-saved acknowledgement reference code without erasing valid
 * tracking tokens, while still stripping HTML and redacting PII such as emails,
 * phone numbers, Aadhaar/PAN, OTPs, secrets, or library card numbers.
 */
export function sanitizeAcknowledgementRef(value) {
  const cleaned = sanitizePlainText(value, { max: 120, multiline: false });
  let output = minimizeForExternal(cleaned);
  output = output.replace(/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]');
  output = output.replace(
    /\b(?:library\s*card|member(?:ship)?\s*(?:id|no\.?|number)|borrower\s*(?:id|no\.?|number)|reader\s*card)\s*[:#-]?\s*[A-Z0-9/-]{3,20}\b/gi,
    '[REDACTED_LIBRARY_CARD]'
  );
  return output.trim().slice(0, 80);
}

export function checkTextPrivacyWarnings(value) {
  const warnings = detectPrivacyWarnings(value);
  if (containsReadingHistoryReference(value) && !warnings.includes('reading or borrowing history')) {
    warnings.push('reading or borrowing history');
  }
  return warnings;
}

export function validateComplaintAcknowledgement(draft) {
  const errors = [];
  if (!COMPLAINT_CATEGORIES.some((c) => c.id === draft?.category)) {
    errors.push('Choose a facility complaint category.');
  }
  if (!String(draft?.authorityName || '').trim()) {
    errors.push('Enter the library branch or managing authority.');
  }
  if (!String(draft?.issueSummary || '').trim()) {
    errors.push('Add a short factual summary of the facility issue.');
  }
  if (!isValidIsoDate(draft?.submittedDate)) {
    errors.push('Enter a valid date observed or submitted (YYYY-MM-DD).');
  }
  if (draft?.nextFollowUpDate && !isValidIsoDate(draft.nextFollowUpDate)) {
    errors.push('Next follow-up date must be a valid calendar date (YYYY-MM-DD).');
  }
  if (draft?.status && !FOLLOW_UP_STATUSES.some((s) => s.id === draft.status)) {
    errors.push('Choose a valid follow-up status.');
  }
  return errors;
}

export function createComplaintAcknowledgement(draft) {
  const cleanedSummary = redactLibraryNote(String(draft.issueSummary || ''), {
    max: 400,
    multiline: true,
  });
  const cleanedAuthority = redactLibraryNote(String(draft.authorityName || ''), {
    max: 140,
    multiline: false,
  });
  const cleanedRef = sanitizeAcknowledgementRef(String(draft.acknowledgementRef || ''));

  return {
    id: `ack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category: draft.category,
    authorityName: cleanedAuthority,
    issueSummary: cleanedSummary,
    submittedDate: draft.submittedDate,
    acknowledgementRef: cleanedRef,
    channelUsed: redactLibraryNote(String(draft.channelUsed || ''), { max: 120, multiline: false }),
    status: FOLLOW_UP_STATUSES.some((s) => s.id === draft.status) ? draft.status : 'draft',
    nextFollowUpDate: isValidIsoDate(draft.nextFollowUpDate) ? draft.nextFollowUpDate : '',
    privacyRedacted:
      cleanedSummary !== String(draft.issueSummary || '').trim() ||
      cleanedAuthority !== String(draft.authorityName || '').trim() ||
      cleanedRef !== String(draft.acknowledgementRef || '').trim(),
  };
}

export function formatFollowUpSlip(record) {
  const categoryObj = COMPLAINT_CATEGORIES.find((c) => c.id === record.category);
  const statusObj = FOLLOW_UP_STATUSES.find((s) => s.id === record.status);
  return [
    'Public Library Facility Complaint — Local Follow-Up Slip',
    '(Retained locally in browser — not submitted by Civic Help Setu)',
    '',
    `Category: ${categoryObj ? categoryObj.label : record.category}`,
    `Library / Authority: ${record.authorityName}`,
    `Date observed / submitted: ${record.submittedDate}`,
    `Channel used: ${record.channelUsed || 'Not recorded'}`,
    `Acknowledgement reference: ${record.acknowledgementRef || 'Not recorded yet'}`,
    `Status: ${statusObj ? statusObj.label : record.status}`,
    `Next follow-up date: ${record.nextFollowUpDate || 'Not set'}`,
    '',
    `Factual summary: ${record.issueSummary}`,
    '',
    'Privacy reminder: Keep personal IDs, library card numbers, and contact details out of shared notes.',
  ].join('\n');
}

export function getDefaultStorage() {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function createEmptyPersistedState() {
  return {
    version: 1,
    selectedAuthorityId: VERIFIED_LIBRARY_FACILITIES[0]?.id || '',
    membershipChecklist: {},
    localAuthorityRule: null,
    accessibilityUpdates: [],
    complaintAcknowledgements: [],
  };
}

export function loadNavigatorState(storage = getDefaultStorage()) {
  const empty = createEmptyPersistedState();
  if (!storage) return { state: empty, corrupted: false };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { state: empty, corrupted: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { state: empty, corrupted: true };
    }
    const localAuthorityRule =
      parsed.localAuthorityRule &&
      typeof parsed.localAuthorityRule === 'object' &&
      String(parsed.localAuthorityRule.authorityName || '').trim()
        ? normalizeLocalRuleConfig(parsed.localAuthorityRule)
        : null;
    const accessibilityUpdates = Array.isArray(parsed.accessibilityUpdates)
      ? parsed.accessibilityUpdates
          .filter((item) => item && typeof item === 'object' && validateAccessibilityEntry(item).length === 0)
          .slice(0, MAX_LOCAL_UPDATES)
          .map((item) => createAccessibilityEntry(item, typeof item.id === 'string' ? item.id : undefined))
      : [];
    const complaintAcknowledgements = Array.isArray(parsed.complaintAcknowledgements)
      ? parsed.complaintAcknowledgements
          .filter((item) => item && typeof item === 'object' && validateComplaintAcknowledgement(item).length === 0)
          .slice(0, MAX_ACKNOWLEDGEMENTS)
          .map((item) => ({
            ...createComplaintAcknowledgement(item),
            id: typeof item.id === 'string' ? item.id : `ack-${Date.now()}`,
          }))
      : [];
    const membershipChecklist =
      parsed.membershipChecklist && typeof parsed.membershipChecklist === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.membershipChecklist).filter(([, v]) => typeof v === 'boolean')
          )
        : {};

    return {
      state: {
        version: 1,
        selectedAuthorityId:
          typeof parsed.selectedAuthorityId === 'string'
            ? parsed.selectedAuthorityId
            : empty.selectedAuthorityId,
        membershipChecklist,
        localAuthorityRule,
        accessibilityUpdates,
        complaintAcknowledgements,
      },
      corrupted: false,
    };
  } catch {
    return { state: empty, corrupted: true };
  }
}

export function saveNavigatorState(state, storage = getDefaultStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...state, version: 1 }));
    return true;
  } catch {
    return false;
  }
}

export function clearNavigatorState(storage = getDefaultStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments.
  }
}
