const STALE_THRESHOLD_DAYS = 180;
const MS_PER_DAY = 86_400_000;

export function sanitizeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function isValidIsoDate(dateString) {
  if (typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return false;
  const parsed = new Date(`${dateString}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === dateString;
}

export function evaluateSourceFreshness(record, referenceDate = new Date()) {
  const safeUrl = sanitizeOfficialUrl(record?.officialUrl);
  const rawDate = record?.lastVerified;
  const availability = record?.availabilityStatus || 'available';

  if (record?.officialUrl && !safeUrl) {
    return {
      status: 'invalid-url',
      label: 'Link withheld (invalid URL)',
      detail: 'The recorded portal link failed safety validation and was not made clickable. Confirm the official .gov.in website directly.',
      needsRecheck: true,
      ageDays: null,
      safeUrl: null,
    };
  }

  if (availability === 'unavailable' || !rawDate) {
    return {
      status: 'unavailable',
      label: 'Unavailable — confirm locally',
      detail: 'Verified local or State/UT-specific portal details are not available here. Do not assume a single national process or fee.',
      needsRecheck: true,
      ageDays: null,
      safeUrl,
    };
  }

  if (!isValidIsoDate(rawDate)) {
    return {
      status: 'outdated',
      label: 'Verification date unconfirmed',
      detail: 'The last-verified date could not be confirmed. Re-check the official portal before relying on this guidance.',
      needsRecheck: true,
      ageDays: null,
      safeUrl,
    };
  }

  const refTime = referenceDate instanceof Date ? referenceDate.getTime() : new Date(referenceDate).getTime();
  const verifiedTime = new Date(`${rawDate}T00:00:00.000Z`).getTime();
  const ageDays = Number.isNaN(refTime) ? null : Math.floor((refTime - verifiedTime) / MS_PER_DAY);

  if (ageDays !== null && ageDays > STALE_THRESHOLD_DAYS) {
    return {
      status: 'outdated',
      label: `Outdated — last verified ${rawDate}`,
      detail: `This record was last checked ${ageDays} days ago. Re-verify current forms, fees, and rules on the official portal.`,
      needsRecheck: true,
      ageDays,
      safeUrl,
    };
  }

  if (availability === 'unavailable_local') {
    return {
      status: 'jurisdiction-specific',
      label: `State/UT-specific · Directory verified ${rawDate}`,
      detail: 'The national directory URL was checked, but State/UT correction portals, fees, and deadlines vary and are not listed here.',
      needsRecheck: true,
      ageDays,
      safeUrl,
    };
  }

  if (record?.isJurisdictionSpecific) {
    return {
      status: 'jurisdiction-specific',
      label: `Verified ${rawDate} · Local rules vary`,
      detail: 'Official portal link verified, but fees, documents, or timelines depend on your State/UT or local office.',
      needsRecheck: false,
      ageDays,
      safeUrl,
    };
  }

  return {
    status: 'verified',
    label: `Verified ${rawDate}`,
    detail: 'Official government portal URL checked. Always confirm live notices and fees before paying or visiting.',
    needsRecheck: false,
    ageDays,
    safeUrl,
  };
}

export function sortRecordsByOrder(records) {
  return [...(Array.isArray(records) ? records : [])].sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999)
  );
}

export function filterCorrectionRecords(
  records,
  {
    query = '',
    correctionType = 'all',
    jurisdictionLevel = 'all',
    statusFilter = 'all',
    referenceDate = new Date(),
  } = {}
) {
  const term = String(query || '').trim().toLowerCase();

  return sortRecordsByOrder(records).filter((record) => {
    if (correctionType !== 'all' && !(record.correctionTypes || []).includes(correctionType)) {
      return false;
    }
    if (jurisdictionLevel !== 'all' && record.jurisdictionLevel !== jurisdictionLevel) {
      return false;
    }
    if (statusFilter !== 'all') {
      const freshness = evaluateSourceFreshness(record, referenceDate);
      if (statusFilter === 'needs-recheck') {
        if (!freshness.needsRecheck) return false;
      } else if (freshness.status !== statusFilter) {
        return false;
      }
    }
    if (term) {
      const haystack = [
        record.name,
        record.authority,
        record.jurisdictionLabel,
        record.shortSummary,
        record.channelSummary,
        record.escalationRoute,
        ...(record.correctionTypes || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
}

const SENSITIVE_PATTERNS = [
  {
    code: 'aadhaar-number',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
  {
    code: 'pan-number',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i,
  },
  {
    code: 'phone-number',
    label: '10-digit mobile / phone number',
    regex: /\b[6-9]\d{9}\b/,
  },
  {
    code: 'otp-pin',
    label: 'OTP, PIN, password, or CVV note',
    regex: /\b(?:otp|pin|password|passwd|cvv|passcode)\s*[:=-]?\s*[a-z0-9]{3,}/i,
  },
  {
    code: 'bank-account',
    label: 'Bank account or IFSC number',
    regex: /\b(?:a\/c|acct|account)\s*(?:no|number|#)?\s*[:=-]?\s*\d{6,}\b|\b[A-Z]{4}0[A-Z0-9]{6}\b/i,
  },
];

export function detectSensitiveData(text) {
  const input = String(text || '');
  if (!input.trim()) return [];
  return SENSITIVE_PATTERNS.filter((pattern) => pattern.regex.test(input)).map(({ code, label }) => ({
    code,
    label,
  }));
}

export function validatePreparationPlan({ selectedIds = [], notes = '', stateUt = '' } = {}) {
  const errors = [];
  const warnings = [];

  if (!Array.isArray(selectedIds) || selectedIds.length === 0) {
    errors.push('Select at least one public service record to build your printable preparation list.');
  }

  const sensitiveFindings = detectSensitiveData(notes);
  if (sensitiveFindings.length > 0) {
    errors.push(
      `Remove possible sensitive data from your notes before printing or downloading: ${sensitiveFindings
        .map((item) => item.label)
        .join(', ')}.`
    );
  }

  if (!String(stateUt || '').trim()) {
    warnings.push('State / UT not selected. State-specific rules (Driving Licence, Ration Card, Senior Card) cannot be narrowed until you choose your area.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sensitiveFindings,
  };
}

export function buildPrintableChecklist({
  guideTitle = 'Senior Citizen Identity and Address Record Correction Navigator',
  selectedRecords = [],
  completedStepIds = [],
  stateUt = '',
  correctionGoal = 'all',
  notes = '',
  supportChannels = [],
  referenceDate = new Date(),
} = {}) {
  const completedSet = new Set(completedStepIds);
  const sensitiveFindings = detectSensitiveData(notes);
  const safeNotes = sensitiveFindings.length > 0
    ? '[Withheld: possible sensitive data detected in notes — remove it before sharing or printing.]'
    : String(notes || '').trim() || 'None added.';

  const lines = [
    guideTitle.toUpperCase(),
    'Printable Citizen Preparation List (Session-Only · Not an Official Application)',
    '=========================================================================',
    `State / UT: ${String(stateUt || '').trim() || 'Not specified — confirm local rules before visiting'}`,
    `Focus: ${correctionGoal === 'all' ? 'All selected corrections' : correctionGoal}`,
    `Generated on: ${referenceDate instanceof Date ? referenceDate.toISOString().slice(0, 10) : String(referenceDate).slice(0, 10)}`,
    '',
    'IMPORTANT PRIVACY & ACCURACY NOTICE',
    '- Do NOT write Aadhaar numbers, PAN numbers, PPO numbers, bank account numbers, OTPs, or PINs on shared copies.',
    '- This list does not submit any application or guarantee approval, fees, or timelines.',
    '- Always verify current forms, fees, and office timings on the official government portals below.',
    '',
  ];

  if (selectedRecords.length === 0) {
    lines.push('No services selected yet.');
  } else {
    sortRecordsByOrder(selectedRecords).forEach((record, index) => {
      const freshness = evaluateSourceFreshness(record, referenceDate);
      lines.push(`${index + 1}. ${record.name}`);
      lines.push(`   Authority: ${record.authority}`);
      lines.push(`   Jurisdiction: ${record.jurisdictionLabel}`);
      lines.push(`   Official URL: ${freshness.safeUrl || 'Unavailable / link withheld — confirm locally'}`);
      lines.push(`   Verification status: ${freshness.label}`);
      lines.push(`   Channel: ${record.channelSummary}`);
      lines.push('   Steps to prepare:');
      (record.steps || []).forEach((step) => {
        lines.push(`   ${completedSet.has(step.id) ? '[x]' : '[ ]'} ${step.text}`);
      });
      lines.push('   Documents to verify with the office (not universal):');
      (record.documentsToCheck || []).forEach((doc) => {
        lines.push(`   - ${doc}`);
      });
      lines.push(`   Limits / unavailable info: ${record.unavailableOrConditional}`);
      lines.push(`   If stuck / escalation: ${record.escalationRoute}`);
      lines.push('');
    });
  }

  lines.push('PERSONAL REMINDERS (NON-SENSITIVE ONLY)');
  lines.push(safeNotes);
  lines.push('');

  if (supportChannels.length > 0) {
    lines.push('OFFICIAL SUPPORT & HELPLINES');
    supportChannels.forEach((channel) => {
      const url = sanitizeOfficialUrl(channel.url);
      lines.push(`- ${channel.name}: ${channel.contact}${url ? ` (${url})` : ''} [Last verified: ${channel.lastVerified || 'Unconfirmed'}]`);
    });
  }

  return lines.join('\n');
}

export function getNextTabId(currentTabId, key, tabIds) {
  const index = tabIds.indexOf(currentTabId);
  if (index === -1 || tabIds.length === 0) return currentTabId;
  if (key === 'ArrowRight') return tabIds[(index + 1) % tabIds.length];
  if (key === 'ArrowLeft') return tabIds[(index - 1 + tabIds.length) % tabIds.length];
  if (key === 'Home') return tabIds[0];
  if (key === 'End') return tabIds[tabIds.length - 1];
  return null;
}
