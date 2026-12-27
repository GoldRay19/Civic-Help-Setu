/**
 * @file workspaceEngine.js
 * @description Deterministic engine for published fee order freshness evaluation,
 * jurisdiction boundary checks, baseline receipt reconciliation (reusing
 * SchoolFeeComplaintOrganizerService), duplicate detection, validation,
 * permission-checked review workflow, auditable change logs, and redacted exports (#6094).
 */

import { SchoolFeeComplaintOrganizerService } from '../../services/schoolFeeComplaintOrganizerService.js';
import {
  AUTHORITY_PROFILES,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_BY_JURISDICTION,
  STALE_AFTER_DAYS,
  VERIFICATION_STATUS_META,
} from './catalog.js';
import {
  csvSafeCell,
  deepRedactObject,
  inspectSensitiveData,
  isSafeHttpUrl,
  isVerifiedOfficialGovUrl,
  maskReference,
  redactSensitiveText,
  sanitizePlainText,
} from './privacy.js';

const baselineOrganizer = new SchoolFeeComplaintOrganizerService();

export const ALLOWED_REVIEWER_ROLES = Object.freeze(['reviewer', 'moderator', 'admin']);

export const REVIEW_STATUS_OPTIONS = Object.freeze([
  'verified_official',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
  'unverified',
]);

function parseIsoDate(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function daysBetweenIso(earlierIso, laterIso = DEFAULT_REFERENCE_DATE) {
  const a = parseIsoDate(earlierIso);
  const b = parseIsoDate(laterIso);
  if (!a || !b) return null;
  return Math.floor((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function getAuthorityProfile(jurisdictionCode) {
  return (
    AUTHORITY_PROFILES.find((item) => item.state === jurisdictionCode) || null
  );
}

export function getChecklistForJurisdiction(jurisdictionCode) {
  return EVIDENCE_CHECKLIST_BY_JURISDICTION[jurisdictionCode] || [];
}

export function getOrdersForJurisdiction(orders, jurisdictionCode) {
  return (Array.isArray(orders) ? orders : []).filter(
    (order) => order.jurisdiction === jurisdictionCode,
  );
}

export function evaluateOrderHealth(
  order,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS,
) {
  if (!order) {
    return {
      effectiveStatus: 'unverified',
      meta: VERIFICATION_STATUS_META.unverified,
      daysSinceVerified: null,
      isStale: true,
      isExpired: false,
      isOfficialGovUrl: false,
      isSafeUrl: false,
      flags: ['MISSING_ORDER'],
      warnings: ['No published fee order selected.'],
    };
  }

  const daysSinceVerified = daysBetweenIso(order.lastVerified, referenceDate);
  const isStale =
    daysSinceVerified === null || daysSinceVerified > staleAfterDays;
  const effectiveToDate = parseIsoDate(order.effectiveTo);
  const refDate = parseIsoDate(referenceDate);
  const isExpired = Boolean(
    effectiveToDate && refDate && effectiveToDate.getTime() < refDate.getTime(),
  );
  const isSafeUrl = isSafeHttpUrl(order.sourceUrl);
  const isOfficialGovUrl = isVerifiedOfficialGovUrl(order.sourceUrl);
  const hasMissingPages =
    Array.isArray(order.missingPages) && order.missingPages.length > 0;

  const flags = [];
  const warnings = [];

  if (!isSafeUrl) {
    flags.push('INVALID_SOURCE_URL');
    warnings.push('Source URL is missing or not HTTPS.');
  } else if (!isOfficialGovUrl) {
    flags.push('NON_GOV_SOURCE_URL');
    warnings.push('Source URL is not on a .gov.in or .nic.in domain; verify authenticity independently.');
  }

  if (order.verificationStatus === 'superseded') {
    flags.push('SUPERSEDED');
    warnings.push('This order is marked superseded by a newer version.');
  }
  if (order.verificationStatus === 'conflicting' || order.conflictingWithId) {
    flags.push('CONFLICTING');
    warnings.push('Conflicting circular exists; do not assume one figure overrides the other.');
  }
  if (order.verificationStatus === 'unavailable') {
    flags.push('UNAVAILABLE');
    warnings.push('Official source was unavailable at last check.');
  }
  if (hasMissingPages || order.verificationStatus === 'incomplete') {
    flags.push('INCOMPLETE');
    warnings.push(
      hasMissingPages
        ? `Missing annexure/pages: ${order.missingPages.join(', ')}.`
        : 'Record extract is marked incomplete.',
    );
  }
  if (isStale) {
    flags.push('STALE');
    warnings.push(
      daysSinceVerified === null
        ? 'Last-verified date is missing or invalid.'
        : `Last verified ${daysSinceVerified} days ago (threshold: ${staleAfterDays} days).`,
    );
  }
  if (isExpired) {
    flags.push('EXPIRED_PERIOD');
    warnings.push(`Effective period ended on ${order.effectiveTo}. Confirm whether a newer order applies.`);
  }
  if (order.verificationStatus === 'unverified') {
    flags.push('UNVERIFIED');
    warnings.push('This record is unverified and pending official-source review.');
  }

  let effectiveStatus = order.verificationStatus || 'unverified';
  if (effectiveStatus === 'verified_official') {
    if (flags.includes('CONFLICTING')) effectiveStatus = 'conflicting';
    else if (flags.includes('UNAVAILABLE')) effectiveStatus = 'unavailable';
    else if (flags.includes('INCOMPLETE')) effectiveStatus = 'incomplete';
    else if (flags.includes('STALE')) effectiveStatus = 'stale';
  }

  return {
    effectiveStatus,
    meta: VERIFICATION_STATUS_META[effectiveStatus] || VERIFICATION_STATUS_META.unverified,
    daysSinceVerified,
    isStale,
    isExpired,
    isOfficialGovUrl,
    isSafeUrl,
    flags,
    warnings,
  };
}

export function checkJurisdictionBoundary(activeJurisdiction, order) {
  if (!order) {
    return { matches: false, code: 'NO_ORDER', message: 'Select a published fee order first.' };
  }
  if (order.jurisdiction !== activeJurisdiction) {
    return {
      matches: false,
      code: 'JURISDICTION_MISMATCH',
      message: `Selected order belongs to ${order.jurisdiction}, not ${activeJurisdiction}. Never combine rules or fee orders across different education authorities.`,
    };
  }
  return { matches: true, code: 'MATCH', message: `Order matches active jurisdiction ${activeJurisdiction}.` };
}

export function detectDuplicateOrder(existingOrders, candidate) {
  const normOrderNo = sanitizePlainText(candidate.orderNumber, 120).toLowerCase();
  const normTitle = sanitizePlainText(candidate.title, 200).toLowerCase();
  const normYear = sanitizePlainText(candidate.academicYear, 20).toLowerCase();
  const jurisdiction = sanitizePlainText(candidate.jurisdiction, 20);

  return (existingOrders || []).filter((existing) => {
    if (candidate.id && existing.id === candidate.id) return false;
    const sameJurisdiction = existing.jurisdiction === jurisdiction;
    const sameOrderNo =
      normOrderNo &&
      sanitizePlainText(existing.orderNumber, 120).toLowerCase() === normOrderNo;
    const sameTitleAndYear =
      sameJurisdiction &&
      normTitle &&
      sanitizePlainText(existing.title, 200).toLowerCase() === normTitle &&
      sanitizePlainText(existing.academicYear, 20).toLowerCase() === normYear;
    return (sameJurisdiction && sameOrderNo) || sameTitleAndYear;
  });
}

export function detectDuplicateReceipt(savedReceipts, candidate) {
  const normRef = sanitizePlainText(candidate.receiptRef, 80).toLowerCase();
  const normDate = sanitizePlainText(candidate.receiptDate, 20);
  const candidateTotal = (candidate.receiptItems || []).reduce(
    (sum, item) => sum + (Number(item.amountINR) || 0),
    0,
  );

  return (savedReceipts || []).filter((entry) => {
    if (candidate.id && entry.id === candidate.id) return false;
    const sameRefAndDate =
      normRef &&
      sanitizePlainText(entry.receiptRef, 80).toLowerCase() === normRef &&
      entry.receiptDate === normDate;
    const sameDateTotalAndSchool =
      entry.receiptDate === normDate &&
      Number(entry.totalChargedINR) === candidateTotal &&
      candidateTotal > 0 &&
      sanitizePlainText(entry.schoolLabel, 120).toLowerCase() ===
        sanitizePlainText(candidate.schoolLabel, 120).toLowerCase();
    return sameRefAndDate || sameDateTotalAndSchool;
  });
}

export function validateFeeOrderRecord(candidate, existingOrders = []) {
  const errors = [];
  const warnings = [];

  const orderNumber = sanitizePlainText(candidate?.orderNumber, 120);
  const title = sanitizePlainText(candidate?.title, 200);
  const issuingAuthority = sanitizePlainText(candidate?.issuingAuthority, 200);
  const jurisdiction = sanitizePlainText(candidate?.jurisdiction, 20);
  const academicYear = sanitizePlainText(candidate?.academicYear, 20);
  const sourceUrl = String(candidate?.sourceUrl ?? '').trim();
  const publishedDate = String(candidate?.publishedDate ?? '').trim();
  const effectiveFrom = String(candidate?.effectiveFrom ?? '').trim();
  const effectiveTo = String(candidate?.effectiveTo ?? '').trim();
  const lineItems = Array.isArray(candidate?.lineItems) ? candidate.lineItems : [];

  if (!orderNumber) errors.push('Order number / circular reference is required.');
  if (title.length < 5) errors.push('Order title must be at least 5 characters.');
  if (!issuingAuthority) errors.push('Issuing authority is required.');
  if (!getAuthorityProfile(jurisdiction)) {
    errors.push('Select a supported jurisdiction boundary.');
  }
  if (!/^\d{4}-\d{2}$/.test(academicYear)) {
    errors.push('Academic year must use YYYY-YY format (for example, 2026-27).');
  }
  if (!isSafeHttpUrl(sourceUrl)) {
    errors.push('Source URL must be a valid HTTPS link.');
  } else if (!isVerifiedOfficialGovUrl(sourceUrl)) {
    warnings.push('Source URL is not a .gov.in or .nic.in domain; reviewers should verify authority status.');
  }

  const pub = parseIsoDate(publishedDate);
  const effFrom = parseIsoDate(effectiveFrom);
  const effTo = effectiveTo ? parseIsoDate(effectiveTo) : null;
  if (!pub) errors.push('Published date must be a valid YYYY-MM-DD date.');
  if (!effFrom) errors.push('Effective-from date must be a valid YYYY-MM-DD date.');
  if (effectiveTo && !effTo) errors.push('Effective-to date must be a valid YYYY-MM-DD date.');
  if (effFrom && effTo && effTo.getTime() < effFrom.getTime()) {
    errors.push('Effective-to date cannot be earlier than effective-from date.');
  }

  const validItems = lineItems.filter((item) => sanitizePlainText(item?.headName, 120));
  if (validItems.length === 0) {
    errors.push('Add at least one fee head line item.');
  }
  for (const item of validItems) {
    const amt = Number(item.amountINR);
    if (!Number.isFinite(amt) || amt < 0) {
      errors.push(`Invalid amount for "${sanitizePlainText(item.headName, 80)}": must be a non-negative number.`);
    }
  }

  const piiCheck = inspectSensitiveData(
    `${title} ${issuingAuthority} ${candidate?.notes || ''}`,
  );
  if (piiCheck.hasSensitiveData) {
    errors.push(
      `Public order records must not contain sensitive identifiers (${piiCheck.categories.join(', ')}).`,
    );
  }

  const duplicates = detectDuplicateOrder(existingOrders, {
    ...candidate,
    orderNumber,
    title,
    jurisdiction,
    academicYear,
  });
  if (duplicates.length > 0) {
    errors.push(
      `Possible duplicate record detected: matches "${duplicates[0].orderNumber}" (${duplicates[0].title}). Preserve versions instead of duplicating.`,
    );
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    duplicateIds: duplicates.map((d) => d.id),
  };
}

export function compareReceiptAgainstOrder({
  activeJurisdiction,
  order,
  receiptItems = [],
  partialPaymentINR = 0,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const boundary = checkJurisdictionBoundary(activeJurisdiction, order);
  const health = evaluateOrderHealth(order, referenceDate);

  const normalizedOrderItems = (order?.lineItems || []).map((item) => ({
    headName: sanitizePlainText(item.headName, 120),
    amountINR: Number(item.amountINR) || 0,
    mandatory: Boolean(item.mandatory),
  }));

  const normalizedReceiptItems = (receiptItems || [])
    .filter((item) => sanitizePlainText(item.headName, 120))
    .map((item) => ({
      headName: sanitizePlainText(item.headName, 120),
      amountINR: Number(item.amountINR) || 0,
    }));

  // Reuse existing repository service for baseline line-by-line reconciliation.
  const baseline = baselineOrganizer.reconcileFeeReceipts(
    normalizedOrderItems,
    normalizedReceiptItems,
  );

  // Detect optional/unbilled order heads for full transparency.
  const receiptHeadSet = new Set(
    normalizedReceiptItems.map((i) => i.headName.toLowerCase()),
  );
  const notBilledOnReceipt = normalizedOrderItems
    .filter((item) => !receiptHeadSet.has(item.headName.toLowerCase()))
    .map((item) => ({
      headName: item.headName,
      orderAmountINR: item.amountINR,
      mandatory: item.mandatory,
    }));

  const partialPaid = Math.max(0, Number(partialPaymentINR) || 0);
  const netBalanceAfterPartialINR = baseline.totalChargedINR - partialPaid;

  const isComparisonBlocked = !boundary.matches;

  return {
    ...baseline,
    isComparisonBlocked,
    boundary,
    orderHealth: health,
    notBilledOnReceipt,
    partialPaymentINR: partialPaid,
    netBalanceAfterPartialINR,
    origin: 'user_entered',
    isOfficialDetermination: false,
    isOfficialStatus: false,
    determinationStatus: 'CITIZEN_PREPARATION_ONLY_NOT_OFFICIAL_FINDING',
  };
}

export function canReviewRecord(actor = {}, record = {}) {
  const role = String(actor.role || '').toLowerCase();
  const actorJurisdiction = actor.jurisdiction || '';

  if (!ALLOWED_REVIEWER_ROLES.includes(role)) {
    return {
      allowed: false,
      reason: 'Only reviewer, moderator, or admin roles can update public record verification status.',
    };
  }
  if (
    role !== 'admin' &&
    actorJurisdiction !== '*' &&
    record.jurisdiction &&
    actorJurisdiction !== record.jurisdiction
  ) {
    return {
      allowed: false,
      reason: `Reviewer jurisdiction (${actorJurisdiction || 'none'}) does not match record jurisdiction (${record.jurisdiction}).`,
    };
  }
  return { allowed: true, reason: '' };
}

export function applyReviewAction({
  actor,
  record,
  newStatus,
  note,
  timestamp = new Date().toISOString(),
}) {
  const perm = canReviewRecord(actor, record);
  if (!perm.allowed) {
    return { ok: false, error: perm.reason, record, auditEntry: null };
  }
  if (!REVIEW_STATUS_OPTIONS.includes(newStatus)) {
    return {
      ok: false,
      error: `Unsupported verification status: ${newStatus}.`,
      record,
      auditEntry: null,
    };
  }
  const cleanNote = redactSensitiveText(sanitizePlainText(note, 400)).text;
  if (cleanNote.length < 5) {
    return {
      ok: false,
      error: 'Reviewer note must be at least 5 characters explaining the verification decision.',
      record,
      auditEntry: null,
    };
  }

  const dateOnly = timestamp.slice(0, 10);
  const previousStatus = record.verificationStatus || 'unverified';
  const nextRecord = {
    ...record,
    verificationStatus: newStatus,
    lastVerified: dateOnly,
    amendmentHistory: [
      ...(record.amendmentHistory || []),
      {
        date: dateOnly,
        version: `${record.version || '1.0'}-r${(record.amendmentHistory || []).length + 1}`,
        summary: `[${previousStatus} -> ${newStatus}] ${cleanNote}`,
        actorRole: actor.role,
      },
    ],
  };

  const auditEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp,
    actorRole: actor.role,
    jurisdiction: record.jurisdiction,
    recordId: record.id,
    action: 'REVIEW_STATUS_UPDATED',
    previousStatus,
    newStatus,
    note: cleanNote,
  };

  return { ok: true, error: null, record: nextRecord, auditEntry };
}

export function getChecklistProgress(checklist, checkedIds = {}) {
  const items = Array.isArray(checklist) ? checklist : [];
  const required = items.filter((i) => i.required);
  const completedAll = items.filter((i) => Boolean(checkedIds[i.id])).length;
  const completedRequired = required.filter((i) => Boolean(checkedIds[i.id])).length;
  const percent =
    items.length === 0 ? 0 : Math.round((completedAll / items.length) * 100);
  return {
    total: items.length,
    completed: completedAll,
    requiredTotal: required.length,
    requiredCompleted: completedRequired,
    percent,
  };
}

export function buildRedactedClarificationMemo({
  jurisdictionProfile,
  order,
  receiptMeta,
  comparison,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const schoolLabel = redactSensitiveText(
    sanitizePlainText(receiptMeta?.schoolLabel || '[School Name]', 120),
  ).text;
  const campusLabel = redactSensitiveText(
    sanitizePlainText(receiptMeta?.campusLabel || '[Campus Name]', 120),
  ).text;
  const gradeLabel = redactSensitiveText(
    sanitizePlainText(receiptMeta?.gradeLabel || '[Class/Section]', 60),
  ).text;
  const maskedRef = maskReference(receiptMeta?.receiptRef);

  const lines = [
    `Date: ${referenceDate}`,
    'To: The Principal / School Management Committee',
    `School: ${schoolLabel}`,
    `Campus: ${campusLabel}`,
    `Jurisdiction Reference: ${jurisdictionProfile ? `${jurisdictionProfile.stateName} (${jurisdictionProfile.state}) — ${jurisdictionProfile.committeeName}` : 'Unverified'}`,
    '',
    `Subject: Request for written clarification on fee receipt ${maskedRef} (${gradeLabel})`,
    '',
    'Respected Principal / Management,',
    '',
    `I am requesting a written line-item clarification comparing our receipt dated ${receiptMeta?.receiptDate || '[Date]'} with published fee order reference "${order?.orderNumber || '[Order Ref]'}" (effective ${order?.effectiveFrom || '[Date]'} to ${order?.effectiveTo || '[Date]'}).`,
    '',
    'Summary of arithmetic differences noted (not a legal finding):',
  ];

  if (comparison?.discrepancies?.length) {
    for (const d of comparison.discrepancies) {
      lines.push(
        `- ${d.headName}: Order reference Rs. ${d.sanctionedAmountINR}, Receipt Rs. ${d.chargedAmountINR} (Variance: Rs. ${d.differenceINR}).`,
      );
    }
  }
  if (comparison?.unexplainedCharges?.length) {
    for (const u of comparison.unexplainedCharges) {
      lines.push(
        `- ${u.headName}: Receipt Rs. ${u.amountChargedINR} (Not listed in the selected published order extract).`,
      );
    }
  }
  if (
    !comparison?.discrepancies?.length &&
    !comparison?.unexplainedCharges?.length
  ) {
    lines.push('- No arithmetic variances found against the selected reference order.');
  }

  lines.push('');
  lines.push(
    'Please share the governing approved circular or committee order authorizing these amounts and confirm whether any adjustments apply.',
  );
  lines.push('');
  lines.push('Thank you,');
  lines.push('[Parent / Guardian — add private contact details only outside this public tool]');
  lines.push('');
  lines.push(
    'Note: Draft prepared via Civic Help Setu (independent civic tool). Not an official complaint, notice, or legal determination.',
  );

  return lines.join('\n');
}

export function buildTextSummaryExport({
  jurisdictionProfile,
  order,
  receiptMeta,
  comparison,
  checklist,
  checkedIds,
  timeline,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeSchool = redactSensitiveText(receiptMeta?.schoolLabel || 'Not provided').text;
  const safeNotes = redactSensitiveText(receiptMeta?.evidenceNotes || 'None').text;
  const maskedRef = maskReference(receiptMeta?.receiptRef);
  const health = comparison?.orderHealth || evaluateOrderHealth(order, referenceDate);

  const lines = [
    'SCHOOL FEE RECEIPT DISPUTE & PUBLISHED ORDER COMPARISON SUMMARY',
    '================================================================',
    `Prepared on: ${referenceDate}`,
    'Origin: USER_ENTERED_PREPARATION (NOT OFFICIAL CASE STATUS / NOT A LEGAL FINDING)',
    `Jurisdiction: ${jurisdictionProfile ? `${jurisdictionProfile.stateName} (${jurisdictionProfile.state})` : 'Unverified'}`,
    `Competent Authority Reference: ${jurisdictionProfile?.committeeName || 'Unverified / Not listed'}`,
    `Official Portal URL: ${jurisdictionProfile?.complaintPortalUrl || 'Unverified'}`,
    '',
    'PUBLISHED FEE ORDER REFERENCE',
    `Order No: ${order?.orderNumber || 'None selected'} (v${order?.version || '?'})`,
    `Title: ${order?.title || 'None'}`,
    `Source URL: ${order?.sourceUrl || 'Unverified'}`,
    `Effective Period: ${order?.effectiveFrom || '?'} to ${order?.effectiveTo || '?'}`,
    `Last Verified: ${order?.lastVerified || 'Unverified'} | Status: ${health.effectiveStatus}`,
    ...(health.warnings.length ? [`Source Flags: ${health.warnings.join(' | ')}`] : []),
    '',
    'RECEIPT COMPARISON (ARITHMETIC ONLY)',
    `School Label: ${safeSchool}`,
    `Masked Receipt Ref: ${maskedRef}`,
    `Receipt Date: ${receiptMeta?.receiptDate || 'Not provided'}`,
    `Total per Selected Order: Rs. ${comparison?.totalSanctionedINR ?? 0}`,
    `Total Charged on Receipt: Rs. ${comparison?.totalChargedINR ?? 0}`,
    `Net Variance: Rs. ${comparison?.netVarianceINR ?? 0}`,
    `Partial Payment Noted: Rs. ${comparison?.partialPaymentINR ?? 0}`,
    '',
    'CHECKLIST PROGRESS',
    ...(checklist || []).map(
      (item) => `${checkedIds?.[item.id] ? '[x]' : '[ ]'} (${item.required ? 'Required' : 'Optional'}) ${item.label}`,
    ),
    '',
    'CHRONOLOGY (USER-ENTERED LOG)',
    ...(timeline?.length
      ? timeline.map(
          (entry) =>
            `${entry.date} [${entry.origin === 'official_source_reference' ? 'Official ref' : 'User note'}] ${redactSensitiveText(entry.text).text}`,
        )
      : ['No chronology entries recorded.']),
    '',
    'NOTES (REDACTED)',
    safeNotes,
    '',
    'DISCLAIMER: Independent civic-information summary. Do not attach raw Aadhaar, OTP, password, or bank credentials.',
  ];

  return lines.join('\n');
}

export function buildJsonSummaryExport({
  jurisdictionProfile,
  order,
  receiptMeta,
  comparison,
  checklist,
  checkedIds,
  timeline,
  auditLog,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const payload = {
    schemaVersion: '1.0',
    preparedOn: referenceDate,
    isOfficialStatus: false,
    isOfficialDetermination: false,
    origin: 'user_entered',
    disclaimer:
      'Independent civic-information preparation export. Never official case status or legal finding.',
    jurisdiction: jurisdictionProfile
      ? {
          code: jurisdictionProfile.state,
          name: jurisdictionProfile.stateName,
          committeeName: jurisdictionProfile.committeeName,
          actName: jurisdictionProfile.actName,
          complaintPortalUrl: jurisdictionProfile.complaintPortalUrl,
        }
      : null,
    orderReference: order
      ? {
          id: order.id,
          orderNumber: order.orderNumber,
          version: order.version,
          academicYear: order.academicYear,
          sourceUrl: order.sourceUrl,
          effectiveFrom: order.effectiveFrom,
          effectiveTo: order.effectiveTo,
          lastVerified: order.lastVerified,
          effectiveStatus: comparison?.orderHealth?.effectiveStatus || order.verificationStatus,
          missingPages: order.missingPages || [],
          warnings: comparison?.orderHealth?.warnings || [],
        }
      : null,
    receiptSummary: {
      maskedReceiptRef: maskReference(receiptMeta?.receiptRef),
      receiptDate: receiptMeta?.receiptDate || null,
      schoolLabel: receiptMeta?.schoolLabel || '',
      campusLabel: receiptMeta?.campusLabel || '',
      gradeLabel: receiptMeta?.gradeLabel || '',
      evidenceNotes: receiptMeta?.evidenceNotes || '',
    },
    comparison: comparison
      ? {
          totalSanctionedINR: comparison.totalSanctionedINR,
          totalChargedINR: comparison.totalChargedINR,
          netVarianceINR: comparison.netVarianceINR,
          partialPaymentINR: comparison.partialPaymentINR,
          discrepancies: comparison.discrepancies,
          unexplainedCharges: comparison.unexplainedCharges,
          notBilledOnReceipt: comparison.notBilledOnReceipt,
        }
      : null,
    checklist: (checklist || []).map((item) => ({
      id: item.id,
      required: item.required,
      checked: Boolean(checkedIds?.[item.id]),
      label: item.label,
    })),
    timeline: (timeline || []).map((entry) => ({
      date: entry.date,
      origin: entry.origin,
      text: entry.text,
    })),
    auditLog: (auditLog || []).slice(0, 20),
  };

  return JSON.stringify(deepRedactObject(payload), null, 2);
}

export function buildCsvComparisonExport(comparison, order) {
  const headers = [
    'Order Number',
    'Fee Head',
    'Category',
    'Order Amount (INR)',
    'Receipt Amount (INR)',
    'Variance (INR)',
    'Status Label',
  ];
  const rows = [headers.map(csvSafeCell).join(',')];

  for (const d of comparison?.discrepancies || []) {
    rows.push(
      [
        order?.orderNumber || '',
        d.headName,
        d.nature,
        d.sanctionedAmountINR,
        d.chargedAmountINR,
        d.differenceINR,
        'USER_COMPARISON_NOT_OFFICIAL_FINDING',
      ]
        .map(csvSafeCell)
        .join(','),
    );
  }

  for (const u of comparison?.unexplainedCharges || []) {
    rows.push(
      [
        order?.orderNumber || '',
        u.headName,
        'UNLISTED_ON_ORDER',
        0,
        u.amountChargedINR,
        u.amountChargedINR,
        'USER_COMPARISON_NOT_OFFICIAL_FINDING',
      ]
        .map(csvSafeCell)
        .join(','),
    );
  }

  for (const n of comparison?.notBilledOnReceipt || []) {
    rows.push(
      [
        order?.orderNumber || '',
        n.headName,
        'NOT_BILLED_ON_RECEIPT',
        n.orderAmountINR,
        0,
        -n.orderAmountINR,
        'OPTIONAL_OR_UNBILLED',
      ]
        .map(csvSafeCell)
        .join(','),
    );
  }

  return rows.join('\n');
}
