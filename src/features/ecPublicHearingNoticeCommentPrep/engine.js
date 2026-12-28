import {
  COMMENT_TOPIC_LABELS,
  DOCUMENT_CHECKLIST,
  FRESHNESS_THRESHOLDS,
  LOCAL_BODY_INFO,
  OFFICIAL_SOURCES,
  PROJECT_CATEGORY_INFO,
  REFERENCE_DATE,
  STATE_PROFILES,
} from './catalog.js';
import {
  maskReferenceCode,
  neutralizeCsvCell,
  redactEcSensitiveText,
} from './privacy.js';
import { isValidIsoDate } from './schema.js';

function parseUtcMidnight(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Computes UTC day difference (toDate - fromDate). Returns null if either date is invalid.
 */
export function daysBetweenUtc(fromDate, toDate = REFERENCE_DATE) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const ms = parseUtcMidnight(toDate) - parseUtcMidnight(fromDate);
  return Math.round(ms / 86400000);
}

/**
 * Evaluates source freshness tier strictly via UTC date math.
 */
export function evaluateFreshness(lastVerifiedDate, referenceDate = REFERENCE_DATE) {
  if (!lastVerifiedDate || !isValidIsoDate(lastVerifiedDate)) {
    return {
      status: 'unknown',
      label: 'Unverified date',
      daysOld: null,
      tone: 'warning',
    };
  }
  const age = daysBetweenUtc(lastVerifiedDate, referenceDate);
  if (age === null || age < 0) {
    return {
      status: 'unknown',
      label: 'Check verification date',
      daysOld: age,
      tone: 'warning',
    };
  }
  if (age <= FRESHNESS_THRESHOLDS.freshMaxDays) {
    return {
      status: 'fresh',
      label: `Fresh (${age}d ago)`,
      daysOld: age,
      tone: 'success',
    };
  }
  if (age <= FRESHNESS_THRESHOLDS.agingMaxDays) {
    return {
      status: 'aging',
      label: `Aging (${age}d ago)`,
      daysOld: age,
      tone: 'warning',
    };
  }
  return {
    status: 'stale',
    label: `Stale (${age}d ago)`,
    daysOld: age,
    tone: 'danger',
  };
}

/**
 * Summarizes freshness and data-quality counts across verified official sources only.
 */
export function getCatalogHealth(sources = OFFICIAL_SOURCES, referenceDate = REFERENCE_DATE) {
  const counts = {
    total: sources.length,
    fresh: 0,
    aging: 0,
    stale: 0,
    unknown: 0,
  };
  for (const src of sources) {
    const f = evaluateFreshness(src.lastVerifiedDate, referenceDate);
    counts[f.status] += 1;
  }
  return counts;
}

/**
 * Resolves the 4-tier authority chain (Central, State/UT, District, Local Body)
 * based on user-selected State/UT, local-body type, and EIA project category.
 */
export function resolveAuthorityRoute({
  stateId = 'maharashtra',
  localBodyType = 'gram_panchayat',
  projectCategory = 'unknown',
} = {}) {
  const state = STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES.find((s) => s.id === 'unlisted');
  const localBody = LOCAL_BODY_INFO.find((b) => b.id === localBodyType) || LOCAL_BODY_INFO[0];
  const category = PROJECT_CATEGORY_INFO.find((c) => c.id === projectCategory) || PROJECT_CATEGORY_INFO[3];

  const byId = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
  const spcbSource = state.spcbSourceId ? byId.get(state.spcbSourceId) || null : null;
  const rtiSource = state.rtiSourceId ? byId.get(state.rtiSourceId) || null : byId.get('src-rtionline-central');
  const pariveshSource = byId.get('src-parivesh-portal');
  const eiaSource = byId.get('src-moefcc-eia-2006');
  const localSource =
    localBody.id === 'scheduled_pesa' ? byId.get('src-tribal-pesa') : byId.get('src-panchayat-portal');

  const isUnlistedState = state.id === 'unlisted';

  const decisionNotes = [];
  if (category.id === 'cat_b2') {
    decisionNotes.push(
      'Public hearings are often not required for Category B2 proposals, but verify the official screening decision and any amendments before concluding consultation does not apply.'
    );
  } else if (category.id === 'unknown') {
    decisionNotes.push(
      'Project category is not yet confirmed. Look up the ToR or proposal listing on PARIVESH to verify whether EAC (Central) or SEAC/SEIAA (State) handles appraisal.'
    );
  }
  if (localBody.id === 'scheduled_pesa') {
    decisionNotes.push(
      'Fifth Schedule / PESA areas may carry separate Gram Sabha consultation or consent obligations in addition to the EIA public hearing.'
    );
  }
  if (isUnlistedState) {
    decisionNotes.push(
      'This state/UT does not yet have a pre-indexed PCB link here. Verify the official State PCB/PCC portal and District Collectorate directly instead of relying on third-party mirrors.'
    );
  }

  return {
    state,
    localBody,
    category,
    isUnlistedState,
    decisionNotes,
    tiers: [
      {
        tier: 'central',
        heading: 'Central Level',
        authority:
          category.id === 'cat_a'
            ? 'MoEFCC — Impact Assessment Division & EAC (Primary Appraisal)'
            : 'MoEFCC & PARIVESH (Framework, Portal & Standards)',
        role:
          category.id === 'cat_a'
            ? 'Screens/appraises Category A proposals, issues ToR, reviews public hearing minutes, and grants/refuses EC.'
            : 'Maintains the EIA Notification 2006 framework, PARIVESH portal, and national standards (CPCB).',
        geography: 'All India',
        source: category.id === 'cat_a' ? eiaSource : pariveshSource,
      },
      {
        tier: 'state',
        heading: 'State / UT Level',
        authority: `${state.spcbName} · ${state.seiaaLabel}`,
        role:
          'SPCB/UT PCC normally publishes the hearing notice, accepts written comments, coordinates logistics, and forwards minutes. SEIAA/SEAC appraises Category B proposals.',
        geography: state.name,
        source: spcbSource,
        missingLinkNote: isUnlistedState
          ? 'Unlisted State/UT: verify your State PCB/UT PCC URL directly on official government directories.'
          : null,
      },
      {
        tier: 'district',
        heading: 'District Level',
        authority: 'District Magistrate / District Collector (or nominee not below ADM rank)',
        role: state.districtChairNote,
        geography: `Project District, ${state.name}`,
        source: eiaSource,
      },
      {
        tier: 'local_body',
        heading: 'Local Body Level',
        authority: localBody.label,
        role: `${localBody.noticeDisplay} ${localBody.localRole}`,
        geography: `Affected Village / Ward, ${state.name}`,
        source: localSource,
      },
    ],
    rtiSource,
  };
}

/**
 * Neutral self-check for a public hearing notice (never makes a legal determination).
 */
export function evaluateNoticeReadiness({
  noticeDate = '',
  hearingDate = '',
  hasCorrigendum = 'unknown',
  hasLocalSummary = 'unknown',
  hasVenueAndChannel = 'unknown',
  hasDraftEiaAccess = 'unknown',
} = {}) {
  const flags = [];
  const windowDays =
    isValidIsoDate(noticeDate) && isValidIsoDate(hearingDate)
      ? daysBetweenUtc(noticeDate, hearingDate)
      : null;

  if (windowDays !== null) {
    if (windowDays < 0) {
      flags.push({
        tone: 'danger',
        text: `Entered hearing date is ${Math.abs(windowDays)} day(s) before the notice date. Double-check dates or look for a corrigendum.`,
      });
    } else if (windowDays < 30) {
      flags.push({
        tone: 'warning',
        text: `Notice-to-hearing span is ${windowDays} day(s). Appendix IV generally provides a 30-day notice period—confirm the official publication date, any corrigendum, or applicable rules before raising a procedural concern.`,
      });
    } else {
      flags.push({
        tone: 'success',
        text: `Entered notice-to-hearing span is ${windowDays} day(s). Confirm that documents were actually accessible across the full period.`,
      });
    }
  } else if (noticeDate || hearingDate) {
    flags.push({
      tone: 'warning',
      text: 'Enter both notice and hearing dates in valid YYYY-MM-DD format to calculate the notice span.',
    });
  } else {
    flags.push({
      tone: 'neutral',
      text: 'Notice and hearing dates are not entered yet (shown as unknown rather than assumed).',
    });
  }

  if (hasCorrigendum === 'yes') {
    flags.push({
      tone: 'warning',
      text: 'A corrigendum exists: read every version in chronological order to confirm the latest date, venue, and comment deadline.',
    });
  } else if (hasCorrigendum === 'unknown') {
    flags.push({
      tone: 'neutral',
      text: 'Corrigendum status is unverified—check the SPCB/PCC portal and local newspaper before attending.',
    });
  }

  if (hasLocalSummary === 'no') {
    flags.push({
      tone: 'warning',
      text: 'Local-language Executive Summary appears missing. Note this factually in writing and request it from SPCB/PCC or the District Collectorate.',
    });
  } else if (hasLocalSummary === 'unknown') {
    flags.push({
      tone: 'neutral',
      text: 'Local-language Executive Summary availability is not yet checked.',
    });
  }

  if (hasVenueAndChannel === 'no') {
    flags.push({
      tone: 'warning',
      text: 'Venue or written comment address/email appears missing or unclear—confirm directly with the SPCB/PCC regional office.',
    });
  }

  if (hasDraftEiaAccess === 'no') {
    flags.push({
      tone: 'warning',
      text: 'Draft EIA access issue reported—note broken URLs or unavailable office copies with dates for your comment or RTI request.',
    });
  }

  return {
    windowDays,
    flags,
    disclaimer:
      'Informational self-check only. This calculator does not determine legal validity or statutory non-compliance.',
  };
}

/**
 * Filters official sources by tier, freshness, and plain-text query.
 */
export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  { tier = 'all', freshness = 'all', query = '' } = {},
  referenceDate = REFERENCE_DATE
) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return sources.filter((src) => {
    if (tier !== 'all' && src.tier !== tier) return false;
    if (freshness !== 'all') {
      const f = evaluateFreshness(src.lastVerifiedDate, referenceDate);
      if (f.status !== freshness) return false;
    }
    if (q) {
      const haystack = `${src.title} ${src.authority} ${src.geography} ${src.ruleVersion} ${src.summary}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filters checklist items relevant to the selected preparation track.
 */
export function getChecklistForTrack(trackId = 'written_comment') {
  if (trackId === 'all') return [...DOCUMENT_CHECKLIST];
  return DOCUMENT_CHECKLIST.filter((item) => item.tracks.includes(trackId));
}

/**
 * Builds a clean, privacy-safe plain-text public comment draft for local review/copying.
 */
export function buildFormattedCommentDraft({
  stateId = 'maharashtra',
  topic = 'water',
  submissionMode = 'individual_minimized',
  documentRef = '',
  pageOrSection = '',
  proposalRef = '',
  concern = '',
  question = '',
  evidenceNote = '',
} = {}) {
  const state = STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES[STATE_PROFILES.length - 1];
  const topicLabel = COMMENT_TOPIC_LABELS[topic] || topic;
  const maskedRef = maskReferenceCode(proposalRef);
  const lines = [
    '[Draft Prepared Locally via Civic Help Setu — Verify Authority Address Before Sending]',
    `To: The Member Secretary / Regional Officer, ${state.spcbName} (Copy: District Magistrate / Public Hearing Panel)`,
    `Submission Framing: ${submissionMode === 'collective' ? 'Collective / Community Group Representation (reduces individual exposure)' : 'Minimized Individual Representation (avoid unnecessary personal IDs)'}`,
    `Subject: Written Public Consultation Comment — ${topicLabel}`,
  ];
  if (maskedRef) {
    lines.push(`Proposal / Notice Ref (masked locally): ${maskedRef} (insert full official ref only on your final copy if required)`);
  }
  lines.push('');
  lines.push(`Referenced Document: ${redactEcSensitiveText(documentRef, { max: 200, multiline: false })}`);
  lines.push(`Page / Section / Annexure: ${redactEcSensitiveText(pageOrSection, { max: 80, multiline: false })}`);
  lines.push('');
  lines.push('Factual Concern:');
  lines.push(redactEcSensitiveText(concern, { max: 1200, multiline: true }));
  if (question && question.trim()) {
    lines.push('');
    lines.push('Clarifying Question Requested for Public Hearing Minutes:');
    lines.push(redactEcSensitiveText(question, { max: 800, multiline: true }));
  }
  if (evidenceNote && evidenceNote.trim()) {
    lines.push('');
    lines.push(`Public-Interest Evidence Note: ${redactEcSensitiveText(evidenceNote, { max: 600, multiline: true })}`);
  }
  lines.push('');
  lines.push('Note: Request that this written comment and the response be recorded in the Public Hearing proceedings/minutes, and keep a dated acknowledgement receipt.');
  return lines.join('\n');
}

/**
 * Generates a formula-safe CSV checklist export (CWE-1236 protected).
 */
export function buildChecklistCsv(items = DOCUMENT_CHECKLIST, checkedIds = []) {
  const checkedSet = new Set(checkedIds);
  const header = ['Checklist ID', 'Status', 'Document Item', 'Purpose'].map(neutralizeCsvCell).join(',');
  const rows = items.map((item) =>
    [
      item.id,
      checkedSet.has(item.id) ? 'Checked' : 'Pending',
      item.label,
      item.why,
    ]
      .map(neutralizeCsvCell)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

/**
 * Generates a redacted plain-text summary suitable for local saving or printing.
 */
export function buildPrintableSummary({ route, checkedDocIds = [], commentDrafts = [] } = {}) {
  const lines = [
    'Civic Help Setu — Environmental Clearance Public Hearing Preparation Summary',
    'Notice: Information and navigation aid only. Not a government filing or legal determination.',
    `Jurisdiction: ${route?.state?.name || 'Unlisted'} | Local Body: ${route?.localBody?.label || 'Unspecified'} | Category: ${route?.category?.label || 'Unknown'}`,
    '',
    'Authority Chain:',
  ];
  for (const tier of route?.tiers || []) {
    lines.push(`- ${tier.heading}: ${tier.authority}`);
    if (tier.source?.sourceUrl) lines.push(`  Official link: ${tier.source.sourceUrl} (verified: ${tier.source.lastVerifiedDate || 'unknown'})`);
  }
  lines.push('');
  lines.push(`Checklist Completed: ${checkedDocIds.length} / ${DOCUMENT_CHECKLIST.length}`);
  lines.push(`Local Comment Drafts (redacted): ${commentDrafts.length}`);
  for (const draft of commentDrafts.slice(0, 5)) {
    lines.push(`- [${draft.topic}] ${redactEcSensitiveText(draft.documentRef, { max: 120, multiline: false })} (${draft.pageOrSection}): ${redactEcSensitiveText(draft.concern, { max: 180, multiline: false })}`);
  }
  return lines.join('\n');
}
