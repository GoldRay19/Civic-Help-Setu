/**
 * @file auditEngine.js
 * @description Deterministic fee schedule resolution, receipt line-item audit,
 * bundled/optional/missing-receipt classification, dispute case tracking, and
 * privacy-redacted printable summary builder (#5494).
 */

import {
  CHARGE_CATEGORIES,
  CHARGE_CATEGORY_META,
  CATALOG_DATA_DISCLOSURE,
  COMPLAINT_STATUSES,
  DISPUTE_CATEGORIES,
  FACILITIES,
  FACILITY_CLASS_META,
  FEE_SCHEDULES,
  GRIEVANCE_CHANNELS,
  LOCAL_AUTHORITIES,
} from './catalog.js';
import { isSafeHttpUrl, redactCaseForExport, redactTextForExport } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function labelScheduleStatus(status, isSyntheticSchedule) {
  if (!isSyntheticSchedule) return status;
  const exampleStatuses = {
    optional_service_verified: 'optional_service_listed_in_example',
    exceeds_published_schedule: 'exceeds_example_schedule',
    below_published_schedule: 'below_example_schedule',
    matches_published_schedule: 'matches_example_schedule',
  };
  return exampleStatuses[status] || status;
}

export function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const dt = new Date(`${value.trim()}T00:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === value.trim();
}

export function getAuthorityById(authorityId) {
  return LOCAL_AUTHORITIES.find((a) => a.id === authorityId) || null;
}

export function getFacilitiesForAuthority(authorityId) {
  return FACILITIES.filter((f) => f.authorityId === authorityId);
}

export function getFacilityById(facilityId) {
  return FACILITIES.find((f) => f.id === facilityId) || null;
}

export function getSchedulesForFacility({ authorityId, facilityId, facilityClass }) {
  return FEE_SCHEDULES.filter((s) => {
    if (authorityId && s.authorityId !== authorityId) return false;
    if (facilityId && s.facilityId !== facilityId) return false;
    if (facilityClass && s.facilityClass !== facilityClass) return false;
    return true;
  }).sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

/**
 * Resolves the applicable published fee schedule for a given authority, facility (or facilityClass),
 * and service date. Surfaces superseded/revised schedule context clearly.
 */
export function findApplicableSchedule({ authorityId, facilityId, facilityClass, serviceDate }) {
  const candidates = getSchedulesForFacility({ authorityId, facilityId, facilityClass });
  if (candidates.length === 0) {
    return {
      status: 'no_published_schedule',
      schedule: null,
      allVersions: [],
      revisionNote:
        'No published fee schedule is catalogued yet for this facility selection. Unmatched charges are treated as unverified pending official schedule verification.',
    };
  }

  const normalizedDate = isValidIsoDate(serviceDate) ? serviceDate.trim() : null;
  let active = null;
  if (normalizedDate) {
    active =
      candidates.find(
        (s) => s.effectiveFrom <= normalizedDate && normalizedDate <= s.effectiveTo,
      ) || null;
  }

  if (!active) {
    const latest = candidates[candidates.length - 1];
    return {
      status: normalizedDate ? 'outside_effective_period' : 'latest_fallback',
      schedule: latest,
      allVersions: candidates,
      revisionNote: normalizedDate
        ? `Service date ${normalizedDate} falls outside catalogued effective windows; showing ${latest.scheduleVersion} (${latest.effectiveFrom} to ${latest.effectiveTo}) for reference only.`
        : `Showing latest catalogued version ${latest.scheduleVersion}.`,
    };
  }

  let revisionNote = '';
  if (active.isRevised && active.supersedesScheduleId) {
    const prior = candidates.find((s) => s.id === active.supersedesScheduleId);
    revisionNote = prior
      ? `Revised schedule (${active.scheduleVersion}) applies on ${normalizedDate}, replacing ${prior.scheduleVersion} (ended ${prior.effectiveTo}).`
      : `Revised schedule (${active.scheduleVersion}) applies on ${normalizedDate}.`;
  } else if (active.supersededById) {
    const newer = candidates.find((s) => s.id === active.supersededById);
    revisionNote = newer
      ? `Service date ${normalizedDate} falls under historical schedule ${active.scheduleVersion} (later superseded by ${newer.scheduleVersion} from ${newer.effectiveFrom}).`
      : `Historical schedule ${active.scheduleVersion} applies on ${normalizedDate}.`;
  }

  return {
    status: active.supersededById ? 'superseded_period_match' : 'matched',
    schedule: active,
    allVersions: candidates,
    revisionNote,
  };
}

/**
 * Classifies and compares receipt line items against the selected schedule data.
 * Guarantee: never labels a charge "illegal" solely because it is absent from an incomplete schedule.
 */
export function auditReceiptLineItems({
  lineItems = [],
  schedule = null,
  receiptPresent = true,
} = {}) {
  const scheduleItems = schedule?.items || [];
  const isIncompleteSchedule = !schedule || schedule.scheduleCompleteness !== 'complete';
  const isSyntheticSchedule = schedule?.dataProvenance === 'synthetic_fixture';
  const scheduleRateLabel =
    isSyntheticSchedule ? 'example schedule rate' : 'published schedule rate';

  const summary = {
    totalBilledInr: 0,
    matchedScheduleTotalInr: 0,
    statutoryBilledInr: 0,
    optionalBilledInr: 0,
    donationBilledInr: 0,
    unverifiedBilledInr: 0,
    verifiableOverchargeInr: 0,
    disputedOptionalInr: 0,
    bundledUnitemizedInr: 0,
    unverifiedAbsentCount: 0,
    missingReceiptFlag: receiptPresent === false,
  };

  const auditedItems = lineItems.map((raw, index) => {
    const billedAmount = Math.max(0, Number(raw.billedAmount) || 0);
    const label = String(raw.label || `Line item ${index + 1}`).trim();
    const declaredCategory = Object.values(CHARGE_CATEGORIES).includes(raw.chargeCategory)
      ? raw.chargeCategory
      : CHARGE_CATEGORIES.UNVERIFIED_CHARGE;

    const matchedScheduleItem = raw.scheduleItemCode
      ? scheduleItems.find((item) => item.code === raw.scheduleItemCode) || null
      : null;

    const effectiveCategory = matchedScheduleItem
      ? matchedScheduleItem.chargeCategory
      : declaredCategory;
    const totalsCategory = raw.isBundled
      ? CHARGE_CATEGORIES.UNVERIFIED_CHARGE
      : effectiveCategory;

    summary.totalBilledInr += billedAmount;
    if (totalsCategory === CHARGE_CATEGORIES.STATUTORY_FEE) {
      summary.statutoryBilledInr += billedAmount;
    } else if (totalsCategory === CHARGE_CATEGORIES.OPTIONAL_SERVICE) {
      summary.optionalBilledInr += billedAmount;
    } else if (totalsCategory === CHARGE_CATEGORIES.DONATION) {
      summary.donationBilledInr += billedAmount;
    } else {
      summary.unverifiedBilledInr += billedAmount;
    }

    // Bundled charge evaluation
    if (raw.isBundled) {
      const components = Array.isArray(raw.bundleComponents) ? raw.bundleComponents : [];
      const matchedSum = components.reduce((acc, code) => {
        const found = scheduleItems.find((it) => it.code === code);
        return acc + (found && typeof found.approvedAmountInr === 'number' ? found.approvedAmountInr : 0);
      }, 0);
      const unitemizedDifference = Math.max(0, billedAmount - matchedSum);
      summary.bundledUnitemizedInr += unitemizedDifference;
      return {
        id: raw.id || `line-${index + 1}`,
        label,
        billedAmount,
        effectiveCategory: CHARGE_CATEGORIES.UNVERIFIED_CHARGE,
        categoryLabel: CHARGE_CATEGORY_META[CHARGE_CATEGORIES.UNVERIFIED_CHARGE].label,
        matchedScheduleItem: null,
        approvedAmountInr: components.length > 0 ? matchedSum : null,
        varianceInr: components.length > 0 ? billedAmount - matchedSum : null,
        auditStatus: 'bundled_charge_unitemized',
        legalDetermination: 'not_a_legal_finding',
        explanation:
          components.length > 0
            ? `Bundled charge of INR ${billedAmount} includes catalogued components totalling INR ${matchedSum}; request an itemized breakdown for the remaining INR ${unitemizedDifference}.`
            : `Bundled charge of INR ${billedAmount} combines multiple items without a line-by-line split; request an itemized municipal receipt before concluding whether any portion is overcharged.`,
      };
    }

    // Donation handling
    if (effectiveCategory === CHARGE_CATEGORIES.DONATION) {
      const forcedDonation = raw.consentGiven === false || raw.billedAsMandatory === true;
      return {
        id: raw.id || `line-${index + 1}`,
        label,
        billedAmount,
        effectiveCategory,
        categoryLabel: CHARGE_CATEGORY_META[effectiveCategory].label,
        matchedScheduleItem,
        approvedAmountInr: null,
        varianceInr: null,
        auditStatus: forcedDonation ? 'disputed_forced_donation' : 'voluntary_donation_recorded',
        legalDetermination: 'not_a_legal_finding',
        explanation: forcedDonation
          ? 'Marked as a voluntary donation presented as mandatory or without consent. Families may request a refund or clarification from the municipal desk.'
          : 'Voluntary donation recorded separately from statutory municipal fees.',
      };
    }

    // Optional service handling
    if (effectiveCategory === CHARGE_CATEGORIES.OPTIONAL_SERVICE) {
      const optionalDisputed = raw.consentGiven === false || raw.billedAsMandatory === true;
      if (optionalDisputed) {
        summary.disputedOptionalInr += billedAmount;
      }
      const approved =
        matchedScheduleItem && typeof matchedScheduleItem.approvedAmountInr === 'number'
          ? matchedScheduleItem.approvedAmountInr
          : null;
      const variance = approved !== null ? billedAmount - approved : null;
      if (approved !== null) {
        summary.matchedScheduleTotalInr += approved;
        if (!optionalDisputed && variance > 0) {
          summary.verifiableOverchargeInr += variance;
        }
      }

      let auditStatus = 'optional_service_verified';
      let explanation = 'Optional service consented to by the family.';
      if (optionalDisputed) {
        auditStatus = 'disputed_optional_service';
        explanation =
          'Optional service billed without confirmed family consent or presented as compulsory; eligible for itemized refund request.';
      } else if (variance !== null && variance > 0) {
        auditStatus = 'exceeds_published_schedule';
        explanation = `Consented optional service billed INR ${billedAmount}, which is INR ${variance} above the ${scheduleRateLabel} of INR ${approved}.`;
      } else if (approved === null) {
        auditStatus = isIncompleteSchedule
          ? 'absent_from_incomplete_schedule'
          : 'unverified_needs_clarification';
        summary.unverifiedAbsentCount += 1;
        explanation = isIncompleteSchedule
          ? 'Not listed in this partial schedule. Absence from an incomplete schedule does not make this charge illegal; request written clarification or rate card.'
          : 'Optional service rate not matched in the selected schedule; verify local facility rate card.';
      }

      return {
        id: raw.id || `line-${index + 1}`,
        label,
        billedAmount,
        effectiveCategory,
        categoryLabel: CHARGE_CATEGORY_META[effectiveCategory].label,
        matchedScheduleItem,
        approvedAmountInr: approved,
        varianceInr: variance,
        auditStatus: labelScheduleStatus(auditStatus, schedule?.dataProvenance === 'synthetic_fixture'),
        legalDetermination: 'not_a_legal_finding',
        explanation,
      };
    }

    // Matched statutory fee
    if (matchedScheduleItem && typeof matchedScheduleItem.approvedAmountInr === 'number') {
      const approved = matchedScheduleItem.approvedAmountInr;
      const variance = billedAmount - approved;
      summary.matchedScheduleTotalInr += approved;
      if (variance > 0) {
        summary.verifiableOverchargeInr += variance;
      }

      return {
        id: raw.id || `line-${index + 1}`,
        label,
        billedAmount,
        effectiveCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        categoryLabel: CHARGE_CATEGORY_META[CHARGE_CATEGORIES.STATUTORY_FEE].label,
        matchedScheduleItem,
        approvedAmountInr: approved,
        varianceInr: variance,
        auditStatus: labelScheduleStatus(
          variance > 0
            ? 'exceeds_published_schedule'
            : variance < 0
              ? 'below_published_schedule'
              : 'matches_published_schedule',
          isSyntheticSchedule,
        ),
        legalDetermination: 'not_a_legal_finding',
        explanation:
          variance > 0
            ? `Billed INR ${billedAmount} against ${scheduleRateLabel} of INR ${approved} (difference: INR ${variance}).`
            : variance < 0
              ? `Billed INR ${billedAmount}, below ${scheduleRateLabel} ceiling of INR ${approved} (possible concession or subsidy).`
              : `Matches ${scheduleRateLabel} of INR ${approved}.`,
      };
    }

    // Unmatched or unverified charge (critical: never label illegal solely because absent from incomplete schedule)
    summary.unverifiedAbsentCount += 1;
    const status = isIncompleteSchedule
      ? 'absent_from_incomplete_schedule'
      : 'unverified_needs_clarification';
    const explanation = isIncompleteSchedule
      ? 'This charge does not appear in the available partial fee schedule. An incomplete schedule cannot determine illegality; request an itemized municipal rate circular before escalating.'
      : 'This charge does not match an item in the catalogued schedule. Treat as unverified and request a written schedule reference from the facility office.';

    return {
      id: raw.id || `line-${index + 1}`,
      label,
      billedAmount,
      effectiveCategory: CHARGE_CATEGORIES.UNVERIFIED_CHARGE,
      categoryLabel: CHARGE_CATEGORY_META[CHARGE_CATEGORIES.UNVERIFIED_CHARGE].label,
      matchedScheduleItem: null,
      approvedAmountInr: null,
      varianceInr: null,
      auditStatus: status,
      legalDetermination: 'not_a_legal_finding',
      explanation,
    };
  });

  return {
    items: auditedItems,
    summary,
    scheduleCompleteness: schedule?.scheduleCompleteness || 'missing',
    receiptGuidance:
      receiptPresent === false
        ? 'No printed receipt was issued. Record the date, counter/wing, payment mode, and amount paid, and request an official duplicate receipt or counterfoil entry before seeking refund review.'
        : isSyntheticSchedule
          ? 'Compare each printed line item with a current facility-specific official schedule. Built-in rates are examples only; retain your receipt and request written clarification for any unexplained item.'
          : 'Compare each printed line item with the published schedule and retain a copy of the receipt for grievance review.',
  };
}

export function getChannelsForAuthority(authorityId) {
  return GRIEVANCE_CHANNELS.filter((c) => c.authorityId === authorityId).map((c) => ({
    ...c,
    hasSafeLink: c.verified && isSafeHttpUrl(c.portalUrl),
  }));
}

export function validateAuditCaseInput(input = {}) {
  const errors = [];
  if (!input.authorityId || !getAuthorityById(input.authorityId)) {
    errors.push('Select a valid local municipal authority.');
  }
  if (!input.facilityId || !getFacilityById(input.facilityId)) {
    errors.push('Select a valid cremation or burial facility.');
  }
  if (!isValidIsoDate(input.serviceDate)) {
    errors.push('Enter a valid service date in YYYY-MM-DD format.');
  }
  if (input.receiptPresent !== false && !String(input.receiptReference || '').trim()) {
    errors.push('Enter a receipt reference number, or mark the receipt as missing.');
  }
  if (
    !input.disputedChargeCategory ||
    !DISPUTE_CATEGORIES.some((d) => d.id === input.disputedChargeCategory)
  ) {
    errors.push('Select the disputed charge category.');
  }
  if (!Array.isArray(input.lineItems) || input.lineItems.length === 0) {
    errors.push('Add at least one receipt or payment line item to audit.');
  }
  return { valid: errors.length === 0, errors };
}

export function createAuditCase(input = {}) {
  const validation = validateAuditCaseInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, auditCase: null };
  }

  const caseId =
    input.caseId ||
    `CBFA-${String(input.serviceDate).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const auditCase = {
    caseId,
    createdAt: input.createdAt || todayIsoDate(),
    authorityId: input.authorityId,
    facilityId: input.facilityId,
    facilityClass: input.facilityClass || getFacilityById(input.facilityId)?.facilityClass || '',
    serviceDate: input.serviceDate.trim(),
    receiptPresent: input.receiptPresent !== false,
    receiptReference:
      input.receiptPresent === false
        ? 'Missing / No receipt issued'
        : String(input.receiptReference || '').trim(),
    disputedChargeCategory: input.disputedChargeCategory,
    applicantName: String(input.applicantName || '').trim(),
    deceasedName: String(input.deceasedName || '').trim(),
    familyDetailSummary: String(input.familyDetailSummary || '').trim(),
    notes: String(input.notes || '').trim(),
    lineItems: input.lineItems.map((item, idx) => ({
      id: item.id || `item-${idx + 1}`,
      label: String(item.label || `Item ${idx + 1}`).trim(),
      billedAmount: Math.max(0, Number(item.billedAmount) || 0),
      chargeCategory: item.chargeCategory || CHARGE_CATEGORIES.UNVERIFIED_CHARGE,
      scheduleItemCode: item.scheduleItemCode || '',
      isBundled: Boolean(item.isBundled),
      bundleComponents: Array.isArray(item.bundleComponents) ? item.bundleComponents : [],
      consentGiven: item.consentGiven !== false,
      billedAsMandatory: Boolean(item.billedAsMandatory),
    })),
    complaintResponses: Array.isArray(input.complaintResponses) ? input.complaintResponses : [],
  };

  return { ok: true, errors: [], auditCase };
}

export function recordComplaintResponse(auditCase, responseInput = {}) {
  if (!auditCase) return { ok: false, errors: ['Case not found.'], auditCase: null };
  const responseDate = String(responseInput.responseDate || todayIsoDate()).trim();
  if (!isValidIsoDate(responseDate)) {
    return { ok: false, errors: ['Enter a valid response date (YYYY-MM-DD).'], auditCase };
  }
  const statusId = COMPLAINT_STATUSES.some((s) => s.id === responseInput.status)
    ? responseInput.status
    : 'acknowledged';
  const summaryNote = String(responseInput.summaryNote || '').trim();
  if (!summaryNote) {
    return { ok: false, errors: ['Enter a brief summary of the office response.'], auditCase };
  }

  const nextEntry = {
    id: `resp-${Date.now().toString(36)}`,
    responseDate,
    channel: String(responseInput.channel || 'Municipal grievance desk').trim(),
    referenceId: String(responseInput.referenceId || '').trim(),
    status: statusId,
    officerOrDesk: String(responseInput.officerOrDesk || '').trim(),
    summaryNote,
  };

  return {
    ok: true,
    errors: [],
    auditCase: {
      ...auditCase,
      complaintResponses: [...(auditCase.complaintResponses || []), nextEntry],
    },
  };
}

/**
 * Builds an accessible, respectful, offline-printable and privacy-redacted summary.
 * Names and family details are redacted by default unless caller explicitly opts out.
 */
export function buildExportSummary(
  auditCase,
  scheduleResolution,
  auditResult,
  options = {},
) {
  const redactNamesAndFamily = options.redactNamesAndFamily !== false;
  const safeCase = redactCaseForExport(auditCase, { redactNamesAndFamily });
  const authority = getAuthorityById(safeCase.authorityId);
  const facility = getFacilityById(safeCase.facilityId);
  const facilityClassLabel =
    FACILITY_CLASS_META[safeCase.facilityClass]?.label || safeCase.facilityClass || 'Not specified';
  const disputeLabel =
    DISPUTE_CATEGORIES.find((d) => d.id === safeCase.disputedChargeCategory)?.label ||
    safeCase.disputedChargeCategory ||
    'Not specified';
  const schedule = scheduleResolution?.schedule || null;
  const channels = getChannelsForAuthority(safeCase.authorityId);

  const lines = [
    'PUBLIC CREMATION & BURIAL FEE RECEIPT AUDIT SUMMARY',
    `DATA LIMITATION: ${CATALOG_DATA_DISCLOSURE}`,
    '====================================================',
    `Case Reference: ${safeCase.caseId}`,
    `Privacy Mode: ${safeCase.redactionApplied ? 'Names and family details redacted (default)' : 'Unredacted family details included by user choice'}`,
    `Local Authority: ${authority ? `${authority.name} (${authority.city}, ${authority.state})` : safeCase.authorityId}`,
    `Facility: ${facility ? facility.name : safeCase.facilityId} [${facilityClassLabel}]`,
    `Service Date: ${safeCase.serviceDate}`,
    `Receipt Reference: ${safeCase.receiptReference}`,
    `Disputed Charge Category: ${disputeLabel}`,
    `Applicant / Family Reference: ${safeCase.applicantName} | Deceased Reference: ${safeCase.deceasedName}`,
    '',
    'EXAMPLE SOURCE FIELDS & VALIDITY DATES — UNVERIFIED',
    '---------------------------------------------------',
  ];

  if (schedule) {
    lines.push(`Example Schedule Version: ${schedule.scheduleVersion}`);
    lines.push(`Example Effective Period: ${schedule.effectiveFrom} to ${schedule.effectiveTo}`);
    lines.push(`Schedule Completeness: ${schedule.scheduleCompleteness}`);
    lines.push(`Example source fields (unverified): ${schedule.provenance.sourceTitle} (${schedule.provenance.sourceRef})`);
    lines.push(`Example dates (unverified): ${schedule.provenance.publishedDate} | ${schedule.provenance.verifiedDate}`);
    if (isSafeHttpUrl(schedule.provenance.sourceUrl)) {
      lines.push(`Authority homepage (not a schedule citation): ${schedule.provenance.sourceUrl}`);
    }
    if (scheduleResolution.revisionNote) {
      lines.push(`Revision Note: ${scheduleResolution.revisionNote}`);
    }
  } else {
    lines.push('No catalogued schedule found for this selection; unverified charges are not labelled illegal.');
  }

  lines.push('', 'LINE-ITEM RECEIPT COMPARISON', '----------------------------');
  for (const item of auditResult.items) {
    const approvedText =
      item.approvedAmountInr !== null ? `Example INR ${item.approvedAmountInr}` : 'No example rate matched';
    lines.push(
      `- ${item.label} | Category: ${item.categoryLabel} | Billed: INR ${item.billedAmount} | ${approvedText} | Status: ${item.auditStatus}`,
    );
    lines.push(`  Note: ${item.explanation}`);
  }

  lines.push('', 'TOTALS & CLARIFICATION SUMMARY', '------------------------------');
  lines.push(`Total Billed: INR ${auditResult.summary.totalBilledInr}`);
  lines.push(`Statutory Fees Billed: INR ${auditResult.summary.statutoryBilledInr}`);
  lines.push(`Optional Services Billed: INR ${auditResult.summary.optionalBilledInr} (Disputed optional: INR ${auditResult.summary.disputedOptionalInr})`);
  lines.push(`Voluntary Donations Billed: INR ${auditResult.summary.donationBilledInr}`);
  lines.push(`Unverified / Bundled Charges: INR ${auditResult.summary.unverifiedBilledInr}`);
  lines.push(`Example Schedule Difference (not an official finding): INR ${auditResult.summary.verifiableOverchargeInr}`);

  if (safeCase.notes) {
    lines.push('', 'ORGANIZER NOTES (REDACTED)', '--------------------------', safeCase.notes);
  }

  lines.push('', 'COMPLAINT & RESPONSE LOG', '------------------------');
  if (safeCase.complaintResponses.length === 0) {
    lines.push('No complaint responses recorded yet.');
  } else {
    for (const resp of safeCase.complaintResponses) {
      const statusLabel = COMPLAINT_STATUSES.find((s) => s.id === resp.status)?.label || resp.status;
      lines.push(
        `- ${resp.responseDate} | ${resp.channel} | Status: ${statusLabel}${resp.referenceId ? ` | Ref: ${redactTextForExport(resp.referenceId, { redactNamesAndFamily })}` : ''}`,
      );
      lines.push(`  Response: ${resp.summaryNote}`);
    }
  }

  lines.push('', 'GRIEVANCE & AUDIT OVERSIGHT CHANNELS', '------------------------------------');
  for (const ch of channels) {
    lines.push(
      `- [${ch.verified ? 'VERIFIED' : 'UNVERIFIED'}] ${ch.officeName} | Helpline: ${ch.helpline}${ch.hasSafeLink ? ` | Portal: ${ch.portalUrl}` : ''}`,
    );
  }

  lines.push(
    '',
    'IMPORTANT NOTE: This organizer helps families review published rates and request written clarification or refunds respectfully. Absence of a charge from an incomplete schedule does not by itself establish illegality.',
  );

  return {
    text: lines.join('\n'),
    redactedCase: safeCase,
  };
}
