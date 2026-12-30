/**
 * @file engine.js
 * @description Deterministic jurisdiction resolution, freshness evaluation,
 * decision-point routing, document tailoring, safe escalation ladder,
 * public-only CSV/JSON exports, and Issue-template correction drafts (#6913).
 */

import {
  BASE_DOCUMENT_CHECKLIST,
  JURISDICTIONS,
  LAND_CONTEXT_PROFILES,
  MATTER_PROFILES,
  OFFICIAL_SOURCES,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  escapeCsvCell,
  projectPublicSource,
  sanitizeDistrictLabel,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  CATALOG_VERSION,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  validateWorkflowDates,
} from './schema.js';

export function evaluateFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) {
    return { state: 'unavailable', label: 'Unavailable', ageDays: null, tone: 'neutral' };
  }

  if (source.verificationStatus === 'unavailable') {
    return { state: 'unavailable', label: 'Unavailable (not fabricated)', ageDays: null, tone: 'neutral' };
  }
  if (source.verificationStatus === 'out_of_scope') {
    return { state: 'out_of_scope', label: 'Out of scope for adjudication', ageDays: null, tone: 'warning' };
  }
  if (source.verificationStatus === 'conflicting') {
    return { state: 'conflicting', label: 'Conflicting / transitioning', ageDays: null, tone: 'danger' };
  }
  if (source.verificationStatus === 'partial') {
    return { state: 'partial', label: 'Partial coverage', ageDays: null, tone: 'warning' };
  }

  const verified = source.lastVerifiedDate;
  if (!verified || typeof verified !== 'string') {
    return { state: 'invalid_date', label: 'Unverified date', ageDays: null, tone: 'warning' };
  }

  const mRef = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDate);
  const mVer = /^(\d{4})-(\d{2})-(\d{2})$/.exec(verified);
  if (!mRef || !mVer) {
    return { state: 'invalid_date', label: 'Invalid date', ageDays: null, tone: 'warning' };
  }

  const refDate = new Date(Date.UTC(Number(mRef[1]), Number(mRef[2]) - 1, Number(mRef[3])));
  const verDate = new Date(Date.UTC(Number(mVer[1]), Number(mVer[2]) - 1, Number(mVer[3])));
  if (
    verDate.getUTCFullYear() !== Number(mVer[1]) ||
    verDate.getUTCMonth() !== Number(mVer[2]) - 1 ||
    verDate.getUTCDate() !== Number(mVer[3])
  ) {
    return { state: 'invalid_date', label: 'Invalid date', ageDays: null, tone: 'warning' };
  }

  const ageDays = Math.floor((refDate.getTime() - verDate.getTime()) / 86_400_000);
  if (ageDays < 0) {
    return { state: 'future_date', label: 'Future-dated verification (check)', ageDays, tone: 'danger' };
  }

  const threshold =
    FRESHNESS_THRESHOLDS_DAYS[source.sourceType] ||
    FRESHNESS_THRESHOLDS_DAYS.ror_mutation_portal;

  if (source.verificationStatus === 'outdated' || ageDays > threshold.outdatedAfterDays) {
    return { state: 'outdated', label: `Outdated (${ageDays}d old)`, ageDays, tone: 'danger' };
  }
  if (ageDays > threshold.agingAfterDays) {
    return { state: 'aging', label: `Aging (${ageDays}d old)`, ageDays, tone: 'warning' };
  }
  return { state: 'verified', label: `Verified (${ageDays}d ago)`, ageDays, tone: 'success' };
}

export function getPublicCatalogSources(referenceDate = DEFAULT_REFERENCE_DATE) {
  return OFFICIAL_SOURCES.map((src) => projectPublicSource(src))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      safeUrl: sanitizeOfficialUrl(src.sourceUrl),
      freshness: evaluateFreshness(src, referenceDate),
    }));
}

export function resolveJurisdiction(stateCode) {
  return JURISDICTIONS.find((j) => j.code === stateCode) || JURISDICTIONS[JURISDICTIONS.length - 1];
}

export function buildDocumentChecklist(input) {
  const matter = input.matterType;
  const ctx = input.landContext;
  const status = input.caseStatus;

  return BASE_DOCUMENT_CHECKLIST.filter((item) => {
    switch (item.requiredFor) {
      case 'all':
        return true;
      case 'inheritance':
        return matter === 'inheritance_undisputed' || matter === 'inheritance_contested_or_will';
      case 'inheritance_undisputed':
        return matter === 'inheritance_undisputed' && !input.hasObjectionOrDispute;
      case 'inheritance_contested_or_will':
        return (
          matter === 'inheritance_contested_or_will' ||
          input.hasWillOrMinorHeir ||
          input.hasObjectionOrDispute
        );
      case 'minor_heir':
        return Boolean(input.hasWillOrMinorHeir);
      case 'deed':
        return matter === 'registered_sale_deed' || matter === 'gift_partition_family_settlement';
      case 'encumbered':
        return Boolean(input.isEncumberedOrMortgaged) || matter === 'registered_sale_deed';
      case 'urban_or_tax':
        return (
          ctx === 'urban_municipal' ||
          ctx === 'urbanised_village_or_converted' ||
          ctx === 'cooperative_society_or_leasehold'
        );
      case 'partition_or_error':
        return (
          matter === 'gift_partition_family_settlement' ||
          matter === 'record_error_or_missing_entry'
        );
      case 'appeal':
        return (
          status === 'rejected_or_returned' ||
          status === 'disputed_referred' ||
          status === 'order_passed_unupdated' ||
          Boolean(input.hasObjectionOrDispute)
        );
      case 'special_context':
        return (
          ctx === 'urbanised_village_or_converted' ||
          ctx === 'cooperative_society_or_leasehold' ||
          ctx === 'forest_tribal_scheduled'
        );
      default:
        return false;
    }
  });
}

function buildProcessStages(input, jurisdiction) {
  const isContested =
    input.matterType === 'inheritance_contested_or_will' ||
    input.hasObjectionOrDispute ||
    input.caseStatus === 'objection_filed' ||
    input.caseStatus === 'disputed_referred';

  const stages = [
    {
      id: 'stage-verify',
      step: 1,
      title: 'Confirm jurisdiction & latest RoR / Property Card',
      detail: `Verify land category and pull current ${jurisdiction.recordTerm} before preparing forms.`,
      active: input.caseStatus === 'not_started' || input.caseStatus === 'no_record_or_unavailable',
    },
    {
      id: 'stage-file',
      step: 2,
      title: 'Prepare documents & submit on official portal / desk',
      detail: `File ${jurisdiction.mutationTerm} with ${jurisdiction.localOffice}. Save the official receipt.`,
      active: input.caseStatus === 'pending_intake',
    },
    {
      id: 'stage-notice',
      step: 3,
      title: 'Statutory notice & objection window',
      detail: jurisdiction.noticeWindowNote,
      active: input.caseStatus === 'notice_issued',
    },
    {
      id: 'stage-review',
      step: 4,
      title: isContested
        ? 'Contested hearing / revenue court inquiry'
        : 'Field verification & uncontested order',
      detail: isContested
        ? 'Disputed claims move to a revenue court docket. Title questions belong in Civil Court.'
        : 'Officer checks deed/heir records and approves or returns the entry with written reasons.',
      active:
        input.caseStatus === 'objection_filed' ||
        input.caseStatus === 'disputed_referred' ||
        input.caseStatus === 'rejected_or_returned',
    },
    {
      id: 'stage-update',
      step: 5,
      title: 'Verify live record update & linked local-body tax records',
      detail:
        'Confirm updated RoR extract; update municipal property tax, electricity, and water accounts separately if needed.',
      active:
        input.caseStatus === 'order_passed_unupdated' || input.caseStatus === 'mutation_updated',
    },
  ];
  return stages;
}

function buildEscalationLadder(input, jurisdiction) {
  const ladder = [
    {
      tier: 'local_body',
      level: '1. Field / Local-Body Desk',
      authority: jurisdiction.localOffice,
      whenToUse: 'Pending intake, clerical name/spelling typo, or order-passed-but-unupdated follow-up.',
      caution: 'Keep stamped written acknowledgement; avoid informal payments or unverified intermediaries.',
    },
    {
      tier: 'district',
      level: '2. Statutory First Appeal / Revision',
      authority: jurisdiction.appellateChain,
      whenToUse: 'Written rejection, adverse order, or contested mutation requiring formal appellate review.',
      caution: 'Check exact limitation deadline (often 30–60 days) on your certified order copy. CPGRAMS does NOT pause this clock.',
    },
    {
      tier: 'central',
      level: '3. Civil Court (Title / Declaration / Probate)',
      authority: 'District / Civil Court (status via eCourts)',
      whenToUse: 'Competing legal title claims, disputed Wills, fraud allegations, or partition decrees.',
      caution: 'Revenue officers decide fiscal possession/entry only, not conclusive legal title.',
    },
    {
      tier: 'central',
      level: '4. Free Legal Aid / Lok Adalat (Non-adversarial support)',
      authority: 'NALSA / State & District Legal Services Authority',
      whenToUse: 'Eligible residents seeking legal advice, drafting help, or settlement options in family disputes.',
      caution: 'Informational/support channel only — confirm eligibility criteria locally.',
    },
    {
      tier: 'central',
      level: '5. Administrative Grievance (Delay / Conduct only)',
      authority: 'State RTS / Citizen Grievance or CPGRAMS (out of scope for adjudication)',
      whenToUse: 'Unexplained administrative delay or staff-conduct complaints after normal follow-up.',
      caution: 'Never substitutes for a statutory appeal or stays an order.',
    },
  ];

  if (input.landContext === 'forest_tribal_scheduled') {
    ladder.unshift({
      tier: 'district',
      level: '0. Special Statutory Safeguard Check',
      authority: 'District Collector / Tribal Welfare Office / DLSA',
      whenToUse: 'Land lies in Forest, Scheduled (V/VI), or protected tribal category.',
      caution: 'Transfer restrictions and special adjudication rules override standard sale-deed mutation steps.',
    });
  }

  return ladder;
}

export function buildWorkflowGuidance(rawInput, referenceDate = DEFAULT_REFERENCE_DATE) {
  const jurisdiction = resolveJurisdiction(rawInput?.stateCode);
  const matter = MATTER_PROFILES[rawInput?.matterType] || MATTER_PROFILES.inheritance_undisputed;
  const landContext = LAND_CONTEXT_PROFILES[rawInput?.landContext] || LAND_CONTEXT_PROFILES.unsure;
  const status = STATUS_EXPLANATIONS[rawInput?.caseStatus] || STATUS_EXPLANATIONS.not_started;
  const districtCheck = sanitizeDistrictLabel(rawInput?.districtLabel || '');
  const dateValidation = validateWorkflowDates(rawInput, referenceDate);

  const allSources = getPublicCatalogSources(referenceDate);
  const stateSources = allSources.filter((s) => jurisdiction.sourceIds.includes(s.sourceId));
  const centralSources = allSources.filter((s) => s.authorityTier === 'central');
  const districtGap = allSources.filter((s) => s.authorityTier === 'district');
  const localBodySources = allSources.filter(
    (s) =>
      s.authorityTier === 'local_body' &&
      (s.stateCodes.includes('ALL') || s.stateCodes.includes(jurisdiction.code)),
  );

  const pointOfUseSources = [...stateSources, ...districtGap, ...localBodySources, ...centralSources];
  const disclosures = [];

  if (jurisdiction.code === 'OTHER') {
    disclosures.push(
      'Your State/UT is not profiled individually. Civic Help Setu refuses to substitute another State’s rules — use IGOD and DILRMP to locate your official portal.',
    );
  }
  if (rawInput?.landContext === 'forest_tribal_scheduled') {
    disclosures.push(
      'Forest/tribal/Scheduled Area land carries strict statutory transfer safeguards. Consult official Tribal Welfare or District Legal Services Authority before filing.',
    );
  }
  if (rawInput?.landContext === 'urbanised_village_or_converted') {
    disclosures.push(
      'Urbanised or converted land often splits between State Revenue records and Municipal / Development Authority records.',
    );
  }
  if (rawInput?.matterType === 'inheritance_contested_or_will' || rawInput?.hasObjectionOrDispute) {
    disclosures.push(
      'Disputed claims or Wills typically cannot be conclusively settled by a fiscal mutation officer. Legal advice or Civil Court declaration may be required.',
    );
  }
  if (rawInput?.caseStatus === 'rejected_or_returned') {
    disclosures.push(
      'Administrative grievances (including CPGRAMS) do NOT stay or extend statutory appeal limitation deadlines. Check your certified order date immediately.',
    );
  }
  for (const s of stateSources) {
    if (s.conflictOrGapNote) {
      disclosures.push(`${s.title}: ${s.conflictOrGapNote}`);
    } else if (s.freshness.state === 'outdated' || s.freshness.state === 'aging') {
      disclosures.push(`${s.title}: ${s.freshness.label} — verify live portal before relying on forms or fees.`);
    }
  }
  if (districtCheck.wasRedacted) {
    disclosures.push(
      `Sensitive text was redacted from the optional district label (${districtCheck.warnings.join(', ')}).`,
    );
  }

  const primaryTrack =
    rawInput?.caseStatus === 'rejected_or_returned'
      ? `Statutory Revenue Appeal / Revision — ${jurisdiction.appellateChain}`
      : rawInput?.hasObjectionOrDispute
        ? 'Contested Mutation Docket (Revenue Court hearing; check Civil Court for title)'
        : matter.defaultTrack;

  return {
    catalogVersion: CATALOG_VERSION,
    referenceDate,
    jurisdiction,
    districtLabel: districtCheck.text,
    districtWarnings: districtCheck.warnings,
    matter,
    landContext,
    status,
    primaryTrack,
    stages: buildProcessStages(rawInput || {}, jurisdiction),
    checklist: buildDocumentChecklist(rawInput || {}),
    escalationLadder: buildEscalationLadder(rawInput || {}, jurisdiction),
    pointOfUseSources,
    stateSources,
    centralSources,
    districtSources: districtGap,
    localBodySources,
    allSources,
    disclosures,
    dateValidation,
  };
}

export function summarizeSourceFreshness(sources) {
  const counts = {
    total: sources.length,
    verified: 0,
    aging: 0,
    outdated: 0,
    conflicting: 0,
    partial: 0,
    unavailable: 0,
    out_of_scope: 0,
  };
  for (const s of sources) {
    const st = s?.freshness?.state;
    if (st && Object.prototype.hasOwnProperty.call(counts, st)) {
      counts[st] += 1;
    }
  }
  return counts;
}

export function filterSources(sources, { tier = 'all', status = 'all', query = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return sources.filter((src) => {
    if (tier !== 'all' && src.authorityTier !== tier) {
      return false;
    }
    if (status !== 'all' && src.freshness?.state !== status) {
      return false;
    }
    if (needle) {
      const hay = [
        src.title,
        src.issuingAuthority,
        src.applicableGeography,
        src.ruleOrNoticeVersion,
        src.conflictOrGapNote || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(needle)) {
        return false;
      }
    }
    return true;
  });
}

export function exportPublicSourcesCsv(sources) {
  const headers = [
    'sourceId',
    'title',
    'issuingAuthority',
    'authorityTier',
    'sourceUrl',
    'lastVerifiedDate',
    'freshnessState',
    'applicableGeography',
    'ruleOrNoticeVersion',
    'conflictOrGapNote',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const raw of sources) {
    const pub = projectPublicSource(raw);
    if (!pub) {
      continue;
    }
    const freshnessState = raw?.freshness?.state || pub.verificationStatus || '';
    rows.push(
      [
        pub.sourceId,
        pub.title,
        pub.issuingAuthority,
        pub.authorityTier,
        pub.sourceUrl || '',
        pub.lastVerifiedDate || '',
        freshnessState,
        pub.applicableGeography,
        pub.ruleOrNoticeVersion,
        pub.conflictOrGapNote || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}

export function exportPublicSourcesJson(sources) {
  const safe = sources.map((raw) => projectPublicSource(raw)).filter(Boolean);
  return JSON.stringify(
    {
      schema: 'civic-help-setu.lrm6913.public-sources.v1',
      catalogVersion: CATALOG_VERSION,
      publicOnly: true,
      records: safe,
    },
    null,
    2,
  );
}

export function exportChecklistText(guidance, checkedIds = []) {
  const checked = new Set(checkedIds);
  const lines = [
    `Civic Help Setu — Land Record Mutation & Appeal Checklist (#6913)`,
    `Jurisdiction: ${guidance.jurisdiction.name}${guidance.districtLabel ? ` (${guidance.districtLabel})` : ''}`,
    `Matter: ${guidance.matter.label}`,
    `Context: ${guidance.landContext.label}`,
    `Status: ${guidance.status.label}`,
    `Notice: Informational preparation aid only. Not a government application or legal advice.`,
    '',
    'Documents to verify:',
  ];
  for (const item of guidance.checklist) {
    const mark = checked.has(item.id) ? '[x]' : '[ ]';
    lines.push(`${mark} ${item.label} — ${item.note}`);
  }
  return lines.join('\n');
}

/**
 * Formats a sanitized Markdown correction report matching
 * `.github/ISSUE_TEMPLATE/incorrect_information.md`.
 */
export function formatCorrectionMarkdown(draft, sourceTitle) {
  const checks = [
    ['outdated_information', 'Outdated information'],
    ['incorrect_requirement', 'Incorrect requirement'],
    ['broken_link', 'Broken link'],
    ['missing_information', 'Missing information'],
    ['conflicting_portal', 'Conflicting portal / migration'],
    ['other', 'Other'],
  ];
  const lines = [
    '**Service Name**',
    sourceTitle
      ? `${sourceTitle} (Land Record Mutation Navigator #6913)`
      : 'Land Record Mutation, Inheritance and Appeal Workflow Navigator (#6913)',
    '',
    '**What is wrong?**',
    ...checks.map(([code, label]) => `- [${draft.category === code ? 'x' : ' '}] ${label}`),
    '',
    '**Describe the incorrect information**',
    draft.description || '(Please add a non-personal description.)',
    '',
    '**Official Source**',
    draft.suggestedOfficialUrl || '(No official .gov.in / .nic.in link supplied.)',
    '',
    '_Prepared locally in Civic Help Setu (#6913). Not submitted to any server. Confirm no personal data appears above before pasting into GitHub._',
  ];
  return lines.join('\n');
}
