/**
 * @file intakeEngine.js
 * @description Pure domain logic for source provenance validation (stale, missing,
 * conflicting, unavailable), jurisdiction resolution, versioned guidance lookup,
 * workflow stage dependency transitions, accessible search/filtering, and
 * privacy-safe printable/exportable checklist generation (#5449).
 */

import {
  CATALOG_REFERENCE_DATE,
  DOCUMENT_CATEGORIES,
  JURISDICTIONS,
  NON_DETERMINATION_NOTICE,
  STALE_AFTER_DAYS,
  WORKFLOW_STAGES,
} from './catalog.js';
import { isVerifiedOfficialUrl, maskCaseReference, redactSensitiveText } from './privacy.js';

const MS_PER_DAY = 86_400_000;

function parseIsoDay(value) {
  const raw = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return Number.NaN;
  return Date.parse(`${raw}T00:00:00Z`);
}

export function getJurisdictionConfig(jurisdictionId) {
  return JURISDICTIONS[jurisdictionId] || JURISDICTIONS.national;
}

export function getGuidanceVersionSummary(jurisdictionId) {
  const cfg = getJurisdictionConfig(jurisdictionId);
  const history = Array.isArray(cfg.changeLog) ? cfg.changeLog : [];
  return {
    jurisdictionId: cfg.id,
    jurisdictionName: cfg.name,
    authorityName: cfg.authorityName,
    currentVersion: cfg.guidanceVersion,
    effectiveDate: cfg.effectiveDate,
    lastVerifiedDate: cfg.lastVerifiedDate,
    previousVersion: history[1]?.version || null,
    changeLog: history,
  };
}

/**
 * Validates a single source entry and reports missing fields, stale verification,
 * invalid/non-official URL, and explicit unavailability.
 * @param {object} source
 * @param {string} [referenceDate=CATALOG_REFERENCE_DATE]
 * @returns {object}
 */
export function validateSourceRecord(source = {}, referenceDate = CATALOG_REFERENCE_DATE) {
  const missingFields = [];
  const flags = [];
  const issues = [];

  const title = String(source.title ?? '').trim();
  const url = String(source.url ?? '').trim();
  const jurisdiction = String(source.jurisdiction ?? '').trim();
  const effectiveDate = String(source.effectiveDate ?? '').trim();
  const lastVerifiedDate = String(source.lastVerifiedDate ?? '').trim();
  const version = String(source.version ?? '').trim();

  if (!title) missingFields.push('title');
  if (!url) missingFields.push('url');
  if (!jurisdiction) missingFields.push('jurisdiction');
  if (!effectiveDate) missingFields.push('effectiveDate');
  if (!lastVerifiedDate) missingFields.push('lastVerifiedDate');

  if (missingFields.length > 0) {
    flags.push('missing');
    issues.push(`Missing required source metadata: ${missingFields.join(', ')}.`);
  }

  let urlValid = false;
  if (url) {
    urlValid = isVerifiedOfficialUrl(url);
    if (!urlValid) {
      if (!flags.includes('missing')) flags.push('missing');
      issues.push('URL is not a verified HTTPS official government or published legal services domain.');
    }
  }

  const refMs = parseIsoDay(referenceDate);
  const verifiedMs = parseIsoDay(lastVerifiedDate);
  let daysSinceVerified = null;
  if (lastVerifiedDate) {
    if (Number.isNaN(verifiedMs) || Number.isNaN(refMs)) {
      flags.push('stale');
      issues.push('Last-verified date is invalid and must be re-checked.');
    } else {
      daysSinceVerified = Math.floor((refMs - verifiedMs) / MS_PER_DAY);
      if (daysSinceVerified < 0 || daysSinceVerified >= STALE_AFTER_DAYS) {
        flags.push('stale');
        issues.push(
          daysSinceVerified < 0
            ? 'Last-verified date is in the future — re-verify source date.'
            : `Source last verified ${daysSinceVerified} days ago (exceeds ${STALE_AFTER_DAYS}-day review window).`,
        );
      }
    }
  }

  if (source.status === 'unavailable') {
    flags.push('unavailable');
    issues.push('Source is currently marked unavailable. Confirm details directly with the issuing authority or helpline 15100.');
  }

  let overallStatus = 'verified';
  if (flags.includes('unavailable')) overallStatus = 'unavailable';
  else if (flags.includes('missing')) overallStatus = 'missing';
  else if (flags.includes('stale')) overallStatus = 'stale';

  return {
    ...source,
    title,
    url,
    jurisdiction,
    version,
    effectiveDate,
    lastVerifiedDate,
    urlValid,
    missingFields,
    daysSinceVerified,
    flags: [...new Set(flags)],
    issues,
    overallStatus,
  };
}

/**
 * Detects conflicting active sources sharing the same jurisdiction and logical slot
 * (for example differing portal URLs or guidance versions for the same role).
 * @param {Array<object>} validatedSources
 * @returns {Array<object>}
 */
export function detectSourceConflicts(validatedSources = []) {
  const bySlot = new Map();
  for (const src of validatedSources) {
    if (!src.slot || src.overallStatus === 'unavailable') continue;
    const key = `${src.jurisdiction}::${src.slot}`;
    const list = bySlot.get(key) || [];
    list.push(src);
    bySlot.set(key, list);
  }

  const conflictMap = new Map();
  for (const [, group] of bySlot) {
    if (group.length < 2) continue;
    const distinctUrls = new Set(group.map((s) => s.url).filter(Boolean));
    const distinctVersions = new Set(group.map((s) => s.version).filter(Boolean));
    if (distinctUrls.size > 1 || distinctVersions.size > 1) {
      const reasons = [];
      if (distinctUrls.size > 1) reasons.push('multiple portal URLs listed for the same authority role');
      if (distinctVersions.size > 1) reasons.push('differing guidance versions listed for the same slot');
      const message = `Conflicting sources: ${reasons.join(' and ')}. Confirm the active page with the authority.`;
      for (const src of group) {
        conflictMap.set(src.id, message);
      }
    }
  }

  return validatedSources.map((src) => {
    const conflictMessage = conflictMap.get(src.id);
    if (!conflictMessage) return src;
    const flags = [...new Set([...src.flags, 'conflicting'])];
    const issues = [...src.issues, conflictMessage];
    const overallStatus = src.overallStatus === 'unavailable' ? 'unavailable' : 'conflicting';
    return { ...src, flags, issues, overallStatus };
  });
}

/**
 * Returns validated, conflict-annotated sources for a jurisdiction (optionally including
 * the national baseline sources).
 */
export function getAnnotatedSources(
  jurisdictionId,
  { includeNational = true, extraSources = [], simulateUnavailable = false, referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  const cfg = getJurisdictionConfig(jurisdictionId);
  const raw = [];
  if (includeNational && cfg.id !== 'national') {
    raw.push(...JURISDICTIONS.national.sources);
  }
  raw.push(...cfg.sources, ...extraSources);

  const normalized = raw.map((src) =>
    simulateUnavailable ? { ...src, status: 'unavailable' } : src,
  );
  const validated = normalized.map((src) => validateSourceRecord(src, referenceDate));
  return detectSourceConflicts(validated);
}

/**
 * Computes readiness summary and dependency status for each workflow stage.
 * Never makes an administrative determination — strictly tracks resident readiness.
 */
export function computeStageStatuses(completedStageIds = [], stages = WORKFLOW_STAGES) {
  const doneSet = new Set(completedStageIds);
  const stageMap = new Map(stages.map((s) => [s.id, s]));

  const evaluated = stages.map((stage) => {
    const unmetDeps = (stage.dependsOn || []).filter((depId) => !doneSet.has(depId));
    const isCompleted = doneSet.has(stage.id);
    let readiness = 'ready';
    if (isCompleted) readiness = 'completed';
    else if (unmetDeps.length > 0) readiness = 'blocked_by_dependency';

    return {
      ...stage,
      isCompleted,
      readiness,
      unmetDependencyIds: unmetDeps,
      unmetDependencyTitles: unmetDeps.map((id) => stageMap.get(id)?.title || id),
    };
  });

  const completed = evaluated.filter((s) => s.isCompleted).length;
  const total = evaluated.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    stages: evaluated,
    completed,
    total,
    percent,
    nextRecommendedStage: evaluated.find((s) => !s.isCompleted && s.readiness === 'ready') || null,
  };
}

/**
 * Toggles a workflow stage completion status safely.
 * Unchecking a stage keeps downstream items intact but surfaces unmet dependency warnings.
 */
export function toggleStageCompletion(completedStageIds = [], stageId) {
  const exists = completedStageIds.includes(stageId);
  if (exists) {
    return completedStageIds.filter((id) => id !== stageId);
  }
  return [...completedStageIds, stageId];
}

/**
 * Computes document checklist readiness.
 */
export function computeDocumentProgress(checkedDocumentIds = [], docs = DOCUMENT_CATEGORIES) {
  const checkedSet = new Set(checkedDocumentIds);
  const completed = docs.filter((d) => checkedSet.has(d.id)).length;
  const total = docs.length;
  return {
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

/**
 * Accessible search and multi-facet filtering across generic catalog arrays.
 */
export function filterItems(items = [], query = '', predicates = {}) {
  const q = String(query ?? '').trim().toLowerCase();
  return items.filter((item) => {
    for (const [key, expected] of Object.entries(predicates)) {
      if (!expected || expected === 'all') continue;
      if (key === 'flag') {
        const flags = Array.isArray(item.flags) ? item.flags : [];
        if (expected === 'issues' && flags.length === 0) return false;
        if (expected !== 'issues' && !flags.includes(expected)) return false;
      } else if (item[key] !== expected) {
        return false;
      }
    }
    if (!q) return true;
    const haystack = [
      item.title,
      item.name,
      item.summary,
      item.purpose,
      item.authorityTier,
      item.authority,
      item.examples,
      item.url,
      item.notes,
      item.jurisdiction,
      item.overallStatus,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Separates follow-up log entries strictly into official data, resident observations,
 * and private notes so the UI and exports never conflate them.
 */
export function partitionRecordsByClass(caseRecord = {}) {
  const followUps = Array.isArray(caseRecord.followUps) ? caseRecord.followUps : [];
  const observations = Array.isArray(caseRecord.observations) ? caseRecord.observations : [];
  const privateNotes = Array.isArray(caseRecord.privateNotes) ? caseRecord.privateNotes : [];

  return {
    official: followUps.filter((item) => item.recordClass === 'official'),
    observations: [
      ...followUps.filter((item) => item.recordClass === 'observation'),
      ...observations.map((o) => ({
        id: o.id,
        date: o.date,
        authority: 'Resident observation',
        summary: o.text,
        recordClass: 'observation',
      })),
    ],
    privateNotes: privateNotes.map((n) => ({
      id: n.id,
      date: n.date,
      authority: 'Private note (local only)',
      summary: n.text,
      recordClass: 'private_note',
    })),
  };
}

/**
 * Builds a neutral, printable/exportable plain-text checklist and enquiry brief.
 * Reference IDs are masked by default and private notes are excluded by default.
 */
export function buildExportText({
  caseRecord = {},
  jurisdictionConfig = JURISDICTIONS.national,
  sources = [],
  includeUnmaskedRef = false,
  includePrivateNotes = false,
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const rawRef = String(caseRecord.rawReference ?? '').trim();
  const displayRef = includeUnmaskedRef
    ? redactSensitiveText(rawRef || 'REF-UNSPECIFIED').text
    : maskCaseReference(rawRef);

  const stageSummary = computeStageStatuses(caseRecord.completedStageIds || []);
  const docProgress = computeDocumentProgress(caseRecord.checkedDocumentIds || []);
  const partitioned = partitionRecordsByClass(caseRecord);

  const lines = [
    'DISTRICT PUBLIC LEGAL AID — INTAKE READINESS & REFERRAL CONTINUITY BRIEF',
    `Generated: ${referenceDate} | Guidance version: ${jurisdictionConfig.guidanceVersion} (effective ${jurisdictionConfig.effectiveDate})`,
    '',
    NON_DETERMINATION_NOTICE,
    '',
    '--- CASE METADATA ---',
    `Title: ${redactSensitiveText(caseRecord.title || 'Untitled intake draft').text}`,
    `Jurisdiction: ${jurisdictionConfig.name}`,
    `Reference (${includeUnmaskedRef ? 'Redacted user label' : 'Masked by default'}): ${displayRef}`,
    `Matter Category: ${redactSensitiveText(caseRecord.matterCategory || 'Not specified').text}`,
    `Responsible Office Label: ${redactSensitiveText(caseRecord.authorityLabel || 'Verify with DLSA').text}`,
    `Latest Notice Date: ${caseRecord.noticeDate || 'Not confirmed — verify directly'}`,
    `Missing Pages Flagged: ${caseRecord.missingPages ? 'Yes (request complete copy from issuing office)' : 'No'}`,
    `Readiness Progress: ${stageSummary.completed}/${stageSummary.total} stages (${stageSummary.percent}%), ${docProgress.completed}/${docProgress.total} document categories (${docProgress.percent}%)`,
    '',
    '--- [OFFICIAL RECORD / CITED DATA — verify directly with issuing authority] ---',
    `Notice Summary: ${redactSensitiveText(caseRecord.officialRecordSummary || 'No official notice summary recorded.').text}`,
  ];

  if (partitioned.official.length === 0) {
    lines.push('Official log entries: None recorded.');
  } else {
    for (const item of partitioned.official) {
      lines.push(`- [${item.date || 'date unset'}] ${redactSensitiveText(item.authority || 'Authority').text}: ${redactSensitiveText(item.summary).text}`);
    }
  }

  lines.push('', '--- [RESIDENT OBSERVATIONS — unverified; not official findings] ---');
  if (partitioned.observations.length === 0) {
    lines.push('None recorded.');
  } else {
    for (const item of partitioned.observations) {
      lines.push(`- [${item.date || 'date unset'}] ${redactSensitiveText(item.summary).text}`);
    }
  }

  lines.push('', '--- [PRIVATE NOTES] ---');
  if (!includePrivateNotes) {
    lines.push('Excluded by default from this export. Review privately in the browser workspace.');
  } else if (partitioned.privateNotes.length === 0) {
    lines.push('None recorded.');
  } else {
    for (const item of partitioned.privateNotes) {
      lines.push(`- [${item.date || 'date unset'}] ${redactSensitiveText(item.summary).text}`);
    }
  }

  lines.push('', '--- WORKFLOW CHECKLIST ---');
  for (const st of stageSummary.stages) {
    const marker = st.isCompleted ? '[x]' : '[ ]';
    const depNote =
      !st.isCompleted && st.unmetDependencyTitles.length > 0
        ? ` (depends on: ${st.unmetDependencyTitles.join('; ')})`
        : '';
    lines.push(`${marker} ${st.order}. ${st.title} — ${st.authorityTier}${depNote}`);
  }

  lines.push('', '--- CITED SOURCES & VERIFICATION STATUS ---');
  for (const src of sources) {
    const flagStr = src.flags?.length ? ` [FLAGS: ${src.flags.join(', ').toUpperCase()}]` : ' [VERIFIED]';
    lines.push(
      `- ${src.title || '(Untitled source)'}${flagStr} | ${src.url || 'URL missing'} | Jurisdiction: ${src.jurisdiction || 'missing'} | Effective: ${src.effectiveDate || 'missing'} | Last verified: ${src.lastVerifiedDate || 'missing'}`,
    );
  }

  lines.push('', 'Note: This document does not constitute legal advice or an official filing. Confirm all rules, income limits, dates, and contacts directly with the competent authority.');
  return lines.join('\n');
}

/**
 * Builds a structured JSON-serializable export object respecting masking and private-note exclusion.
 */
export function buildExportPayload(options = {}) {
  const {
    caseRecord = {},
    jurisdictionConfig = JURISDICTIONS.national,
    sources = [],
    includeUnmaskedRef = false,
    includePrivateNotes = false,
    referenceDate = CATALOG_REFERENCE_DATE,
  } = options;

  const rawRef = String(caseRecord.rawReference ?? '').trim();
  const displayRef = includeUnmaskedRef
    ? redactSensitiveText(rawRef || 'REF-UNSPECIFIED').text
    : maskCaseReference(rawRef);
  const partitioned = partitionRecordsByClass(caseRecord);

  return {
    schema: 'civic-legal-aid-intake-export/v1',
    generatedDate: referenceDate,
    disclaimer: NON_DETERMINATION_NOTICE,
    jurisdiction: {
      id: jurisdictionConfig.id,
      name: jurisdictionConfig.name,
      guidanceVersion: jurisdictionConfig.guidanceVersion,
      effectiveDate: jurisdictionConfig.effectiveDate,
      lastVerifiedDate: jurisdictionConfig.lastVerifiedDate,
    },
    caseSummary: {
      title: redactSensitiveText(caseRecord.title || 'Untitled intake draft').text,
      reference: displayRef,
      referenceMasked: !includeUnmaskedRef,
      matterCategory: redactSensitiveText(caseRecord.matterCategory || 'Not specified').text,
      noticeDate: caseRecord.noticeDate || null,
      missingPages: Boolean(caseRecord.missingPages),
    },
    officialData: {
      noticeSummary: redactSensitiveText(caseRecord.officialRecordSummary || '').text,
      log: partitioned.official.map((i) => ({
        date: i.date || null,
        authority: redactSensitiveText(i.authority || '').text,
        summary: redactSensitiveText(i.summary || '').text,
      })),
    },
    residentObservationsUnverified: partitioned.observations.map((i) => ({
      date: i.date || null,
      summary: redactSensitiveText(i.summary || '').text,
    })),
    privateNotesIncluded: includePrivateNotes,
    privateNotes: includePrivateNotes
      ? partitioned.privateNotes.map((i) => ({
          date: i.date || null,
          summary: redactSensitiveText(i.summary || '').text,
        }))
      : [],
    completedStageIds: caseRecord.completedStageIds || [],
    checkedDocumentIds: caseRecord.checkedDocumentIds || [],
    sources: sources.map((s) => ({
      title: s.title,
      url: s.url || null,
      jurisdiction: s.jurisdiction || null,
      version: s.version || null,
      effectiveDate: s.effectiveDate || null,
      lastVerifiedDate: s.lastVerifiedDate || null,
      overallStatus: s.overallStatus,
      flags: s.flags || [],
    })),
  };
}
