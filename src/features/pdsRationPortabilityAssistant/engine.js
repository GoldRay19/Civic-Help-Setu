/**
 * @file engine.js
 * @description Pure domain logic for the PDS Ration Portability and Entitlement
 * Dispute Assistant (#7274): source freshness evaluation, state-aware route
 * resolution, entitlement verification safeguards, evidence checklist builder,
 * privacy-safe complaint template generation, exports, and correction drafts.
 */

import {
  CENTRAL_NFSA_BASELINE,
  EVIDENCE_CHECKLIST,
  ESCALATION_LADDER,
  FOLLOW_UP_STAGE_LABELS,
  GUIDE_META,
  ISSUE_TYPE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  redactPdsNote,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_WINDOW_DAYS,
  isValidIsoDate,
  parseIsoDateMs,
  validateCorrectionReport,
  validateEntitlementCheckInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

export function getSourceById(id) {
  return OFFICIAL_SOURCES.find((src) => src.id === id) || null;
}

export function getStateProfile(stateId) {
  return STATE_PROFILES.find((st) => st.id === stateId) || STATE_PROFILES.find((st) => st.id === 'other');
}

/**
 * Evaluates source freshness and reliability transparently.
 * Never hides missing, conflicting, unavailable, expired, or stale entries.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) {
    return {
      effectiveStatus: 'missing',
      isFresh: false,
      isUsableAsCurrentVerified: false,
      ageDays: null,
      maxAgeDays: null,
      reasons: ['Source record is missing from the catalog.'],
      safeUrl: '',
    };
  }

  const reasons = [];
  const maxAgeDays = FRESHNESS_WINDOW_DAYS[source.freshnessTier] ?? 180;
  const safeUrl = safeShareableHttpsUrl(source.url || '');
  const refMs = parseIsoDateMs(referenceDate) ?? parseIsoDateMs(DEFAULT_REFERENCE_DATE);

  if (source.status === 'missing') {
    reasons.push('Official record or local roster is missing from this catalog.');
  } else if (source.status === 'unavailable') {
    reasons.push('Official document or circular is currently unavailable for verification.');
  } else if (source.status === 'conflicting') {
    reasons.push('Conflicting or state-varying details noted — verify directly with official authority.');
  } else if (source.status === 'out_of_scope') {
    reasons.push('Out of scope for statutory NFSA ration-denial enforcement.');
  } else if (source.status === 'expired') {
    reasons.push('Record is marked expired or superseded.');
  }

  if (!safeUrl && source.status !== 'missing' && source.status !== 'unavailable' && source.status !== 'expired') {
    reasons.push('Missing or non-HTTPS official URL.');
  }

  let expiredByDate = false;
  if (source.expiresOn && isValidIsoDate(source.expiresOn)) {
    const expMs = parseIsoDateMs(source.expiresOn);
    if (expMs !== null && refMs > expMs) {
      expiredByDate = true;
      reasons.push(`Expired on ${source.expiresOn} (past reference date ${referenceDate}).`);
    }
  }

  let ageDays = null;
  let staleByAge = false;
  let futureVerified = false;

  if (!source.lastVerifiedDate) {
    reasons.push('No verification date recorded.');
  } else if (!isValidIsoDate(source.lastVerifiedDate)) {
    reasons.push('Invalid verification date format.');
  } else {
    const verMs = parseIsoDateMs(source.lastVerifiedDate);
    if (verMs > refMs) {
      futureVerified = true;
      reasons.push(`Verification date (${source.lastVerifiedDate}) is in the future relative to ${referenceDate}.`);
    } else {
      ageDays = Math.floor((refMs - verMs) / MS_PER_DAY);
      if (ageDays > maxAgeDays) {
        staleByAge = true;
        reasons.push(`Verification is ${ageDays} days old (exceeds ${maxAgeDays}-day window for ${source.freshnessTier}).`);
      }
    }
  }

  let effectiveStatus = source.status;
  if (source.status === 'verified') {
    if (expiredByDate) effectiveStatus = 'expired';
    else if (futureVerified || !source.lastVerifiedDate || staleByAge || !safeUrl) effectiveStatus = 'stale';
  }

  const isUsableAsCurrentVerified =
    effectiveStatus === 'verified' && !expiredByDate && !staleByAge && !futureVerified && Boolean(safeUrl);

  return {
    effectiveStatus,
    isFresh: !staleByAge && !expiredByDate && !futureVerified && Boolean(source.lastVerifiedDate),
    isUsableAsCurrentVerified,
    ageDays,
    maxAgeDays,
    reasons,
    safeUrl,
  };
}

/**
 * Resolves a state-aware, issue-aware guidance route including separate
 * home-state vs destination-state awareness for ONORC portability.
 */
export function resolvePdsRoute({
  homeStateId = 'mh',
  destinationStateId = 'mh',
  issueType = 'portability',
  cardCategory = 'unknown',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeIssueType = ISSUE_TYPE_META[issueType] ? issueType : 'portability';
  const homeState = getStateProfile(homeStateId);
  const destinationState = getStateProfile(destinationStateId);
  const issueMeta = ISSUE_TYPE_META[safeIssueType];
  const isInterState = homeState.id !== destinationState.id;
  const isFallbackDestination = destinationState.id === 'other';
  const isFallbackHome = homeState.id === 'other';

  const sourceIds = new Set(issueMeta.primarySourceIds);
  if (homeState.portalSourceId) sourceIds.add(homeState.portalSourceId);
  if (homeState.eposSourceId) sourceIds.add(homeState.eposSourceId);
  if (destinationState.portalSourceId) sourceIds.add(destinationState.portalSourceId);
  if (destinationState.eposSourceId) sourceIds.add(destinationState.eposSourceId);
  if (isInterState) {
    sourceIds.add('src-impds');
    sourceIds.add('src-cpgrams');
  }
  if (safeIssueType === 'entitlement_mismatch' || safeIssueType === 'grievance_escalation') {
    sourceIds.add('src-nfsa-act');
  }

  const sources = Array.from(sourceIds)
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((src) => ({ ...src, freshness: evaluateSourceFreshness(src, referenceDate) }));

  const warnings = [];
  if (isInterState) {
    warnings.push(
      'Inter-state ONORC portability applies: do not surrender your home-state card to claim central NFSA quota in a participating destination state.'
    );
  }
  if (isFallbackHome || isFallbackDestination) {
    warnings.push(
      'One or both selected states use the national NFSA fallback directory. Verify state-specific portals, local offices, and top-up notifications before acting.'
    );
  }
  if (cardCategory === 'state_non_nfsa') {
    warnings.push(
      'State / Non-NFSA cards are generally outside inter-state ONORC and NFSA Schedule I baseline quotas. Confirm eligibility with your state Food Department.'
    );
  }
  if (cardCategory === 'unknown') {
    warnings.push(
      'Card category is unconfirmed. Do not assert a shortage amount or portability right until you confirm AAY / PHH / Non-NFSA status.'
    );
  }
  if (sources.some((s) => s.freshness.effectiveStatus === 'conflicting')) {
    warnings.push(
      'One or more linked sources (e.g., helpline 1967 routing or state top-up policies) contain conflicting or state-varying details.'
    );
  }
  if (sources.some((s) => s.freshness.effectiveStatus === 'stale')) {
    warnings.push(
      'One or more linked state portal records are past their freshness review window — verify current URLs and notifications directly.'
    );
  }

  const biometricFallbackSteps =
    safeIssueType === 'biometric_failure'
      ? [
          '1. Retry after cleaning the scanner / trying another enrolled finger or iris scan (if available).',
          '2. Request Aadhaar-registered mobile OTP authentication (keep OTP private; never share with brokers).',
          '3. For senior citizens, bedridden residents, or persons with disabilities, inquire about authorised nominee / proxy authentication rules in your state.',
          '4. Request entry in the FPS physical manual exemption register with date, quantity requested/issued, and Vigilance Committee verification.',
          'Note: Turning away an entitled NFSA household solely due to biometric/connectivity failure should be documented immediately and reported to the Supply Officer / DGRO.',
        ]
      : [];

  return {
    issueType: safeIssueType,
    issueMeta,
    homeState,
    destinationState,
    isInterState,
    activeJurisdiction: safeIssueType === 'member_seeding' ? homeState : destinationState,
    sources,
    warnings,
    offlineSteps: issueMeta.offlineFirstSteps,
    biometricFallbackSteps,
    feeNotice: destinationState.stateFeeNote,
    entitlementCaveat: destinationState.stateEntitlementCaveat,
  };
}

/**
 * Entitlement verification safeguard engine.
 * Computes ONLY verified central NFSA Schedule I baseline (AAY / PHH).
 * Explicitly blocks unverified state top-ups and unconfirmed card categories.
 */
export function evaluateEntitlementSafeguard({
  cardCategory = 'unknown',
  memberCount = '',
  receivedKg = '',
  amountChargedInr = '',
  stateId = 'mh',
  includeStateTopUpClaim = false,
} = {}) {
  const validation = validateEntitlementCheckInput({
    cardCategory,
    memberCount,
    receivedKg,
    amountChargedInr,
  });
  const state = getStateProfile(stateId);

  if (!validation.valid) {
    return {
      status: 'invalid_input',
      errors: validation.errors,
      canClaimShortage: false,
      expectedCentralKg: null,
      deficitKg: null,
      safeguardMessages: ['Fix the highlighted validation errors before viewing any entitlement comparison.'],
      stateCaveat: state.stateEntitlementCaveat,
    };
  }

  const safeguardMessages = [];
  if (includeStateTopUpClaim) {
    safeguardMessages.push(
      'SAFEGUARD: State-specific add-ons (extra rice, pulses, oil, sugar, festival kits, or DBT cash-in-lieu) are NOT verified in this tool and are excluded from the expected quantity below. Confirm active state gazette orders before claiming them.'
    );
  }

  if (cardCategory === 'state_non_nfsa' || cardCategory === 'unknown') {
    safeguardMessages.push(
      'SAFEGUARD: This tool refuses to estimate an expected ration amount for unconfirmed or State / Non-NFSA cards to prevent presenting unverified entitlements.'
    );
    return {
      status: 'unverified_card_category',
      errors: {},
      canClaimShortage: false,
      expectedCentralKg: null,
      deficitKg: null,
      baselineLabel: CENTRAL_NFSA_BASELINE[cardCategory].label,
      statutoryCipLabel: CENTRAL_NFSA_BASELINE[cardCategory].statutoryCipLabel,
      pmgkayNote: CENTRAL_NFSA_BASELINE[cardCategory].pmgkayNote,
      safeguardMessages,
      stateCaveat: state.stateEntitlementCaveat,
      priceCheckNote: 'Cannot assess pricing without confirming card category and active state/central orders.',
    };
  }

  const expectedCentralKg =
    cardCategory === 'aay'
      ? CENTRAL_NFSA_BASELINE.aay.kgPerMonth
      : Number(memberCount) * CENTRAL_NFSA_BASELINE.phh.kgPerMemberPerMonth;

  const hasReceived = receivedKg !== '' && receivedKg !== null && receivedKg !== undefined;
  const receivedNum = hasReceived ? Number(receivedKg) : null;
  const deficitKg = hasReceived ? Number((expectedCentralKg - receivedNum).toFixed(2)) : null;

  let status = 'baseline_only';
  let canClaimShortage = false;

  if (hasReceived) {
    if (deficitKg > 0) {
      status = 'potential_shortage';
      canClaimShortage = true;
      safeguardMessages.push(
        `Citizen-reported gap of ${deficitKg} kg compared to the central NFSA baseline (${expectedCentralKg} kg/month). This is an indicative check only — attach an e-PoS slip or weighment record when contacting the Supply Officer or DGRO.`
      );
    } else if (deficitKg === 0) {
      status = 'matches_baseline';
      safeguardMessages.push(
        `Reported quantity (${receivedNum} kg) matches the central NFSA baseline (${expectedCentralKg} kg/month). Check state notifications separately if you expected state add-ons.`
      );
    } else {
      status = 'exceeds_baseline';
      safeguardMessages.push(
        `Reported quantity (${receivedNum} kg) is higher than the central NFSA baseline (${expectedCentralKg} kg/month). The extra amount may reflect an active state-specific top-up — verify locally.`
      );
    }
  } else {
    safeguardMessages.push(
      'Enter the kilograms actually received to compare against the central NFSA baseline.'
    );
  }

  let priceCheckNote =
    'No payment amount entered. Confirm whether free-grain PMGKAY distribution or NFSA Schedule I CIP (Rice ₹3/kg, Wheat ₹2/kg, Coarse grains ₹1/kg) applies for your distribution month on dfpd.gov.in.';
  if (amountChargedInr !== '' && amountChargedInr !== null && amountChargedInr !== undefined) {
    const paid = Number(amountChargedInr);
    if (paid > 0) {
      priceCheckNote = `Amount reported as charged: ₹${paid}. Verify on dfpd.gov.in and your FPS display board whether central PMGKAY free-grain orders (₹0/kg for NFSA foodgrains) were active for that month and whether any charged item was a separate state-approved non-NFSA commodity.`;
    } else {
      priceCheckNote = 'Reported amount charged: ₹0 (consistent with free-grain distribution orders where active).';
    }
  }

  return {
    status,
    errors: {},
    canClaimShortage,
    expectedCentralKg,
    receivedKg: receivedNum,
    deficitKg,
    baselineLabel: CENTRAL_NFSA_BASELINE[cardCategory].label,
    statutoryCipLabel: CENTRAL_NFSA_BASELINE[cardCategory].statutoryCipLabel,
    pmgkayNote: CENTRAL_NFSA_BASELINE[cardCategory].pmgkayNote,
    priceCheckNote,
    safeguardMessages,
    stateCaveat: state.stateEntitlementCaveat,
  };
}

/**
 * Returns tailored evidence checklist items for the selected issue type.
 */
export function buildEvidenceChecklist(issueType = 'portability') {
  const meta = ISSUE_TYPE_META[issueType] || ISSUE_TYPE_META.portability;
  const ids = meta.evidenceIds || [];
  const selected = ids
    .map((id) => EVIDENCE_CHECKLIST.find((item) => item.id === id))
    .filter(Boolean);
  return selected.sort((a, b) => Number(b.required) - Number(a.required));
}

/**
 * Builds a privacy-safe, plain-text complaint/grievance draft.
 * Automatically redacts any sensitive identifiers typed into summary notes.
 */
export function buildComplaintDraft({
  issueType = 'portability',
  homeStateId = 'mh',
  destinationStateId = 'mh',
  cardCategory = 'unknown',
  incidentDate = '',
  shopAreaHint = '',
  summaryNotes = '',
  escalationTier = 2,
  checkedEvidenceIds = [],
  entitlementResult = null,
} = {}) {
  const route = resolvePdsRoute({ homeStateId, destinationStateId, issueType, cardCategory });
  const tierInfo = ESCALATION_LADDER.find((t) => t.tier === Number(escalationTier)) || ESCALATION_LADDER[1];
  const safeArea = redactPdsNote(shopAreaHint || '[INSERT FPS AREA / WARD / VILLAGE OFFLINE]', {
    max: 120,
    multiline: false,
  });
  const safeNotes = redactPdsNote(summaryNotes || '', { max: 800, multiline: true });
  const detectedSensitive = [
    ...detectSensitiveData(shopAreaHint || ''),
    ...detectSensitiveData(summaryNotes || ''),
  ];
  const uniqueDetected = Array.from(new Set(detectedSensitive));

  const checklist = buildEvidenceChecklist(issueType);
  const includedItems = checklist.filter((item) => checkedEvidenceIds.includes(item.id));
  const evidenceLines =
    includedItems.length > 0
      ? includedItems.map((item) => `- [Prepared] ${item.label}`)
      : ['- [To attach offline] Relevant e-PoS slip / written note / stamped prior acknowledgment (if any)'];

  const dateText = isValidIsoDate(incidentDate) ? incidentDate : '[INSERT DATE OF INCIDENT]';
  const cardLabel = CENTRAL_NFSA_BASELINE[cardCategory]?.label || 'Unconfirmed card category';

  const entitlementLines = [];
  if (entitlementResult && entitlementResult.expectedCentralKg !== null) {
    entitlementLines.push(
      `Central NFSA baseline reference (verify active circulars): ${entitlementResult.expectedCentralKg} kg/month (${cardLabel}).`
    );
    if (entitlementResult.deficitKg !== null && entitlementResult.deficitKg > 0) {
      entitlementLines.push(
        `Citizen-reported shortfall vs central baseline: ${entitlementResult.deficitKg} kg (subject to official e-PoS/weighment verification; state add-ons excluded).`
      );
    }
  } else {
    entitlementLines.push(
      'Entitlement amount intentionally omitted because card category is unconfirmed or State / Non-NFSA.'
    );
  }

  const lines = [
    '--- DRAFT PREPARED WITH CIVIC HELP SETU (NOT SUBMITTED) ---',
    `Subject: ${route.issueMeta.templateHeading}`,
    '',
    'To,',
    `${tierInfo.authority}`,
    `${route.activeJurisdiction.localOfficeLabel}`,
    `${route.activeJurisdiction.name}`,
    '',
    `Date: [INSERT SUBMISSION DATE]`,
    `Incident Date: ${dateText}`,
    `Home State / UT: ${route.homeState.name}`,
    `Destination State / UT (if portability): ${route.destinationState.name}`,
    `Card Category: ${cardLabel}`,
    `Fair Price Shop Area / Ward: ${safeArea}`,
    `Applicant Name / Contact / Masked Ration Card Ref: [FILL OFFLINE BEFORE SUBMITTING]`,
    '',
    '1. Brief Summary of Issue (Non-Sensitive Draft):',
    safeNotes || '[Describe what happened at the FPS, e-PoS message, or service delay without putting Aadhaar/OTPs here.]',
    '',
    '2. Statutory & Entitlement Reference:',
    ...entitlementLines,
    'State top-ups, fees, and officer turnaround timelines are not pre-filled here — please verify against official state notifications.',
    '',
    ...(route.biometricFallbackSteps.length > 0
      ? [
          '3. Biometric Fallback Request Notes:',
          'Requested retry / OTP / authorised nominee / manual exemption register verification as applicable under DFPD / NFSA guidance.',
          '',
        ]
      : []),
    `${route.biometricFallbackSteps.length > 0 ? '4' : '3'}. Supporting Records Prepared / To Attach Offline:`,
    ...evidenceLines,
    '',
    `${route.biometricFallbackSteps.length > 0 ? '5' : '4'}. Request:`,
    'Kindly verify the transaction / e-PoS / allotment records, issue a written acknowledgment of this grievance, and inform me of the appropriate remedy under the applicable NFSA / State TPDS rules.',
    '',
    'Signed: [FILL NAME & SIGNATURE OFFLINE]',
    '',
    '---',
    `Note: ${GUIDE_META.scopeNotice}`,
  ];

  return {
    text: lines.join('\n'),
    detectedSensitive: uniqueDetected,
    recipientAuthority: tierInfo.authority,
    activeJurisdiction: route.activeJurisdiction.name,
  };
}

/**
 * Generates JSON and CSV formula-safe exports of local follow-up chronology entries.
 */
export function buildFollowUpExports(entries = []) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const json = JSON.stringify(
    {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      disclaimer: GUIDE_META.scopeNotice,
      dataKind: 'local_draft_unverified',
      entries: safeEntries,
    },
    null,
    2
  );

  const headers = [
    'ID',
    'Label',
    'Issue Type',
    'Home State',
    'Destination State',
    'Card Category',
    'Stage',
    'Incident Date',
    'Next Action Date',
    'Offline Receipt',
    'Notes (Redacted)',
  ];
  const rows = safeEntries.map((entry) => [
    entry.id,
    entry.shortLabel,
    ISSUE_TYPE_META[entry.issueType]?.label || entry.issueType,
    getStateProfile(entry.homeStateId).name,
    getStateProfile(entry.destinationStateId).name,
    entry.cardCategory,
    FOLLOW_UP_STAGE_LABELS[entry.stage] || entry.stage,
    entry.incidentDate,
    entry.nextActionDate || '',
    entry.offlineReceiptAvailable ? 'Yes' : 'No',
    entry.notes || '',
  ]);
  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');

  return { json, csv };
}

/**
 * Formats a zero-PII source gap / correction issue body for maintainers.
 */
export function buildCorrectionDraft(report) {
  const validation = validateCorrectionReport(report);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draftText: '', detectedSensitive: [] };
  }
  const detectedSensitive = [
    ...detectSensitiveData(report.summary || ''),
    ...detectSensitiveData(report.sourceId || ''),
  ];
  const safeSummary = redactPdsNote(report.summary, { max: 600, multiline: true });
  const safeUrl = report.officialUrl ? safeShareableHttpsUrl(report.officialUrl.trim()) : '';

  const draftText = [
    `[Data Gap / Source Correction] PDS Ration Portability Assistant (#${GUIDE_META.issueNumber})`,
    `Reason: ${report.reason}`,
    `Source ID (optional): ${redactPdsNote(report.sourceId || 'Not specified', { max: 60, multiline: false })}`,
    `Jurisdiction: ${getStateProfile(report.stateId || 'other').name}`,
    `Suggested Official HTTPS URL: ${safeUrl || 'None provided'}`,
    '',
    'Redacted Description (no personal data):',
    safeSummary,
    '',
    'Status: Draft generated locally for maintainer review (not automatically submitted).',
  ].join('\n');

  return {
    valid: true,
    errors: {},
    draftText,
    detectedSensitive: Array.from(new Set(detectedSensitive)),
  };
}
