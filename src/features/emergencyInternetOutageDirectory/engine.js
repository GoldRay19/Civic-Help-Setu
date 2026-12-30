/**
 * @file engine.js
 * @description Pure domain logic for Issue #8132: freshness evaluation,
 * conflicting operator update detection, strict non-assumption status rules for
 * alternative channels & public Wi-Fi points, filtering, offline contact card
 * generation, CWE-1236-safe CSV export, and credential-blocking correction drafts.
 */

import {
  CHANNEL_STATUS_STATES,
  CATALOG_VERSION,
  FRESHNESS_THRESHOLDS_DAYS,
  NOTICE_FRESHNESS_STATES,
  OUTAGE_TYPE_LABELS,
  WIFI_STATUS_STATES,
  isIsoDateOrTimestamp,
  parseIsoTimestampMs,
} from './schema.js';
import {
  detectSensitiveContent,
  escapeCsvCell,
  redactForLocalDraft,
  safeOfficialHttpsUrl,
  sanitizePlainText,
  toPublicSourceRecord,
} from './privacy.js';
import { NO_ASSUMPTION_WARNING, NON_AUTHORITY_DISCLAIMER } from './catalog.js';

const MS_PER_DAY = 86_400_000;

export function getAgeInDays(timestamp, referenceDate) {
  const refMs = parseIsoTimestampMs(referenceDate);
  const tsMs = parseIsoTimestampMs(timestamp);
  if (refMs === null || tsMs === null) return null;
  const diffDays = (refMs - tsMs) / MS_PER_DAY;
  return diffDays < 0 ? 0 : diffDays;
}

/**
 * Evaluates an outage notice's freshness without ever treating missing,
 * unreachable, superseded, or expired timestamps as current.
 */
export function evaluateNoticeFreshness(notice, referenceDate) {
  if (!notice || typeof notice !== 'object') {
    return { state: NOTICE_FRESHNESS_STATES.UNAVAILABLE, label: 'Unavailable', ageDays: null };
  }
  if (notice.supersededById) {
    return {
      state: NOTICE_FRESHNESS_STATES.SUPERSEDED,
      label: 'Superseded by newer notice',
      ageDays: getAgeInDays(notice.lastVerifiedAt, referenceDate),
    };
  }
  if (notice.sourceStatus === 'unavailable' || notice.reportedStatus === 'unavailable') {
    return {
      state: NOTICE_FRESHNESS_STATES.UNAVAILABLE,
      label: 'Source unavailable',
      ageDays: getAgeInDays(notice.lastVerifiedAt, referenceDate),
    };
  }
  const ageDays = getAgeInDays(notice.lastVerifiedAt, referenceDate);
  if (ageDays === null) {
    return {
      state: NOTICE_FRESHNESS_STATES.MISSING_TIMESTAMP,
      label: 'Missing verification timestamp — do not assume current',
      ageDays: null,
    };
  }
  const { agingAfterDays, staleAfterDays } = FRESHNESS_THRESHOLDS_DAYS.outage_notice;
  if (ageDays > staleAfterDays) {
    return {
      state: NOTICE_FRESHNESS_STATES.STALE,
      label: `Stale (${Math.floor(ageDays)}d since last check — confirm locally)`,
      ageDays,
    };
  }
  if (ageDays > agingAfterDays) {
    return {
      state: NOTICE_FRESHNESS_STATES.AGING,
      label: `Aging (${Math.floor(ageDays)}d old — re-check official source)`,
      ageDays,
    };
  }
  return {
    state: NOTICE_FRESHNESS_STATES.CURRENT,
    label: 'Recently verified timestamp',
    ageDays,
  };
}

export function evaluateSourceFreshness(source, referenceDate) {
  const categoryKey =
    source?.category && FRESHNESS_THRESHOLDS_DAYS[source.category]
      ? source.category
      : 'official_reference';
  if (!source || source.verificationStatus === 'unavailable') {
    return { state: 'unavailable', label: 'Unavailable — check directly with authority', ageDays: null };
  }
  if (source.verificationStatus === 'conflicting') {
    return {
      state: 'conflicting',
      label: 'Conflicting guidance — verify primary rule',
      ageDays: getAgeInDays(source.lastVerifiedAt, referenceDate),
    };
  }
  const ageDays = getAgeInDays(source.lastVerifiedAt, referenceDate);
  if (ageDays === null) {
    return { state: 'missing_timestamp', label: 'Missing last-verified date', ageDays: null };
  }
  const { agingAfterDays, staleAfterDays } = FRESHNESS_THRESHOLDS_DAYS[categoryKey];
  if (ageDays > staleAfterDays) {
    return { state: 'stale', label: `Stale (${Math.floor(ageDays)}d old)`, ageDays };
  }
  if (ageDays > agingAfterDays) {
    return { state: 'aging', label: `Aging (${Math.floor(ageDays)}d old)`, ageDays };
  }
  return { state: 'current', label: 'Verified within window', ageDays };
}

function classifyNoticePolarity(notice) {
  if (!notice) return 'unknown';
  if (notice.reportedStatus === 'restored_confirmed') return 'restored';
  if (
    notice.reportedStatus === 'active_confirmed' ||
    notice.reportedStatus === 'partial_disruption'
  ) {
    return 'disrupted';
  }
  return 'unknown';
}

/**
 * Detects conflicting operator or authority updates covering the same district
 * when one claims restored service while another reports ongoing disruption
 * (excluding superseded or unavailable records).
 */
export function detectOperatorConflicts(notices = []) {
  const groups = new Map();
  for (const notice of notices) {
    if (!notice || notice.supersededById || notice.sourceStatus === 'unavailable') continue;
    const key = `${notice.stateCode || 'ALL'}::${notice.districtId || 'ALL'}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(notice);
  }

  const conflicts = [];
  const conflictingNoticeIds = new Set();

  for (const [groupKey, groupNotices] of groups.entries()) {
    const restored = groupNotices.filter((n) => classifyNoticePolarity(n) === 'restored');
    const disrupted = groupNotices.filter((n) => classifyNoticePolarity(n) === 'disrupted');
    if (restored.length > 0 && disrupted.length > 0) {
      const involved = [...restored, ...disrupted];
      for (const n of involved) conflictingNoticeIds.add(n.id);
      conflicts.push({
        groupKey,
        stateCode: groupNotices[0].stateCode || 'ALL',
        districtId: groupNotices[0].districtId || 'ALL',
        jurisdiction: groupNotices[0].jurisdiction || 'Unknown district',
        restoredNotices: restored,
        disruptedNotices: disrupted,
        reason:
          'Conflicting operator/authority updates: at least one source reports service restored while another reports active or partial disruption for the same district.',
      });
    }
  }

  return { conflicts, conflictingNoticeIds };
}

/**
 * Alternative communication channels are NEVER reported as confirmed working
 * unless reportedStatus === 'confirmed' AND lastConfirmedAt is within threshold.
 */
export function evaluateAlternativeStatus(channel, referenceDate) {
  if (!channel || channel.reportedStatus === 'unavailable') {
    return {
      state: CHANNEL_STATUS_STATES.UNAVAILABLE,
      label: 'Unavailable — do not rely on this channel',
      isConfirmedWorking: false,
      ageDays: getAgeInDays(channel?.lastConfirmedAt, referenceDate),
    };
  }
  if (channel.reportedStatus === 'out_of_scope') {
    return {
      state: CHANNEL_STATUS_STATES.OUT_OF_SCOPE,
      label: 'Out of emergency scope',
      isConfirmedWorking: false,
      ageDays: getAgeInDays(channel.lastConfirmedAt, referenceDate),
    };
  }
  if (channel.reportedStatus !== 'confirmed') {
    return {
      state: CHANNEL_STATUS_STATES.UNCONFIRMED,
      label: 'Unconfirmed — do not assume working',
      isConfirmedWorking: false,
      ageDays: getAgeInDays(channel.lastConfirmedAt, referenceDate),
    };
  }
  const ageDays = getAgeInDays(channel.lastConfirmedAt, referenceDate);
  if (ageDays === null) {
    return {
      state: CHANNEL_STATUS_STATES.UNCONFIRMED,
      label: 'No confirmation timestamp — do not assume working',
      isConfirmedWorking: false,
      ageDays: null,
    };
  }
  const { agingAfterDays, staleAfterDays } = FRESHNESS_THRESHOLDS_DAYS.alternative_channel;
  if (ageDays > staleAfterDays) {
    return {
      state: CHANNEL_STATUS_STATES.STALE_CONFIRMATION,
      label: `Stale confirmation (${Math.floor(ageDays)}d ago) — verify locally`,
      isConfirmedWorking: false,
      ageDays,
    };
  }
  if (ageDays > agingAfterDays) {
    return {
      state: CHANNEL_STATUS_STATES.AGING_RECONFIRM,
      label: `Older confirmation (${Math.floor(ageDays)}d ago) — re-verify`,
      isConfirmedWorking: false,
      ageDays,
    };
  }
  return {
    state: CHANNEL_STATUS_STATES.CONFIRMED_CURRENT,
    label: 'Recently confirmed by source',
    isConfirmedWorking: true,
    ageDays,
  };
}

/**
 * Public Wi-Fi points are ONLY eligible if publishedByAuthority === true.
 * Directory registry pointers and stale/undated entries NEVER imply live access.
 */
export function evaluateWifiPointStatus(point, referenceDate) {
  if (!point || point.publishedByAuthority !== true) {
    return {
      state: WIFI_STATUS_STATES.REJECTED_UNVERIFIED,
      label: 'Excluded — not published by an official authority',
      isConfirmedWorking: false,
      ageDays: null,
    };
  }
  if (point.reportedStatus === 'unavailable' || point.isDirectoryPointerOnly) {
    return {
      state: WIFI_STATUS_STATES.UNAVAILABLE,
      label: point.isDirectoryPointerOnly
        ? 'Directory pointer only — live hotspot status unavailable'
        : 'Unavailable — do not travel assuming Wi-Fi works',
      isConfirmedWorking: false,
      ageDays: getAgeInDays(point.lastConfirmedAt, referenceDate),
    };
  }
  if (point.reportedStatus !== 'confirmed') {
    return {
      state: WIFI_STATUS_STATES.UNCONFIRMED,
      label: 'Unconfirmed — do not assume functioning',
      isConfirmedWorking: false,
      ageDays: getAgeInDays(point.lastConfirmedAt, referenceDate),
    };
  }
  const ageDays = getAgeInDays(point.lastConfirmedAt, referenceDate);
  if (ageDays === null) {
    return {
      state: WIFI_STATUS_STATES.UNCONFIRMED,
      label: 'Missing confirmation timestamp — do not assume functioning',
      isConfirmedWorking: false,
      ageDays: null,
    };
  }
  const { agingAfterDays, staleAfterDays } = FRESHNESS_THRESHOLDS_DAYS.public_wifi_point;
  if (ageDays > staleAfterDays) {
    return {
      state: WIFI_STATUS_STATES.STALE_CONFIRMATION,
      label: `Stale confirmation (${Math.floor(ageDays)}d ago) — do not assume active`,
      isConfirmedWorking: false,
      ageDays,
    };
  }
  if (ageDays > agingAfterDays) {
    return {
      state: WIFI_STATUS_STATES.AGING_RECONFIRM,
      label: `Older confirmation (${Math.floor(ageDays)}d ago) — re-verify before travel`,
      isConfirmedWorking: false,
      ageDays,
    };
  }
  return {
    state: WIFI_STATUS_STATES.CONFIRMED_ACTIVE_RECENT,
    label: point.isSyntheticExample
      ? 'Recently confirmed (ILLUSTRATIVE SAMPLE ONLY)'
      : 'Recently confirmed by authority',
    isConfirmedWorking: !point.isSyntheticExample,
    ageDays,
  };
}

function matchesLocation(item, stateCode, districtId) {
  const itemState = item?.stateCode || 'ALL';
  const itemDistrict = item?.districtId || 'ALL';
  if (stateCode && stateCode !== 'ALL' && itemState !== 'ALL' && itemState !== stateCode) {
    return false;
  }
  if (districtId && districtId !== 'ALL' && itemDistrict !== 'ALL' && itemDistrict !== districtId) {
    return false;
  }
  return true;
}

function matchesQuery(item, query) {
  if (!query) return true;
  const hay = [
    item.headline,
    item.name,
    item.summary,
    item.jurisdiction,
    item.authority,
    item.operatorName,
    item.locationLabel,
    item.channelType,
    item.outageType ? OUTAGE_TYPE_LABELS[item.outageType] : '',
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(query);
}

/**
 * Resolves the filtered directory view combining official references and
 * (only when explicitly enabled) illustrative sample scenarios.
 */
export function resolveDirectoryView(dataset, filters = {}, referenceDate) {
  const stateCode = filters.stateCode || 'ALL';
  const districtId = filters.districtId || 'ALL';
  const freshnessFilter = filters.freshnessFilter || 'all';
  const onlyConflicts = Boolean(filters.onlyConflicts);
  const includeExamples = Boolean(filters.includeExamples);
  const query = sanitizePlainText(filters.query || '', { max: 120, multiline: false }).toLowerCase();

  const rawNotices = [
    ...(dataset.outageNotices || []),
    ...(includeExamples ? dataset.illustrativeNotices || [] : []),
  ];
  const { conflicts, conflictingNoticeIds } = detectOperatorConflicts(rawNotices);

  const enrichedNotices = rawNotices
    .map((notice) => {
      const freshness = evaluateNoticeFreshness(notice, referenceDate);
      const hasConflict = conflictingNoticeIds.has(notice.id);
      return {
        ...notice,
        freshness,
        hasConflict,
        verifiedUrl: notice.sourceUrl ? safeOfficialHttpsUrl(notice.sourceUrl) : '',
      };
    })
    .filter((notice) => {
      if (!matchesLocation(notice, stateCode, districtId)) return false;
      if (onlyConflicts && !notice.hasConflict) return false;
      if (freshnessFilter !== 'all' && notice.freshness.state !== freshnessFilter) return false;
      return matchesQuery(notice, query);
    });

  const scopedConflicts = conflicts.filter((conflict) => {
    if (stateCode !== 'ALL' && conflict.stateCode !== 'ALL' && conflict.stateCode !== stateCode) {
      return false;
    }
    if (districtId !== 'ALL' && conflict.districtId !== 'ALL' && conflict.districtId !== districtId) {
      return false;
    }
    return true;
  });

  const rawChannels = [
    ...(dataset.alternativeChannels || []),
    ...(includeExamples ? dataset.illustrativeAlternatives || [] : []),
  ];
  const alternativeChannels = rawChannels
    .map((channel) => ({
      ...channel,
      statusInfo: evaluateAlternativeStatus(channel, referenceDate),
      verifiedUrl: channel.sourceUrl ? safeOfficialHttpsUrl(channel.sourceUrl) : '',
    }))
    .filter((channel) => matchesLocation(channel, stateCode, districtId) && matchesQuery(channel, query));

  const rawWifi = [
    ...(dataset.wifiPoints || []),
    ...(includeExamples ? dataset.illustrativeWifiPoints || [] : []),
  ];
  const wifiPoints = rawWifi
    .map((point) => ({
      ...point,
      statusInfo: evaluateWifiPointStatus(point, referenceDate),
      verifiedUrl: point.sourceUrl ? safeOfficialHttpsUrl(point.sourceUrl) : '',
    }))
    .filter((point) => matchesLocation(point, stateCode, districtId) && matchesQuery(point, query));

  const officialSources = (dataset.officialSources || []).map((src) => ({
    ...src,
    freshness: evaluateSourceFreshness(src, referenceDate),
    verifiedUrl: src.sourceUrl ? safeOfficialHttpsUrl(src.sourceUrl) : '',
  }));

  const availableDistricts = includeExamples
    ? (dataset.illustrativeDistricts || []).filter(
        (d) => stateCode === 'ALL' || d.stateCode === stateCode
      )
    : [];

  const staleNoticeCount = enrichedNotices.filter(
    (n) => n.freshness.state === NOTICE_FRESHNESS_STATES.STALE
  ).length;
  const unavailableNoticeCount = enrichedNotices.filter(
    (n) => n.freshness.state === NOTICE_FRESHNESS_STATES.UNAVAILABLE
  ).length;

  return {
    notices: enrichedNotices,
    conflicts: scopedConflicts,
    alternativeChannels,
    wifiPoints,
    officialSources,
    availableDistricts,
    metrics: {
      noticeCount: enrichedNotices.length,
      conflictGroupCount: scopedConflicts.length,
      staleNoticeCount,
      unavailableNoticeCount,
      confirmedChannelCount: alternativeChannels.filter((c) => c.statusInfo.isConfirmedWorking).length,
      verifiedWifiCount: wifiPoints.filter(
        (w) => w.statusInfo.state !== WIFI_STATUS_STATES.REJECTED_UNVERIFIED
      ).length,
    },
  };
}

/**
 * Generates a plain-text, low-bandwidth offline contact card containing zero
 * credentials, zero private communications, explicit timestamps, and official URLs.
 */
export function buildOfflineContactCard({
  stateProfile,
  districtLabel = 'All districts (confirm locally)',
  alternativeChannels = [],
  wifiPoints = [],
  referenceDate,
  includeExamples = false,
}) {
  const safeStateName = stateProfile ? sanitizePlainText(stateProfile.name, { max: 100, multiline: false }) : 'All India';
  const safeDistrict = sanitizePlainText(districtLabel, { max: 140, multiline: false });
  const sdmaUrl = stateProfile?.sourceUrl ? safeOfficialHttpsUrl(stateProfile.sourceUrl) : '';

  const lines = [
    '==================================================',
    'OFFLINE EMERGENCY COMMUNICATION CARD',
    'Civic Help Setu (Independent Directory — Not Gov)',
    '==================================================',
    `Jurisdiction: ${safeStateName} — ${safeDistrict}`,
    `Card generated (reference date): ${sanitizePlainText(referenceDate || '', { max: 40, multiline: false })}`,
    `Catalog version: ${CATALOG_VERSION}`,
    `Includes illustrative samples: ${includeExamples ? 'YES (DO NOT rely on sample rows)' : 'No (Official references only)'}`,
    '',
    'IMPORTANT SAFETY BOUNDARY:',
    `- ${NON_AUTHORITY_DISCLAIMER}`,
    `- ${NO_ASSUMPTION_WARNING}`,
    '- Do NOT write passwords, Wi-Fi keys, OTPs, SIM PIN/PUK, or private messages on this card.',
    '',
    'PRIORITY OFFICIAL CONTACTS (verify signal/availability locally):',
    '- Emergency (Police/Fire/Medical): 112 | https://112.gov.in/',
    '- State Disaster Control Room (SEOC): 1070 | https://ndma.gov.in/',
    '- District Disaster Control Room (DEOC): 1077 (add local STD code if needed)',
    '- Radio bulletins (no internet needed): Akashvani MW/SW/FM | https://newsonair.gov.in/',
    '- Geo-targeted disaster alerts (when online/tower active): https://sachet.ndma.gov.in/',
    '- Telecom disaster guidance & ICR: https://www.dot.gov.in/',
  ];

  if (stateProfile && stateProfile.code !== 'ALL') {
    lines.push(
      `- State SDMA (${stateProfile.code}): ${sanitizePlainText(stateProfile.sdmaName, { max: 140, multiline: false })}${sdmaUrl ? ` | ${sdmaUrl}` : ''}`
    );
  }

  lines.push('', 'ALTERNATIVE CHANNEL STATUS SNAPSHOT:');
  if (alternativeChannels.length === 0) {
    lines.push('- No alternative channels listed for this filter.');
  } else {
    for (const channel of alternativeChannels) {
      if (channel.isSyntheticExample) continue;
      const statusLabel = channel.statusInfo?.label || 'Unconfirmed — do not assume working';
      const verifiedUrl = channel.verifiedUrl || safeOfficialHttpsUrl(channel.sourceUrl);
      lines.push(
        `- ${sanitizePlainText(channel.name, { max: 120, multiline: false })}: ${sanitizePlainText(channel.contactValue, { max: 120, multiline: false })} | Status: ${statusLabel}${verifiedUrl ? ` | ${verifiedUrl}` : ''}`
      );
    }
  }

  lines.push('', 'PUBLIC WI-FI / INFO POINTS:');
  const officialWifi = wifiPoints.filter(
    (p) => !p.isSyntheticExample && p.publishedByAuthority === true
  );
  if (officialWifi.length === 0) {
    lines.push('- No district emergency Wi-Fi hotspot confirmed live. Registry pointer: https://pmwani.cdot.in/');
  } else {
    for (const point of officialWifi) {
      lines.push(
        `- ${sanitizePlainText(point.name, { max: 120, multiline: false })} | Status: ${point.statusInfo?.label || 'Unconfirmed'} | ${point.verifiedUrl || 'No direct site URL'}`
      );
    }
  }

  lines.push(
    '',
    'CHECKLIST WHEN SIGNAL IS LOST:',
    '1. Keep "Automatic Network Selection" ON in phone settings in case DoT activates Intra-Circle Roaming.',
    '2. Try a battery-powered AM/FM radio tuned to local Akashvani stations for official updates.',
    '3. Keep device battery low-power mode ON; save SMS/voice for urgent needs only.',
    '4. Check physical notice boards at your District Collectorate / SDM / Gram Panchayat office.',
    '5. Record outage start/end times and operator notices privately (without OTPs or passwords).',
    '=================================================='
  );

  return lines.join('\n');
}

/**
 * Exports ONLY public official source records as CSV with CWE-1236 formula neutralization.
 */
export function exportPublicSourcesCsv(officialSources = []) {
  const header = [
    'id',
    'title',
    'authority',
    'jurisdiction',
    'sourceUrl',
    'publishedAt',
    'lastVerifiedAt',
    'status',
    'dataKind',
  ].map(escapeCsvCell).join(',');

  const rows = [];
  for (const src of officialSources) {
    const safeRow = toPublicSourceRecord({
      id: src.id,
      title: src.title,
      authority: src.authority,
      jurisdiction: src.jurisdiction,
      sourceUrl: src.sourceUrl,
      publishedAt: src.publishedAt,
      lastVerifiedAt: src.lastVerifiedAt,
      status: src.freshness?.state || src.verificationStatus || '',
      dataKind: src.dataKind,
      isPublicView: true,
      isUserSubmitted: false,
    });
    rows.push(
      [
        safeRow.id,
        safeRow.title,
        safeRow.authority,
        safeRow.jurisdiction,
        safeRow.sourceUrl,
        safeRow.publishedAt,
        safeRow.lastVerifiedAt,
        safeRow.status,
        safeRow.dataKind,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return [header, ...rows].join('\n');
}

/**
 * Validates and builds a local-only, redacted source-issue draft.
 * Explicitly rejects account credentials, OTPs, SIM PIN/PUK, private messages,
 * and non-allowlisted or non-HTTPS source URLs. Never transmits to any server.
 */
export function validateCorrectionDraft(input = {}) {
  const errors = {};
  const sourceId = sanitizePlainText(input.sourceId || '', { max: 120, multiline: false });
  const issueType = sanitizePlainText(input.issueType || '', { max: 80, multiline: false });
  const observedDate = sanitizePlainText(input.observedDate || '', { max: 40, multiline: false });
  const proposedOfficialUrl = sanitizePlainText(input.proposedOfficialUrl || '', {
    max: 500,
    multiline: false,
  });
  const rawDescription = typeof input.description === 'string' ? input.description : '';
  const description = sanitizePlainText(rawDescription, { max: 1200, multiline: true });

  if (!sourceId) errors.sourceId = 'Choose the source or entry that needs review.';
  if (!issueType) errors.issueType = 'Select an issue category.';
  if (observedDate && !isIsoDateOrTimestamp(observedDate)) {
    errors.observedDate = 'Use a valid date (YYYY-MM-DD).';
  }

  let cleanUrl = '';
  if (proposedOfficialUrl) {
    cleanUrl = safeOfficialHttpsUrl(proposedOfficialUrl);
    if (!cleanUrl) {
      errors.proposedOfficialUrl =
        'Enter an HTTPS URL on an allowlisted official government/authority domain only.';
    }
  }

  const sensitivityCheck = detectSensitiveContent(rawDescription);
  if (sensitivityCheck.hasSensitive) {
    const labels = sensitivityCheck.findings.map((f) => f.label).join(', ');
    errors.description = `Blocked sensitive content (${labels}). Do not submit passwords, OTPs, PIN/PUK, private messages, or personal IDs.`;
  } else if (description.length < 10) {
    errors.description = 'Describe what looks outdated, conflicting, or unavailable (at least 10 characters).';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, draft: null };
  }

  const safeSummary = redactForLocalDraft(description, 1200);
  const draft = {
    isPublicView: false,
    isUserSubmitted: true,
    issueNumber: 8132,
    sourceId,
    issueType,
    observedDate: observedDate || 'Not specified',
    proposedOfficialUrl: cleanUrl || 'None supplied',
    summary: safeSummary,
    notice:
      'Local redacted draft only. Civic Help Setu did NOT send this to any server. Review carefully before pasting into a public issue tracker.',
  };

  return { valid: true, errors: {}, draft };
}
