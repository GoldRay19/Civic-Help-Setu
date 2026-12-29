/**
 * @file engine.js
 * @description Pure deterministic routing, source freshness evaluation,
 * filtering, safe exports, and local-only correction draft builder for
 * Issue #6928: Birth and Death Registration Delayed Entry and Certificate Correction.
 */

import {
  CATALOG_METADATA,
  DOCUMENT_CHECKLIST,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
} from './catalog.js';
import {
  redactSensitiveText,
  safeHttpsUrl,
  sanitizeCorrectionDraft,
  stripForbiddenKeys,
} from './privacy.js';
import {
  AGING_AFTER_DAYS,
  DATA_QUALITY_STATUSES,
  DEFAULT_REFERENCE_DATE,
  GOVERNANCE_TIER_LABELS,
  LOCAL_BODY_TYPES,
  STALE_AFTER_DAYS,
  daysBetweenIsoDates,
  isValidIsoDate,
} from './schema.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((src) => [src.id, src]));
const STATE_BY_CODE = new Map(STATE_PROFILES.map((s) => [s.code, s]));

/**
 * Classifies a source record's freshness and data-quality status transparently.
 *
 * Precedence:
 * 1. Explicit unavailable -> unavailable
 * 2. Explicit conflicting -> conflicting
 * 3. Explicit incomplete / missing or invalid or future date -> incomplete
 * 4. Age > 180 days -> stale
 * 5. Age > 90 days -> aging
 * 6. Otherwise -> verified
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: DATA_QUALITY_STATUSES.INCOMPLETE,
      label: 'Incomplete Metadata',
      ageDays: null,
      tone: 'warning',
      reason: 'Source record is missing metadata.',
    };
  }

  const reported = String(source.reportedStatus || '').toLowerCase();
  const safeRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const ageDays = source.lastVerifiedDate
    ? daysBetweenIsoDates(source.lastVerifiedDate, safeRefDate)
    : null;

  if (reported === DATA_QUALITY_STATUSES.UNAVAILABLE) {
    return {
      status: DATA_QUALITY_STATUSES.UNAVAILABLE,
      label: 'Unavailable (Use Offline Fallback)',
      ageDays,
      tone: 'danger',
      reason: 'Portal or direct URL could not be verified as available in this snapshot.',
    };
  }

  if (reported === DATA_QUALITY_STATUSES.CONFLICTING) {
    return {
      status: DATA_QUALITY_STATUSES.CONFLICTING,
      label: 'Conflicting Guidance Flagged',
      ageDays,
      tone: 'warning',
      reason: 'Official pages or local circulars show conflicting rule text — verify directly before filing.',
    };
  }

  if (
    reported === DATA_QUALITY_STATUSES.INCOMPLETE ||
    !source.lastVerifiedDate ||
    ageDays === null ||
    ageDays < 0
  ) {
    return {
      status: DATA_QUALITY_STATUSES.INCOMPLETE,
      label: 'Incomplete Metadata / Date Check Needed',
      ageDays: ageDays !== null && ageDays >= 0 ? ageDays : null,
      tone: 'warning',
      reason:
        ageDays !== null && ageDays < 0
          ? 'Verification date is in the future relative to the snapshot date.'
          : 'Last-verified date or state/local detail is missing.',
    };
  }

  if (ageDays > STALE_AFTER_DAYS) {
    return {
      status: DATA_QUALITY_STATUSES.STALE,
      label: `Stale (${ageDays} days old)`,
      ageDays,
      tone: 'danger',
      reason: `Snapshot is older than ${STALE_AFTER_DAYS} days and should be re-verified on the official domain.`,
    };
  }

  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: DATA_QUALITY_STATUSES.AGING,
      label: `Aging (${ageDays} days old)`,
      ageDays,
      tone: 'caution',
      reason: `Snapshot is between ${AGING_AFTER_DAYS + 1} and ${STALE_AFTER_DAYS} days old.`,
    };
  }

  return {
    status: DATA_QUALITY_STATUSES.VERIFIED,
    label: `Verified Snapshot (${ageDays}d ago)`,
    ageDays,
    tone: 'ok',
    reason: 'Verified within the current 90-day freshness window.',
  };
}

function getLocalBodyLabel(localBodyType) {
  const match = LOCAL_BODY_TYPES.find((item) => item.id === localBodyType);
  return match ? match.label : 'Local Body Registrar (Place of Occurrence)';
}

function getLocalRegistrarRole(localBodyType) {
  switch (localBodyType) {
    case 'municipal_corporation':
      return 'Medical Officer of Health / Zonal Sub-Registrar (Municipal Corporation)';
    case 'municipality_council':
      return 'Executive Officer / Municipal Registrar (Nagar Palika / Town Council)';
    case 'gram_panchayat':
      return 'Panchayat Secretary / Talati / Village Registrar (Rural / PHC)';
    case 'cantonment_board':
      return 'Cantonment Executive Officer / Cantonment Registrar';
    default:
      return 'Local Registrar of Births & Deaths (verify custodian of the place-of-occurrence register)';
  }
}

/**
 * Pure deterministic planner computing the 4-tier authority breakdown,
 * cautions, tailored document checklist, process stages, and point-of-use
 * official sources with freshness metadata.
 */
export function buildJurisdictionPlan({
  eventType = 'birth',
  servicePathway = 'delayed_entry',
  delayWindow = 'over_1_to_2_years',
  correctionType = 'clerical_formal',
  occurrenceSetting = 'institutional',
  stateCode = 'DL',
  localBodyType = 'municipal_corporation',
  urgentOrDisputed = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeState = STATE_BY_CODE.get(stateCode) || STATE_BY_CODE.get('OTHER');
  const cautions = [];
  let primaryActionSummary;
  let statutoryBasis = 'Registration of Births and Deaths Act, 1969 (as amended in 2023 & 2026)';

  // 1. Core rule: Place of occurrence
  cautions.push({
    tone: 'info',
    title: 'Place of Occurrence Rule',
    detail:
      'Applications must be submitted to the Registrar covering the exact location where the event occurred — not where the applicant currently lives.',
  });

  // 2. Pathway-specific routing
  if (servicePathway === 'delayed_entry') {
    if (delayWindow === 'within_21_days') {
      primaryActionSummary = 'Normal registration directly with the local Registrar (no late fee).';
      statutoryBasis = 'RBD Act 1969 — Normal reporting window (up to 21 days)';
    } else if (delayWindow === 'days_22_to_30') {
      primaryActionSummary = 'Late registration with the local Registrar on payment of prescribed state late fee.';
      statutoryBasis = 'RBD Act 1969 — Section 13(1) (22 to 30 days)';
    } else if (delayWindow === 'days_31_to_1_year') {
      primaryActionSummary =
        'Delayed registration requiring written permission of the District Registrar (or prescribed authority), fee, and self-attested supporting documents.';
      statutoryBasis = 'RBD Act 1969 — Section 13(2) (31 days to 1 year)';
    } else if (delayWindow === 'over_1_to_2_years') {
      primaryActionSummary =
        'Requires a written order from the District Magistrate (DM), Sub-Divisional Magistrate (SDM), or authorised Executive Magistrate (BNSS s.14(1)) after verification and fee.';
      statutoryBasis = 'RBD Act 1969 as amended by Act No. 12 of 2026 — Section 13(3) (1 to 2 years)';
      cautions.push({
        tone: 'caution',
        title: 'Transition Alert: 1–2 Year Executive Magistrate Window',
        detail:
          'Confirm exact affidavit/verification formats at the SDM or District Registrar office; fees and enquiry steps vary by state rules.',
      });
    } else if (delayWindow === 'over_2_years') {
      primaryActionSummary =
        'Requires a formal order from a Judicial Magistrate of the First Class (JMFC) having local jurisdiction, after verification and prescribed fee.';
      statutoryBasis = 'RBD (Amendment) Act, 2026 (Act No. 12 of 2026) — Section 13(3A) (>2 years, eff. 1 Oct 2026)';
      cautions.push({
        tone: 'warning',
        title: '2026 Statutory Change — Legacy Portal Wording May Conflict',
        detail:
          'Before October 2026, delays over 1 year were routed to DM/SDM/Executive Magistrate under the 2023 Amendment. Effective 1 Oct 2026, delays beyond 2 years require a JMFC order. Always verify local High Court / State Chief Registrar circulars.',
      });
    } else {
      primaryActionSummary =
        'Start by requesting a register search / Non-Availability Certificate (NAC) to confirm the exact event date and whether an entry already exists.';
      cautions.push({
        tone: 'caution',
        title: 'Exact Date Needed Before Choosing Magistrate Authority',
        detail:
          'Because the 2026 Act splits >1-year delays at the 2-year mark (DM/SDM vs JMFC), gather hospital, school, or cremation records first to establish the timeline.',
      });
    }
  } else if (servicePathway === 'certificate_correction') {
    if (correctionType === 'clerical_formal') {
      primaryActionSummary =
        'Apply to the local Registrar for a clerical/formal error correction (spelling, typo, transposed digit) under Rule 11 with supporting proof.';
      statutoryBasis = 'RBD Act 1969 — Section 15 & State Rules (Rule 11)';
    } else if (correctionType === 'substantive_change') {
      primaryActionSummary =
        'Apply under Section 15 with strong independent corroborating records proving the entry is erroneous in form or substance; the Registrar records a signed, dated marginal note (never erasing the original).';
      statutoryBasis = 'RBD Act 1969 — Section 15 (Erroneous in Form or Substance)';
      cautions.push({
        tone: 'caution',
        title: 'Original Entry Is Never Overwritten',
        detail:
          'Section 15 mandates a marginal entry signed and dated by the Registrar. If refused orally, ask for a written speaking order so you can pursue statutory escalation or legal aid.',
      });
    } else if (correctionType === 'duplicate_or_fraudulent') {
      primaryActionSummary =
        'File a Section 15 cancellation/enquiry representation before the Registrar custodian with documentary proof of the duplicate or improper entry.';
      statutoryBasis = 'RBD Act 1969 — Section 15 (Cancellation / Fraudulent or Improper Entry)';
      cautions.push({
        tone: 'warning',
        title: 'Contested Cancellations May Require Formal Notice & Legal Aid',
        detail:
          'Cancellation inquiries affect legal rights and typically require notice to affected parties. Consider consulting DLSA (15100) for procedural guidance.',
      });
    } else {
      primaryActionSummary =
        'Submit your existing certificate extract and supporting records to the local Registrar to confirm whether the change is treated as clerical (Rule 11) or substantive (Section 15).';
    }
  } else if (servicePathway === 'name_insertion') {
    if (eventType !== 'birth') {
      cautions.push({
        tone: 'warning',
        title: 'Name Insertion Applies to Birth Records Only',
        detail:
          'For death or stillbirth records with an incorrect or missing name, use the Certificate Correction / Cancellation (Section 15) pathway instead.',
      });
    }
    primaryActionSummary =
      'Request child name insertion by parents/guardian before the Registrar holding the birth entry. Check your State Rule 10 free vs late-fee window.';
    statutoryBasis = 'RBD Act 1969 — Section 14 & State Rules (Rule 10)';
  } else {
    primaryActionSummary =
      'Apply for a register search, certified extract, or Non-Availability Certificate (NAC) at the Registrar office where the event occurred. Also check DigiLocker for digital copies.';
    statutoryBasis = 'RBD Act 1969 — Section 17 (Search & Certified Extracts)';
  }

  // 3. Occurrence-setting alerts
  if (occurrenceSetting === 'outside_india') {
    cautions.push({
      tone: 'warning',
      title: 'Event Outside India — Separate Consular Framework',
      detail:
        'Births or deaths of Indian citizens occurring abroad are reported through the Indian Embassy/Consulate under separate citizenship/consular procedures, not local Indian municipal registrars.',
    });
  } else if (occurrenceSetting === 'unknown_or_found') {
    cautions.push({
      tone: 'warning',
      title: 'Unknown Parentage / Public Place / Unclaimed Body',
      detail:
        'Requires police/child-welfare/hospital intimation records alongside the officer-in-charge report. Seek guidance from the District Registrar or DLSA (15100) if records are missing.',
    });
  } else if (occurrenceSetting === 'home') {
    cautions.push({
      tone: 'info',
      title: 'Domiciliary (Home) Event Documentation',
      detail:
        'For home births or deaths, ASHA/ANM/midwife records, Form 4A (for deaths attended by a doctor), or cremation/burial slips help corroborate the date and location.',
    });
  }

  if (eventType === 'stillbirth') {
    cautions.push({
      tone: 'info',
      title: 'Stillbirth Reporting Confidentiality',
      detail:
        'Stillbirth entries are filed on Form 3 with special privacy handling. Verify confidential certificate issuance practices directly with the hospital and local Registrar.',
    });
  }

  if (safeState.coverageStatus === 'conflicting') {
    cautions.push({
      tone: 'warning',
      title: `State Data Flag: Conflicting Guidance (${safeState.name})`,
      detail: safeState.stateNote,
    });
  } else if (safeState.coverageStatus === 'unavailable') {
    cautions.push({
      tone: 'danger',
      title: `State Data Flag: Portal Link Unavailable (${safeState.name})`,
      detail: safeState.stateNote,
    });
  } else if (safeState.coverageStatus === 'incomplete') {
    cautions.push({
      tone: 'caution',
      title: `State Data Flag: Incomplete Local Mapping (${safeState.name})`,
      detail: safeState.stateNote,
    });
  }

  if (urgentOrDisputed) {
    cautions.push({
      tone: 'danger',
      title: 'Urgent / Disputed Matter — Safe Support Reminder',
      detail:
        'For disputed parentage, contested corrections, or JMFC petitions, contact NALSA / DLSA Free Legal Aid at 15100. For immediate physical safety emergencies only, dial 112. Civic Help Setu cannot dispatch emergency services or adjudicate disputes.',
    });
  }

  // 4. Four-tier authority breakdown
  const authorities = [
    {
      tier: 'central',
      tierLabel: GOVERNANCE_TIER_LABELS.central,
      authorityName: 'Office of the Registrar General, India (MHA) / RBD Act 1969, 2023 & 2026',
      roleSummary: statutoryBasis,
    },
    {
      tier: 'state',
      tierLabel: GOVERNANCE_TIER_LABELS.state,
      authorityName: `${safeState.name} — ${safeState.portalName}`,
      roleSummary: safeState.stateNote,
    },
    {
      tier: 'district',
      tierLabel: GOVERNANCE_TIER_LABELS.district,
      authorityName: safeState.districtAuthority,
      roleSummary:
        servicePathway === 'delayed_entry' && delayWindow === 'over_2_years'
          ? 'JMFC has jurisdiction under s.13(3A) for >2-year delays; check eCourts & DLSA for filing procedure.'
          : 'Handles 31d–1y written permission (District Registrar), 1–2y orders (DM/SDM/Executive Magistrate), and administrative escalations.',
    },
    {
      tier: 'local_body',
      tierLabel: GOVERNANCE_TIER_LABELS.local_body,
      authorityName: `${getLocalBodyLabel(localBodyType)} — ${getLocalRegistrarRole(localBodyType)}`,
      roleSummary:
        'Custodian of the civil register for the exact place of occurrence. Accepts Form 1/2/3, issues NAC, conducts Rule 11 / Section 15 marginal updates, and issues certified extracts.',
    },
  ];

  // 5. Tailored document checklist
  const checklist = DOCUMENT_CHECKLIST.filter((item) => {
    const pathwayMatch = item.appliesTo.includes(servicePathway);
    const eventMatch = item.events.includes(eventType);
    const delayMatch =
      !item.minDelay ||
      (servicePathway === 'delayed_entry' && item.minDelay.includes(delayWindow));
    return pathwayMatch && eventMatch && delayMatch;
  });

  // 6. Point-of-use sources with freshness evaluation
  const sourceIdSet = new Set([
    'rbd_act_1969',
    'rbd_amendment_2026',
    'crs_orgi_portal',
    ...(safeState.sourceIds || []),
  ]);
  if (servicePathway === 'delayed_entry' && delayWindow === 'over_2_years') {
    sourceIdSet.add('ecourts_portal');
    sourceIdSet.add('nalsa_portal');
  }
  if (servicePathway === 'duplicate_or_nac') {
    sourceIdSet.add('digilocker_portal');
  }
  if (urgentOrDisputed) {
    sourceIdSet.add('nalsa_portal');
  }

  const pointOfUseSources = Array.from(sourceIdSet)
    .map((id) => SOURCE_BY_ID.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      safeUrl: safeHttpsUrl(src.sourceUrl),
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  return {
    ruleVersion: CATALOG_METADATA.ruleVersion,
    referenceDate: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    state: safeState,
    localBodyLabel: getLocalBodyLabel(localBodyType),
    statutoryBasis,
    primaryActionSummary,
    requiresJmfcOrder: servicePathway === 'delayed_entry' && delayWindow === 'over_2_years',
    requiresExecutiveMagistrate:
      servicePathway === 'delayed_entry' && delayWindow === 'over_1_to_2_years',
    authorities,
    cautions,
    checklist,
    stages: PROCESS_STAGES,
    pointOfUseSources,
  };
}

/**
 * Returns the full source directory with freshness evaluation, filtered by
 * tier, quality status, and search query.
 */
export function filterSources({
  tier = 'all',
  status = 'all',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeQuery = redactSensitiveText(query, 80).text.toLowerCase();

  return OFFICIAL_SOURCES.map((src) => ({
    ...src,
    safeUrl: safeHttpsUrl(src.sourceUrl),
    freshness: evaluateSourceFreshness(src, referenceDate),
  })).filter((item) => {
    if (tier !== 'all' && item.tier !== tier) return false;
    if (status !== 'all' && item.freshness.status !== status) return false;
    if (safeQuery) {
      const haystack = `${item.title} ${item.authority} ${item.geography} ${item.ruleVersion} ${item.caveat}`.toLowerCase();
      if (!haystack.includes(safeQuery)) return false;
    }
    return true;
  });
}

/**
 * Builds a privacy-safe local-only source correction report draft.
 */
export function createCorrectionReportDraft(rawDraft) {
  const result = sanitizeCorrectionDraft(rawDraft);
  if (!result.draft) {
    return { ok: false, draft: null, errors: result.errors, redactedKinds: result.redactedKinds };
  }

  const matchedSource = SOURCE_BY_ID.get(result.draft.sourceId) || null;
  return {
    ok: true,
    errors: [],
    redactedKinds: result.redactedKinds,
    draft: {
      ...result.draft,
      sourceTitle: matchedSource ? matchedSource.title : result.draft.sourceId,
      currentRuleVersion: matchedSource ? matchedSource.ruleVersion : 'UNKNOWN',
      disclaimer:
        'Local draft only — Civic Help Setu has not transmitted this report or confirmed the cited source.',
    },
  };
}

/**
 * Builds a privacy-safe export payload (text or JSON) without personal identifiers.
 */
export function buildSafeExport({ plan, checkedDocs = [], trackerEntries = [], format = 'text' }) {
  const checkedSet = new Set(Array.isArray(checkedDocs) ? checkedDocs : []);
  const safeEntries = (Array.isArray(trackerEntries) ? trackerEntries : []).map((entry) =>
    stripForbiddenKeys({
      label: entry.label,
      stateCode: entry.stateCode,
      statusId: entry.statusId,
      maskedRef: entry.maskedRef,
      milestoneDate: entry.milestoneDate,
      note: entry.note,
    }),
  );

  const payload = {
    tool: 'Civic Help Setu — Birth & Death Registration Delayed Entry and Certificate Correction',
    ruleVersion: plan?.ruleVersion || CATALOG_METADATA.ruleVersion,
    referenceDate: plan?.referenceDate || DEFAULT_REFERENCE_DATE,
    transmitted: false,
    officiallyConfirmed: false,
    isLocalSummaryOnly: true,
    disclaimer: CATALOG_METADATA.scopeNotice,
    state: plan?.state?.name || '',
    localBody: plan?.localBodyLabel || '',
    statutoryBasis: plan?.statutoryBasis || '',
    primaryActionSummary: plan?.primaryActionSummary || '',
    checklist: (plan?.checklist || []).map((item) => ({
      title: item.title,
      done: checkedSet.has(item.id),
    })),
    trackerEntries: safeEntries,
    sources: (plan?.pointOfUseSources || []).map((s) => ({
      authority: s.authority,
      title: s.title,
      sourceUrl: s.safeUrl,
      lastVerifiedDate: s.lastVerifiedDate || 'missing',
      geography: s.geography,
      ruleVersion: s.ruleVersion,
      freshnessStatus: s.freshness?.status || 'incomplete',
    })),
  };

  if (format === 'json') {
    return JSON.stringify(payload, null, 2);
  }

  const lines = [
    payload.tool,
    `Rule Version: ${payload.ruleVersion} | Reference Date: ${payload.referenceDate}`,
    `Notice: ${payload.disclaimer}`,
    'Status: Local summary only (NOT transmitted, NOT officially confirmed).',
    '',
    `State/UT: ${payload.state} | Local Body: ${payload.localBody}`,
    `Statutory Basis: ${payload.statutoryBasis}`,
    `Guidance: ${payload.primaryActionSummary}`,
    '',
    'DOCUMENT CHECKLIST:',
    ...payload.checklist.map((item) => `- [${item.done ? 'x' : ' '}] ${item.title}`),
    '',
    'LOCAL TRACKER NOTES (MASKED):',
    ...(payload.trackerEntries.length > 0
      ? payload.trackerEntries.map(
          (e) =>
            `- ${e.label} (${e.stateCode}) | ${e.statusId} | Ref: ${e.maskedRef || 'none'} | ${e.note || ''}`,
        )
      : ['- (none)']),
    '',
    'OFFICIAL SOURCES AT POINT OF USE:',
    ...payload.sources.map(
      (s) =>
        `- ${s.title} | ${s.authority} | ${s.sourceUrl || 'URL withheld'} | Verified: ${s.lastVerifiedDate} | ${s.ruleVersion} | ${s.freshnessStatus}`,
    ),
  ];

  return lines.join('\n');
}
