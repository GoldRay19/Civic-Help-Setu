/**
 * @file engine.js
 * @description Core resolution logic for jurisdiction guidance, verified vs.
 * unverified separation, document alternatives, local rumour/submission screening,
 * and safe exports (#8099).
 */

import {
  NAVIGATOR_META,
  RECORD_KINDS,
  VERIFICATION_STATUSES,
  validateNavigatorInput,
} from './schema.js';
import {
  STATE_PROFILES,
  CONFIRMED_SERVICES,
  UNVERIFIED_SUBMISSIONS,
  DOCUMENT_GUIDANCE,
  WAGE_GRIEVANCE_STEPS,
} from './catalog.js';
import {
  detectRiskyContent,
  escapeCsvCell,
  inspectClaimedUrl,
  redactSensitiveText,
  safeConfirmedTelHref,
  safeOfficialHttpsUrl,
  stripDisallowedKeys,
  toPublicServiceRecord,
} from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getStateProfile(stateId) {
  return (
    STATE_PROFILES.find((s) => s.id === stateId) ||
    STATE_PROFILES.find((s) => s.id === 'other_fallback')
  );
}

/**
 * Evaluates record freshness transparently relative to `referenceDate`.
 * Unverified/disputed/expired records keep their non-confirmed status.
 */
export function evaluateFreshness(record, referenceDate = NAVIGATOR_META.referenceDate) {
  if (!record) {
    return { status: VERIFICATION_STATUSES.VERIFY_LOCALLY, daysSinceVerified: null, label: 'Verify locally' };
  }

  if (record.recordKind === RECORD_KINDS.UNVERIFIED_SUBMISSION) {
    if (record.verificationStatus === VERIFICATION_STATUSES.DISPUTED) {
      return { status: VERIFICATION_STATUSES.DISPUTED, daysSinceVerified: null, label: 'Disputed / Rumour Alert' };
    }
    if (record.verificationStatus === VERIFICATION_STATUSES.EXPIRED) {
      return { status: VERIFICATION_STATUSES.EXPIRED, daysSinceVerified: null, label: 'Expired Notice' };
    }
    return { status: VERIFICATION_STATUSES.UNVERIFIED, daysSinceVerified: null, label: 'Unverified Submission' };
  }

  if (record.verificationStatus === VERIFICATION_STATUSES.VERIFY_LOCALLY || !record.lastVerifiedDate) {
    return { status: VERIFICATION_STATUSES.VERIFY_LOCALLY, daysSinceVerified: null, label: 'Verify locally' };
  }

  const verifiedMs = Date.parse(`${record.lastVerifiedDate}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  if (Number.isNaN(verifiedMs) || Number.isNaN(refMs)) {
    return { status: VERIFICATION_STATUSES.VERIFY_LOCALLY, daysSinceVerified: null, label: 'Verify locally' };
  }

  const days = Math.max(0, Math.floor((refMs - verifiedMs) / MS_PER_DAY));
  if (record.verificationStatus === VERIFICATION_STATUSES.STALE || days > NAVIGATOR_META.staleThresholdDays) {
    return { status: VERIFICATION_STATUSES.STALE, daysSinceVerified: days, label: `Stale (${days}d) — verify` };
  }
  if (days > NAVIGATOR_META.agingThresholdDays) {
    return { status: VERIFICATION_STATUSES.AGING, daysSinceVerified: days, label: `Aging (${days}d)` };
  }
  return { status: VERIFICATION_STATUSES.CONFIRMED, daysSinceVerified: days, label: 'Confirmed Official' };
}

/**
 * Resolves the state + district jurisdiction plan while keeping CONFIRMED official
 * records strictly segregated from UNVERIFIED submissions.
 */
export function resolveNavigationPlan(rawInput = {}, { referenceDate = NAVIGATOR_META.referenceDate } = {}) {
  const validation = validateNavigatorInput(rawInput, { sanitizeText: redactSensitiveText });
  const input = validation.normalized;
  const stateProfile = getStateProfile(input.stateId);
  const districtLabel = input.districtHint
    ? `${input.districtHint} (${stateProfile.name})`
    : `Your current district in ${stateProfile.name}`;

  const stateLabourRecord = toPublicServiceRecord({
    id: `conf-state-labour-${stateProfile.id}`,
    recordKind: RECORD_KINDS.CONFIRMED_OFFICIAL,
    verificationStatus: stateProfile.labourStatus,
    category: 'labour',
    authorityTier: 'state',
    stateId: stateProfile.id,
    title: stateProfile.labourDeptName,
    authority: stateProfile.labourDeptName,
    helpline: '',
    url: stateProfile.labourUrl,
    hours: 'Verify district counter hours locally',
    costNote: 'Official government department portal.',
    lastVerifiedDate: stateProfile.labourVerifiedDate,
    summary: `Primary State/UT labour authority for workplace closures, wage complaints, and migrant worker advisories in ${stateProfile.name}.`,
    districtRoutingNote: `${stateProfile.districtLabourOffice} — ${districtLabel}.`,
    caveat:
      stateProfile.labourStatus === VERIFICATION_STATUSES.STALE
        ? 'Last verified date is older than 180 days — verify portal URL and office notices before visiting.'
        : 'Confirm district office hours locally; never hand over original IDs to intermediaries.',
  });

  const applicableConfirmed = [
    ...(stateLabourRecord ? [stateLabourRecord] : []),
    ...CONFIRMED_SERVICES.filter((item) => item.stateId === 'all' || item.stateId === stateProfile.id)
      .map(toPublicServiceRecord)
      .filter(Boolean),
  ].map((item) => ({
    ...item,
    freshness: evaluateFreshness(item, referenceDate),
    safeUrl: safeOfficialHttpsUrl(item.url || ''),
    telHref: safeConfirmedTelHref(item.helpline || ''),
    secondaryTelHref: safeConfirmedTelHref(item.secondaryHelpline || ''),
  }));

  const unverifiedPool = UNVERIFIED_SUBMISSIONS
    .filter((item) => item.stateId === 'all' || item.stateId === stateProfile.id)
    .map(toPublicServiceRecord)
    .filter(Boolean)
    .map((item) => ({
      ...item,
      freshness: evaluateFreshness(item, referenceDate),
      safeUrl: '',
      telHref: '',
    }));

  const categoryMatches = (item) =>
    input.serviceFilter === 'all' || item.category === input.serviceFilter;

  const filteredConfirmed = applicableConfirmed.filter(categoryMatches);
  const filteredUnverified = unverifiedPool.filter(categoryMatches);

  const wageRouting =
    input.establishmentSphere === 'central_sphere'
      ? {
          primaryChannel: 'SAMADHAN (Central Labour Commissioner)',
          primaryUrl: safeOfficialHttpsUrl('https://samadhan.labour.gov.in/'),
          secondaryChannel: `${stateProfile.districtLabourOffice} & DLSA (15100)`,
          explanation:
            'Central-sphere sites (railways, ports, mines, oilfields, central PSUs, national highways) route first to SAMADHAN. Keep a private filing copy and call 15100 for free legal aid.',
        }
      : input.establishmentSphere === 'state_sphere'
        ? {
            primaryChannel: stateProfile.districtLabourOffice,
            primaryUrl: safeOfficialHttpsUrl(stateProfile.labourUrl),
            secondaryChannel: 'DLSA / NALSA (15100) · CPGRAMS for escalated delays',
            explanation: `State-sphere sites (private construction, factories, shops, garments, warehouses, domestic work) route first to the ${stateProfile.districtLabourOffice} in ${districtLabel}.`,
          }
        : {
            primaryChannel: `Start with ${stateProfile.districtLabourOffice} or call DLSA (15100)`,
            primaryUrl: safeOfficialHttpsUrl(stateProfile.labourUrl),
            secondaryChannel: 'SAMADHAN (if employer is a central PSU, railway, port, mine, or highway project)',
            explanation:
              'If you are unsure whether your worksite falls under the State or Central sphere, bring a private note of the employer/project name to the District Labour Office or DLSA (15100) to confirm jurisdiction before filing.',
          };

  const priorityActions = [];
  if (input.immediateDanger || input.medicalEmergency) {
    priorityActions.push({
      id: 'prio-112',
      severity: 'critical',
      title: input.medicalEmergency ? 'Dial 112 / 108 for emergency medical care' : 'Dial 112 immediately for physical safety',
      detail: 'If you face physical danger, coercion, detention, trafficking, or serious injury, contact 112 directly (Civic Help Setu cannot dispatch help).',
      helpline: '112',
      telHref: safeConfirmedTelHref('112'),
    });
  }
  if (input.needShelterTonight || input.disruptionType === 'natural_disaster' || input.disruptionType === 'eviction_lockout') {
    priorityActions.push({
      id: 'prio-shelter',
      severity: 'high',
      title: `Verify tonight’s official shelter via DEOC 1077${stateProfile.shelterHelpline ? ` or ${stateProfile.shelterHelpline}` : ''}`,
      detail: stateProfile.shelterNote,
      helpline: stateProfile.shelterHelpline || '1077',
      telHref: safeConfirmedTelHref(stateProfile.shelterHelpline || '1077'),
    });
  }
  if (input.disruptionType === 'wage_withheld' || input.disruptionType === 'sudden_closure' || input.docAvailability === 'withheld_by_employer') {
    priorityActions.push({
      id: 'prio-legal',
      severity: 'high',
      title: 'Call DLSA / NALSA free legal aid (15100)',
      detail:
        input.docAvailability === 'withheld_by_employer'
          ? 'If an employer or contractor is holding your original IDs, call 15100 for free confidential help recovering them without exposing details publicly.'
          : 'Get free confidential advice on unpaid wages, sudden lockout/closure claims, and document alternatives.',
      helpline: '15100',
      telHref: safeConfirmedTelHref('15100'),
    });
  }
  if (input.disruptionType === 'transport_disruption') {
    priorityActions.push({
      id: 'prio-rail',
      severity: 'standard',
      title: 'Verify official travel notices via 139 (RailMadad)',
      detail: 'Do not rely on forwarded social-media messages or paid agents promising special trains. Verify schedules on 139 or with DEOC 1077.',
      helpline: '139',
      telHref: safeConfirmedTelHref('139'),
    });
  }

  return {
    validation,
    input,
    stateProfile,
    districtLabel,
    jurisdictionTiers: [
      {
        tier: 'central',
        title: 'Central / National Layer',
        authority: 'MoLE · SAMADHAN · e-Shram (14434) · RailMadad (139) · NDMA / SACHET · NALSA (15100) · ONORC (14445)',
        note: 'Applies nationwide and handles central-sphere establishments, railway alerts, digital backups (DigiLocker), and escalated grievances (CPGRAMS).',
      },
      {
        tier: 'state',
        title: `State / UT Layer (${stateProfile.name})`,
        authority: `${stateProfile.labourDeptName} · ${stateProfile.shelterAgency}`,
        note: `${stateProfile.transportNote} ${stateProfile.rationNote}`,
      },
      {
        tier: 'district',
        title: `District Layer (${districtLabel})`,
        authority: `${stateProfile.districtLabourOffice} · DEOC (1077) · ${stateProfile.legalAidBody}`,
        note: 'Primary operational desk for confirming open temporary shelters, filing state-sphere wage complaints, emergency rations, and confidential free legal aid.',
      },
      {
        tier: 'local_body',
        title: 'Local Body / Ward / Frontline Layer',
        authority: 'Municipal Corporation / Ward Office / Gram Panchayat / Fair Price Shop',
        note: 'Local access point for DAY-NULM permanent night shelters (Rain Basera), community kitchens, and ONORC Fair Price Shops.',
      },
    ],
    priorityActions,
    confirmedServices: filteredConfirmed,
    allConfirmedServices: applicableConfirmed,
    unverifiedSubmissions: filteredUnverified,
    allUnverifiedSubmissions: unverifiedPool,
    confirmedTransportNotices: applicableConfirmed.filter((item) => item.category === 'transport'),
    unverifiedTransportNotices: unverifiedPool.filter((item) => item.category === 'transport'),
    documentGuidance: DOCUMENT_GUIDANCE,
    wageGrievanceSteps: WAGE_GRIEVANCE_STEPS,
    wageRouting,
  };
}

/**
 * Local-only screening tool for an unverified message/notice.
 * NEVER publishes to any public list, NEVER sends over network, and NEVER stores worker rosters.
 */
export function screenUnverifiedSubmission(rawText = '', { category = 'transport', claimedSourceUrl = '' } = {}) {
  const safeText = redactSensitiveText(rawText, { max: 1200, multiline: true });
  const risk = detectRiskyContent(rawText);
  const urlCheck = inspectClaimedUrl(claimedSourceUrl);

  const warnings = [];
  if (!urlCheck.provided) {
    warnings.push('No official source link provided — treat as unverified until confirmed via 1077, 139, or a .gov.in / .nic.in portal.');
  } else if (!urlCheck.isAllowlistedOfficial) {
    warnings.push('Source URL is NOT in the verified official allowlist (or does not use HTTPS). Do not trust or share as official.');
  }
  if (risk.hasPaymentOrOtpDemand) {
    warnings.push('Possible scam/exploitation cue detected (mentions fee, UPI/payment, or OTP). Official relief services do not ask for OTP or broker fees.');
  }
  if (risk.hasIdentityDoc) {
    warnings.push('Sensitive identity/financial pattern detected and redacted. Never collect or submit identity documents publicly.');
  }
  if (risk.hasImmigrationDetails) {
    warnings.push('Immigration/passport/visa language detected. Do NOT share immigration or employment status publicly.');
  }
  if (risk.hasWorkerListPattern) {
    warnings.push('Possible worker list / roster detected. Civic Help Setu does NOT publish or accept worker lists.');
  }

  let assessment = 'unverified_hold';
  if (risk.hasPaymentOrOtpDemand || risk.hasWorkerListPattern) {
    assessment = 'high_risk_do_not_publish';
  } else if (urlCheck.isAllowlistedOfficial && !risk.hasRisk) {
    assessment = 'official_domain_verify_manually';
  }

  return {
    isPublicView: false,
    recordKind: RECORD_KINDS.UNVERIFIED_SUBMISSION,
    verificationStatus:
      assessment === 'high_risk_do_not_publish'
        ? VERIFICATION_STATUSES.DISPUTED
        : VERIFICATION_STATUSES.UNVERIFIED,
    category,
    assessment,
    redactedExcerpt: safeText,
    urlCheck,
    risk,
    warnings,
    nextStep:
      'Private check only — NOT published. Confirm directly with DEOC (1077), RailMadad (139), District Labour Office, or DLSA (15100).',
  };
}

/**
 * Generates a private, redacted personal support checklist export (TXT/JSON).
 * Always marks `isPublicView: false` and strips disallowed keys and PII.
 */
export function buildPrivatePlanExport(plan, privateNotes = '') {
  const safeNotes = redactSensitiveText(privateNotes, { max: 800, multiline: true });
  const risk = detectRiskyContent(privateNotes);
  const payload = stripDisallowedKeys({
    isPublicView: false,
    exportedAt: new Date().toISOString().slice(0, 10),
    issueNumber: NAVIGATOR_META.issueNumber,
    disclaimer:
      'Private personal planning summary generated locally. Not an official government document, application, or worker list. Do not publish publicly.',
    state: plan.stateProfile.name,
    districtLabel: plan.districtLabel,
    establishmentSphere: plan.input.establishmentSphere,
    disruptionType: plan.input.disruptionType,
    docAvailability: plan.input.docAvailability,
    wageRoutingPrimary: plan.wageRouting.primaryChannel,
    confirmedContacts: plan.allConfirmedServices.map((s) => ({
      title: s.title,
      category: s.category,
      helpline: s.helpline || null,
      officialUrl: s.safeUrl || null,
      verificationStatus: s.freshness.status,
      lastVerifiedDate: s.lastVerifiedDate || null,
    })),
    excludedUnverifiedCount: plan.allUnverifiedSubmissions.length,
    privateNotesRedacted: safeNotes,
    privacyWarning: risk.hasRisk ? `Sensitive items redacted: ${risk.categories.join(', ')}` : null,
  });

  const textLines = [
    'Emergency Migrant-Worker Support Checklist (Private · Local Only)',
    'NOT a government portal, ticket, or public worker list.',
    '----------------------------------------------------------------',
    `Jurisdiction: ${payload.districtLabel}`,
    `Disruption: ${payload.disruptionType} | Docs: ${payload.docAvailability}`,
    `Primary Wage Pathway: ${payload.wageRoutingPrimary}`,
    '',
    'Confirmed Official Contacts (Unverified submissions excluded):',
    ...payload.confirmedContacts.map(
      (c) => `- ${c.title} [${c.verificationStatus}]${c.helpline ? ` | Helpline: ${c.helpline}` : ''}${c.officialUrl ? ` | ${c.officialUrl}` : ''}`,
    ),
    '',
    safeNotes ? `Personal Notes (redacted): ${safeNotes}` : 'Personal Notes: (none)',
  ];

  return { payload, text: textLines.join('\n') };
}

/**
 * Exports CONFIRMED official services only as a formula-safe CSV (CWE-1236).
 * Strictly excludes unverified submissions, private notes, and any personal data.
 */
export function buildConfirmedServicesCsv(services = []) {
  const headers = [
    'id',
    'title',
    'category',
    'authority_tier',
    'state_scope',
    'helpline',
    'official_https_url',
    'verification_status',
    'last_verified_date',
  ];

  const confirmedOnly = services.filter(
    (s) => s && s.recordKind === RECORD_KINDS.CONFIRMED_OFFICIAL && s.isPublicView !== false,
  );

  const rows = confirmedOnly.map((s) =>
    [
      s.id,
      s.title,
      s.category,
      s.authorityTier,
      s.stateId,
      s.helpline || '',
      safeOfficialHttpsUrl(s.safeUrl || s.url || ''),
      s.freshness?.status || s.verificationStatus,
      s.lastVerifiedDate || '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}
