/**
 * @file engine.js
 * @description Pure logic engine for freshness evaluation, advisory deduplication,
 * stale-alert detection, missing-district-contact detection, jurisdiction-aware lookup,
 * safety auditing, and offline contact card export for Issue #8091.
 */

import {
  CATALOG_METADATA,
  EVACUATION_INSTRUCTIONS,
  GENERAL_PREPAREDNESS_GUIDES,
  NATIONAL_EMERGENCY_CONTACTS,
  PUBLIC_HOSPITAL_DIRECTORIES,
  RELIEF_AND_ALERT_SOURCES,
  RELIEF_SUPPORT_STEPS,
  STATE_JURISDICTIONS,
} from './catalog.js';
import {
  detectFirefightingOrEntryHazard,
  detectOperationalResponderInfo,
  inspectAndRedactPersonalData,
  neutralizeFormulaPrefix,
  safeContactTelHref,
  validateOfficialUrl,
  validatePublicAdvisoryRecord,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  diffCalendarDays,
  parseTimestampDate,
  validateDirectorySelection,
} from './schema.js';

const STATE_CODE_SET = new Set(STATE_JURISDICTIONS.map((s) => s.code));

const VERIFICATION_PRIORITY = Object.freeze({
  verified: 4,
  partial: 3,
  stale: 2,
  expired: 1,
  unavailable: 0,
  unverified: 0,
});

/**
 * Evaluates record freshness honestly relative to `referenceDate`.
 *
 * @param {object} record
 * @param {string} sourceType
 * @param {string} referenceDate YYYY-MM-DD
 * @returns {{ status: 'fresh'|'aging'|'stale'|'expired'|'unverified', ageDays: number|null, isStale: boolean, isExpired: boolean, reason: string }}
 */
export function evaluateFreshness(record, sourceType = 'authority_portal', referenceDate = DEFAULT_REFERENCE_DATE) {
  const ref = parseTimestampDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const thresholds = FRESHNESS_THRESHOLDS_DAYS[sourceType] || FRESHNESS_THRESHOLDS_DAYS.authority_portal;

  // Explicit expiry timestamp takes precedence when valid and already passed.
  if (record?.expiresAt) {
    const expiryDiff = diffCalendarDays(record.expiresAt, ref);
    if (expiryDiff !== null && expiryDiff > 0) {
      return {
        status: 'expired',
        ageDays: diffCalendarDays(record.lastVerifiedDate || record.updatedAt || record.issuedAt || '', ref),
        isStale: true,
        isExpired: true,
        reason: `Expired ${expiryDiff} day${expiryDiff === 1 ? '' : 's'} ago (${record.expiresAt}).`,
      };
    }
    const expiryDate = parseTimestampDate(record.expiresAt);
    const refDate = parseTimestampDate(ref);
    if (
      expiryDate &&
      refDate &&
      String(record.expiresAt).includes('T') &&
      String(ref).includes('T') &&
      refDate.getTime() > expiryDate.getTime()
    ) {
      return {
        status: 'expired',
        ageDays: diffCalendarDays(record.lastVerifiedDate || record.updatedAt || record.issuedAt || '', ref),
        isStale: true,
        isExpired: true,
        reason: `Expired at ${record.expiresAt}.`,
      };
    }
  }

  const stamp = record?.lastVerifiedDate || record?.updatedAt || record?.issuedAt || '';
  if (!stamp || !parseTimestampDate(stamp)) {
    return {
      status: 'unverified',
      ageDays: null,
      isStale: true,
      isExpired: false,
      reason: 'Verification date is missing or invalid.',
    };
  }

  const ageDays = diffCalendarDays(stamp, ref);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'unverified',
      ageDays,
      isStale: true,
      isExpired: false,
      reason: 'Source date is in the future relative to the reference date and needs verification.',
    };
  }

  if (ageDays >= thresholds.expiredDays) {
    return {
      status: 'expired',
      ageDays,
      isStale: true,
      isExpired: true,
      reason: `Last verified ${ageDays} days ago (exceeds ${thresholds.expiredDays}-day expiry threshold).`,
    };
  }
  if (ageDays >= thresholds.staleDays) {
    return {
      status: 'stale',
      ageDays,
      isStale: true,
      isExpired: false,
      reason: `Last verified ${ageDays} days ago (exceeds ${thresholds.staleDays}-day freshness window).`,
    };
  }
  if (ageDays >= thresholds.agingDays) {
    return {
      status: 'aging',
      ageDays,
      isStale: false,
      isExpired: false,
      reason: `Last verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago; re-check official portal for updates.`,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    isStale: false,
    isExpired: false,
    reason: ageDays === 0 ? 'Verified today.' : `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago.`,
  };
}

function normalizeTitleKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function advisoryTimestampScore(advisory) {
  const updated = parseTimestampDate(advisory.updatedAt || advisory.issuedAt);
  const verified = parseTimestampDate(advisory.lastVerifiedDate || '');
  return {
    updatedMs: updated ? updated.getTime() : 0,
    verifiedMs: verified ? verified.getTime() : 0,
    priority: VERIFICATION_PRIORITY[advisory.verificationStatus] ?? 0,
  };
}

function compareAdvisoryPreference(candidate, existing) {
  const a = advisoryTimestampScore(candidate);
  const b = advisoryTimestampScore(existing);
  if (a.updatedMs !== b.updatedMs) return a.updatedMs > b.updatedMs;
  if (a.verifiedMs !== b.verifiedMs) return a.verifiedMs > b.verifiedMs;
  return a.priority > b.priority;
}

/**
 * Builds canonical deduplication keys so duplicate notices sharing either a notice ID
 * OR identical (state, district, source host, normalized title, issued date) collapse cleanly.
 */
function getAdvisoryKeys(advisory) {
  const noticeIdKey = advisory.noticeId ? `id:${advisory.noticeId.toLowerCase().trim()}` : '';
  const datePart = String(advisory.issuedAt || '').slice(0, 10);
  const fingerprintKey = [
    'fp',
    advisory.stateCode || 'OTHER',
    advisory.districtId || 'state',
    advisory.sourceHost || 'unknown',
    normalizeTitleKey(advisory.title),
    datePart,
  ].join('|');
  return { noticeIdKey, fingerprintKey };
}

/**
 * Validates and deduplicates official advisories.
 * Never publishes records blocked by safety, provenance, or allowlist checks.
 *
 * @param {Array<object>} rawAdvisories
 * @returns {{ uniqueAdvisories: object[], duplicateCount: number, collapsedDuplicates: object[], blockedCount: number, blocked: object[] }}
 */
export function deduplicateAdvisories(rawAdvisories = []) {
  const list = Array.isArray(rawAdvisories) ? rawAdvisories : [];
  const blocked = [];
  const kept = [];
  const keyToIndex = new Map();
  const collapsedDuplicates = [];

  for (const raw of list) {
    const check = validatePublicAdvisoryRecord(raw);
    if (!check.allowed || !check.sanitized) {
      blocked.push({
        id: raw && typeof raw === 'object' ? String(raw.id || raw.title || 'unnamed') : 'invalid',
        blocks: check.blocks,
      });
      continue;
    }

    const item = check.sanitized;
    const { noticeIdKey, fingerprintKey } = getAdvisoryKeys(item);

    let existingIdx = -1;
    let matchReason = '';
    if (noticeIdKey && keyToIndex.has(noticeIdKey)) {
      existingIdx = keyToIndex.get(noticeIdKey);
      matchReason = 'noticeId';
    } else if (keyToIndex.has(fingerprintKey)) {
      existingIdx = keyToIndex.get(fingerprintKey);
      matchReason = 'title+jurisdiction+source+date';
    }

    if (existingIdx === -1) {
      const nextIdx = kept.length;
      kept.push(item);
      if (noticeIdKey) keyToIndex.set(noticeIdKey, nextIdx);
      keyToIndex.set(fingerprintKey, nextIdx);
    } else {
      const existing = kept[existingIdx];
      if (compareAdvisoryPreference(item, existing)) {
        collapsedDuplicates.push({
          droppedId: existing.id || existing.noticeId,
          keptId: item.id || item.noticeId,
          matchReason,
          title: item.title,
        });
        kept[existingIdx] = item;
        // Register the replacement's keys as well.
        const newKeys = getAdvisoryKeys(item);
        if (newKeys.noticeIdKey) keyToIndex.set(newKeys.noticeIdKey, existingIdx);
        keyToIndex.set(newKeys.fingerprintKey, existingIdx);
      } else {
        collapsedDuplicates.push({
          droppedId: item.id || item.noticeId,
          keptId: existing.id || existing.noticeId,
          matchReason,
          title: item.title,
        });
      }
    }
  }

  // Sort newest issuedAt first for consistent emergency visibility.
  kept.sort((a, b) => advisoryTimestampScore(b).updatedMs - advisoryTimestampScore(a).updatedMs);

  return {
    uniqueAdvisories: kept,
    duplicateCount: collapsedDuplicates.length,
    collapsedDuplicates,
    blockedCount: blocked.length,
    blocked,
  };
}

/**
 * Full advisory processing pipeline: validate, deduplicate, filter by jurisdiction,
 * classify freshness, and flag stale/expired notices.
 *
 * @param {Array<object>} rawAdvisories
 * @param {{ stateCode?: string, districtId?: string, referenceDate?: string }} options
 */
export function processAdvisories(rawAdvisories = [], options = {}) {
  const { stateCode = 'ALL', districtId = '', referenceDate = DEFAULT_REFERENCE_DATE } = options;
  const dedup = deduplicateAdvisories(rawAdvisories);

  const scoped = dedup.uniqueAdvisories.filter((adv) => {
    if (!stateCode || stateCode === 'ALL') return true;
    if (adv.stateCode === 'ALL') return true;
    if (adv.stateCode !== stateCode) return false;
    if (districtId && adv.districtId && adv.districtId !== districtId) return false;
    return true;
  });

  const annotated = scoped.map((adv) => ({
    ...adv,
    freshness: evaluateFreshness(adv, 'incident_advisory', referenceDate),
  }));

  const activeAdvisories = annotated.filter((a) => !a.freshness.isStale && !a.freshness.isExpired);
  const staleAdvisories = annotated.filter((a) => a.freshness.status === 'stale' || a.freshness.status === 'unverified');
  const expiredAdvisories = annotated.filter((a) => a.freshness.status === 'expired');

  return {
    advisories: annotated,
    activeAdvisories,
    staleAdvisories,
    expiredAdvisories,
    hasStaleAlerts: staleAdvisories.length > 0 || expiredAdvisories.length > 0,
    duplicateCount: dedup.duplicateCount,
    collapsedDuplicates: dedup.collapsedDuplicates,
    blockedCount: dedup.blockedCount,
    blocked: dedup.blocked,
  };
}

function annotateSource(entry, sourceType, referenceDate) {
  const urlCheck = entry.sourceUrl ? validateOfficialUrl(entry.sourceUrl) : { valid: false, normalizedUrl: '', reason: 'URL not available in offline catalog.' };
  const isUnavailable = entry.verificationStatus === 'unavailable' || !entry.sourceUrl || !urlCheck.valid;
  const freshness = isUnavailable
    ? { status: 'unverified', ageDays: null, isStale: false, isExpired: false, reason: urlCheck.reason || 'Official portal URL unavailable.' }
    : evaluateFreshness(entry, sourceType, referenceDate);

  return {
    ...entry,
    clickableUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
    urlValid: urlCheck.valid,
    urlReason: urlCheck.valid ? '' : urlCheck.reason,
    telHref: entry.number ? safeContactTelHref(entry.number) : '',
    isUnavailable,
    freshness,
  };
}

/**
 * Resolves verified directory entries, hospital directories, relief links, missing-district
 * fallbacks, unavailable sources, and stale-data flags for the selected jurisdiction.
 *
 * @param {{ stateCode?: string, districtId?: string, referenceDate?: string }} input
 */
export function resolveJurisdictionDirectory(input = {}) {
  const referenceDate = parseTimestampDate(input.referenceDate) ? input.referenceDate : DEFAULT_REFERENCE_DATE;
  const selection = validateDirectorySelection(input, STATE_CODE_SET);

  const selectedState =
    selection.stateCode === 'ALL'
      ? null
      : STATE_JURISDICTIONS.find((s) => s.code === selection.stateCode) ||
        STATE_JURISDICTIONS.find((s) => s.code === 'OTHER');

  const districts = selectedState ? selectedState.districts : [];
  const selectedDistrict =
    selectedState && selection.districtId
      ? districts.find((d) => d.id === selection.districtId) || null
      : null;

  const nationalContacts = NATIONAL_EMERGENCY_CONTACTS.map((c) =>
    annotateSource(c, 'emergency_contact', referenceDate)
  );
  const hospitalDirectories = PUBLIC_HOSPITAL_DIRECTORIES.map((h) =>
    annotateSource(h, 'hospital_directory', referenceDate)
  );
  const reliefAndAlerts = RELIEF_AND_ALERT_SOURCES.map((r) =>
    annotateSource(r, r.sourceType || 'relief_portal', referenceDate)
  );

  const stateFirePortal = selectedState
    ? annotateSource(
        {
          id: `state-fire-${selectedState.code.toLowerCase()}`,
          title: selectedState.fireAuthority,
          jurisdiction: selectedState.name,
          issuingAuthority: selectedState.fireAuthority,
          sourceUrl: selectedState.firePortalUrl,
          lastVerifiedDate: selectedState.fireLastVerifiedDate,
          verificationStatus: selectedState.firePortalStatus,
          uncertaintyNote: selectedState.fireNote,
          sourceType: 'authority_portal',
        },
        'authority_portal',
        referenceDate
      )
    : null;

  const stateReliefPortal = selectedState
    ? annotateSource(
        {
          id: `state-relief-${selectedState.code.toLowerCase()}`,
          title: selectedState.reliefAuthority,
          jurisdiction: selectedState.name,
          issuingAuthority: selectedState.reliefAuthority,
          sourceUrl: selectedState.reliefPortalUrl,
          lastVerifiedDate: selectedState.reliefLastVerifiedDate,
          verificationStatus: selectedState.reliefPortalStatus,
          uncertaintyNote: selectedState.reliefNote,
          sourceType: 'relief_portal',
        },
        'relief_portal',
        referenceDate
      )
    : null;

  const unavailableSources = [];
  if (stateFirePortal && stateFirePortal.isUnavailable) unavailableSources.push(stateFirePortal);
  if (stateReliefPortal && stateReliefPortal.isUnavailable) unavailableSources.push(stateReliefPortal);

  // Detect missing district-level direct contacts transparently without inventing any.
  const isMissingFireContact = selectedDistrict
    ? !selectedDistrict.directFireContact
    : Boolean(selectedState);
  const isMissingDeocContact = selectedDistrict
    ? !selectedDistrict.directDeocContact
    : Boolean(selectedState);
  const isMissingHospitalListing = selectedDistrict
    ? !selectedDistrict.localHospitalNote
    : true;

  const missingDistrictContacts = {
    hasSelection: Boolean(selectedDistrict),
    isMissingFireContact,
    isMissingDeocContact,
    isMissingHospitalListing,
    anyMissing: Boolean(selectedDistrict) && (isMissingFireContact || isMissingDeocContact || isMissingHospitalListing),
    statusNote: selectedDistrict
      ? selectedDistrict.statusNote
      : selectedState
        ? 'Select a district to check local contact coverage. Where district numbers are missing, use 112, 101, 108, or 1077.'
        : 'National directory view. Choose a State/UT and District to inspect state portals and missing-contact status.',
    fallbackHelplines: ['112', '101', '108', '1077'],
  };

  const allSources = [
    ...nationalContacts,
    ...(stateFirePortal ? [stateFirePortal] : []),
    ...(stateReliefPortal ? [stateReliefPortal] : []),
    ...hospitalDirectories,
    ...reliefAndAlerts,
  ];

  const staleSourceCount = allSources.filter(
    (s) => !s.isUnavailable && (s.freshness.isStale || s.freshness.isExpired)
  ).length;

  return {
    catalogMeta: CATALOG_METADATA,
    referenceDate,
    selection,
    selectionErrors: selection.errors,
    selectedState,
    districts,
    selectedDistrict,
    nationalContacts,
    stateFirePortal,
    stateReliefPortal,
    hospitalDirectories,
    reliefAndAlerts,
    evacuationInstructions: EVACUATION_INSTRUCTIONS,
    preparednessGuides: GENERAL_PREPAREDNESS_GUIDES,
    reliefSupportSteps: RELIEF_SUPPORT_STEPS,
    missingDistrictContacts,
    unavailableSources,
    hasUnavailableSources: unavailableSources.length > 0,
    staleSourceCount,
    hasStaleSources: staleSourceCount > 0,
    allSources,
  };
}

/**
 * Audits arbitrary candidate text + optional URL locally (never stored or transmitted)
 * to explain why unverified, operational, or hazardous content is blocked.
 *
 * @param {{ title?: string, text?: string, sourceUrl?: string, isOfficialVerified?: boolean }} input
 */
export function auditSafetyOfContent(input = {}) {
  const combined = `${input.title || ''}\n${input.text || ''}`;
  const urlCheck = input.sourceUrl ? validateOfficialUrl(input.sourceUrl) : { valid: false, reason: 'No official source URL provided.' };
  const operationalFindings = detectOperationalResponderInfo(combined);
  const hazardFindings = detectFirefightingOrEntryHazard(combined);
  const piiCheck = inspectAndRedactPersonalData(combined);

  const issues = [];
  if (!input.isOfficialVerified) {
    issues.push('Marked unverified — unconfirmed incident details cannot be published.');
  }
  if (!urlCheck.valid) {
    issues.push(`Source URL rejected: ${urlCheck.reason}`);
  }
  for (const op of operationalFindings) {
    issues.push(`Operational responder info blocked: ${op}.`);
  }
  for (const h of hazardFindings) {
    issues.push(`Unsafe instruction blocked: ${h.label}.`);
  }
  if (piiCheck.hasPersonalData) {
    issues.push(`Personal data detected and would be redacted: ${piiCheck.reasons.join('; ')}.`);
  }

  return {
    safeToPublish: issues.length === 0,
    issues,
    redactedPreview: piiCheck.redactedText,
    normalizedUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
  };
}

/**
 * Generates a lightweight, plain-text, offline-printable contact card.
 * Contains only verified public information — zero PII or operational details.
 *
 * @param {ReturnType<typeof resolveJurisdictionDirectory>} resolved
 * @param {object} copy Localized copy object from translations.js
 * @returns {string}
 */
export function buildOfflineContactCardText(resolved, copy) {
  const scopeLabel = resolved.selectedDistrict
    ? `${resolved.selectedDistrict.name}, ${resolved.selectedState?.name || ''}`
    : resolved.selectedState
      ? resolved.selectedState.name
      : 'National (All India)';

  const lines = [
    'CIVIC HELP SETU — OFFLINE FIRE EMERGENCY CONTACT CARD',
    '=====================================================',
    `Jurisdiction: ${scopeLabel}`,
    `Catalog version: ${resolved.catalogMeta.version}`,
    `Reference date: ${resolved.referenceDate}`,
    `Live feed status: NOT connected (static verified directory)`,
    '',
    'IMPORTANT SAFETY NOTICE:',
    copy.emergencyBannerTitle,
    copy.emergencyBannerBody,
    '',
    'NATIONAL EMERGENCY HELPLINES (24x7):',
    ...resolved.nationalContacts.map(
      (c) => `- ${c.number} : ${c.label} (${c.jurisdiction}) [Verified: ${c.lastVerifiedDate}]`
    ),
    '',
    'STATE / UT OFFICIAL PORTALS:',
  ];

  if (resolved.stateFirePortal) {
    lines.push(
      `- Fire Service: ${resolved.stateFirePortal.title} | ${
        resolved.stateFirePortal.clickableUrl || 'URL UNAVAILABLE — use 112 / 101 / india.gov.in'
      } [Verified: ${resolved.stateFirePortal.lastVerifiedDate || 'Unverified'}]`
    );
  } else {
    lines.push('- Select a State/UT in the online guide to list its official portal URL.');
  }

  if (resolved.stateReliefPortal) {
    lines.push(
      `- Disaster Relief: ${resolved.stateReliefPortal.title} | ${
        resolved.stateReliefPortal.clickableUrl || 'URL UNAVAILABLE — use 1077 / india.gov.in'
      } [Verified: ${resolved.stateReliefPortal.lastVerifiedDate || 'Unverified'}]`
    );
  }

  lines.push('', 'DISTRICT CONTACT STATUS:');
  if (resolved.missingDistrictContacts.anyMissing) {
    lines.push(`- WARNING: ${copy.missingDistrictTitle}`);
    lines.push(`- ${resolved.missingDistrictContacts.statusNote}`);
  } else {
    lines.push(`- ${resolved.missingDistrictContacts.statusNote}`);
  }

  lines.push('', `${copy.summaryHeading.toUpperCase()}:`);
  copy.summaryBullets.forEach((b, idx) => lines.push(`${idx + 1}. ${b}`));

  lines.push('', `${copy.doNotTitle.toUpperCase()}:`);
  copy.doNotBullets.forEach((b) => lines.push(`- ${b}`));

  lines.push(
    '',
    'OFFICIAL PUBLIC HOSPITAL DIRECTORIES (no live bed availability):',
    ...resolved.hospitalDirectories.map(
      (h) => `- ${h.title}: ${h.clickableUrl} [Verified: ${h.lastVerifiedDate}]`
    ),
    '',
    'LIVE OFFICIAL ALERTS:',
    '- Sachet (NDMA CAP): https://sachet.ndma.gov.in/',
    '',
    'This card contains no personal data and is NOT an emergency dispatch service.'
  );

  return lines.map((line) => neutralizeFormulaPrefix(line)).join('\n');
}
