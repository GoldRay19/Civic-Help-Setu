/**
 * @file engine.js
 * @description Pure domain logic for the Older Adult Emergency Welfare Check
 * and Support Referral Navigator (#8043):
 * - Spoof-resistant HTTPS .gov.in / .nic.in URL validator
 * - Privacy & medical-detail guard (prevents publishing/entering addresses,
 *   phone numbers, IDs, medical info, or live status)
 * - Source freshness evaluation (current / stale / unverified / unavailable)
 * - Deterministic urgent vs. routine local authority routing
 * - Plain-language voice summary builder (for Web Speech API / screen readers)
 * - Printable contact card builder (never stores private details digitally)
 */

import { DEFAULT_AS_OF_DATE, OFFICIAL_CHANNELS, PRINTABLE_BLANK_SLOTS } from './catalog.js';

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'rb.gy',
  'is.gd',
  'cutt.ly',
]);

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const SENSITIVE_PATTERNS = [
  {
    code: 'MEDICAL_INFO',
    label: 'Possible medical or health detail (this guide does not collect medical information).',
    pattern:
      /\b(diagnosis|medication|medicine|prescription|insulin|dialysis|dementia|alzheimer|diabetes|heart attack|stroke|blood pressure|bp reading|sugar level|blood group|oxygen level|symptom|disease|hospital discharge|patient id|uhid|mrn)\b/i,
  },
  {
    code: 'HOME_ADDRESS',
    label: 'Possible residential address (do not enter or publish a person’s home address).',
    pattern:
      /\b(?:flat\s*(?:no\.?|number|#)?\s*\d+|house\s*(?:no\.?|number|#)?\s*\d+|apt\s*(?:no\.?|#)?\s*\d+|apartment\s*#?\s*\d+|home address|residential address|door\s*no\.?\s*\d+|pin\s*code\s*\d{6}|\d{6}\s+(?:road|street|nagar|colony|sector))\b/i,
  },
  {
    code: 'PHONE_OR_ID',
    label: 'Possible phone number or government ID (keep personal identifiers private).',
    pattern: /(\+91[\s-]?)?[6-9]\d{9}|\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b|\b[A-Z]{5}\d{4}[A-Z]\b/i,
  },
  {
    code: 'PERSONAL_STATUS',
    label: 'Possible personal status or name (never publish someone’s live status or identity).',
    pattern:
      /\b(senior name|elder name|resident name|lives alone at|unreachable at|missing from|status\s*:\s*(alone|missing|unreachable|unresponsive|sick))\b/i,
  },
];

function isIpLiteral(hostname) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return true;
  if (hostname.startsWith('[') && hostname.endsWith(']')) return true;
  return false;
}

/**
 * Validates that a URL is a clean HTTPS link to an official Indian government domain.
 * Rejects http:, credentials, lookalikes (e.g. gov.in.evil.com), IP literals, and shorteners.
 */
export function isAllowedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!hostname || hostname === 'localhost') return false;
  if (isIpLiteral(hostname)) return false;
  if (SHORTENER_HOSTS.has(hostname)) return false;

  return (
    hostname === 'gov.in' ||
    hostname.endsWith('.gov.in') ||
    hostname === 'nic.in' ||
    hostname.endsWith('.nic.in')
  );
}

/**
 * Checks free text entered by a user for medical details, addresses, IDs, or live status.
 * Returns { hasWarning, findings: Array<{ code, label }> }.
 */
export function detectSensitiveOrMedicalInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasWarning: false, findings: [] };
  }
  const findings = SENSITIVE_PATTERNS.filter((entry) => entry.pattern.test(text)).map(
    ({ code, label }) => ({ code, label }),
  );
  return {
    hasWarning: findings.length > 0,
    findings,
  };
}

function parseIsoDateUtc(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return null;
  }
  const parsed = Date.parse(`${value.trim()}T00:00:00Z`);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Evaluates freshness and availability of an official channel record.
 * Never fabricates dates or hides stale/unavailable states.
 */
export function evaluateFreshness(channel, asOfDate = DEFAULT_AS_OF_DATE) {
  if (!channel || typeof channel !== 'object') {
    return {
      status: 'unavailable',
      label: 'Source unavailable',
      ageDays: null,
      needsVerification: true,
      explanation: 'Channel record is missing or malformed.',
    };
  }

  if (channel.sourceStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Source unavailable',
      ageDays: null,
      needsVerification: true,
      explanation:
        channel.uncertaintyNote ||
        'Official local source data is currently unavailable. Confirm directly with the issuing authority.',
    };
  }

  if (!isAllowedOfficialUrl(channel.sourceUrl)) {
    return {
      status: 'unverified',
      label: 'Unverified URL',
      ageDays: null,
      needsVerification: true,
      explanation: 'Source link is not an approved HTTPS .gov.in or .nic.in URL.',
    };
  }

  const verifiedMs = parseIsoDateUtc(channel.lastVerifiedDate);
  const asOfMs = parseIsoDateUtc(asOfDate);

  if (verifiedMs === null || asOfMs === null) {
    return {
      status: 'unverified',
      label: 'Date missing',
      ageDays: null,
      needsVerification: true,
      explanation: 'Last-verified date is missing or invalid; confirm directly with the issuing authority.',
    };
  }

  const ageDays = Math.floor((asOfMs - verifiedMs) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      status: 'unverified',
      label: 'Check date',
      ageDays,
      needsVerification: true,
      explanation: 'Verification date is ahead of the reference date; verify with the issuing authority.',
    };
  }

  const cadence = Number.isFinite(channel.reviewCadenceDays) && channel.reviewCadenceDays > 0
    ? channel.reviewCadenceDays
    : 90;

  if (ageDays > cadence) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d old)`,
      ageDays,
      needsVerification: true,
      explanation: `Last verified ${channel.lastVerifiedDate} (${ageDays} days ago), past the ${cadence}-day review cycle. Re-confirm on the official portal before relying on it.`,
    };
  }

  return {
    status: 'current',
    label: 'Within review cycle',
    ageDays,
    needsVerification: false,
    explanation: `Last verified ${channel.lastVerifiedDate} (${ageDays} days ago). Still confirm local hours directly.`,
  };
}

/**
 * Counts channel states for summary indicators (stale, unavailable, unverified, current).
 */
export function summarizeChannels(channels = OFFICIAL_CHANNELS, asOfDate = DEFAULT_AS_OF_DATE) {
  return channels.reduce(
    (acc, channel) => {
      const check = evaluateFreshness(channel, asOfDate);
      acc.total += 1;
      acc[check.status] = (acc[check.status] || 0) + 1;
      return acc;
    },
    { total: 0, current: 0, stale: 0, unavailable: 0, unverified: 0 },
  );
}

/**
 * Filters directory records by query, jurisdiction tier, category, and freshness state.
 */
export function filterChannels(
  channels = OFFICIAL_CHANNELS,
  {
    query = '',
    tier = 'all',
    category = 'all',
    freshnessFilter = 'all',
    asOfDate = DEFAULT_AS_OF_DATE,
  } = {},
) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';

  return channels
    .map((channel) => ({
      ...channel,
      freshness: evaluateFreshness(channel, asOfDate),
    }))
    .filter((entry) => {
      if (tier !== 'all' && entry.tier !== tier) return false;
      if (category !== 'all' && entry.category !== category) return false;
      if (freshnessFilter !== 'all' && entry.freshness.status !== freshnessFilter) return false;

      if (!normalizedQuery) return true;
      const haystack = [
        entry.name,
        entry.phone,
        entry.jurisdiction,
        entry.authority,
        entry.scope,
        entry.category,
        entry.availabilityNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
}

function matchesTier(channel, locationTier) {
  if (!locationTier || locationTier === 'all') return true;
  if (locationTier === 'district') return true;
  if (locationTier === 'state') return channel.tier === 'state' || channel.tier === 'national';
  return channel.tier === 'national';
}

/**
 * Routes a situation deterministically while separating urgent danger from routine support.
 * Never promises a welfare visit and never invents local contacts or timelines.
 */
export function routeSituation({
  urgency = 'unclear_no_contact',
  locationTier = 'district',
  situationType = 'welfare_check_request',
  channels = OFFICIAL_CHANNELS,
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  const annotated = channels.map((channel) => ({
    ...channel,
    freshness: evaluateFreshness(channel, asOfDate),
  }));

  const isUrgent = urgency === 'urgent_danger' || situationType === 'immediate_safety';

  const emergencyFirst = annotated.filter((entry) => entry.urgencyGroup === 'urgent');

  const situationMatches = annotated.filter(
    (entry) =>
      entry.urgencyGroup !== 'urgent' &&
      Array.isArray(entry.situations) &&
      entry.situations.includes(situationType) &&
      matchesTier(entry, locationTier),
  );

  const recommendedChannels = isUrgent
    ? [...emergencyFirst, ...situationMatches.filter((entry) => entry.id === 'elderline-14567')]
    : urgency === 'unclear_no_contact'
      ? [...emergencyFirst.slice(0, 1), ...situationMatches]
      : situationMatches;

  const fallbackPool =
    recommendedChannels.length > 0
      ? recommendedChannels
      : annotated.filter((entry) => entry.id === 'erss-112' || entry.id === 'elderline-14567');

  const uniqueChannels = [];
  const seen = new Set();
  for (const entry of fallbackPool) {
    if (!seen.has(entry.id)) {
      seen.add(entry.id);
      uniqueChannels.push(entry);
    }
  }

  const staleCount = uniqueChannels.filter((entry) => entry.freshness.status === 'stale').length;
  const unavailableCount = uniqueChannels.filter(
    (entry) => entry.freshness.status === 'unavailable',
  ).length;
  const unverifiedCount = uniqueChannels.filter(
    (entry) => entry.freshness.status === 'unverified',
  ).length;

  let heading;
  let primaryAction;
  let mode;

  if (isUrgent) {
    mode = 'urgent';
    heading = 'Urgent safety route — call 112 first';
    primaryAction =
      'Call 112 immediately for urgent police or emergency dispatch. Do not wait for a routine helpline, online portal, or local office hours.';
  } else if (urgency === 'unclear_no_contact') {
    mode = 'precaution';
    heading = 'Unclear safety / isolated during a crisis';
    primaryAction =
      'If there is any sign of immediate danger, call 112 directly. Otherwise, contact Elderline (14567) for guidance and confirm your local District Social Welfare Office through the official State/UT portal.';
  } else {
    mode = 'routine';
    heading = 'Routine senior citizen support & local office lookup';
    primaryAction =
      'Use official non-emergency channels below: Elderline (14567) for guidance, the official State/UT directory to locate your local Social Welfare Office, or NALSA/CPGRAMS for legal aid and routine grievances.';
  }

  const warnings = [];
  if (staleCount > 0) {
    warnings.push(
      `${staleCount} matched source${staleCount === 1 ? ' is' : 's are'} past the review cycle and should be re-confirmed directly on the official portal.`,
    );
  }
  if (unavailableCount > 0) {
    warnings.push(
      `${unavailableCount} local source listing${unavailableCount === 1 ? ' is' : 's are'} currently unavailable in this guide. Do not substitute unverified forwarded numbers.`,
    );
  }
  if (unverifiedCount > 0) {
    warnings.push(
      `${unverifiedCount} source record${unverifiedCount === 1 ? ' lacks' : 's lack'} a valid verification date or official HTTPS URL.`,
    );
  }

  return {
    mode,
    heading,
    primaryAction,
    promisesWelfareVisit: false,
    collectsMedicalDetails: false,
    publishesPersonalStatus: false,
    recommendedChannels: uniqueChannels,
    warnings,
    disclaimer:
      'Informational routing only. This guide cannot dispatch responders, assess medical emergencies, store personal addresses, or promise a welfare visit.',
    nextSteps: isUrgent
      ? [
          'Dial 112 directly on any phone (no smartphone or internet required).',
          'Keep your location landmark and preferred language ready to share privately with the dispatcher.',
          'Do not post the person’s address, photo, medical details, or live status on public social media.',
        ]
      : urgency === 'unclear_no_contact'
        ? [
            'If immediate danger cannot be ruled out, call 112 first.',
            'Call Elderline (14567) to check state-level support guidance (availability varies by state node).',
            'Use the official State/UT portal directory to find the authentic District Social Welfare Office contact.',
            'Do not enter or publish personal addresses, health details, or "unreachable" status online.',
          ]
        : [
            'Confirm current operating hours on the official portal before travelling or waiting for a callback.',
            'Use the Printable Cards tab to write private local numbers on paper only.',
            'Reserve CPGRAMS for routine administrative grievances, never urgent welfare checks.',
          ],
  };
}

/**
 * Produces concise, plain-language text for speech synthesis or screen readers.
 * Intentionally excludes personal addresses, names, or medical details.
 */
export function buildSpeechSummary(routingResult) {
  if (!routingResult) {
    return 'In immediate danger, call 1-1-2. For routine senior citizen guidance, call Elderline 1-4-5-6-7. This guide does not collect medical details or promise a welfare visit.';
  }

  const channelLines = (routingResult.recommendedChannels || [])
    .slice(0, 4)
    .map((channel) => {
      const label = channel.voiceLabel || channel.name;
      const status =
        channel.freshness?.status === 'stale'
          ? 'Note: needs re-verification.'
          : channel.freshness?.status === 'unavailable'
            ? 'Note: local listing currently unavailable.'
            : '';
      return `${label}. ${status}`.trim();
    })
    .join(' ');

  return [
    `${routingResult.heading}.`,
    routingResult.primaryAction,
    channelLines,
    'Reminder: this guide does not collect medical details, publish addresses, or promise a welfare visit.',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Builds data for printable offline contact cards without storing private details.
 */
export function buildPrintableCardData(
  channels = OFFICIAL_CHANNELS,
  selectedTier = 'all',
  asOfDate = DEFAULT_AS_OF_DATE,
) {
  const officialCards = channels
    .filter((entry) => entry.printable)
    .filter((entry) => selectedTier === 'all' || entry.tier === selectedTier || entry.tier === 'national')
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      phone: entry.phone,
      authority: entry.authority,
      jurisdiction: entry.jurisdiction,
      sourceUrl: entry.sourceUrl,
      lastVerifiedDate: entry.lastVerifiedDate,
      availabilityNote: entry.availabilityNote,
      uncertaintyNote: entry.uncertaintyNote,
      freshness: evaluateFreshness(entry, asOfDate),
    }));

  return {
    generatedForPrintDate: asOfDate,
    officialCards,
    blankSlots: PRINTABLE_BLANK_SLOTS,
    privacyNotice:
      'Write private family, neighbour, or local office numbers ONLY on paper after printing. Do not enter addresses, medical details, or personal status into this website.',
  };
}
