/**
 * @file explorerEngine.js
 * @description Pure domain logic for source provenance validation (stale, missing, conflicting,
 * unavailable), versioned jurisdiction guidance, workflow stage transitions & follow-up
 * dependencies, accessible search/filtering, layer separation, safe observation/note creation,
 * and privacy-redacted printable/Markdown/JSON export generation (#5450).
 */

import {
  CHECKLIST_TEMPLATE,
  EXPLORER_REFERENCE_DATE,
  FOLLOW_UP_DEPENDENCIES,
  JURISDICTIONS,
  NON_DETERMINATION_NOTICE,
  STALE_THRESHOLD_DAYS,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  checkNeutralFraming,
  maskReferenceCode,
  redactSensitiveText,
  sanitizePlainText,
  scanSensitiveInput,
  validateSourceUrl,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDateMs(dateStr) {
  if (!ISO_DATE_RE.test(String(dateStr ?? '').trim())) return null;
  const parsed = Date.parse(`${dateStr}T00:00:00Z`);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Computes whole days between an ISO date and referenceDate (positive means date is older).
 */
export function daysSince(dateStr, referenceDate = EXPLORER_REFERENCE_DATE) {
  const startMs = parseIsoDateMs(dateStr);
  const refMs = parseIsoDateMs(referenceDate);
  if (startMs === null || refMs === null) return null;
  return Math.floor((refMs - startMs) / 86_400_000);
}

/**
 * Detects conflict groups where two or more records report different statuses/values.
 */
export function detectConflictGroups(records = []) {
  const groups = new Map();
  for (const record of records) {
    if (!record || !record.conflictGroupId) continue;
    const key = record.conflictGroupId;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }

  const conflictingGroups = new Set();
  for (const [groupId, items] of groups.entries()) {
    if (items.length < 2) continue;
    const distinctReported = new Set(
      items.map((item) => `${item.status ?? ''}|${item.reportedValue ?? ''}`.trim().toLowerCase()),
    );
    if (distinctReported.size > 1) {
      conflictingGroups.add(groupId);
    }
  }
  return conflictingGroups;
}

/**
 * Validates source provenance for a single official record or jurisdiction guidance object.
 * Flags: unavailable, missing (title/url/jurisdiction/effective or published date/lastVerifiedDate),
 * invalid_url, insecure_http, non_official_domain, stale (> STALE_THRESHOLD_DAYS), conflicting.
 */
export function validateSourceProvenance(record, options = {}) {
  const referenceDate = options.referenceDate || EXPLORER_REFERENCE_DATE;
  const staleThresholdDays = options.staleThresholdDays ?? STALE_THRESHOLD_DAYS;
  const conflictingGroups = options.conflictingGroups || new Set();

  const flags = [];
  const missingFields = [];

  if (!record || typeof record !== 'object') {
    return {
      status: 'missing',
      flags: ['missing'],
      missingFields: ['record'],
      ageDays: null,
      urlCheck: validateSourceUrl(''),
      summary: 'Record data is missing.',
    };
  }

  if (record.sourceAvailable === false || record.sourceAvailability === 'unavailable' || record.status === 'unavailable') {
    flags.push('unavailable');
  }

  if (!String(record.sourceTitle ?? '').trim()) missingFields.push('sourceTitle');
  if (!String(record.jurisdiction ?? record.jurisdictionLabel ?? '').trim()) missingFields.push('jurisdiction');
  if (!String(record.effectiveDate ?? record.publishedDate ?? '').trim()) missingFields.push('effectiveDate');
  if (!String(record.lastVerifiedDate ?? '').trim()) missingFields.push('lastVerifiedDate');

  const urlCheck = validateSourceUrl(record.sourceUrl);
  if (!urlCheck.valid) {
    if (urlCheck.reason === 'missing_url') {
      missingFields.push('sourceUrl');
    } else {
      flags.push('invalid_url');
    }
  } else {
    if (urlCheck.reason === 'insecure_http') flags.push('insecure_http');
    if (!urlCheck.isOfficialDomain) flags.push('non_official_domain');
  }

  if (missingFields.length > 0) {
    flags.push('missing');
  }

  const ageDays = daysSince(record.lastVerifiedDate, referenceDate);
  if (ageDays !== null && ageDays > staleThresholdDays) {
    flags.push('stale');
  }

  if (record.conflictGroupId && conflictingGroups.has(record.conflictGroupId)) {
    flags.push('conflicting');
  }

  let status = 'verified';
  if (flags.includes('unavailable')) status = 'unavailable';
  else if (flags.includes('conflicting')) status = 'conflicting';
  else if (flags.includes('missing') || flags.includes('invalid_url')) status = 'missing';
  else if (flags.includes('stale')) status = 'stale';

  const summaryParts = [];
  if (flags.includes('unavailable')) summaryParts.push('Source is currently unavailable.');
  if (flags.includes('conflicting')) summaryParts.push('Conflicting status found across linked records.');
  if (missingFields.length > 0) summaryParts.push(`Missing metadata: ${missingFields.join(', ')}.`);
  if (flags.includes('invalid_url')) summaryParts.push('Source URL is malformed or uses an unsafe protocol.');
  if (flags.includes('insecure_http')) summaryParts.push('Source URL uses HTTP instead of HTTPS.');
  if (flags.includes('non_official_domain')) summaryParts.push('Source URL is not a .gov.in or .nic.in domain.');
  if (flags.includes('stale')) summaryParts.push(`Last verified ${ageDays} days ago (exceeds ${staleThresholdDays}-day threshold).`);
  if (summaryParts.length === 0) summaryParts.push('Complete source metadata verified within threshold.');

  return {
    status,
    flags: [...new Set(flags)],
    missingFields,
    ageDays,
    urlCheck,
    summary: summaryParts.join(' '),
  };
}

/**
 * Annotates an array of official records with computed provenance validation.
 */
export function annotateOfficialRecords(records = [], options = {}) {
  const conflictingGroups = detectConflictGroups(records);
  return records.map((record) => ({
    ...record,
    layer: 'official',
    provenance: validateSourceProvenance(record, { ...options, conflictingGroups }),
  }));
}

/**
 * Resolves the active jurisdiction configuration and selected guidance version.
 */
export function resolveJurisdictionGuidance(jurisdictionId, versionId, jurisdictions = JURISDICTIONS) {
  const jurisdiction = jurisdictions.find((item) => item.id === jurisdictionId) || jurisdictions[0];
  const versions = Array.isArray(jurisdiction.availableVersions) ? jurisdiction.availableVersions : [];
  const selectedVersion =
    versions.find((v) => v.version === versionId) ||
    versions.find((v) => v.status === 'current') ||
    versions[0] ||
    null;

  const provenance = validateSourceProvenance({
    sourceTitle: jurisdiction.sourceTitle,
    sourceUrl: jurisdiction.sourceUrl,
    jurisdiction: jurisdiction.jurisdictionLabel,
    publishedDate: selectedVersion?.publishedDate || jurisdiction.publishedDate,
    effectiveDate: selectedVersion?.effectiveDate || jurisdiction.effectiveDate,
    lastVerifiedDate: selectedVersion?.lastVerifiedDate || jurisdiction.lastVerifiedDate,
    sourceAvailability: jurisdiction.sourceAvailability,
  });

  return {
    jurisdiction,
    versions,
    selectedVersion,
    isSupersededVersion: selectedVersion ? selectedVersion.status === 'superseded' : false,
    provenance,
  };
}

/**
 * Evaluates workflow stages and follow-up dependencies given checked checklist IDs
 * and official record / response state.
 */
export function evaluateWorkflowReadiness(completedChecklistIds = [], hasAcknowledgement = false, activeStageId = 'catchment_inventory') {
  const completedSet = new Set(completedChecklistIds);
  const stageIndex = WORKFLOW_STAGES.findIndex((s) => s.id === activeStageId);

  const stages = WORKFLOW_STAGES.map((stage, idx) => {
    const stageChecklist = CHECKLIST_TEMPLATE.filter((item) => item.stageId === stage.id);
    const completedCount = stageChecklist.filter((item) => completedSet.has(item.id)).length;
    const isActive = stage.id === activeStageId;
    const dependenciesMet = stage.dependsOn.every((depId) => {
      const depItems = CHECKLIST_TEMPLATE.filter((item) => item.stageId === depId && item.requiredForEnquiry);
      return depItems.every((item) => completedSet.has(item.id));
    });

    return {
      ...stage,
      isActive,
      isPrior: stageIndex >= 0 && idx < stageIndex,
      completedCount,
      totalCount: stageChecklist.length,
      dependenciesMet,
    };
  });

  const requiredItems = CHECKLIST_TEMPLATE.filter((item) => item.requiredForEnquiry);
  const completedRequired = requiredItems.filter((item) => completedSet.has(item.id)).length;

  const dependencies = FOLLOW_UP_DEPENDENCIES.map((dep) => {
    let met = true;
    if (dep.id === 'dep-source-before-enquiry') {
      met = completedSet.has('chk-version') && completedSet.has('chk-dates');
    } else if (dep.id === 'dep-plan-before-gap-note') {
      met = completedSet.has('chk-jurisdiction') && completedSet.has('chk-separation');
    } else if (dep.id === 'dep-ack-before-escalation') {
      met = Boolean(hasAcknowledgement) || completedSet.has('chk-ack-ref');
    } else if (dep.id === 'dep-reply-verification') {
      met = completedSet.has('chk-conflict');
    }
    return { ...dep, met };
  });

  return {
    stages,
    dependencies,
    totalChecklist: CHECKLIST_TEMPLATE.length,
    completedTotal: completedSet.size,
    requiredChecklist: requiredItems.length,
    completedRequired,
    readyForEnquiry: completedRequired === requiredItems.length,
  };
}

/**
 * Transitions the active workflow stage forward or backward safely.
 */
export function transitionWorkflowStage(currentStageId, direction) {
  const index = WORKFLOW_STAGES.findIndex((s) => s.id === currentStageId);
  if (index === -1) return WORKFLOW_STAGES[0].id;
  if (direction === 'next') {
    return WORKFLOW_STAGES[Math.min(index + 1, WORKFLOW_STAGES.length - 1)].id;
  }
  if (direction === 'prev') {
    return WORKFLOW_STAGES[Math.max(index - 1, 0)].id;
  }
  const direct = WORKFLOW_STAGES.find((s) => s.id === direction);
  return direct ? direct.id : currentStageId;
}

/**
 * Filters annotated official records by search query, jurisdiction, status, stage, and provenance flag.
 */
export function filterOfficialRecords(annotatedRecords = [], filters = {}) {
  const query = String(filters.query ?? '').trim().toLowerCase();
  const jurisdictionId = filters.jurisdictionId || 'all';
  const status = filters.status || 'all';
  const stageId = filters.stageId || 'all';
  const provenanceStatus = filters.provenanceStatus || 'all';

  return annotatedRecords.filter((record) => {
    if (jurisdictionId !== 'all' && record.jurisdictionId !== jurisdictionId) return false;
    if (status !== 'all' && record.status !== status) return false;
    if (stageId !== 'all' && record.stageId !== stageId) return false;

    if (provenanceStatus !== 'all') {
      if (provenanceStatus === 'verified') {
        if (record.provenance?.status !== 'verified') return false;
      } else if (!record.provenance?.flags?.includes(provenanceStatus)) {
        return false;
      }
    }

    if (query) {
      const haystack = [
        record.title,
        record.wardLabel,
        record.catchmentName,
        record.drainCategory,
        record.summary,
        record.sourceTitle,
        record.responsibleAuthority,
        record.reportedValue,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Creates a sanitized, neutral-framed resident observation separated from official data.
 * Automatically redacts any detected sensitive identifiers and returns warnings.
 */
export function createResidentObservation(input = {}) {
  const rawSummary = sanitizePlainText(input.summary, 600);
  const rawLandmark = sanitizePlainText(input.publicLandmark, 180);
  const rawWard = sanitizePlainText(input.wardLabel, 120);
  const rawCatchment = sanitizePlainText(input.catchmentName, 160);

  if (!rawSummary || !rawWard) {
    return {
      ok: false,
      error: 'Please enter both a ward/zone label and a short public-view observation.',
      observation: null,
      warnings: [],
    };
  }

  const combinedScan = scanSensitiveInput(`${rawWard} ${rawCatchment} ${rawLandmark} ${rawSummary}`);
  const framing = checkNeutralFraming(rawSummary);
  const warnings = [];

  if (combinedScan.blocked) {
    warnings.push(
      `Sensitive information detected and redacted (${combinedScan.labels.join(', ')}). Never enter passwords, OTPs, full IDs, or financial details.`,
    );
  }
  if (framing.hasAllegationFraming) {
    warnings.push(framing.guidance);
  }

  const observation = {
    id: `obs-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    layer: 'observation',
    isIllustrativeSample: false,
    jurisdictionId: sanitizePlainText(input.jurisdictionId || 'national-cpheeo', 64),
    wardLabel: redactSensitiveText(rawWard).text,
    catchmentName: redactSensitiveText(rawCatchment || 'Unspecified catchment segment').text,
    observedDate: ISO_DATE_RE.test(String(input.observedDate ?? ''))
      ? input.observedDate
      : EXPLORER_REFERENCE_DATE,
    publicLandmark: redactSensitiveText(rawLandmark || 'Public viewpoint (unspecified)').text,
    summary: redactSensitiveText(rawSummary).text,
    relatedRecordId: sanitizePlainText(input.relatedRecordId || '', 80) || null,
    verificationLabel: 'Unverified resident observation',
  };

  return { ok: true, error: '', observation, warnings, redacted: combinedScan.blocked };
}

/**
 * Creates a sanitized private local-only note.
 */
export function createPrivateNote(input = {}) {
  const rawTitle = sanitizePlainText(input.title, 120);
  const rawBody = sanitizePlainText(input.body, 1000);

  if (!rawTitle || !rawBody) {
    return {
      ok: false,
      error: 'Please enter both a note title and body.',
      note: null,
      warnings: [],
    };
  }

  const scan = scanSensitiveInput(`${rawTitle} ${rawBody}`);
  const warnings = [];
  if (scan.blocked) {
    warnings.push(
      `Sensitive information detected and redacted (${scan.labels.join(', ')}). Private notes remain local-only and should still exclude credentials or IDs.`,
    );
  }

  const note = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    layer: 'private_note',
    isIllustrativeSample: false,
    jurisdictionId: sanitizePlainText(input.jurisdictionId || 'national-cpheeo', 64),
    title: redactSensitiveText(rawTitle).text,
    body: redactSensitiveText(rawBody).text,
    updatedAt: EXPLORER_REFERENCE_DATE,
  };

  return { ok: true, error: '', note, warnings, redacted: scan.blocked };
}

/**
 * Creates a safe official response / follow-up log entry (masking reference code by default).
 */
export function createResponseLogEntry(input = {}) {
  const rawChannel = sanitizePlainText(input.channel, 120);
  const rawRef = sanitizePlainText(input.referenceCode, 64);
  const rawSummary = sanitizePlainText(input.summary, 600);

  if (!rawSummary) {
    return {
      ok: false,
      error: 'Please enter a short factual summary of the enquiry or official response.',
      entry: null,
      warnings: [],
    };
  }

  const scan = scanSensitiveInput(`${rawChannel} ${rawRef} ${rawSummary}`);
  const warnings = [];
  if (scan.blocked) {
    warnings.push(
      `Sensitive information detected and redacted (${scan.labels.join(', ')}).`,
    );
  }

  const entry = {
    id: `resp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    direction: input.direction === 'official_response' ? 'official_response' : 'enquiry_sent',
    date: ISO_DATE_RE.test(String(input.date ?? '')) ? input.date : EXPLORER_REFERENCE_DATE,
    channel: redactSensitiveText(rawChannel || 'Official municipal portal').text,
    referenceCodeMasked: rawRef ? maskReferenceCode(rawRef) : 'Not recorded',
    summary: redactSensitiveText(rawSummary).text,
  };

  return { ok: true, error: '', entry, warnings, redacted: scan.blocked };
}

/**
 * Builds a privacy-redacted Markdown enquiry & checklist export.
 * Private notes are excluded by default unless explicitly opted in.
 */
export function buildChecklistExportMarkdown(payload = {}) {
  const {
    jurisdiction,
    selectedVersion,
    completedChecklistIds = [],
    officialRecords = [],
    observations = [],
    privateNotes = [],
    responseLog = [],
    enquiryQuestion = '',
    includePrivateNotes = false,
    redactByDefault = true,
  } = payload;

  const clean = (val) => (redactByDefault ? redactSensitiveText(String(val ?? '')).text : String(val ?? ''));
  const completedSet = new Set(completedChecklistIds);

  const lines = [
    '# Public Drainage Catchment Maintenance & Desilting Accountability Summary',
    '',
    `> ${NON_DETERMINATION_NOTICE}`,
    '',
    `- **Jurisdiction:** ${jurisdiction?.name || 'Not selected'}`,
    `- **Authority:** ${jurisdiction?.authorityName || 'Verify on official portal'}`,
    `- **Guidance Version:** ${selectedVersion?.version || 'n/a'} (status: ${selectedVersion?.status || 'n/a'})`,
    `- **Source Title:** ${jurisdiction?.sourceTitle || 'Missing'}`,
    `- **Source URL:** ${jurisdiction?.sourceUrl || 'Missing'}`,
    `- **Last Verified Date:** ${selectedVersion?.lastVerifiedDate || jurisdiction?.lastVerifiedDate || 'Missing'}`,
    `- **Privacy Mode:** ${redactByDefault ? 'Redacted (default)' : 'Unredacted — review carefully before sharing'}`,
    '',
    '## Readiness Checklist',
    ...CHECKLIST_TEMPLATE.map((item) => {
      const mark = completedSet.has(item.id) ? 'x' : ' ';
      return `- [${mark}] (${item.category}) ${item.label}`;
    }),
    '',
    '## Official Data Records Referenced',
  ];

  if (officialRecords.length === 0) {
    lines.push('- None selected / matching current filters.');
  } else {
    for (const rec of officialRecords) {
      const sampleTag = rec.isIllustrativeSample ? ' [ILLUSTRATIVE SAMPLE]' : '';
      const flagText = rec.provenance?.flags?.length ? ` | Flags: ${rec.provenance.flags.join(', ')}` : ' | Verified';
      lines.push(
        `- **${clean(rec.title)}**${sampleTag} — ${clean(rec.wardLabel)} | Effective: ${rec.effectiveDate || 'missing'} | Last verified: ${rec.lastVerifiedDate || 'missing'} | URL: ${rec.sourceUrl || 'missing'}${flagText}`,
      );
    }
  }

  lines.push('', '## Resident Observations (Unverified Citizen Notes — Not Official Findings)');
  if (observations.length === 0) {
    lines.push('- No resident observations recorded.');
  } else {
    for (const obs of observations) {
      const sampleTag = obs.isIllustrativeSample ? ' [ILLUSTRATIVE SAMPLE]' : '';
      lines.push(
        `- [${obs.observedDate}] **${clean(obs.wardLabel)}**${sampleTag} (${clean(obs.publicLandmark)}): ${clean(obs.summary)}`,
      );
    }
  }

  lines.push('', '## Prepared Neutral Enquiry Question');
  lines.push(
    enquiryQuestion.trim()
      ? clean(enquiryQuestion.trim())
      : 'Requesting confirmation of the latest published maintenance schedule, corrigenda (if any), and current official inspection/completion status for the referenced ward drainage segment.',
  );

  lines.push('', '## Official Response & Follow-Up Log');
  if (responseLog.length === 0) {
    lines.push('- No enquiry acknowledgements or official responses logged yet.');
  } else {
    for (const entry of responseLog) {
      const label = entry.direction === 'official_response' ? 'Official response' : 'Enquiry sent';
      lines.push(
        `- [${entry.date}] ${label} via ${clean(entry.channel)} (Ref: ${entry.referenceCodeMasked}): ${clean(entry.summary)}`,
      );
    }
  }

  if (includePrivateNotes) {
    lines.push('', '## Private Notes (Local-Only — Remove Before Sending Publicly)');
    if (privateNotes.length === 0) {
      lines.push('- None.');
    } else {
      for (const note of privateNotes) {
        lines.push(`- **${clean(note.title)}** (${note.updatedAt}): ${clean(note.body)}`);
      }
    }
  }

  return lines.join('\n');
}
