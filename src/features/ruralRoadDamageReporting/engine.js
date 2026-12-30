/**
 * @file engine.js
 * @description Pure domain logic for Issue #7863:
 * - Official source freshness and schema validation
 * - Jurisdiction-aware local engineering authority routing (without inventing state details)
 * - Client-side duplicate-report detection with transparent match reasons
 * - Location, photo metadata, and complaint draft validation
 * - Plain-language complaint draft builder
 */

import {
  DUPLICATE_WINDOW_DAYS,
  DAMAGE_TYPES,
  DEFAULT_REFERENCE_DATE,
  FOLLOW_UP_STATUSES,
  FRESHNESS_THRESHOLDS,
  LOCAL_BODY_TIERS,
  MAINTENANCE_STATUS_OPTIONS,
  OFFICIAL_CHANNELS,
  ROAD_CATEGORIES,
  STATE_UT_OPTIONS,
  URGENCY_LEVELS,
} from './schema.js';
import {
  EVIDENCE_CHECKLIST_ITEMS,
  OFFICIAL_SOURCES,
  PREPARATION_STEPS,
} from './catalog.js';
import {
  detectSensitiveData,
  isAllowedOfficialUrl,
  isValidIsoDate,
  maskReferenceId,
  redactSensitiveText,
  sanitizeText,
} from './privacy.js';

function dayDiffUtc(earlierIso, laterIso) {
  const start = Date.parse(`${earlierIso}T00:00:00Z`);
  const end = Date.parse(`${laterIso}T00:00:00Z`);
  return Math.floor((end - start) / 86400000);
}

export function assessSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return { status: 'unknown', label: 'Verification unavailable', ageDays: null };
  }
  if (!isAllowedOfficialUrl(source.sourceUrl)) {
    return { status: 'unavailable', label: 'Official link unverified', ageDays: null };
  }
  if (source.availability === 'unavailable') {
    return { status: 'unavailable', label: 'Not bundled / unavailable here', ageDays: null };
  }
  if (!isValidIsoDate(source.lastVerifiedDate) || !isValidIsoDate(referenceDate)) {
    return { status: 'unknown', label: 'Verification date unavailable', ageDays: null };
  }

  const ageDays = dayDiffUtc(source.lastVerifiedDate, referenceDate);
  if (ageDays < 0) {
    return { status: 'future', label: 'Verification date conflict', ageDays };
  }
  if (ageDays > FRESHNESS_THRESHOLDS.staleAfterDays) {
    return { status: 'stale', label: 'Needs re-verification (over 180 days)', ageDays };
  }
  if (ageDays > FRESHNESS_THRESHOLDS.agingAfterDays) {
    return { status: 'aging', label: 'Aging snapshot (91–180 days)', ageDays };
  }
  return { status: 'current', label: 'Recently verified (≤90 days)', ageDays };
}

export function validateCatalogSources(sources = OFFICIAL_SOURCES) {
  if (!Array.isArray(sources) || sources.length === 0) return false;
  const ids = new Set();
  for (const item of sources) {
    if (!item || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id)) return false;
    ids.add(item.id);
    if (!isAllowedOfficialUrl(item.sourceUrl)) return false;
    if (!item.authority || !item.title || !item.jurisdictionLabel || !item.fallbackChannel) return false;
    if (item.publishedDate !== null && !isValidIsoDate(item.publishedDate)) return false;
    if (!isValidIsoDate(item.lastVerifiedDate)) return false;
    if (!['available', 'unavailable'].includes(item.availability)) return false;
  }
  return true;
}

export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  { query = '', tier = '', freshnessStatus = '' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const q = sanitizeText(query, 80).toLowerCase();
  return sources
    .map((source) => ({
      ...source,
      freshness: assessSourceFreshness(source, referenceDate),
    }))
    .filter((source) => {
      if (tier && source.tier !== tier) return false;
      if (freshnessStatus && source.freshness.status !== freshnessStatus) return false;
      if (!q) return true;
      const haystack = [
        source.title,
        source.authority,
        source.jurisdictionLabel,
        source.summary,
        source.caveat,
        ...(Array.isArray(source.topics) ? source.topics : []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
}

function findById(list, id, fallback) {
  return list.find((item) => item.id === id) || fallback;
}

export function resolveEngineeringAuthority(selection = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const state = STATE_UT_OPTIONS.find((item) => item.code === selection.stateCode) || STATE_UT_OPTIONS[0];
  const road = findById(ROAD_CATEGORIES, selection.roadCategoryId, ROAD_CATEGORIES[ROAD_CATEGORIES.length - 1]);
  const tier = findById(LOCAL_BODY_TIERS, selection.localBodyTierId, LOCAL_BODY_TIERS[LOCAL_BODY_TIERS.length - 1]);
  const damage = findById(DAMAGE_TYPES, selection.damageTypeId, DAMAGE_TYPES[0]);
  const maintenance = findById(
    MAINTENANCE_STATUS_OPTIONS,
    selection.maintenanceStatusId,
    MAINTENANCE_STATUS_OPTIONS[MAINTENANCE_STATUS_OPTIONS.length - 1],
  );
  const urgency = findById(URGENCY_LEVELS, selection.urgencyId, URGENCY_LEVELS[0]);

  let primaryAuthority = 'Block Development Office (BDO) / Gram Panchayat — verify road owner first';
  let secondaryAuthority = 'District Collectorate / State PWD Division (confirm via IGOD)';
  let escalationPath = 'State grievance portal (via IGOD) or written RTI to the executing division PIO';
  const sourceIds = new Set(['igod-directory', 'lgd-directory', 'state-pwd-directory-unavailable']);
  const unknowns = [
    `State-specific portal URL, department name, local phone number, and repair SLA for ${state.name} are NOT bundled in this snapshot. Confirm them via IGOD or your District/Block office.`,
  ];

  if (road.id === 'pmgsy_road') {
    primaryAuthority =
      'PMGSY District / Block Programme Implementation Unit (PIU) under the State Rural Roads Development Agency (SRRDA)';
    secondaryAuthority = 'State Quality Coordinator (SQC) via Meri Sadak feedback';
    escalationPath =
      'Reopen inside Meri Sadak if closure is unsatisfactory (check current app terms), escalate to SRRDA, or file on CPGRAMS (Ministry of Rural Development) / RTI.';
    sourceIds.add('pmgsy-portal');
    sourceIds.add('pmgsy-ommas');
    sourceIds.add('emarg-portal');
    sourceIds.add('dord-meri-sadak');
    sourceIds.add('gov-appstore-meri-sadak');
    sourceIds.add('nrida-annual-report-2024-25');
    sourceIds.add('nrida-pbmc-sop');
    sourceIds.add('cpgrams-portal');
    sourceIds.add('rti-online-central');
    if (maintenance.id === 'under_dlp') {
      unknowns.push(
        'Exact active DLP end date and contractor obligation must be verified from the roadside Citizen Information Board or eMARG — not assumed here.',
      );
    }
  } else if (road.id === 'village_panchayat_road') {
    primaryAuthority = 'Gram Panchayat Office (Panchayat Secretary / Sarpanch) & Gram Sabha works register';
    secondaryAuthority =
      tier.id === 'zilla_parishad'
        ? 'Zilla Parishad Rural Engineering / Works Division'
        : 'Block / Taluka Panchayat Samiti engineering wing';
    escalationPath =
      'Raise in Gram Sabha, submit written copy to the Block Development Officer (BDO), then use the state grievance portal (via IGOD) or state RTI portal.';
    sourceIds.add('egramswaraj-portal');
    sourceIds.add('dord-meri-sadak');
    sourceIds.add('nrida-annual-report-2024-25');
    sourceIds.add('cpgrams-portal');
    unknowns.push(
      'Whether a village link road is maintained by the Gram Panchayat or another department varies by state and funding scheme. Confirm on eGramSwaraj or the GP office register.',
    );
  } else if (road.id === 'zilla_parishad_rural_road') {
    primaryAuthority = 'Zilla Parishad / Block Rural Engineering Division (department name varies by state)';
    secondaryAuthority = 'District Collectorate public works coordination desk / State Rural Roads Agency';
    escalationPath =
      'Written representation with acknowledgement to the Executive Engineer, followed by state grievance portal (via IGOD) and state RTI to the executing PIO.';
    sourceIds.add('egramswaraj-portal');
    sourceIds.add('dord-meri-sadak');
    sourceIds.add('cpgrams-portal');
  } else if (road.id === 'state_pwd_odr_mdr') {
    primaryAuthority = `State Public Works Department (PWD) — District / Sub-division Executive Engineer (${state.name})`;
    secondaryAuthority = `Superintending Engineer / State PWD grievance desk (${state.name})`;
    escalationPath =
      'File on your state grievance portal (verify official URL via IGOD) or send a written complaint + state RTI request to the PWD division PIO.';
    sourceIds.add('cpgrams-portal');
    unknowns.push(
      'State PWD works manuals, defect liability clauses, and online complaint portals differ across states and are not hardcoded here.',
    );
  } else if (road.id === 'national_highway_border') {
    primaryAuthority =
      'NHAI Project Implementation Unit (PIU) — OR State PWD National Highway Wing (verify the stretch board first)';
    secondaryAuthority = 'NHAI Regional Office / MoRTH Regional Office (national highway helpline: 1033 for NH stretches)';
    escalationPath =
      'If unresolved after logging with the entrusted NH office, escalate via CPGRAMS (MoRTH) or Central RTI Online (if NHAI/MoRTH handles the stretch).';
    sourceIds.add('nhai-portal');
    sourceIds.add('cpgrams-portal');
    sourceIds.add('rti-online-central');
    unknowns.push(
      'Do not assume every highway passing near a village is managed by NHAI. Some stretches remain with State PWD NH Wings.',
    );
  } else {
    sourceIds.add('egramswaraj-portal');
    sourceIds.add('pmgsy-ommas');
    sourceIds.add('emarg-portal');
    sourceIds.add('dord-meri-sadak');
    unknowns.push(
      'Road ownership is unconfirmed. Check for a Citizen Information Board, ask the Gram Panchayat/Block office, or verify on OMMAS/eMARG/eGramSwaraj before choosing a final escalation authority.',
    );
  }

  const emergencyAlert = urgency.id === 'immediate_hazard';
  if (emergencyAlert) {
    sourceIds.add('erss-112');
  }

  const resolvedSources = OFFICIAL_SOURCES.filter((src) => sourceIds.has(src.id)).map((src) => ({
    ...src,
    freshness: assessSourceFreshness(src, referenceDate),
  }));

  const steps = PREPARATION_STEPS.map((item) => {
    if (item.step === 2 && road.id === 'pmgsy_road') {
      return {
        ...item,
        detail:
          'Copy the PMGSY package/work ID and maintenance dates from the Citizen Information Board, then cross-check on OMMAS or eMARG (Know Your Road) if available.',
      };
    }
    if (item.step === 2 && road.id === 'village_panchayat_road') {
      return {
        ...item,
        detail:
          'Confirm the village and Gram Panchayat name (using LGD if unsure) and check eGramSwaraj or the Panchayat notice board for recent road works.',
      };
    }
    return item;
  });

  return {
    state,
    road,
    tier,
    damage,
    maintenance,
    urgency,
    emergencyAlert,
    emergencyMessage: emergencyAlert
      ? 'Immediate danger to life selected: call 112 (ERSS) directly or alert local police / district control room first. Civic Help Setu cannot dispatch emergency response.'
      : null,
    jurisdictionLabel: `${state.name} · ${road.jurisdictionLabel}`,
    primaryAuthority,
    secondaryAuthority,
    escalationPath,
    unknowns,
    sources: resolvedSources,
    steps,
    hasUnavailableSource: resolvedSources.some((src) => src.freshness.status === 'unavailable'),
    hasOutdatedSource: resolvedSources.some((src) =>
      ['aging', 'stale', 'unknown', 'future'].includes(src.freshness.status),
    ),
    referenceDate,
  };
}

function tokenize(value) {
  const stopWords = new Set(['road', 'near', 'the', 'and', 'for', 'from', 'with', 'gram', 'panchayat', 'village']);
  return sanitizeText(value, 240)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !stopWords.has(token));
}

function tokenOverlapRatio(aText, bText) {
  const a = new Set(tokenize(aText));
  const b = new Set(tokenize(bText));
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) {
    if (b.has(token)) shared += 1;
  }
  return shared / Math.min(a.size, b.size);
}

/**
 * Transparent client-side duplicate detection against existing local reports.
 * Returns ranked candidates with plain-language match reasons. Never merges silently.
 */
export function detectDuplicateReports(candidate, existingReports = [], windowDays = DUPLICATE_WINDOW_DAYS) {
  if (!candidate || !Array.isArray(existingReports) || existingReports.length === 0) {
    return [];
  }
  const cState = sanitizeText(candidate.stateCode, 4).toUpperCase();
  const cDistrict = sanitizeText(candidate.district, 100).toLowerCase();
  const cVillage = sanitizeText(candidate.village, 120).toLowerCase();
  const cStretch = `${candidate.stretchLabel || ''} ${candidate.landmark || ''}`;
  const cDate = isValidIsoDate(candidate.observedDate) ? candidate.observedDate : '';

  const matches = [];
  for (const existing of existingReports) {
    if (!existing || existing.id === candidate.id) continue;
    const eState = sanitizeText(existing.stateCode, 4).toUpperCase();
    const eDistrict = sanitizeText(existing.district, 100).toLowerCase();
    const eVillage = sanitizeText(existing.village, 120).toLowerCase();

    if (cState && eState && cState !== eState) continue;
    if (cDistrict && eDistrict && cDistrict !== eDistrict) continue;

    let score = 0;
    const reasons = [];

    if (cVillage && eVillage && cVillage === eVillage) {
      score += 35;
      reasons.push('Same village / Gram Panchayat');
    }

    const overlap = tokenOverlapRatio(cStretch, `${existing.stretchLabel || ''} ${existing.landmark || ''}`);
    if (overlap >= 0.5) {
      score += 40;
      reasons.push('Similar road stretch / landmark wording');
    } else if (overlap >= 0.25) {
      score += 20;
      reasons.push('Partly overlapping road stretch wording');
    }

    if (candidate.damageTypeId && candidate.damageTypeId === existing.damageTypeId) {
      score += 15;
      reasons.push('Same damage category');
    }

    if (cDate && isValidIsoDate(existing.observedDate)) {
      const gapDays = Math.abs(dayDiffUtc(existing.observedDate, cDate));
      if (gapDays <= windowDays) {
        score += 10;
        reasons.push(`Observed within ${gapDays} day${gapDays === 1 ? '' : 's'} (≤${windowDays}-day window)`);
      }
    }

    if (score >= 55) {
      matches.push({
        report: existing,
        score,
        level: score >= 80 ? 'high' : 'possible',
        reasons,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

/**
 * Validates optional manual latitude/longitude format ONLY to warn about precision
 * and help users keep drafts coarse. Raw coordinates are never saved by the workspace.
 */
export function validateCoarseLocationCheck(rawLat, rawLon, gpsUnavailable = false) {
  if (gpsUnavailable) {
    return {
      valid: true,
      mode: 'gps_unavailable',
      message: 'GPS marked unavailable. Rely on State, District, Block, Village/GP, and two fixed public landmarks.',
      warnings: [],
    };
  }
  const latStr = sanitizeText(rawLat, 30);
  const lonStr = sanitizeText(rawLon, 30);
  if (!latStr && !lonStr) {
    return {
      valid: true,
      mode: 'landmark_only',
      message: 'Optional coordinates left blank. Landmarks and administrative names are enough for a draft.',
      warnings: [],
    };
  }
  if (!latStr || !lonStr) {
    return {
      valid: false,
      mode: 'invalid',
      message: 'Enter both latitude and longitude, or leave both blank and use landmarks.',
      warnings: [],
    };
  }
  const lat = Number(latStr);
  const lon = Number(lonStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return {
      valid: false,
      mode: 'invalid',
      message: 'Coordinates must be valid decimal degrees (latitude -90 to 90, longitude -180 to 180).',
      warnings: [],
    };
  }

  const warnings = [];
  const latDecimals = (latStr.split('.')[1] || '').length;
  const lonDecimals = (lonStr.split('.')[1] || '').length;
  if (latDecimals > 2 || lonDecimals > 2) {
    warnings.push(
      'These coordinates look precise. This guide does NOT store exact GPS — round to coarse area (~1 km) or enter exact location only inside the official government app.',
    );
  }
  return {
    valid: true,
    mode: 'coarse_coords_checked',
    coarsePreview: `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
    message: 'Format looks valid. Only your text landmarks are stored locally — exact coordinates are discarded.',
    warnings,
  };
}

export function validateReportDraft(draft, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const warnings = [];

  const district = sanitizeText(draft?.district, 100);
  const village = sanitizeText(draft?.village, 120);
  const stretchLabel = sanitizeText(draft?.stretchLabel, 180);
  const landmark = sanitizeText(draft?.landmark, 180);
  const summary = sanitizeText(draft?.summary, 400);
  const boardInfo = sanitizeText(draft?.boardInfo, 160);
  const observedDate = sanitizeText(draft?.observedDate, 20);

  if (district.length < 2) errors.push('Enter the district name.');
  if (village.length < 2) errors.push('Enter the village or Gram Panchayat name.');
  if (stretchLabel.length < 4) errors.push('Describe the affected road stretch (at least 4 characters).');
  if (!isValidIsoDate(observedDate)) {
    errors.push('Enter a valid observation date (YYYY-MM-DD).');
  } else if (isValidIsoDate(referenceDate) && observedDate > referenceDate) {
    errors.push(`Observation date cannot be after the reference date (${referenceDate}).`);
  }

  if (draft?.photoStatus === 'taken_needs_review') {
    warnings.push('Review photos on your device to remove faces, minors, number plates, or private documents before submitting externally.');
  }

  const combinedText = [stretchLabel, landmark, summary, boardInfo].join(' ');
  const sensitiveFindings = detectSensitiveData(combinedText);
  if (sensitiveFindings.length > 0) {
    warnings.push(
      `Possible personal/sensitive data detected (${sensitiveFindings.map((item) => item.label).join(', ')}). It will be redacted when saved locally.`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sensitiveFindings,
  };
}

export function summarizeEvidenceReadiness(checkedIds = []) {
  const set = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const total = EVIDENCE_CHECKLIST_ITEMS.length;
  const completed = EVIDENCE_CHECKLIST_ITEMS.filter((item) => set.has(item.id)).length;
  const criticalItems = EVIDENCE_CHECKLIST_ITEMS.filter((item) => item.critical);
  const missingCritical = criticalItems.filter((item) => !set.has(item.id));
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    completed,
    percent,
    criticalTotal: criticalItems.length,
    criticalCompleted: criticalItems.length - missingCritical.length,
    missingCritical,
    readyToPrepare: missingCritical.length === 0,
  };
}

export function buildComplaintDraftText(report, authorityPlan) {
  const stateLabel = authorityPlan?.state?.name || report.stateCode;
  const roadLabel = findById(ROAD_CATEGORIES, report.roadCategoryId, ROAD_CATEGORIES[ROAD_CATEGORIES.length - 1]).label;
  const damageLabel = findById(DAMAGE_TYPES, report.damageTypeId, DAMAGE_TYPES[0]).label;
  const channelLabel = findById(OFFICIAL_CHANNELS, report.channelId, OFFICIAL_CHANNELS[OFFICIAL_CHANNELS.length - 1]).label;
  const statusLabel = findById(FOLLOW_UP_STATUSES, report.statusId, FOLLOW_UP_STATUSES[0]).label;

  const lines = [
    'LOCAL COMPLAINT PREPARATION DRAFT — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY',
    'Civic Help Setu cannot verify official ticket status, dispatch emergency services, or guarantee repairs.',
    '',
    `Jurisdiction: ${stateLabel} | District: ${report.district}${report.block ? ` | Block: ${report.block}` : ''} | Village/GP: ${report.village}`,
    `Road category: ${roadLabel}`,
    `Suggested authority to verify: ${authorityPlan?.primaryAuthority || 'Verify local road owner via BDO / Citizen Information Board'}`,
    `Road stretch: ${redactSensitiveText(report.stretchLabel)}`,
    `Public landmarks: ${report.landmark ? redactSensitiveText(report.landmark) : 'Not recorded'}`,
    `Damage category: ${damageLabel}`,
    `Observed date: ${report.observedDate}`,
    `Roadside board / work ID: ${report.boardInfo ? redactSensitiveText(report.boardInfo) : 'Not visible / not recorded'}`,
    `Summary: ${report.summary ? redactSensitiveText(report.summary) : 'Describe the damage and access impact before filing.'}`,
    `Photo evidence status (kept on user device only): ${report.photoStatus}`,
    `Planned / used official channel: ${channelLabel}`,
    `Self-recorded status (unverified): ${statusLabel}`,
    `Masked reference reminder: ${report.maskedReferenceId ? maskReferenceId(report.maskedReferenceId) : 'None recorded'}`,
    '',
    'Reminder: Attach safe, privacy-checked photos and enter exact contact details ONLY inside the official government portal/app or written office submission — not here.',
  ];
  return lines.join('\n');
}
