/**
 * Pure domain logic for Community Emergency Volunteer Registration and
 * Credential Verification Guide (#8046).
 *
 * Reuses repository privacy/safety utilities from src/utils/dataMinimization.js
 * and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  GUIDE_META,
  OFFICIAL_HOST_ALLOWLIST,
} from './catalog.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const EXTRA_SENSITIVE_PATTERNS = [
  // OTP / verification codes
  [/\b(?:otp|pin|passcode|verification\s*code)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Indian IFSC code: 4 letters + 0 + 6 alphanumeric
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // Bank account style 9-18 digit standalone numbers
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
  // Explicit Aadhaar/ABHA/ID labels with digits
  [/\b(?:aadhaar|uid|abha|ration|epic|dl|badge)\s*(?:no\.?|number|#|:)?\s*[A-Z0-9-]{4,}\b/gi, '[REDACTED_ID]'],
];

/**
 * Parse a strict YYYY-MM-DD calendar date into UTC midnight ms, or null.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ms;
}

/**
 * Validate whether a URL is a safe HTTPS URL on the official host allowlist.
 * Never trusts http:, javascript:, credentials, or lookalike subdomains.
 */
export function validateOfficialUrl(url, allowlist = OFFICIAL_HOST_ALLOWLIST) {
  const safe = safeHttpUrl(url);
  if (!safe) {
    return { valid: false, official: false, hostname: '', cleanUrl: '', reason: 'Enter a valid http(s) URL without embedded credentials.' };
  }
  try {
    const parsed = new URL(safe);
    const hostname = parsed.hostname.toLowerCase();
    const isHttps = parsed.protocol === 'https:';
    const matchesAllowlist = allowlist.some(
      (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`),
    );
    const cleanUrl = stripUrlForSharing(safe);

    if (!isHttps) {
      return {
        valid: true,
        official: false,
        hostname,
        cleanUrl,
        reason: 'Official authority verification requires HTTPS, not plain HTTP.',
      };
    }
    if (!matchesAllowlist) {
      return {
        valid: true,
        official: false,
        hostname,
        cleanUrl,
        reason: `Domain "${hostname}" is not in the recognised official authority allowlist for this guide.`,
      };
    }
    return {
      valid: true,
      official: true,
      hostname,
      cleanUrl,
      reason: 'Matches an allowlisted HTTPS official authority domain. Confirm the specific notice on that portal.',
    };
  } catch {
    return { valid: false, official: false, hostname: '', cleanUrl: '', reason: 'Malformed URL.' };
  }
}

/**
 * Evaluate verification freshness of a source or programme record.
 */
export function evaluateFreshness(
  lastVerified,
  referenceDate = GUIDE_META.referenceDate,
  maxAgeDays = GUIDE_META.staleThresholdDays,
) {
  if (!lastVerified) {
    return { status: 'missing', ageDays: null, label: 'Unverified — no verification date recorded' };
  }
  const verifiedMs = parseIsoDate(lastVerified);
  const refMs = parseIsoDate(referenceDate);
  if (verifiedMs === null || refMs === null) {
    return { status: 'invalid', ageDays: null, label: 'Invalid verification date — treat as unverified' };
  }
  const ageDays = Math.floor((refMs - verifiedMs) / 86_400_000);
  if (ageDays < 0) {
    return { status: 'invalid', ageDays, label: 'Future verification date — re-check source metadata' };
  }
  if (ageDays > maxAgeDays) {
    return { status: 'stale', ageDays, label: `Stale — last verified ${ageDays} days ago (review threshold: ${maxAgeDays} days)` };
  }
  return { status: 'current', ageDays, label: `Verified within review window (${ageDays} day${ageDays === 1 ? '' : 's'} ago)` };
}

/**
 * Evaluate a volunteer programme record honestly.
 * Unverified, informal, unsupported, expired, or unavailable records are
 * never presented as approved responder routes.
 */
export function evaluateProgrammeStatus(
  programme,
  sourceMap,
  referenceDate = GUIDE_META.referenceDate,
  maxAgeDays = GUIDE_META.staleThresholdDays,
) {
  const warnings = [];
  if (!programme || typeof programme !== 'object') {
    return {
      displayStatus: 'unsupported',
      label: 'Unsupported Record',
      symbol: '!',
      isApprovedResponderRoute: false,
      freshness: evaluateFreshness(null, referenceDate, maxAgeDays),
      source: null,
      warnings: ['Record is missing or malformed and cannot be treated as approved.'],
    };
  }

  const source = programme.sourceId ? sourceMap?.get(programme.sourceId) ?? null : null;
  const freshness = evaluateFreshness(
    source?.lastVerified || programme.lastVerified,
    referenceDate,
    source?.reviewCadenceDays || maxAgeDays,
  );

  // Check explicit expiry or past expiresOn date
  const refMs = parseIsoDate(referenceDate);
  const expMs = programme.expiresOn ? parseIsoDate(programme.expiresOn) : null;
  const isDateExpired = expMs !== null && refMs !== null && expMs < refMs;
  if (programme.expiryStatus === 'expired' || programme.recognitionTier === 'expired_archive' || isDateExpired) {
    warnings.push(
      programme.expiresOn
        ? `Programme or cohort expired on ${programme.expiresOn}. Do not rely on it as an active credential.`
        : 'Programme is marked expired and is not an active responder pathway.',
    );
    return {
      displayStatus: 'expired',
      label: 'Expired — Not Active',
      symbol: '⊘',
      isApprovedResponderRoute: false,
      freshness,
      source,
      warnings,
    };
  }

  // Unverified or informal groups must never appear as approved responders
  if (
    programme.recognitionTier === 'informal_unverified' ||
    programme.expiryStatus === 'unverified'
  ) {
    warnings.push('Unverified or informal group — NOT recognised as an approved government emergency responder.');
    return {
      displayStatus: 'unverified',
      label: 'Unverified — Not Approved',
      symbol: '!',
      isApprovedResponderRoute: false,
      freshness,
      source,
      warnings,
    };
  }

  const isRecognisedTier =
    programme.recognitionTier === 'government' ||
    programme.recognitionTier === 'authorised_relief';
  if (!isRecognisedTier) {
    warnings.push('Recognition tier is unsupported or unknown — cannot be treated as an approved responder pathway.');
    return {
      displayStatus: 'unsupported',
      label: 'Unsupported Claim',
      symbol: '!',
      isApprovedResponderRoute: false,
      freshness,
      source,
      warnings,
    };
  }

  // Check source presence, allowlist validity, and availability
  if (!source) {
    warnings.push('No authoritative source record is attached. Verify directly with the responsible government authority.');
    return {
      displayStatus: 'unavailable',
      label: 'Source Unavailable',
      symbol: '!',
      isApprovedResponderRoute: false,
      freshness,
      source: null,
      warnings,
    };
  }

  if (source.availabilityStatus === 'unavailable') {
    warnings.push('Official source feed is currently marked unavailable. Do not assume onboarding is open.');
    return {
      displayStatus: 'unavailable',
      label: 'Source Unavailable',
      symbol: '!',
      isApprovedResponderRoute: false,
      freshness,
      source,
      warnings,
    };
  }

  const urlCheck = validateOfficialUrl(source.url);
  if (!urlCheck.official) {
    warnings.push(urlCheck.reason);
    return {
      displayStatus: 'unsupported',
      label: 'Source URL Not Allowlisted',
      symbol: '!',
      isApprovedResponderRoute: false,
      freshness,
      source,
      warnings,
    };
  }

  if (freshness.status === 'stale' || freshness.status === 'invalid' || freshness.status === 'missing') {
    warnings.push(`${freshness.label}. Re-verify directly on the official portal before relying on this guidance.`);
    return {
      displayStatus: 'active_stale',
      label: 'Recognised — Re-check Needed',
      symbol: '!',
      isApprovedResponderRoute: true,
      freshness,
      source,
      warnings,
    };
  }

  return {
    displayStatus: 'active_verified',
    label: 'Recognised Official Pathway',
    symbol: '✓',
    isApprovedResponderRoute: true,
    freshness,
    source,
    warnings,
  };
}

/**
 * Filter programmes deterministically by user controls.
 */
export function filterProgrammes(
  programmes,
  filters,
  sourceMap,
  referenceDate = GUIDE_META.referenceDate,
) {
  const q = sanitizePlainText(filters?.query || '', { max: 120, multiline: false }).toLowerCase();
  const tier = filters?.tier || 'all';
  const roleArea = filters?.roleArea || 'all';
  const includeNonActive = Boolean(filters?.includeNonActive);

  return programmes.filter((prog) => {
    const status = evaluateProgrammeStatus(prog, sourceMap, referenceDate);
    if (!includeNonActive && (status.displayStatus === 'expired' || status.displayStatus === 'unverified' || status.displayStatus === 'unsupported')) {
      return false;
    }
    if (tier !== 'all' && prog.recognitionTier !== tier) {
      return false;
    }
    if (roleArea !== 'all' && !(prog.roleAreas || []).includes(roleArea)) {
      return false;
    }
    if (q) {
      const haystack = [
        prog.title,
        prog.issuingAuthority,
        prog.jurisdiction,
        ...(prog.aliases || []),
        ...(prog.roleAreas || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Assess a resident's credential or programme claim without claiming live
 * government credential verification or exposing personal data.
 */
export function assessCredentialClaim(
  claimInput,
  programmes,
  sourceMap,
  referenceDate = GUIDE_META.referenceDate,
) {
  const claimName = sanitizePlainText(claimInput?.programmeName || '', { max: 160, multiline: false });
  const claimUrl = sanitizePlainText(claimInput?.sourceUrl || '', { max: 500, multiline: false });
  const claimExpiry = sanitizePlainText(claimInput?.expiryDate || '', { max: 20, multiline: false });
  const askedForOtpOrId = Boolean(claimInput?.askedForOtpOrIdOnChat);
  const askedForFee = Boolean(claimInput?.askedForUnofficialFee);
  const claimsOfficialPowers = Boolean(claimInput?.claimsEnforcementPowers);

  const redFlags = [];
  if (askedForOtpOrId) {
    redFlags.push('Requesting OTPs, Aadhaar/PAN photos, or ID scans via chat apps is unsafe. Stop and verify directly on an official portal.');
  }
  if (askedForFee) {
    redFlags.push('Requests for UPI transfers or "fast-track" responder fees to personal accounts indicate high scam risk.');
  }
  if (claimsOfficialPowers) {
    redFlags.push('Community volunteer credentials do NOT grant policing, inspection, arrest, fine-collection, or structural-clearance powers.');
  }

  if (!claimName && !claimUrl) {
    return {
      outcome: 'incomplete',
      headline: 'Enter a programme name or source URL to check',
      approvedSignal: false,
      matchedProgramme: null,
      urlCheck: null,
      redFlags,
      guidance: 'Civic Help Setu compares your input against recognised programme guidance bundled locally. It cannot verify an individual ID card or live roster.',
    };
  }

  const urlCheck = claimUrl ? validateOfficialUrl(claimUrl) : null;
  if (redFlags.length > 0) {
    return {
      outcome: 'red_flag',
      headline: 'High-Risk Claim — Do Not Share Documents or Money',
      approvedSignal: false,
      matchedProgramme: null,
      urlCheck,
      redFlags,
      guidance: 'Do not proceed via this channel. Confirm directly with your District Disaster Management Authority or the official portal listed in Official Sources.',
    };
  }

  // Check if claimant entered an already-expired certificate date
  if (claimExpiry) {
    const expMs = parseIsoDate(claimExpiry);
    const refMs = parseIsoDate(referenceDate);
    if (expMs !== null && refMs !== null && expMs < refMs) {
      return {
        outcome: 'expired',
        headline: 'Expired Credential Date — Not Valid for Active Deployment',
        approvedSignal: false,
        matchedProgramme: null,
        urlCheck,
        redFlags,
        guidance: `The entered expiry date (${claimExpiry}) is before ${referenceDate}. Contact the official issuing authority to ask about current refresher requirements.`,
      };
    }
  }

  // Untrusted or non-HTTPS source URL disqualifies an approval match
  if (urlCheck && !urlCheck.official) {
    return {
      outcome: 'untrusted_source',
      headline: 'Source URL Is Not an Allowlisted Official Authority',
      approvedSignal: false,
      matchedProgramme: null,
      urlCheck,
      redFlags: [urlCheck.reason],
      guidance: 'Do not treat this link as an authorised emergency volunteer portal. Cross-check through ndma.gov.in, services.india.gov.in, or the Official Sources tab.',
    };
  }

  const normName = claimName.toLowerCase();
  const matched = normName.length >= 3
    ? programmes.find((prog) => {
        if (prog.title.toLowerCase().includes(normName) || normName.includes(prog.title.toLowerCase())) {
          return true;
        }
        return (prog.aliases || []).some((alias) => normName.includes(alias.toLowerCase()));
      }) || null
    : null;

  if (!matched) {
    return {
      outcome: 'unsupported',
      headline: 'Unsupported or Unlisted Programme Claim',
      approvedSignal: false,
      matchedProgramme: null,
      urlCheck,
      redFlags: [
        'This programme or badge name is not in Civic Help Setu’s verified list of recognised national emergency volunteer frameworks.',
      ],
      guidance: 'Being unlisted does not automatically prove fraud for a local state/district initiative, so ask the district DDMA or State authority for the official HTTPS notification before sharing personal documents.',
    };
  }

  const evalStatus = evaluateProgrammeStatus(matched, sourceMap, referenceDate);
  if (evalStatus.displayStatus === 'expired') {
    return {
      outcome: 'expired',
      headline: 'Expired Programme — Not Approved for Active Onboarding',
      approvedSignal: false,
      matchedProgramme: matched,
      urlCheck,
      redFlags: evalStatus.warnings,
      guidance: 'Do not present this expired programme or certificate as a current responder credential. Check active official programmes instead.',
    };
  }
  if (evalStatus.displayStatus === 'unverified' || evalStatus.displayStatus === 'unsupported') {
    return {
      outcome: 'unverified',
      headline: 'Unverified / Informal Claim — Not an Approved Responder',
      approvedSignal: false,
      matchedProgramme: matched,
      urlCheck,
      redFlags: evalStatus.warnings,
      guidance: 'Informal groups and unverified badges must not be presented as approved government emergency responders.',
    };
  }
  if (evalStatus.displayStatus === 'unavailable') {
    return {
      outcome: 'unavailable',
      headline: 'Official Source Unavailable — Verify Directly',
      approvedSignal: false,
      matchedProgramme: matched,
      urlCheck,
      redFlags: evalStatus.warnings,
      guidance: 'Wait until the responsible authority source is reachable or confirm directly with your district office.',
    };
  }

  return {
    outcome: 'matched_recognised',
    headline: 'Matches a Recognised Programme Framework (Confirm Individual Status Officially)',
    approvedSignal: true,
    matchedProgramme: matched,
    urlCheck,
    redFlags: evalStatus.warnings,
    guidance: `This name matches "${matched.title}" (${matched.issuingAuthority}). Civic Help Setu does not verify individual ID cards, live batch availability, or deployment orders—confirm directly at ${evalStatus.source?.url || 'the official portal'}.`,
  };
}

/**
 * Redact personal identifiers, secrets, OTPs, bank codes, and HTML tags from
 * free-text preparation notes.
 */
export function redactPrepNotes(input) {
  const plain = sanitizePlainText(input || '', { max: 1200, multiline: true });
  let redacted = minimizeForExternal(plain);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted;
}

/**
 * Summarize source and programme health honestly for status banners.
 */
export function buildCatalogHealthSummary(
  programmes,
  sources,
  referenceDate = GUIDE_META.referenceDate,
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  let activeVerified = 0;
  let activeStale = 0;
  let expired = 0;
  let unverified = 0;
  let unavailable = 0;
  let unsupported = 0;

  for (const prog of programmes) {
    const status = evaluateProgrammeStatus(prog, sourceMap, referenceDate);
    if (status.displayStatus === 'active_verified') activeVerified += 1;
    else if (status.displayStatus === 'active_stale') activeStale += 1;
    else if (status.displayStatus === 'expired') expired += 1;
    else if (status.displayStatus === 'unverified') unverified += 1;
    else if (status.displayStatus === 'unavailable') unavailable += 1;
    else unsupported += 1;
  }

  const staleSources = sources.filter(
    (s) => evaluateFreshness(s.lastVerified, referenceDate, s.reviewCadenceDays).status === 'stale',
  ).length;
  const unavailableSources = sources.filter((s) => s.availabilityStatus === 'unavailable').length;

  return {
    totalProgrammes: programmes.length,
    activeRecognised: activeVerified + activeStale,
    activeVerified,
    activeStale,
    expired,
    unverified,
    unavailable,
    unsupported,
    totalSources: sources.length,
    staleSources,
    unavailableSources,
  };
}

/**
 * Build a privacy-safe, plain-text preparation brief for local download/copy.
 * Explicitly contains NO volunteer roster, NO personal contacts, and stamps
 * source URL, jurisdiction, and last-verified date.
 */
export function buildPreparationBrief({
  checklistItems,
  checkedIds,
  notes,
  programmes,
  sourceMap,
  referenceDate = GUIDE_META.referenceDate,
}) {
  const safeNotes = redactPrepNotes(notes);
  const completed = checklistItems.filter((item) => checkedIds.includes(item.id));
  const activeProgrammes = programmes.filter(
    (prog) => evaluateProgrammeStatus(prog, sourceMap, referenceDate).isApprovedResponderRoute,
  );

  const lines = [
    GUIDE_META.title,
    `Prepared from local reference date: ${referenceDate}`,
    'Privacy notice: No volunteer roster, phone numbers, emails, ID numbers, or live registration data are included.',
    '',
    `Completed document preparation checks (${completed.length}/${checklistItems.length}):`,
    ...(completed.length > 0
      ? completed.map((item) => `- [x] ${item.label}`)
      : ['- (None checked yet)']),
    '',
    'Recognised official pathways (verify directly before sharing documents):',
    ...activeProgrammes.map((prog) => {
      const src = prog.sourceId ? sourceMap.get(prog.sourceId) : null;
      return `- ${prog.title} | Jurisdiction: ${prog.jurisdiction} | Source: ${src?.url || 'Unavailable'} | Last verified: ${src?.lastVerified || 'Unknown'}`;
    }),
    '',
    'Private preparation notes (automatically redacted):',
    safeNotes || '(No notes entered)',
    '',
    'Reminder: This brief is a citizen preparation aid, not an official registration, approval, or credential.',
  ];

  return lines.join('\n');
}
