/**
 * @file engine.js
 * @description Pure, deterministic domain logic for jurisdiction routing, freshness evaluation,
 * monthly ledger reconciliation, document checklists, safe escalation ladders, and exports (#6872).
 */

import {
  CATALOG_AS_OF_DATE,
  CATALOG_VERSION,
  FRESHNESS_THRESHOLDS_DAYS,
  isValidIsoDate,
} from './schema.js';
import {
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  isSafeOfficialUrl,
  maskReference,
  neutralizeCsvCell,
  projectPublicSourceRecord,
  redactSensitiveText,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

function parseUtcIso(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Looks up a source by ID from the official catalog.
 */
export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
}

/**
 * Looks up a jurisdiction profile by ID, falling back to `central_generic`.
 */
export function getJurisdictionProfile(jurisdictionId) {
  return (
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) ||
    JURISDICTION_PROFILES[0]
  );
}

/**
 * Evaluates source freshness deterministically relative to `asOfDate`.
 * Never claims a source is fresh if the date is invalid, missing, or in the future.
 */
export function evaluateSourceFreshness(source, asOfDate = CATALOG_AS_OF_DATE) {
  if (!source || !isValidIsoDate(source.lastVerifiedDate) || !isValidIsoDate(asOfDate)) {
    return {
      state: 'invalid',
      ageDays: null,
      label: 'Verification date invalid',
      tone: 'warning',
    };
  }

  const ageDays = Math.floor(
    (parseUtcIso(asOfDate) - parseUtcIso(source.lastVerifiedDate)) / MS_PER_DAY,
  );

  if (ageDays < 0) {
    return {
      state: 'invalid',
      ageDays,
      label: 'Future verification date — needs review',
      tone: 'warning',
    };
  }

  if (source.verificationStatus === 'outdated') {
    return {
      state: 'outdated',
      ageDays,
      label: `Outdated / superseded (${ageDays}d since review)`,
      tone: 'danger',
    };
  }

  if (source.verificationStatus === 'unavailable') {
    return {
      state: 'unavailable',
      ageDays,
      label: `Portal status unavailable / gated (${ageDays}d since review)`,
      tone: 'warning',
    };
  }

  const threshold = FRESHNESS_THRESHOLDS_DAYS[source.sourceKind] || {
    aging: 45,
    outdated: 90,
  };

  if (ageDays > threshold.outdated) {
    return {
      state: 'outdated',
      ageDays,
      label: `Stale (${ageDays}d old; re-verify after ${threshold.outdated}d)`,
      tone: 'danger',
    };
  }

  if (ageDays > threshold.aging) {
    return {
      state: 'aging',
      ageDays,
      label: `Aging (${ageDays}d old; review due soon)`,
      tone: 'warning',
    };
  }

  return {
    state: 'fresh',
    ageDays,
    label: `Recently reviewed (${ageDays}d ago)`,
    tone: 'ok',
  };
}

/**
 * Selects the ordered authority routing ladder across Central, State/UT, District,
 * and Local Body based on user inputs — never applying one jurisdiction's rules universally.
 */
export function computeJurisdictionRoute(selection = {}) {
  const {
    pensionTrack = 'social_nsap',
    jurisdictionId = 'maharashtra',
    settingType = 'urban',
    socialSubtype = 'old_age',
    scenario = 'missing_monthly',
  } = selection;

  const profile = getJurisdictionProfile(jurisdictionId);
  const warnings = [];
  const authorities = [];

  const pushSource = (sourceId, role, whyItMatters) => {
    const src = getSourceById(sourceId);
    if (!src) return;
    if (authorities.some((a) => a.source.id === src.id)) return;
    authorities.push({
      stepOrder: authorities.length + 1,
      role,
      whyItMatters,
      source: src,
      freshness: evaluateSourceFreshness(src),
    });
  };

  if (pensionTrack === 'central_civil') {
    pushSource(
      'cpao-central-civil',
      'Primary Central Pension Accounting Authority',
      'Confirms e-PPO, Special Seal Authority (SSA), and revisions sent to your Pension Disbursing Bank.',
    );
    pushSource(
      'doppw-policy',
      'Policy & Rule Authority',
      'Governing Central civil rules for disbursement delays, DR revisions, and family pension transition.',
    );
    if (scenario === 'life_cert_hold') {
      pushSource(
        'jeevan-pramaan',
        'Digital Life Certificate Channel',
        'Check whether your Pramaan ID synced with your active PDA bank.',
      );
    }
    pushSource(
      'cpengrams-portal',
      'Formal Central Grievance Escalation',
      'Use after written follow-up with the disbursing bank or parent department.',
    );
  } else if (pensionTrack === 'defence_sparsh') {
    pushSource(
      'sparsh-defence',
      'Primary Defence Disbursement Authority (SPARSH)',
      'Check migration status, monthly pension slip, and correction requests inside SPARSH.',
    );
    if (scenario === 'life_cert_hold') {
      pushSource(
        'jeevan-pramaan',
        'Life Certificate Verification',
        'Confirm your certificate references SPARSH/PCDA rather than a pre-migration bank.',
      );
    }
    pushSource(
      'cpengrams-portal',
      'Central Escalation Channel',
      'Track unresolved Defence pension grievances if SPARSH service tickets stall.',
    );
    warnings.push(
      'Defence pensioners migrated to SPARSH should NOT rely on legacy bank portals alone for life-certificate or correction sync.',
    );
  } else if (pensionTrack === 'epfo_eps95') {
    pushSource(
      'epfo-main',
      'Primary Statutory Fund Authority (EPFO)',
      'Verify EPS-95 PPO details, regional office jurisdiction, and payment-status notices.',
    );
    if (scenario === 'life_cert_hold') {
      pushSource(
        'jeevan-pramaan',
        'Life Certificate Verification',
        'Confirm annual digital life certificate acceptance with the regional PF office.',
      );
    }
    pushSource(
      'epfigms-grievance',
      'Dedicated EPFO Grievance Escalation',
      'Routes complaints directly to the concerned Regional PF Commissioner.',
    );
    warnings.push(
      'Do NOT route EPS-95 complaints to State social welfare portals or CPENGRAMS unless advised by EPFO.',
    );
  } else if (pensionTrack === 'local_body_employee') {
    if (jurisdictionId === 'delhi_nct') {
      pushSource(
        'local-ndmc-pension',
        'Municipal Local-Body Pension Cell (NDMC Example)',
        'Illustrative portal for NDMC municipal area; MCD/Cantonment/other ULBs use separate municipal pension cells.',
      );
    } else {
      pushSource(
        'district-treasury-pao',
        'Municipal Corporation / ULB Pension Cell & District Directory',
        'Locate your specific Municipal Corporation / Nagar Palika Pension Cell — local-body employee pensions are not centrally indexed.',
      );
    }
    warnings.push(
      'Local-body employee pension rules, pay commissions, and municipal grant releases differ across every Urban Local Body. Confirm directly with your municipal accounts officer.',
    );
  } else if (pensionTrack === 'state_employee') {
    if (jurisdictionId === 'maharashtra') {
      pushSource('mh-sevaarth', 'State Treasury / e-Payroll Gateway', 'Confirm returned pension bill remarks via DDO or District Treasury.');
      pushSource('mh-aaple-sarkar', 'State Grievance Redressal', 'Escalate unresolved State department delays.');
    } else if (jurisdictionId === 'karnataka') {
      pushSource('ka-khajane2', 'State Treasury System (Khajane-2)', 'Check voucher/treasury settlement stage for Karnataka employee pensions.');
      pushSource('ka-ipgrs', 'State Grievance Redressal', 'Escalate stalled treasury/department follow-up.');
    } else if (jurisdictionId === 'tamil_nadu') {
      pushSource('tn-agae-cag', 'Primary State Entitlement Authority (Migrated Portal)', 'Current AG (A&E) Tamil Nadu portal hosted on cag.gov.in.');
      pushSource('tn-agae-legacy', 'Legacy URL Warning (Do Not Rely On)', 'Outdated pre-migration bookmark kept only to flag broken old links.');
      pushSource('tn-cmcell', 'State Grievance Escalation', 'Petition routing to District Treasury or department.');
      warnings.push(
        'Tamil Nadu AG (A&E) migrated from agae.tn.nic.in to cag.gov.in/ae/tamil-nadu/en. Old printed bookmarks can mislead residents.',
      );
    } else {
      pushSource('district-treasury-pao', 'State Accountant General / District Treasury', 'Locate your State AG (A&E) and District Treasury office for employee pension bills and DR arrears.');
    }
    if (scenario === 'life_cert_hold') {
      pushSource('jeevan-pramaan', 'Life Certificate Check', 'Verify whether your State Treasury accepts Jeevan Pramaan or requires physical appearance.');
    }
  } else {
    // social_nsap (default State / UT social welfare + NSAP)
    pushSource('nsap-portal', 'Central NSAP Component Reference', 'Explains Central share where applicable (IGNOAPS/IGNWPS/IGNDPS).');

    if (jurisdictionId === 'delhi_nct') {
      if (socialSubtype === 'widow') {
        pushSource(
          'dl-wcd',
          'Primary State Department (Widow Pension)',
          'In Delhi, Widow / Women-in-Distress pension sits with WCD — NOT Social Welfare.',
        );
        warnings.push(
          'Delhi split-department rule: Widow pensions must go to WCD Delhi (wcd.delhi.gov.in), not the Social Welfare department.',
        );
      } else {
        pushSource(
          'dl-social-welfare',
          'Primary State Department (Old-Age / Disability)',
          'In Delhi, Old-Age and Disability assistance sits with the Social Welfare Department.',
        );
        warnings.push(
          'Delhi split-department rule: If checking a Widow pension instead, switch scheme subtype to route to WCD Delhi.',
        );
      }
      pushSource('dl-pgms', 'State Grievance Portal (PGMS)', 'Escalate stalled Delhi department cases.');
      if (settingType === 'urban') {
        pushSource('local-ndmc-pension', 'Local-Body Boundary Check (NDMC Example)', 'Verify whether your address falls under NDMC vs MCD/GNCTD.');
      }
    } else if (jurisdictionId === 'maharashtra') {
      pushSource('mh-sjsa', 'Primary State Welfare Department (SJSA)', 'Policy framework for Shravan Bal and Sanjay Gandhi Niradhar schemes.');
      pushSource('mh-aaple-sarkar', 'State Grievance Portal', 'Right to Public Services / grievance tracking across Maharashtra.');
    } else if (jurisdictionId === 'uttar_pradesh') {
      pushSource('up-sspy', 'Primary State Integrated Pension Portal (SSPY)', 'Tracks quarterly DBT payment lists and e-KYC flags for UP welfare pensions.');
      pushSource('up-jansunwai', 'State Grievance Portal (Jansunwai)', 'Routes complaints to the district officer handling your scheme subtype.');
      warnings.push(
        'Uttar Pradesh SSPY schemes often release on a quarterly cycle — verify the current quarter schedule before flagging a single missing month.',
      );
    } else if (jurisdictionId === 'rajasthan') {
      pushSource('rj-rajssp', 'Primary State Social Pension Portal (RajSSP)', 'Shows PPO bill status and mandatory annual physical verification.');
      warnings.push(
        'Rajasthan requires separate annual physical verification on RajSSP; Central Jeevan Pramaan alone does not unlock stopped payments.',
      );
    } else if (jurisdictionId === 'bihar') {
      pushSource('br-sspmis', 'Primary State Pension Portal (SSPMIS)', 'Beneficiary status and district/block sanction reports.');
    } else if (jurisdictionId === 'karnataka') {
      pushSource('ka-sevasindhu', 'Primary State Intake Portal (Seva Sindhu)', 'Tracks application/order acknowledgements.');
      pushSource('ka-khajane2', 'Treasury Settlement Layer (Khajane-2)', 'Check voucher release when sanctioned but unpaid.');
      pushSource('ka-ipgrs', 'State Grievance Portal (Janaspandana)', 'Escalate stalled Revenue/Taluk or Treasury cases.');
    } else if (jurisdictionId === 'tamil_nadu') {
      pushSource('tn-cmcell', 'State Petition Portal (CM Special Cell)', 'Routes social security petitions to Special Tahsildar (SSS) / Collectorate.');
      warnings.push(
        'In Tamil Nadu, social welfare pensions (OAP/Destitute Widow) sit with Revenue / Special Tahsildar (SSS), not AG (A&E).',
      );
    } else if (jurisdictionId === 'west_bengal') {
      pushSource('wb-jaibangla', 'Primary State Social Security Portal (Jai Bangla)', 'Umbrella portal — note intermittent public status availability.');
      warnings.push(
        'West Bengal Jai Bangla public lookup may be unavailable or gated. Treat missing online status as unconfirmed and verify directly with your BDO/Municipal office and bank passbook.',
      );
    }

    pushSource(
      'pfms-gov-portal',
      'DBT Payment Status Lookup (PFMS)',
      'Checks whether a Central/PFMS-routed transfer succeeded, failed, or returned at the bank.',
    );
    pushSource(
      'pfms-legacy-nic',
      'Legacy PFMS URL Warning',
      'Older handouts cite pfms.nic.in; confirm redirection to pfms.gov.in.',
    );
  }

  // Always include District + Local Body boundary + Bank/Legal Aid fallbacks where relevant
  if (pensionTrack === 'social_nsap') {
    pushSource(
      settingType === 'rural' ? 'local-gram-panchayat-bdo' : 'district-treasury-pao',
      settingType === 'rural'
        ? 'Local-Body Verification Desk (Gram Panchayat / BDO)'
        : 'District Treasury / Collectorate Verification Desk',
      settingType === 'rural'
        ? 'Handles field verification and file forwarding — cannot release treasury funds directly.'
        : 'Confirms returned bills, ward/tehsil verification, and written acknowledgement slips.',
    );
    if (settingType === 'urban') {
      pushSource(
        'district-treasury-pao',
        'District Treasury / Collectorate',
        'Confirms returned bills and district-level sanction status.',
      );
    } else {
      pushSource(
        'district-treasury-pao',
        'District Treasury / District Social Security Cell',
        'Final district-level reconciliation point after BDO forwarding.',
      );
    }
  }

  if (scenario === 'bank_dbt_reject' || scenario === 'duplicate_or_reversal' || scenario === 'missing_monthly') {
    pushSource(
      'rbi-cms-ombudsman',
      'Banking-Channel Escalation (RBI Ombudsman)',
      'Covers regulated bank branch failures, rejected DBT credits, or non-response after 30 days of written bank complaint.',
    );
  }

  if (scenario === 'life_cert_hold' || settingType === 'rural') {
    pushSource(
      'csc-assisted-desk',
      'Assisted Digital Service Option (CSC)',
      'Local assisted printing/filing for residents without smartphones. Confirm any official fee receipt first.',
    );
  }

  if (scenario === 'duplicate_or_recovery' || scenario === 'deceased_transition') {
    pushSource(
      'nalsa-legal-aid',
      'Free Legal Aid (NALSA / DLSA)',
      'Statutory free legal aid and Lok Adalat options for eligible senior citizens, women, and persons with disabilities.',
    );
  }

  if (scenario === 'deceased_transition') {
    warnings.push(
      'Deceased-pensioner arrears and family pension transitions are separate workflows from living-pensioner missing-payment tracking. Avoid submitting living-pensioner life certificates after death.',
    );
  }

  const localBodyBoundaryNote =
    settingType === 'rural' ? profile.localBodyRuralNote : profile.localBodyUrbanNote;

  const hasUnavailableOrConflicting = authorities.some((a) =>
    ['conflicting', 'outdated', 'unavailable'].includes(a.source.verificationStatus),
  );

  return {
    profile,
    authorities,
    warnings,
    localBodyBoundaryNote,
    hasUnavailableOrConflicting,
  };
}

/**
 * Builds a tailored, keyboard-accessible document preparation checklist.
 */
export function buildDocumentChecklist(selection = {}) {
  const {
    pensionTrack = 'social_nsap',
    jurisdictionId = 'maharashtra',
    settingType = 'urban',
    scenario = 'missing_monthly',
  } = selection;

  const items = [
    {
      id: 'passbook-6m',
      label: 'Updated bank/post-office passbook or statement (last 6 months showing last credit and gaps)',
      required: true,
      why: 'Establishes exact missing months or short credits without relying on verbal estimates.',
      privacyNote: 'Redact or cover your full account number if photocopying for non-official help desks.',
    },
    {
      id: 'ppo-sanction-ref',
      label: 'Sanction order or PPO copy (carry original only when requested by the official office)',
      required: true,
      why: 'Links your complaint to the right Treasury/PDA ledger.',
      privacyNote: 'Record only the last 4 characters inside personal planning notes.',
    },
    {
      id: 'written-receipt-log',
      label: 'Previous complaint / acknowledgement numbers and submission dates',
      required: false,
      why: 'Required before escalating to State grievance portals, CPENGRAMS, or RBI Ombudsman.',
      privacyNote: 'Never share OTPs or portal passwords while requesting status.',
    },
  ];

  if (scenario === 'bank_dbt_reject' || scenario === 'missing_monthly' || scenario === 'sanctioned_not_paid') {
    items.push({
      id: 'bank-rejection-slip',
      label: 'Written bank confirmation of account KYC status, active IFSC (post-merger), and Aadhaar-NPCI mapping',
      required: true,
      why: 'Pinpoints whether the block sits at the bank/NPCI layer rather than the pension department.',
      privacyNote: 'Do not write your ATM PIN, CVV, or net-banking password anywhere on the form.',
    });
  }

  if (scenario === 'life_cert_hold') {
    items.push({
      id: 'life-cert-ack',
      label: 'Life-certificate acknowledgement (Pramaan ID slip or State physical verification receipt)',
      required: true,
      why: 'Proves timely submission and helps catch agency-mismatch sync failures.',
      privacyNote: 'Never store fingerprint/biometric scans or full Aadhaar numbers in browser notes.',
    });
  }

  if (scenario === 'partial_arrears') {
    items.push({
      id: 'component-breakup',
      label: 'Month-by-month expected vs received breakup (separating Central share, State top-up, or DR arrears)',
      required: true,
      why: 'Authorities respond faster when you cite the exact missing component and month.',
      privacyNote: 'Use the Ledger Reconciliation tab locally to draft this breakup.',
    });
  }

  if (scenario === 'duplicate_or_recovery') {
    items.push({
      id: 'recovery-notice-copy',
      label: 'Written recovery/suspension notice showing date, circular cited, and calculation basis',
      required: true,
      why: 'Essential before agreeing to lump-sum deduction or seeking DLSA/Lok Adalat review.',
      privacyNote: 'Keep the original notice safe; share redacted copies if consulting voluntary help.',
    });
  }

  if (scenario === 'deceased_transition') {
    items.push({
      id: 'death-cert-family',
      label: 'Death certificate, claimant identity/relationship proof, and separate family-pension claim form',
      required: true,
      why: 'Lifetime unpaid arrears and family pension follow a separate claim route from missed living payments.',
      privacyNote: 'Confirm authorized claimant rules directly with the sanctioning authority.',
    });
  }

  if (pensionTrack === 'defence_sparsh') {
    items.push({
      id: 'sparsh-migration-slip',
      label: 'SPARSH migration SMS/email or updated SPARSH PPO printout',
      required: true,
      why: 'Confirms whether your disbursing agency is PCDA/SPARSH or a legacy bank branch.',
      privacyNote: 'Check only via https://sparsh.defencepension.gov.in/.',
    });
  }

  if (pensionTrack === 'epfo_eps95') {
    items.push({
      id: 'epfo-ppo-letter',
      label: 'EPS-95 PPO issue letter and Regional PF Office name',
      required: true,
      why: 'Ensures EPFiGMS tickets reach the correct Regional PF Commissioner.',
      privacyNote: 'Enter UAN/PPO only on official epfindia.gov.in / epfigms.gov.in pages.',
    });
  }

  if (jurisdictionId === 'rajasthan' && pensionTrack === 'social_nsap') {
    items.push({
      id: 'rj-physical-verif',
      label: 'RajSSP annual physical verification receipt (distinct from Jeevan Pramaan)',
      required: true,
      why: 'Rajasthan pauses social pensions if the RajSSP-specific verification is missing.',
      privacyNote: 'Verify only via e-Mitra or https://ssp.rajasthan.gov.in/.',
    });
  }

  if (settingType === 'rural' && pensionTrack === 'social_nsap') {
    items.push({
      id: 'rural-bdo-forward',
      label: 'Stamped copy of forwarding application submitted at Gram Panchayat / BDO / Taluk desk',
      required: false,
      why: 'Prevents informal verbal turn-aways by establishing your submission date.',
      privacyNote: 'Ask for a dated diary/register number on the copy you retain.',
    });
  }

  return items;
}

/**
 * Generates stage-by-stage official process explanations with inline source links.
 */
export function buildProcessStages(selection = {}) {
  const route = computeJurisdictionRoute(selection);
  const primary = route.authorities[0]?.source || getSourceById('pfms-gov-portal');
  const pfms = getSourceById('pfms-gov-portal');
  const grievance =
    route.authorities.find((a) => a.source.sourceKind === 'grievance_portal')?.source ||
    getSourceById('cpengrams-portal');
  const rbi = getSourceById('rbi-cms-ombudsman');
  const nalsa = getSourceById('nalsa-legal-aid');

  return [
    {
      step: 1,
      title: 'Confirm Authority, Cycle & Local-Body Boundary',
      who: primary.authority,
      detail: `${route.profile.disbursementCadence} Confirm you are checking the active portal (not a legacy bookmark or wrong department).`,
      source: primary,
      freshness: evaluateSourceFreshness(primary),
    },
    {
      step: 2,
      title: 'Reconcile Passbook Against Expected Schedule',
      who: 'You / Family Helper (Private Local Check)',
      detail: 'Compare the last 6 months of bank/post-office entries to separate full misses, partial credits (e.g. missing State top-up or DR), and reversals.',
      source: pfms,
      freshness: evaluateSourceFreshness(pfms),
    },
    {
      step: 3,
      title: 'Verify Bank, Life-Certificate & Bill Status',
      who: 'Bank Branch / PDA / Verification Desk',
      detail: `${route.profile.annualVerificationNote} Ask the bank for any written DBT/NPCI rejection code before blaming the treasury.`,
      source: getSourceById('jeevan-pramaan'),
      freshness: evaluateSourceFreshness(getSourceById('jeevan-pramaan')),
    },
    {
      step: 4,
      title: 'Submit Written Reconciliation Request & Collect Receipt',
      who: 'Administering Office / Treasury / Regional PF Office',
      detail: 'Attach masked copies and your month-by-month table. Always take a dated diary/acknowledgement number before leaving.',
      source: grievance,
      freshness: evaluateSourceFreshness(grievance),
    },
    {
      step: 5,
      title: 'Safe Escalation If Unresolved',
      who: 'Official Grievance Portal → RBI Ombudsman (Bank Fault) → Free Legal Aid',
      detail: 'Wait out the official reply window (typically 30 days for banks before RBI CMS) and escalate only with prior acknowledgement numbers. Never pay middlemen or share OTPs.',
      source: selection.scenario === 'duplicate_or_recovery' ? nalsa : rbi,
      freshness: evaluateSourceFreshness(selection.scenario === 'duplicate_or_recovery' ? nalsa : rbi),
    },
  ];
}

/**
 * Builds the safe, ordered escalation ladder for missing pension resolution.
 */
export function buildEscalationLadder(selection = {}) {
  const route = computeJurisdictionRoute(selection);
  const primaryGrievance =
    route.authorities.find((a) => a.source.sourceKind === 'grievance_portal')?.source ||
    getSourceById('cpengrams-portal');

  return [
    {
      level: 'Level 1 — Frontline Disbursing / Verification Desk',
      channel: 'Bank Branch / BDO / Municipal Counter / DDO',
      prerequisite: 'Updated passbook, sanction/PPO copy, and written rejection-code request.',
      note: 'Record the date, office counter, and diary/token number. Do not surrender original documents without a signed receipt.',
      source: route.authorities[0]?.source || getSourceById('district-treasury-pao'),
    },
    {
      level: 'Level 2 — Administering Portal Grievance',
      channel: primaryGrievance.title,
      prerequisite: 'Level 1 visit date and masked acknowledgement reference.',
      note: 'State exact missing months and component (basic / DR / State top-up). Keep descriptions factual and concise.',
      source: primaryGrievance,
    },
    {
      level: 'Level 3 — Banking Regulator (Only for Bank-Side Fault)',
      channel: 'RBI Integrated Ombudsman (CMS)',
      prerequisite: 'Written complaint to bank branch + 30 days elapsed without resolution or unsatisfactory reply.',
      note: 'Applies only to bank delays, failed credits, or reversals — not government sanction delays.',
      source: getSourceById('rbi-cms-ombudsman'),
    },
    {
      level: 'Level 4 — Legal Aid & Lok Adalat Support',
      channel: 'District / State Legal Services Authority (DLSA / SLSA)',
      prerequisite: 'Copies of prior written complaints, notices, and recovery letters.',
      note: 'Free statutory legal aid may be available for eligible senior citizens, women, and persons with disabilities.',
      source: getSourceById('nalsa-legal-aid'),
    },
  ];
}

/**
 * Pure local reconciliation calculation over user-entered monthly disbursement entries.
 * Clearly flags this output as a personal planning summary, never an official treasury ruling.
 */
export function reconcilePaymentLedger(entries = []) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return {
      totalMonths: 0,
      totalExpected: 0,
      totalCredited: 0,
      totalShortfall: 0,
      missingCount: 0,
      partialCount: 0,
      returnedCount: 0,
      reversedCount: 0,
      pendingCount: 0,
      duplicateMonths: [],
      likelyPattern: 'no_entries',
      recommendedStatusId: null,
      summaryMessage: 'No monthly entries added yet. Add entries or load the synthetic example to calculate shortfalls locally.',
      isOfficialDetermination: false,
    };
  }

  const monthCounts = new Map();
  let totalExpected = 0;
  let totalCredited = 0;
  let missingCount = 0;
  let partialCount = 0;
  let returnedCount = 0;
  let reversedCount = 0;
  let pendingCount = 0;

  for (const row of entries) {
    const expected = Math.max(0, Number(row.expectedAmount) || 0);
    const credited = Math.max(0, Number(row.creditedAmount) || 0);
    totalExpected += expected;
    totalCredited += credited;

    if (row.month) {
      monthCounts.set(row.month, (monthCounts.get(row.month) || 0) + 1);
    }

    switch (row.status) {
      case 'missing':
        missingCount += 1;
        break;
      case 'partial':
        partialCount += 1;
        break;
      case 'returned':
        returnedCount += 1;
        break;
      case 'reversed':
        reversedCount += 1;
        break;
      case 'pending':
        pendingCount += 1;
        break;
      default:
        break;
    }
  }

  const duplicateMonths = [...monthCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([month]) => month)
    .sort();

  const totalShortfall = Math.max(0, totalExpected - totalCredited);

  let likelyPattern = 'fully_matched';
  let recommendedStatusId = null;
  let summaryMessage = 'All entered months match expected amounts. Confirm any bank charges or tax/DR circulars directly with your authority.';

  if (reversedCount > 0) {
    likelyPattern = 'reversal_or_recovery';
    recommendedStatusId = 'duplicate_or_recovery_hold';
    summaryMessage =
      'One or more entries were reversed/held. Request a written calculation and circular basis before consenting to deductions.';
  } else if (returnedCount > 0) {
    likelyPattern = 'bank_return';
    recommendedStatusId = 'sent_to_bank_failed';
    summaryMessage =
      'Returned payment detected. Obtain the written bank/NPCI rejection code (KYC, IFSC merger, or Aadhaar-seeding status) first.';
  } else if (partialCount > 0 && missingCount === 0) {
    likelyPattern = 'partial_component_gap';
    recommendedStatusId = 'split_share_partial';
    summaryMessage =
      'Partial credits detected — check whether a Central/State top-up share or DR revision is being disbursed in a separate batch.';
  } else if (missingCount > 0 || pendingCount > 0) {
    likelyPattern = 'disbursement_gap';
    recommendedStatusId = pendingCount > 0 && missingCount === 0 ? 'sanctioned_bill_pending' : 'life_cert_mismatch';
    summaryMessage =
      'Missing or pending months detected. Confirm your scheme’s release cycle (monthly vs quarterly), annual life-certificate sync, and treasury bill status.';
  }

  if (duplicateMonths.length > 0) {
    summaryMessage += ` Note: duplicate entries found for ${duplicateMonths.join(', ')} — verify whether those are separate Central/State components or accidental repeats.`;
  }

  return {
    totalMonths: entries.length,
    totalExpected,
    totalCredited,
    totalShortfall,
    missingCount,
    partialCount,
    returnedCount,
    reversedCount,
    pendingCount,
    duplicateMonths,
    likelyPattern,
    recommendedStatusId,
    summaryMessage,
    isOfficialDetermination: false,
  };
}

/**
 * Generates a privacy-scrubbed local draft for reporting incorrect, outdated, or conflicting info.
 * Never transmits anything externally.
 */
export function buildCorrectionDraft(input = {}) {
  const source = getSourceById(input.sourceId);
  const redactedDesc = redactSensitiveText(input.description || '');
  const rawSuggestedUrl = typeof input.suggestedUrl === 'string' ? input.suggestedUrl.trim() : '';
  const suggestedUrlValid = rawSuggestedUrl ? isSafeOfficialUrl(rawSuggestedUrl) : null;

  const lines = [
    `# Incorrect Official Information Report (Local Draft — Not Submitted)`,
    `- Catalog Version: ${CATALOG_VERSION}`,
    `- Feature: Issue #6872 — Pension Disbursement Reconciliation & Missing-Payment Resolution`,
    `- Source ID: ${source ? source.id : redactSensitiveText(input.sourceId || 'unknown')}`,
    `- Authority: ${source ? source.authority : 'Unknown / New authority'}`,
    `- Category: ${redactSensitiveText(input.category || 'outdated_rule_or_version')}`,
    `- Existing URL: ${source ? source.url : 'N/A'}`,
    `- Suggested Official URL: ${
      !rawSuggestedUrl
        ? '(none provided)'
        : suggestedUrlValid
          ? rawSuggestedUrl
          : '[BLOCKED: only allowlisted HTTPS government/regulator URLs are included]'
    }`,
    '',
    '## Description (auto-redacted)',
    redactedDesc,
    '',
    '---',
    'Privacy note: This draft stays strictly in your browser. Copy it into the repository "Incorrect Information" issue template after reviewing for personal data.',
  ];

  return {
    sourceId: source ? source.id : '',
    category: input.category || 'outdated_rule_or_version',
    suggestedUrlAccepted: suggestedUrlValid !== false,
    markdown: lines.join('\n'),
    isPublicView: false,
    submittedToServer: false,
    officiallyVerified: false,
  };
}

/**
 * Exports ONLY vetted public catalog records as a formula-safe CSV (CWE-1236).
 * Private user entries and notes are structurally excluded by projectPublicSourceRecord().
 */
export function exportPublicCatalogCsv(sources = OFFICIAL_SOURCES) {
  const headers = [
    'id',
    'jurisdictionLevel',
    'authority',
    'title',
    'applicableGeography',
    'verificationStatus',
    'lastVerifiedDate',
    'ruleOrNoticeVersion',
    'url',
    'conflictOrGapNote',
  ];

  const rows = [headers.map((h) => neutralizeCsvCell(h)).join(',')];
  for (const raw of sources) {
    const safe = projectPublicSourceRecord(raw);
    if (!safe) continue;
    rows.push(
      [
        safe.id,
        safe.jurisdictionLevel,
        safe.authority,
        safe.title,
        safe.applicableGeography,
        safe.verificationStatus,
        safe.lastVerifiedDate,
        safe.ruleOrNoticeVersion,
        safe.url,
        safe.conflictOrGapNote,
      ]
        .map((cell) => neutralizeCsvCell(cell))
        .join(','),
    );
  }
  return rows.join('\n');
}

/**
 * Exports a PII-redacted private session summary JSON for the user's own recordkeeping.
 * Strictly tagged `isPublicView: false` and `officiallyConfirmed: false`.
 */
export function exportPrivateSummaryJson(state = {}) {
  const safeEntries = Array.isArray(state.entries)
    ? state.entries.map((entry) => ({
        month: entry.month,
        expectedAmount: Number(entry.expectedAmount) || 0,
        creditedAmount: Number(entry.creditedAmount) || 0,
        status: entry.status,
        referenceHint: maskReference(entry.referenceHint || ''),
        note: redactSensitiveText(entry.note || ''),
      }))
    : [];

  return JSON.stringify(
    {
      catalogVersion: CATALOG_VERSION,
      generatedDate: CATALOG_AS_OF_DATE,
      isPublicView: false,
      officiallyConfirmed: false,
      submittedToGovernment: false,
      selection: state.selection || {},
      reconciliation: reconcilePaymentLedger(safeEntries),
      checkedDocumentIds: Array.isArray(state.checkedDocIds) ? [...state.checkedDocIds] : [],
      entries: safeEntries,
      privateNotes: redactSensitiveText(state.privateNotes || ''),
    },
    null,
    2,
  );
}
