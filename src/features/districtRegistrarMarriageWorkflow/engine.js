/**
 * @file engine.js
 * @description Pure workflow, jurisdiction routing, source freshness,
 * validation, and privacy-safe export logic for Issue #6474.
 */

import {
  AGING_AFTER_DAYS,
  ALLOWED_OFFICIAL_HOSTS,
  BASE_DOCUMENT_CHECKLIST,
  CORRECTION_TYPES,
  DEFAULT_REFERENCE_DATE,
  LEGAL_FRAMEWORKS,
  NON_IMPERSONATION_NOTICE,
  OFFICIAL_SOURCES,
  STALE_AFTER_DAYS,
  STATE_PROFILES,
  TRACKER_STAGES,
  WORKFLOW_TYPES,
} from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  validateMaskedReference,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDayUtc(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr.trim())) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function daysBetween(olderDateStr, newerDateStr = DEFAULT_REFERENCE_DATE) {
  const older = parseIsoDayUtc(olderDateStr);
  const newer = parseIsoDayUtc(newerDateStr);
  if (!older || !newer) return null;
  return Math.floor((newer.getTime() - older.getTime()) / (24 * 60 * 60 * 1000));
}

export function evaluateSourceFreshness(source, asOfDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'incomplete',
      label: 'Incomplete record',
      ageDays: null,
      warning: 'Source metadata is missing. Verify directly with the responsible registrar.',
      safeUrl: null,
    };
  }

  const safeUrl = safeHttpsUrl(source.url, ALLOWED_OFFICIAL_HOSTS);
  const ageDays = source.lastVerifiedDate
    ? daysBetween(source.lastVerifiedDate, asOfDate)
    : null;

  if (!safeUrl) {
    return {
      status: 'unavailable',
      label: 'Blocked / invalid URL',
      ageDays,
      warning: 'Source URL did not pass HTTPS allowlist validation and is not rendered as a live link.',
      safeUrl: null,
    };
  }

  if (source.availability === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays,
      warning: source.note || 'Portal was unavailable at last check. Approach the local registrar office directly.',
      safeUrl,
    };
  }

  if (source.availability === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Jurisdiction Overlap',
      ageDays,
      warning: source.note || 'Multiple portals may apply depending on ward or Act. Confirm the correct office first.',
      safeUrl,
    };
  }

  if (source.availability === 'incomplete' || !source.lastVerifiedDate || ageDays === null) {
    return {
      status: 'incomplete',
      label: 'Pending Verification',
      ageDays: null,
      warning: source.note || 'Verification date is pending manual review. Confirm directly with the department.',
      safeUrl,
    };
  }

  if (ageDays > STALE_AFTER_DAYS || source.availability === 'stale') {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d ago)`,
      ageDays,
      warning: `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day review window). Confirm current notices before relying on fees or slots.`,
      safeUrl,
    };
  }

  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      label: `Aging (${ageDays}d ago)`,
      ageDays,
      warning: `Last verified ${ageDays} days ago. Re-check portal notices for recent fee or rule updates.`,
      safeUrl,
    };
  }

  return {
    status: 'verified',
    label: `Verified (${ageDays < 0 ? 0 : ageDays}d ago)`,
    ageDays: ageDays < 0 ? 0 : ageDays,
    warning: '',
    safeUrl,
  };
}

export function summarizeSourceHealth(sources = OFFICIAL_SOURCES, asOfDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: 0,
    verified: 0,
    aging: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    incomplete: 0,
  };

  for (const src of sources) {
    counts.total += 1;
    const result = evaluateSourceFreshness(src, asOfDate);
    if (result.status in counts) counts[result.status] += 1;
  }

  return counts;
}

export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  { query = '', stateCode = 'ALL', statusFilter = 'all', asOfDate = DEFAULT_REFERENCE_DATE } = {},
) {
  const q = String(query || '').trim().toLowerCase();

  return sources
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, asOfDate),
    }))
    .filter((item) => {
      if (stateCode && stateCode !== 'ALL') {
        if (item.stateCode !== stateCode && item.stateCode !== 'ALL') return false;
      }

      if (statusFilter && statusFilter !== 'all') {
        if (statusFilter === 'flagged') {
          if (item.freshness.status === 'verified') return false;
        } else if (item.freshness.status !== statusFilter) {
          return false;
        }
      }

      if (q) {
        const haystack = [
          item.title,
          item.jurisdiction,
          item.department,
          item.category,
          item.note,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
}

export function getDocumentsForWorkflow(workflowType = 'registration', stateCode = 'OTHER') {
  const state = STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[STATE_PROFILES.length - 1];

  return BASE_DOCUMENT_CHECKLIST.filter((doc) => doc.workflows.includes(workflowType)).map(
    (doc) => {
      let stateVariationNote = '';
      if (doc.id === 'doc-ceremony-proof' && state.code === 'KL') {
        stateVariationNote = 'Kerala Common Rules check local body registers; confirm exact ceremony proof list with your LSGD office.';
      } else if (doc.id === 'doc-delay-affidavit' && state.code === 'MH') {
        stateVariationNote = 'Maharashtra municipal wards and IGR offices may require distinct stamp/notarisation wording.';
      } else if (doc.id === 'doc-original-cert' && workflowType === 'retrieval' && state.code === 'TN') {
        stateVariationNote = 'Include year, volume, and SRO name on TNREGINET for pre-digitisation certified extracts.';
      }
      return { ...doc, stateVariationNote };
    },
  );
}

export function buildWorkflowPlan({
  stateCode = 'DL',
  districtId = '',
  frameworkId = 'hindu_marriage_act',
  workflowType = 'correction',
  correctionType = 'clerical',
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const stateProfile =
    STATE_PROFILES.find((s) => s.code === stateCode) ||
    STATE_PROFILES.find((s) => s.code === 'OTHER');

  const district =
    stateProfile.districts.find((d) => d.id === districtId) || stateProfile.districts[0];

  const framework =
    LEGAL_FRAMEWORKS.find((f) => f.id === frameworkId) || LEGAL_FRAMEWORKS[0];

  const workflow =
    WORKFLOW_TYPES.find((w) => w.id === workflowType) || WORKFLOW_TYPES[0];

  const correction =
    CORRECTION_TYPES.find((c) => c.id === correctionType) || CORRECTION_TYPES[0];

  const linkedIds = new Set([
    ...stateProfile.sourceIds,
    framework.id === 'special_marriage_act' ? 'src-indiacode-sma' : 'src-indiacode-hma',
    'src-india-gov',
  ]);

  if (workflow.id === 'retrieval') linkedIds.add('src-digilocker');
  if (workflow.id === 'rejection_escalation') {
    linkedIds.add('src-cpgrams');
    linkedIds.add('src-rtionline');
    linkedIds.add('src-indiacode-sma');
  }

  const sources = OFFICIAL_SOURCES.filter((s) => linkedIds.has(s.id)).map((s) => ({
    ...s,
    freshness: evaluateSourceFreshness(s, asOfDate),
  }));

  const hasFlaggedSource = sources.some((s) => s.freshness.status !== 'verified');

  const routeGuidanceByWorkflow = {
    registration: {
      steps: [
        `Confirm territorial competence (${stateProfile.residencyRule}).`,
        `Verify whether ${framework.label} applies to your marriage facts.`,
        'Prepare age proofs, jurisdiction address proofs, marital status affidavits, and required witness IDs.',
        'Book an appointment slot only on the official portal and bring original documents for physical verification.',
        'Collect the dated acknowledgement slip and fee receipt; never share OTPs with intermediaries.',
      ],
      highlightNote: framework.noticePeriod,
    },
    retrieval: {
      steps: [
        'Note the exact office, year, and registration route (SDM, Sub-Registrar, or Municipal Ward) that originally issued the entry.',
        stateProfile.retrievalNote,
        'Check DigiLocker only if your issuing state participates; otherwise request a certified extract from the issuing office.',
        'If no digital record is found, carry the old acknowledgement slip or marriage year/volume details for manual register search.',
      ],
      highlightNote: stateProfile.retrievalNote,
    },
    correction: {
      steps: [
        'Compare the issued certificate side-by-side with primary source records (birth certificate, school certificate, passport).',
        correction.id === 'substantive'
          ? 'Stop before filing a clerical correction form: substantive identity or marriage-date changes generally require higher authority or court guidance.'
          : 'Confirm the mismatch is strictly clerical/typographical and prepare a sworn affidavit plus matching proof documents.',
        stateProfile.correctionNote,
        'Submit to the exact issuing registrar office, collect a dated receipt, and keep copies of the old certificate and corrected extract.',
      ],
      highlightNote: correction.allowedGuidance,
    },
    delayed_registration: {
      steps: [
        'Check the state’s normal registration window and verify whether delayed registration is permitted for your marriage date.',
        stateProfile.delayedNote,
        'Prepare a joint affidavit explaining the reason for delay along with ceremony proof, age/address proofs, and adult witnesses.',
        'Confirm the exact late-fee slab from the official portal notice on the day you apply — avoid relying on older third-party fee tables.',
        'Retain the official treasury/portal payment receipt and written acknowledgement.',
      ],
      highlightNote: stateProfile.delayedNote,
    },
    rejection_escalation: {
      steps: [
        'Request a dated written deficiency memo or refusal order stating the exact rule or missing document.',
        stateProfile.escalationNote,
        framework.id === 'special_marriage_act'
          ? 'Track the 30-day statutory deadline from the refusal order date for a District Court appeal under Special Marriage Act Sections 8(2) or 17.'
          : 'Check your state registration rules for the designated departmental appellate officer and filing deadline.',
        'For unresolved administrative delays, file a grievance on the state portal or CPGRAMS (where participating) and consider an RTI request for file noting.',
      ],
      highlightNote: framework.appealBasis,
    },
  };

  const selectedRoute = routeGuidanceByWorkflow[workflow.id];

  return {
    stateProfile,
    district,
    framework,
    workflow,
    correction: workflow.id === 'correction' ? correction : null,
    documents: getDocumentsForWorkflow(workflow.id, stateProfile.code),
    steps: selectedRoute.steps,
    highlightNote: selectedRoute.highlightNote,
    appointmentUrl: safeHttpsUrl(stateProfile.appointmentUrl, ALLOWED_OFFICIAL_HOSTS),
    statusUrl: safeHttpsUrl(stateProfile.statusUrl, ALLOWED_OFFICIAL_HOSTS),
    sources,
    hasFlaggedSource,
    escalationLadder: [
      {
        level: 'Level 1',
        authority: `${stateProfile.authorityName} (${district.name})`,
        action: 'Submit written request/deficiency reply and collect a dated acknowledgement receipt.',
      },
      {
        level: 'Level 2',
        authority: `District Registrar / District Magistrate / Municipal Appellate Officer (${stateProfile.name})`,
        action: 'Escalate unresolved delays or clerical refusals with the written memo attached.',
      },
      {
        level: 'Level 3',
        authority: 'CPGRAMS / State Grievance Portal & RTI Public Information Officer',
        action: 'Request file status or written reasons where administrative inaction persists (does not stay statutory appeal deadlines).',
      },
      {
        level: 'Statutory Appeal',
        authority: 'Jurisdictional District Court (for Special Marriage Act refusals)',
        action: 'Under SMA Sections 8(2) and 17, appeal within 30 days of the Marriage Officer’s written refusal order. Seek legal aid or independent counsel for court filings.',
      },
    ],
    submissionDisclaimer: NON_IMPERSONATION_NOTICE,
  };
}

const VALID_WORKFLOW_IDS = new Set(WORKFLOW_TYPES.map((w) => w.id));
const VALID_FRAMEWORK_IDS = new Set(LEGAL_FRAMEWORKS.map((f) => f.id));
const VALID_STAGE_IDS = new Set(TRACKER_STAGES.map((s) => s.id));

export function validatePreparationEntry(draft, existingEntries = [], asOfDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const warnings = [];

  const refCheck = validateMaskedReference(draft?.maskedReference || '');
  if (!refCheck.valid) {
    errors.push(refCheck.error);
  } else {
    const duplicate = existingEntries.some(
      (item) =>
        item.id !== draft?.id &&
        item.maskedReference.toUpperCase() === refCheck.value,
    );
    if (duplicate) {
      errors.push(`An entry with masked reference ${refCheck.value} already exists in your local tracker.`);
    }
  }

  const titleCheck = redactSensitiveText(String(draft?.title || '').trim());
  if (!titleCheck.sanitized || titleCheck.sanitized.length < 3) {
    errors.push('Enter a short non-sensitive title (at least 3 characters).');
  }
  if (titleCheck.wasRedacted) {
    warnings.push(`Sensitive content was automatically redacted from the title: ${titleCheck.redactedCategories.join(', ')}.`);
  }

  const notesCheck = redactSensitiveText(String(draft?.sanitizedNotes || '').trim());
  if (notesCheck.wasRedacted) {
    warnings.push(`Sensitive content was automatically redacted from notes: ${notesCheck.redactedCategories.join(', ')}.`);
  }

  const eventDate = String(draft?.eventDate || '').trim();
  if (eventDate) {
    const parsedEvent = parseIsoDayUtc(eventDate);
    if (!parsedEvent) {
      errors.push('Enter a valid marriage/order date in YYYY-MM-DD format.');
    } else {
      const diff = daysBetween(eventDate, asOfDate);
      if (diff !== null && diff < 0) {
        errors.push('Event date cannot be in the future relative to the reference date.');
      }
    }
  }

  const workflowType = VALID_WORKFLOW_IDS.has(draft?.workflowType)
    ? draft.workflowType
    : 'correction';
  const frameworkId = VALID_FRAMEWORK_IDS.has(draft?.frameworkId)
    ? draft.frameworkId
    : 'hindu_marriage_act';
  const stageId = VALID_STAGE_IDS.has(draft?.stageId)
    ? draft.stageId
    : 'checking_jurisdiction';

  const normalizedEntry = {
    id: draft?.id || `mar-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    maskedReference: refCheck.valid ? refCheck.value : '',
    title: titleCheck.sanitized.slice(0, 120),
    stateCode: String(draft?.stateCode || 'OTHER').slice(0, 10),
    districtName: redactSensitiveText(String(draft?.districtName || 'Verify locally')).sanitized.slice(0, 80),
    workflowType,
    frameworkId,
    correctionType: draft?.correctionType === 'substantive' ? 'substantive' : 'clerical',
    authorityName: redactSensitiveText(
      String(draft?.authorityName || 'District Registrar / Sub-Registrar'),
    ).sanitized.slice(0, 120),
    stageId,
    eventDate,
    lastUpdatedDate: asOfDate,
    sanitizedNotes: notesCheck.sanitized.slice(0, 600),
    origin: 'user_entered',
    isIllustrativeSample: false,
    officiallyConfirmed: false,
  };

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    entry: normalizedEntry,
  };
}

export function buildPrivacySafeExportJson(entries = [], asOfDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      schema: 'civic-help-setu.marriage-registrar-workflow.v1',
      exportedAt: asOfDate,
      disclaimer: NON_IMPERSONATION_NOTICE,
      privacyNote:
        'Contains only locally entered masked references or illustrative sample data. Not officially verified.',
      entries: entries.map((e) => ({
        maskedReference: e.maskedReference,
        title: redactSensitiveText(e.title).sanitized,
        stateCode: e.stateCode,
        districtName: redactSensitiveText(e.districtName).sanitized,
        workflowType: e.workflowType,
        frameworkId: e.frameworkId,
        stageId: e.stageId,
        eventDate: e.eventDate || '',
        lastUpdatedDate: e.lastUpdatedDate || '',
        sanitizedNotes: redactSensitiveText(e.sanitizedNotes || '').sanitized,
        origin: e.isIllustrativeSample ? 'illustrative_sample' : 'user_entered',
        officiallyConfirmed: false,
      })),
    },
    null,
    2,
  );
}

export function buildPrivacySafeExportCsv(entries = []) {
  const header = [
    'Masked Reference',
    'Title',
    'State',
    'District',
    'Workflow',
    'Stage',
    'Origin',
    'Officially Confirmed',
    'Notes',
  ];

  const rows = [
    header.map(neutralizeCsvCell).join(','),
    ...entries.map((e) =>
      [
        e.maskedReference,
        redactSensitiveText(e.title).sanitized,
        e.stateCode,
        redactSensitiveText(e.districtName).sanitized,
        e.workflowType,
        e.stageId,
        e.isIllustrativeSample ? 'illustrative_sample' : 'user_entered',
        'false',
        redactSensitiveText(e.sanitizedNotes || '').sanitized,
      ]
        .map(neutralizeCsvCell)
        .join(','),
    ),
  ];

  return rows.join('\n');
}
