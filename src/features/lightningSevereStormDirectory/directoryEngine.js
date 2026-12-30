/**
 * @file directoryEngine.js
 * @description Pure, deterministic validation, expiry/freshness evaluation, revision-chain linking,
 * district-coverage resolution, low-bandwidth plain-text formatting, and PII-redacted correction drafts
 * for Issue #8098.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  ADVISORY_CLASSES,
  ALLOWED_OFFICIAL_HOSTS,
  HAZARD_IDS,
  MS_PER_DAY,
  RECORD_STATUSES,
  STALE_REVIEW_DAYS,
  STATUS_META,
  isValidIsoDate,
  isValidIsoUtcTimestamp,
} from './schema.js';

export function validateOfficialUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined) return { ok: true, url: null };
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return { ok: false, url: null, reason: 'Invalid or unsafe URL' };
  let parsed;
  try {
    parsed = new URL(safe);
  } catch {
    return { ok: false, url: null, reason: 'Unparseable URL' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, url: null, reason: 'Only HTTPS official URLs are permitted' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, url: null, reason: 'Embedded credentials are not permitted' };
  }
  if (!ALLOWED_OFFICIAL_HOSTS.includes(parsed.hostname)) {
    return { ok: false, url: null, reason: `Host "${parsed.hostname}" is not on the official allowlist` };
  }
  return { ok: true, url: parsed.href };
}

export function normalizeReferenceNow(referenceNow = Date.now()) {
  if (typeof referenceNow === 'number' && Number.isFinite(referenceNow)) return referenceNow;
  if (referenceNow instanceof Date && Number.isFinite(referenceNow.getTime())) return referenceNow.getTime();
  if (typeof referenceNow === 'string') {
    const parsed = isValidIsoDate(referenceNow)
      ? Date.parse(`${referenceNow}T12:00:00Z`)
      : Date.parse(referenceNow);
    if (Number.isFinite(parsed)) return parsed;
  }
  return NaN;
}

export function isReviewStale(record, referenceNowMs = Date.now(), maxAgeDays = STALE_REVIEW_DAYS) {
  if (!Number.isFinite(referenceNowMs)) return true;
  const stamp = record?.checkedAt
    ? Date.parse(record.checkedAt)
    : isValidIsoDate(record?.lastVerifiedDate)
      ? Date.parse(`${record.lastVerifiedDate}T00:00:00Z`)
      : NaN;
  if (!Number.isFinite(stamp)) return true;
  const ageMs = referenceNowMs - stamp;
  return ageMs < 0 || ageMs >= maxAgeDays * MS_PER_DAY;
}

/**
 * Evaluates a single advisory record without ever implying currency unless
 * BOTH a verified allowlisted HTTPS source URL AND valid non-expired timestamps exist.
 */
export function evaluateAdvisoryStatus(record, referenceNow = Date.now()) {
  const nowMs = normalizeReferenceNow(referenceNow);
  const urlCheck = validateOfficialUrl(record?.sourceUrl ?? null);
  const reviewStale = isReviewStale(record, nowMs);

  const hasValidPublished = isValidIsoUtcTimestamp(record?.publishedAt);
  const hasValidExpiry = isValidIsoUtcTimestamp(record?.expiresAt);
  const publishedMs = hasValidPublished ? Date.parse(record.publishedAt) : NaN;
  const expiresMs = hasValidExpiry ? Date.parse(record.expiresAt) : NaN;
  const effectiveMs = isValidIsoUtcTimestamp(record?.effectiveFrom)
    ? Date.parse(record.effectiveFrom)
    : NaN;

  let code = 'unverified_timestamp';
  const reasons = [];

  if (record?.status === 'unavailable' || record?.advisoryClass === 'unavailable_source' || !urlCheck.ok || !urlCheck.url) {
    code = 'unavailable_source';
    reasons.push(
      !urlCheck.ok
        ? `Source rejected: ${urlCheck.reason}.`
        : 'No verified HTTPS official source URL is available.'
    );
  } else if (record?.status === 'cancelled') {
    code = 'cancelled';
    reasons.push('The issuing authority withdrew or cancelled this advisory.');
  } else if (record?.status === 'superseded') {
    code = 'superseded';
    reasons.push('Replaced by a newer official revision in the version history.');
  } else if (record?.status === 'conflicting') {
    code = 'conflicting';
    reasons.push('Conflicting official details exist; confirm directly with the issuing authority.');
  } else if (hasValidExpiry && Number.isFinite(nowMs) && nowMs >= expiresMs) {
    code = 'expired';
    reasons.push(`Validity ended at ${record.expiresAt}.`);
  } else if (record?.advisoryClass === 'historical_notice') {
    code = 'expired';
    reasons.push('Historical notice retained for reference only.');
  } else if (record?.advisoryClass === 'live_portal_link') {
    code = reviewStale ? 'stale' : 'live_portal_link';
    reasons.push(
      reviewStale
        ? 'Portal link metadata has passed the 30-day review window; re-verify directly.'
        : 'Live alerts are hosted externally on the official portal.'
    );
  } else if (record?.advisoryClass === 'standing_guidance') {
    code = reviewStale ? 'stale' : 'standing_guidance';
    reasons.push(
      reviewStale
        ? 'Reference guidance has passed the 30-day review window; re-verify directly.'
        : 'Preparedness reference only — not a live severe-weather warning.'
    );
  } else if (record?.advisoryClass === 'time_bounded_alert') {
    if (!hasValidPublished || !hasValidExpiry || !Number.isFinite(nowMs)) {
      code = 'unverified_timestamp';
      reasons.push('Missing or invalid issued/expiry timestamp; cannot confirm whether this advisory is current.');
    } else if (expiresMs <= publishedMs) {
      code = 'unverified_timestamp';
      reasons.push('Expiry timestamp must be later than the issued timestamp.');
    } else if (Number.isFinite(effectiveMs) && nowMs < effectiveMs) {
      code = 'unverified_timestamp';
      reasons.push(`Scheduled to take effect at ${record.effectiveFrom}; not yet active.`);
    } else if (reviewStale) {
      code = 'stale';
      reasons.push('Verification check is older than 30 days or dated in the future.');
    } else {
      code = 'current';
      reasons.push(`Verified source and valid window until ${record.expiresAt}.`);
    }
  }

  const meta = STATUS_META[code] || STATUS_META.unverified_timestamp;
  return {
    code,
    label: meta.label,
    prefix: meta.prefix,
    tone: meta.tone,
    announcement: meta.announcement,
    isCurrent: code === 'current',
    isStale: code === 'stale' || reviewStale,
    isExpired: code === 'expired',
    isUnavailable: code === 'unavailable_source',
    hasSourceUrl: Boolean(urlCheck.ok && urlCheck.url),
    safeSourceUrl: urlCheck.ok ? urlCheck.url : null,
    reasons,
  };
}

/**
 * Validates and groups raw advisory rows into versioned timelines sorted with
 * current / active advisories first, then standing/live references, then historical/unavailable.
 */
export function parseAdvisories(rows) {
  if (!Array.isArray(rows)) {
    throw new Error('Advisory index must be an array.');
  }

  const latestById = new Map();
  const historyById = new Map();

  for (const row of rows) {
    if (!row || typeof row !== 'object') {
      throw new Error('Advisory row must be an object.');
    }
    if (typeof row.id !== 'string' || !row.id.trim()) {
      throw new Error('Advisory id is required.');
    }
    if (typeof row.authority !== 'string' || !row.authority.trim()) {
      throw new Error(`Advisory "${row.id}" is missing an issuing authority.`);
    }
    if (typeof row.title !== 'string' || !row.title.trim()) {
      throw new Error(`Advisory "${row.id}" is missing a title.`);
    }
    if (typeof row.jurisdictionCode !== 'string' || !row.jurisdictionCode.trim()) {
      throw new Error(`Advisory "${row.id}" is missing a jurisdictionCode.`);
    }
    if (typeof row.jurisdictionLabel !== 'string' || !row.jurisdictionLabel.trim()) {
      throw new Error(`Advisory "${row.id}" is missing a jurisdictionLabel.`);
    }
    if (!ADVISORY_CLASSES.includes(row.advisoryClass)) {
      throw new Error(`Advisory "${row.id}" has unsupported advisoryClass "${row.advisoryClass}".`);
    }
    if (!RECORD_STATUSES.includes(row.status)) {
      throw new Error(`Advisory "${row.id}" has unsupported status "${row.status}".`);
    }
    if (!Array.isArray(row.hazards) || row.hazards.length === 0 || row.hazards.some((h) => !HAZARD_IDS.includes(h))) {
      throw new Error(`Advisory "${row.id}" has invalid hazards.`);
    }
    const urlCheck = validateOfficialUrl(row.sourceUrl ?? null);
    if (!urlCheck.ok) {
      throw new Error(`Advisory "${row.id}" has invalid sourceUrl: ${urlCheck.reason}`);
    }
    if (row.status !== 'unavailable' && row.advisoryClass !== 'unavailable_source' && !urlCheck.url) {
      throw new Error(`Advisory "${row.id}" must provide an official HTTPS sourceUrl unless marked unavailable.`);
    }
    for (const key of ['publishedAt', 'effectiveFrom', 'expiresAt']) {
      if (row[key] !== null && row[key] !== undefined && !isValidIsoUtcTimestamp(row[key])) {
        throw new Error(`Advisory "${row.id}" has invalid ${key} timestamp.`);
      }
    }
    if (row.checkedAt && !isValidIsoUtcTimestamp(row.checkedAt)) {
      throw new Error(`Advisory "${row.id}" has invalid checkedAt timestamp.`);
    }
    if (!isValidIsoDate(row.lastVerifiedDate)) {
      throw new Error(`Advisory "${row.id}" has invalid lastVerifiedDate.`);
    }
    if (!row.plainSummary?.trim() || !row.technicalSummary?.trim()) {
      throw new Error(`Advisory "${row.id}" must provide both plain and technical summaries.`);
    }

    const previous = latestById.get(row.id);
    const expectedVersion = (previous?.version ?? 0) + 1;
    if (row.version !== expectedVersion) {
      throw new Error(
        `Advisory "${row.id}" expected version ${expectedVersion} but received ${String(row.version)}.`
      );
    }
    if (previous) {
      if (previous.jurisdictionCode !== row.jurisdictionCode) {
        throw new Error(`Advisory "${row.id}" changed jurisdictionCode between revisions.`);
      }
      if (
        previous.publishedAt &&
        row.publishedAt &&
        Date.parse(row.publishedAt) < Date.parse(previous.publishedAt)
      ) {
        throw new Error(`Advisory "${row.id}" revision publishedAt moves backwards.`);
      }
    }

    const cleanRow = {
      ...row,
      sourceUrl: urlCheck.url,
      title: sanitizePlainText(row.title, { max: 240, multiline: false }),
      plainSummary: sanitizePlainText(row.plainSummary, { max: 1200 }),
      technicalSummary: sanitizePlainText(row.technicalSummary, { max: 1800 }),
      uncertaintyNote: sanitizePlainText(row.uncertaintyNote || '', { max: 800 }),
      changeNote: row.changeNote ? sanitizePlainText(row.changeNote, { max: 500 }) : null,
    };

    latestById.set(row.id, cleanRow);
    const history = historyById.get(row.id) || [];
    history.push(cleanRow);
    historyById.set(row.id, history);
  }

  return [...latestById.values()].map((latest) => ({
    ...latest,
    history: [...(historyById.get(latest.id) || [latest])].reverse(),
    hasRevisions: (historyById.get(latest.id)?.length || 1) > 1,
  }));
}

export function validateCatalog(rawCatalog) {
  if (!rawCatalog || typeof rawCatalog !== 'object') {
    throw new Error('Directory catalog is unavailable.');
  }
  const advisories = parseAdvisories(rawCatalog.advisories);
  const states = Array.isArray(rawCatalog.states) ? rawCatalog.states : [];
  const districts = Array.isArray(rawCatalog.districts) ? rawCatalog.districts : [];
  const facilities = Array.isArray(rawCatalog.facilities) ? rawCatalog.facilities : [];
  const nationalHelplines = Array.isArray(rawCatalog.nationalHelplines) ? rawCatalog.nationalHelplines : [];
  const shelterSafety = rawCatalog.shelterSafety || null;

  for (const state of states) {
    if (!state?.code || !state?.name) throw new Error('State entry missing code or name.');
    const urlCheck = validateOfficialUrl(state.portalUrl ?? null);
    if (!urlCheck.ok) {
      throw new Error(`State "${state.code}" has invalid portalUrl: ${urlCheck.reason}`);
    }
    if (!isValidIsoDate(state.lastVerifiedDate)) {
      throw new Error(`State "${state.code}" has invalid lastVerifiedDate.`);
    }
  }

  for (const district of districts) {
    if (!district?.id || !district?.districtName || !district?.stateCode) {
      throw new Error('District entry missing required identifier fields.');
    }
    const urlCheck = validateOfficialUrl(district.portalUrl ?? null);
    if (!urlCheck.ok) {
      throw new Error(`District "${district.id}" has invalid portalUrl: ${urlCheck.reason}`);
    }
  }

  for (const facility of facilities) {
    if (!facility?.id || !facility?.category) {
      throw new Error('Facility entry missing required fields.');
    }
    const urlCheck = validateOfficialUrl(facility.sourceUrl ?? null);
    if (!urlCheck.ok) {
      throw new Error(`Facility "${facility.id}" has invalid sourceUrl: ${urlCheck.reason}`);
    }
  }

  return {
    advisories,
    states,
    districts,
    facilities,
    nationalHelplines,
    shelterSafety,
  };
}

const STATUS_SORT_ORDER = {
  current: 0,
  conflicting: 1,
  stale: 2,
  unverified_timestamp: 3,
  live_portal_link: 4,
  standing_guidance: 5,
  unavailable_source: 6,
  superseded: 7,
  cancelled: 8,
  expired: 9,
};

export function filterAdvisories(
  advisories,
  { hazard = '', stateCode = '', query = '', includeExpired = true, statusFilter = '' } = {},
  referenceNow = Date.now()
) {
  const q = sanitizePlainText(query, { max: 120, multiline: false }).toLowerCase();

  return advisories
    .map((record) => ({
      record,
      evaluation: evaluateAdvisoryStatus(record, referenceNow),
    }))
    .filter(({ record, evaluation }) => {
      if (!includeExpired && (evaluation.isExpired || evaluation.code === 'cancelled' || evaluation.code === 'superseded')) {
        return false;
      }
      if (hazard && !record.hazards.includes(hazard)) {
        return false;
      }
      if (stateCode && record.jurisdictionCode !== 'IN' && record.jurisdictionCode !== stateCode) {
        return false;
      }
      if (statusFilter && evaluation.code !== statusFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          record.title,
          record.authority,
          record.jurisdictionLabel,
          record.plainSummary,
          record.technicalSummary,
          record.id,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const rankDiff =
        (STATUS_SORT_ORDER[a.evaluation.code] ?? 99) -
        (STATUS_SORT_ORDER[b.evaluation.code] ?? 99);
      if (rankDiff !== 0) return rankDiff;
      return a.record.title.localeCompare(b.record.title);
    });
}

export function resolveDistrictCoverage(catalog, { stateCode = '', districtQuery = '' } = {}) {
  const cleanQuery = sanitizePlainText(districtQuery, { max: 80, multiline: false }).trim();
  const q = cleanQuery.toLowerCase();
  const selectedState = stateCode
    ? catalog.states.find((item) => item.code === stateCode) || null
    : null;

  const matchingDistricts = catalog.districts.filter((d) => {
    const stateMatches = !stateCode || d.stateCode === stateCode;
    if (!stateMatches) return false;
    if (!q) return true;
    return (
      d.districtName.toLowerCase().includes(q) ||
      d.officeName.toLowerCase().includes(q)
    );
  });

  if (q && matchingDistricts.length === 0) {
    return {
      coverageStatus: 'missing',
      query: cleanQuery,
      selectedState,
      matches: [],
      message: selectedState
        ? `No district-level record for "${cleanQuery}" in ${selectedState.name} is indexed in this directory yet. Do not assume there is no storm alert or control room.`
        : `No district-level record matching "${cleanQuery}" is indexed in this directory yet. Do not assume there is no storm alert or control room.`,
      fallbackActions: [
        'Use 112 for immediate emergencies.',
        'Check live district alerts on SACHET (sachet.ndma.gov.in) and IMD (mausam.imd.gov.in).',
        selectedState?.portalUrl
          ? `Open ${selectedState.authority} (${selectedState.portalUrl}) to look up district DEOC contacts.`
          : 'Open india.gov.in to locate your state SDMA and district .gov.in Disaster Management page.',
      ],
    };
  }

  if (selectedState && selectedState.verificationStatus === 'unavailable') {
    return {
      coverageStatus: 'state_unavailable',
      query: cleanQuery,
      selectedState,
      matches: matchingDistricts,
      message: `A verified HTTPS portal for ${selectedState.name} is currently unavailable in this directory.`,
      fallbackActions: [
        'Use 112 for immediate emergencies.',
        'Check live district alerts on SACHET and IMD.',
        'Locate the district website via india.gov.in.',
      ],
    };
  }

  if (stateCode && !q && matchingDistricts.length === 0) {
    return {
      coverageStatus: 'state_only',
      query: cleanQuery,
      selectedState,
      matches: [],
      message: selectedState
        ? `District-specific DEOC rows for ${selectedState.name} are not individually indexed yet; use the verified state portal below.`
        : 'No district records match this selection yet.',
      fallbackActions: [
        'Check the state SDMA portal below for district emergency operation centre listings.',
        'Use 112 for immediate emergencies and SACHET / IMD for live warnings.',
      ],
    };
  }

  return {
    coverageStatus: matchingDistricts.length > 0 ? 'portal_only' : 'all',
    query: cleanQuery,
    selectedState,
    matches: matchingDistricts,
    message:
      'Listed districts link to verified parent official portals. Direct DEOC landlines and live shelter capacity are not centrally indexed here and must be confirmed locally.',
    fallbackActions: [],
  };
}

export function formatLowBandwidthSummary(evaluatedAdvisories, referenceDateLabel) {
  const lines = [
    'Civic Help Setu — Lightning & Severe Storm Public Safety Directory',
    `Checked against reference time: ${referenceDateLabel}`,
    'Notice: Not a live weather forecast or dispatch service. Emergencies: 112 | SACHET: https://sachet.ndma.gov.in/ | IMD: https://mausam.imd.gov.in/',
    '',
  ];

  if (evaluatedAdvisories.length === 0) {
    lines.push('No advisories matched the current filters.');
    return lines.join('\n');
  }

  for (const { record, evaluation } of evaluatedAdvisories) {
    lines.push(`${evaluation.prefix} ${record.title} (v${record.version})`);
    lines.push(`  Jurisdiction: ${record.jurisdictionLabel} | Authority: ${record.authority}`);
    lines.push(`  Published: ${record.publishedAt || 'unknown'} | Expires: ${record.expiresAt || 'none / unpinned'} | Last verified: ${record.lastVerifiedDate}`);
    lines.push(`  Source: ${evaluation.safeSourceUrl || 'Unavailable (do not cite unverified link)'}`);
    lines.push(`  Summary: ${record.plainSummary}`);
    lines.push('');
  }

  return lines.join('\n').trim();
}

export function buildRedactedCorrectionDraft({
  entryId = '',
  category = 'expired_advisory',
  observedDate = '',
  officialUrl = '',
  note = '',
} = {}) {
  const cleanedId = sanitizePlainText(entryId, { max: 80, multiline: false }) || 'general-directory';
  const cleanedNote = minimizeForExternal(sanitizePlainText(note, { max: 800 }));
  const cleanedDate = isValidIsoDate(observedDate) ? observedDate : null;

  let validatedUrl = null;
  let urlWarning = null;
  if (officialUrl && officialUrl.trim()) {
    const stripped = stripUrlForSharing(officialUrl.trim());
    const check = validateOfficialUrl(stripped || officialUrl.trim());
    if (check.ok && check.url) {
      validatedUrl = check.url;
    } else {
      urlWarning = check.reason || 'Submitted URL was omitted because it is not on the official HTTPS allowlist.';
    }
  }

  const redactionApplied = cleanedNote !== sanitizePlainText(note, { max: 800 });

  return {
    isPublicView: false,
    submittedToServer: false,
    entryId: cleanedId,
    category,
    observedDate: cleanedDate,
    officialUrl: validatedUrl,
    urlWarning,
    redactionApplied,
    summaryText: [
      `Directory Entry: ${cleanedId}`,
      `Issue Category: ${category}`,
      `Observed Date: ${cleanedDate || 'not provided'}`,
      `Official HTTPS Reference: ${validatedUrl || 'none attached'}`,
      `Notes (redacted): ${cleanedNote || '(no details provided)'}`,
      'Privacy notice: Draft generated locally in browser memory only. Do not paste personal phone numbers, Aadhaar, addresses, or names of private individuals.',
    ].join('\n'),
  };
}
