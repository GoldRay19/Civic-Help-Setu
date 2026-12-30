/**
 * Pure domain logic for the Public Health Emergency Essential Service Referral
 * Guide (#8055): freshness SLAs, unavailable-source propagation, jurisdiction
 * mismatch detection, changing-advisory chains, filtering, offline contact
 * sheet export, and local-only outdated-notice validation.
 */

import { GUIDE_META, STATE_PROFILES } from './catalog.js';
import {
  detectHealthDataEntry,
  detectSensitiveRedactions,
  redactUserText,
  safeOfficialUrl,
} from './privacy.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function daysBetween(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.floor((to - from) / 86400000);
}

export function evaluateSourceFreshness(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source) {
    return {
      status: 'unavailable',
      label: 'Unavailable source',
      ageDays: null,
      slaDays: null,
      reason: 'Source metadata is missing.',
    };
  }

  if (source.availability === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable source',
      ageDays: daysBetween(source.lastVerifiedDate, referenceDate),
      slaDays: null,
      reason: 'External source feed is currently unavailable or not connected.',
    };
  }

  const slaDays =
    source.sourceType === 'active_advisory'
      ? GUIDE_META.activeAdvisorySlaDays
      : GUIDE_META.statutoryReferenceSlaDays;
  const ageDays = daysBetween(source.lastVerifiedDate, referenceDate);

  if (ageDays === null) {
    return {
      status: 'stale',
      label: 'Unverified date',
      ageDays: null,
      slaDays,
      reason: 'Last-verified date is missing or invalid.',
    };
  }

  if (ageDays > slaDays) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d old)`,
      ageDays,
      slaDays,
      reason: `Last verified ${ageDays} days ago, exceeding the ${slaDays}-day review window.`,
    };
  }

  return {
    status: 'fresh',
    label: ageDays <= 0 ? 'Verified today' : `Verified ${ageDays}d ago`,
    ageDays: Math.max(ageDays, 0),
    slaDays,
    reason: `Within the ${slaDays}-day verification window.`,
  };
}

export function evaluateRecordFreshness(
  record,
  sourceMap,
  referenceDate = GUIDE_META.referenceDate,
) {
  const source = sourceMap instanceof Map ? sourceMap.get(record.sourceId) : null;
  const sourceState = evaluateSourceFreshness(source, referenceDate);

  if (record.noticeStatus === 'archived' || record.supersededById) {
    return {
      status: 'archived',
      label: 'Archived notice',
      ageDays: daysBetween(record.lastVerifiedDate, referenceDate),
      reason: 'Superseded or archived for audit history only; not current guidance.',
      sourceState,
    };
  }

  if (sourceState.status === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Source unavailable',
      ageDays: sourceState.ageDays,
      reason: sourceState.reason,
      sourceState,
    };
  }

  const slaDays = GUIDE_META.activeAdvisorySlaDays;
  const ageDays = daysBetween(record.lastVerifiedDate, referenceDate);

  if (ageDays === null || ageDays > slaDays) {
    return {
      status: 'stale',
      label: ageDays === null ? 'Stale (no date)' : `Stale (${ageDays}d old)`,
      ageDays,
      reason:
        ageDays === null
          ? 'Record verification date is missing or invalid.'
          : `Record last verified ${ageDays} days ago (exceeds ${slaDays}-day SLA).`,
      sourceState,
    };
  }

  if (sourceState.status === 'stale') {
    return {
      status: 'stale',
      label: 'Stale linked source',
      ageDays,
      reason: `Linked source is stale: ${sourceState.reason}`,
      sourceState,
    };
  }

  return {
    status: 'fresh',
    label: ageDays <= 0 ? 'Current & verified' : `Current (${ageDays}d ago)`,
    ageDays: Math.max(ageDays, 0),
    reason: 'Official source reachable and verified within review SLA.',
    sourceState,
  };
}

export function evaluateJurisdictionMatch(
  record,
  selectedStateId = 'all',
  selectedDistrictId = 'all',
) {
  if (!selectedStateId || selectedStateId === 'all') {
    return {
      status: record.jurisdictionLevel === 'national' ? 'national_applies' : 'exact',
      isMismatch: false,
      label:
        record.jurisdictionLevel === 'national'
          ? 'National scope'
          : record.jurisdictionLabel,
      warning: '',
    };
  }

  if (record.jurisdictionLevel === 'national') {
    return {
      status: 'national_applies',
      isMismatch: false,
      label: 'National baseline (confirm local rules)',
      warning: '',
    };
  }

  const selectedState = STATE_PROFILES.find((s) => s.id === selectedStateId);
  const selectedStateName = selectedState?.name || selectedStateId;

  if (record.stateId && record.stateId !== selectedStateId) {
    return {
      status: 'mismatch',
      isMismatch: true,
      label: `Jurisdiction mismatch (${record.jurisdictionLabel})`,
      warning: `This notice applies to ${record.jurisdictionLabel}, not ${selectedStateName}. Do not use it for local rules or referrals without checking ${selectedStateName}'s official portal.`,
    };
  }

  if (
    record.jurisdictionLevel === 'district' &&
    selectedDistrictId &&
    selectedDistrictId !== 'all' &&
    record.districtId !== selectedDistrictId
  ) {
    const selectedDistrict = selectedState?.districts.find(
      (d) => d.id === selectedDistrictId,
    );
    const selectedDistrictName = selectedDistrict?.name || selectedDistrictId;
    return {
      status: 'mismatch',
      isMismatch: true,
      label: `District mismatch (${record.jurisdictionLabel})`,
      warning: `This notice applies to ${record.jurisdictionLabel}, not ${selectedDistrictName}, ${selectedStateName}. Verify local district instructions directly.`,
    };
  }

  if (record.jurisdictionLevel === 'state' && selectedDistrictId !== 'all') {
    return {
      status: 'state_only',
      isMismatch: false,
      label: `${selectedStateName} state-level guidance`,
      warning: '',
    };
  }

  return {
    status: 'exact',
    isMismatch: false,
    label: `Matches ${record.jurisdictionLabel}`,
    warning: '',
  };
}

export function buildAdvisoryChangeLog(records = []) {
  const byId = new Map(records.map((r) => [r.id, r]));
  const transitions = [];

  for (const record of records) {
    if (record.supersedesId) {
      const previous = byId.get(record.supersedesId);
      transitions.push({
        id: `${record.supersedesId}->${record.id}`,
        groupId: record.advisoryGroupId,
        currentId: record.id,
        currentTitle: record.title,
        currentVersion: record.advisoryVersion,
        currentDate: record.effectiveDate,
        previousId: record.supersedesId,
        previousTitle: previous?.title || record.supersedesId,
        previousVersion: previous?.advisoryVersion || 'prior',
        previousArchivedDate: previous?.archivedDate || record.effectiveDate,
        summary: record.changeSummary || 'Updated official notice supersedes an earlier version.',
      });
    }
  }

  return transitions.sort((a, b) => (b.currentDate || '').localeCompare(a.currentDate || ''));
}

export function filterGuidanceRecords(
  records = [],
  filters = {},
  { sources = [], referenceDate = GUIDE_META.referenceDate } = {},
) {
  const {
    query = '',
    category = 'all',
    stateId = 'all',
    districtId = 'all',
    freshness = 'all',
    includeArchived = false,
    showOtherJurisdictions = false,
  } = filters;

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const normalizedQuery = query.trim().toLowerCase();

  return records.filter((record) => {
    const isArchived = record.noticeStatus === 'archived' || Boolean(record.supersededById);
    if (!includeArchived && isArchived) return false;

    if (category !== 'all' && record.category !== category) return false;

    const match = evaluateJurisdictionMatch(record, stateId, districtId);
    if (!showOtherJurisdictions && match.isMismatch) return false;

    const freshState = evaluateRecordFreshness(record, sourceMap, referenceDate);
    if (freshness !== 'all' && freshState.status !== freshness) return false;

    if (normalizedQuery) {
      const haystack = [
        record.title,
        record.summary,
        record.jurisdictionLabel,
        record.category,
        ...(record.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });
}

export function sortGuidanceRecords(records = [], sourceMap, referenceDate = GUIDE_META.referenceDate) {
  const priority = {
    unavailable: 2,
    stale: 1,
    fresh: 0,
    archived: 3,
  };

  return [...records].sort((a, b) => {
    const fa = evaluateRecordFreshness(a, sourceMap, referenceDate);
    const fb = evaluateRecordFreshness(b, sourceMap, referenceDate);
    if (priority[fa.status] !== priority[fb.status]) {
      return priority[fa.status] - priority[fb.status];
    }
    return (b.lastVerifiedDate || '').localeCompare(a.lastVerifiedDate || '');
  });
}

export function buildSummaryMetrics(
  records = [],
  sources = [],
  selectedStateId = 'all',
  selectedDistrictId = 'all',
  referenceDate = GUIDE_META.referenceDate,
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const counts = {
    current: 0,
    stale: 0,
    archived: 0,
    unavailable: 0,
    mismatches: 0,
  };

  for (const record of records) {
    const fresh = evaluateRecordFreshness(record, sourceMap, referenceDate);
    if (fresh.status === 'archived') counts.archived += 1;
    else if (fresh.status === 'stale') counts.stale += 1;
    else if (fresh.status === 'unavailable') counts.unavailable += 1;
    else counts.current += 1;

    if (evaluateJurisdictionMatch(record, selectedStateId, selectedDistrictId).isMismatch) {
      counts.mismatches += 1;
    }
  }

  return counts;
}

export function buildOfflineContactSheetText({
  selectedStateName = 'All India',
  selectedDistrictName = '',
  helplines = [],
  officialPortalUrl = '',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const scopeLabel = selectedDistrictName
    ? `${selectedDistrictName}, ${selectedStateName}`
    : selectedStateName;
  const safePortal = safeOfficialUrl(officialPortalUrl);
  const lines = [
    'CIVIC HELP SETU — OFFLINE PUBLIC HEALTH EMERGENCY REFERRAL SHEET',
    `Scope: ${scopeLabel}`,
    `Guide reference date: ${referenceDate}`,
    'Notice: Not medical advice or diagnosis. Do not record symptoms or test results here.',
    '',
    'VERIFIED NATIONAL STATUTORY HELPLINES:',
  ];

  for (const item of helplines) {
    const alt = item.altNumber ? ` / ${item.altNumber}` : '';
    lines.push(`- ${item.label}: ${item.number}${alt} (${item.hours})`);
  }

  lines.push('');
  lines.push(
    'DISTRICT-SPECIFIC CONTACTS: Not hardcoded in this tool to avoid outdated or invented numbers.',
  );
  if (safePortal) {
    lines.push(`Verify current state/district notices directly at: ${safePortal}`);
  }
  lines.push('Always re-confirm service hours and availability directly with official offices.');

  return lines.join('\n');
}

export function validateLocalNoticeCheck(draft = {}) {
  const errors = {};
  const recordId = String(draft.recordId ?? '').trim();
  const issueType = String(draft.issueType ?? '').trim();
  const rawNote = String(draft.note ?? '').trim();
  const confirmedNoSensitiveHealthData = Boolean(draft.confirmedNoSensitiveHealthData);

  if (!recordId) {
    errors.recordId = 'Choose the notice you want to double-check.';
  }
  if (!issueType) {
    errors.issueType = 'Select what looks outdated or mismatched.';
  }
  if (rawNote.length < 12) {
    errors.note = 'Write a short plain-language note (at least 12 characters) without personal data.';
  } else if (detectHealthDataEntry(rawNote)) {
    errors.note =
      'Do not enter symptoms, diagnoses, or test results. Describe only what notice field looks outdated.';
  }
  if (!confirmedNoSensitiveHealthData) {
    errors.confirmedNoSensitiveHealthData =
      'Confirm that this note contains no symptoms, test results, or personal ID numbers.';
  }

  const redaction = detectSensitiveRedactions(rawNote, { max: 500, multiline: true });

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    redaction,
  };
}

export function buildLocalNoticeCheckPacket(draft = {}, records = [], sources = []) {
  const record = records.find((r) => r.id === draft.recordId);
  const source = record ? sources.find((s) => s.id === record.sourceId) : null;
  const safeUrl = safeOfficialUrl(source?.url || '');
  const sanitizedNote = redactUserText(draft.note || '', { max: 500, multiline: true });

  return {
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    createdDate: GUIDE_META.referenceDate,
    noticeTitle: record?.title || 'Unknown notice',
    jurisdictionLabel: record?.jurisdictionLabel || 'Unverified jurisdiction',
    issueType: draft.issueType,
    redactedNote: sanitizedNote,
    verifyAtOfficialUrl: safeUrl,
    disclaimer:
      'Prepared locally on this device only. Civic Help Setu does not transmit this note or store personal health data.',
  };
}
