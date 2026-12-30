/**
 * Pure verification logic for Emergency Donation and Relief Fund Legitimacy
 * Verification Navigator (#8047).
 *
 * Design rules:
 *  - Never label an organisation "legitimate" without authoritative evidence.
 *  - Flag stale (>30d active notice / >180d policy), missing, conflicting,
 *    unavailable, and superseded records explicitly.
 *  - Detect lookalike links (non-HTTPS, credentials, punycode/homographs,
 *    shorteners, prefix/suffix/subdomain spoofing, digit swaps, typosquatting).
 *  - Flag any changed payment detail, notification date regression, or forwarded
 *    payment appeal compared against a reference baseline.
 */

import {
  AUTHORITATIVE_DOMAINS,
  KNOWN_URL_SHORTENERS,
  NOTICE_STALE_DAYS,
  POLICY_STALE_DAYS,
  PORTAL_REFERENCE_DATE,
} from './catalog.js';
import { maskPaymentReference } from './privacy.js';
import { isValidIsoDate } from './schema.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const MS_PER_DAY = 86_400_000;

export function getSourceById(sources = [], sourceId = '') {
  return sources.find((src) => src.id === sourceId) || null;
}

export function evaluateFreshness(
  dateString,
  {
    referenceDate = PORTAL_REFERENCE_DATE,
    staleAfterDays = NOTICE_STALE_DAYS,
    policyMode = false,
  } = {},
) {
  const threshold = policyMode ? POLICY_STALE_DAYS : staleAfterDays;
  if (!isValidIsoDate(dateString) || !isValidIsoDate(referenceDate)) {
    return {
      status: 'unknown',
      isStale: true,
      ageDays: null,
      thresholdDays: threshold,
      label: 'Verification date missing or invalid',
    };
  }
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  const srcMs = Date.parse(`${dateString}T00:00:00Z`);
  const ageDays = Math.floor((refMs - srcMs) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      status: 'future_date',
      isStale: false,
      ageDays,
      thresholdDays: threshold,
      label: 'Date is ahead of reference clock — double-check source timestamp',
    };
  }
  const isStale = ageDays > threshold;
  return {
    status: isStale ? 'stale' : 'current',
    isStale,
    ageDays,
    thresholdDays: threshold,
    label: isStale
      ? `Stale (${ageDays} days since documented check; threshold ${threshold} days)`
      : `Within window (${ageDays} days since documented check)`,
  };
}

export function extractFilterOptions(records = []) {
  const states = Array.from(new Set(records.map((r) => r.state).filter(Boolean))).sort();
  const statuses = Array.from(
    new Set(records.map((r) => r.verificationStatus).filter(Boolean)),
  ).sort();
  return { states, statuses };
}

export function matchesFilters(record, filters = {}) {
  const {
    state = 'All States',
    status = 'all',
    search = '',
    includeDemo = true,
  } = filters;

  if (!includeDemo && record.dataKind !== 'official_reference') return false;
  if (state !== 'All States' && record.state !== state) return false;
  if (status !== 'all' && record.verificationStatus !== status) return false;

  const q = sanitizePlainText(search, { max: 120, multiline: false }).toLowerCase();
  if (!q) return true;
  const haystack = [
    record.institution,
    record.jurisdiction,
    record.state,
    record.channelType,
    record.publishedPaymentDetails,
    record.sourceUrl,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

function normalizeHost(host = '') {
  return host.trim().toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

function foldHomoglyphs(text = '') {
  return text
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w')
    .replace(/[-_]/g, '');
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

function isOfficialDomainMatch(hostname, officialDomain) {
  const cleanHost = normalizeHost(hostname);
  const cleanOfficial = normalizeHost(officialDomain);
  return cleanHost === cleanOfficial || cleanHost.endsWith(`.${cleanOfficial}`);
}

/**
 * Offline lookalike-link analyser.
 * Checks scheme, credentials, punycode/non-ASCII characters, shorteners, IP hosts,
 * embedded official names inside untrusted hosts, homoglyph folding, and edit distance.
 *
 * NOTE: A passing hostname check does NOT confirm the specific page or payment details
 * are genuine; residents must still verify directly on the official portal.
 */
export function analyzeUrlForLookalikes(
  rawUrl = '',
  officialDomains = AUTHORITATIVE_DOMAINS,
) {
  const input = sanitizePlainText(String(rawUrl ?? ''), { max: 500, multiline: false });
  if (!input) {
    return {
      verdict: 'empty',
      label: 'No URL entered',
      hostname: '',
      matchedOfficialDomain: null,
      findings: [],
      recommendation: 'Paste a web address from a message or circular to check for lookalike signs. Do not click the link first.',
    };
  }

  let parsed;
  try {
    // Reject scheme-less strings cleanly only after checking whether adding https makes sense;
    // preserve scheme warnings when explicitly provided.
    const candidate = /^[a-z][a-z0-9+.-]*:/i.test(input) ? input : `https://${input}`;
    parsed = new URL(candidate);
  } catch {
    return {
      verdict: 'invalid',
      label: 'Unreadable or malformed link',
      hostname: '',
      matchedOfficialDomain: null,
      findings: [
        {
          code: 'MALFORMED_URL',
          severity: 'high',
          message: 'This text could not be parsed as a valid web address. Do not open it.',
        },
      ],
      recommendation: 'Ignore malformed links and open the official government portal manually in your browser.',
    };
  }

  const findings = [];
  const rawHost = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const cleanHost = normalizeHost(rawHost);

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    findings.push({
      code: 'UNSAFE_SCHEME',
      severity: 'high',
      message: `Unsafe link scheme (${parsed.protocol}). Never open non-web links such as javascript:, data:, or file:.`,
    });
  } else if (parsed.protocol === 'http:') {
    findings.push({
      code: 'INSECURE_HTTP',
      severity: 'medium',
      message: 'Uses insecure http:// instead of https://. Official relief portals use HTTPS.',
    });
  }

  if (parsed.username || parsed.password) {
    findings.push({
      code: 'EMBEDDED_CREDENTIALS',
      severity: 'high',
      message: 'Contains "@" user-info tricks before the real domain. The actual site is after "@".',
    });
  }

  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(rawHost) || rawHost.startsWith('[')) {
    findings.push({
      code: 'RAW_IP_HOST',
      severity: 'high',
      message: 'Points to a raw IP address instead of a recognised government or statutory domain.',
    });
  }

  if (rawHost.includes('xn--') || /[^\x20-\x7E]/.test(input)) {
    findings.push({
      code: 'IDN_HOMOGRAPH',
      severity: 'high',
      message: 'Contains punycode (xn--) or non-ASCII lookalike characters that can imitate familiar letters.',
    });
  }

  if (KNOWN_URL_SHORTENERS.some((s) => cleanHost === s || cleanHost.endsWith(`.${s}`))) {
    findings.push({
      code: 'URL_SHORTENER',
      severity: 'high',
      message: 'Shortened link hides the real destination domain. Do not donate through shortened links.',
    });
  }

  const normalizedOfficial = officialDomains.map((d) => normalizeHost(d));
  const exactOfficial =
    normalizedOfficial.find((official) => isOfficialDomainMatch(cleanHost, official)) || null;

  let closestOfficial = null;
  if (!exactOfficial) {
    const foldedHost = foldHomoglyphs(cleanHost);
    for (const official of normalizedOfficial) {
      const foldedOfficial = foldHomoglyphs(official);
      const brandLabel = official.split('.')[0];

      // Subdomain/suffix/prefix spoofing e.g. pmnrf.gov.in.fake.org or pmnrf-gov-in.xyz
      if (
        cleanHost.includes(official) ||
        (brandLabel.length >= 4 && cleanHost.includes(brandLabel))
      ) {
        findings.push({
          code: 'BRAND_OR_DOMAIN_SPOOF',
          severity: 'high',
          message: `Mentions "${official}" inside a different domain (${cleanHost}). Official pages end strictly with "${official}".`,
        });
        closestOfficial = official;
        break;
      }

      // Homoglyph / digit substitution (e.g. pmrnf / 0 / 1 / rn)
      if (foldedHost === foldedOfficial) {
        findings.push({
          code: 'HOMOGLYPH_SUBSTITUTION',
          severity: 'high',
          message: `Closely mimics "${official}" using swapped characters (like 0/o, 1/l, rn/m, or extra hyphens).`,
        });
        closestOfficial = official;
        break;
      }

      const distance = levenshtein(cleanHost, official);
      if (distance > 0 && distance <= 2) {
        findings.push({
          code: 'TYPOSQUAT_DISTANCE',
          severity: 'high',
          message: `Differs from "${official}" by only ${distance} character${distance === 1 ? '' : 's'} (possible typosquatting).`,
        });
        closestOfficial = official;
        break;
      }
    }

    if (
      cleanHost.endsWith('.gov.in') ||
      cleanHost.endsWith('.nic.in')
    ) {
      findings.push({
        code: 'UNLISTED_GOV_DOMAIN',
        severity: 'medium',
        message: 'Uses a .gov.in/.nic.in suffix not listed in this guide. Verify independently from a state/national directory before contributing.',
      });
    } else if (!closestOfficial) {
      findings.push({
        code: 'UNRECOGNISED_DOMAIN',
        severity: 'medium',
        message: 'Domain is not in the authoritative relief-portal list for this guide. Do not treat it as legitimate without independent official evidence.',
      });
    }
  }

  const hasHigh = findings.some((f) => f.severity === 'high');
  const hasMedium = findings.some((f) => f.severity === 'medium');

  if (exactOfficial && !hasHigh && !hasMedium) {
    return {
      verdict: 'matches_listed_domain',
      label: 'Matches listed authoritative domain — still verify page directly',
      hostname: rawHost,
      matchedOfficialDomain: exactOfficial,
      findings: [
        {
          code: 'LISTED_DOMAIN_MATCH',
          severity: 'info',
          message: `Hostname matches documented portal "${exactOfficial}". Confirm the exact payment notice, notification date, and HTTPS padlock directly in your browser.`,
        },
      ],
      recommendation:
        'Hostname matches a listed official domain, which is a positive signal only. Type it manually in your browser and confirm current payment instructions directly on that page.',
    };
  }

  if (hasHigh) {
    return {
      verdict: 'suspicious_lookalike',
      label: 'High risk — possible lookalike or unsafe link',
      hostname: rawHost,
      matchedOfficialDomain: closestOfficial,
      findings,
      recommendation:
        'Do not open this link or send money. Type the official government portal manually and consider reporting suspected impersonation to cybercrime.gov.in.',
    };
  }

  return {
    verdict: 'unverified_domain',
    label: 'Unverified — do not treat as legitimate yet',
    hostname: rawHost,
    matchedOfficialDomain: closestOfficial,
    findings,
    recommendation:
      'Without authoritative evidence linking this address to a government or statutory body, pause and verify independently.',
  };
}

function normalizeComparable(value = '') {
  return sanitizePlainText(String(value ?? ''), { max: 200, multiline: false })
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compares a received appeal's metadata against a reference baseline record.
 * Never returns "legitimate" — only flags mismatches or instructs direct verification.
 */
export function comparePaymentDetails(baseline = {}, received = {}) {
  const issues = [];
  const matches = [];

  const baseInst = normalizeComparable(baseline.institution);
  const recvInst = normalizeComparable(received.institution);
  if (!recvInst) {
    issues.push({
      code: 'MISSING_INSTITUTION',
      severity: 'medium',
      message: 'Received appeal is missing the institution name.',
    });
  } else if (baseInst && recvInst !== baseInst) {
    issues.push({
      code: 'CHANGED_INSTITUTION',
      severity: 'high',
      message: 'Institution name differs from the reference record. Confirm spelling and authority carefully.',
    });
  } else if (baseInst) {
    matches.push('Institution name matches reference record.');
  }

  const baseRef = normalizeComparable(baseline.referenceLabel);
  const recvRef = normalizeComparable(received.referenceLabel);
  const maskedReceivedRef = maskPaymentReference(received.referenceLabel || '');
  if (!recvRef) {
    issues.push({
      code: 'MISSING_PAYMENT_DETAIL',
      severity: 'medium',
      message: 'No published payment label/detail entered for comparison.',
    });
  } else if (baseRef && recvRef !== baseRef) {
    issues.push({
      code: 'CHANGED_PAYMENT_DETAIL',
      severity: 'high',
      message: `Published payment detail (${maskedReceivedRef}) differs from the reference snapshot. Treat changed payment details as high risk until confirmed directly on the official portal.`,
    });
  } else if (baseRef) {
    matches.push('Payment detail label matches reference snapshot (still confirm live at the official site).');
  }

  const baseDate = (baseline.notificationDate || '').trim();
  const recvDate = (received.notificationDate || '').trim();
  if (!recvDate) {
    issues.push({
      code: 'MISSING_NOTIFICATION_DATE',
      severity: 'medium',
      message: 'Appeal does not include a notification date.',
    });
  } else if (!isValidIsoDate(recvDate)) {
    issues.push({
      code: 'INVALID_NOTIFICATION_DATE',
      severity: 'medium',
      message: 'Notification date is not a valid YYYY-MM-DD date.',
    });
  } else if (isValidIsoDate(baseDate)) {
    if (recvDate < baseDate) {
      issues.push({
        code: 'OLDER_NOTIFICATION',
        severity: 'high',
        message: `Appeal cites an older notification date (${recvDate}) than the reference (${baseDate}). Older circulars may be superseded.`,
      });
    } else if (recvDate > baseDate) {
      issues.push({
        code: 'NEWER_UNVERIFIED_NOTIFICATION',
        severity: 'medium',
        message: `Appeal cites a newer date (${recvDate}) than this guide's snapshot (${baseDate}). Check the official portal directly to confirm any update.`,
      });
    } else {
      matches.push(`Notification date matches reference (${recvDate}).`);
    }
  }

  const urlCheck = analyzeUrlForLookalikes(received.sourceUrl || '');
  if (urlCheck.verdict === 'empty') {
    issues.push({
      code: 'MISSING_SOURCE_URL',
      severity: 'high',
      message: 'No official source URL provided. Do not assume an appeal is legitimate without an authoritative source.',
    });
  } else if (urlCheck.verdict === 'suspicious_lookalike' || urlCheck.verdict === 'invalid') {
    issues.push({
      code: 'LOOKALIKE_OR_UNSAFE_URL',
      severity: 'high',
      message: `Source link raised a high-risk warning: ${urlCheck.label}.`,
    });
  } else if (urlCheck.verdict === 'unverified_domain') {
    issues.push({
      code: 'UNVERIFIED_SOURCE_URL',
      severity: 'medium',
      message: 'Source link is not in this guide’s authoritative portal list.',
    });
  } else {
    matches.push(`Source URL domain matches listed portal (${urlCheck.matchedOfficialDomain}).`);
  }

  if (received.arrivedViaForward) {
    issues.push({
      code: 'FORWARDED_REQUEST_WARNING',
      severity: 'high',
      message: 'Appeal arrived as a forwarded message. Forwards can alter payment details while keeping genuine logos.',
    });
  }

  const hasHigh = issues.some((i) => i.severity === 'high');
  const hasMedium = issues.some((i) => i.severity === 'medium');

  let status = 'verify_directly';
  let headline = 'No mismatches detected in this offline check — still verify directly on the official portal';
  if (hasHigh) {
    status = 'mismatch_high_risk';
    headline = 'Do not transfer funds — changed details, missing authority, or high-risk signals detected';
  } else if (hasMedium) {
    status = 'incomplete_unverified';
    headline = 'Incomplete or unverified — pause and confirm on an official portal';
  }

  return {
    status,
    headline,
    issues,
    matches,
    urlCheck,
    neverCertified:
      'Offline comparisons cannot certify any organisation as legitimate or guarantee a live payment destination.',
  };
}

export function assessForwardRisk(selectedIds = [], redFlags = []) {
  const matched = redFlags.filter((flag) => selectedIds.includes(flag.id));
  const highCount = matched.filter((flag) => flag.severity === 'high').length;
  const level = highCount >= 1 ? 'high' : matched.length >= 1 ? 'medium' : 'unverified';
  const guidance =
    level === 'high'
      ? 'Stop — do not transfer money or share credentials. Verify directly on the official portal and report suspected impersonation if appropriate.'
      : level === 'medium'
        ? 'Pause before contributing. Check the link and notification date manually on the issuing authority website.'
        : 'No warning signs checked yet. Even with zero warnings checked, always open the official portal manually before donating.';
  return {
    level,
    count: matched.length,
    highCount,
    guidance,
    matched,
  };
}

export function buildPrintableVerificationSheet({
  institution = '',
  receivedUrl = '',
  notificationDate = '',
  paymentDetailLabel = '',
  notes = '',
  arrivedViaForward = false,
  referenceDate = PORTAL_REFERENCE_DATE,
} = {}) {
  const lines = [
    'Civic Help Setu — Relief Fund Verification & Impersonation Prep Sheet',
    `Prepared on (reference date): ${referenceDate}`,
    'Notice: Local preparation summary ONLY. Civic Help Setu does not collect donations, credentials, or submit reports.',
    '',
    `Institution / fund name: ${institution || 'Not entered'}`,
    `Source / received URL: ${receivedUrl || 'Not entered'}`,
    `Notification date: ${notificationDate || 'Not provided'}`,
    `Payment detail label (masked): ${maskPaymentReference(paymentDetailLabel) || 'Not entered'}`,
    `Arrived via forward/chat/social: ${arrivedViaForward ? 'Yes — verify independently' : 'No / unsure'}`,
    '',
    'Redacted observation notes:',
    notes || '(none)',
    '',
    'Official independent verification & reporting portals:',
    '- National Cyber Crime Reporting Portal: https://cybercrime.gov.in',
    '- CPGRAMS Public Grievance Portal: https://pgportal.gov.in',
    '- PMNRF Official Portal: https://pmnrf.gov.in',
    '- NDMA Official Portal: https://ndma.gov.in',
    '',
    'Safety reminder: Never include Aadhaar, PAN, phone numbers, OTPs, UPI PINs, CVVs, card numbers, or passwords.',
  ];
  return lines.join('\n');
}
