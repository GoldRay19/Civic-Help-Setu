/**
 * engine.js
 *
 * Pure domain logic for freshness checks, renewal-window math, advisory track
 * recommendation, dynamic document & accessibility checklists, origin/destination
 * portability authority resolution, milestone progress, filtering, and
 * segregated privacy-safe exports.
 */

import {
  ACCESSIBILITY_PREP_ITEMS,
  DOCUMENT_VARIANTS,
  ESCALATION_LADDER,
  JURISDICTION_PROFILES,
  NON_SUBMISSION_DISCLAIMER,
  PRIVACY_NOTICE,
  SERVICE_TRACKS,
  SNAPSHOT_DATE,
  SOURCE_CATALOG,
  STALE_AFTER_DAYS,
  STATUS_MILESTONES,
} from './catalog.js';
import { redactDraftForPersistence, sanitizeCsvCell, validateOfficialUrl } from './privacy.js';
import { isValidIsoDate } from './schemas.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function diffDaysIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const start = Date.parse(`${fromIso}T00:00:00Z`);
  const end = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((end - start) / MS_PER_DAY);
}

export function subtractMonthsIso(isoDate, months) {
  if (!isValidIsoDate(isoDate)) return null;
  const d = new Date(`${isoDate}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d.toISOString().slice(0, 10);
}

export function evaluateSourceFreshness(source, asOfDate = SNAPSHOT_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unverified',
      label: 'Unverified',
      badgeTone: 'neutral',
      ageDays: null,
      warning: 'Source record is missing or malformed.',
      needsVerification: true,
    };
  }

  const urlCheck = validateOfficialUrl(source.url);
  if (source.status === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      badgeTone: 'danger',
      ageDays: source.lastVerifiedAt ? diffDaysIso(source.lastVerifiedAt, asOfDate) : null,
      warning: 'Official source snapshot is marked unavailable. Use the central Swavlamban portal or written District CMO notice.',
      needsVerification: true,
      urlSafe: urlCheck.safe,
    };
  }
  if (source.status === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting',
      badgeTone: 'warn',
      ageDays: source.lastVerifiedAt ? diffDaysIso(source.lastVerifiedAt, asOfDate) : null,
      warning: 'Conflicting or evolving circulars noted. Cross-check latest gazette and state department notices before acting.',
      needsVerification: true,
      urlSafe: urlCheck.safe,
    };
  }
  if (source.status === 'superseded') {
    return {
      status: 'superseded',
      label: 'Superseded',
      badgeTone: 'neutral',
      ageDays: source.lastVerifiedAt ? diffDaysIso(source.lastVerifiedAt, asOfDate) : null,
      warning: 'This notice has been superseded by a newer official rule or circular.',
      needsVerification: true,
      urlSafe: urlCheck.safe,
    };
  }
  if (source.status === 'unverified' || !source.lastVerifiedAt || !isValidIsoDate(source.lastVerifiedAt)) {
    return {
      status: 'unverified',
      label: 'Unverified',
      badgeTone: 'neutral',
      ageDays: null,
      warning: 'No verification date recorded. Confirm directly with the notified District Medical Authority.',
      needsVerification: true,
      urlSafe: urlCheck.safe,
    };
  }

  const ageDays = diffDaysIso(source.lastVerifiedAt, asOfDate);
  if (ageDays !== null && ageDays < 0) {
    return {
      status: 'unverified',
      label: 'Future Date Check',
      badgeTone: 'warn',
      ageDays,
      warning: 'Verification date is ahead of the comparison date. Confirm source metadata.',
      needsVerification: true,
      urlSafe: urlCheck.safe,
    };
  }

  if (ageDays !== null && ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d old)`,
      badgeTone: 'warn',
      ageDays,
      warning: `Last verified over ${STALE_AFTER_DAYS} days ago. Re-verify on the live official portal before relying on local details.`,
      needsVerification: true,
      urlSafe: urlCheck.safe,
    };
  }

  return {
    status: 'current',
    label: 'Current',
    badgeTone: 'ok',
    ageDays,
    warning: urlCheck.official ? '' : 'External non-standard domain — verify authenticity.',
    needsVerification: !urlCheck.official,
    urlSafe: urlCheck.safe,
  };
}

export function summarizeCatalogFreshness(sources = SOURCE_CATALOG, asOfDate = SNAPSHOT_DATE) {
  const counts = {
    total: sources.length,
    current: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    unverified: 0,
    superseded: 0,
  };

  for (const source of sources) {
    const result = evaluateSourceFreshness(source, asOfDate);
    if (result.status in counts) counts[result.status] += 1;
    else counts.unverified += 1;
  }

  const attentionCount =
    counts.stale + counts.unavailable + counts.conflicting + counts.unverified + counts.superseded;

  return {
    ...counts,
    attentionCount,
    hasWarnings: attentionCount > 0,
    asOfDate,
  };
}

export function getJurisdictionProfile(stateCode, profiles = JURISDICTION_PROFILES) {
  const fallback = profiles.find((p) => p.stateCode === 'IN-NATIONAL') || profiles[0];
  if (!stateCode) {
    return { profile: fallback, usedFallback: true };
  }
  const match = profiles.find((p) => p.stateCode === stateCode);
  if (!match) {
    return { profile: fallback, usedFallback: true };
  }
  return { profile: match, usedFallback: stateCode !== match.stateCode };
}

export function getServiceTrack(trackId, tracks = SERVICE_TRACKS) {
  return tracks.find((t) => t.id === trackId) || tracks[0];
}

/**
 * Pure informational date calculation based on DEPwD's published 9-month
 * renewal window SOP for temporary disability certificates/UDID cards.
 * Never claims live portal status or legal validity.
 */
export function computeRenewalWindow({ certificateType, expiryDate, asOfDate = SNAPSHOT_DATE }) {
  if (certificateType === 'permanent') {
    return {
      status: 'permanent_no_renewal',
      heading: 'Permanent Certificate — Periodic Renewal Generally Not Required',
      detail:
        'Per DEPwD/RPwD guidelines, permanent certificates do not expire solely due to time. Only initiate reassessment or profile update if your condition changes, you relocate, or personal details need correction.',
      windowOpenDate: null,
      daysUntilExpiry: null,
    };
  }

  if (!expiryDate) {
    return {
      status: 'date_missing',
      heading: 'Add Optional Expiry Date to Estimate the 9-Month Window',
      detail:
        'If your temporary certificate lists a "Valid Upto" date, enter it to calculate when DEPwD’s 9-month advance renewal window typically opens. Do not upload the certificate scan here.',
      windowOpenDate: null,
      daysUntilExpiry: null,
    };
  }

  if (!isValidIsoDate(expiryDate)) {
    return {
      status: 'invalid_date',
      heading: 'Check Date Format (YYYY-MM-DD)',
      detail: 'The entered expiry date is not a valid calendar date.',
      windowOpenDate: null,
      daysUntilExpiry: null,
    };
  }

  const daysUntilExpiry = diffDaysIso(asOfDate, expiryDate);
  const windowOpenDate = subtractMonthsIso(expiryDate, 9);
  const daysUntilWindow = windowOpenDate ? diffDaysIso(asOfDate, windowOpenDate) : null;

  if (daysUntilExpiry !== null && daysUntilExpiry < 0) {
    return {
      status: 'expired',
      heading: `Listed Date Passed (${Math.abs(daysUntilExpiry)} days ago)`,
      detail:
        'Check your Swavlamban dashboard immediately for renewal instructions and carry any pending renewal slip when confirming continuity of linked schemes.',
      windowOpenDate,
      daysUntilExpiry,
    };
  }

  if (daysUntilWindow !== null && daysUntilWindow <= 0) {
    return {
      status: 'window_open',
      heading: `Renewal Window Open (${daysUntilExpiry} days remaining until listed expiry)`,
      detail: `Per DEPwD SOP, temporary renewal may be initiated up to 9 months before expiry (window opened around ${windowOpenDate}). Confirm exact portal availability on swavlambancard.gov.in.`,
      windowOpenDate,
      daysUntilExpiry,
    };
  }

  return {
    status: 'before_window',
    heading: `Before Typical 9-Month Window (${daysUntilExpiry} days until listed expiry)`,
    detail: `Informational estimate: the 9-month advance renewal window opens around ${windowOpenDate}. Verify current DEPwD SOP closer to that date.`,
    windowOpenDate,
    daysUntilExpiry,
  };
}

export function recommendServiceTrack(draft, asOfDate = SNAPSHOT_DATE) {
  const scores = [];
  const reasons = [];

  if (draft.relocating) {
    scores.push({ id: 'interstate_portability', priority: 100 });
    reasons.push(
      'You indicated permanent relocation across States/Districts — keep your existing UDID and update address/hospital mapping rather than creating a duplicate application.',
    );
  }
  if (draft.medicalChange || draft.guidelineReview) {
    scores.push({ id: 'reassessment', priority: 92 });
    reasons.push(
      'You indicated a change in condition/category or wish to check revised assessment guidelines (such as S.O. 6289(E)) with a notified Medical Board.',
    );
  }
  if (draft.hasLegacyCert) {
    scores.push({ id: 'legacy_to_udid', priority: 88 });
    reasons.push(
      'You hold a legacy paper certificate — onboarding it into the digital Swavlamban UDID system helps unify renewal and portability records.',
    );
  }
  if (draft.certificateType === 'temporary') {
    const windowInfo = computeRenewalWindow({
      certificateType: draft.certificateType,
      expiryDate: draft.expiryDate,
      asOfDate,
    });
    const urgent = windowInfo.status === 'expired' || windowInfo.status === 'window_open';
    scores.push({ id: 'temporary_renewal', priority: urgent ? 95 : 80 });
    reasons.push(
      urgent
        ? 'Your temporary certificate appears expired or inside the 9-month advance renewal window.'
        : 'Your certificate is marked temporary; plan renewal under the DEPwD 9-month advance window SOP.',
    );
  }
  if (draft.needsNameCorrection || (draft.needsAddressUpdate && !draft.relocating)) {
    scores.push({ id: 'udid_update', priority: 84 });
    reasons.push(
      'Demographic, spelling, photo, or local address mismatches should be resolved via profile update/correction rather than starting a new certificate.',
    );
  }

  if (scores.length === 0) {
    scores.push({ id: draft.selectedTrackId || 'udid_update', priority: 50 });
    reasons.push(
      'Permanent certificate with no relocation or reassessment trigger selected — review profile updates or confirm official rules as needed.',
    );
  }

  scores.sort((a, b) => b.priority - a.priority);
  const uniqueIds = Array.from(new Set(scores.map((s) => s.id)));
  const primaryId = uniqueIds[0];
  const secondaryIds = uniqueIds.slice(1);

  return {
    primaryTrack: getServiceTrack(primaryId),
    secondaryTracks: secondaryIds.map((id) => getServiceTrack(id)),
    reasons,
    advisoryNotice:
      'Advisory routing only — Civic Help Setu does not verify legal or medical eligibility.',
  };
}

export function resolveDocumentChecklist(draft, documents = DOCUMENT_VARIANTS) {
  const trackId = draft.selectedTrackId || 'temporary_renewal';
  const flags = {
    always: true,
    differentHospital: draft.originHospitalChoice === 'different' || Boolean(draft.relocating),
    needsAddressUpdate: Boolean(draft.needsAddressUpdate) || Boolean(draft.relocating),
    needsNameCorrection: Boolean(draft.needsNameCorrection),
    isMinor: Boolean(draft.isMinor),
    hasLegacyCert: Boolean(draft.hasLegacyCert),
    nonAadhaar: Boolean(draft.prefersNonAadhaar),
  };

  const matched = documents.filter((doc) => {
    if (!doc.tracks.includes(trackId)) return false;
    return doc.conditions.some((cond) => Boolean(flags[cond]));
  });

  const groupsMap = new Map();
  for (const doc of matched) {
    if (!groupsMap.has(doc.category)) groupsMap.set(doc.category, []);
    groupsMap.get(doc.category).push(doc);
  }

  const groups = Array.from(groupsMap.entries()).map(([category, items]) => ({
    category,
    items,
  }));

  const checkedSet = new Set(draft.checkedDocs || []);
  const completedCount = matched.filter((doc) => checkedSet.has(doc.id)).length;

  return {
    items: matched,
    groups,
    totalCount: matched.length,
    completedCount,
    completionPct: matched.length > 0 ? Math.round((completedCount / matched.length) * 100) : 0,
  };
}

export function resolveAccessibilityChecklist(draft, items = ACCESSIBILITY_PREP_ITEMS) {
  const selectedNeeds = new Set(draft.accessibilityNeeds || ['general']);
  selectedNeeds.add('general');

  const filtered = items.filter((item) => selectedNeeds.has(item.need));
  const checkedSet = new Set(draft.checkedAccessibility || []);
  const completedCount = filtered.filter((item) => checkedSet.has(item.id)).length;

  return {
    items: filtered,
    totalCount: filtered.length,
    completedCount,
    completionPct: filtered.length > 0 ? Math.round((completedCount / filtered.length) * 100) : 0,
  };
}

export function resolveAuthorityAndEscalation(
  draft,
  { profiles = JURISDICTION_PROFILES, sources = SOURCE_CATALOG, ladder = ESCALATION_LADDER, asOfDate = SNAPSHOT_DATE } = {},
) {
  const origin = getJurisdictionProfile(draft.stateCode, profiles);
  const isCrossState = Boolean(draft.relocating && draft.destinationStateCode && draft.destinationStateCode !== draft.stateCode);
  const destination = isCrossState
    ? getJurisdictionProfile(draft.destinationStateCode, profiles)
    : origin;

  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const activeProfile = isCrossState ? destination.profile : origin.profile;

  const profileSources = Array.from(
    new Set([...(origin.profile.sourceIds || []), ...(destination.profile.sourceIds || [])]),
  )
    .map((id) => sourceById.get(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, asOfDate),
    }));

  const stateWarnings = profileSources.filter((s) => s.freshness.needsVerification);

  const enrichedLadder = ladder.map((step) => {
    let authorityLabel = step.authority;
    let resolvedUrl = step.url;

    if (step.level === 'L2') {
      const distText = isCrossState
        ? draft.destinationDistrictName || 'your new district'
        : draft.districtName || 'your district';
      authorityLabel = `${activeProfile.nodalOfficeTitle} (${distText})`;
    } else if (step.level === 'L3') {
      authorityLabel = activeProfile.department;
      const stateSrc = profileSources.find(
        (s) => s.stateCode === activeProfile.stateCode && s.sourceType.includes('Department'),
      );
      if (stateSrc) resolvedUrl = stateSrc.url;
    } else if (step.level === 'L4') {
      authorityLabel = activeProfile.stateCommissionTitle;
      const commSrc = profileSources.find(
        (s) => s.stateCode === activeProfile.stateCode && s.sourceType === 'Statutory Authority',
      );
      if (commSrc) resolvedUrl = commSrc.url;
    }

    const src = sourceById.get(step.sourceId) || null;
    return {
      ...step,
      resolvedAuthority: authorityLabel,
      resolvedUrl,
      source: src,
      freshness: src ? evaluateSourceFreshness(src, asOfDate) : null,
    };
  });

  return {
    originProfile: origin.profile,
    originUsedFallback: origin.usedFallback,
    destinationProfile: destination.profile,
    destinationUsedFallback: destination.usedFallback,
    isCrossState,
    activeProfile,
    profileSources,
    stateWarnings,
    escalationSteps: enrichedLadder,
    districtLabel: isCrossState
      ? draft.destinationDistrictName || 'District not specified (enter your district)'
      : draft.districtName || 'District not specified (enter your district)',
  };
}

export function evaluateMilestoneProgress(milestoneChecks = {}, milestones = STATUS_MILESTONES) {
  const completedIds = milestones.filter((m) => milestoneChecks[m.id] === true).map((m) => m.id);
  const nextMilestone = milestones.find((m) => milestoneChecks[m.id] !== true) || null;
  return {
    completedCount: completedIds.length,
    totalCount: milestones.length,
    completionPct: milestones.length > 0 ? Math.round((completedIds.length / milestones.length) * 100) : 0,
    nextMilestone,
    completedIds,
  };
}

export function filterSources(sources = SOURCE_CATALOG, filters = {}, asOfDate = SNAPSHOT_DATE) {
  const stateFilter = (filters.stateCode || 'ALL').trim();
  const statusFilter = (filters.freshness || 'ALL').trim();
  const query = (filters.query || '').trim().toLowerCase();

  return sources
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, asOfDate),
    }))
    .filter((item) => {
      if (stateFilter !== 'ALL' && item.stateCode !== stateFilter && !(stateFilter !== 'IN-NATIONAL' && item.stateCode === 'IN-NATIONAL' && filters.includeNational !== false)) {
        return false;
      }
      if (statusFilter !== 'ALL' && item.freshness.status !== statusFilter) {
        return false;
      }
      if (query) {
        const hay = `${item.title} ${item.authority} ${item.department} ${item.jurisdiction} ${item.summary} ${item.notes || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
}

export function buildSegregatedExportPayload({ draft, asOfDate = SNAPSHOT_DATE }) {
  const { sanitizedDraft, redactions } = redactDraftForPersistence(draft);
  const recommendation = recommendServiceTrack(sanitizedDraft, asOfDate);
  const selectedTrack = getServiceTrack(sanitizedDraft.selectedTrackId);
  const renewalWindow = computeRenewalWindow({
    certificateType: sanitizedDraft.certificateType,
    expiryDate: sanitizedDraft.expiryDate,
    asOfDate,
  });
  const docChecklist = resolveDocumentChecklist(sanitizedDraft);
  const accessChecklist = resolveAccessibilityChecklist(sanitizedDraft);
  const authorityInfo = resolveAuthorityAndEscalation(sanitizedDraft, { asOfDate });
  const milestoneInfo = evaluateMilestoneProgress(sanitizedDraft.milestoneChecks);

  return {
    schema_version: '1.0',
    generated_at: asOfDate,
    disclaimer: NON_SUBMISSION_DISCLAIMER,
    privacy_notice: PRIVACY_NOTICE,
    official_source_references: authorityInfo.profileSources.map((src) => ({
      id: src.id,
      title: src.title,
      authority: src.authority,
      jurisdiction: src.jurisdiction,
      url: src.url,
      effective_date: src.effectiveDate,
      last_verified_at: src.lastVerifiedAt,
      freshness_status: src.freshness.status,
      warning: src.freshness.warning || null,
    })),
    advisory_guidance: {
      recommended_track: recommendation.primaryTrack.label,
      selected_track: selectedTrack.label,
      reasons: recommendation.reasons,
      renewal_window_estimate: renewalWindow.heading,
      origin_authority: authorityInfo.originProfile.nodalOfficeTitle,
      destination_authority: authorityInfo.isCrossState
        ? authorityInfo.destinationProfile.nodalOfficeTitle
        : null,
      escalation_ladder: authorityInfo.escalationSteps.map((step) => ({
        level: step.level,
        authority: step.resolvedAuthority,
        url: step.resolvedUrl,
      })),
    },
    user_entered_local_notes: {
      case_alias: sanitizedDraft.caseAlias || '(none)',
      origin_state: authorityInfo.originProfile.stateName,
      origin_district: sanitizedDraft.districtName || '(not entered)',
      relocating: sanitizedDraft.relocating,
      destination_state: authorityInfo.isCrossState
        ? authorityInfo.destinationProfile.stateName
        : null,
      destination_district: authorityInfo.isCrossState
        ? sanitizedDraft.destinationDistrictName || '(not entered)'
        : null,
      certificate_type: sanitizedDraft.certificateType,
      document_progress: `${docChecklist.completedCount}/${docChecklist.totalCount}`,
      documents: docChecklist.items.map((doc) => ({
        title: doc.title,
        checked: sanitizedDraft.checkedDocs.includes(doc.id),
        carry_mode: doc.carryMode,
      })),
      accessibility_progress: `${accessChecklist.completedCount}/${accessChecklist.totalCount}`,
      accessibility_items: accessChecklist.items.map((item) => ({
        phase: item.phase,
        label: item.label,
        checked: sanitizedDraft.checkedAccessibility.includes(item.id),
      })),
      milestone_progress: `${milestoneInfo.completedCount}/${milestoneInfo.totalCount}`,
      diary_entries: sanitizedDraft.diaryEntries,
      redactions_applied_count: redactions.length,
    },
  };
}

export function formatSummaryText(payload) {
  const lines = [
    'DISABILITY CERTIFICATE RENEWAL, REASSESSMENT & PORTABILITY PACKET',
    `Snapshot Date: ${payload.generated_at}`,
    '',
    'IMPORTANT DISCLAIMER',
    payload.disclaimer,
    '',
    'PRIVACY REMINDER',
    payload.privacy_notice,
    '',
    '--- USER-ENTERED LOCAL PREPARATION (NOT OFFICIAL DATA) ---',
    `Case Alias: ${payload.user_entered_local_notes.case_alias}`,
    `Origin: ${payload.user_entered_local_notes.origin_state} — ${payload.user_entered_local_notes.origin_district}`,
    payload.user_entered_local_notes.relocating
      ? `Destination: ${payload.user_entered_local_notes.destination_state} — ${payload.user_entered_local_notes.destination_district}`
      : 'Relocation: Not selected',
    `Selected Track: ${payload.advisory_guidance.selected_track}`,
    `Recommended Track: ${payload.advisory_guidance.recommended_track}`,
    `Renewal Window Note: ${payload.advisory_guidance.renewal_window_estimate}`,
    `Document Progress: ${payload.user_entered_local_notes.document_progress}`,
    `Accessibility Prep: ${payload.user_entered_local_notes.accessibility_progress}`,
    `Milestone Progress: ${payload.user_entered_local_notes.milestone_progress}`,
    '',
    'Document Checklist:',
    ...payload.user_entered_local_notes.documents.map(
      (d) => `  [${d.checked ? 'x' : ' '}] ${d.title} (${d.carry_mode})`,
    ),
    '',
    'Appointment Accessibility Checklist:',
    ...payload.user_entered_local_notes.accessibility_items.map(
      (a) => `  [${a.checked ? 'x' : ' '}] (${a.phase}) ${a.label}`,
    ),
    '',
    'Local Status Diary (Masked References Only):',
    ...(payload.user_entered_local_notes.diary_entries.length > 0
      ? payload.user_entered_local_notes.diary_entries.map(
          (e) => `  - ${e.date} | ${e.stage} | ${e.referenceAlias || 'no-ref'} | ${e.note}`,
        )
      : ['  (No diary entries recorded)']),
    '',
    '--- OFFICIAL SOURCE REFERENCES ---',
    ...payload.official_source_references.map(
      (s) =>
        `  - ${s.title} | ${s.jurisdiction} | Verified: ${s.last_verified_at || 'unverified'} (${s.freshness_status}) | ${s.url}`,
    ),
    '',
    'Escalation Ladder:',
    ...payload.advisory_guidance.escalation_ladder.map(
      (e) => `  - ${e.level}: ${e.authority} (${e.url})`,
    ),
  ];
  return lines.join('\n');
}

export function formatChecklistCsv(payload) {
  const header = ['Section', 'Status', 'Title_or_Stage', 'Carry_Mode_or_Date', 'Official_Source_or_Note']
    .map(sanitizeCsvCell)
    .join(',');

  const rows = [];
  for (const doc of payload.user_entered_local_notes.documents) {
    rows.push(
      ['USER_DOCUMENT', doc.checked ? 'DONE' : 'TODO', doc.title, doc.carry_mode, 'Local checklist item']
        .map(sanitizeCsvCell)
        .join(','),
    );
  }
  for (const item of payload.user_entered_local_notes.accessibility_items) {
    rows.push(
      ['USER_ACCESSIBILITY', item.checked ? 'DONE' : 'TODO', item.label, item.phase, 'Local prep item']
        .map(sanitizeCsvCell)
        .join(','),
    );
  }
  for (const entry of payload.user_entered_local_notes.diary_entries) {
    rows.push(
      ['USER_DIARY', entry.stage, entry.referenceAlias || 'masked', entry.date, entry.note]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }
  for (const src of payload.official_source_references) {
    rows.push(
      ['OFFICIAL_SOURCE', src.freshness_status, src.title, src.last_verified_at || 'unverified', src.url]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return [header, ...rows].join('\n');
}
