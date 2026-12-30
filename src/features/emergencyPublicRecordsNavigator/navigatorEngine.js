/**
 * @file navigatorEngine.js
 * @description Pure domain logic for Issue #8131:
 * - Honest source freshness evaluation
 * - Cross-department workflow resolution (reporting, digital recovery, certified copy, legal aid)
 * - Dynamic recovery checklist builder
 * - Privacy-minimized JSON packet & public source CSV export (CWE-1236 safe)
 * - Redacted incorrect-information draft generator
 */

import {
  CATALOG_VERIFIED_BASELINE,
  CATALOG_VERSION,
  DIGITAL_ACCESS_MODES,
  DISPUTE_STATUSES,
  DOCUMENT_DOMAINS,
  FRESHNESS_THRESHOLDS_DAYS,
  LOSS_SCENARIOS,
  OUT_OF_SCOPE_NOTICE,
  UNREDACTED_ID_WARNING,
  VALID_CORRECTION_TYPES,
  validateGuideInput,
} from './schema.js';
import {
  DOCUMENT_AUTHORITIES,
  LEGAL_AID_PATHWAYS,
  OFFICIAL_SOURCES,
  SCAM_PREVENTION_RULES,
  STATE_VARIATIONS,
} from './sources.js';
import {
  escapeCsvCell,
  maskReferenceHint,
  redactFreeText,
  toPublicSourceRecord,
  validateOfficialUrl,
} from './privacy.js';
import { stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((source) => [source.id, source]));
const STATE_MAP = new Map(STATE_VARIATIONS.map((state) => [state.code, state]));
const DOMAIN_MAP = new Map(DOCUMENT_DOMAINS.map((domain) => [domain.id, domain]));
const LOSS_MAP = new Map(LOSS_SCENARIOS.map((item) => [item.id, item]));
const ACCESS_MAP = new Map(DIGITAL_ACCESS_MODES.map((item) => [item.id, item]));
const DISPUTE_MAP = new Map(DISPUTE_STATUSES.map((item) => [item.id, item]));

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns today's ISO date (`YYYY-MM-DD`).
 */
export function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Calculates calendar-day difference (`referenceDate - pastDate`), returning null for invalid inputs.
 * @param {string | null | undefined} pastDate
 * @param {string | null | undefined} referenceDate
 */
function daysSince(pastDate, referenceDate) {
  if (!pastDate || !referenceDate || !ISO_DATE_RE.test(pastDate) || !ISO_DATE_RE.test(referenceDate)) {
    return null;
  }
  const pastMs = Date.parse(`${pastDate}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  if (!Number.isFinite(pastMs) || !Number.isFinite(refMs)) return null;
  return Math.floor((refMs - pastMs) / 86400000);
}

/**
 * Evaluates source freshness honestly without suppressing explicit non-verified states.
 * @param {object} source
 * @param {string} [referenceDate]
 */
export function evaluateSourceFreshness(source, referenceDate = CATALOG_VERIFIED_BASELINE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unverified',
      ageDays: null,
      label: 'Unverified',
      note: 'Source metadata unavailable.',
    };
  }

  const ageDays = daysSince(source.lastVerifiedDate, referenceDate);
  const explicit = source.verificationStatus || 'unverified';
  if (explicit === 'unavailable' || explicit === 'out_of_scope' || explicit === 'conflicting' || explicit === 'outdated') {
    const labelMap = {
      unavailable: 'Not centrally indexed / Unavailable',
      out_of_scope: 'Out of scope',
      conflicting: 'Portal transition / Conflicting',
      outdated: 'Outdated — verify live',
    };
    return {
      status: explicit,
      ageDays,
      label: labelMap[explicit],
      note: source.conflictOrGapNote || 'Verify directly on the official authority portal.',
    };
  }

  if (ageDays === null || ageDays < 0) {
    return {
      status: explicit === 'partial' ? 'partial' : 'unverified',
      ageDays: null,
      label: explicit === 'partial' ? 'Partial coverage (date unverified)' : 'Date unverified',
      note: source.conflictOrGapNote || 'Verify live status on the issuing authority portal.',
    };
  }

  const threshold = FRESHNESS_THRESHOLDS_DAYS[source.sourceType] || { agingDays: 45, outdatedDays: 90 };
  if (ageDays > threshold.outdatedDays) {
    return {
      status: 'outdated',
      ageDays,
      label: `Outdated (${ageDays}d since check)`,
      note: `Exceeded ${threshold.outdatedDays}-day freshness window for ${source.sourceType}. Re-verify live before relying on fees or links.`,
    };
  }
  if (ageDays > threshold.agingDays) {
    return {
      status: 'aging',
      ageDays,
      label: `Aging (${ageDays}d since check)`,
      note: `Approaching review window (${threshold.agingDays}d). Confirm live rules on the official portal.`,
    };
  }

  return {
    status: explicit === 'partial' ? 'partial' : 'verified',
    ageDays,
    label: explicit === 'partial' ? `Partial (${ageDays}d ago)` : `Verified (${ageDays}d ago)`,
    note: source.conflictOrGapNote || '',
  };
}

/**
 * Resolves full cross-department guidance for the user's selections.
 * @param {object} rawInput
 * @param {string} [referenceDate]
 */
export function resolveNavigatorPlan(rawInput, referenceDate = CATALOG_VERIFIED_BASELINE) {
  const validation = validateGuideInput(rawInput);
  const input = validation.normalized;
  const state = STATE_MAP.get(input.stateCode) || STATE_MAP.get('OTHER');
  const lossScenario = LOSS_MAP.get(input.lossScenario) || LOSS_SCENARIOS[0];
  const digitalAccess = ACCESS_MAP.get(input.digitalAccess) || DIGITAL_ACCESS_MODES[0];
  const disputeStatus = DISPUTE_MAP.get(input.disputeStatus) || DISPUTE_STATUSES[0];

  const selectedDomains = input.selectedDomains
    .map((id) => DOMAIN_MAP.get(id))
    .filter(Boolean);

  const authorities = DOCUMENT_AUTHORITIES.filter((entry) =>
    input.selectedDomains.includes(entry.domainId)
  ).map((entry) => {
    const linkedSources = entry.sourceIds
      .map((id) => SOURCE_MAP.get(id))
      .filter(Boolean)
      .map((source) => ({
        ...source,
        freshness: evaluateSourceFreshness(source, referenceDate),
      }));

    const stateNote =
      entry.domainId === 'land'
        ? `${state.name}: ${state.landPortalName}. ${state.civilAndDisasterNote}`
        : entry.domainId === 'civil' && state.code === 'TN'
          ? 'Tamil Nadu uses its official state civil registration portal (crstn.org) alongside CRS guidance.'
          : `${state.name}: Check district collectorate / e-District / local office notices for state fee schedules and disaster waiver orders.`;

    return {
      ...entry,
      linkedSources,
      stateNote,
    };
  });

  const landSource = SOURCE_MAP.get(state.landPortalSourceId) || SOURCE_MAP.get('dolr-dilrmp');
  const stateLandPortal = landSource
    ? { ...landSource, freshness: evaluateSourceFreshness(landSource, referenceDate) }
    : null;

  const relevantSources = OFFICIAL_SOURCES.filter((source) => {
    const matchesState = source.stateCodes.includes('ALL') || source.stateCodes.includes(state.code);
    const matchesDomain = source.domainIds.some((id) => input.selectedDomains.includes(id));
    return matchesState && matchesDomain;
  }).map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));

  const legalAidRecommended = input.disputeStatus !== 'none';
  const legalAidPathways = LEGAL_AID_PATHWAYS.map((pathway) => {
    const source = SOURCE_MAP.get(pathway.sourceId);
    return {
      ...pathway,
      source: source ? { ...source, freshness: evaluateSourceFreshness(source, referenceDate) } : null,
      highlighted:
        legalAidRecommended ||
        pathway.id === 'nalsa-sec12e' ||
        (input.disputeStatus === 'ownership_or_benefit_dispute' && pathway.id !== 'cpengrams-cpgrams'),
    };
  });

  const stagePlan = buildStagePlan({
    state,
    selectedDomains,
    lossScenario,
    digitalAccess,
    disputeStatus,
    authorities,
    legalAidRecommended,
  });

  const checklist = buildChecklist({
    state,
    lossScenario,
    digitalAccess,
    disputeStatus,
    authorities,
    legalAidRecommended,
  });

  return {
    catalogVersion: CATALOG_VERSION,
    referenceDate,
    validation,
    input,
    state,
    stateLandPortal,
    selectedDomains,
    lossScenario,
    digitalAccess,
    disputeStatus,
    authorities,
    relevantSources,
    legalAidRecommended,
    legalAidPathways,
    stagePlan,
    checklist,
    scamRules: SCAM_PREVENTION_RULES,
  };
}

function buildStagePlan({
  state,
  selectedDomains,
  lossScenario,
  digitalAccess,
  disputeStatus,
  authorities,
  legalAidRecommended,
}) {
  const domainNames = selectedDomains.map((d) => d.shortLabel).join(', ');
  const needsPoliceReport =
    lossScenario.id === 'lost_evacuation' ||
    lossScenario.id === 'stolen_misuse_risk' ||
    authorities.some((a) => ['id-passport', 'id-dl-rc', 'land-deed', 'edu-university-degree'].includes(a.id));

  return [
    {
      id: 'preserve_and_report',
      stepLabel: 'Stage 1 · Preserve & Report Loss',
      priority: 'Immediate',
      summary: lossScenario.guidance,
      actions: [
        'Keep remaining paper fragments flat and dry — never laminate, bleach, or throw away torn seals.',
        'Photograph fragments privately ONLY to record reference numbers; never post unredacted IDs in public relief groups or social media.',
        needsPoliceReport
          ? `File a Police Lost Article / NCR (${state.code === 'DL' ? 'Delhi Police lostfound.delhipolice.gov.in' : 'state CCTNS portal or local station'}) — or a formal FIR if theft/identity misuse is suspected.`
          : 'Log a disaster panchnama / relief-camp acknowledgement mentioning lost household records where available.',
        lossScenario.id === 'stolen_misuse_risk'
          ? 'Lock Aadhaar biometrics on myAadhaar, block lost SIMs via Sanchar Saathi, and call 1930 if fraud occurs.'
          : `Check ${state.name} collectorate / DEOC (1077) notices for temporary document-replacement camps and fee waivers.`,
      ],
    },
    {
      id: 'recover_digital',
      stepLabel: 'Stage 2 · Recover Digital Records First',
      priority: digitalAccess.id === 'mobile_otp_available' ? 'Fastest path' : 'After access recovery',
      summary: digitalAccess.note,
      actions: [
        `Target categories selected: ${domainNames}. Pull issuer-verified digital copies before paying for physical reprints.`,
        'Use DigiLocker / UMANG for IT-Act-equivalent digital Aadhaar, PAN, e-EPIC, DL/RC, uploaded board/university awards, and linked civil certificates.',
        inputHasDomain(selectedDomains, 'land')
          ? `Check ${state.landPortalName} for informational or digitally signed land extracts before visiting the Tahsil/SRO.`
          : 'Save downloaded PDFs only to your personal protected device or offline drive — avoid shared cyber-cafe desktops.',
      ],
    },
    {
      id: 'certified_copy',
      stepLabel: 'Stage 3 · Request Certified / Duplicate Physical Copies',
      priority: 'Formal replacement',
      summary:
        'Use official portals, authorized CSC/e-District counters, or the issuing record room directly. Confirm live fees, acceptable alternatives, and Right to Public Services deadlines before paying.',
      actions: authorities.slice(0, 6).map(
        (auth) => `${auth.documentType.split(' (')[0]} -> ${auth.responsibleAuthority}`
      ),
    },
    {
      id: 'legal_aid',
      stepLabel: 'Stage 4 · Disputes, Missing Registers & Free Legal Aid',
      priority: legalAidRecommended ? 'Recommended now' : 'If needed later',
      summary: legalAidRecommended
        ? `Because you indicated "${disputeStatus.label}", consult free legal aid before signing affidavits, indemnity bonds, or accepting a rejection.`
        : 'Routine replacements rarely need court action; keep these free legal aid channels handy if an office register is missing, a name/DOB mismatches, or a claim is rejected.',
      actions: [
        'Call NALSA toll-free helpline 15100 or visit your District Legal Services Authority (DLSA) — Section 12(e) covers disaster victims without an income limit.',
        'Use Tele-Law (tele-law.in) for pre-litigation legal advice on affidavits, delayed birth/death registration, or land/heirship disputes.',
        'Escalate stalled duplicate requests with redacted reference numbers only via CPGRAMS / CPENGRAMS (pgportal.gov.in).',
      ],
    },
  ];
}

function inputHasDomain(domains, domainId) {
  return domains.some((d) => d.id === domainId);
}

function buildChecklist({ state, lossScenario, digitalAccess, disputeStatus, authorities, legalAidRecommended }) {
  const items = [
    {
      id: 'chk-redact-safety',
      group: 'Safety & Privacy',
      label: 'Keep unredacted IDs offline and out of public groups, social posts, and third-party chats',
    },
    {
      id: 'chk-preserve-fragments',
      group: 'Safety & Privacy',
      label: 'Air-dry and store any damaged paper fragments flat between clean sheets (no lamination)',
    },
    {
      id: 'chk-loss-report',
      group: 'Loss Reporting',
      label:
        lossScenario.id === 'stolen_misuse_risk'
          ? 'File formal FIR for stolen documents and lock Aadhaar biometrics / lost SIMs'
          : 'Record disaster panchnama / relief acknowledgement or file Police Lost Article Report (NCR)',
    },
    {
      id: 'chk-state-waiver',
      group: 'Loss Reporting',
      label: `Check ${state.name} District Collectorate / DEOC (1077) notice for replacement camps or fee waivers`,
    },
    {
      id: 'chk-digital-recovery',
      group: 'Digital Recovery',
      label:
        digitalAccess.id === 'mobile_otp_available'
          ? 'Recover available digital copies in DigiLocker / UMANG / issuer portals'
          : 'Restore registered mobile SIM or visit authorized CSC / Seva Kendra for assisted recovery',
    },
    {
      id: 'chk-official-receipt',
      group: 'Scam Prevention',
      label: 'Verify portal URL in Domain Verifier and collect itemized printed acknowledgement receipts',
    },
  ];

  authorities.forEach((auth) => {
    items.push({
      id: `chk-doc-${auth.id}`,
      group: 'Department Replacements',
      label: `Check official fee/deadline & request copy: ${auth.documentType.split(' (')[0]}`,
    });
  });

  if (legalAidRecommended || disputeStatus.id !== 'none') {
    items.push({
      id: 'chk-legal-aid',
      group: 'Legal Aid & Disputes',
      label: 'Contact DLSA / NALSA (15100) or Tele-Law before signing disputed affidavits or appeals',
    });
  }

  return items;
}

/**
 * Generates a CSV export containing strictly vetted public source catalog entries.
 * Formula injection (CWE-1236) is neutralized per cell.
 * @param {string} [referenceDate]
 */
export function exportPublicSourcesCsv(referenceDate = CATALOG_VERIFIED_BASELINE) {
  const headers = [
    'id',
    'title',
    'issuingAuthority',
    'sourceType',
    'domainIds',
    'stateScope',
    'sourceUrl',
    'publicationDate',
    'effectiveDate',
    'lastVerifiedDate',
    'verificationStatus',
    'freshnessStatus',
    'ruleOrNoticeVersion',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const source of OFFICIAL_SOURCES) {
    const publicRec = toPublicSourceRecord(source);
    if (!publicRec) continue;
    const freshness = evaluateSourceFreshness(source, referenceDate);
    rows.push(
      [
        publicRec.id,
        publicRec.title,
        publicRec.issuingAuthority,
        publicRec.sourceType,
        publicRec.domainIds,
        publicRec.stateScope,
        publicRec.sourceUrl,
        publicRec.publicationDate,
        publicRec.effectiveDate,
        publicRec.lastVerifiedDate,
        publicRec.verificationStatus,
        freshness.status,
        publicRec.ruleOrNoticeVersion,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}

/**
 * Builds a private, client-only JSON preparation packet (isPublicView: false).
 * Redacts optional notes and masks reference hints before exporting.
 */
export function buildPrivatePreparationPacket({
  resolvedPlan,
  checkedItemIds = [],
  optionalNote = '',
  referenceHint = '',
}) {
  const sanitizedNote = redactFreeText(optionalNote, 1000);
  const maskedRef = maskReferenceHint(referenceHint);
  const checkedSet = new Set(Array.isArray(checkedItemIds) ? checkedItemIds : []);

  return {
    schemaVersion: '1.0.0',
    catalogVersion: resolvedPlan.catalogVersion,
    generatedOn: resolvedPlan.referenceDate,
    isPublicView: false,
    privacyNotice: OUT_OF_SCOPE_NOTICE,
    unredactedIdWarning: UNREDACTED_ID_WARNING,
    selections: {
      stateCode: resolvedPlan.state.code,
      stateName: resolvedPlan.state.name,
      selectedDomains: resolvedPlan.input.selectedDomains,
      lossScenario: resolvedPlan.lossScenario.id,
      digitalAccess: resolvedPlan.digitalAccess.id,
      disputeStatus: resolvedPlan.disputeStatus.id,
    },
    maskedReferenceHint: maskedRef || null,
    redactedPersonalNote: sanitizedNote.text || null,
    redactionsApplied: sanitizedNote.redactions,
    checklist: resolvedPlan.checklist.map((item) => ({
      id: item.id,
      group: item.group,
      label: item.label,
      completed: checkedSet.has(item.id),
    })),
    authorities: resolvedPlan.authorities.map((auth) => ({
      id: auth.id,
      documentType: auth.documentType,
      responsibleAuthority: auth.responsibleAuthority,
      feeDeadlineSourceNote: auth.feeDeadlineSourceNote,
      acceptableAlternatives: auth.acceptableAlternatives,
    })),
    emergencyContacts: {
      emergency: '112',
      districtEmergencyOps: '1077',
      freeLegalAidNALSA: '15100',
      cyberCrimeFraud: '1930',
    },
  };
}

/**
 * Generates a redacted local draft report for outdated/incorrect information (`isPublicView: false`).
 * Rejects non-allowlisted URLs and strips unredacted personal data.
 */
export function buildCorrectionReportDraft({
  sourceId,
  issueType,
  observedDate = '',
  proposedUrl = '',
  description = '',
}) {
  const source = SOURCE_MAP.get(sourceId) || null;
  const safeType = VALID_CORRECTION_TYPES.has(issueType) ? issueType : 'other_factual_gap';
  const cleanDate = ISO_DATE_RE.test(String(observedDate || '').trim())
    ? String(observedDate).trim()
    : null;
  const cleanProposedUrl = String(proposedUrl || '').trim();
  let validatedProposedUrl = null;
  let rejectedUrlReason = null;

  if (cleanProposedUrl) {
    const valid = validateOfficialUrl(cleanProposedUrl);
    if (valid) {
      validatedProposedUrl = stripUrlForSharing(valid);
    } else {
      rejectedUrlReason =
        'Proposed URL was removed because it is not credential-free HTTPS on the curated official-domain allowlist.';
    }
  }

  const redactedDesc = redactFreeText(description, 1200);
  const safeSourceId = source ? source.id : sanitizePlainText(sourceId, { max: 80, multiline: false });

  return {
    isPublicView: false,
    warning: UNREDACTED_ID_WARNING,
    sourceId: safeSourceId || 'unspecified',
    sourceTitle: source ? source.title : 'Unspecified source',
    issueType: safeType,
    observedDate: cleanDate,
    proposedOfficialUrl: validatedProposedUrl,
    rejectedUrlReason,
    redactedDescription: redactedDesc.text,
    redactionsApplied: redactedDesc.redactions,
    instructions:
      'Review this local redacted draft to confirm zero personal IDs remain before pasting into the repository Incorrect Information issue template for maintainer verification.',
  };
}
