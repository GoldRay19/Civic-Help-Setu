/**
 * @file engine.js
 * @description Pure, deterministic logic for freshness scoring, data-quality
 * analysis, 4-tier jurisdiction authority routing, checklist filtering,
 * status explanation, safe export building, and correction-report drafting
 * for the CRZ Permission and Fisher Community Grievance Guide (#6956).
 */

import {
  DATA_QUALITY_DEMOS,
  DOCUMENT_CHECKLIST,
  ESCALATION_LADDER,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
  TRACK_METADATA,
} from './catalog.js';
import {
  escapeCsvCell,
  maskReferenceCode,
  redactSensitiveText,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
} from './catalog.js';
import {
  FRESHNESS_THRESHOLDS,
  isValidIsoDate,
} from './schema.js';

function parseUtcDateMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates freshness of a source or record strictly using UTC date math.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const verifiedDate = source?.lastVerifiedDate ?? null;
  if (!verifiedDate) {
    return {
      status: 'unknown',
      daysOld: null,
      label: 'Verification date unconfirmed',
      needsReview: true,
    };
  }
  const refMs = parseUtcDateMs(referenceDate);
  const verMs = parseUtcDateMs(verifiedDate);
  if (refMs === null || verMs === null) {
    return {
      status: 'invalid_date',
      daysOld: null,
      label: 'Invalid verification date',
      needsReview: true,
    };
  }
  const daysOld = Math.max(0, Math.floor((refMs - verMs) / 86_400_000));
  if (daysOld > FRESHNESS_THRESHOLDS.staleDays) {
    return {
      status: 'stale',
      daysOld,
      label: `Stale (${daysOld} days old) — re-verify on official portal`,
      needsReview: true,
    };
  }
  if (daysOld > FRESHNESS_THRESHOLDS.agingDays) {
    return {
      status: 'aging',
      daysOld,
      label: `Aging (${daysOld} days old) — check for newer revisions`,
      needsReview: true,
    };
  }
  return {
    status: 'fresh',
    daysOld,
    label: `Verified ${daysOld} day${daysOld === 1 ? '' : 's'} ago`,
    needsReview: false,
  };
}

/**
 * Summarizes catalog data quality transparently across official sources and
 * illustrative edge-case records (incomplete, conflicting, unavailable, outdated, superseded).
 */
export function analyzeCatalogHealth(
  sources = OFFICIAL_SOURCES,
  demos = DATA_QUALITY_DEMOS,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const counts = {
    verified: 0,
    partial: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
    outdated: 0,
    superseded: 0,
    staleByDate: 0,
    agingByDate: 0,
  };

  for (const src of sources) {
    if (src.dataQuality in counts) counts[src.dataQuality] += 1;
    const f = evaluateSourceFreshness(src, referenceDate);
    if (f.status === 'stale' || f.status === 'unknown' || f.status === 'invalid_date') {
      counts.staleByDate += 1;
    } else if (f.status === 'aging') {
      counts.agingByDate += 1;
    }
  }

  const demoCounts = {};
  for (const d of demos) {
    demoCounts[d.dataQuality] = (demoCounts[d.dataQuality] || 0) + 1;
  }

  return {
    totalOfficialSources: sources.length,
    totalDemoEdgeCases: demos.length,
    counts,
    demoCounts,
    hasDataCaveats:
      counts.partial > 0 ||
      counts.incomplete > 0 ||
      counts.conflicting > 0 ||
      counts.unavailable > 0 ||
      counts.staleByDate > 0 ||
      counts.agingByDate > 0,
  };
}

/**
 * Resolves a complete 4-tier jurisdiction guide (Central, State/UT, District,
 * Local Body) for the selected state, local-body type, workflow track, urgency,
 * and rule-version preference.
 */
export function resolveJurisdictionGuide({
  stateId = 'kerala',
  district = '',
  localBodyType = 'gram_panchayat',
  trackId = 'permission_pathway',
  urgencyLevel = 'routine',
  ruleVersionPreference = 'auto_latest_verified',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const profile =
    STATE_PROFILES.find((item) => item.id === stateId) ||
    STATE_PROFILES.find((item) => item.id === 'unlisted');
  const track = TRACK_METADATA[trackId] || TRACK_METADATA.permission_pathway;
  const isUnlisted = profile.id === 'unlisted';

  const sourceMap = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
  const baseIds = new Set(profile.sourceIds || []);
  baseIds.add('src-moef-crz-2019');
  baseIds.add('src-ncscm-czmp');
  if (trackId === 'fisher_grievance' || trackId === 'traditional_community_rights') {
    baseIds.add('src-dof-pmmsy');
    baseIds.add('src-cpgrams');
    baseIds.add('src-rti-online');
  }
  if (trackId === 'fisher_grievance' || trackId === 'public_hearing_objection') {
    baseIds.add('src-ngt');
    baseIds.add('src-cpcb');
  }
  if (trackId === 'public_hearing_objection') {
    baseIds.add('src-parivesh');
    baseIds.add('src-rti-online');
  }

  const relevantSources = [...baseIds]
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  const warnings = [];
  if (isUnlisted) {
    warnings.push({
      severity: 'warning',
      code: 'unlisted_jurisdiction',
      message:
        'This State/UT or Island territory is not individually mapped in our local catalog. Island UTs (Andaman & Nicobar, Lakshadweep) follow IPZ/ICRZ rules; verify directly with MoEF&CC, NCSCM, and the competent Administration.',
    });
  } else if (profile.coverageStatus === 'partial') {
    warnings.push({
      severity: 'warning',
      code: 'partial_state_coverage',
      message: `Coverage for ${profile.name} is marked partial. Check the linked state nodal portal and PARIVESH for the latest district-level orders and filing checklists.`,
    });
  }
  if (urgencyLevel === 'immediate_safety_emergency') {
    warnings.push({
      severity: 'danger',
      code: 'emergency_redirect',
      message:
        'Do NOT rely on a permission guide or grievance portal for immediate life-safety, cyclone, flooding, or at-sea emergencies. Call 112 / 1077 / 1070 immediately and monitor NDMA SACHET / INCOIS / IMD alerts.',
    });
  } else if (urgencyLevel === 'time_sensitive_notice') {
    warnings.push({
      severity: 'warning',
      code: 'deadline_check',
      message:
        'Statutory public-hearing and objection deadlines can be extended or superseded by corrigenda. Confirm the exact cutoff date directly on the issuing authority portal.',
    });
  } else if (urgencyLevel === 'active_violation_risk') {
    warnings.push({
      severity: 'warning',
      code: 'safety_first',
      message:
        'If there is risk of local intimidation or retaliation, submit collective representations via a registered fisher society/union or file written complaints directly with District/State/CPGRAMS authorities.',
    });
  }

  let ruleVersionGuidance = profile.ruleVersion;
  if (ruleVersionPreference === 'crz_2011_transitional') {
    ruleVersionGuidance =
      'Transitional Check: Where a State/UT 2019 CZMP is not yet approved by MoEF&CC, older 2011 CZMP norms (such as 200 m NDZ in rural CRZ-III and 100 m along tidal water bodies) may still govern. Verify approval status on NCSCM / SCZMA before acting.';
  } else if (ruleVersionPreference === 'crz_2019_gsr_37e') {
    ruleVersionGuidance =
      'CRZ Notification 2019 (G.S.R. 37(E), read with amendment S.O. 5495(E)): Defines CRZ-IIIA (50 m NDZ where density > 2,161/sq km once 2019 CZMP is approved) and CRZ-IIIB (200 m NDZ). Verify amendment status on e-Gazette.';
  }

  const localNote =
    profile.localBodyNote?.[localBodyType] ||
    profile.localBodyNote?.gram_panchayat ||
    'Verify local-body forwarding rules directly with your coastal local authority.';

  const tiers = [
    {
      tier: 'central',
      heading: 'Central Tier (MoEF&CC, NCSCM, DoF, CPGRAMS, RTI, NGT)',
      authority:
        trackId === 'fisher_grievance'
          ? 'MoEF&CC / Dept. of Fisheries / CPGRAMS / NGT'
          : 'MoEF&CC (PARIVESH) & NCSCM',
      role:
        trackId === 'fisher_grievance'
          ? 'Receives escalations for central/linked departments (CPGRAMS), information requests (RTI), and statutory environmental appeals (NGT).'
          : 'Issues national CRZ notifications (G.S.R. 37(E)), approves State/UT CZMPs, maintains national maps (NCSCM), and grants clearances for central/large-scale projects.',
      geography: 'All Coastal States & Union Territories',
      ruleVersion: ruleVersionGuidance,
      lastVerifiedDate: '2026-12-23',
      sourceUrl:
        trackId === 'fisher_grievance'
          ? 'https://pgportal.gov.in/'
          : 'https://parivesh.nic.in/',
    },
    {
      tier: 'state',
      heading: 'State / UT Tier',
      authority:
        trackId === 'fisher_grievance'
          ? `${profile.stateFisheries} · ${profile.stateAuthority}`
          : profile.stateAuthority,
      role:
        trackId === 'fisher_grievance'
          ? `Handles fisheries access/welfare escalations, pollution complaints (${profile.statePollution}), and CRZ violation review via ${profile.stateAuthority}.`
          : `Scrutinises CRZ clearance proposals, publishes meeting minutes, maintains state CZMP references, and recommends or clears permitted activities.`,
      geography: profile.name,
      ruleVersion: profile.ruleVersion,
      lastVerifiedDate: profile.lastVerifiedDate,
      sourceUrl:
        relevantSources.find((s) => s.tier === 'state')?.sourceUrl ||
        'https://parivesh.nic.in/',
    },
    {
      tier: 'district',
      heading: 'District Tier',
      authority: district
        ? `${district} — District Collector / DCZMC / District Fisheries Officer`
        : 'District Collector / DCZMC / District Fisheries Officer',
      role: profile.districtMechanism,
      geography: district ? `${district}, ${profile.name}` : `Coastal districts of ${profile.name}`,
      ruleVersion: 'Check district-level orders & DCZMC constitution',
      lastVerifiedDate: profile.lastVerifiedDate,
      sourceUrl: profile.rtiUrl || 'https://rtionline.gov.in/',
    },
    {
      tier: 'local_body',
      heading: 'Local-Body / Community Tier',
      authority:
        localBodyType === 'municipal_urban'
          ? 'Municipality / Municipal Corporation / Planning Authority'
          : localBodyType === 'harbour_village_sabha'
            ? 'Fishing Harbour Committee / Traditional Village Sabha'
            : localBodyType === 'island_council'
              ? 'Island Council / Coastal Island Panchayat'
              : 'Gram Panchayat (Coastal Village)',
      role: localNote,
      geography: district ? `${district} (${profile.name})` : profile.name,
      ruleVersion: 'Local building/forwarding checklist (verify offline/at counter)',
      lastVerifiedDate: profile.lastVerifiedDate,
      sourceUrl:
        relevantSources.find((s) => s.tier === 'state')?.sourceUrl ||
        'https://moef.gov.in/',
    },
  ];

  const checklist = DOCUMENT_CHECKLIST.filter(
    (doc) =>
      doc.tracks.includes(trackId) && doc.localBodies.includes(localBodyType)
  );

  const stages = PROCESS_STAGES[trackId] || PROCESS_STAGES.permission_pathway;

  return {
    profile,
    track,
    isUnlisted,
    district: district || '',
    localBodyType,
    urgencyLevel,
    ruleVersionGuidance,
    tiers,
    checklist,
    stages,
    escalationLadder: ESCALATION_LADDER,
    relevantSources,
    warnings,
    czmpStatusNote: profile.czmpStatusNote,
  };
}

/**
 * Filters official sources and computes freshness metadata.
 */
export function filterSources({
  sources = OFFICIAL_SOURCES,
  tierFilter = 'all',
  qualityFilter = 'all',
  freshnessFilter = 'all',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const q = query.trim().toLowerCase();
  return sources
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }))
    .filter((src) => {
      if (tierFilter !== 'all' && src.tier !== tierFilter) return false;
      if (qualityFilter !== 'all' && src.dataQuality !== qualityFilter) return false;
      if (freshnessFilter !== 'all' && src.freshness.status !== freshnessFilter) return false;
      if (q) {
        const hay = `${src.title} ${src.authority} ${src.geography} ${src.ruleVersion} ${src.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

/**
 * Builds a privacy-safe, plain-text preparation summary suitable for copying
 * or printing — never includes raw PII or raw reference IDs.
 */
export function buildPrintableSummaryText({ guide, draft = {}, checkedDocIds = [] }) {
  const lines = [
    'CRZ PERMISSION & FISHER COMMUNITY GRIEVANCE — PRIVATE PREPARATION SUMMARY',
    'DISCLAIMER: Information/navigation aid only. NOT a government submission, approval, legal determination, or emergency dispatch.',
    '------------------------------------------------------------------------',
    `Track: ${guide.track.title}`,
    `Geography: ${guide.district ? `${guide.district}, ` : ''}${guide.profile.name}`,
    `Local Body Context: ${guide.localBodyType}`,
    `Rule Version Note: ${guide.ruleVersionGuidance}`,
    '',
    'FOUR-TIER AUTHORITY CHECKLIST:',
  ];

  for (const tier of guide.tiers) {
    lines.push(`- [${tier.tier.toUpperCase()}] ${tier.authority}`);
    lines.push(`  Role: ${tier.role}`);
    lines.push(`  Source: ${tier.sourceUrl} (Last verified: ${tier.lastVerifiedDate || 'Unconfirmed'})`);
  }

  lines.push('');
  lines.push('DOCUMENT PREPARATION STATUS:');
  for (const doc of guide.checklist) {
    const done = checkedDocIds.includes(doc.id) ? '[READY]' : '[TODO ]';
    lines.push(`${done} ${doc.label} (${doc.priority})`);
  }

  const maskedRef = maskReferenceCode(draft.referenceCode || '');
  const { text: redactedNote } = redactSensitiveText(draft.note || '', {
    max: 600,
    multiline: true,
  });

  if (draft.checkedDate || maskedRef.present || redactedNote) {
    lines.push('');
    lines.push('PRIVATE CASE NOTE (REDACTED / MASKED):');
    if (draft.checkedDate) lines.push(`- Date checked: ${draft.checkedDate}`);
    if (maskedRef.present) lines.push(`- Reference (masked): ${maskedRef.masked}`);
    if (redactedNote) lines.push(`- Note: ${redactedNote}`);
  }

  return lines.join('\n');
}

/**
 * Builds a CWE-1236-safe CSV export of the current document preparation checklist.
 */
export function buildChecklistCsv({ guide, checkedDocIds = [] }) {
  const header = ['Document', 'Status', 'Priority', 'Geography', 'Track', 'Privacy Reminder']
    .map(escapeCsvCell)
    .join(',');
  const rows = guide.checklist.map((doc) =>
    [
      doc.label,
      checkedDocIds.includes(doc.id) ? 'Ready' : 'Pending',
      doc.priority,
      guide.district ? `${guide.district}, ${guide.profile.name}` : guide.profile.name,
      guide.track.title,
      doc.privacyTip,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header, ...rows].join('\n');
}
