import {
  AUTHORITIES_MATRIX,
  BASELINE_ISSUE_ID,
  CHECKLIST_GROUPS,
  CLASS_BANDS,
  CONFLICT_AND_GAP_ALERTS,
  DATA_FLOW_DISCLOSURE,
  DEFAULT_REFERENCE_DATE,
  FEATURE_TITLE,
  FRESHNESS_META,
  FRESHNESS_POLICY,
  ISSUE_ID,
  JURISDICTION_PROFILES,
  LOCAL_BODY_TYPES,
  PROCESS_STAGES,
  REPORT_INCORRECT_INFO_CONFIG,
  SCHOOL_SYSTEMS,
  SOURCE_CATALOG,
  TRANSFER_MODES,
  WORKFLOW_FORM_FIELDS,
} from './catalog.js';
import {
  assessPrivacyRisk,
  redactSensitiveText,
  sanitizeOfficialUrl,
  stripToPublicSummary,
} from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDate(dateString) {
  if (!dateString || typeof dateString !== 'string') return null;
  const trimmed = dateString.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  const roundTrip = parsed.toISOString().slice(0, 10);
  return roundTrip === trimmed ? parsed : null;
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeUrl = sanitizeOfficialUrl(source?.url);
  const ref = parseIsoDate(referenceDate) || parseIsoDate(DEFAULT_REFERENCE_DATE);
  const verified = parseIsoDate(source?.lastVerified);

  let ageDays = null;
  if (verified && ref) {
    ageDays = Math.floor((ref.getTime() - verified.getTime()) / MS_PER_DAY);
  }

  let status;
  let statusReason = source?.statusReason || '';

  if (source?.explicitStatus === 'unavailable' || (!safeUrl && !source?.explicitStatus)) {
    status = 'unavailable';
    statusReason =
      statusReason || 'No verified HTTPS link is currently available for this specific notice.';
  } else if (source?.explicitStatus === 'conflicting') {
    status = 'conflicting';
  } else if (source?.explicitStatus === 'expired') {
    status = 'expired';
  } else if (source?.explicitStatus === 'unverified') {
    status = 'unverified';
  } else if (!verified || ageDays === null || ageDays < 0) {
    status = 'unverified';
    statusReason =
      ageDays !== null && ageDays < 0
        ? 'Verification date is ahead of the reference date; verify official publication date.'
        : statusReason || 'Missing or invalid last-verified date.';
  } else if (ageDays > FRESHNESS_POLICY.staleMaxDays) {
    status = 'expired';
    statusReason =
      statusReason ||
      `Last verified ${ageDays} days ago (exceeds ${FRESHNESS_POLICY.staleMaxDays}-day threshold).`;
  } else if (ageDays > FRESHNESS_POLICY.activeMaxDays) {
    status = 'stale';
    statusReason =
      statusReason ||
      `Last verified ${ageDays} days ago (exceeds ${FRESHNESS_POLICY.activeMaxDays}-day active window).`;
  } else {
    status = 'active';
  }

  const meta = FRESHNESS_META[status] || FRESHNESS_META.unverified;

  return {
    ...source,
    safeUrl,
    ageDays,
    freshnessStatus: status,
    freshnessLabel: meta.label,
    freshnessShortLabel: meta.shortLabel,
    freshnessSeverity: meta.severity,
    freshnessDescription: meta.description,
    freshnessAction: meta.action,
    statusReason: statusReason || meta.description,
    isActionable: status === 'active',
    needsCaution: status !== 'active',
  };
}

export function getCatalogSourcesEvaluated(referenceDate = DEFAULT_REFERENCE_DATE) {
  return SOURCE_CATALOG.map((source) => evaluateSourceFreshness(source, referenceDate));
}

function findById(list, id, fallbackId) {
  return list.find((item) => item.id === id) || list.find((item) => item.id === fallbackId) || list[0];
}

function matchesTokens(appliesTo, activeTokens) {
  if (!Array.isArray(appliesTo) || appliesTo.length === 0) return true;
  if (appliesTo.includes('all')) return true;
  return appliesTo.some((token) => activeTokens.has(token));
}

function buildTailoredAuthorityPathway({
  schoolSystem,
  localBodyType,
  originProfile,
  destinationProfile,
  transferMode,
}) {
  const localBody = findById(LOCAL_BODY_TYPES, localBodyType, 'municipal_corp');
  const system = findById(SCHOOL_SYSTEMS, schoolSystem, 'state_govt');

  if (schoolSystem === 'kvs') {
    return [
      {
        level: 'Local / Field',
        body: 'Origin & Receiving Kendriya Vidyalaya Principal',
        role: 'Receive withdrawal form, issue TC (KVS Citizen Charter: 3–7 working days), mark UDISE+ Transfer-Out, and process station-transfer or local admission packet.',
      },
      {
        level: 'District',
        body: 'KV Cluster / Screening Committee (for local transfers)',
        role: 'Review intra-station/local KV transfer requests against cluster guidelines and seat availability; verify parent transfer order for inter-station moves.',
      },
      {
        level: 'State',
        body: 'KVS Regional Office (Deputy Commissioner)',
        role: 'First formal escalation if a KV delays TC beyond charter timeline or disputes transfer-category admission eligibility.',
      },
      {
        level: 'National',
        body: 'KVS Headquarters, NCPCR & CPGRAMS',
        role: 'National KVS Admission Guidelines authority, child-rights oversight (Classes 1–8), and formal online grievance tracking.',
      },
    ];
  }

  if (schoolSystem === 'nvs') {
    return [
      {
        level: 'Local / Field',
        body: 'Jawahar Navodaya Vidyalaya (JNV) Principal',
        role: 'Manage residential hostel/library/mess clearance, CBSE TC issuance, and UDISE+ Transfer-Out. Note: inter-JNV transfers are strictly restricted.',
      },
      {
        level: 'District',
        body: 'District Magistrate (Chairman, Vidyalaya Management Committee) / DEO',
        role: 'Oversee residential welfare concerns or receive admission/withdrawal grievances involving district-level transition into a State/CBSE school.',
      },
      {
        level: 'State',
        body: 'NVS Regional Office & Receiving State Directorate',
        role: 'Review rare compassionate/administrative inter-JNV requests and coordinate Class 9–12 CBSE/State Board equivalence.',
      },
      {
        level: 'National',
        body: 'Navodaya Vidyalaya Samiti HQ, CBSE & CPGRAMS',
        role: 'Governing authority for NVS transfer directives, board migration rules, and tracked central grievances.',
      },
    ];
  }

  const crossState = transferMode === 'inter_state' && originProfile.id !== destinationProfile.id;
  const stateLabel = crossState
    ? `${originProfile.name} & ${destinationProfile.name} State Directorates / State Boards / SCPCR`
    : `${destinationProfile.name} State Directorate / State Board / SCPCR`;

  return [
    {
      level: 'Local / Field',
      body: `School Head / SMC & ${localBody.officeName}`,
      role: `${system.shortLabel}: accept written TC request with stamped receipt, complete ${localBody.id === 'rural_panchayat' ? 'CRC/BRC' : 'local-body'} register updates, and execute State EMIS & UDISE+ Transfer-Out.`,
    },
    {
      level: 'District',
      body: 'Block / District Education Officer (BEO / DEO), District Collector & DCPU',
      role: 'Enforce RTE Sec. 5(3) immediate TC & provisional admission (Classes 1–8), resolve pending digital release/import mismatches, and handle countersignature or CWSN transition.',
    },
    {
      level: 'State',
      body: stateLabel,
      role: 'Administer state transfer circulars, EMIS Common Pool/release SOPs, board migration/equivalence, and statutory child-rights appeals.',
    },
    {
      level: 'National',
      body: AUTHORITIES_MATRIX[3].body,
      role: AUTHORITIES_MATRIX[3].role,
    },
  ];
}

export function resolveTransferWorkflow(rawInput = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const originProfile = findById(JURISDICTION_PROFILES, rawInput.originStateId, 'maharashtra');
  const destinationProfile = findById(JURISDICTION_PROFILES, rawInput.destinationStateId, 'karnataka');
  const schoolSystemObj = findById(SCHOOL_SYSTEMS, rawInput.schoolSystem, 'state_govt');
  const localBodyObj = findById(LOCAL_BODY_TYPES, rawInput.localBodyType, 'municipal_corp');
  const classBandObj = findById(CLASS_BANDS, rawInput.classBand, 'elementary_1_8');

  const effectiveTransferMode =
    rawInput.transferMode ||
    (originProfile.id === destinationProfile.id ? 'intra_state_inter_district' : 'inter_state');

  const flags = {
    tcDelayed: Boolean(rawInput.tcDelayed),
    apaarMismatch: Boolean(rawInput.apaarMismatch),
    needsCwsnSupport: Boolean(rawInput.needsCwsnSupport),
    hasScholarshipContinuity: Boolean(rawInput.hasScholarshipContinuity),
  };

  const activeTokens = new Set([
    schoolSystemObj.id,
    localBodyObj.id,
    classBandObj.id,
    effectiveTransferMode,
  ]);
  if (schoolSystemObj.id === 'local_body') activeTokens.add('local_body');
  if (flags.tcDelayed) activeTokens.add('tc_delayed');
  if (flags.apaarMismatch) activeTokens.add('apaar_mismatch');
  if (flags.needsCwsnSupport) activeTokens.add('cwsn');
  if (flags.hasScholarshipContinuity) activeTokens.add('scholarship');

  const evaluatedSources = getCatalogSourcesEvaluated(referenceDate);
  const sourceById = new Map(evaluatedSources.map((src) => [src.id, src]));

  const relevantSourceIds = new Set([
    'moe-india',
    'udise-plus',
    'apaar-portal',
    'digilocker-portal',
    'ncpcr-portal',
    'pgportal-cpgrams',
    'apaar-consent-local-conflict',
    'rte-tc-dues-conflict',
    'superseded-2024-25-transfer-window',
  ]);

  if (classBandObj.rteProtected) {
    relevantSourceIds.add('rte-act-sec5');
    relevantSourceIds.add('dsel-rte');
  } else {
    relevantSourceIds.add('cbse-byelaws');
    relevantSourceIds.add('cisce-portal');
    relevantSourceIds.add('nios-portal');
    relevantSourceIds.add('cobse-portal');
    relevantSourceIds.add('secondary-migration-deadline-conflict');
  }

  if (schoolSystemObj.id === 'kvs') relevantSourceIds.add('kvs-portal');
  if (schoolSystemObj.id === 'nvs') relevantSourceIds.add('nvs-portal');
  if (schoolSystemObj.id === 'local_body' || localBodyObj.id !== 'central_campus') {
    relevantSourceIds.add('local-municipal-ward-notice');
  }

  [...originProfile.educationSourceIds, ...originProfile.boardSourceIds].forEach((id) =>
    relevantSourceIds.add(id),
  );
  [...destinationProfile.educationSourceIds, ...destinationProfile.boardSourceIds].forEach((id) =>
    relevantSourceIds.add(id),
  );

  const sources = [...relevantSourceIds]
    .map((id) => sourceById.get(id))
    .filter(Boolean);

  const stages = PROCESS_STAGES.map((stage) => {
    const stageSourceIds = new Set(stage.sourceIds);
    if (stage.id === 'digital-transfer-out') {
      originProfile.educationSourceIds.forEach((id) => stageSourceIds.add(id));
      destinationProfile.educationSourceIds.forEach((id) => stageSourceIds.add(id));
    }
    if (stage.id === 'admission-continuity' && !classBandObj.rteProtected) {
      originProfile.boardSourceIds.forEach((id) => stageSourceIds.add(id));
      destinationProfile.boardSourceIds.forEach((id) => stageSourceIds.add(id));
    }
    if (stage.id === 'confirm-authority' && schoolSystemObj.id === 'kvs') {
      stageSourceIds.add('kvs-portal');
    }
    if (stage.id === 'confirm-authority' && schoolSystemObj.id === 'nvs') {
      stageSourceIds.add('nvs-portal');
    }
    return {
      ...stage,
      sources: [...stageSourceIds].map((id) => sourceById.get(id)).filter(Boolean),
    };
  });

  const checklistGroups = CHECKLIST_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => matchesTokens(item.appliesTo, activeTokens)),
  })).filter((group) => group.items.length > 0);

  const alerts = CONFLICT_AND_GAP_ALERTS.filter((alert) =>
    matchesTokens(alert.appliesTo, activeTokens),
  ).map((alert) => ({
    ...alert,
    sources: alert.sourceIds.map((id) => sourceById.get(id)).filter(Boolean),
  }));

  const decisionNotes = [];
  decisionNotes.push({
    id: 'dp-class-band',
    question: 'Does RTE Act 2009 Section 5(3) protect this transfer?',
    outcome: classBandObj.rteProtected
      ? 'Yes (Classes 1–8): immediate TC issuance is mandated and delay cannot deny or delay admission at the receiving school.'
      : 'No automatic RTE Sec. 5(3) mandate (Classes 9–12): check board registration cut-offs, migration certificates, and NIOS TOC if delayed.',
    level: classBandObj.rteProtected ? 'National' : 'State',
  });

  if (effectiveTransferMode === 'inter_state') {
    decisionNotes.push({
      id: 'dp-inter-state',
      question: 'Why must both origin and destination rules be checked?',
      outcome: `Origin (${originProfile.name}) controls EMIS release & TC generation; destination (${destinationProfile.name}) governs admission intake, language/board equivalence, and UDISE+ import.`,
      level: 'State',
    });
  }

  if (schoolSystemObj.id === 'kvs') {
    decisionNotes.push({
      id: 'dp-kvs',
      question: 'KVS transfer rule selected',
      outcome: 'Under KVS Citizen Charter, TC is issued in 3–7 working days; escalate delays to the KVS Regional Office (Deputy Commissioner).',
      level: 'State',
    });
  } else if (schoolSystemObj.id === 'nvs') {
    decisionNotes.push({
      id: 'dp-nvs',
      question: 'NVS / JNV residential rule selected',
      outcome: 'Inter-JNV transfers are strictly restricted; withdrawals require hostel/library/mess clearance before final TC issuance.',
      level: 'National',
    });
  }

  if (flags.tcDelayed) {
    decisionNotes.push({
      id: 'dp-tc-delayed',
      question: 'TC delayed or withheld',
      outcome: classBandObj.rteProtected
        ? 'Request provisional admission in writing at the receiving school under RTE Sec. 5(3) and escalate to BEO/DEO/SCPCR with your stamped request receipt.'
        : 'Collect a written reason citing the exact school/board rule and escalate to the DEO/DIOS or Regional Office. Explore NIOS if board cut-offs are imminent.',
      level: 'District',
    });
  }

  if (flags.apaarMismatch) {
    decisionNotes.push({
      id: 'dp-apaar',
      question: 'APAAR / demographic mismatch or consent refusal',
      outcome: 'Compare spelling/DOB across school register and UDISE+ before creating any duplicate profile. Ask for the dated written rule if voluntary APAAR is treated as mandatory.',
      level: 'District',
    });
  }

  if (flags.needsCwsnSupport) {
    decisionNotes.push({
      id: 'dp-cwsn',
      question: 'CWSN / IEP continuity flagged',
      outcome: 'Keep disability/IEP documentation strictly offline and confirm special-educator and exam-accommodation transfer with the destination DEO / District Inclusive Education coordinator.',
      level: 'District',
    });
  }

  if (flags.hasScholarshipContinuity) {
    decisionNotes.push({
      id: 'dp-scholarship',
      question: 'Scholarship / DBT / meal continuity flagged',
      outcome: 'Obtain written confirmation of prior scholarship/DBT closure or transfer so the receiving school can update enrolment without duplicate-claim holds.',
      level: 'Local / Field',
    });
  }

  const gaps = [];
  if (originProfile.regionType === 'fallback' || destinationProfile.regionType === 'fallback') {
    gaps.push({
      id: 'gap-uncatalogued-state',
      status: 'unverified',
      message:
        'At least one selected State/UT is not individually catalogued here. Do not apply another state’s circular universally — verify directly via services.india.gov.in and the local DEO.',
    });
  }
  const staleCount = sources.filter((s) => s.freshnessStatus === 'stale').length;
  const conflictCount = sources.filter((s) => s.freshnessStatus === 'conflicting').length;
  const expiredCount = sources.filter((s) => s.freshnessStatus === 'expired').length;
  const unavailableCount = sources.filter((s) => s.freshnessStatus === 'unavailable').length;

  if (staleCount > 0) {
    gaps.push({
      id: 'gap-stale-sources',
      status: 'stale',
      message: `${staleCount} official source(s) in this pathway were last verified over ${FRESHNESS_POLICY.activeMaxDays} days ago — re-check current academic-session circulars.`,
    });
  }
  if (conflictCount > 0) {
    gaps.push({
      id: 'gap-conflicts',
      status: 'conflicting',
      message: `${conflictCount} conflicting guidance notice(s) affect this selection. Keep written records of instructions received.`,
    });
  }
  if (expiredCount > 0) {
    gaps.push({
      id: 'gap-expired',
      status: 'expired',
      message: `${expiredCount} superseded/expired notice is shown transparently for awareness and excluded from active guidance.`,
    });
  }
  if (unavailableCount > 0) {
    gaps.push({
      id: 'gap-unavailable',
      status: 'unavailable',
      message: `${unavailableCount} local-body notice has no canonical public HTTPS URL here; verify directly at the local BEO / Municipal Education Office.`,
    });
  }

  const effectiveModeObj = findById(TRANSFER_MODES, effectiveTransferMode, 'inter_state');

  return {
    referenceDate,
    originProfile,
    destinationProfile,
    schoolSystem: schoolSystemObj,
    localBody: localBodyObj,
    classBand: classBandObj,
    transferMode: effectiveModeObj,
    flags,
    jurisdictionSummary: {
      routeLabel:
        effectiveTransferMode === 'intra_district_local'
          ? `${originProfile.name} (Same District / Local)`
          : effectiveTransferMode === 'intra_state_inter_district'
            ? `${originProfile.name} (Intra-State · Inter-District)`
            : `${originProfile.name} → ${destinationProfile.name} (Inter-State / UT)`,
      originEmis: originProfile.emisPortalName,
      destinationEmis: destinationProfile.emisPortalName,
      localBodyOffice: localBodyObj.officeName,
      localBodyNuance: `${originProfile.localBodyNuance} ${localBodyObj.note}`,
      migrationNote: destinationProfile.migrationNote,
      incompleteCoverage:
        originProfile.regionType === 'fallback' || destinationProfile.regionType === 'fallback',
    },
    authorityPathway: buildTailoredAuthorityPathway({
      schoolSystem: schoolSystemObj.id,
      localBodyType: localBodyObj.id,
      originProfile,
      destinationProfile,
      transferMode: effectiveTransferMode,
    }),
    stages,
    checklistGroups,
    decisionNotes,
    alerts,
    sources,
    gaps,
    freshnessCounts: {
      active: sources.filter((s) => s.freshnessStatus === 'active').length,
      stale: staleCount,
      conflicting: conflictCount,
      expired: expiredCount,
      unverified: sources.filter((s) => s.freshnessStatus === 'unverified').length,
      unavailable: unavailableCount,
    },
  };
}

export function filterSources(sources = [], { level = 'All', status = 'All', query = '' } = {}) {
  const term = String(query || '').trim().toLowerCase();
  return sources.filter((source) => {
    if (level !== 'All' && source.level !== level) return false;
    if (status !== 'All' && source.freshnessStatus !== status) return false;
    if (!term) return true;
    const haystack = [
      source.name,
      source.issuingAuthority,
      source.applicableGeography,
      source.ruleVersion,
      source.summary,
      source.whenToUse,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(term);
  });
}

export function validateCaseForm(values = {}) {
  const fieldErrors = {};
  for (const field of WORKFLOW_FORM_FIELDS) {
    const raw = String(values[field.id] || '').trim();
    if (field.required && !raw) {
      fieldErrors[field.id] = `${field.label} is required.`;
    } else if (raw.length > 1200) {
      fieldErrors[field.id] = `${field.label} must be 1200 characters or fewer.`;
    }
  }
  const privacy = assessPrivacyRisk(values);
  const errors = Object.values(fieldErrors);
  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
    privacy,
  };
}

export function buildPreparationPacket(
  workflow,
  formValues = {},
  checkedItems = {},
  { redact = true } = {},
) {
  const clean = (val) => {
    const text = String(val || '').trim();
    if (!text) return 'Not provided';
    return redact ? redactSensitiveText(text) : text;
  };

  const lines = [
    FEATURE_TITLE.toUpperCase(),
    `Issue: #${BASELINE_ISSUE_ID} (enhanced by #${ISSUE_ID}) | Personal preparation record only`,
    `Reference verification date: ${workflow.referenceDate}`,
    '',
    'SCOPE & DISCLAIMER',
    'Civic Help Setu is an information and navigation aid, not a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome.',
    '',
    'JURISDICTION & TRANSFER ROUTE',
    `- Route: ${workflow.jurisdictionSummary.routeLabel}`,
    `- School system: ${workflow.schoolSystem.label}`,
    `- Local-body context: ${workflow.localBody.label}`,
    `- Class band: ${workflow.classBand.label}`,
    `- Origin EMIS: ${workflow.jurisdictionSummary.originEmis}`,
    `- Destination EMIS: ${workflow.jurisdictionSummary.destinationEmis}`,
    '',
    'CASE NOTES (AUTO-REDACTED WHEN SENSITIVE PATTERNS DETECTED)',
    ...WORKFLOW_FORM_FIELDS.map(
      (field) => `- ${field.label}: ${clean(formValues[field.id])}`,
    ),
    '',
    'AUTHORITY & ESCALATION PATHWAY',
    ...workflow.authorityPathway.map(
      (entry) => `- [${entry.level}] ${entry.body}: ${entry.role}`,
    ),
    '',
    'CHECKLIST PROGRESS',
  ];

  workflow.checklistGroups.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((item) => {
      const done = Boolean(checkedItems[item.id]);
      lines.push(`${done ? '- [x]' : '- [ ]'} ${item.text}`);
    });
  });

  if (workflow.alerts.length > 0) {
    lines.push('', 'ACTIVE CONFLICTS, GAPS & FRESHNESS WARNINGS');
    workflow.alerts.forEach((alert) => {
      lines.push(`- [${alert.type.toUpperCase()}] ${alert.title}: ${alert.whatToVerify}`);
    });
  }

  lines.push('', 'OFFICIAL SOURCES & FRESHNESS');
  workflow.sources.forEach((src) => {
    lines.push(
      `- [${src.freshnessShortLabel.toUpperCase()}] ${src.name} | ${src.issuingAuthority} | Verified: ${src.lastVerified || 'Unverified'} | Rule: ${src.ruleVersion} | URL: ${src.safeUrl || 'Unavailable online'}`,
    );
  });

  lines.push(
    '',
    'PRIVACY & STORAGE',
    DATA_FLOW_DISCLOSURE.storageMode,
    DATA_FLOW_DISCLOSURE.serverTransmission,
    'Never include Aadhaar, PAN, passport numbers, PEN/APAAR IDs, child names, OTPs, passwords, or bank account numbers in public forums or issues.',
  );

  return lines.join('\n');
}

export function buildJsonExportPayload(workflow, formValues = {}, checkedItems = {}) {
  const safeCaseDetails = {};
  for (const field of WORKFLOW_FORM_FIELDS) {
    const raw = String(formValues[field.id] || '').trim();
    safeCaseDetails[field.id] = raw ? redactSensitiveText(raw) : null;
  }

  return {
    schemaVersion: '1.0.0',
    issue: ISSUE_ID,
    baselineIssue: BASELINE_ISSUE_ID,
    referenceDate: workflow.referenceDate,
    disclaimer:
      'Information and navigation aid only — not a government service, legal ruling, or outcome guarantee.',
    storagePolicy: DATA_FLOW_DISCLOSURE.storageMode,
    jurisdiction: {
      route: workflow.jurisdictionSummary.routeLabel,
      originState: workflow.originProfile.name,
      destinationState: workflow.destinationProfile.name,
      schoolSystem: workflow.schoolSystem.label,
      localBody: workflow.localBody.label,
      classBand: workflow.classBand.label,
      incompleteCoverage: workflow.jurisdictionSummary.incompleteCoverage,
    },
    authorities: workflow.authorityPathway,
    caseDetailsRedacted: safeCaseDetails,
    checklist: workflow.checklistGroups.map((group) => ({
      heading: group.heading,
      items: group.items.map((item) => ({
        id: item.id,
        text: item.text,
        required: item.required,
        checked: Boolean(checkedItems[item.id]),
      })),
    })),
    sources: workflow.sources.map((src) => ({
      id: src.id,
      name: src.name,
      issuingAuthority: src.issuingAuthority,
      level: src.level,
      applicableGeography: src.applicableGeography,
      ruleVersion: src.ruleVersion,
      lastVerified: src.lastVerified,
      freshnessStatus: src.freshnessStatus,
      url: src.safeUrl,
    })),
    alerts: workflow.alerts.map((alert) => ({
      id: alert.id,
      type: alert.type,
      title: alert.title,
      whatToVerify: alert.whatToVerify,
    })),
  };
}

export function buildIncorrectInfoReport({
  sourceId = '',
  issueCategory = 'outdated-circular',
  description = '',
  officialUrl = '',
  context = {},
} = {}) {
  const safeContext = stripToPublicSummary({
    ...context,
    sourceId,
    issueCategory,
  });
  const redactedDescription = redactSensitiveText(String(description || '').trim());
  const validatedUrl = sanitizeOfficialUrl(officialUrl);

  const markdown = [
    '### Incorrect or Outdated Information Report (Public — No Personal Data)',
    `- Feature: ${FEATURE_TITLE} (#${ISSUE_ID})`,
    `- Category: ${safeContext.issueCategory || issueCategory}`,
    `- Affected source ID: ${safeContext.sourceId || 'Not specified'}`,
    `- Origin / Destination context: ${safeContext.originStateId || 'n/a'} -> ${safeContext.destinationStateId || 'n/a'}`,
    `- School system / Class band: ${safeContext.schoolSystem || 'n/a'} / ${safeContext.classBand || 'n/a'}`,
    `- Official replacement URL (HTTPS only): ${validatedUrl || 'None provided'}`,
    '',
    '#### What needs updating (redacted)',
    redactedDescription || 'Describe the outdated notice, conflicting rule, or broken link without entering student data.',
    '',
    '> Privacy reminder: ' + REPORT_INCORRECT_INFO_CONFIG.privacyRule,
  ].join('\n');

  return {
    issueUrl: REPORT_INCORRECT_INFO_CONFIG.issueTemplateUrl,
    safeContext,
    markdown,
    hadRedactions: redactedDescription !== String(description || '').trim(),
  };
}
