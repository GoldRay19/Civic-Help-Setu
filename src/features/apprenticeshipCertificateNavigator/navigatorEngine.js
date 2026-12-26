import {
  ACKNOWLEDGEMENT_STATUSES,
  BASE_CHECKLIST_ITEMS,
  BATCH_ERAS,
  CATALOG_REVIEWED_ON,
  DISCREPANCY_CHECKLIST_ITEMS,
  DISCREPANCY_TYPES,
  DOWNTIME_CHECKLIST_ITEMS,
  HISTORICAL_BATCH_CHECKLIST_ITEMS,
  OFFICIAL_PORTALS,
  PORTAL_STATUS_OPTIONS,
  PRIVACY_NOTICE,
  PROVIDER_CHANGE_CHECKLIST_ITEMS,
  PROVIDER_CHANGE_REASONS,
  RECORD_CUSTODIANS,
  VERIFICATION_BOUNDARY,
} from './catalog.js';

export const SENSITIVE_PATTERNS = [
  {
    code: 'AADHAAR_NUMBER',
    label: 'Full Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
  {
    code: 'PAN_NUMBER',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i,
  },
  {
    code: 'JWT_TOKEN',
    label: 'JWT / bearer token',
    regex: /eyJ[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.?[A-Za-z0-9\-_.+/=]*/i,
  },
  {
    code: 'CREDENTIAL_SECRET',
    label: 'Password, OTP, PIN, CVV, or secret key',
    regex: /\b(?:password|passcode|otp|cvv|upi\s*pin|secret\s*key|auth[_-]?token|client[_-]?secret)\b\s*[:=]\s*["']?[^\s"',;}]+/i,
  },
  {
    code: 'QR_SECRET_PARAM',
    label: 'Certificate QR secret or signed verification token',
    regex: /(?:(?:^|[\s?&])(?:qr|qrs|sig|signature|token|secret|hash|verify_key|auth)=[^\s&"'<>]{6,}|QR[-_:]?(?:SECRET|SIG|TOKEN|HASH)\s*[:=]\s*[^\s,;]+)/i,
  },
  {
    code: 'LONG_HEX_OR_BASE64_SECRET',
    label: 'Raw certificate hash / encoded QR payload',
    regex: /(?:data:application\/(?:pdf|octet-stream);base64,[A-Za-z0-9+/=]{24,}|\b[a-f0-9]{32,}\b)/i,
  },
  {
    code: 'IFSC_OR_BANK',
    label: 'Bank account or IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b|\b(?:a\/c|account\s*(?:no|number))\s*[:#=-]?\s*\d{9,18}\b/i,
  },
];

export const EMPTY_RECORD = {
  portalId: 'naps',
  discrepancyType: 'name_spelling',
  batchEra: 'current_2022_plus',
  trainingProvider: '',
  providerChanged: false,
  providerChangeReason: 'none',
  previousProvider: '',
  providerHandoverDate: '',
  trade: '',
  batch: '',
  contractStart: '',
  contractEnd: '',
  assessmentRef: '',
  portalStatus: 'reachable',
  discrepancySummary: '',
  notes: '',
};

/**
 * Strip unsafe angle brackets/control chars without altering ordinary punctuation.
 */
export function cleanText(value, maxLength = 800) {
  const raw = String(value ?? '');
  let out = '';
  for (let i = 0; i < raw.length && out.length < maxLength; i += 1) {
    const ch = raw[i];
    const code = raw.charCodeAt(i);
    if (ch === '<' || ch === '>') continue;
    if (code <= 8 || code === 11 || code === 12 || (code >= 14 && code <= 31)) continue;
    out += ch;
  }
  return out;
}

/**
 * Scan any string for prohibited sensitive values (full IDs, credentials, QR secrets).
 * Returns an array of detected findings: [{ code, label }].
 */
export function detectSensitiveData(value) {
  const text = String(value ?? '');
  if (!text) return [];
  const matches = [];
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.regex.test(text)) {
      matches.push({ code: rule.code, label: rule.label });
    }
  }
  return matches;
}

/**
 * Redact prohibited sensitive values before saving locally or exporting.
 */
export function redactSensitiveText(value) {
  let out = cleanText(value, 2000);
  if (!out) return '';
  out = out.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED-ID]');
  out = out.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED-PAN]');
  out = out.replace(/eyJ[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.?[A-Za-z0-9\-_.+/=]*/gi, '[REDACTED-TOKEN]');
  out = out.replace(
    /(\b(?:password|passcode|otp|cvv|upi\s*pin|secret\s*key|auth[_-]?token|client[_-]?secret)\b\s*[:=]\s*["']?)[^\s"',;}]+/gi,
    '$1[REDACTED]'
  );
  out = out.replace(
    /((?:^|[\s?&])(?:qr|qrs|sig|signature|token|secret|hash|verify_key|auth)=)[^\s&"'<>]{6,}/gi,
    '$1[REDACTED]'
  );
  out = out.replace(
    /(QR[-_:]?(?:SECRET|SIG|TOKEN|HASH)\s*[:=]\s*)[^\s,;]+/gi,
    '$1[REDACTED]'
  );
  out = out.replace(/data:application\/(?:pdf|octet-stream);base64,[A-Za-z0-9+/=]{24,}/gi, '[REDACTED-DOCUMENT]');
  out = out.replace(/\b[a-f0-9]{32,}\b/gi, '[REDACTED-HASH]');
  out = out.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED-IFSC]');
  out = out.replace(/(\b(?:a\/c|account\s*(?:no|number))\s*[:#=-]?\s*)\d{9,18}\b/gi, '$1[REDACTED-ACCOUNT]');
  return out;
}

/**
 * Validate a proposed record for sensitive leaks across all user-entered text fields.
 */
export function scanRecordForSensitiveData(record = {}) {
  const fieldsToCheck = [
    'trainingProvider',
    'previousProvider',
    'trade',
    'batch',
    'assessmentRef',
    'discrepancySummary',
    'notes',
  ];
  const findings = [];
  for (const field of fieldsToCheck) {
    const fieldFindings = detectSensitiveData(record[field]);
    for (const item of fieldFindings) {
      findings.push({ field, ...item });
    }
  }
  return findings;
}

/**
 * Validate a single chronology event for sensitive leaks.
 */
export function scanEventForSensitiveData(event = {}) {
  const fields = ['channel', 'reference', 'summary', 'responseSummary'];
  const findings = [];
  for (const field of fields) {
    for (const item of detectSensitiveData(event[field])) {
      findings.push({ field, ...item });
    }
  }
  return findings;
}

/**
 * Sanitize record fields safely for persistence and export.
 */
export function sanitizeRecord(raw = {}) {
  const merged = { ...EMPTY_RECORD, ...(raw || {}) };
  const isProviderChanged = Boolean(
    merged.providerChanged ||
      merged.discrepancyType === 'provider_change' ||
      (merged.providerChangeReason && merged.providerChangeReason !== 'none')
  );

  return {
    portalId: OFFICIAL_PORTALS.some((p) => p.id === merged.portalId) ? merged.portalId : 'naps',
    discrepancyType: DISCREPANCY_TYPES.some((d) => d.id === merged.discrepancyType)
      ? merged.discrepancyType
      : 'name_spelling',
    batchEra: BATCH_ERAS.some((b) => b.id === merged.batchEra) ? merged.batchEra : 'current_2022_plus',
    trainingProvider: redactSensitiveText(merged.trainingProvider).slice(0, 180),
    providerChanged: isProviderChanged,
    providerChangeReason: PROVIDER_CHANGE_REASONS.some((r) => r.id === merged.providerChangeReason)
      ? merged.providerChangeReason
      : isProviderChanged
        ? 'transferred'
        : 'none',
    previousProvider: redactSensitiveText(merged.previousProvider).slice(0, 180),
    providerHandoverDate: isIsoDate(merged.providerHandoverDate) ? merged.providerHandoverDate : '',
    trade: redactSensitiveText(merged.trade).slice(0, 140),
    batch: redactSensitiveText(merged.batch).slice(0, 80),
    contractStart: isIsoDate(merged.contractStart) ? merged.contractStart : '',
    contractEnd: isIsoDate(merged.contractEnd) ? merged.contractEnd : '',
    assessmentRef: redactSensitiveText(merged.assessmentRef).slice(0, 80),
    portalStatus: PORTAL_STATUS_OPTIONS.some((s) => s.id === merged.portalStatus)
      ? merged.portalStatus
      : 'reachable',
    discrepancySummary: redactSensitiveText(merged.discrepancySummary).slice(0, 800),
    notes: redactSensitiveText(merged.notes).slice(0, 1000),
  };
}

export function sanitizeTimelineEvent(raw = {}) {
  const validStatus = ACKNOWLEDGEMENT_STATUSES.some((s) => s.id === raw?.status)
    ? raw.status
    : 'draft';
  return {
    id: cleanText(raw?.id || `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, 64),
    date: isIsoDate(raw?.date) && raw?.date ? raw.date : getTodayIso(),
    status: validStatus,
    channel: redactSensitiveText(raw?.channel || 'Official Portal').slice(0, 140),
    reference: redactSensitiveText(raw?.reference || '').slice(0, 80),
    summary: redactSensitiveText(raw?.summary || '').slice(0, 600),
    responseSummary: redactSensitiveText(raw?.responseSummary || '').slice(0, 600),
  };
}

export function isIsoDate(value) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function getTodayIso() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

/** Return source date text without presenting an unknown publication date as fact. */
export function getSourceDateLabel(portal = {}) {
  if (portal.sourceDate) return portal.sourceDate;
  return portal.sourceDateNote || 'Publication date not stated by source';
}

export function getSourceReviewLabel(portal = {}) {
  return portal.sourceReviewStatus === 'reviewed'
    ? 'Official source reviewed'
    : 'Needs manual source review';
}

/**
 * Validate contract period and optional provider handover dates.
 */
export function validateContractPeriod(record = {}) {
  const warnings = [];
  const { contractStart, contractEnd, providerChanged, providerHandoverDate, batchEra } = record;

  if (contractStart && !isIsoDate(contractStart)) {
    warnings.push('Contract start date must use YYYY-MM-DD format.');
  }
  if (contractEnd && !isIsoDate(contractEnd)) {
    warnings.push('Contract end date must use YYYY-MM-DD format.');
  }
  if (contractStart && contractEnd && isIsoDate(contractStart) && isIsoDate(contractEnd)) {
    if (contractEnd < contractStart) {
      warnings.push('Contract end date is earlier than the contract start date.');
    }
  }
  if (providerChanged && providerHandoverDate && contractStart && contractEnd) {
    if (providerHandoverDate < contractStart || providerHandoverDate > contractEnd) {
      warnings.push('Provider handover date falls outside the recorded contract period — double-check both dates.');
    }
  }
  if (contractStart && isIsoDate(contractStart)) {
    const startYear = Number(contractStart.slice(0, 4));
    if (startYear < 2018 && batchEra === 'current_2022_plus') {
      warnings.push('Contract started before 2018 — consider switching Batch Era to Historical / Legacy (pre-2018) for archive guidance.');
    } else if (startYear >= 2018 && startYear <= 2021 && batchEra === 'current_2022_plus') {
      warnings.push('Contract started between 2018 and 2021 — consider switching Batch Era to Transitional Migration (2018–2021).');
    }
  }

  let durationMonths = null;
  if (contractStart && contractEnd && isIsoDate(contractStart) && isIsoDate(contractEnd) && contractEnd >= contractStart) {
    const start = new Date(`${contractStart}T00:00:00Z`);
    const end = new Date(`${contractEnd}T00:00:00Z`);
    const diffDays = Math.round((end - start) / 86400000) + 1;
    durationMonths = Math.max(1, Math.round((diffDays / 30.4375) * 10) / 10);
  }

  return { valid: warnings.length === 0, warnings, durationMonths };
}

/**
 * Build dynamic document checklist tailored to discrepancy, batch era, provider change, and portal downtime.
 */
export function buildDocumentChecklist(record = {}) {
  const discrepancyId = record.discrepancyType || 'name_spelling';
  const items = [...BASE_CHECKLIST_ITEMS, ...(DISCREPANCY_CHECKLIST_ITEMS[discrepancyId] || [])];

  if (record.batchEra === 'historical_pre_2018' || record.batchEra === 'transitional_2018_2021') {
    items.push(...HISTORICAL_BATCH_CHECKLIST_ITEMS);
  }
  if (record.providerChanged || discrepancyId === 'provider_change') {
    items.push(...PROVIDER_CHANGE_CHECKLIST_ITEMS);
  }
  if (record.portalStatus === 'down' || record.portalStatus === 'intermittent') {
    items.push(...DOWNTIME_CHECKLIST_ITEMS);
  }

  // Deduplicate by id while preserving order
  const seen = new Set();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

/**
 * Split checklist items into gathered vs missing for progress display and export.
 */
export function summarizeChecklist(checklist = [], checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const gathered = [];
  const missing = [];
  for (const item of checklist) {
    if (checkedSet.has(item.id)) {
      gathered.push(item);
    } else {
      missing.push(item);
    }
  }
  const requiredMissing = missing.filter((i) => i.priority === 'required');
  const total = checklist.length;
  const percent = total > 0 ? Math.round((gathered.length / total) * 100) : 0;
  return { total, gathered, missing, requiredMissing, percent };
}

/**
 * Explain which records are likely held by employer, training provider, and official portal,
 * dynamically tailored to the discrepancy, batch era, and provider change.
 */
export function getCustodyGuidance(record = {}) {
  const discrepancy = DISCREPANCY_TYPES.find((d) => d.id === record.discrepancyType) || DISCREPANCY_TYPES[0];
  const era = BATCH_ERAS.find((b) => b.id === record.batchEra) || BATCH_ERAS[0];
  const isProviderChanged = Boolean(record.providerChanged || record.discrepancyType === 'provider_change');

  return RECORD_CUSTODIANS.map((custodian) => {
    const rank = discrepancy.primaryCustodians.indexOf(custodian.id);
    const notes = [];
    if (rank === 0) {
      notes.push('Primary starting point for this discrepancy type.');
    }
    if (era.id === 'historical_pre_2018') {
      if (custodian.id === 'training_provider') {
        notes.push('Likely holds physical batch registers and old roll-number ledgers from before 2018.');
      } else if (custodian.id === 'portal') {
        notes.push('Legacy records may not be self-editable online; request archive verification via RDSDE/SAA/BOAT.');
      }
    } else if (era.id === 'transitional_2018_2021' && custodian.id === 'portal') {
      notes.push('Check for split data between legacy NCVT/MIS views and migrated NAPS/NATS/SIDH dashboards.');
    }
    if (isProviderChanged) {
      if (custodian.id === 'employer') {
        notes.push(
          `Provider change active (${record.previousProvider || 'previous establishment'} → ${record.trainingProvider || 'current/successor'}): collect handover, NOC, or closure documentation.`
        );
      }
      if (custodian.id === 'portal' && record.providerChangeReason === 'closed') {
        notes.push('Because the original provider closed, escalate archive verification through RDSDE / SAA / regional BOAT.');
      }
    }
    return {
      ...custodian,
      isPrimary: rank === 0,
      priorityOrder: rank === -1 ? 99 : rank,
      contextualNotes: notes,
    };
  }).sort((a, b) => a.priorityOrder - b.priorityOrder);
}

/**
 * Determine recommended official portals and escalation order, honoring historical batches,
 * provider changes, and portal downtime fallback mode.
 */
export function resolveOfficialRouting(record = {}) {
  const discrepancy = DISCREPANCY_TYPES.find((d) => d.id === record.discrepancyType) || DISCREPANCY_TYPES[0];
  const orderedIds = [];
  const addId = (id) => {
    if (id && !orderedIds.includes(id) && OFFICIAL_PORTALS.some((p) => p.id === id)) {
      orderedIds.push(id);
    }
  };

  addId(record.portalId);
  discrepancy.defaultPortals.forEach(addId);
  if (record.batchEra === 'historical_pre_2018' || record.providerChanged || record.providerChangeReason === 'closed') {
    addId('msde_directory');
    addId('cpgrams');
  }
  if (record.portalStatus === 'down' || record.portalStatus === 'intermittent') {
    addId('msde_directory');
    addId('cpgrams');
  }

  const channels = orderedIds.map((id, idx) => {
    const portal = OFFICIAL_PORTALS.find((p) => p.id === id);
    const isOutageFallback =
      (record.portalStatus === 'down' || record.portalStatus === 'intermittent') &&
      (id === 'msde_directory' || id === 'cpgrams');
    return {
      ...portal,
      step: idx + 1,
      role: idx === 0 ? 'Primary channel' : isOutageFallback ? 'Downtime / offline fallback' : 'Secondary / escalation channel',
      isSelectedOutageAffected: id === record.portalId && record.portalStatus === 'down',
    };
  });

  const downtimeAlert =
    record.portalStatus === 'down'
      ? {
          active: true,
          severity: 'warning',
          title: 'Portal downtime fallback active',
          guidance:
            'Keep your correction dossier ready locally, save a timestamped outage screenshot (without passwords, OTPs, or session cookies), log the downtime event in your chronology, and use the offline RDSDE/SAA/BOAT or CPGRAMS escalation routes below if deadlines are close.',
        }
      : record.portalStatus === 'intermittent'
        ? {
            active: true,
            severity: 'info',
            title: 'Intermittent portal mode active',
            guidance:
              'Complete the checklist offline first so submissions do not time out mid-form. Save any partial acknowledgement immediately and keep dated error screenshots.',
          }
        : { active: false, severity: 'none', title: '', guidance: '' };

  return {
    channels,
    downtimeAlert,
    keyRule: discrepancy.keyRule,
    selectedPortal: OFFICIAL_PORTALS.find((p) => p.id === record.portalId) || OFFICIAL_PORTALS[0],
  };
}

/**
 * Sort chronology events deterministically (newest first or oldest first).
 */
export function sortTimelineEvents(events = [], order = 'asc') {
  const list = Array.isArray(events) ? [...events] : [];
  list.sort((a, b) => {
    const cmp = String(a.date || '').localeCompare(String(b.date || ''));
    if (cmp !== 0) return order === 'desc' ? -cmp : cmp;
    return order === 'desc'
      ? String(b.id || '').localeCompare(String(a.id || ''))
      : String(a.id || '').localeCompare(String(b.id || ''));
  });
  return list;
}

export function getStatusLabel(statusId) {
  return ACKNOWLEDGEMENT_STATUSES.find((s) => s.id === statusId)?.label || statusId;
}

/**
 * Build a sanitized, structured export object containing verification disclaimer,
 * source dates & portal ownership, record details, missing-evidence checklist,
 * and correction request chronology.
 */
export function buildExportPayload(rawRecord, checkedIds = [], rawTimeline = [], exportedAt = new Date().toISOString()) {
  const record = sanitizeRecord(rawRecord);
  const checklist = buildDocumentChecklist(record);
  const summary = summarizeChecklist(checklist, checkedIds);
  const routing = resolveOfficialRouting(record);
  const timeline = sortTimelineEvents(rawTimeline.map(sanitizeTimelineEvent), 'asc');
  const discrepancy = DISCREPANCY_TYPES.find((d) => d.id === record.discrepancyType) || DISCREPANCY_TYPES[0];
  const era = BATCH_ERAS.find((b) => b.id === record.batchEra) || BATCH_ERAS[0];
  const reason = PROVIDER_CHANGE_REASONS.find((r) => r.id === record.providerChangeReason) || PROVIDER_CHANGE_REASONS[0];

  return {
    schemaVersion: '1.0.0',
    tool: 'Government Apprenticeship Certificate Verification & Record Correction Navigator',
    exportedAt,
    catalogReviewedOn: CATALOG_REVIEWED_ON,
    verificationBoundary: VERIFICATION_BOUNDARY.shortDisclaimer,
    privacyNotice: PRIVACY_NOTICE,
    record: {
      portal: routing.selectedPortal.name,
      portalOwner: routing.selectedPortal.owner,
      portalSourceDate: routing.selectedPortal.sourceDate,
      portalSourceDateLabel: getSourceDateLabel(routing.selectedPortal),
      portalSourceUrl: routing.selectedPortal.sourceUrl || routing.selectedPortal.url,
      portalLastReviewed: routing.selectedPortal.lastReviewed,
      portalSourceReviewStatus: routing.selectedPortal.sourceReviewStatus,
      portalSourceReviewLabel: getSourceReviewLabel(routing.selectedPortal),
      portalStatus: record.portalStatus,
      discrepancyType: discrepancy.label,
      batchEra: era.label,
      trainingProvider: record.trainingProvider || 'Not provided',
      providerChanged: record.providerChanged,
      providerChangeReason: reason.label,
      previousProvider: record.previousProvider || 'Not applicable',
      providerHandoverDate: record.providerHandoverDate || 'Not provided',
      trade: record.trade || 'Not provided',
      batch: record.batch || 'Not provided',
      contractStart: record.contractStart || 'Not provided',
      contractEnd: record.contractEnd || 'Not provided',
      assessmentRefMasked: record.assessmentRef || 'Not provided',
      discrepancySummary: record.discrepancySummary || 'Not provided',
      notes: record.notes || 'None',
    },
    routingChannels: routing.channels.map((c) => ({
      step: c.step,
      name: c.name,
      owner: c.owner,
      url: c.url,
      sourceUrl: c.sourceUrl || c.url,
      role: c.role,
      sourceDate: c.sourceDate,
      sourceDateLabel: getSourceDateLabel(c),
      lastReviewed: c.lastReviewed,
      sourceReviewStatus: c.sourceReviewStatus,
      sourceReviewLabel: getSourceReviewLabel(c),
    })),
    evidenceChecklist: {
      completionPercent: summary.percent,
      totalCount: summary.total,
      gatheredCount: summary.gathered.length,
      missingCount: summary.missing.length,
      requiredMissingCount: summary.requiredMissing.length,
      missingItems: summary.missing.map((item) => ({
        id: item.id,
        label: item.label,
        priority: item.priority,
        custodian: item.custodian,
        guidance: item.guidance,
      })),
      gatheredItems: summary.gathered.map((item) => ({
        id: item.id,
        label: item.label,
        priority: item.priority,
        custodian: item.custodian,
      })),
    },
    chronology: timeline.map((ev) => ({
      date: ev.date,
      status: ev.status,
      statusLabel: getStatusLabel(ev.status),
      channel: ev.channel,
      referenceMasked: ev.reference || 'Not recorded',
      summary: ev.summary,
      responseSummary: ev.responseSummary || 'No response recorded yet',
    })),
  };
}

export function exportAsPlainText(rawRecord, checkedIds = [], rawTimeline = [], exportedAt) {
  const data = buildExportPayload(rawRecord, checkedIds, rawTimeline, exportedAt);
  const lines = [
    data.tool.toUpperCase(),
    '='.repeat(data.tool.length),
    `Exported at: ${data.exportedAt}`,
    `Reference catalog reviewed on: ${data.catalogReviewedOn}`,
    '',
    'IMPORTANT BOUNDARY',
    data.verificationBoundary,
    '',
    'RECORD DETAILS',
    `Portal: ${data.record.portal} (${data.record.portalOwner})`,
    `Portal source publication date: ${data.record.portalSourceDateLabel} | Last verified: ${data.record.portalLastReviewed || 'Needs manual review'}`,
    `Portal source review: ${data.record.portalSourceReviewLabel}`,
    `Portal availability reported: ${data.record.portalStatus}`,
    `Discrepancy type: ${data.record.discrepancyType}`,
    `Batch era: ${data.record.batchEra}`,
    `Training provider / establishment: ${data.record.trainingProvider}`,
    `Provider changed: ${data.record.providerChanged ? 'Yes — ' + data.record.providerChangeReason : 'No'}`,
  ];

  if (data.record.providerChanged) {
    lines.push(`Previous provider: ${data.record.previousProvider}`);
    lines.push(`Handover date: ${data.record.providerHandoverDate}`);
  }

  lines.push(
    `Trade: ${data.record.trade}`,
    `Batch: ${data.record.batch}`,
    `Contract period: ${data.record.contractStart} to ${data.record.contractEnd}`,
    `Assessment reference (masked): ${data.record.assessmentRefMasked}`,
    `Summary: ${data.record.discrepancySummary}`,
    `Notes: ${data.record.notes}`,
    '',
    `MISSING-EVIDENCE CHECKLIST (${data.evidenceChecklist.missingCount} missing of ${data.evidenceChecklist.totalCount}, ${data.evidenceChecklist.requiredMissingCount} required)`
  );

  if (data.evidenceChecklist.missingItems.length === 0) {
    lines.push('[x] All listed evidence items are marked gathered.');
  } else {
    data.evidenceChecklist.missingItems.forEach((item) => {
      lines.push(`[ ] [${item.priority.toUpperCase()}] (${item.custodian}) ${item.label}`);
    });
  }

  lines.push('', `GATHERED EVIDENCE (${data.evidenceChecklist.gatheredCount})`);
  if (data.evidenceChecklist.gatheredItems.length === 0) {
    lines.push('None marked gathered yet.');
  } else {
    data.evidenceChecklist.gatheredItems.forEach((item) => {
      lines.push(`[x] (${item.custodian}) ${item.label}`);
    });
  }

  lines.push('', 'CORRECTION REQUEST CHRONOLOGY');
  if (data.chronology.length === 0) {
    lines.push('No acknowledgement or follow-up events recorded yet.');
  } else {
    data.chronology.forEach((ev, idx) => {
      lines.push(
        `${idx + 1}. ${ev.date} | ${ev.statusLabel} | Channel: ${ev.channel} | Ref: ${ev.referenceMasked}`,
        `   Action: ${ev.summary}`,
        `   Response: ${ev.responseSummary}`
      );
    });
  }

  lines.push('', 'OFFICIAL CHANNELS & OWNERSHIP');
  data.routingChannels.forEach((c) => {
    lines.push(
      `${c.step}. ${c.name} — ${c.role}`,
      `   Owner: ${c.owner}`,
      `   URL: ${c.url}`,
      `   Source publication date: ${c.sourceDateLabel} | Last verified: ${c.lastReviewed || 'Needs manual review'}`,
      `   Source review: ${c.sourceReviewLabel}`,
      `   Source URL: ${c.sourceUrl}`
    );
  });

  lines.push('', 'PRIVACY NOTICE', data.privacyNotice);
  return lines.join('\n');
}

export function exportAsMarkdown(rawRecord, checkedIds = [], rawTimeline = [], exportedAt) {
  const data = buildExportPayload(rawRecord, checkedIds, rawTimeline, exportedAt);
  const missingRows = data.evidenceChecklist.missingItems.length
    ? data.evidenceChecklist.missingItems.map(
        (i) => `- [ ] **${i.priority.toUpperCase()}** _(${i.custodian})_ — ${i.label}`
      )
    : ['- All listed checklist items are marked gathered.'];

  const gatheredRows = data.evidenceChecklist.gatheredItems.length
    ? data.evidenceChecklist.gatheredItems.map((i) => `- [x] _(${i.custodian})_ — ${i.label}`)
    : ['- None marked gathered yet.'];

  const chronoRows = data.chronology.length
    ? [
        '| Date | Status | Channel | Reference (masked) | Summary | Response |',
        '| --- | --- | --- | --- | --- | --- |',
        ...data.chronology.map(
          (e) =>
            `| ${e.date} | ${e.statusLabel} | ${e.channel} | ${e.referenceMasked} | ${e.summary.replace(/\|/g, '/')} | ${e.responseSummary.replace(/\|/g, '/')} |`
        ),
      ]
    : ['_No acknowledgement or follow-up events recorded yet._'];

  const channelRows = data.routingChannels.map(
    (c) =>
      `${c.step}. **${c.name}** (${c.role}) — ${c.url}\n   - Owner: ${c.owner}\n   - Source publication date: ${c.sourceDateLabel} | Last verified: ${c.lastReviewed || 'Needs manual review'}\n   - Source review: ${c.sourceReviewLabel}\n   - Provenance: ${c.sourceUrl}`
  );

  return [
    `# ${data.tool}`,
    '',
    `> **Important:** ${data.verificationBoundary}`,
    '',
    `- **Exported at:** ${data.exportedAt}`,
    `- **Catalog reviewed on:** ${data.catalogReviewedOn}`,
    '',
    '## Record Details',
    `- **Portal:** ${data.record.portal} (Owner: ${data.record.portalOwner})`,
    `- **Portal status reported:** ${data.record.portalStatus}`,
    `- **Discrepancy type:** ${data.record.discrepancyType}`,
    `- **Batch era:** ${data.record.batchEra}`,
    `- **Training provider:** ${data.record.trainingProvider}`,
    `- **Provider changed:** ${data.record.providerChanged ? `Yes (${data.record.providerChangeReason}; previous: ${data.record.previousProvider}; handover: ${data.record.providerHandoverDate})` : 'No'}`,
    `- **Trade:** ${data.record.trade}`,
    `- **Batch:** ${data.record.batch}`,
    `- **Contract period:** ${data.record.contractStart} to ${data.record.contractEnd}`,
    `- **Assessment reference (masked):** ${data.record.assessmentRefMasked}`,
    `- **Summary:** ${data.record.discrepancySummary}`,
    '',
    `## Missing-Evidence Checklist (${data.evidenceChecklist.missingCount} missing / ${data.evidenceChecklist.totalCount} total)`,
    ...missingRows,
    '',
    '## Gathered Evidence',
    ...gatheredRows,
    '',
    '## Correction Request Chronology',
    ...chronoRows,
    '',
    '## Official Channels & Portal Ownership',
    ...channelRows,
    '',
    `_${data.privacyNotice}_`,
  ].join('\n');
}

export function exportAsJson(rawRecord, checkedIds = [], rawTimeline = [], exportedAt) {
  return JSON.stringify(buildExportPayload(rawRecord, checkedIds, rawTimeline, exportedAt), null, 2);
}
