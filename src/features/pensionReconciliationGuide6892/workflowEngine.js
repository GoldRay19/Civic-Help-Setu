/**
 * @file workflowEngine.js
 * @description Pure, deterministic routing, freshness evaluation, payment-cycle reconciliation,
 * checklist generation, status search, redacted packet/draft builders, and safe exports
 * for Issue #6892.
 */

import {
  CATALOG_AS_OF_DATE,
  CATALOG_VERSION,
  CORRECTION_CATEGORIES,
  CORRECTION_CATEGORY_IDS,
  CYCLE_STATUS_IDS,
  FRESHNESS_THRESHOLDS_DAYS,
  ISSUE_NUMBER,
  ISSUE_SCENARIOS,
  isValidIsoDate,
  isValidMonth,
  PENSION_TRACKS,
  validateSelection,
} from './schema.js';
import {
  detectSensitiveData,
  maskReferenceLast4,
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizeOfficialUrl,
  toPublicCatalogRecord,
} from './privacy.js';
import {
  NON_GOVERNMENT_NOTICE,
  OFFICIAL_SOURCES,
  SOURCE_MAP,
  STATE_PROFILES,
  STATUS_EXPLAINERS,
} from './sources.js';

const MS_PER_DAY = 86_400_000;
const VALID_STATE_CODES = STATE_PROFILES.map((profile) => profile.code);

function parseUtcDayMs(isoDate) {
  return Date.parse(`${isoDate}T00:00:00Z`);
}

function getEffectiveAsOfDate(asOfDate) {
  return isValidIsoDate(asOfDate) ? asOfDate : CATALOG_AS_OF_DATE;
}

export function getStateProfile(stateCode) {
  return STATE_PROFILES.find((item) => item.code === stateCode) || STATE_PROFILES[STATE_PROFILES.length - 1];
}

export function evaluateSourceFreshness(source, asOfDate = CATALOG_AS_OF_DATE) {
  const effectiveAsOf = getEffectiveAsOfDate(asOfDate);
  const thresholds = FRESHNESS_THRESHOLDS_DAYS[source?.sourceKind] || { aging: 45, outdated: 90 };
  const verifiedDate = source?.lastVerifiedDate;
  const status = source?.verificationStatus || 'unavailable';

  if (status === 'out_of_scope') {
    return {
      state: 'out_of_scope',
      ageDays: null,
      thresholds,
      badgeLabel: 'Out of scope (boundary)',
      guidance: 'This body handles verification or forwarding only, not direct fund release.',
    };
  }

  if (status === 'unavailable') {
    return {
      state: 'unavailable',
      ageDays: isValidIsoDate(verifiedDate)
        ? Math.max(0, Math.floor((parseUtcDayMs(effectiveAsOf) - parseUtcDayMs(verifiedDate)) / MS_PER_DAY))
        : null,
      thresholds,
      badgeLabel: 'Unavailable / lookup gap',
      guidance: 'Do not interpret an unavailable or login-gated portal as pension rejection. Confirm via passbook and official office receipt.',
    };
  }

  if (status === 'conflicting') {
    return {
      state: 'conflicting',
      ageDays: isValidIsoDate(verifiedDate)
        ? Math.max(0, Math.floor((parseUtcDayMs(effectiveAsOf) - parseUtcDayMs(verifiedDate)) / MS_PER_DAY))
        : null,
      thresholds,
      badgeLabel: 'Conflicting / split rule',
      guidance: 'Multiple official domains, departments, or schedules exist. Verify the applicable circular carefully.',
    };
  }

  if (status === 'outdated') {
    return {
      state: 'outdated',
      ageDays: isValidIsoDate(verifiedDate)
        ? Math.max(0, Math.floor((parseUtcDayMs(effectiveAsOf) - parseUtcDayMs(verifiedDate)) / MS_PER_DAY))
        : null,
      thresholds,
      badgeLabel: 'Outdated / superseded',
      guidance: 'Legacy reference retained only to warn against stale bookmarks. Switch to the current official portal.',
    };
  }

  if (!isValidIsoDate(verifiedDate)) {
    return {
      state: 'unavailable',
      ageDays: null,
      thresholds,
      badgeLabel: 'Verification date missing',
      guidance: 'Treat this entry as unverified until a maintainer records a valid verification date.',
    };
  }

  const ageDays = Math.floor((parseUtcDayMs(effectiveAsOf) - parseUtcDayMs(verifiedDate)) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      state: 'aging',
      ageDays: 0,
      thresholds,
      badgeLabel: 'Review date ahead of clock',
      guidance: 'Catalog review date is ahead of the selected device date; check the official site directly.',
    };
  }

  if (ageDays > thresholds.outdated) {
    return {
      state: 'outdated',
      ageDays,
      thresholds,
      badgeLabel: `Outdated (${ageDays}d since review)`,
      guidance: `Exceeded the ${thresholds.outdated}-day freshness window for ${source.sourceKind.replace(/_/g, ' ')}. Re-verify directly.`,
    };
  }

  if (ageDays > thresholds.aging) {
    return {
      state: 'aging',
      ageDays,
      thresholds,
      badgeLabel: `Aging (${ageDays}d since review)`,
      guidance: `Approaching the ${thresholds.outdated}-day review limit; confirm current notices before relying on timelines.`,
    };
  }

  if (status === 'partial') {
    return {
      state: 'partial',
      ageDays,
      thresholds,
      badgeLabel: `Partial coverage (${ageDays}d ago)`,
      guidance: 'Verified recently, though local exceptions or backend lookup limits still apply.',
    };
  }

  return {
    state: 'fresh',
    ageDays,
    thresholds,
    badgeLabel: `Verified (${ageDays}d ago)`,
    guidance: `Within the ${thresholds.aging}-day review window as of ${effectiveAsOf}.`,
  };
}

function hydrateSources(sourceIds, asOfDate) {
  const seen = new Set();
  const out = [];
  for (const id of sourceIds) {
    if (!id || seen.has(id)) continue;
    const raw = SOURCE_MAP[id];
    if (!raw) continue;
    seen.add(id);
    const pub = toPublicCatalogRecord(raw);
    if (!pub) continue;
    out.push({
      ...pub,
      freshness: evaluateSourceFreshness(pub, asOfDate),
    });
  }
  return out;
}

export function buildDocumentChecklist(rawSelection) {
  const selection = validateSelection(rawSelection, VALID_STATE_CODES);
  const items = [
    {
      id: 'ppo-sanction-copy',
      label: 'Copy of PPO / sanction order or beneficiary ID acknowledgement (original for counter visit)',
      whyNeeded: 'Proves entitlement, scheme track, and authorized monthly rate without relying on verbal claims.',
      privacyReminder: 'Do not upload full PPO/beneficiary scans here; record at most the last 4 characters.',
    },
    {
      id: 'passbook-statement',
      label: 'Updated bank passbook pages or stamped statement covering 2 cycles before and all missing cycles',
      whyNeeded: 'Shows exact last credit date, any silent reversal, or missing component share.',
      privacyReminder: 'Keep full account numbers, IFSC, and balances offline.',
    },
    {
      id: 'cycle-reconciliation-sheet',
      label: 'Shortfall summary (expected vs credited per cycle with dates)',
      whyNeeded: 'Helps the treasury, PDA bank, or grievance officer verify the exact unpaid months quickly.',
      privacyReminder: 'Use the Reconciliation tab locally — zero upload required.',
    },
  ];

  if (selection.scenario === 'life_cert_hold' || selection.lifeCertCompleted !== 'yes') {
    items.push({
      id: 'life-cert-receipt',
      label: 'Life certificate / Jeevan Pramaan Pramaan ID receipt or annual physical verification slip',
      whyNeeded: 'Confirms annual survival verification; state schemes like RajSSP require separate physical verification proof.',
      privacyReminder: 'Do not store biometrics or Aadhaar VID in any public note.',
    });
  }

  if (selection.scenario === 'bank_dbt_reject' || selection.bankChangedRecently === 'yes') {
    items.push({
      id: 'npci-kyc-proof',
      label: 'Bank branch confirmation of active KYC, updated IFSC, and NPCI Aadhaar-seeding status',
      whyNeeded: 'Resolves silent DBT rejection loops between PFMS/treasury and receiving bank.',
      privacyReminder: 'Carry ID directly to the bank; never share OTPs or PINs.',
    });
  }

  if (selection.track === 'defence_sparsh') {
    items.push({
      id: 'sparsh-migration-status',
      label: 'SPARSH migration intimation / legacy DPDO or bank pension slip',
      whyNeeded: 'Separates SPARSH-migrated accounts from legacy bank/DPDO disbursement tracks.',
      privacyReminder: 'Keep service/PPO numbers off public issue trackers.',
    });
  }

  if (selection.track === 'epfo_eps95') {
    items.push({
      id: 'epfo-region-slip',
      label: 'EPFO Regional PF Office name and masked PPO / pension slip reference',
      whyNeeded: 'Directs EPFiGMS tickets to the responsible Regional PF Commissioner.',
      privacyReminder: 'Enter UAN/PPO only directly on official epfigms.gov.in.',
    });
  }

  if (selection.track === 'nps_pfrda') {
    items.push({
      id: 'nps-cra-asp-details',
      label: 'Name of assigned CRA (Protean / KFin / CAMS) and Annuity Service Provider (ASP) policy reference',
      whyNeeded: 'Separates CRA exit-processing holds from post-purchase annuity insurer delays.',
      privacyReminder: 'Never post PRAN or DOB in public forums.',
    });
  }

  if (selection.track === 'railways_arpan') {
    items.push({
      id: 'railway-zone-accounts',
      label: 'Concerned Zonal / Divisional Railway Personnel & Accounts office note',
      whyNeeded: 'ARPAN records are decentralized across railway zones.',
      privacyReminder: 'Keep service records private.',
    });
  }

  if (selection.scenario === 'reversal_or_duplicate') {
    items.push({
      id: 'written-recovery-memo',
      label: 'Written, signed recovery/duplicate-hold notice with itemized calculation',
      whyNeeded: 'Establishes exact basis for hold before consenting to any deduction or adjustment.',
      privacyReminder: 'Consider free DLSA/NALSA legal-aid review before signing disputed recovery consents.',
    });
  }

  if (selection.scenario === 'interstate_transfer') {
    items.push({
      id: 'transfer-lpc-ack',
      label: 'Last Payment Certificate (LPC) / account-transfer acknowledgement from old disbursing office',
      whyNeeded: 'Prevents overlapping-month gaps or duplicate-beneficiary flags during relocation.',
      privacyReminder: 'Keep address and transfer letters offline.',
    });
  }

  if (selection.scenario === 'deceased_arrears') {
    items.push({
      id: 'death-claim-packet',
      label: 'Death certificate copy, claimant ID/bank proof, and nomination / legal-heir documents',
      whyNeeded: 'Required by the sanctioning authority for lifetime arrears and family pension transition.',
      privacyReminder: 'Submit original/self-attested documents strictly at the official authority counter.',
    });
  }

  if (selection.grievanceProgress !== 'not_started') {
    items.push({
      id: 'prior-grievance-ack',
      label: 'Stamped counter receipt or online ticket date from prior bank/office enquiry',
      whyNeeded: 'Demonstrates elapsed 30-day banking wait (needed for RBI CMS) or departmental escalation history.',
      privacyReminder: 'Store only the last 4 characters of ticket numbers here.',
    });
  }

  if (selection.stateCode === 'DL' && selection.track === 'social_welfare' && selection.subScheme === 'widow') {
    items.push({
      id: 'delhi-wcd-routing',
      label: 'Confirm application is tagged under WCD Delhi (not Social Welfare Dept.)',
      whyNeeded: 'Prevents misrouted complaints in NCT of Delhi’s split-department setup.',
      privacyReminder: 'Keep district office slips offline.',
    });
  }

  return items;
}

export function resolvePensionRoute(rawSelection, asOfDate = CATALOG_AS_OF_DATE) {
  const selection = validateSelection(rawSelection, VALID_STATE_CODES);
  const effectiveAsOf = getEffectiveAsOfDate(asOfDate);
  const stateProfile = getStateProfile(selection.stateCode);
  const trackMeta = PENSION_TRACKS.find((item) => item.id === selection.track) || PENSION_TRACKS[0];
  const scenarioMeta = ISSUE_SCENARIOS.find((item) => item.id === selection.scenario) || ISSUE_SCENARIOS[0];

  const primaryIds = [];
  const secondaryIds = [];
  const warnings = [];
  const decisionCallouts = [];

  if (selection.track === 'social_welfare') {
    if (selection.stateCode === 'DL') {
      if (selection.subScheme === 'widow') {
        primaryIds.push('dl-wcd', 'dl-pgms');
        secondaryIds.push('dl-social-welfare');
        warnings.push('Delhi split-department rule: Widow / Women-in-Distress pensions are handled by WCD Delhi, not the Social Welfare Department.');
      } else {
        primaryIds.push('dl-social-welfare', 'dl-pgms');
        secondaryIds.push('dl-wcd');
        warnings.push('Delhi split-department rule: Old-Age & Disability pensions go to Social Welfare Delhi; Widow pensions go to WCD Delhi.');
      }
      if (selection.ndmcArea === 'yes') {
        secondaryIds.push('ndmc-local-pension');
        warnings.push('NDMC boundary check: confirm whether your pension is administered by NDMC locally or GNCTD.');
      }
    } else {
      primaryIds.push(...stateProfile.socialSources);
    }

    secondaryIds.push('nsap-dord', 'pfms-gov', 'district-treasury-gap');
    if (selection.stateCode === 'OTHER' || stateProfile.socialSources.length === 0) {
      warnings.push(`No dedicated State welfare portal is pinned for ${stateProfile.name} in this catalog. Confirm via your District Social Welfare Officer and Central NSAP guidelines.`);
    }
    if (selection.stateCode === 'UP') {
      warnings.push('Quarterly payout cycle: UP SSPY social pensions often credit quarterly. Check whether the cycle window has closed before logging a single month as missing.');
    }
    if (selection.stateCode === 'RJ') {
      warnings.push('Separate verification rule: RajSSP requires annual physical verification — Jeevan Pramaan alone may not clear a hold.');
    }
    if (selection.stateCode === 'KL') {
      decisionCallouts.push('In Kerala, local Grama Panchayats / Municipalities / Corporations actively manage Sevana mustering and beneficiary updates.');
    }
    if (selection.stateCode === 'WB') {
      warnings.push('Public lookup unavailable: West Bengal Jai Bangla status pages face intermittent availability. Cross-check at your BDO, SDO, or Municipal desk with passbook proof.');
    }
    if (selection.stateCode === 'TG') {
      warnings.push('HTTPS link gap: legacy Telangana Aasara web URL appeared only over plain HTTP and is excluded here for safety. Confirm directly at your Mandal/Municipal office.');
    }
    secondaryIds.push('nsap-legacy-nic', 'pfms-nic');
    if (selection.setting === 'rural' && selection.stateCode !== 'KL') {
      secondaryIds.push('gram-panchayat-bdo-boundary');
    }
  } else if (selection.track === 'central_civil') {
    primaryIds.push('cpao-civil', 'doppw-pensioners-portal', 'cpengrams-central');
    secondaryIds.push('bhavishya-tracking', 'jeevan-pramaan');
    if (selection.scenario === 'sanctioned_unpaid') {
      primaryIds.unshift('bhavishya-tracking');
      decisionCallouts.push('Track pre-credit authorization and PPO dispatch milestones on Bhavishya before filing a post-retirement bank complaint.');
    }
  } else if (selection.track === 'defence_sparsh') {
    primaryIds.push('sparsh-defence', 'cpengrams-central');
    secondaryIds.push('jeevan-pramaan', 'doppw-pensioners-portal');
    if (selection.sparshMigrated === 'no') {
      warnings.push('Legacy defence track: confirm life certificate and slip requests with your disbursing bank CPPC or DPDO rather than SPARSH.');
    } else if (selection.sparshMigrated === 'unsure') {
      warnings.push('Migration split: verify whether your PPO has migrated to SPARSH before submitting a life certificate or grievance, to avoid duplicate or misrouted tickets.');
    }
  } else if (selection.track === 'railways_arpan') {
    primaryIds.push('railways-arpan', 'cpengrams-central');
    secondaryIds.push('jeevan-pramaan', 'doppw-pensioners-portal');
    warnings.push('Decentralized records: Indian Railways ARPAN records sit with Zonal/Divisional Accounts & Personnel offices rather than a single national unauthenticated ledger.');
  } else if (selection.track === 'epfo_eps95') {
    primaryIds.push('epfo-eps95', 'epfigms-grievance');
    secondaryIds.push('jeevan-pramaan', 'csc-directory');
    decisionCallouts.push('EPFO EPS-95 grievances route to the Regional PF Commissioner through EPFiGMS — not CPENGRAMS or State welfare portals.');
  } else if (selection.track === 'nps_pfrda') {
    primaryIds.push('pfrda-pension-sahayak', 'nps-trust', 'protean-cra-current');
    secondaryIds.push('nsdl-cra-legacy');
    warnings.push('URL migration & CRA split: legacy npscra.nsdl.co.in moved to Protean CRA, and subscribers may instead belong to KFin or CAMS CRA.');
  } else if (selection.track === 'state_employee') {
    primaryIds.push(...stateProfile.employeeSources);
    secondaryIds.push('district-treasury-gap', 'jeevan-pramaan');
    if (selection.stateCode === 'TN') {
      warnings.push('Migrated official URL: AG (A&E) Tamil Nadu moved from agae.tn.nic.in to cag.gov.in/ae/tamil-nadu/en. Do not rely on stale bookmarks.');
    }
    if (stateProfile.employeeSources.length === 0) {
      warnings.push(`No State AG/Treasury URL is pinned for ${stateProfile.name} in this catalog. Contact your Drawing & Disbursing Officer (DDO) or District Treasury directly.`);
    }
  } else if (selection.track === 'local_body_staff') {
    if (selection.stateCode === 'DL' && selection.ndmcArea === 'yes') {
      primaryIds.push('ndmc-local-pension');
    } else {
      primaryIds.push('gram-panchayat-bdo-boundary');
      warnings.push('Municipal / Local-Body staff pensions are maintained separately by each Municipal Corporation, Council, or Cantonment Board pension cell (NDMC is listed solely as one urban example).');
    }
    secondaryIds.push('district-treasury-gap', 'ndmc-local-pension');
  }

  // Always include banking regulator, assisted access, and free legal aid at secondary level.
  if (selection.scenario === 'bank_dbt_reject' || selection.bankChangedRecently === 'yes' || selection.grievanceProgress === 'bank_overdue') {
    primaryIds.push('rbi-cms');
  } else {
    secondaryIds.push('rbi-cms');
  }
  secondaryIds.push('csc-directory', 'nalsa-legal-aid');

  if (selection.lifeCertCompleted === 'no') {
    decisionCallouts.push('Complete annual life certificate or State-mandated physical verification first — many missed cycles pause automatically until renewal syncs.');
  } else if (selection.lifeCertCompleted === 'unsure') {
    decisionCallouts.push('Confirm whether annual verification is active for your specific authority; a Jeevan Pramaan ID alone does not always guarantee sync.');
  }

  if (selection.bankChangedRecently === 'yes') {
    decisionCallouts.push('Because your bank/IFSC changed recently, check both the old and new passbook plus NPCI Aadhaar mapper status to prevent misrouted DBT credits.');
  }

  if (selection.grievanceProgress === 'bank_overdue') {
    decisionCallouts.push('Because 30+ days elapsed since a written bank/PDA enquiry, you may escalate banking-channel delay directly to the RBI Integrated Ombudsman (cms.rbi.org.in).');
  }

  if (selection.scenario === 'reversal_or_duplicate') {
    warnings.push('Do not sign blanket recovery consent without receiving an itemized written calculation notice from the issuing authority.');
  }

  const primarySources = hydrateSources(primaryIds, effectiveAsOf);
  const secondarySources = hydrateSources(
    secondaryIds.filter((id) => !primaryIds.includes(id)),
    effectiveAsOf,
  );

  // Surface freshness warnings automatically if any primary source is conflicting/outdated/unavailable.
  for (const src of primarySources) {
    if (src.freshness.state === 'outdated' || src.freshness.state === 'unavailable') {
      warnings.push(`Source status alert (${src.title}): ${src.freshness.badgeLabel}. ${src.freshness.guidance}`);
    }
  }

  const processStages = [
    {
      step: 1,
      title: 'Confirm Authority & Payment Cycle',
      detail: `Verify that your case belongs under ${trackMeta.shortLabel} (${stateProfile.name}) and confirm the published cycle before flagging a missing credit. ${stateProfile.cycleNote}`,
    },
    {
      step: 2,
      title: 'Verify Passbook, Reversals & Life Verification',
      detail: 'Update your bank passbook across prior and current cycles, check for returned/reversed credits or partial Central/State components, and confirm annual life certificate / physical verification status.',
    },
    {
      step: 3,
      title: 'Check Official Portal & Bank Return Remarks',
      detail: selection.track === 'social_welfare'
        ? 'Check your State social portal and PFMS (pfms.gov.in) if DBT-routed. If online lookup is unavailable, ask the local office for a stamped status slip.'
        : 'Check the official authority portal listed below and ask your disbursing bank CPPC/branch for any SSA, IFSC, KYC, or NPCI return remark.',
    },
    {
      step: 4,
      title: 'Lodge Written Enquiry & Collect Dated Receipt',
      detail: `If unexplained, submit a concise written enquiry to the bank/PDA or ${stateProfile.districtOffice} with your shortfall summary and keep the stamped acknowledgement or portal ticket date.`,
    },
    {
      step: 5,
      title: 'Escalate Through the Official Channel',
      detail: selection.grievanceProgress === 'bank_overdue'
        ? 'With 30+ days elapsed on a bank-side written complaint, file via RBI CMS (cms.rbi.org.in). Government sanction/PPO holds go to the authority grievance portal.'
        : 'Escalate government sanction/PPO holds to the official authority grievance portal; wait 30 days after a written bank complaint before escalating banking delays to RBI CMS.',
    },
  ];

  const safeEscalationOptions = [
    {
      order: 1,
      label: 'Disbursing Bank Branch / CPPC (Written Enquiry)',
      when: 'First step for silent credit failures, KYC/IFSC mismatches, NPCI Aadhaar mapping, or delayed DR/arrears after SSA receipt.',
      note: 'Always retain a dated acknowledgement slip; never share OTPs, ATM PINs, or blank signed forms.',
    },
    {
      order: 2,
      label: `${stateProfile.districtOffice}`,
      when: 'Sanction holds, missing scroll dates, returned-bill remarks, annual physical verification sync, or local-body forwarding gaps.',
      note: stateProfile.localBodyNote,
    },
    {
      order: 3,
      label: 'Official Online Grievance Portal (Scheme-Specific)',
      when: 'If field offices do not resolve the discrepancy: CPENGRAMS (Central), EPFiGMS (EPS-95), Pension Sahayak (NPS/UPS/APY), or State portal (Aaple Sarkar, Jansunwai, Janaspandana, CM Cell, PGMS).',
      note: 'Match the portal strictly to your pension track to avoid out-of-jurisdiction closure.',
    },
    {
      order: 4,
      label: 'RBI Integrated Ombudsman (cms.rbi.org.in)',
      when: 'Banking-channel pension delays or uncredited reversals unresolved 30 days after written bank complaint.',
      note: 'Banking deficiencies only — does not adjudicate government eligibility or PPO issuance.',
    },
    {
      order: 5,
      label: 'Free Legal Aid (SLSA / DLSA / NALSA) & Lok Adalat',
      when: 'Prolonged unresolved denial, disputed recovery/overpayment notices, or deceased-pensioner family transition deadlocks.',
      note: 'Statutory eligibility is verified by your District Legal Services Authority.',
    },
  ];

  const uniqueWarnings = [...new Set(warnings)];

  return {
    catalogVersion: CATALOG_VERSION,
    asOfDate: effectiveAsOf,
    selection,
    trackMeta,
    stateProfile,
    scenarioMeta,
    primarySources,
    secondarySources,
    processStages,
    warnings: uniqueWarnings,
    decisionCallouts,
    safeEscalationOptions,
    localBodyBoundary: stateProfile.localBodyNote,
    disbursementCycleNote: stateProfile.cycleNote,
    requiredDocuments: buildDocumentChecklist(selection),
  };
}

export function validateReconciliationCycle(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const fieldErrors = {};

  if (!isValidMonth(input.month)) {
    fieldErrors.month = 'Enter a valid payment month in YYYY-MM format (for example, 2026-10).';
  }

  const expectedRaw = String(input.expectedRupees ?? '').trim();
  const receivedRaw = String(input.receivedRupees ?? '').trim();
  const expected = expectedRaw === '' ? NaN : Number(expectedRaw);
  const received = receivedRaw === '' ? NaN : Number(receivedRaw);

  if (!Number.isFinite(expected) || expected <= 0) {
    fieldErrors.expectedRupees = 'Enter a positive expected rupee amount greater than 0.';
  } else if (expected > 10_000_000) {
    fieldErrors.expectedRupees = 'Amount exceeds the sanity limit for a single monthly cycle.';
  }

  if (!Number.isFinite(received) || received < 0) {
    fieldErrors.receivedRupees = 'Enter a received rupee amount of 0 or more.';
  } else if (received > 10_000_000) {
    fieldErrors.receivedRupees = 'Amount exceeds the sanity limit for a single monthly cycle.';
  }

  const status = CYCLE_STATUS_IDS.includes(input.status) ? input.status : '';
  if (!status) {
    fieldErrors.status = 'Select a valid cycle status.';
  }

  if (!fieldErrors.expectedRupees && !fieldErrors.receivedRupees && status) {
    if (status === 'credited' && received < expected) {
      fieldErrors.status = 'Use "Short / partial credit" or "Missing / unpaid" when received is less than expected.';
    } else if ((status === 'missing' || status === 'reversed') && received > 0) {
      fieldErrors.receivedRupees = 'Received amount should be 0 for missing or fully reversed cycles.';
    } else if (status === 'overpaid' && received <= expected) {
      fieldErrors.receivedRupees = 'Received amount must exceed expected for an extra / duplicate credit entry.';
    }
  }

  const rawRef = String(input.referenceHint ?? '');
  const sensitiveInRef = detectSensitiveData(rawRef);

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      warnings: sensitiveInRef.map((item) => `Sensitive ${item.label} detected in reference field — only last 4 characters are kept.`),
      entry: null,
    };
  }

  const entry = {
    id: typeof input.id === 'string' && input.id.trim()
      ? input.id.trim().slice(0, 64)
      : `cycle-${input.month}-${Date.now().toString(36)}`,
    month: input.month,
    expectedRupees: Math.round(expected * 100) / 100,
    receivedRupees: Math.round(received * 100) / 100,
    status,
    referenceHint: maskReferenceLast4(rawRef),
    isSynthetic: input.isSynthetic === true,
    isPublicView: false,
  };

  return {
    ok: true,
    fieldErrors: {},
    warnings: sensitiveInRef.map((item) => `Detected ${item.label} — stored only as masked last 4 characters.`),
    entry,
  };
}

export function summarizeReconciliation(entries) {
  const list = Array.isArray(entries) ? entries : [];
  let expectedPaise = 0;
  let receivedPaise = 0;
  let shortfallPaise = 0;
  let overpaidPaise = 0;
  let oldestAffectedMonth = null;
  let hasSynthetic = false;

  const counts = {
    credited: 0,
    short: 0,
    missing: 0,
    reversed: 0,
    pending: 0,
    overpaid: 0,
  };

  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const exp = Number.isFinite(Number(row.expectedRupees)) ? Math.max(0, Math.round(Number(row.expectedRupees) * 100)) : 0;
    const rec = Number.isFinite(Number(row.receivedRupees)) ? Math.max(0, Math.round(Number(row.receivedRupees) * 100)) : 0;
    expectedPaise += exp;
    receivedPaise += rec;
    if (rec < exp) {
      shortfallPaise += exp - rec;
      if (isValidMonth(row.month) && (!oldestAffectedMonth || row.month < oldestAffectedMonth)) {
        oldestAffectedMonth = row.month;
      }
    } else if (rec > exp) {
      overpaidPaise += rec - exp;
    }
    if (Object.prototype.hasOwnProperty.call(counts, row.status)) {
      counts[row.status] += 1;
    }
    if (row.isSynthetic === true) hasSynthetic = true;
  }

  return {
    cycleCount: list.length,
    totalExpected: expectedPaise / 100,
    totalReceived: receivedPaise / 100,
    netShortfall: shortfallPaise / 100,
    overpaidTotal: overpaidPaise / 100,
    affectedCycles: counts.short + counts.missing + counts.reversed + counts.pending,
    counts,
    oldestAffectedMonth,
    hasSynthetic,
    isPublicView: false,
  };
}

export function filterStatusExplainers(query = '', category = 'all') {
  const q = String(query || '').trim().toLowerCase();
  const cat = String(category || 'all').trim().toLowerCase();
  return STATUS_EXPLAINERS.filter((item) => {
    if (cat && cat !== 'all' && item.category.toLowerCase() !== cat) return false;
    if (!q) return true;
    return (
      item.code.toLowerCase().includes(q)
      || item.category.toLowerCase().includes(q)
      || item.meaning.toLowerCase().includes(q)
      || item.doesNotProve.toLowerCase().includes(q)
      || item.nextStep.toLowerCase().includes(q)
    );
  });
}

export function buildEscalationPacketDraft(rawSelection, entries, checkedDocIds, privateNotes = '', asOfDate = CATALOG_AS_OF_DATE) {
  const route = resolvePensionRoute(rawSelection, asOfDate);
  const summary = summarizeReconciliation(entries);
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const readyCount = route.requiredDocuments.filter((doc) => checkedSet.has(doc.id)).length;
  const redactedNotes = redactSensitiveText(privateNotes, 600);

  const lines = [
    `PENSION RECONCILIATION SUMMARY (LOCAL PRIVATE DRAFT — ISSUE #${ISSUE_NUMBER})`,
    'Visibility: PRIVATE LOCAL DRAFT (isPublicView: false) — DO NOT POST PUBLICLY',
    `Notice: ${NON_GOVERNMENT_NOTICE}`,
    `Catalog Version: ${route.catalogVersion} | Reviewed: ${route.asOfDate}`,
    '',
    `Track: ${route.trackMeta.label}`,
    `State / UT: ${route.stateProfile.name}`,
    `Scenario: ${route.scenarioMeta.label}`,
    `District / Field Authority: ${route.stateProfile.districtOffice}`,
    '',
    `Cycles Logged: ${summary.cycleCount}${summary.hasSynthetic ? ' (includes synthetic demo entries)' : ''}`,
    `Total Expected: Rs ${summary.totalExpected.toFixed(2)}`,
    `Total Received: Rs ${summary.totalReceived.toFixed(2)}`,
    `Total Shortfall: Rs ${summary.netShortfall.toFixed(2)}`,
    summary.overpaidTotal > 0 ? `Overpaid / Duplicate Flagged: Rs ${summary.overpaidTotal.toFixed(2)}` : null,
    summary.oldestAffectedMonth ? `Oldest Affected Cycle: ${summary.oldestAffectedMonth}` : null,
    `Documents Marked Ready: ${readyCount} / ${route.requiredDocuments.length}`,
    '',
    'Redacted Personal Notes:',
    redactedNotes || '(none)',
    '',
    'Primary Official Portals to Verify:',
    ...route.primarySources.map(
      (s) => `- ${s.title} (${s.issuingAuthority}) — ${s.url || 'No verified HTTPS portal pinned'} [${s.freshness.badgeLabel}]`,
    ),
  ].filter((line) => line !== null);

  return {
    text: lines.join('\n'),
    isPublicView: false,
    redactedNoteCount: detectSensitiveData(privateNotes).length,
  };
}

export function buildCorrectionReportDraft(rawInput, asOfDate = CATALOG_AS_OF_DATE) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const fieldErrors = {};

  const sourceId = typeof input.sourceId === 'string' ? input.sourceId.trim() : '';
  const source = SOURCE_MAP[sourceId] || null;
  if (!source) {
    fieldErrors.sourceId = 'Choose an official source entry from the catalog.';
  }

  const category = typeof input.category === 'string' ? input.category.trim() : '';
  if (!CORRECTION_CATEGORY_IDS.includes(category)) {
    fieldErrors.category = 'Choose an issue category for the correction report.';
  }

  const rawDescription = typeof input.description === 'string' ? input.description : '';
  const sensitiveMatches = detectSensitiveData(rawDescription);
  const cleanDescription = redactSensitiveText(rawDescription, 600);
  if (cleanDescription.length < 15) {
    fieldErrors.description = 'Describe what changed in at least 15 characters (without personal data).';
  }

  const rawUrl = typeof input.officialUrl === 'string' ? input.officialUrl.trim() : '';
  let safeUrl = null;
  if (rawUrl) {
    safeUrl = sanitizeOfficialUrl(rawUrl);
    if (!safeUrl) {
      fieldErrors.officialUrl = 'Only credential-free HTTPS URLs on allowlisted official government/regulator domains are accepted.';
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      warnings: sensitiveMatches.map((m) => `Sensitive ${m.label} detected — remove personal data before submitting externally.`),
      draft: null,
    };
  }

  const categoryMeta = CORRECTION_CATEGORIES.find((item) => item.id === category);
  const effectiveAsOf = getEffectiveAsOfDate(asOfDate);
  const text = [
    `[Incorrect Information Report Draft — Issue #${ISSUE_NUMBER}]`,
    `Visibility: LOCAL REDACTED DRAFT (isPublicView: false) — Review before pasting into GitHub`,
    `Catalog Version: ${CATALOG_VERSION} | Date: ${effectiveAsOf}`,
    `Source ID: ${source.id}`,
    `Source Title: ${source.title}`,
    `Issuing Authority: ${source.issuingAuthority}`,
    `Category: ${categoryMeta ? categoryMeta.label : category}`,
    `Suggested Official URL: ${safeUrl || '(none provided)'}`,
    '',
    'Observed Change / Discrepancy (Redacted):',
    cleanDescription,
  ].join('\n');

  return {
    ok: true,
    fieldErrors: {},
    warnings: sensitiveMatches.map((m) => `Redacted ${m.label} automatically from this local draft.`),
    draft: {
      sourceId: source.id,
      category,
      suggestedUrl: safeUrl,
      redactedDescription: cleanDescription,
      text,
      isPublicView: false,
    },
  };
}

export function exportPublicSourcesCsv(asOfDate = CATALOG_AS_OF_DATE) {
  const headers = [
    'id',
    'title',
    'issuingAuthority',
    'jurisdictionLevel',
    'applicableGeography',
    'sourceKind',
    'url',
    'lastVerifiedDate',
    'ruleOrNoticeVersion',
    'verificationStatus',
    'freshnessState',
    'conflictOrGapNote',
  ];

  const rows = OFFICIAL_SOURCES
    .map((source) => toPublicCatalogRecord(source))
    .filter(Boolean)
    .map((pub) => {
      const freshness = evaluateSourceFreshness(pub, asOfDate);
      return [
        pub.id,
        pub.title,
        pub.issuingAuthority,
        pub.jurisdictionLevel,
        pub.applicableGeography,
        pub.sourceKind,
        pub.url || '',
        pub.lastVerifiedDate || '',
        pub.ruleOrNoticeVersion,
        pub.verificationStatus,
        freshness.state,
        pub.conflictOrGapNote,
      ].map(neutralizeCsvCell).join(',');
    });

  return [headers.join(','), ...rows].join('\n');
}

export function exportPrivateSummaryJson(state, asOfDate = CATALOG_AS_OF_DATE) {
  const selection = validateSelection(state?.selection, VALID_STATE_CODES);
  const entries = Array.isArray(state?.entries) ? state.entries : [];
  const summary = summarizeReconciliation(entries);
  const payload = {
    feature: 'pension-disbursement-reconciliation-resolution-6892',
    issueNumber: ISSUE_NUMBER,
    catalogVersion: CATALOG_VERSION,
    asOfDate: getEffectiveAsOfDate(asOfDate),
    isPublicView: false,
    notice: NON_GOVERNMENT_NOTICE,
    selection,
    summary,
    entries: entries.map((row) => ({
      month: row.month,
      expectedRupees: row.expectedRupees,
      receivedRupees: row.receivedRupees,
      status: row.status,
      referenceHint: maskReferenceLast4(row.referenceHint || ''),
      isSynthetic: row.isSynthetic === true,
      isPublicView: false,
    })),
    checkedDocIds: Array.isArray(state?.checkedDocIds) ? state.checkedDocIds : [],
    privateNotes: redactSensitiveText(state?.privateNotes || '', 600),
  };
  return JSON.stringify(payload, null, 2);
}

export function listPublicSources(asOfDate = CATALOG_AS_OF_DATE, filters = {}) {
  const levelFilter = filters.level && filters.level !== 'all' ? filters.level : null;
  const statusFilter = filters.status && filters.status !== 'all' ? filters.status : null;
  const query = String(filters.query || '').trim().toLowerCase();

  return OFFICIAL_SOURCES
    .map((src) => toPublicCatalogRecord(src))
    .filter(Boolean)
    .map((pub) => ({ ...pub, freshness: evaluateSourceFreshness(pub, asOfDate) }))
    .filter((src) => {
      if (levelFilter && src.jurisdictionLevel !== levelFilter) return false;
      if (statusFilter && src.verificationStatus !== statusFilter && src.freshness.state !== statusFilter) return false;
      if (!query) return true;
      return (
        src.title.toLowerCase().includes(query)
        || src.issuingAuthority.toLowerCase().includes(query)
        || src.applicableGeography.toLowerCase().includes(query)
        || src.ruleOrNoticeVersion.toLowerCase().includes(query)
        || src.conflictOrGapNote.toLowerCase().includes(query)
      );
    });
}
