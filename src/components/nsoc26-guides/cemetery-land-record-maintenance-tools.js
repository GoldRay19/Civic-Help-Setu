/**
 * Decision-support and validation helpers for the Public Cemetery Land Record
 * and Maintenance Request Guide (#7810).
 *
 * Reuses repository-tested PII detection, redaction, and HTTPS official-domain
 * validation helpers from src/services/cemeteryNavigatorService.js.
 *
 * Guarantees:
 * - Does not transmit submissions or claim ownership/plot title.
 * - Flags incomplete records and overlapping management authorities explicitly.
 * - Protects family and deceased-person information from public exposure.
 */

import {
  detectCemeteryPII,
  isOfficialSafeUrl,
  redactCemeterySensitiveText,
} from '../../services/cemeteryNavigatorService.js';
import {
  AUTHORITY_VARIANTS,
  OVERLAP_RULES,
  RECORD_DISCLOSURE_MATRIX,
  VERIFIED_CONTACTS,
} from '../../data/nsoc26-guides/public-cemetery-land-record-maintenance-guide.js';

const EXTRA_PUBLIC_PRIVACY_PATTERNS = Object.freeze([
  { code: 'MOURNER_OR_CEREMONY_PHOTO', label: 'reference to photographing mourners or a private ceremony', regex: /\b(?:photo(?:graph)?s?|pic(?:ture)?s?|video)\s+(?:of\s+)?(?:mourners?|funeral|burial\s+ceremony|private\s+ceremony|grieving\s+family)\b/i },
  { code: 'HEADSTONE_IDENTIFIER', label: 'readable headstone/gravestone inscription or family name', regex: /\b(?:headstone|gravestone|tombstone|plaque)\s+(?:reads?|says?|shows?|with\s+name)\s*[:=-]?\s*\S+/i },
]);

const normalize = (value) => String(value ?? '').trim();

/**
 * Validates whether a user-supplied URL is a safe HTTPS link and whether it matches
 * a recognised official government/public domain.
 */
export function validateOfficialContactUrl(url = '') {
  const value = normalize(url);
  if (!value) {
    return {
      ok: true,
      empty: true,
      isOfficialDomain: false,
      reason: 'empty',
      message: 'No local portal URL entered. Verify your local office on india.gov.in.',
    };
  }
  const result = isOfficialSafeUrl(value);
  if (!result.ok) {
    const messages = {
      https_required: 'Use an HTTPS official URL rather than unencrypted HTTP.',
      untrusted_host: 'URL shorteners, IP literals, and localhost links are not accepted as official contacts.',
      invalid_url: 'Enter a valid official HTTPS URL.',
    };
    return {
      ...result,
      empty: false,
      message: messages[result.reason] || 'Enter a valid official HTTPS URL.',
    };
  }
  return {
    ...result,
    empty: false,
    message: result.isOfficialDomain
      ? 'Official HTTPS domain syntax accepted. Confirm the specific ward/panchayat page is current.'
      : 'HTTPS URL accepted, but the domain is not in the standard official .gov.in/.nic.in allowlist — verify authenticity independently.',
  };
}

/**
 * Checks a hazard description or draft text for personal, deceased-person,
 * family, mourners, headstone, or exact grave GPS privacy risks.
 */
export function classifyHazardPrivacyRisk(text = '') {
  const value = normalize(text);
  const pii = detectCemeteryPII({ description: value });
  const extraMatches = [];

  for (const rule of EXTRA_PUBLIC_PRIVACY_PATTERNS) {
    if (rule.regex.test(value)) {
      extraMatches.push({ code: rule.code, label: rule.label });
    }
  }

  const allMatches = [...pii.matches, ...extraMatches];
  const deduped = [];
  const seen = new Set();
  for (const m of allMatches) {
    const sig = `${m.code}:${m.label}`;
    if (!seen.has(sig)) {
      seen.add(sig);
      deduped.push(m);
    }
  }

  let redactedPreview = redactCemeterySensitiveText(value, 1000);
  redactedPreview = redactedPreview.replace(
    EXTRA_PUBLIC_PRIVACY_PATTERNS[1].regex,
    '[REDACTED_HEADSTONE_INSCRIPTION]',
  );

  return {
    hasPrivacyRisk: deduped.length > 0,
    issues: deduped,
    redactedPreview,
    guidance: deduped.length > 0
      ? 'Remove private family, deceased-person, mourner, headstone, or exact GPS details before filing publicly. Describe only the public zone and observed issue.'
      : 'No obvious personal or family identifiers detected. Still verify no private details appear before submitting.',
  };
}

/**
 * Assesses completeness of a cemetery land record enquiry, correction request,
 * or maintenance record. Explicitly handles incomplete, legacy, unindexed,
 * unverified, and PII-bearing records.
 */
export function assessRecordCompleteness(record = {}) {
  const requestType = normalize(record.requestType) || 'land_record_enquiry';
  const variant = record.variant === 'panchayat' ? 'panchayat' : 'municipal';
  const cemeteryName = normalize(record.cemeteryName);
  const locality = normalize(record.locality);
  const managingAuthority = normalize(record.managingAuthority);
  const approximatePeriod = normalize(record.approximatePeriod);
  const plotOrSectionRef = normalize(record.plotOrSectionRef);
  const landSurveyRef = normalize(record.landSurveyRef);
  const fieldToCorrect = normalize(record.fieldToCorrect);
  const registerStatus = normalize(record.registerStatus) || 'unknown';
  const sourceUrl = normalize(record.sourceUrl);
  const notes = normalize(record.notes);

  const missingRequired = [];
  const missingOptional = [];
  const guidance = [];

  if (!cemeteryName) {
    missingRequired.push('Cemetery / burial ground name');
  }
  if (!locality) {
    missingRequired.push(variant === 'panchayat' ? 'Village / Gram Panchayat & district' : 'Ward / zone & city');
  }
  if (!managingAuthority || managingAuthority.toLowerCase() === 'unknown') {
    missingRequired.push('Managing authority (or mark as unconfirmed and request written confirmation)');
    guidance.push(
      variant === 'panchayat'
        ? 'If the rural custodian is unknown, ask both the Gram Panchayat Secretary/BDO and the village revenue officer (Patwari/Tehsildar) to confirm in writing.'
        : 'If the urban custodian is unknown, verify whether the ground belongs to the Municipality, Cantonment Board, Waqf Board, or a registered trust.',
    );
  }

  if (requestType === 'land_record_enquiry') {
    if (!landSurveyRef) {
      missingOptional.push(variant === 'panchayat' ? 'Survey / khasra / khatauni number' : 'Parcel / GIS / municipal survey number');
      guidance.push('Without a survey/parcel number, ask the revenue or estate desk to search by notified burial-ground name and village/ward boundary map.');
    }
  }

  if (requestType === 'correction_request') {
    if (!approximatePeriod) {
      missingRequired.push('Approximate burial date or register year/period');
    }
    if (!fieldToCorrect) {
      missingRequired.push('Exact record field needing correction (do not enter private ID numbers)');
    }
    if (!plotOrSectionRef) {
      missingOptional.push('Plot, section, or register page reference');
      guidance.push('If the plot or page reference is missing, ask the custodian to check alternate index volumes and spelling variants.');
    }
  }

  if (requestType === 'maintenance_request') {
    if (!approximatePeriod) {
      missingOptional.push('Date / time window when hazard or maintenance issue was observed');
    }
  }

  if (registerStatus === 'legacy_unindexed' || registerStatus === 'missing') {
    guidance.push(
      registerStatus === 'missing'
        ? 'Record marked missing: request a written "record unavailable / not found" reply and check parallel civil-registration or revenue archives before escalating.'
        : 'Legacy / unindexed register: narrow searches to a 1–3 year window and request manual inspection rules under local bye-laws or RTI.',
    );
  }

  const sourceCheck = validateOfficialContactUrl(sourceUrl);
  if (sourceCheck.empty) {
    missingOptional.push('Verified official source URL');
  } else if (!sourceCheck.ok) {
    missingRequired.push('Valid official HTTPS source URL (current link failed safety check)');
    guidance.push(sourceCheck.message);
  }

  const privacyCheck = classifyHazardPrivacyRisk([cemeteryName, locality, plotOrSectionRef, fieldToCorrect, notes].join(' '));
  if (privacyCheck.hasPrivacyRisk) {
    guidance.push(privacyCheck.guidance);
  }

  const totalChecks = 6;
  const penalties = Math.min(totalChecks, missingRequired.length + Math.min(2, missingOptional.length));
  const completenessPercent = Math.max(0, Math.round(((totalChecks - penalties) / totalChecks) * 100));

  let status = 'complete';
  if (missingRequired.length >= 2) {
    status = 'incomplete';
  } else if (missingRequired.length === 1 || missingOptional.length > 0 || registerStatus === 'missing' || registerStatus === 'legacy_unindexed') {
    status = 'partial';
  }

  return {
    status,
    isReady: missingRequired.length === 0 && !privacyCheck.hasPrivacyRisk,
    missingRequired,
    missingOptional,
    completenessPercent,
    registerStatus,
    sourceCheck,
    privacyIssues: privacyCheck.issues,
    hasPrivacyRisk: privacyCheck.hasPrivacyRisk,
    guidance,
    nonTitleNotice: 'Completeness checks support enquiry preparation only and do not validate land ownership, heirship, or plot title.',
  };
}

/**
 * Resolves primary authority, secondary/coordinating agencies, and overlapping
 * management custody conflicts for municipal and Gram Panchayat variants.
 */
export function resolveAuthorityJurisdiction({
  variant = 'municipal',
  custodyType = 'local_body',
  issueDomain = 'records',
  caretakerDiffersFromLandOwner = false,
  boundaryDisputed = false,
  externalRoadOrDrain = false,
  waqfOrTrustInvolved = false,
  cantonmentBorder = false,
  periUrbanTransition = false,
} = {}) {
  const safeVariant = variant === 'panchayat' ? 'panchayat' : 'municipal';
  const variantInfo = AUTHORITY_VARIANTS[safeVariant];

  const primaryAuthority =
    custodyType === 'cantonment'
      ? 'Cantonment Board / Defence Estates Office'
      : custodyType === 'waqf_or_trust'
        ? 'State Waqf Board / Registered Cemetery Trust'
        : issueDomain === 'land_records'
          ? safeVariant === 'panchayat'
            ? 'Village Revenue Officer (Patwari / Lekhpal / VAO) & Tehsildar'
            : 'District Revenue (Tehsildar / Survey) & Municipal Estate Cell'
          : issueDomain === 'maintenance' || issueDomain === 'hazards'
            ? safeVariant === 'panchayat'
              ? 'Gram Panchayat Office & Block Development Office (BDO)'
              : 'Municipal Engineering / Sanitation / Parks Desk'
            : issueDomain === 'access'
              ? safeVariant === 'panchayat'
                ? 'Gram Panchayat Secretary & Block Panchayat Samiti / SDM'
                : 'Municipal Zonal Officer / RPwD Access Nodal Desk'
              : variantInfo.primaryOffices[0].office;

  const overlapReasons = [];
  const coordinatingAuthorities = new Set();

  if (caretakerDiffersFromLandOwner) {
    overlapReasons.push('caretaker_vs_revenue');
    coordinatingAuthorities.add(
      safeVariant === 'panchayat'
        ? 'District Revenue / Tehsildar Land Records'
        : 'District Revenue / Tehsildar & Municipal Estate Cell',
    );
  }
  if (waqfOrTrustInvolved || custodyType === 'waqf_or_trust') {
    overlapReasons.push('waqf_or_trust');
    coordinatingAuthorities.add('State Waqf Board / Managing Trust Committee');
    coordinatingAuthorities.add(safeVariant === 'panchayat' ? 'Gram Panchayat civic desk' : 'Municipal civic-services desk');
  }
  if (cantonmentBorder || custodyType === 'cantonment') {
    overlapReasons.push('cantonment_overlap');
    coordinatingAuthorities.add('Cantonment Board / Defence Estates Office');
    if (cantonmentBorder) {
      coordinatingAuthorities.add('Adjacent Municipal Corporation / Council');
    }
  }
  if (periUrbanTransition || boundaryDisputed) {
    overlapReasons.push('peri_urban_transition');
    coordinatingAuthorities.add('Outgoing Gram Panchayat / BDO');
    coordinatingAuthorities.add('Incoming Municipal Council / Urban Local Body');
    coordinatingAuthorities.add('Sub-Divisional Magistrate (SDM) / District Collector');
  }
  if (externalRoadOrDrain) {
    overlapReasons.push('external_road_drain');
    coordinatingAuthorities.add('PWD / Irrigation / Rural Works / Power Discom');
  }

  // Always add civil registration note for records overlap if mixed
  if (issueDomain === 'land_records' && (custodyType === 'local_body' || custodyType === 'unknown')) {
    coordinatingAuthorities.add(variantInfo.primaryOffices[0].office);
  }

  // Remove exact duplicate of primaryAuthority from coordinating set
  coordinatingAuthorities.delete(primaryAuthority);

  const uniqueOverlapIds = [...new Set(overlapReasons)];
  const matchedOverlapRules = OVERLAP_RULES.filter((rule) => uniqueOverlapIds.includes(rule.id));
  const hasOverlap = matchedOverlapRules.length > 0 || custodyType === 'unknown' || boundaryDisputed;

  const handoffSequence = hasOverlap
    ? [
        `Step 1: Send written enquiry to ${primaryAuthority} asking for acknowledgement and confirmation of jurisdiction.`,
        `Step 2: Simultaneously log linked reference(s) with: ${[...coordinatingAuthorities].join('; ') || 'District Collector / Revenue Office'}.`,
        'Step 3: Do not rely on verbal redirection alone — request a written transfer memo or custody confirmation naming the responsible office.',
        'Step 4: If both offices disclaim responsibility, escalate via the district/state grievance portal (or CPGRAMS/RTI) attaching both written replies.',
      ]
    : [
        `Step 1: Submit your ${issueDomain.replaceAll('_', ' ')} enquiry to ${primaryAuthority}.`,
        'Step 2: Request an acknowledgement reference, responsible officer role, and next update route.',
        'Step 3: If unresolved, follow the published escalation ladder for your local body.',
      ];

  return {
    variant: safeVariant,
    variantLabel: variantInfo.label,
    primaryAuthority,
    coordinatingAuthorities: [...coordinatingAuthorities],
    hasOverlap,
    overlapReasons: uniqueOverlapIds,
    matchedOverlapRules,
    writtenConfirmationRequired: hasOverlap || custodyType === 'unknown',
    handoffSequence,
    conflictResolutionRoute:
      safeVariant === 'panchayat'
        ? 'Block Development Officer (BDO) → SDM / Tehsildar → District Collector / State Grievance Portal'
        : 'Zonal Officer → Municipal Commissioner → District Magistrate / State Urban Grievance Portal',
  };
}

/**
 * Returns verified official contact entries filtered by variant ('municipal' | 'panchayat' | 'all')
 * and optional scope, annotating each with HTTPS official-domain verification status.
 */
export function filterVerifiedContacts({
  variant = 'municipal',
  scope = 'all',
  contacts = VERIFIED_CONTACTS,
} = {}) {
  return contacts
    .filter((item) => {
      const variantMatch = variant === 'all' || item.variant === 'both' || item.variant === variant;
      const scopeMatch = scope === 'all' || item.scope === scope;
      return variantMatch && scopeMatch;
    })
    .map((item) => ({
      ...item,
      urlVerification: isOfficialSafeUrl(item.portalUrl),
    }));
}

/**
 * Looks up record disclosure guidance for a specific record type.
 */
export function getRecordDisclosureInfo(recordId) {
  return RECORD_DISCLOSURE_MATRIX.find((entry) => entry.id === recordId) || null;
}

/**
 * Builds a privacy-screened plain-text correction request draft.
 * Automatically redacts accidental personal or family identifiers in free-text fields.
 */
export function buildCorrectionRequestDraft({
  variant = 'municipal',
  cemeteryName = '',
  locality = '',
  registerType = 'Burial / interment register',
  approximatePeriod = '',
  plotOrSectionRef = '',
  fieldToCorrect = '',
  supportingEvidenceLabel = '',
  acknowledgementRef = '',
} = {}) {
  const safeVariantLabel = variant === 'panchayat' ? 'Gram Panchayat / BDO / Village Revenue Office' : 'Municipal Corporation / Council Cemetery Record Desk';
  const safeText = (v, fallback) => {
    const cleaned = redactCemeterySensitiveText(normalize(v), 240);
    return cleaned || fallback;
  };

  const rawCombined = [cemeteryName, locality, fieldToCorrect, supportingEvidenceLabel].join(' ');
  const privacy = classifyHazardPrivacyRisk(rawCombined);

  const draft = [
    'Subject: Request for Record Check / Clerical Correction Procedure (Privacy-Minimized Draft)',
    `Intended Authority: ${safeVariantLabel}`,
    `Cemetery / Burial Ground: ${safeText(cemeteryName, '[cemetery name]')}`,
    `Locality / Ward or Village: ${safeText(locality, '[ward/zone/city or village/district]')}`,
    `Register Type: ${safeText(registerType, '[burial register / land record / civil register]')}`,
    `Approximate Date / Year Window: ${safeText(approximatePeriod, '[approximate month/year or unknown]')}`,
    `Plot / Section / Survey Ref: ${safeText(plotOrSectionRef, '[if known; otherwise request archive search]')}`,
    `Field to Review / Correct: ${safeText(fieldToCorrect, '[field name only — do not put full IDs here]')}`,
    `Evidence Category Available: ${safeText(supportingEvidenceLabel, '[e.g., official receipt / death certificate — do not attach publicly]')}`,
    `Prior Reference (if any): ${safeText(acknowledgementRef, '[none yet]')}`,
    '',
    'Request: Please confirm (1) whether your office is the lawful custodian of this record, (2) which official correction form and proof-of-relationship requirements apply, and (3) how an updated extract or written decision will be issued.',
    'Note: Draft prepared locally via Civic Help Setu. Does not transmit data, establish heirship, or validate land/plot title.',
  ].join('\n');

  return {
    draft,
    privacyRedacted: privacy.hasPrivacyRisk,
    privacyIssues: privacy.issues,
  };
}

/**
 * Builds a privacy-screened plain-text hazard / access report draft.
 */
export function buildHazardReportDraft({
  variant = 'municipal',
  cemeteryName = '',
  locality = '',
  hazardLabel = '',
  publicZone = '',
  observedDate = '',
  description = '',
  accessImpact = '',
  priorReference = '',
} = {}) {
  const safeVariantLabel = variant === 'panchayat' ? 'Gram Panchayat / BDO Maintenance Desk' : 'Municipal Engineering / Sanitation / Zonal Desk';
  const privacy = classifyHazardPrivacyRisk([publicZone, description, accessImpact].join(' '));

  const sanitizeField = (v, fallback) => {
    const cleaned = redactCemeterySensitiveText(normalize(v), 500).replace(
      EXTRA_PUBLIC_PRIVACY_PATTERNS[1].regex,
      '[REDACTED_HEADSTONE_INSCRIPTION]',
    );
    return cleaned || fallback;
  };

  const draft = [
    'Subject: Public Cemetery Maintenance / Access Hazard Report (Non-Identifying Draft)',
    `Intended Authority: ${safeVariantLabel}`,
    `Cemetery / Burial Ground: ${sanitizeField(cemeteryName, '[cemetery name]')}`,
    `Locality / Ward or Village: ${sanitizeField(locality, '[ward/zone/city or village/district]')}`,
    `Hazard Category: ${sanitizeField(hazardLabel, '[category]')}`,
    `Public Area / Zone (no grave GPS): ${sanitizeField(publicZone, '[e.g., main gate, east boundary wall, entry ramp]')}`,
    `Observed Date: ${sanitizeField(observedDate, '[YYYY-MM-DD]')}`,
    `Factual Observation: ${sanitizeField(description, '[describe hazard visible from a safe public place]')}`,
    `Access / Accessibility Impact: ${sanitizeField(accessImpact, '[e.g., wheelchair ramp blocked / locked during posted hours]')}`,
    `Prior Reference (if any): ${sanitizeField(priorReference, '[none yet]')}`,
    '',
    'Safety & Privacy Confirmation: No private family details, deceased names, mourner photographs, or exact grave GPS coordinates are included.',
    'Note: Draft prepared locally via Civic Help Setu. Submit only through an official government portal or office counter and retain the acknowledgement number.',
  ].join('\n');

  return {
    draft,
    privacyRedacted: privacy.hasPrivacyRisk,
    privacyIssues: privacy.issues,
  };
}
