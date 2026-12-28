/**
 * @file engine.js
 * @description Pure deterministic logic for the Municipal ABC Programme
 * Transparency Navigator (#7328): 180-day freshness evaluation, four-tier
 * jurisdiction routing, safety redirects, adaptive evidence checklists,
 * non-binding follow-up milestones, source filtering & health summary,
 * privacy checks, redacted exports, and local correction report drafts.
 */

import {
  AUTHORITY_TIERS,
  CONCERN_CATEGORIES,
  EVIDENCE_CHECKLIST_ITEMS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PATHWAY_OPTIONS,
} from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactNavigatorText,
  safeExportCell,
  safeHttpUrl,
} from './privacy.js';
import { isValidIsoDate, validateCorrectionReport } from './schema.js';

const MS_PER_DAY = 86_400_000;

function parseUtcDate(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

export function daysSinceDate(isoDate, referenceDate = GUIDE_META.referenceDate) {
  const from = parseUtcDate(isoDate);
  const to = parseUtcDate(referenceDate);
  if (!from || !to) return null;
  return Math.floor((to.getTime() - from.getTime()) / MS_PER_DAY);
}

export function evaluateSourceStatus(
  record,
  referenceDate = GUIDE_META.referenceDate,
  staleThresholdDays = GUIDE_META.staleThresholdDays
) {
  if (!record || typeof record !== 'object') {
    return { status: 'unavailable', badge: '[UNAVAILABLE]', ageDays: null, isStale: true };
  }

  const ageDays = daysSinceDate(record.lastVerifiedAt, referenceDate);
  const declared = record.freshnessState || 'incomplete';
  const isStale = ageDays === null || ageDays > staleThresholdDays;

  let status = declared;
  if (declared === 'verified' && isStale) {
    status = 'outdated';
  }

  const badgeMap = new Map([
    ['verified', '[VERIFIED]'],
    ['outdated', '[OUTDATED]'],
    ['conflicting', '[CONFLICT]'],
    ['incomplete', '[INCOMPLETE]'],
    ['unavailable', '[UNAVAILABLE]'],
  ]);

  return {
    status,
    badge: badgeMap.get(status) || '[INCOMPLETE]',
    ageDays,
    isStale: status === 'outdated' || isStale,
  };
}

export function resolveAbcRouting({
  jurisdictionId = 'national_central',
  tierId = 'local_body',
  pathwayId = 'verify_authorised_programme',
  concernId = 'missed_coverage',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) || JURISDICTION_PROFILES[0];
  const tier = AUTHORITY_TIERS.find((t) => t.id === tierId) || AUTHORITY_TIERS[3];
  const pathway = PATHWAY_OPTIONS.find((p) => p.id === pathwayId) || PATHWAY_OPTIONS[0];
  const concern = CONCERN_CATEGORIES.find((c) => c.id === concernId) || CONCERN_CATEGORIES[0];

  const primarySource =
    OFFICIAL_SOURCES.find((s) => s.id === jurisdiction.sourceId) || OFFICIAL_SOURCES[0];
  const concernSource =
    OFFICIAL_SOURCES.find((s) => s.id === concern.recommendedSourceId) || OFFICIAL_SOURCES[0];

  const freshness = evaluateSourceStatus(
    {
      freshnessState: jurisdiction.freshnessState,
      lastVerifiedAt: jurisdiction.lastVerifiedAt,
    },
    referenceDate
  );

  const cautions = [];
  if (freshness.status === 'outdated') {
    cautions.push(
      `[OUTDATED] ${jurisdiction.name} reference was last verified on ${jurisdiction.lastVerifiedAt} (> ${GUIDE_META.staleThresholdDays} days old). Re-verify directly on the official portal.`
    );
  }
  if (freshness.status === 'conflicting') {
    cautions.push(
      `[CONFLICT] ${jurisdiction.name} state advisories and individual municipal notices may differ. Request written clarification citing the latest notice date.`
    );
  }
  if (freshness.status === 'incomplete') {
    cautions.push(
      `[INCOMPLETE] State-specific ABC portal details are not loaded for ${jurisdiction.name}. No local fees, timelines, or helplines are invented.`
    );
  }
  if (concern.requiresUrgentSafetyRedirect) {
    cautions.push(concern.riskNote);
  }
  if (tier.id !== pathway.primaryTier && pathway.id === 'report_service_gap') {
    cautions.push(
      `Tip: For routine municipal service gaps, start with the Local Body / Municipality Veterinary Cell before escalating to ${tier.shortLabel}.`
    );
  }

  return {
    jurisdiction,
    tier,
    pathway,
    concern,
    primarySource,
    concernSource,
    freshness,
    cautions,
    noLiveIntegration: true,
    isUrgentRedirect: concern.requiresUrgentSafetyRedirect,
    provenance: {
      authority: jurisdiction.authority,
      sourceUrl: safeHttpUrl(jurisdiction.portalUrl),
      secondaryPortalUrl: safeHttpUrl(jurisdiction.secondaryPortalUrl),
      lastVerifiedAt: jurisdiction.lastVerifiedAt,
      geography: jurisdiction.name,
      ruleVersion: jurisdiction.ruleVersion,
      status: freshness.status,
      badge: freshness.badge,
    },
  };
}

export function buildEvidenceChecklist(pathwayId = 'verify_authorised_programme', concernId = '') {
  const validPathway = PATHWAY_OPTIONS.some((p) => p.id === pathwayId)
    ? pathwayId
    : 'verify_authorised_programme';

  const base = EVIDENCE_CHECKLIST_ITEMS.filter((item) => item.pathways.includes(validPathway));

  if (concernId === 'bite_or_rabies_exposure') {
    return [
      {
        id: 'chk-medical-first',
        pathways: [validPathway],
        title: 'Separate medical care from ABC compliance reporting',
        detail:
          'Seek immediate clinical evaluation for any human bite or scratch (this navigator does NOT provide medical advice). File ABC service-gap feedback only after addressing human health.',
        required: true,
        sourceUrl: 'https://ncdc.mohfw.gov.in/',
      },
      ...base,
    ];
  }

  if (concernId === 'unrecognised_operator') {
    return [
      ...base,
      {
        id: 'chk-operator-order',
        pathways: [validPathway],
        title: 'Note public vehicle/agency board label (no private faces or plates in public logs)',
        detail: 'Ask the municipal veterinary cell in writing to confirm whether the agency holds a valid work order and AWBI Project Recognition.',
        required: false,
        sourceUrl: 'https://awbi.gov.in/',
      },
    ];
  }

  return base;
}

export function estimateFollowUpMilestones(filingDateIso) {
  if (!filingDateIso || !String(filingDateIso).trim()) {
    return { status: 'empty', items: [], note: 'Enter an optional filing date (YYYY-MM-DD) to generate non-binding follow-up prompts.' };
  }
  const baseDate = parseUtcDate(String(filingDateIso).trim());
  if (!baseDate) {
    return {
      status: 'invalid',
      items: [],
      error: 'Please enter a valid calendar date in YYYY-MM-DD format.',
    };
  }

  const addDays = (days) => formatUtcDate(new Date(baseDate.getTime() + days * MS_PER_DAY));
  return {
    status: 'ready',
    nonBinding: true,
    note: 'Non-binding planning prompts only — actual acknowledgement and action timelines are set strictly by your municipality’s official citizen charter.',
    items: [
      {
        id: 'ms-ack',
        targetDate: addDays(7),
        offsetLabel: '+7 days (prompt)',
        title: 'Check written acknowledgement & ward desk reference',
        detail: 'Verify your municipal grievance cell issued an acknowledgement status without sharing personal IDs publicly.',
      },
      {
        id: 'ms-supervisor',
        targetDate: addDays(15),
        offsetLabel: '+15 days (prompt)',
        title: 'Follow up with municipal veterinary officer / ABC Monitoring Committee',
        detail: 'Request written update on whether the authorised team or notice review is scheduled.',
      },
      {
        id: 'ms-escalation',
        targetDate: addDays(30),
        offsetLabel: '+30 days (prompt)',
        title: 'Evaluate escalation to District SPCA / State AWB / AWBI',
        detail: 'If unresolved or notices remain conflicting/outdated, escalate using redacted filing dates and official rule citations.',
      },
    ],
  };
}

export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  { tier = 'all', freshness = 'all', query = '', includeDemo = true, referenceDate = GUIDE_META.referenceDate } = {}
) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return sources
    .filter((item) => (includeDemo ? true : item.dataKind !== 'illustrative_demo'))
    .map((item) => ({
      ...item,
      evaluated: evaluateSourceStatus(item, referenceDate),
    }))
    .filter((item) => (tier === 'all' ? true : item.tier === tier))
    .filter((item) => (freshness === 'all' ? true : item.evaluated.status === freshness))
    .filter((item) => {
      if (!normalizedQuery) return true;
      const haystack = `${item.title} ${item.authority} ${item.geography} ${item.ruleVersion} ${item.note}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
}

export function summarizeSourceHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = GUIDE_META.referenceDate
) {
  const counts = {
    total: sources.length,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
    illustrativeDemo: 0,
  };

  for (const item of sources) {
    if (item.dataKind === 'illustrative_demo') {
      counts.illustrativeDemo += 1;
    }
    const { status } = evaluateSourceStatus(item, referenceDate);
    if (status === 'verified') counts.verified += 1;
    else if (status === 'outdated') counts.outdated += 1;
    else if (status === 'conflicting') counts.conflicting += 1;
    else if (status === 'incomplete') counts.incomplete += 1;
    else if (status === 'unavailable') counts.unavailable += 1;
  }

  return counts;
}

export function validateDraftPrivacy(fields = {}) {
  const hits = [];
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const result = detectSensitiveData(value);
    if (result.hasSensitive) {
      hits.push({ field: key, categories: result.categories });
    }
  }
  return { hasSensitive: hits.length > 0, hits };
}

export function buildExportJson({
  routing,
  checkedIds = [],
  checklist = [],
  notes = '',
  authorityNote = '',
  filingDate = '',
}) {
  const { draft, redactedFields } = redactDraftObject({
    notes,
    authorityNote,
    filingDate,
  });

  const payload = {
    guide: GUIDE_META.title,
    issueNumber: GUIDE_META.issueNumber,
    disclaimer: GUIDE_META.disclaimer,
    safetyNotice: GUIDE_META.safetyNotice,
    noLiveIntegration: true,
    exportedAt: GUIDE_META.referenceDate,
    redactedFields,
    jurisdiction: {
      id: routing.jurisdiction.id,
      name: routing.jurisdiction.name,
      authority: routing.jurisdiction.authority,
      officialPortal: routing.provenance.sourceUrl,
      lastVerifiedAt: routing.provenance.lastVerifiedAt,
      statusBadge: routing.provenance.badge,
      ruleVersion: routing.provenance.ruleVersion,
    },
    pathway: routing.pathway.label,
    tier: routing.tier.label,
    concern: routing.concern.label,
    localAuthorityNote: draft.authorityNote || '',
    notes: draft.notes || '',
    filingDate: draft.filingDate || '',
    checklistSummary: checklist.map((item) => ({
      id: item.id,
      title: item.title,
      checked: checkedIds.includes(item.id),
    })),
  };

  return JSON.stringify(payload, null, 2);
}

export function buildExportText({
  routing,
  checkedIds = [],
  checklist = [],
  notes = '',
  authorityNote = '',
  filingDate = '',
}) {
  const safeNotes = redactNavigatorText(notes);
  const safeAuthority = redactNavigatorText(authorityNote);
  const lines = [
    GUIDE_META.title,
    `Reference Date: ${GUIDE_META.referenceDate}`,
    `DISCLAIMER: ${GUIDE_META.disclaimer}`,
    `SAFETY: ${GUIDE_META.safetyNotice}`,
    '',
    `Jurisdiction: ${routing.jurisdiction.name} ${routing.provenance.badge}`,
    `Authority: ${routing.jurisdiction.authority}`,
    `Official Portal: ${routing.provenance.sourceUrl}`,
    `Last Verified: ${routing.provenance.lastVerifiedAt}`,
    `Pathway: ${routing.pathway.label}`,
    `Authority Tier: ${routing.tier.label}`,
    `Concern: ${routing.concern.label}`,
    safeAuthority ? `Local Body Note: ${safeExportCell(safeAuthority)}` : 'Local Body Note: (not provided)',
    filingDate ? `Filing Date (non-binding tracking): ${safeExportCell(filingDate)}` : 'Filing Date: (not provided)',
    '',
    'Evidence Checklist:',
    ...checklist.map((item) => `[${checkedIds.includes(item.id) ? 'x' : ' '}] ${item.title}`),
    '',
    `Preparation Notes: ${safeNotes || '(none)'}`,
    '',
    'Note: Values are automatically redacted locally; nothing was uploaded.',
  ];
  return lines.join('\n');
}

export function buildCorrectionReportDraft(input = {}) {
  const validation = validateCorrectionReport(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, draft: null };
  }

  return {
    ok: true,
    errors: [],
    draft: {
      schemaVersion: '1.0',
      issueNumber: GUIDE_META.issueNumber,
      route: `/learn/${GUIDE_META.slug}`,
      submissionMode: 'local_unsent_draft',
      createdAt: GUIDE_META.referenceDate,
      issueType: validation.sanitized.issueType,
      geography: validation.sanitized.geography,
      officialSourceUrl: validation.sanitized.sourceUrl || null,
      summary: validation.sanitized.summary,
      reminder:
        'This draft stays in your browser and was NOT sent. Submit verified updates as a GitHub issue or pull request against catalog.js.',
    },
  };
}
