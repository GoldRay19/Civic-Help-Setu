/**
 * @file engine.js
 * @description Pure deterministic workflow engine for Issue #7815:
 * Crop procurement centre token and payment delay tracker.
 *
 * Explicitly avoids claiming real-time procurement status; no network calls are made.
 */

import {
  CATALOG_METADATA,
  CROPS,
  NATIONAL_FALLBACK_CHANNELS,
  RECEIPT_CHECKLIST_ITEMS,
  SEASONS,
  STATE_CONFIGS,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  parseNonNegativeNumber,
  sanitizeCropId,
  sanitizePaymentStatus,
  sanitizePortalStatus,
  sanitizeQualityStatus,
  sanitizeSeasonId,
  sanitizeStateCode,
  sanitizeTokenStatus,
} from './schema.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

export function daysBetween(startIso, endIso) {
  if (!isValidIsoDate(startIso) || !isValidIsoDate(endIso)) return null;
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / 86400000);
}

export function getStateConfig(stateCode) {
  const safe = sanitizeStateCode(stateCode);
  return STATE_CONFIGS.find((s) => s.code === safe) || STATE_CONFIGS[0];
}

export function getSeasonConfig(seasonId) {
  const safe = sanitizeSeasonId(seasonId);
  return SEASONS.find((s) => s.id === safe) || SEASONS[0];
}

export function getCropConfig(cropId) {
  const safe = sanitizeCropId(cropId);
  return CROPS.find((c) => c.id === safe) || CROPS[0];
}

export function evaluatePortalAvailability({
  portalStatus = 'unknown',
  isOffline = false,
} = {}) {
  const safePortal = sanitizePortalStatus(portalStatus);
  const effectiveStatus = isOffline ? 'offline' : safePortal;

  const baseGuardrail = {
    liveIntegrationAvailable: false,
    claimsRealTimeStatus: false,
    disclaimer: CATALOG_METADATA.nonLiveDisclosure,
  };

  if (effectiveStatus === 'offline') {
    return {
      ...baseGuardrail,
      effectiveStatus,
      isServiceDisrupted: true,
      severity: 'critical',
      headline: 'Device is offline — official portal checks are unavailable right now',
      summary:
        'You can continue using the saved reference checklist and local log offline, but this app cannot check token or payment status remotely.',
      fallbackSteps: [
        'Use printed registration/token slips and stamped procurement receipts as your primary record.',
        'Call the Kisan Call Centre (1800-180-1551) or visit the procurement centre/society desk for manual verification.',
        'When connectivity returns, re-check the official state portal directly and record a timestamped note.',
      ],
      proofToCapture: [
        'Date and time when you attempted to check the portal or contact the desk.',
        'Physical receipt copies or SMS notices already on your phone.',
      ],
    };
  }

  if (effectiveStatus === 'unavailable') {
    return {
      ...baseGuardrail,
      effectiveStatus,
      isServiceDisrupted: true,
      severity: 'critical',
      headline: 'Official portal reported unavailable — switch to documented offline channels',
      summary:
        'Do not miss a slot expiry or payment-delay deadline solely because the portal is down. Document the outage and escalate through the physical desk.',
      fallbackSteps: [
        'Save a dated screenshot showing the portal URL, error page, and clock before retrying later.',
        'Visit the procurement centre, PACS/society desk, or mandi secretary office for a manual diary entry.',
        'For urgent payment or token cancellation issues during an outage, call Kisan Call Centre (1800-180-1551) or submit a written representation.',
        'Verify credit directly in your bank passbook or branch teller rather than assuming a portal outage means payment failed.',
      ],
      proofToCapture: [
        'Timestamped screenshot of the unavailable/error page with browser address bar visible.',
        'Dated diary or counter-stamped receipt from the physical procurement/district desk.',
      ],
    };
  }

  if (effectiveStatus === 'maintenance' || effectiveStatus === 'degraded') {
    return {
      ...baseGuardrail,
      effectiveStatus,
      isServiceDisrupted: true,
      severity: 'warning',
      headline:
        effectiveStatus === 'maintenance'
          ? 'Official portal under maintenance — preserve deadline proof'
          : 'Official portal degraded or returning intermittent errors',
      summary:
        'Avoid repeated token cancellations or duplicate submissions while the portal is unstable. Keep local receipts updated and confirm status manually if your slot is imminent.',
      fallbackSteps: [
        'Capture the maintenance banner or error code along with date and time.',
        'Do not assume an unconfirmed slot or payment update succeeded until a printed/SMS acknowledgement appears.',
        'If your token window closes today, notify the centre in-charge in writing and request a stamped acknowledgement.',
      ],
      proofToCapture: [
        'Maintenance notice or error-code screenshot with timestamp.',
        'Copy of any SMS confirmation already received.',
      ],
    };
  }

  return {
    ...baseGuardrail,
    effectiveStatus,
    isServiceDisrupted: false,
    severity: 'info',
    headline: 'Manual verification mode — no live portal status connected',
    summary:
      effectiveStatus === 'reachable_unverified'
        ? 'Even if the official portal opens in your browser, this tool does not fetch live records. Verify dates and credits directly from official receipts or portal output.'
        : 'Portal availability has not been checked today. Select an outage/maintenance status above if the official portal cannot be reached.',
    fallbackSteps: [
      'Open the official state portal directly in a separate browser tab when online.',
      'Cross-verify token dates and payment credit against physical receipts, SMS, and your bank passbook.',
    ],
    proofToCapture: [
      'Dated screenshot of official portal confirmation or bank passbook entry.',
    ],
  };
}

export function evaluateTokenStatus({
  tokenStatus = 'not_issued',
  slotDate = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
  cancellationReason = '',
  portalStatus = 'unknown',
} = {}) {
  const safeStatus = sanitizeTokenStatus(tokenStatus);
  const safePortal = sanitizePortalStatus(portalStatus);
  const safeReason = typeof cancellationReason === 'string' ? cancellationReason.trim() : '';
  const hasSlotDate = isValidIsoDate(slotDate);
  const daysFromSlot = hasSlotDate ? daysBetween(slotDate, referenceDate) : null;
  const portalDisrupted =
    safePortal === 'unavailable' || safePortal === 'maintenance' || safePortal === 'degraded';

  if (safeStatus === 'cancelled_by_centre' || safeStatus === 'cancelled_by_portal') {
    const isPortalFault = safeStatus === 'cancelled_by_portal';
    return {
      status: safeStatus,
      label: isPortalFault ? 'Cancelled by portal / system error' : 'Cancelled by procurement centre',
      isCancelled: true,
      isExpired: false,
      overdueActiveSlot: false,
      requiresRebooking: true,
      escalationRecommended: true,
      summary: isPortalFault
        ? 'An involuntary portal/system cancellation should be documented immediately so you can request slot restoration or priority re-booking.'
        : 'A centre-initiated cancellation affects scheduled delivery. Request the written reason and priority re-allotment before the procurement window closes.',
      reasonRecorded: safeReason || 'No cancellation reason recorded yet.',
      nextSteps: [
        'Save the cancellation SMS, portal notice, or timestamped error screenshot immediately.',
        'Ask the procurement centre / PACS desk for a written explanation and re-allotment date (keep a stamped copy).',
        isPortalFault
          ? 'If the portal remains unavailable or blocks re-booking, escalate to the District Nodal Officer with the error screenshot.'
          : 'Do not transport produce again until a fresh confirmed token/gate pass is issued.',
        'Track the cancellation in your Receipt Checklist and Local Log using only masked last-4 reference digits.',
      ],
      requiredEvidence: [
        'Original token/appointment slip or SMS.',
        'Cancellation notice or portal error screenshot showing date and time.',
        'Written re-allotment request receipt if escalated.',
      ],
    };
  }

  if (safeStatus === 'cancelled_by_farmer') {
    return {
      status: safeStatus,
      label: 'Cancelled by farmer (voluntary)',
      isCancelled: true,
      isExpired: false,
      overdueActiveSlot: false,
      requiresRebooking: true,
      escalationRecommended: false,
      summary:
        'Voluntary cancellation recorded. Check your state circular for any cooldown period or season cutoff before requesting a new token.',
      reasonRecorded: safeReason || 'Voluntary cancellation (no extra note).',
      nextSteps: [
        'Verify that the cancellation was recorded cleanly on the official portal so your quota is not locked.',
        'Check remaining season procurement dates before booking a replacement token.',
      ],
      requiredEvidence: ['Cancellation confirmation SMS or screenshot.'],
    };
  }

  if (safeStatus === 'expired') {
    return {
      status: safeStatus,
      label: 'Slot date passed / expired',
      isCancelled: false,
      isExpired: true,
      overdueActiveSlot: false,
      requiresRebooking: true,
      escalationRecommended: portalDisrupted,
      summary: portalDisrupted
        ? 'The slot expired while the portal is marked unavailable/disrupted. Preserve outage proof and request condonation or a fresh slot from the district nodal desk.'
        : 'Confirm with the centre/society whether expired tokens can be re-issued or extended under the current season circular.',
      reasonRecorded: safeReason || 'No reason recorded.',
      nextSteps: [
        'Check if your state portal allows automatic re-scheduling after expiry.',
        'Visit the centre desk with your original token notice and ask whether quota remains open.',
        ...(portalDisrupted
          ? ['Attach dated portal outage proof to request exemption from expiry penalty.']
          : []),
      ],
      requiredEvidence: [
        'Expired token pass or SMS.',
        ...(portalDisrupted ? ['Portal outage/maintenance screenshot.'] : []),
      ],
    };
  }

  if (safeStatus === 'rescheduled') {
    return {
      status: safeStatus,
      label: 'Rescheduled by centre or portal',
      isCancelled: false,
      isExpired: false,
      overdueActiveSlot: false,
      requiresRebooking: false,
      escalationRecommended: false,
      summary: 'Confirm the revised slot date, centre name, and transport plan before moving produce.',
      reasonRecorded: safeReason || 'Schedule update received.',
      nextSteps: [
        'Verify the new date and centre code against the official portal or SMS.',
        'Keep both the original and revised notices to establish arrival eligibility if disputed later.',
      ],
      requiredEvidence: ['Original token notice', 'Updated reschedule SMS or printout'],
    };
  }

  if (safeStatus === 'completed') {
    return {
      status: safeStatus,
      label: 'Completed (produce weighed & received)',
      isCancelled: false,
      isExpired: false,
      overdueActiveSlot: false,
      requiresRebooking: false,
      escalationRecommended: false,
      summary:
        'Procurement intake is marked complete. Move immediately to verifying quality/weighment records and tracking payment credit.',
      reasonRecorded: '',
      nextSteps: [
        'Confirm you hold signed copies of the weighment slip, moisture record, and procurement bill / J-Form.',
        'Use the Payment Checker tab to track indicative SLA timelines and check for any payment mismatch.',
      ],
      requiredEvidence: [
        'Signed procurement receipt / J-Form',
        'Electronic weighment slip (kanta parchi)',
      ],
    };
  }

  if (safeStatus === 'active') {
    const overdueActiveSlot = daysFromSlot !== null && daysFromSlot > 0;
    return {
      status: safeStatus,
      label: overdueActiveSlot
        ? 'Active token — slot date has passed (verify status)'
        : 'Active scheduled token',
      isCancelled: false,
      isExpired: false,
      overdueActiveSlot,
      requiresRebooking: overdueActiveSlot,
      escalationRecommended: overdueActiveSlot && portalDisrupted,
      summary: overdueActiveSlot
        ? `The entered slot date (${slotDate}) is ${daysFromSlot} day(s) before ${referenceDate}. Confirm manually whether the token expired, was cancelled, or was completed.`
        : 'Verify centre readiness, gunny/transport arrangements, and required documents one day before arrival.',
      reasonRecorded: '',
      nextSteps: overdueActiveSlot
        ? [
            'Check the official portal or PACS desk to confirm if this token was marked expired or cancelled.',
            'Update the token status selector here so your checklist reflects the verified state.',
          ]
        : [
            'Carry printed registration slip, token pass/SMS, and bank passbook note.',
            'Request a gate-entry slip upon arrival and keep your moisture/weighment slips before leaving.',
          ],
      requiredEvidence: ['Active token pass or SMS'],
    };
  }

  return {
    status: 'not_issued',
    label: 'Not yet issued / waiting for slot',
    isCancelled: false,
    isExpired: false,
    overdueActiveSlot: false,
    requiresRebooking: false,
    escalationRecommended: portalDisrupted,
    summary: portalDisrupted
      ? 'If portal disruption is preventing token booking before the season deadline, document the outage and notify the PACS/centre desk.'
      : 'Confirm farmer registration and land/crop verification are complete before expecting token issuance.',
    reasonRecorded: '',
    nextSteps: [
      'Confirm registration status and mapped procurement centre on the official state portal.',
      'Check season booking windows regularly so you do not miss opening dates.',
    ],
    requiredEvidence: ['Registration acknowledgement slip'],
  };
}

export function evaluateQualityRecord({
  qualityStatus = 'pending',
  hasWeighmentSlip = false,
  hasQualitySlip = false,
  hasSignedBill = false,
} = {}) {
  const safeStatus = sanitizeQualityStatus(qualityStatus);
  const issues = [];

  if (safeStatus === 'deduction_verbal_only') {
    issues.push('Verbal weight or price deduction reported without a written quality/moisture slip.');
  }
  if (safeStatus === 'rejected_moisture') {
    issues.push('Produce rejected or held on moisture/quality grounds — obtain written reading and re-test option.');
  }
  if (safeStatus !== 'pending') {
    if (!hasWeighmentSlip) issues.push('Missing electronic weighment slip (kanta parchi).');
    if (!hasQualitySlip) issues.push('Missing written moisture/FAQ quality assessment record.');
    if (safeStatus !== 'rejected_moisture' && !hasSignedBill) {
      issues.push('Missing signed procurement receipt / J-Form stating accepted quintals and rate.');
    }
  }

  const disputeRecommended =
    safeStatus === 'deduction_verbal_only' ||
    safeStatus === 'rejected_moisture' ||
    (safeStatus === 'deduction_recorded' && !hasQualitySlip);

  return {
    status: safeStatus,
    issues,
    disputeRecommended,
    summary:
      issues.length === 0
        ? safeStatus === 'pending'
          ? 'Quality and weighment assessment has not been recorded yet.'
          : 'Core quality and weighment receipt flags are complete (verify figures manually against signed slips).'
        : `${issues.length} record gap(s) or dispute trigger(s) flagged for quality/weighment.`,
  };
}

export function reconcilePayment(paymentInput = {}, stateConfig = STATE_CONFIGS[0], referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeState = stateConfig || STATE_CONFIGS[0];
  const paymentStatus = sanitizePaymentStatus(paymentInput.paymentStatus);
  const acceptedQuintals = parseNonNegativeNumber(paymentInput.acceptedQuintals);
  const ratePerQuintal = parseNonNegativeNumber(paymentInput.ratePerQuintal);
  const authorizedDeductions = parseNonNegativeNumber(paymentInput.authorizedDeductions) ?? 0;
  const receivedAmount = parseNonNegativeNumber(paymentInput.receivedAmount);
  const procurementDate = isValidIsoDate(paymentInput.procurementDate)
    ? paymentInput.procurementDate
    : '';

  const daysSinceProcurement = procurementDate
    ? daysBetween(procurementDate, referenceDate)
    : null;
  const hasBaseline =
    acceptedQuintals !== null &&
    acceptedQuintals > 0 &&
    ratePerQuintal !== null &&
    ratePerQuintal > 0;
  const grossExpected = hasBaseline ? round2(acceptedQuintals * ratePerQuintal) : null;
  const deductionExceedsGross =
    grossExpected !== null && authorizedDeductions > grossExpected;
  const netExpected = hasBaseline
    ? round2(Math.max(0, grossExpected - authorizedDeductions))
    : null;
  const variance =
    netExpected !== null && receivedAmount !== null
      ? round2(receivedAmount - netExpected)
      : null;

  const indicativeSlaDays = safeState.indicativeSlaDays ?? 7;
  const pastSla = daysSinceProcurement !== null && daysSinceProcurement > indicativeSlaDays;

  const baseResult = {
    paymentStatus,
    procurementDate,
    daysSinceProcurement,
    indicativeSlaDays,
    slaNote: safeState.slaNote,
    grossExpected,
    authorizedDeductions,
    deductionExceedsGross,
    netExpected,
    receivedAmount,
    variance,
    shortfallAmount: null,
    overpaymentAmount: null,
    verificationChannels: [
      {
        label: safeState.paymentChannelName,
        url: safeState.paymentChannelUrl,
        manualOnly: true,
      },
      ...NATIONAL_FALLBACK_CHANNELS.filter((c) => c.id === 'pfms' || c.id === 'kcc').map((c) => ({
        label: c.label,
        url: c.url || null,
        phone: c.phone || null,
        manualOnly: true,
      })),
    ],
    liveIntegrationAvailable: false,
  };

  if (paymentStatus === 'not_started') {
    return {
      ...baseResult,
      code: 'not_started',
      label: 'Procurement not completed yet',
      hasMismatch: false,
      isDelayed: false,
      escalationRecommended: false,
      summary: 'Complete weighment and collect your signed procurement bill before reconciling bank credit.',
      recommendedActions: ['Ensure bank account and DBT seeding are active before procurement day.'],
    };
  }

  if (paymentStatus === 'dbt_failed_bounced') {
    return {
      ...baseResult,
      code: 'dbt_failed_bounced',
      label: 'DBT failed / returned / bounced',
      hasMismatch: true,
      isDelayed: pastSla,
      shortfallAmount: netExpected !== null ? round2(Math.max(0, netExpected - (receivedAmount ?? 0))) : null,
      escalationRecommended: true,
      summary:
        'A failed or bounced DBT payout requires bank/portal reconciliation with your procurement receipt reference.',
      recommendedActions: [
        'Confirm account status, KYC, and Aadhaar/NPCI DBT seeding directly with your bank branch.',
        'Check the state procurement ledger or PFMS status manually for the rejection reason code.',
        'Submit a written payment re-initiation request with your signed procurement bill and bank memo to the district nodal officer.',
      ],
    };
  }

  if (paymentStatus === 'account_mismatch') {
    return {
      ...baseResult,
      code: 'account_mismatch',
      label: 'Account / DBT seeding mismatch',
      hasMismatch: true,
      isDelayed: pastSla,
      shortfallAmount: netExpected !== null ? round2(Math.max(0, netExpected - (receivedAmount ?? 0))) : null,
      escalationRecommended: true,
      summary:
        'Payment mismatch flagged because credit may be routed to a different or unverified bank account.',
      recommendedActions: [
        'Check whether another Aadhaar-linked bank account received the credit before filing a non-payment dispute.',
        'Request the masked destination account/bank note from the procurement agency or PFMS status view.',
        'Submit a written correction request at Tier 1/Tier 2 with passbook proof (never share full sensitive IDs publicly).',
      ],
    };
  }

  if (deductionExceedsGross) {
    return {
      ...baseResult,
      code: 'deduction_exceeds_gross',
      label: 'Deductions exceed gross receipt value',
      hasMismatch: true,
      isDelayed: false,
      escalationRecommended: true,
      summary:
        'Entered authorized deductions exceed gross expected amount (quintals × rate). Recheck the procurement bill line by line.',
      recommendedActions: [
        'Compare written deduction entries against your electronic weighment slip and moisture record.',
        'Challenge unsupported deductions in writing at Tier 1/Tier 2 immediately.',
      ],
    };
  }

  if (hasBaseline && receivedAmount !== null) {
    if (receivedAmount === 0 && paymentStatus !== 'paid_in_full' && paymentStatus !== 'partially_paid') {
      if (pastSla) {
        return {
          ...baseResult,
          code: 'delayed_past_sla',
          label: `Delayed past indicative ${indicativeSlaDays}-day window`,
          hasMismatch: false,
          isDelayed: true,
          shortfallAmount: netExpected,
          escalationRecommended: true,
          summary: `${daysSinceProcurement} day(s) have passed since ${procurementDate} with ₹0 received against an expected ₹${netExpected.toFixed(2)}.`,
          recommendedActions: [
            'Verify passbook/SMS and PFMS manually to rule out credit to an alternate Aadhaar-linked account.',
            'File a written payment delay grievance with your signed procurement bill and masked receipt reference.',
            'Keep a dated diary acknowledgement from the district nodal desk.',
          ],
        };
      }
      return {
        ...baseResult,
        code: 'pending_within_sla',
        label: 'Pending within indicative payment window',
        hasMismatch: false,
        isDelayed: false,
        escalationRecommended: false,
        summary: `No credit recorded yet (${daysSinceProcurement ?? 'unknown'} day(s) elapsed vs indicative ${indicativeSlaDays}-day window).`,
        recommendedActions: [
          'Recheck bank SMS/passbook and state portal ledger after the indicative window passes.',
          'Keep your signed procurement bill and weighment slip safe.',
        ],
      };
    }

    if (variance < -0.5) {
      const shortfall = round2(-variance);
      return {
        ...baseResult,
        code: 'short_paid',
        label: 'Payment mismatch — short payment detected',
        hasMismatch: true,
        isDelayed: pastSla,
        shortfallAmount: shortfall,
        escalationRecommended: true,
        summary: `Received ₹${receivedAmount.toFixed(2)} vs expected net ₹${netExpected.toFixed(2)} (shortfall ₹${shortfall.toFixed(2)}).`,
        recommendedActions: [
          'Verify whether payment is released in multiple instalments under the active state circular.',
          'Compare accepted quintals, MSP rate, and written deductions on the signed procurement bill / J-Form.',
          'Escalate the shortfall in writing with receipt, weighment slip, and dated bank statement line.',
        ],
      };
    }

    if (variance > 0.5) {
      const overpayment = round2(variance);
      return {
        ...baseResult,
        code: 'over_paid_verify',
        label: 'Payment mismatch — received exceeds expected',
        hasMismatch: true,
        isDelayed: false,
        overpaymentAmount: overpayment,
        escalationRecommended: false,
        summary: `Received ₹${receivedAmount.toFixed(2)} vs expected net ₹${netExpected.toFixed(2)} (+₹${overpayment.toFixed(2)}). Verify bonus/instalment entries or receipt figures.`,
        recommendedActions: [
          'Check if a state bonus or separate scheme instalment was credited together with MSP.',
          'Verify you entered the correct accepted quintals and notified MSP rate from your signed receipt.',
        ],
      };
    }

    return {
      ...baseResult,
      code: 'exact_match',
      label: 'Amount matches receipt baseline (verify bank entry)',
      hasMismatch: false,
      isDelayed: false,
      escalationRecommended: false,
      summary: `Entered credit ₹${receivedAmount.toFixed(2)} matches expected net ₹${netExpected.toFixed(2)} within rounding tolerance.`,
      recommendedActions: [
        'Archive your signed procurement bill, weighment slip, and passbook entry locally.',
      ],
    };
  }

  if (paymentStatus === 'partially_paid') {
    return {
      ...baseResult,
      code: 'short_paid',
      label: 'Partial payment flagged — enter receipt figures for exact shortfall',
      hasMismatch: true,
      isDelayed: pastSla,
      escalationRecommended: true,
      summary:
        'Partial payment reported. Enter accepted quintals, notified MSP rate, and received amount to calculate the exact shortfall.',
      recommendedActions: [
        'Check whether a second instalment or state bonus is pending under official circulars.',
        'Keep bank credit line and signed procurement bill ready for Tier 1/Tier 2 follow-up.',
      ],
    };
  }

  if (paymentStatus === 'paid_in_full') {
    return {
      ...baseResult,
      code: 'missing_receipt_baseline',
      label: 'Credit marked received — enter receipt numbers to verify match',
      hasMismatch: false,
      isDelayed: false,
      escalationRecommended: false,
      summary:
        'Add accepted quintals, notified MSP rate, and credited amount to confirm there is no hidden short payment or deduction mismatch.',
      recommendedActions: [
        'Check your signed procurement bill / J-Form against the bank passbook line before closing your record.',
      ],
    };
  }

  if (pastSla) {
    return {
      ...baseResult,
      code: 'delayed_past_sla',
      label: `Delayed past indicative ${indicativeSlaDays}-day window`,
      hasMismatch: false,
      isDelayed: true,
      escalationRecommended: true,
      summary: `${daysSinceProcurement} day(s) have passed since ${procurementDate}. Follow up through official payment channels and district nodal desk.`,
      recommendedActions: [
        'Check bank passbook, PFMS status page, and state procurement portal manually.',
        'Submit a written payment-delay query citing your masked bill reference and procurement date.',
      ],
    };
  }

  return {
    ...baseResult,
    code: 'pending_within_sla',
    label: 'Pending — verify official portal & bank passbook',
    hasMismatch: false,
    isDelayed: false,
    escalationRecommended: false,
    summary:
      'Add procurement date, accepted quintals, and notified MSP rate to compute expected payout and monitor the indicative payment window.',
    recommendedActions: [
      'Cross-check bank credit manually once processed; this tool does not fetch live payment status.',
    ],
  };
}

export function resolveProcurementPlan(config = {}) {
  const referenceDate = isValidIsoDate(config.referenceDate)
    ? config.referenceDate
    : DEFAULT_REFERENCE_DATE;
  const stateConfig = getStateConfig(config.stateCode);
  const seasonConfig = getSeasonConfig(config.seasonId);
  const cropConfig = getCropConfig(config.cropId);
  const cropMatchesSeason = cropConfig.seasons.includes(seasonConfig.id);

  const portalAssessment = evaluatePortalAvailability({
    portalStatus: config.portalStatus,
    isOffline: Boolean(config.isOffline),
  });
  const tokenAssessment = evaluateTokenStatus({
    tokenStatus: config.tokenStatus,
    slotDate: config.slotDate,
    referenceDate,
    cancellationReason: config.cancellationReason,
    portalStatus: portalAssessment.effectiveStatus === 'offline' ? 'unavailable' : config.portalStatus,
  });
  const qualityAssessment = evaluateQualityRecord({
    qualityStatus: config.qualityStatus,
    hasWeighmentSlip: Boolean(config.hasWeighmentSlip),
    hasQualitySlip: Boolean(config.hasQualitySlip),
    hasSignedBill: Boolean(config.hasSignedBill),
  });
  const paymentAssessment = reconcilePayment(
    config.paymentInput,
    stateConfig,
    referenceDate,
  );

  const escalationRecommended =
    tokenAssessment.escalationRecommended ||
    qualityAssessment.disputeRecommended ||
    paymentAssessment.escalationRecommended ||
    portalAssessment.effectiveStatus === 'unavailable';

  return {
    metadata: CATALOG_METADATA,
    referenceDate,
    stateConfig,
    seasonConfig,
    cropConfig,
    cropMatchesSeason,
    stages: WORKFLOW_STAGES,
    receiptChecklist: RECEIPT_CHECKLIST_ITEMS,
    nationalChannels: NATIONAL_FALLBACK_CHANNELS,
    portalAssessment,
    tokenAssessment,
    qualityAssessment,
    paymentAssessment,
    escalationRecommended,
  };
}

export function buildSafeSummaryExport(persistedState, plan) {
  const checkedIds = persistedState?.checkedReceipts || [];
  const totalReceipts = RECEIPT_CHECKLIST_ITEMS.length;

  return {
    tool: CATALOG_METADATA.toolId,
    issueRef: CATALOG_METADATA.issueRef,
    exportedAt: plan.referenceDate,
    liveIntegrationAvailable: false,
    claimsRealTimeStatus: false,
    disclaimer: CATALOG_METADATA.nonLiveDisclosure,
    configuration: {
      stateCode: plan.stateConfig.code,
      stateName: plan.stateConfig.name,
      season: plan.seasonConfig.id,
      crop: plan.cropConfig.id,
    },
    statusSnapshot: {
      portalEffectiveStatus: plan.portalAssessment.effectiveStatus,
      portalServiceDisrupted: plan.portalAssessment.isServiceDisrupted,
      tokenStatus: plan.tokenAssessment.status,
      tokenCancelled: plan.tokenAssessment.isCancelled,
      qualityStatus: plan.qualityAssessment.status,
      paymentCode: plan.paymentAssessment.code,
      paymentMismatch: plan.paymentAssessment.hasMismatch,
      paymentDelayed: plan.paymentAssessment.isDelayed,
      escalationRecommended: plan.escalationRecommended,
    },
    receiptProgress: {
      checked: checkedIds.length,
      total: totalReceipts,
      checkedIds,
    },
    localEntries: (persistedState?.entries || []).map((entry) => ({
      recordedAt: entry.recordedAt,
      stage: entry.stage,
      maskedRef: entry.maskedRef,
      status: entry.status,
      redactionsApplied: entry.redactionsApplied,
    })),
  };
}
