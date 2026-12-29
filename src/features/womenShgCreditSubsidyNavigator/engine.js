/**
 * @file engine.js
 * @description Pure, deterministic routing, freshness, comparison, checklist,
 * privacy-safe grievance drafting, and admin staging logic (#7296).
 */

import {
  BASELINE_RECORDS,
  CHECKLIST_ITEMS,
  LENDER_TYPES,
  NAVIGATOR_META,
  STATES,
  VERIFIED_URLS,
} from './catalog.js';
import { csvEscapeCell, redactSensitiveText, sanitizePlainLine } from './privacy.js';
import {
  computeEffectiveStatus,
  isValidIsoDate,
  validateSourceRecordInput,
  validateStagingBundle,
} from './schema.js';

/**
 * Returns a state entry by code, falling back strictly to OTHER (never leaking another state).
 */
export function getStateByCode(stateCode) {
  const code = typeof stateCode === 'string' ? stateCode.trim().toUpperCase() : '';
  return STATES.find((s) => s.code === code) || STATES.find((s) => s.code === 'OTHER');
}

/**
 * Returns a lender type entry by ID.
 */
export function getLenderById(lenderId) {
  return LENDER_TYPES.find((l) => l.id === lenderId) || LENDER_TYPES[0];
}

/**
 * Enriches records with computed effective status relative to asOfDate.
 */
export function enrichRecords(records, asOfDate = NAVIGATOR_META.asOfDate) {
  const safeAsOf = isValidIsoDate(asOfDate) ? asOfDate : NAVIGATOR_META.asOfDate;
  return (Array.isArray(records) ? records : []).map((record) => ({
    ...record,
    effectiveStatus: computeEffectiveStatus(record, safeAsOf),
  }));
}

/**
 * Filters enriched records by category, effective status, jurisdiction text, area, and search query.
 */
export function filterRecords(records, filters = {}) {
  const category = filters.category || 'all';
  const status = filters.status || 'all';
  const area = filters.area || 'all';
  const query = sanitizePlainLine(filters.query || '', 120).toLowerCase();

  return records.filter((record) => {
    if (category !== 'all' && record.category !== category) return false;
    if (status !== 'all' && (record.effectiveStatus || record.status) !== status) return false;
    if (area !== 'all' && record.area !== 'both' && record.area !== area) return false;
    if (query) {
      const haystack = [
        record.id,
        record.title,
        record.jurisdiction,
        record.authority,
        record.summary,
        record.transparencyNote,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Computes admin/transparency health counts across all records.
 */
export function computeHealthSummary(records, asOfDate = NAVIGATOR_META.asOfDate) {
  const enriched = enrichRecords(records, asOfDate);
  const counts = {
    total: enriched.length,
    verified: 0,
    conflicting: 0,
    expired: 0,
    stale: 0,
    unverified: 0,
    unavailable: 0,
    historical: 0,
  };
  for (const r of enriched) {
    if (Object.hasOwn(counts, r.effectiveStatus)) {
      counts[r.effectiveStatus] += 1;
    }
  }
  return {
    ...counts,
    needsAttention:
      counts.conflicting +
      counts.expired +
      counts.stale +
      counts.unverified +
      counts.unavailable,
  };
}

/**
 * Jurisdiction-aware workflow router. Guarantees zero cross-state portal leakage
 * and explicitly explains Delhi/Chandigarh DAY-NRLM exclusion and credit uncertainty.
 */
export function routeShgWorkflow({
  stateCode = 'MH',
  areaType = 'rural',
  stage = 'formation',
  lenderId = 'scb',
  records = BASELINE_RECORDS,
  asOfDate = NAVIGATOR_META.asOfDate,
} = {}) {
  const state = getStateByCode(stateCode);
  const lender = getLenderById(lenderId);
  const safeArea = areaType === 'urban' ? 'urban' : 'rural';
  const enriched = enrichRecords(records, asOfDate);

  const isNrlmExcludedJurisdiction = !state.nrlmImplemented;
  const activeProgramme =
    safeArea === 'urban' || isNrlmExcludedJurisdiction ? 'DAY-NULM' : 'DAY-NRLM';

  const alerts = [];
  if (isNrlmExcludedJurisdiction && safeArea === 'rural') {
    alerts.push({
      level: 'warning',
      title: `DAY-NRLM is not implemented in ${state.name}`,
      message:
        'Per PIB (22 Jul 2025), DAY-NRLM covers India except Delhi and Chandigarh. This route switches you to DAY-NULM orientation; verify local rural/peri-urban livelihood programmes directly with your local authority.',
    });
  } else if (safeArea === 'urban') {
    alerts.push({
      level: 'info',
      title: 'Urban area routed to DAY-NULM orientation',
      message:
        'DAY-NRLM applies to rural households. Urban SHGs are handled by Urban Local Bodies (ULBs) under DAY-NULM. Urban-specific RF, interest subvention, and fees were not read in this guide.',
    });
  }

  if (stage === 'subsidy') {
    alerts.push({
      level: 'warning',
      title: 'PMFME continuation after September 2026 is unconfirmed',
      message:
        'PIB (22 May 2026) states PMFME was extended only till September 2026. Confirm with your State Nodal Agency (SNA) before relying on seed capital or individual subsidy availability.',
    });
  }

  if (stage === 'credit_support') {
    alerts.push({
      level: 'warning',
      title: 'Conflicting official Revolving Fund figures',
      message:
        '2025 and 2026 PIB releases list ₹20,000–₹30,000 per SHG, while the 6 Dec 2023 PIB explainer lists ₹10,000–₹15,000. Both are shown transparently; confirm with your BMMU.',
    });
  }

  alerts.push({
    level: 'info',
    title: 'Credit, funds, and subsidies are NOT guaranteed',
    message:
      'Every bank appraises loans independently. Interest subvention lowers interest cost — it does NOT waive loan repayment.',
  });

  // Strictly scope records to central/all-India + the selected state only (no cross-state leaks!)
  const otherStateNames = STATES.filter(
    (s) => s.code !== 'OTHER' && s.code !== state.code
  ).map((s) => s.name.toLowerCase());

  const scopedRecords = enriched.filter((rec) => {
    const j = (rec.jurisdiction || '').toLowerCase();
    const mentionsOtherState = otherStateNames.some((other) => j.includes(other));
    if (mentionsOtherState) return false;
    if (rec.area !== 'both' && activeProgramme === 'DAY-NULM' && rec.area === 'rural') {
      return rec.category === 'grievance';
    }
    if (stage === 'grievance') {
      return rec.category === 'grievance';
    }
    return rec.category === stage || rec.category === 'state_portal';
  });

  const stepMap = {
    formation:
      activeProgramme === 'DAY-NULM'
        ? [
            'Visit your Municipal Corporation / Urban Local Body (ULB) DAY-NULM cell to confirm urban SHG formation norms.',
            'Adopt Panchasutra-style discipline: regular meetings, savings, inter-loaning, repayment, and transparent books.',
            'Do not pay agents or middlemen any "SHG registration fee".',
          ]
        : [
            'Check household eligibility under SECC-2011 deprivation or Gram Sabha-vetted PIP.',
            `Contact your Block Mission Management Unit (BMMU) under ${state.srlmName}.`,
            'Practise Panchasutra consistently (regular meetings, savings, inter-loaning, timely repayment, updated books).',
            'Once ready, explore Village Organisation (VO) / Cluster Level Federation (CLF) affiliation.',
          ],
    bank_linkage: [
      'Pass a signed SHG resolution naming authorised office-bearers for the bank account.',
      `Approach a ${lender.name} branch directly (with BMMU/Bank Sakhi support if available).`,
      'Request the bank\'s written Schedule of Charges and confirm whether 7% (up to ₹3L) or MCLR/10% (₹3L–₹5L) interest subvention applies.',
      'Remember: bank credit appraisal is independent and sanction is never guaranteed.',
    ],
    training: [
      'Ask BMMU/CRP about farm livelihood training or non-farm enterprise guidance under SVEP / MED.',
      'For food-processing SHGs, check PMFME 1-day (8-hour) training status with your State Nodal Agency — verify continuation after Sept 2026.',
      'Keep attendance certificates and training notes for future federation or bank reviews.',
    ],
    credit_support: [
      'Verify the active Revolving Fund figure with BMMU (current PIB: ₹20,000–₹30,000 vs 2023 explainer: ₹10,000–₹15,000).',
      'Prepare a Micro Credit Plan (MCP) through your SHG and VO for CIF appraisal (current PIB: up to ₹2.50 lakh per SHG; repayable group loan).',
      'Treat RF as a group corpus that stays with the SHG, never a personal cash handout.',
      'Confirm interest subvention terms in writing before taking a bank loan.',
    ],
    subsidy: [
      'Confirm whether the scheme period is currently open — PMFME continuation beyond Sept 2026 is NOT confirmed in read sources.',
      'Distinguish SHG seed capital (₹40,000/member grant to federation, lent to member) from individual credit-linked subsidy (35% up to ₹10L, 10% own share, 3-year mirror account).',
      'Prepare member activity details (product, turnover, raw materials, marketing) ONLY for official SNA/federation collection.',
      'Do not pay application or handholding fees; PMFME FAQ explicitly states no fee is charged.',
    ],
    grievance: [
      'For bank delays, rejections, or missing interest subvention: submit a dated written complaint to the Branch Manager and keep the acknowledgement.',
      'If unresolved after 30 days, escalate to the Bank Principal Nodal Officer and then RBI Integrated Ombudsman (cms.rbi.org.in / 14440).',
      'For agent/DRP fee demands or mission delays: report to your District/State Mission office, SNA, or CPGRAMS (pgportal.gov.in).',
      'For copies of central guidelines or records, use RTI Online (rtionline.gov.in — central public authorities only).',
    ],
  };

  return {
    state,
    areaType: safeArea,
    stage,
    lender,
    activeProgramme,
    isNrlmExcludedJurisdiction,
    alerts,
    steps: stepMap[stage] || stepMap.formation,
    scopedRecords,
    portalLink: state.srlmUrl
      ? {
          label: isNrlmExcludedJurisdiction
            ? 'DAY-NULM Portal (MoHUA)'
            : state.srlmName,
          url: state.srlmUrl,
          status: state.portalStatus,
          note: state.note,
        }
      : {
          label: 'State SRLM Portal Not Indexed',
          url: '',
          status: 'unavailable',
          note: state.note,
        },
    nationalLinks: [
      { label: 'RBI CMS Ombudsman', url: VERIFIED_URLS.rbiCmsPortal },
      { label: 'CPGRAMS Grievances', url: VERIFIED_URLS.cpgramsPortal },
      { label: 'RTI Online (Central)', url: VERIFIED_URLS.rtiOnlinePortal },
    ],
  };
}

/**
 * Calculates document/evidence checklist readiness safely.
 */
export function calculateChecklistReadiness(doneIds, items = CHECKLIST_ITEMS) {
  const safeSet = new Set(Array.isArray(doneIds) ? doneIds : []);
  const total = items.length;
  const completed = items.filter((item) => safeSet.has(item.id)).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, percent };
}

/**
 * Generates a privacy-safe, plain-text grievance or follow-up draft with automatic
 * PII / OTP / IFSC / UPI / account-number redaction.
 */
export function buildGrievanceDraft({
  issueType = 'bank_delay_or_rejection',
  stateCode = 'MH',
  areaType = 'rural',
  officeOrBranch = '',
  incidentDate = '',
  summary = '',
} = {}) {
  const state = getStateByCode(stateCode);
  const errors = {};

  if (!summary || sanitizePlainLine(summary, 1600).length < 15) {
    errors.summary = 'Please describe the issue briefly (at least 15 characters). Do not include Aadhaar, bank account numbers, OTPs, or phone numbers.';
  }
  if (incidentDate && !isValidIsoDate(incidentDate)) {
    errors.incidentDate = 'Date must be in YYYY-MM-DD format or left blank.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, draftText: '', redactionCount: 0, escalationChannel: '' };
  }

  const officeRes = redactSensitiveText(officeOrBranch || 'Concerned Branch / BMMU / ULB Office', 160);
  const summaryRes = redactSensitiveText(summary, 1400);
  const totalRedactions = officeRes.redactionCount + summaryRes.redactionCount;

  const isBankIssue =
    issueType === 'bank_delay_or_rejection' || issueType === 'interest_subvention_missing';

  const escalationChannel = isBankIssue
    ? 'Step 1: Bank Branch Manager (keep dated receipt) → Step 2: Bank Principal Nodal Officer → Step 3 (after 30 days): RBI Integrated Ombudsman (https://cms.rbi.org.in/ | Helpline 14440).'
    : issueType === 'agent_fee_demand'
      ? 'Step 1: Block/District Mission Office & State Nodal Agency (do NOT pay any fee) → Step 2: CPGRAMS (https://pgportal.gov.in/).'
      : 'Step 1: Block/District Mission Office (BMMU/DMMU) or ULB → Step 2: CPGRAMS (https://pgportal.gov.in/) or RTI Online (https://rtionline.gov.in/, central authorities only).';

  const lines = [
    'INDEPENDENT DRAFT — NOT SUBMITTED BY CIVIC HELP SETU',
    'Review carefully before sending directly to the official authority.',
    '----------------------------------------------------------------',
    `Jurisdiction: ${state.name} (${areaType === 'urban' ? 'Urban / DAY-NULM' : state.nrlmImplemented ? 'Rural / DAY-NRLM' : 'DAY-NULM check — NRLM excluded'})`,
    `Issue Category: ${sanitizePlainLine(issueType, 60)}`,
    `Authority / Branch: ${officeRes.sanitized}`,
    `Incident / Application Date: ${incidentDate || 'Not specified'}`,
    '',
    'Subject: Request for written clarification / status review regarding SHG credit or scheme process',
    '',
    'Respected Sir / Madam,',
    '',
    'On behalf of our women Self-Help Group (SHG), I am writing to request a written update and resolution regarding the following matter:',
    '',
    summaryRes.sanitized,
    '',
    'Requested Action:',
    '1. Please provide a dated written acknowledgement of this communication.',
    '2. Please share the applicable official rule, missing requirement (if any), and expected timeline.',
    '3. If a fee is requested, please confirm in writing under which official circular it is authorised.',
    '',
    'Recommended Escalation Route (if unresolved):',
    escalationChannel,
    '',
    'Reminder: Do not attach OTPs, PINs, or unmasked identity documents to unverified contacts.',
  ];

  return {
    valid: true,
    errors: {},
    draftText: lines.join('\n'),
    redactionCount: totalRedactions,
    escalationChannel,
  };
}

/**
 * Adds or updates a record in the local admin staging list and logs the reason.
 */
export function upsertStagedRecord(currentRecords, rawInput, currentAuditLog = []) {
  const validation = validateSourceRecordInput(rawInput, { requireChangeReason: true });
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings,
      records: currentRecords,
      auditLog: currentAuditLog,
    };
  }

  const nextRec = validation.record;
  const list = Array.isArray(currentRecords) ? [...currentRecords] : [...BASELINE_RECORDS];
  const idx = list.findIndex((r) => r.id === nextRec.id);
  const action = idx >= 0 ? 'update' : 'create';

  if (idx >= 0) {
    list[idx] = nextRec;
  } else {
    list.unshift(nextRec);
  }

  const auditEntry = {
    at: new Date().toISOString().slice(0, 10),
    recordId: nextRec.id,
    action,
    reason: nextRec.changeReason,
  };

  return {
    ok: true,
    errors: {},
    warnings: validation.warnings,
    records: list,
    auditLog: [auditEntry, ...(Array.isArray(currentAuditLog) ? currentAuditLog : [])].slice(0, 50),
    savedRecord: nextRec,
    action,
  };
}

/**
 * Exports a sanitized JSON staging bundle suitable for pull-request review.
 */
export function exportBundleJson(records, auditLog = []) {
  return JSON.stringify(
    {
      schema: 'chs.women_shg_credit_subsidy_navigator.bundle.v1',
      issueNumber: NAVIGATOR_META.issueNumber,
      ruleVersion: NAVIGATOR_META.ruleVersion,
      exportedAt: new Date().toISOString(),
      disclaimer: 'Local browser staging export only — not live government data.',
      records: (Array.isArray(records) ? records : []).map((r) => ({
        id: r.id,
        title: r.title,
        category: r.category,
        jurisdiction: r.jurisdiction,
        area: r.area,
        authority: r.authority,
        sourceUrl: r.sourceUrl || '',
        status: r.status,
        lastVerifiedDate: r.lastVerifiedDate || '',
        publishedOn: r.publishedOn || '',
        periodEndsOn: r.periodEndsOn || '',
        continuationConfirmed: Boolean(r.continuationConfirmed),
        locator: r.locator || '',
        quote: r.quote || '',
        summary: r.summary || '',
        transparencyNote: r.transparencyNote || '',
        dataKind: r.dataKind || 'source_record',
      })),
      auditLog: Array.isArray(auditLog) ? auditLog.slice(0, 50) : [],
    },
    null,
    2
  );
}

/**
 * Exports records as formula-safe CSV.
 */
export function exportRecordsCsv(records) {
  const headers = [
    'id',
    'title',
    'category',
    'jurisdiction',
    'area',
    'authority',
    'status',
    'lastVerifiedDate',
    'periodEndsOn',
    'sourceUrl',
    'summary',
  ];
  const rows = [headers.map(csvEscapeCell).join(',')];
  for (const r of Array.isArray(records) ? records : []) {
    rows.push(
      [
        r.id,
        r.title,
        r.category,
        r.jurisdiction,
        r.area,
        r.authority,
        r.effectiveStatus || r.status,
        r.lastVerifiedDate,
        r.periodEndsOn,
        r.sourceUrl,
        r.summary,
      ]
        .map(csvEscapeCell)
        .join(',')
    );
  }
  return rows.join('\n');
}

/**
 * Parses and validates an imported JSON staging bundle safely.
 */
export function importBundleJson(rawJson) {
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return { valid: false, error: 'Paste a JSON staging bundle before importing.', records: [] };
  }
  try {
    const parsed = JSON.parse(rawJson);
    return validateStagingBundle(parsed);
  } catch {
    return { valid: false, error: 'Invalid JSON syntax. Please verify the exported bundle.', records: [] };
  }
}
