/**
 * @file workflowEngine.js
 * @description Pure, deterministic logic for source-freshness checks, jurisdiction routing,
 * Section 59(1) 90-day appeal window calculation, checklists, status search, redacted packet
 * generation, CWE-1236 safe CSV export, and correction-report drafts for Issue #6891.
 */

import {
  CATALOG_AS_OF_DATE,
  CATALOG_VERSION,
  CORRECTION_CATEGORIES,
  FRESHNESS_THRESHOLDS_DAYS,
  GEOGRAPHY_SETTINGS,
  ISSUE_NUMBER,
  SERVICE_TRACKS,
  VALID_CORRECTION_IDS,
  VERIFICATION_STATUS_META,
  daysBetweenIsoDates,
  getTodayIsoDate,
  isValidIsoDate,
  parseUtcDateMs,
} from './schema.js';
import {
  CHECKLIST_ITEMS,
  CROSS_DEPARTMENT_MATRIX,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
} from './sources.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  getSafeOfficialUrl,
  isAllowedOfficialHttpsUrl,
  maskReferenceId,
  redactSensitiveText,
  toPublicCatalogRecord,
} from './privacy.js';

const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((source) => [source.id, source]));
const STATE_MAP = new Map(STATE_PROFILES.map((state) => [state.code, state]));

export const ALLOWED_STATE_CODES = new Set(STATE_PROFILES.map((state) => state.code));

export function getStateProfile(stateCode) {
  return STATE_MAP.get(stateCode) || STATE_MAP.get('OTHER');
}

export function getSourceById(sourceId) {
  return SOURCE_MAP.get(sourceId) || null;
}

/**
 * Evaluates source freshness and safety transparently against `asOfDate`.
 */
export function evaluateSourceFreshness(source, asOfDate = CATALOG_AS_OF_DATE) {
  const effectiveAsOf = isValidIsoDate(asOfDate) ? asOfDate : getTodayIsoDate();
  if (!source || typeof source !== 'object') {
    return {
      freshnessState: 'invalid',
      badgeLabel: '[UNVERIFIED] Missing metadata',
      ageDays: null,
      isStale: true,
      hasSafeUrl: false,
      needsCaution: true,
      reason: 'Source metadata is incomplete.',
    };
  }

  const thresholds = FRESHNESS_THRESHOLDS_DAYS[source.sourceKind] || {
    aging: 90,
    stale: 180,
  };
  const safeUrl = source.url ? getSafeOfficialUrl(source.url) : '';
  const hasSafeUrl = Boolean(safeUrl);
  const statusMeta =
    VERIFICATION_STATUS_META[source.verificationStatus] || VERIFICATION_STATUS_META.unverified;

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      freshnessState: 'missing_date',
      badgeLabel: `${statusMeta.marker} Date missing`,
      ageDays: null,
      isStale: true,
      hasSafeUrl,
      needsCaution: true,
      reason: 'Last-verified date is missing or invalid; verify directly on official portals.',
    };
  }

  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, effectiveAsOf);
  const isFutureDate = ageDays !== null && ageDays < 0;
  const isTimeStale = ageDays !== null && ageDays > thresholds.stale;
  const isTimeAging = ageDays !== null && ageDays > thresholds.aging && ageDays <= thresholds.stale;

  if (source.verificationStatus === 'outdated') {
    return {
      freshnessState: 'outdated',
      badgeLabel: `${statusMeta.marker} ${statusMeta.label}`,
      ageDays,
      isStale: true,
      hasSafeUrl,
      needsCaution: true,
      reason: source.conflictOrGapNote || 'Superseded by a newer rule or portal domain.',
    };
  }

  if (source.verificationStatus === 'conflicting') {
    return {
      freshnessState: 'conflicting',
      badgeLabel: `${statusMeta.marker} ${statusMeta.label}${isTimeStale ? ` (${ageDays}d old)` : ''}`,
      ageDays,
      isStale: true,
      hasSafeUrl,
      needsCaution: true,
      reason: source.conflictOrGapNote || 'Official sources disagree or are mid-transition.',
    };
  }

  if (source.verificationStatus === 'unavailable' || source.verificationStatus === 'unverified') {
    return {
      freshnessState: source.verificationStatus,
      badgeLabel: `${statusMeta.marker} ${statusMeta.label}`,
      ageDays,
      isStale: true,
      hasSafeUrl,
      needsCaution: true,
      reason:
        source.conflictOrGapNote ||
        'Direct official HTTPS URL could not be independently confirmed during review.',
    };
  }

  if (isFutureDate) {
    return {
      freshnessState: 'future_date',
      badgeLabel: '[CHECK] Future verification date',
      ageDays,
      isStale: true,
      hasSafeUrl,
      needsCaution: true,
      reason: `Verification date (${source.lastVerifiedDate}) is after reference date (${effectiveAsOf}).`,
    };
  }

  if (isTimeStale) {
    return {
      freshnessState: 'stale',
      badgeLabel: `[STALE] ${ageDays}d since check`,
      ageDays,
      isStale: true,
      hasSafeUrl,
      needsCaution: true,
      reason: `Last checked ${ageDays} days ago (threshold: ${thresholds.stale} days for ${source.sourceKind}). Re-verify before acting.`,
    };
  }

  if (isTimeAging) {
    return {
      freshnessState: 'aging',
      badgeLabel: `[AGING] ${ageDays}d since check`,
      ageDays,
      isStale: false,
      hasSafeUrl,
      needsCaution: source.verificationStatus === 'partial',
      reason: `Last checked ${ageDays} days ago; nearing re-verification window (${thresholds.stale} days).`,
    };
  }

  return {
    freshnessState: source.verificationStatus === 'partial' ? 'partial' : 'fresh',
    badgeLabel: `${statusMeta.marker} ${statusMeta.label} (${ageDays}d ago)`,
    ageDays,
    isStale: false,
    hasSafeUrl,
    needsCaution: source.verificationStatus === 'partial' || !hasSafeUrl,
    reason:
      source.verificationStatus === 'partial'
        ? source.conflictOrGapNote || statusMeta.summary
        : `Checked ${ageDays} days ago against an official HTTPS domain.`,
  };
}

/**
 * Calculates the statutory 90-day appeal window under Section 59(1), RPwD Act, 2016.
 * Clearly handles missing, malformed, future, and expired dates.
 */
export function calculateAppealWindow(rejectionDate, asOfDate = getTodayIsoDate()) {
  if (!rejectionDate) {
    return {
      status: 'none',
      summary: 'Enter a Form-VIII rejection date (YYYY-MM-DD) to estimate the 90-day Section 59(1) appeal window.',
      deadlineDate: null,
      daysRemaining: null,
      note: 'Confirm the exact statutory deadline directly with the appellate authority or DLSA.',
    };
  }
  if (!isValidIsoDate(rejectionDate)) {
    return {
      status: 'invalid',
      summary: 'Invalid date format. Use a real calendar date in YYYY-MM-DD format.',
      deadlineDate: null,
      daysRemaining: null,
      note: 'No deadline calculated.',
    };
  }
  const effectiveAsOf = isValidIsoDate(asOfDate) ? asOfDate : getTodayIsoDate();
  const startMs = parseUtcDateMs(rejectionDate);
  const asOfMs = parseUtcDateMs(effectiveAsOf);

  if (startMs > asOfMs) {
    return {
      status: 'future',
      summary: `Entered Form-VIII date (${rejectionDate}) is in the future relative to ${effectiveAsOf}.`,
      deadlineDate: null,
      daysRemaining: null,
      note: 'Verify the exact issue date printed on Form-VIII.',
    };
  }

  const deadlineDate = new Date(startMs + 90 * 86_400_000).toISOString().slice(0, 10);
  const daysRemaining = Math.floor((startMs + 90 * 86_400_000 - asOfMs) / 86_400_000);

  if (daysRemaining < 0) {
    return {
      status: 'expired',
      summary: `Estimated 90-day window ended on ${deadlineDate} (${Math.abs(daysRemaining)} day(s) ago).`,
      deadlineDate,
      daysRemaining,
      note: 'Statutory condonation of delay rules require checking directly with the appellate authority or District Legal Services Authority (NALSA/DLSA). Administrative CPGRAMS complaints do not pause this clock.',
    };
  }

  if (daysRemaining <= 15) {
    return {
      status: 'urgent',
      summary: `Only ${daysRemaining} day(s) left before the estimated 90-day mark (${deadlineDate}).`,
      deadlineDate,
      daysRemaining,
      note: 'Check the "apply for review of decision" option on Swavlamban immediately and consult DLSA if you need free legal aid. CPGRAMS does not pause Section 59(1).',
    };
  }

  return {
    status: 'within_window',
    summary: `Approximately ${daysRemaining} day(s) remain until ${deadlineDate} (90 days from ${rejectionDate}).`,
    deadlineDate,
    daysRemaining,
    note: 'Date is an informational estimate based on Section 59(1); verify exact cut-off dates and holidays with the appellate authority.',
  };
}

/**
 * Resolves Central, State/UT, District, and Local-Body routing, decision points,
 * warnings, official process stages, and point-of-use sources.
 */
export function resolveJurisdictionWorkflow(form, asOfDate = CATALOG_AS_OF_DATE) {
  const trackObj = SERVICE_TRACKS.find((t) => t.id === form.track) || SERVICE_TRACKS[0];
  const state = getStateProfile(form.stateCode);
  const destination = form.moveToDifferentState ? getStateProfile(form.destinationStateCode) : null;
  const geoObj = GEOGRAPHY_SETTINGS.find((g) => g.id === form.geography) || GEOGRAPHY_SETTINGS[0];

  const localBodyAuthority =
    form.geography === 'rural'
      ? state.localRural
      : form.geography === 'cantonment_or_ut'
        ? `Cantonment Board / UT Administration Social Welfare Desk (confirm hospital mapping for ${state.name})`
        : state.localUrban;

  const sourceIdSet = new Set([
    'src-udid-portal',
    'src-so-6289-2026',
    'src-rpwd-amendment-2024',
    state.sourceId,
    'src-ccpd-court',
    'src-cpgrams',
  ]);

  if (destination && destination.code !== state.code) {
    sourceIdSet.add(destination.sourceId);
  }
  if (form.track === 'railway_concession') {
    sourceIdSet.add('src-railways-divyangjan');
  } else if (form.track === 'pension_social_security') {
    sourceIdSet.add('src-nsap-dord');
    sourceIdSet.add('src-nsap-legacy');
  } else if (form.track === 'education_scholarship') {
    sourceIdSet.add('src-nsp');
  } else if (form.track === 'aids_livelihood_legal') {
    sourceIdSet.add('src-alimco');
    sourceIdSet.add('src-ndfdc');
    sourceIdSet.add('src-myscheme');
    sourceIdSet.add('src-nalsa');
  } else if (form.track === 'appeal_rejection' || form.cardStatus === 'rejected_form_viii') {
    sourceIdSet.add('src-nalsa');
    sourceIdSet.add('src-ccpd-info');
  } else if (form.track === 'legacy_digitization' || form.track === 'profile_correction_portability') {
    sourceIdSet.add('src-digilocker');
  }

  const relevantSources = [...sourceIdSet]
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, asOfDate),
    }));

  const warnings = [
    'Assessment rules transition: S.O. 6289(E) (published 19 Nov 2026) supersedes S.O. 1338(E) (Mar 2024). Confirm which checklist your district medical board is currently applying.',
  ];

  if (form.track === 'railway_concession') {
    warnings.push(
      'Cross-department split: Having a UDID card does NOT automatically activate Indian Railways concession fares. A separate Railway Divyangjan ID and stamped hospital concession certificate are required.'
    );
  }
  if (form.track === 'pension_social_security') {
    warnings.push(
      'NSAP portal migration: Prefer nsap.dord.gov.in over legacy nsap.nic.in cited on older pamphlets. State pension schemes often apply different disability/income thresholds than central IGNDPS.'
    );
  }
  if (form.cardStatus === 'udid_temporary_expired') {
    warnings.push(
      'Expired temporary certificate: Renew or request reassessment before filing downstream pension, scholarship, or railway concession updates.'
    );
  }
  if (form.cardStatus === 'rejected_form_viii' || form.track === 'appeal_rejection') {
    warnings.push(
      'Statutory appeal boundary: Administrative grievances on CPGRAMS do NOT pause or replace the 90-day statutory appeal clock under Section 59(1) of the RPwD Act.'
    );
  }
  if (form.moveToDifferentState && destination && destination.code !== state.code) {
    warnings.push(
      `Cross-state move (${state.name} to ${destination.name}): Existing valid UDID cards carry pan-India recognition under Section 58(3), but local state pensions, travel passes, and hospital reassessments typically require separate address re-mapping in ${destination.name}.`
    );
  }
  if (form.percentageBand === 'below_40') {
    warnings.push(
      'Below 40% (White Form-VII card): Most benchmark-disability benefits (reservations, ADIP, IGNDPS, central scholarships) require 40% or higher; verify scheme-specific rules directly.'
    );
  }
  if (form.isMinor) {
    warnings.push(
      'Minor applicant: Parent or legal guardian documents are required, and certain developmental/speech conditions under S.O. 6289(E) follow age-specific reassessment protocols.'
    );
  }
  if (relevantSources.some((src) => src.freshness.isStale)) {
    warnings.push(
      'One or more linked official sources are flagged stale, conflicting, outdated, unavailable, or unverified — review the freshness badge beside each link before relying on state details.'
    );
  }

  const authorityMatrix = [
    {
      level: 'Local Body / Field',
      body: localBodyAuthority,
      role: 'Frontline local scheme verification, camp notice announcements, and community/pension field enquiries (does NOT certify medical disability).',
      geography: `${geoObj.label} — ${state.name}`,
    },
    {
      level: 'District Authority',
      body: state.districtAuthority,
      role: 'In-person clinical assessment, Form-V/VI certification, hospital referrals, and District Social Welfare / DDRC coordination.',
      geography: `${state.name} (District level)`,
    },
    {
      level: 'State / UT Authority',
      body: state.stateAuthority,
      role: 'State RPwD rules, state welfare portals, commissioner complaints against state hospitals/departments, and appellate oversight.',
      geography: state.name,
    },
    {
      level: 'Central / Statutory',
      body: 'DEPwD / Swavlamban (UDID) & CCPD (for Central bodies)',
      role: 'National UDID platform, RPwD Act & S.O. 6289(E) assessment standards, cross-ministry schemes, and Central-body grievances.',
      geography: 'India (All States & UTs)',
    },
  ];

  const stagesByTrack = {
    initial_certification: [
      'Prepare identity, address, photo, and prior clinical/therapy records (guardian proofs if minor).',
      'Submit Form-IV online on the official Swavlamban (UDID) portal (or at an authorized facilitation centre with receipt).',
      'Attend scheduled clinical evaluation at the notified District Hospital / specialist Medical Board.',
      'Receive Form-V (single) or Form-VI (multiple) certificate and Form-VII UDID card (White/Yellow/Blue), or Form-VIII rejection notice.',
      'Verify details on the card immediately and sync digital records to DigiLocker before applying to separate line departments.',
    ],
    legacy_digitization: [
      'Gather clear scans of your existing state paper certificate plus identity/address proofs.',
      'Use the UDID enrolment option for existing certificate holders on Swavlamban.',
      'Complete district medical authority verification if records require re-validation or hospital sign-off.',
      'Download e-UDID / Form-VII once generated and check DigiLocker sync.',
    ],
    renewal_reassessment: [
      'Confirm the reassessment/expiry date printed on the current temporary certificate.',
      'Collect updated clinical/therapy records aligned with S.O. 6289(E).',
      'File renewal/reassessment via Swavlamban before benefit portals pause disbursements.',
      'Attend scheduled board re-evaluation and notify downstream pension/scholarship portals once updated.',
    ],
    profile_correction_portability: [
      'Confirm which fields differ from primary ID proofs (name, DOB, guardian, address).',
      'Submit the profile/address update request through the official UDID portal dashboard.',
      destination && destination.code !== state.code
        ? `Keep your pan-India UDID active (Section 58(3)) and re-map state-specific welfare registrations inside ${destination.name}.`
        : 'Confirm state welfare portal sync after the correction is approved.',
      'Re-check DigiLocker, pension, and scholarship portals so matching errors do not pause services.',
    ],
    railway_concession: [
      'Keep your UDID / disability certificate ready as supporting proof.',
      'Download the Indian Railways Concession Certificate proforma and get it stamped by an authorized hospital/doctor.',
      'Register and upload documents on divyangjanid.indianrail.gov.in for your zonal Railway Division.',
      'Download the approved Railway Divyangjan Photo ID card before booking concessional tickets online.',
    ],
    pension_social_security: [
      'Check eligibility separately for central IGNDPS (NSAP) vs. state disability pension schemes.',
      'Gather disability certificate/UDID, income/BPL proof, residence proof, and bank KYC (kept offline — do not enter here).',
      `Submit via ${localBodyAuthority} or the official state pension portal.`,
      'Track field verification and sanction acknowledgements; verify current portal on nsap.dord.gov.in.',
    ],
    education_scholarship: [
      'Verify whether your scheme runs on central NSP (scholarships.gov.in) or a separate state portal.',
      'Prepare valid disability certificate/UDID, bonafide student record, and prior marksheets.',
      'File within the annual academic cycle and track Institute Nodal Officer (INO) verification.',
      'Keep accommodation/scribe requests coordinated early with your school, college, or exam body.',
    ],
    aids_livelihood_legal: [
      'Confirm district ADIP/ALIMCO/PMDK camp dates and income-slab rules for assistive devices.',
      'Check NDFDC (ndfdc.nic.in) and official State Channelizing Agencies for concessional loans (avoid unofficial ".co.in" sites).',
      'Browse myscheme.gov.in to identify central/state scheme updates matching your geography.',
      'Contact your District Legal Services Authority (via nalsa.gov.in) if free legal advice or rights representation is needed.',
    ],
    appeal_rejection: [
      'Download Form-VIII rejection intimation from your Swavlamban dashboard and note the exact issue date.',
      'Calculate the 90-day Section 59(1) statutory window and gather supporting clinical/therapy evidence.',
      'Use "apply for review of decision" on Swavlamban (or state appellate office where notified) before the 90-day mark.',
      'For rights violations involving Central bodies/PSUs file with CCPD; for State bodies contact the State Commissioner; consult DLSA for free counsel.',
    ],
  };

  const appealWindow =
    form.track === 'appeal_rejection' || form.cardStatus === 'rejected_form_viii' || form.rejectionDate
      ? calculateAppealWindow(form.rejectionDate, asOfDate)
      : null;

  const escalationLadder = [
    {
      step: 1,
      authority: 'Issuing Hospital / Medical Board / Local Desk',
      when: 'First check scheduling, missing-document defects, or name/DOB clerical errors.',
      channel: 'In-person desk / official Swavlamban dashboard',
    },
    {
      step: 2,
      authority: state.districtAuthority,
      when: 'Delayed assessments, camp enquiries, or referral clarifications.',
      channel: 'District CMO / Civil Surgeon / District Social Welfare Office',
    },
    {
      step: 3,
      authority: form.track === 'railway_concession' ? 'CCPD (Central PSU / Railways) or Railway Division' : state.stateAuthority,
      when: 'Statutory rights complaints, denial of reasonable accommodation, or unresolved state delays.',
      channel: form.track === 'railway_concession' ? 'ccpdcourt.gov.in' : state.name,
    },
    {
      step: 4,
      authority: 'CPGRAMS (Administrative) & NALSA / DLSA (Legal Aid)',
      when: 'Parallel administrative delay tracking (CPGRAMS) or free statutory counsel for appeals (DLSA).',
      channel: 'pgportal.gov.in (non-statutory) | nalsa.gov.in',
    },
  ];

  return {
    track: trackObj,
    state,
    destination,
    geography: geoObj,
    localBodyAuthority,
    authorityMatrix,
    processStages: stagesByTrack[form.track] || stagesByTrack.initial_certification,
    warnings,
    relevantSources,
    appealWindow,
    escalationLadder,
    crossDepartmentLinks: CROSS_DEPARTMENT_MATRIX,
    stateNote: state.localNote,
  };
}

export function getApplicableChecklist(form) {
  return CHECKLIST_ITEMS.filter((item) => {
    const matchesTrack = item.tracks.includes(form.track);
    const matchesMinor = item.appliesTo === 'all' || (item.appliesTo === 'minor' && form.isMinor);
    return matchesTrack && matchesMinor;
  });
}

export function searchStatusExplanations(query = '', trackFilter = 'all') {
  const normalized = String(query || '').trim().toLowerCase();
  return STATUS_EXPLANATIONS.filter((item) => {
    const matchesTrack = trackFilter === 'all' || item.tracks.includes(trackFilter);
    if (!matchesTrack) return false;
    if (!normalized) return true;
    const haystack = `${item.code} ${item.stage} ${item.meaning} ${item.nextStep} ${item.caution}`.toLowerCase();
    return haystack.includes(normalized);
  });
}

export function filterSourcesCatalog(
  sources,
  { query = '', level = 'All', status = 'all', asOfDate = CATALOG_AS_OF_DATE } = {}
) {
  const normalized = String(query || '').trim().toLowerCase();
  return (sources || [])
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, asOfDate),
    }))
    .filter((source) => {
      if (level !== 'All' && source.jurisdictionLevel !== level) return false;
      if (status === 'needs_attention' && !source.freshness.needsCaution && !source.freshness.isStale) {
        return false;
      }
      if (status !== 'all' && status !== 'needs_attention' && source.verificationStatus !== status) {
        return false;
      }
      if (!normalized) return true;
      const haystack = [
        source.id,
        source.title,
        source.authority,
        source.geography,
        source.ruleOrNoticeVersion,
        source.summary,
        source.conflictOrGapNote || '',
        ...(source.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalized);
    });
}

/**
 * Generates a redacted, non-public personal preparation packet.
 */
export function buildPreparationPacket(state, routing, asOfDate = CATALOG_AS_OF_DATE) {
  const checklist = getApplicableChecklist(state.form);
  const completedCount = checklist.filter((item) => Boolean(state.checkedItems[item.id])).length;
  const maskedRef = maskReferenceId(state.form.maskedReference || '');
  const redactedNotes = redactSensitiveText(state.form.privateNotes || '', 600);
  const noteCheck = detectSensitiveData(state.form.privateNotes || '');

  const lines = [
    'DISABILITY CERTIFICATE & UDID CROSS-DEPARTMENT PREPARATION PACKET',
    `Issue: #${ISSUE_NUMBER} | Catalog: ${CATALOG_VERSION} | Reference date: ${asOfDate}`,
    'Visibility: PRIVATE LOCAL DRAFT (isPublicView: false) — not a government submission',
    '',
    'SELECTED JOURNEY & GEOGRAPHY',
    `- Service track: ${routing.track.label}`,
    `- State / UT: ${routing.state.name}${routing.destination && routing.destination.code !== routing.state.code ? ` -> Moving to ${routing.destination.name}` : ''}`,
    `- Setting: ${routing.geography.label}`,
    `- Card status: ${state.form.cardStatus}`,
    `- Masked reference (last 4 only): ${maskedRef || 'None provided'}`,
    '',
    'AUTHORITY MATRIX',
    ...routing.authorityMatrix.map((row) => `- [${row.level}] ${row.body} (${row.geography})`),
    '',
    `CHECKLIST PROGRESS (${completedCount}/${checklist.length} completed)`,
    ...checklist.map((item) => `${state.checkedItems[item.id] ? '[x]' : '[ ]'} ${item.label}`),
    '',
    'OFFICIAL LINKS & FRESHNESS',
    ...routing.relevantSources.map(
      (src) =>
        `- ${src.title} | ${src.freshness.badgeLabel} | Verified: ${src.lastVerifiedDate || 'missing'} | ${src.freshness.hasSafeUrl ? getSafeOfficialUrl(src.url) : 'No vetted HTTPS URL'}`
    ),
  ];

  if (routing.appealWindow && routing.appealWindow.deadlineDate) {
    lines.push('', 'SECTION 59(1) APPEAL WINDOW ESTIMATE', `- ${routing.appealWindow.summary}`);
  }

  if (redactedNotes) {
    lines.push('', 'REDACTED PERSONAL NOTES', redactedNotes);
  }

  lines.push(
    '',
    'DISCLAIMER',
    'Civic Help Setu is an independent information and navigation aid only.',
    'Do not include Aadhaar, UDID numbers, OTPs, passwords, medical diagnoses, or bank account credentials.'
  );

  return {
    isPublicView: false,
    text: lines.join('\n'),
    completedCount,
    totalCount: checklist.length,
    hadSensitiveInput: noteCheck.hasSensitiveData,
    jsonPayload: {
      issue: ISSUE_NUMBER,
      catalogVersion: CATALOG_VERSION,
      generatedAtDate: asOfDate,
      isPublicView: false,
      track: routing.track.id,
      stateCode: routing.state.code,
      destinationStateCode: routing.destination ? routing.destination.code : null,
      geography: routing.geography.id,
      cardStatus: state.form.cardStatus,
      maskedReference: maskedRef,
      checkedItemIds: checklist.filter((item) => state.checkedItems[item.id]).map((item) => item.id),
      redactedNotes,
    },
  };
}

/**
 * Exports ONLY vetted public catalog records (filtered through `toPublicCatalogRecord`)
 * with CWE-1236 formula-injection protection.
 */
export function buildPublicSourcesCsv(sources = OFFICIAL_SOURCES, asOfDate = CATALOG_AS_OF_DATE) {
  const headers = [
    'id',
    'title',
    'authority',
    'jurisdictionLevel',
    'geography',
    'sourceKind',
    'ruleOrNoticeVersion',
    'lastVerifiedDate',
    'verificationStatus',
    'freshnessState',
    'url',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const raw of sources) {
    const publicRecord = toPublicCatalogRecord(raw);
    if (!publicRecord) continue;
    const freshness = evaluateSourceFreshness(raw, asOfDate);
    rows.push(
      [
        publicRecord.id,
        publicRecord.title,
        publicRecord.authority,
        publicRecord.jurisdictionLevel,
        publicRecord.geography,
        publicRecord.sourceKind,
        publicRecord.ruleOrNoticeVersion,
        publicRecord.lastVerifiedDate,
        publicRecord.verificationStatus,
        freshness.freshnessState,
        publicRecord.url,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}

/**
 * Builds a privacy-redacted correction-report draft for maintainers.
 * Rejects non-allowlisted or non-HTTPS replacement URLs.
 */
export function buildCorrectionDraft(draft = {}, sources = OFFICIAL_SOURCES) {
  const errors = {};
  const category = VALID_CORRECTION_IDS.has(draft.category) ? draft.category : '';
  const sourceId = typeof draft.sourceId === 'string' ? draft.sourceId.trim() : '';
  const rawDescription = typeof draft.description === 'string' ? draft.description : '';
  const rawUrl = typeof draft.suggestedUrl === 'string' ? draft.suggestedUrl.trim() : '';

  if (!category) {
    errors.category = 'Select what kind of issue you noticed.';
  }
  if (!sourceId || !sources.some((s) => s.id === sourceId)) {
    errors.sourceId = 'Select the affected source entry from the catalog.';
  }
  if (rawDescription.trim().length < 10) {
    errors.description = 'Describe what looks outdated, conflicting, or broken (at least 10 characters, no personal data).';
  }
  if (rawUrl && !isAllowedOfficialHttpsUrl(rawUrl)) {
    errors.suggestedUrl =
      'Only vetted HTTPS official government/regulator domains in the allowlist are accepted.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, draft: null };
  }

  const targetSource = sources.find((s) => s.id === sourceId);
  const categoryMeta = CORRECTION_CATEGORIES.find((c) => c.id === category);
  const sensitivity = detectSensitiveData(rawDescription);
  const redactedDescription = redactSensitiveText(rawDescription, 800);
  const safeSuggestedUrl = rawUrl ? getSafeOfficialUrl(rawUrl) : '';

  const text = [
    '[DATA] Correction Report — Disability Certificate & UDID Navigator (#6891)',
    'Visibility: Private local draft (isPublicView: false) — review before posting publicly',
    `Source ID: ${targetSource.id} (${targetSource.title})`,
    `Category: ${categoryMeta ? categoryMeta.label : category}`,
    `Current Version: ${targetSource.ruleOrNoticeVersion}`,
    `Suggested Official URL: ${safeSuggestedUrl || 'None provided'}`,
    '',
    'Description (redacted):',
    redactedDescription,
    '',
    sensitivity.hasSensitiveData
      ? `Privacy notice: Sensitive pattern(s) detected and redacted (${sensitivity.findings.join(', ')}). Confirm no personal details remain before opening a GitHub issue.`
      : 'Privacy check: No common personal/medical identifier patterns detected. Still verify manually before posting.',
  ].join('\n');

  return {
    valid: true,
    errors: {},
    draft: {
      isPublicView: false,
      sourceId: targetSource.id,
      category,
      suggestedUrl: safeSuggestedUrl,
      redactedDescription,
      hadSensitiveData: sensitivity.hasSensitiveData,
      findings: sensitivity.findings,
      text,
    },
  };
}
