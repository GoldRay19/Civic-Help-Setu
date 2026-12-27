/**
 * @file guideEngine.js
 * @description Pure domain logic for Issue #3306: Labour-Inspection Complaint
 * Confidentiality and Follow-Up Guide.
 *
 * Enforces:
 * - Accurate routing by establishment type AND state/central jurisdiction
 *   ("Appropriate Government" under IR Code Sec. 2(b), Code on Wages Sec. 2(d),
 *   OSHWC Code Sec. 2(1)(b), plus DGMS / DGFASLI / EPFO / ESIC / PENCIL / e-Shram).
 * - Confirmed-rule-only explanation of confidential vs anonymous options
 *   (OSHWC Code Sec. 39(3), RTI Act Sec. 8(1)(g), DoPT/CVC anonymous bar,
 *   Code on Wages Sec. 45/51 employer notice, unnotified Whistle Blowers Act 2014).
 * - Local-only PII-guarded reference-number tracker and CWE-1236-safe CSV export.
 * - Zero promises of anonymity or enforcement outcomes (`promisesAnonymity: false`,
 *   `promisesEnforcementOutcome: false`).
 */

import {
  CATALOG_REFERENCE_DATE,
  COMPLAINT_GOALS,
  CONFIDENTIALITY_MODE_OPTIONS,
  ESTABLISHMENT_TYPES,
  EVIDENCE_CHECKLIST_ITEMS,
  FILING_CHANNELS,
  FRESHNESS_THRESHOLDS,
  JURISDICTION_PROFILES,
  MISSING_FIELD_LABEL,
  NO_PROMISE_GUARDRAIL,
  TRACKER_PORTALS,
  TRACKER_STATUS_OPTIONS,
} from './catalog.js';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

export const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh (Verified within 90 days)',
  aging: 'Aging (Verified 91–180 days ago)',
  stale: 'Stale (Last verified >180 days ago — re-check official portal)',
  unverified: 'Unverified / Missing verification date',
});

/**
 * Checks whether a value is a strict YYYY-MM-DD calendar date.
 * @param {string | null | undefined} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Computes signed day difference (endDate - startDate) for strict ISO dates.
 * @param {string | null | undefined} startDate
 * @param {string | null | undefined} endDate
 * @returns {number | null}
 */
export function diffDays(startDate, endDate) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return null;
  const a = new Date(`${startDate}T00:00:00Z`).getTime();
  const b = new Date(`${endDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates source verification freshness relative to referenceDate.
 * @param {string | null | undefined} lastVerifiedDate
 * @param {string} [referenceDate]
 * @returns {{ status: 'fresh' | 'aging' | 'stale' | 'unverified', label: string, ageDays: number | null }}
 */
export function evaluateSourceFreshness(lastVerifiedDate, referenceDate = CATALOG_REFERENCE_DATE) {
  const ageDays = diffDays(lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'unverified', label: FRESHNESS_LABELS.unverified, ageDays: null };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.agingDays) {
    return { status: 'fresh', label: FRESHNESS_LABELS.fresh, ageDays };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.staleDays) {
    return { status: 'aging', label: FRESHNESS_LABELS.aging, ageDays };
  }
  return { status: 'stale', label: FRESHNESS_LABELS.stale, ageDays };
}

/**
 * Resolves a jurisdiction profile with explicit safe fallback for Other State / UT.
 * @param {string} jurisdictionId
 */
export function resolveJurisdictionProfile(jurisdictionId) {
  const found =
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ??
    JURISDICTION_PROFILES.find((item) => item.id === 'other_state_ut');

  return {
    ...found,
    primaryPortalUrl: isSafeAuthorityUrl(found.primaryPortalUrl) ? found.primaryPortalUrl : null,
    secondaryPortalUrl: isSafeAuthorityUrl(found.secondaryPortalUrl)
      ? found.secondaryPortalUrl
      : null,
  };
}

function makeLink(label, url) {
  return isSafeAuthorityUrl(url) ? { label, url } : null;
}

/**
 * Routes a worker's complaint to the competent labour inspectorate or statutory agency
 * by establishment type AND state/central jurisdiction, making zero promises of anonymity
 * or enforcement outcomes.
 *
 * @param {object} params
 * @param {string} params.jurisdictionId
 * @param {string} params.establishmentTypeId
 * @param {string} params.complaintGoalId
 * @param {'yes' | 'no' | 'unsure'} [params.principalEmployerCentralSphere]
 */
export function routeCompetentInspectorate({
  jurisdictionId = 'central_sphere',
  establishmentTypeId = 'factory_manufacturing',
  complaintGoalId = 'safety_general_inspection',
  principalEmployerCentralSphere = 'unsure',
} = {}) {
  const jurisdiction = resolveJurisdictionProfile(jurisdictionId);
  const establishment =
    ESTABLISHMENT_TYPES.find((item) => item.id === establishmentTypeId) ?? ESTABLISHMENT_TYPES[0];
  const goal = COMPLAINT_GOALS.find((item) => item.id === complaintGoalId) ?? COMPLAINT_GOALS[0];

  const warnings = [];
  const nextSteps = [];
  const links = [];
  let effectiveSphere;
  let primaryAuthority = jurisdiction.primaryAuthorityTitle;
  let secondaryAuthority = jurisdiction.safetyInspectorateTitle;
  let recommendedChannelId;
  let routingSummary;

  const addLink = (label, url) => {
    const safe = makeLink(label, url);
    if (safe && !links.some((item) => item.url === safe.url)) {
      links.push(safe);
    }
  };

  if (establishment.id === 'mine_oilfield') {
    effectiveSphere = 'central';
    primaryAuthority =
      goal.id === 'safety_general_inspection'
        ? 'Directorate General of Mines Safety (DGMS) — Regional / Zonal Mines Safety Office'
        : 'Chief Labour Commissioner (Central) / RLC(C) via SAMADHAN (with DGMS for mine safety)';
    secondaryAuthority = 'DGMS (Safety & Working Conditions) + CLC(C) (Wages, Contract Labour & IR)';
    recommendedChannelId =
      goal.id === 'personal_monetary_claim' ? 'samadhan_claim' : 'oshwc_inspectorate';
    routingSummary =
      'Mines, quarries, and oilfields fall strictly in the Central Sphere regardless of which State they are located in. State Labour Inspectors do not hold general jurisdiction over mine safety or central mine labour enforcement.';
    if (jurisdiction.id !== 'central_sphere') {
      warnings.push(
        'State selection overridden by statutory rule: Mines & Oilfields belong exclusively to Central Sphere (DGMS for safety; CLC(C)/SAMADHAN for wages & industrial disputes).',
      );
    }
    addLink('DGMS Official Portal', 'https://www.dgms.gov.in/');
    addLink('SAMADHAN Portal (CLC(C))', 'https://samadhan.labour.gov.in/');
  } else if (establishment.id === 'major_port_dock') {
    effectiveSphere = 'central';
    primaryAuthority =
      goal.id === 'safety_general_inspection'
        ? 'Inspector of Dock Safety / DGFASLI (Major Port Dock Safety Inspectorate)'
        : 'Chief Labour Commissioner (Central) / RLC(C) via SAMADHAN';
    secondaryAuthority = 'DGFASLI / Inspector of Dock Safety + Port Labour Authority / CLC(C)';
    recommendedChannelId =
      goal.id === 'personal_monetary_claim' ? 'samadhan_claim' : 'oshwc_inspectorate';
    routingSummary =
      'Major ports and dock work fall under the Central Sphere: DGFASLI / Inspector of Dock Safety handles occupational safety inspections, while CLC(C) via SAMADHAN handles wages, contract labour, and industrial disputes.';
    if (jurisdiction.id !== 'central_sphere') {
      warnings.push(
        'Major ports fall under Central Sphere jurisdiction (DGFASLI Dock Safety & CLC(C)), not State Shops & Establishments officers.',
      );
    }
    addLink('DGFASLI / DGOSH Official Portal', 'https://dgfasli.gov.in/');
    addLink('SAMADHAN Portal (CLC(C))', 'https://samadhan.labour.gov.in/');
  } else if (establishment.id === 'social_security_pf_esic') {
    effectiveSphere = 'specialized_central_body';
    primaryAuthority =
      'EPFO (EPFiGMS) for Provident Fund / EPS / EDLI defaults & ESIC for ESI medical/benefit defaults';
    secondaryAuthority =
      'CPGRAMS (`pgportal.gov.in`) if an EPFiGMS / ESIC grievance stalls without action';
    recommendedChannelId = 'epfigms_esic';
    routingSummary =
      'Provident Fund and ESIC contribution defaults are enforced nationally by EPFO and ESIC regardless of whether the employer is State-sphere or Central-sphere.';
    addLink('EPFiGMS Grievance Portal', 'https://epfigms.gov.in/');
    addLink('EPFO Official Website', 'https://www.epfindia.gov.in/');
    addLink('ESIC Official Website', 'https://www.esic.gov.in/');
    addLink('CPGRAMS Escalation Portal', 'https://pgportal.gov.in/');
  } else if (establishment.id === 'child_adolescent_labour') {
    effectiveSphere = 'district_nodal_and_state';
    primaryAuthority =
      'District Nodal Officer (DNO) via PENCIL Portal + District Labour Inspectorate / Child Welfare Committee';
    secondaryAuthority = 'Emergency Rescue Helplines: Childline 1098 & Police 112';
    recommendedChannelId = 'pencil_child_labour';
    routingSummary =
      'Suspected employment of children (<14 yrs) or adolescents (14–18 yrs) in hazardous occupations routes through the PENCIL Portal Complaint Corner to the District Nodal Officer, alongside State/District Labour Officers and emergency rescue (1098 / 112).';
    addLink('PENCIL Portal (No Child Labour)', 'https://pencil.gov.in/');
    if (jurisdiction.primaryPortalUrl) {
      addLink(jurisdiction.primaryPortalLabel, jurisdiction.primaryPortalUrl);
    }
  } else if (establishment.id === 'unorganised_migrant_gig') {
    effectiveSphere = jurisdiction.id === 'central_sphere' ? 'central' : 'state';
    primaryAuthority =
      'State Labour Commissionerate (minimum wage / migrant contractor enforcement) & e-Shram GMS';
    secondaryAuthority =
      'NALSA Free Legal Aid (15100) + SAMADHAN (if working under a Central Sphere contractor)';
    recommendedChannelId =
      goal.id === 'personal_monetary_claim' ? 'samadhan_claim' : 'cpgrams';
    routingSummary =
      'Unorganised, inter-state migrant, domestic, and gig/platform workers can check minimum wage and migrant-contractor enforcement via their State Labour Department (or CLC(C) if engaged on Central Sphere works) and raise e-Shram portal issues via e-Shram GMS.';
    addLink('e-Shram Grievance Management System', 'https://gms.eshram.gov.in/');
    addLink('CLC State Labour Departments Directory', 'https://clc.gov.in/state-labour-departments/');
    if (jurisdiction.primaryPortalUrl) {
      addLink(jurisdiction.primaryPortalLabel, jurisdiction.primaryPortalUrl);
    }
  } else if (establishment.id === 'contract_outsourced') {
    if (principalEmployerCentralSphere === 'yes') {
      effectiveSphere = 'central';
      primaryAuthority =
        'Regional / Assistant Labour Commissioner (Central) via SAMADHAN (Principal Employer is Central Sphere)';
      secondaryAuthority =
        'Central OSHWC Inspector-cum-Facilitator (or DGMS / DGFASLI if deployed at a mine or major port)';
      recommendedChannelId =
        goal.id === 'personal_monetary_claim' ? 'samadhan_claim' : 'oshwc_inspectorate';
      routingSummary =
        'Under the IR Code Sec. 2(b) proviso and contract-labour rules, jurisdiction over outsourced/contract workers follows the Principal Employer’s sphere. Because the Principal Employer is Central Sphere, route to CLC(C) / SAMADHAN rather than a State shop office.';
      addLink('SAMADHAN Portal (CLC(C))', 'https://samadhan.labour.gov.in/');
      addLink('Chief Labour Commissioner (Central)', 'https://clc.gov.in/');
    } else if (principalEmployerCentralSphere === 'no') {
      effectiveSphere = jurisdiction.id === 'central_sphere' ? 'central' : 'state';
      primaryAuthority = jurisdiction.primaryAuthorityTitle;
      secondaryAuthority = jurisdiction.safetyInspectorateTitle;
      recommendedChannelId =
        goal.id === 'personal_monetary_claim' ? 'samadhan_claim' : 'oshwc_inspectorate';
      routingSummary =
        'Where the Principal Employer is a State-sphere private factory, commercial office, mall, IT park, or State PSU, route to the State Labour Commissionerate (for wages/contract-labour dues) or State Factory Inspectorate / DISH (for factory OSH hazards).';
      if (jurisdiction.primaryPortalUrl) {
        addLink(jurisdiction.primaryPortalLabel, jurisdiction.primaryPortalUrl);
      }
      addLink('CLC State Labour Departments Directory', 'https://clc.gov.in/state-labour-departments/');
    } else {
      effectiveSphere = 'undetermined';
      primaryAuthority =
        'Verify Principal Employer’s Sphere First (Central PSU/Bank/Railway/Mine/Port vs State-Sphere Entity)';
      secondaryAuthority =
        'Check workplace statutory notice board, contractor licence display, or call NALSA 15100 before filing';
      recommendedChannelId = 'oshwc_inspectorate';
      routingSummary =
        'Contract workers frequently get delayed when filing against the staffing agency in the wrong sphere. Confirm who the Principal Employer is before choosing CLC(C) SAMADHAN vs State Labour Portal.';
      warnings.push(
        'Appropriate Government not yet confirmed: select Yes or No for whether the Principal Employer at your work site is Central Sphere.',
      );
      addLink('Chief Labour Commissioner (Central)', 'https://clc.gov.in/');
      addLink('CLC State Labour Departments Directory', 'https://clc.gov.in/state-labour-departments/');
    }
  } else if (establishment.id === 'factory_manufacturing') {
    if (jurisdiction.id === 'unsure_sphere') {
      effectiveSphere = 'undetermined';
      routingSummary =
        'Most private manufacturing factories fall under the State Chief Inspector of Factories / DISH for safety and State Labour Commissioner for wages — unless the factory is carried on by or under the authority of the Central Government / CPSU.';
      warnings.push(
        'Verify whether the factory is a Central Government / CPSU / Defence establishment or a State-sphere private/state factory before filing.',
      );
    } else if (jurisdiction.id === 'central_sphere') {
      effectiveSphere = 'central';
      routingSummary =
        'For Central Government / CPSU factories, wages and industrial disputes route to CLC(C) via SAMADHAN, while OSHWC factory safety inspections follow the notified Central/State Inspector-cum-Facilitator and DGFASLI technical standards.';
    } else {
      effectiveSphere = 'state';
      if (goal.id === 'safety_general_inspection') {
        primaryAuthority = jurisdiction.safetyInspectorateTitle;
        secondaryAuthority = `${jurisdiction.primaryAuthorityTitle} (for wages/registers)`;
        routingSummary =
          'Workplace safety, hazardous machinery, ventilation, fire exits, and OSHWC factory conditions route primarily to your State Chief Inspector of Factories / Directorate of Industrial Safety & Health (DISH).';
      } else {
        primaryAuthority = jurisdiction.primaryAuthorityTitle;
        secondaryAuthority = jurisdiction.safetyInspectorateTitle;
        routingSummary =
          'Wage, overtime, gratuity, bonus, and individual termination claims for State-sphere factories route to your State Labour Commissionerate / Competent Authority.';
      }
    }
    recommendedChannelId =
      goal.id === 'personal_monetary_claim' ? 'samadhan_claim' : 'oshwc_inspectorate';
    if (jurisdiction.primaryPortalUrl) {
      addLink(jurisdiction.primaryPortalLabel, jurisdiction.primaryPortalUrl);
    }
    if (jurisdiction.secondaryPortalUrl) {
      addLink(jurisdiction.secondaryPortalLabel, jurisdiction.secondaryPortalUrl);
    }
    addLink('DGFASLI / DGOSH Reference Portal', 'https://dgfasli.gov.in/');
  } else {
    // shop_commercial_it or building_construction
    if (jurisdiction.id === 'unsure_sphere') {
      effectiveSphere = 'undetermined';
      routingSummary =
        establishment.id === 'building_construction'
          ? 'Construction sites route to CLC(C)/SAMADHAN if executing Central Govt, Railway, Airport, Port, or CPSU contracts; otherwise they route to the State Labour / BOCW Inspectorate.'
          : 'Shops, commercial offices, warehouses, and IT/ITES generally fall under the State Labour Commissionerate — except Banks, Insurance Companies, Telecom, Airlines, Railways, and CPSUs, which fall under Central Sphere (CLC(C)/SAMADHAN).';
      warnings.push(
        'Verify your employer’s Appropriate Government (Central Sphere sector vs State Sphere private shop/site) before submitting.',
      );
    } else if (jurisdiction.id === 'central_sphere') {
      effectiveSphere = 'central';
      routingSummary =
        'Central Sphere establishments (Banks, Insurance, Telecom, Airlines, Railways, Central Govt/CPSU construction works) route to CLC(C) / RLC(C) via SAMADHAN.';
    } else {
      effectiveSphere = 'state';
      routingSummary =
        establishment.id === 'building_construction'
          ? 'State-sphere building & construction sites route to your State Labour Department / State BOCW & OSHWC Inspectorate.'
          : 'Private shops, offices, retail stores, hospitality units, and IT/ITES offices confined to the State route to the State Labour Commissionerate / Shops & Establishments Inspectorate.';
    }
    recommendedChannelId =
      goal.id === 'personal_monetary_claim' ? 'samadhan_claim' : 'oshwc_inspectorate';
    if (jurisdiction.primaryPortalUrl) {
      addLink(jurisdiction.primaryPortalLabel, jurisdiction.primaryPortalUrl);
    }
    if (jurisdiction.secondaryPortalUrl) {
      addLink(jurisdiction.secondaryPortalLabel, jurisdiction.secondaryPortalUrl);
    }
  }

  if (goal.id === 'collective_union_filing') {
    recommendedChannelId = 'trade_union_collective';
    nextSteps.push(
      'Under Code on Wages Sec. 45(4) & Rule 53 (2026) and the IR Code, a registered Trade Union can file a collective complaint/claim — reducing single-worker exposure at intake, though worker lists are typically needed for back-wage orders.',
    );
  } else if (goal.id === 'personal_monetary_claim') {
    nextSteps.push(
      'Personal wage, overtime, gratuity, or termination claims require issuing notice to the employer. Do NOT expect your identity to remain hidden from the employer in individual recovery proceedings.',
    );
  } else if (goal.id === 'safety_general_inspection') {
    nextSteps.push(
      'When filing an OSH safety or working-condition complaint to an Inspector-cum-Facilitator, explicitly state that you do NOT consent to source disclosure under OSHWC Code Sec. 39(3).',
    );
  } else {
    nextSteps.push(
      'For PF/ESIC defaults or urgent child-labour reports, keep your docket/registration number safely outside workplace devices.',
    );
  }

  if (jurisdiction.isFallback) {
    warnings.push(
      jurisdiction.id === 'other_state_ut'
        ? 'Other State / UT selected: never substitute another state’s portal. Use the CLC(C) State Labour Departments directory to locate your exact official .gov.in / .nic.in portal.'
        : 'Jurisdiction still unconfirmed: State Labour Inspectors cannot inspect Central Sphere establishments and vice versa.',
    );
  }

  addLink('NALSA Free Legal Aid (15100)', 'https://nalsa.gov.in/');
  addLink('CPGRAMS Escalation Portal', 'https://pgportal.gov.in/');

  return {
    jurisdiction,
    establishment,
    goal,
    effectiveSphere,
    primaryAuthority,
    secondaryAuthority,
    recommendedChannelId,
    routingSummary,
    warnings,
    nextSteps,
    verifiedLinks: links,
    canDetermineBindingJurisdiction: false,
    promisesAnonymity: false,
    promisesEnforcementOutcome: false,
    boundaryDisclaimer: NO_PROMISE_GUARDRAIL,
  };
}

/**
 * Evaluates realistic confidentiality options and identity-exposure risks without
 * promising anonymity or enforcement outcomes.
 *
 * @param {object} params
 * @param {string} params.filingChannelId
 * @param {'single_worker' | 'small_shift_under_10' | 'plant_wide_group'} params.teamSize
 * @param {'yes' | 'no' | 'unsure'} params.recentConfrontation
 * @param {string} params.complaintGoalId
 */
export function evaluateConfidentialityProfile({
  filingChannelId = 'oshwc_inspectorate',
  teamSize = 'small_shift_under_10',
  recentConfrontation = 'no',
  complaintGoalId = 'safety_general_inspection',
} = {}) {
  const channel =
    FILING_CHANNELS.find((item) => item.id === filingChannelId) ?? FILING_CHANNELS[0];

  const confirmedProtections = [];
  const confirmedLimitations = [];
  let protectionStatus = 'source_confidentiality_with_limits';
  let headline = 'Source Confidentiality Confirmed Under OSHWC Sec. 39(3) — NOT Absolute Anonymity';

  if (filingChannelId === 'oshwc_inspectorate') {
    if (complaintGoalId === 'personal_monetary_claim') {
      protectionStatus = 'employer_notice_expected';
      headline =
        'Warning: Individual Monetary / Termination Claims Cannot Stay Confidential From the Employer';
      confirmedLimitations.push(
        'Even if sent to an inspection office, individual back-wage, gratuity, or dismissal claims under Code on Wages Sec. 45 / Rule 53 or SAMADHAN require notifying the employer for response and adjudication.',
      );
    } else {
      confirmedProtections.push(
        'OSHWC Code, 2020 Sec. 39(3) (and legacy Factories Act Sec. 118A) bars the Chief Inspector-cum-Facilitator / Inspector-cum-Facilitator from disclosing the complaint source without your consent — overriding the RTI Act, 2005 — and bars telling the employer during inspection that the visit was triggered by a complaint.',
      );
      confirmedProtections.push(
        'OSHWC Code Sec. 121 prescribes penalties for unauthorized official breach of statutory secrecy.',
      );
    }
    confirmedLimitations.push(
      'Official portals and inspection intakes normally require verifiable complainant contact/OTP details; fully anonymous letters face rejection under DoPT/CVC guidelines.',
    );
  } else if (filingChannelId === 'samadhan_claim') {
    protectionStatus = 'employer_notice_expected';
    headline = 'Identified Filing: Employer Receives Notice in SAMADHAN / Individual Claims';
    confirmedProtections.push(
      'Third-party public RTI requests remain subject to RTI Act Sec. 8(1)(g) personal-safety exemptions where applicable, but this does NOT hide your identity from your employer.',
    );
    confirmedLimitations.push(
      'SAMADHAN (`samadhan.labour.gov.in`) requires mobile/email OTP verification and serves dispute/claim notices directly on the employer so conciliation or hearing can proceed.',
    );
  } else if (filingChannelId === 'trade_union_collective') {
    protectionStatus = 'collective_buffer_with_disclosure_for_dues';
    headline = 'Collective Union Filing Reduces Single-Worker Exposure at Intake (Not Full Anonymity)';
    confirmedProtections.push(
      'Under Code on Wages Sec. 45(4) & Central Rule 53 (2026), a registered Trade Union can initiate complaints or group applications on behalf of members.',
    );
    confirmedLimitations.push(
      'Individual worker names and service periods are normally required later when calculating individual monetary back-wages or proving specific workplace harm.',
    );
  } else if (filingChannelId === 'epfigms_esic') {
    protectionStatus = 'employer_notice_expected';
    headline = 'Account-Linked Filing (UAN / IP Number & OTP Required — Not Anonymous)';
    confirmedProtections.push(
      'EPFiGMS and ESIC handle grievances through statutory social-security records rather than publishing complainant identities to the general public.',
    );
    confirmedLimitations.push(
      'Your UAN / ESIC Insured Person number and employer compliance reconciliation inevitably link the grievance to your employment record.',
    );
  } else if (filingChannelId === 'cpgrams') {
    protectionStatus = 'identified_to_portal_dopt_bar';
    headline = 'CPGRAMS Requires OTP Registration; DoPT Bars Action on Anonymous Letters';
    confirmedProtections.push(
      'CPGRAMS holds contact details for administrative grievance tracking rather than public posting, and RTI Sec. 8(1)(g) shields safety-sensitive sources.',
    );
    confirmedLimitations.push(
      'Under DoPT OM No. 104/76/2011-AVD.I and CPGRAMS rules, anonymous or unverified pseudonymous grievances are closed without inquiry.',
    );
  } else {
    // pencil_child_labour
    protectionStatus = 'verified_intake_urgent_rescue';
    headline = 'PENCIL Requires Verifiable Routing Inputs; Use 1098 / 112 for Urgent Rescue';
    confirmedProtections.push(
      'PENCIL routes incidents to the District Nodal Officer (DNO) for verification and First Action Report (FAR), keeping complainant particulars out of public child-tracking displays.',
    );
    confirmedLimitations.push(
      'Absolute anonymity cannot be promised if District authorities or police require a witness statement during rescue or prosecution.',
    );
  }

  // Contextual inference & retaliation warnings
  if (teamSize === 'single_worker') {
    confirmedLimitations.push(
      'High Inference Risk (Single-Worker Issue): Even if an inspector masks the complaint trigger under OSHWC Sec. 39(3), management can often deduce who complained when only one worker faces the issue.',
    );
  } else if (teamSize === 'small_shift_under_10') {
    confirmedLimitations.push(
      'Moderate-to-High Inference Risk (Small Crew <10): In small teams or single shifts, employers frequently guess the source of a complaint.',
    );
  }

  if (recentConfrontation === 'yes') {
    confirmedLimitations.push(
      'Recent Direct Confrontation Warning: If you recently argued with or emailed HR/management about this exact violation, management may connect a subsequent inspection to you.',
    );
  } else if (recentConfrontation === 'unsure') {
    confirmedLimitations.push(
      'Assume Inference Is Possible: Treat any prior informal complaint, WhatsApp message, or shift dispute as a factor that could let management infer your identity.',
    );
  }

  confirmedLimitations.push(
    'Note on Whistle Blowers Protection Act, 2014: Applies only to public servants and has not been brought into force/notified; private-sector workers cannot rely on it as an active statutory shield.',
  );

  return {
    channel,
    protectionStatus,
    headline,
    confirmedProtections,
    confirmedLimitations,
    promisesAnonymity: false,
    promisesEnforcementOutcome: false,
    boundaryDisclaimer: NO_PROMISE_GUARDRAIL,
  };
}

/**
 * Resolves a portal/law catalog entry with safe URL filtering and freshness status.
 * @param {object} record
 * @param {string} [referenceDate]
 */
export function resolveAuthorityRecord(record, referenceDate = CATALOG_REFERENCE_DATE) {
  const safeUrl = isSafeAuthorityUrl(record.officialUrl) ? record.officialUrl : null;
  const freshness = evaluateSourceFreshness(record.lastVerifiedDate, referenceDate);

  return {
    ...record,
    officialUrl: safeUrl,
    trackingMechanism: record.trackingMechanism || MISSING_FIELD_LABEL,
    anonymousOptionRule: record.anonymousOptionRule || MISSING_FIELD_LABEL,
    freshness,
  };
}

/**
 * Filters portal/law records by category, provenance type, freshness, and query text.
 * @param {Array<object>} resolvedRecords
 * @param {object} [filters]
 */
export function filterAuthorityRecords(
  resolvedRecords,
  { category = 'all', provenanceType = 'all', freshness = 'all', query = '' } = {},
) {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return resolvedRecords.filter((rec) => {
    if (category !== 'all' && rec.category !== category) return false;
    if (provenanceType === 'official_portal' && rec.isIllustrativeDemo) return false;
    if (provenanceType === 'illustrative_demo' && !rec.isIllustrativeDemo) return false;
    if (freshness !== 'all' && rec.freshness.status !== freshness) return false;
    if (needle) {
      const haystack = `${rec.title} ${rec.jurisdictionScope} ${rec.portalRole} ${rec.anonymousOptionRule} ${rec.trackingMechanism}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

/**
 * Exports filtered portal/rule catalog records to CWE-1236-safe CSV.
 * @param {Array<object>} resolvedRecords
 * @returns {string}
 */
export function exportPortalCatalogToCsv(resolvedRecords) {
  const headers = [
    'ID',
    'Title',
    'Provenance',
    'Jurisdiction Scope',
    'Portal Role',
    'Confirmed Anonymous / Confidentiality Rule',
    'Tracking Mechanism',
    'Official URL',
    'Last Verified',
  ];
  const rows = resolvedRecords.map((rec) =>
    [
      rec.id,
      rec.title,
      rec.isIllustrativeDemo ? 'Illustrative Demo' : 'Official Portal / Rule',
      rec.jurisdictionScope,
      rec.portalRole,
      rec.anonymousOptionRule,
      rec.trackingMechanism,
      rec.officialUrl ?? 'Unavailable',
      rec.lastVerifiedDate,
    ]
      .map(sanitizeCsvCell)
      .join(','),
  );
  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Groups the 12-item safe evidence checklist into stages and computes progress.
 * @param {string[]} checkedIds
 */
export function resolveEvidenceChecklist(checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const stages = [];
  const stageMap = new Map();

  for (const item of EVIDENCE_CHECKLIST_ITEMS) {
    if (!stageMap.has(item.stage)) {
      const bucket = { stage: item.stage, items: [] };
      stageMap.set(item.stage, bucket);
      stages.push(bucket);
    }
    stageMap.get(item.stage).items.push({
      ...item,
      checked: checkedSet.has(item.id),
    });
  }

  const totalCount = EVIDENCE_CHECKLIST_ITEMS.length;
  const checkedCount = EVIDENCE_CHECKLIST_ITEMS.filter((item) => checkedSet.has(item.id)).length;
  const progressPercent = totalCount === 0 ? 0 : Math.round((checkedCount / totalCount) * 100);

  return {
    stages,
    totalCount,
    checkedCount,
    progressPercent,
  };
}

/**
 * Validates a local complaint reference-number tracker entry before saving.
 * Blocks PII (phone, Aadhaar, PAN, IFSC, email, UPI, bank account, OTP/password)
 * and unsafe promises of anonymity or guaranteed enforcement outcomes.
 *
 * @param {object} entry
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateTrackerEntry(entry = {}) {
  const errors = [];
  const ref = typeof entry.referenceNumber === 'string' ? entry.referenceNumber.trim() : '';
  const est = typeof entry.establishmentLabel === 'string' ? entry.establishmentLabel.trim() : '';
  const notes = typeof entry.notes === 'string' ? entry.notes.trim() : '';

  if (!ref || ref.length < 3) {
    errors.push('Enter a complaint Reference / Docket Number (or local draft tag, at least 3 characters).');
  } else if (ref.length > 60) {
    errors.push('Reference / Docket Number must be 60 characters or fewer.');
  }

  if (!TRACKER_PORTALS.some((p) => p.id === entry.portalId)) {
    errors.push('Select a valid filing portal or authority.');
  }
  if (!TRACKER_STATUS_OPTIONS.some((s) => s.id === entry.status)) {
    errors.push('Select a valid local tracker status.');
  }
  if (!CONFIDENTIALITY_MODE_OPTIONS.some((m) => m.id === entry.confidentialityMode)) {
    errors.push('Select a valid confidentiality mode.');
  }

  if (!est) {
    errors.push('Enter a short non-sensitive establishment/site label (e.g., "Unit B — Pune Warehouse").');
  } else if (est.length > 140) {
    errors.push('Establishment label must be 140 characters or fewer.');
  }

  if (entry.submittedDate && !isValidIsoDate(entry.submittedDate)) {
    errors.push('Submitted date must be a valid YYYY-MM-DD calendar date.');
  }
  if (entry.lastCheckedDate && !isValidIsoDate(entry.lastCheckedDate)) {
    errors.push('Last checked date must be a valid YYYY-MM-DD calendar date.');
  }
  if (entry.submittedDate && entry.lastCheckedDate) {
    const delta = diffDays(entry.submittedDate, entry.lastCheckedDate);
    if (delta !== null && delta < 0) {
      errors.push('Last checked date cannot be earlier than the submission date.');
    }
  }
  if (notes.length > 400) {
    errors.push('Tracker notes must be 400 characters or fewer.');
  }

  const sensitiveCheck = scanSensitiveInput(`${ref} ${est} ${notes}`);
  if (sensitiveCheck.hasSensitiveData) {
    errors.push(
      `Remove sensitive personal/financial data (${sensitiveCheck.matches.join(', ')}) before saving locally.`,
    );
  }

  const unsafeCheck = scanUnsafeClaims(`${est} ${notes}`);
  if (unsafeCheck.hasUnsafeClaim) {
    errors.push(...unsafeCheck.reasons);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes informational elapsed days and non-binding follow-up reminders for a
 * reference-number tracker entry without promising timelines or outcomes.
 *
 * @param {object} entry
 * @param {string} [referenceDate]
 */
export function evaluateTrackerEntry(entry, referenceDate = CATALOG_REFERENCE_DATE) {
  const portal =
    TRACKER_PORTALS.find((item) => item.id === entry.portalId) ?? TRACKER_PORTALS[0];
  const statusObj =
    TRACKER_STATUS_OPTIONS.find((item) => item.id === entry.status) ?? TRACKER_STATUS_OPTIONS[0];
  const confObj =
    CONFIDENTIALITY_MODE_OPTIONS.find((item) => item.id === entry.confidentialityMode) ??
    CONFIDENTIALITY_MODE_OPTIONS[3];

  const daysSinceSubmitted =
    entry.submittedDate && isValidIsoDate(entry.submittedDate)
      ? diffDays(entry.submittedDate, referenceDate)
      : null;
  const daysSinceLastCheck =
    entry.lastCheckedDate && isValidIsoDate(entry.lastCheckedDate)
      ? diffDays(entry.lastCheckedDate, referenceDate)
      : null;

  let followupHint =
    'Check status directly on the official portal using your reference number and registered OTP.';
  if (entry.status === 'prepared_local') {
    followupHint =
      'Local draft only — not yet submitted to any authority. Verify jurisdiction and official `.gov.in` domain before filing.';
  } else if (entry.status === 'resolved_closed') {
    followupHint =
      'Marked closed locally. If closed without resolution or order compliance, consult NALSA (15100) or appeal/CPGRAMS options on the official portal.';
  } else if (daysSinceLastCheck !== null && daysSinceLastCheck >= 30) {
    followupHint =
      '30+ days since last recorded check: inspect portal status directly; if central grievance handling is stalled, consider a procedural CPGRAMS check (without exposing confidential third-party details).';
  } else if (daysSinceLastCheck !== null && daysSinceLastCheck >= 15) {
    followupHint =
      '15+ days since last check: verify whether an inspection note, summons, or deficiency memo was posted on the portal.';
  }

  return {
    ...entry,
    portalLabel: portal.label,
    statusLabel: statusObj.label,
    confidentialityLabel: confObj.label,
    daysSinceSubmitted,
    daysSinceLastCheck,
    followupHint,
    guaranteesDeadline: false,
    promisesEnforcementOutcome: false,
  };
}

/**
 * Exports local reference-number tracker entries to CWE-1236-safe, PII-redacted CSV.
 * @param {Array<object>} entries
 * @param {string} [referenceDate]
 * @returns {string}
 */
export function exportTrackerToCsv(entries, referenceDate = CATALOG_REFERENCE_DATE) {
  const headers = [
    'Reference Number',
    'Provenance',
    'Portal / Authority',
    'Establishment Label',
    'Submitted Date',
    'Last Checked Date',
    'Status',
    'Confidentiality Mode',
    'Follow-Up Reminder (Non-Binding)',
    'Notes',
  ];
  const rows = (Array.isArray(entries) ? entries : []).map((raw) => {
    const evaluated = evaluateTrackerEntry(raw, referenceDate);
    return [
      evaluated.referenceNumber,
      evaluated.isIllustrativeDemo ? 'Illustrative Demo' : 'Local User Record',
      evaluated.portalLabel,
      evaluated.establishmentLabel,
      evaluated.submittedDate || 'Not set',
      evaluated.lastCheckedDate || 'Not set',
      evaluated.statusLabel,
      evaluated.confidentialityLabel,
      evaluated.followupHint,
      evaluated.notes || '',
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });
  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Validates draft inputs before building a local preparation or follow-up brief.
 * @param {object} draft
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateFollowupBrief(draft = {}) {
  const errors = [];
  const summary = typeof draft.issueSummary === 'string' ? draft.issueSummary.trim() : '';
  const workplaceContext =
    typeof draft.workplaceContext === 'string' ? draft.workplaceContext.trim() : '';
  const disclosurePreference =
    typeof draft.disclosurePreference === 'string' ? draft.disclosurePreference.trim() : '';

  if (!workplaceContext) {
    errors.push('Enter a general establishment & jurisdiction context (without personal phone/email/Aadhaar).');
  }
  if (!summary || summary.length < 20) {
    errors.push('Enter a factual summary of at least 20 characters (dates, hazard/wage facts, or docket status).');
  }

  const combined = `${workplaceContext} ${summary} ${disclosurePreference}`;
  const sensitiveCheck = scanSensitiveInput(combined);
  if (sensitiveCheck.hasSensitiveData) {
    errors.push(
      `Remove sensitive personal/financial data (${sensitiveCheck.matches.join(', ')}) before generating the brief.`,
    );
  }

  const unsafeCheck = scanUnsafeClaims(combined);
  if (unsafeCheck.hasUnsafeClaim) {
    errors.push(...unsafeCheck.reasons);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds a PII-scrubbed, non-promissory complaint & follow-up preparation brief.
 * @param {object} draft
 * @param {object} routingResult
 * @param {object} confidentialityResult
 * @param {Array<object>} trackerEntries
 * @returns {string}
 */
export function buildFollowupBrief(
  draft,
  routingResult,
  confidentialityResult,
  trackerEntries = [],
) {
  const workplaceContext = redactSensitiveText(draft.workplaceContext || '').trim();
  const issueSummary = redactSensitiveText(draft.issueSummary || '').trim();
  const disclosurePreference = redactSensitiveText(draft.disclosurePreference || '').trim();
  const checkedIds = Array.isArray(draft.checkedItemIds) ? draft.checkedItemIds : [];
  const checklist = resolveEvidenceChecklist(checkedIds);

  const lines = [
    'LABOUR-INSPECTION COMPLAINT & FOLLOW-UP PREPARATION BRIEF (LOCAL DRAFT)',
    '========================================================================',
    `Prepared Date (Local Reference): ${CATALOG_REFERENCE_DATE}`,
    `Selected Jurisdiction / Sphere: ${routingResult.jurisdiction.name}`,
    `Selected Establishment Type: ${routingResult.establishment.label}`,
    `Primary Routed Authority: ${routingResult.primaryAuthority}`,
    `Safety / Secondary Inspectorate: ${routingResult.secondaryAuthority}`,
    `Selected Confidentiality Channel: ${confidentialityResult.channel.label}`,
    `Confidentiality Assessment: ${confidentialityResult.headline}`,
    '',
    '1. WORKPLACE & JURISDICTION CONTEXT (PII-SCRUBBED)',
    workplaceContext || 'Not provided',
    '',
    '2. FACTUAL SUMMARY & DATES',
    issueSummary || 'Not provided',
    '',
    '3. DISCLOSURE PREFERENCE NOTE',
    disclosurePreference ||
      'For OSHWC safety/working-condition complaints: explicitly state whether consent for source disclosure under OSHWC Code Sec. 39(3) is withheld. Note: individual wage/termination claims notify the employer.',
    '',
    `4. SAFE EVIDENCE CHECKLIST (${checklist.checkedCount}/${checklist.totalCount} items confirmed locally)`,
    ...(checkedIds.length > 0
      ? EVIDENCE_CHECKLIST_ITEMS.filter((item) => checkedIds.includes(item.id)).map(
          (item) => `- [x] ${item.label} (${item.statutoryRef})`,
        )
      : ['- [ ] No checklist items marked yet']),
    '',
    '5. LOCAL REFERENCE-NUMBER TRACKER SNAPSHOT',
    ...(trackerEntries.length > 0
      ? trackerEntries.map((raw) => {
          const item = evaluateTrackerEntry(raw);
          return `- ${redactSensitiveText(item.referenceNumber)} | ${item.portalLabel} | ${item.statusLabel} | Submitted: ${item.submittedDate || 'N/A'}`;
        })
      : ['- No local reference numbers recorded yet']),
    '',
    '6. IMPORTANT LIMITATIONS (NO PROMISE OF ANONYMITY OR OUTCOME)',
    '- Civic Help Setu is an educational guide only and does NOT submit, verify, or enforce complaints.',
    '- No promise of anonymity: digital portals normally require OTP/contact verification, employer notice applies in personal claims, and small-team inference risks remain even under OSHWC Sec. 39(3).',
    '- No promise of enforcement outcome: inspections, orders, timelines, and recovery rest solely with the competent statutory authority.',
    '- Free legal aid helpline: NALSA 15100 | Emergency: 112 | Childline: 1098 | Cyber fraud: 1930.',
  ];

  return lines.join('\n');
}
