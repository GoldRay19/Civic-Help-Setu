/**
 * @file workflowEngine.js
 * @description Pure, deterministic jurisdiction-aware workflow engine, freshness evaluator,
 * branching decision guide, multi-agency coordination matrix, checklist generator,
 * exporter, and correction-draft builder for Issue #6910.
 */

import {
  CLAIM_STAGES,
  CORRECTION_CATEGORIES,
  FRESHNESS_THRESHOLDS_DAYS,
  LOCAL_BODY_TYPES,
  LOSS_CATEGORIES,
  OUT_OF_SCOPE_NOTICE,
  SCHEMA_VERSION,
  STATE_PROFILES,
  TIER_COMPARISON_MATRIX,
  isValidIsoDate,
  validateCorrectionDraftInput,
  validateGuideInput,
} from './schema.js';
import {
  escapeCsvCell,
  maskReference,
  redactDisasterReliefText,
  sanitizeOfficialUrl,
  toPublicSourceRecord,
} from './privacy.js';
import { OFFICIAL_SOURCES } from './sources.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseUtcMidnight(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Evaluates source freshness and transparency status relative to a reference date.
 * Never masks `conflicting`, `unavailable`, `out_of_scope`, or `outdated` behind age checks.
 */
export function evaluateSourceFreshness(source, referenceDate = getTodayIsoDate()) {
  const safeUrl = source && source.sourceUrl ? sanitizeOfficialUrl(source.sourceUrl) : null;
  const thresholds =
    (source && FRESHNESS_THRESHOLDS_DAYS[source.sourceType]) ||
    FRESHNESS_THRESHOLDS_DAYS.benefit_portal;

  if (!source || typeof source !== 'object') {
    return {
      status: 'unverified',
      label: 'Unverified',
      ageDays: null,
      thresholdDays: thresholds.outdatedDays,
      reason: 'Source metadata is missing.',
      safeUrl: null,
    };
  }

  const refMs = parseUtcMidnight(referenceDate);
  const verifiedMs = parseUtcMidnight(source.lastVerifiedDate);
  const ageDays =
    refMs !== null && verifiedMs !== null ? Math.floor((refMs - verifiedMs) / MS_PER_DAY) : null;

  if (source.verificationStatus === 'out_of_scope') {
    return {
      status: 'out_of_scope',
      label: 'Out of Scope / Reference Only',
      ageDays,
      thresholdDays: thresholds.outdatedDays,
      reason: source.conflictOrGapNote || 'Direct action falls outside Civic Help Setu scope.',
      safeUrl,
    };
  }

  if (source.verificationStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable / Not Indexed',
      ageDays,
      thresholdDays: thresholds.outdatedDays,
      reason:
        source.conflictOrGapNote || 'Official source URL or live notice is currently unavailable.',
      safeUrl: null,
    };
  }

  if (source.verificationStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting / Overlap Notice',
      ageDays,
      thresholdDays: thresholds.outdatedDays,
      reason:
        source.conflictOrGapNote ||
        'Overlapping or changing official rules detected. Confirm directly with the issuing authority.',
      safeUrl,
    };
  }

  if (source.verificationStatus === 'outdated') {
    return {
      status: 'outdated',
      label: 'Outdated / Superseded',
      ageDays,
      thresholdDays: thresholds.outdatedDays,
      reason:
        source.conflictOrGapNote ||
        'Reference is superseded or past its verification review window.',
      safeUrl,
    };
  }

  if (source.sourceUrl && !safeUrl) {
    return {
      status: 'unverified',
      label: 'Unverified Link Blocked',
      ageDays,
      thresholdDays: thresholds.outdatedDays,
      reason: 'URL did not pass HTTPS official-host allowlist validation and is hidden.',
      safeUrl: null,
    };
  }

  if (verifiedMs === null || refMs === null) {
    return {
      status: 'unverified',
      label: 'Unverified Date',
      ageDays: null,
      thresholdDays: thresholds.outdatedDays,
      reason: 'No valid last-verified date is recorded for this entry.',
      safeUrl,
    };
  }

  if (ageDays < 0) {
    return {
      status: 'unverified',
      label: 'Clock Skew / Future Date',
      ageDays,
      thresholdDays: thresholds.outdatedDays,
      reason: 'Recorded verification date is ahead of the current system date; verify manually.',
      safeUrl,
    };
  }

  if (ageDays > thresholds.outdatedDays) {
    return {
      status: 'outdated',
      label: 'Outdated (Review Overdue)',
      ageDays,
      thresholdDays: thresholds.outdatedDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${thresholds.outdatedDays}-day review threshold).`,
      safeUrl,
    };
  }

  if (ageDays > thresholds.agingDays) {
    return {
      status: 'aging',
      label: 'Aging (Review Due Soon)',
      ageDays,
      thresholdDays: thresholds.outdatedDays,
      reason: `Last verified ${ageDays} days ago (review recommended after ${thresholds.agingDays} days).`,
      safeUrl,
    };
  }

  if (source.verificationStatus === 'partial') {
    return {
      status: 'partial',
      label: 'Partial Scope',
      ageDays,
      thresholdDays: thresholds.outdatedDays,
      reason:
        source.conflictOrGapNote ||
        'Portal covers alerts, policy, or partial steps rather than full end-to-end claim filing.',
      safeUrl,
    };
  }

  return {
    status: 'verified',
    label: 'Verified',
    ageDays,
    thresholdDays: thresholds.outdatedDays,
    reason: `Last verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago within the ${thresholds.outdatedDays}-day window.`,
    safeUrl,
  };
}

function enrichSource(source, referenceDate) {
  return {
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  };
}

function matchesState(source, stateCode) {
  if (!Array.isArray(source.stateCodes)) return false;
  return source.stateCodes.includes('ALL') || source.stateCodes.includes(stateCode);
}

function findSourcesByIds(ids, enrichedById) {
  const seen = new Set();
  const list = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const item = enrichedById.get(id);
    if (item) {
      seen.add(id);
      list.push(item);
    }
  }
  return list;
}

function buildDecisionGuidance(input, stateProfile, localBodyProfile) {
  const items = [];

  if (input.disasterNotified === 'no') {
    items.push({
      id: 'dec-not-notified',
      tone: 'warning',
      title: 'Event not yet notified — do not rely on SDRF form deadlines yet',
      action: `Confirm with your ${stateProfile.name} District Collectorate / DDMA whether the event qualifies as a notified State or local calamity. Meanwhile, keep dated objective records and check if standalone insurance (e.g., PMFBY) has separate intimation windows.`,
    });
  } else if (input.disasterNotified === 'unsure') {
    items.push({
      id: 'dec-check-notification',
      tone: 'info',
      title: 'Verify the active State/District notification before submitting',
      action: `Check the linked ${stateProfile.name} portal (or District Collector notice board if unavailable) and record the official notification/GO version rather than relying on older brochures or superseded 2015–20 norms.`,
    });
  } else {
    items.push({
      id: 'dec-notified-yes',
      tone: 'ok',
      title: 'Event notified — note the exact filing window and office',
      action: `Keep a copy or reference of the active notification date and proceed with field verification via ${localBodyProfile.fieldDesk}.`,
    });
  }

  if (input.surveyCompleted === 'no') {
    items.push({
      id: 'dec-survey-pending',
      tone: 'info',
      title: 'Field survey / panchnama not completed yet',
      action: `Ask ${localBodyProfile.fieldDesk} for the scheduled survey date and request a signed acknowledgement or inspection register entry once visited.`,
    });
  } else if (input.surveyCompleted === 'disputed') {
    items.push({
      id: 'dec-survey-disputed',
      tone: 'warning',
      title: 'Disputed survey listing or damage tier',
      action:
        'Do not alter official sheets. Submit a factual written re-verification request to the Tahsildar / SDM citing objective dated photos and prior notice references.',
    });
  }

  if (input.priorBenefitFiled === 'yes' || input.priorBenefitFiled === 'unsure') {
    items.push({
      id: 'dec-overlap-check',
      tone: 'warning',
      title: 'Prior or parallel benefit filing — attach a non-duplication declaration',
      action:
        'Document which distinct loss component each agency/insurer covers (for example, PMFBY insurance vs. SDRF input subsidy, or PM-JAY hospital cashless care vs. SDRF injury relief) to prevent duplicate-check holds.',
    });
  }

  if (input.dbtIssue === 'pending') {
    items.push({
      id: 'dec-dbt-pending',
      tone: 'info',
      title: 'Payment pending at Treasury / PFMS',
      action:
        'Verify the sanction order date with the issuing office. State-treasury-only SDRF transfers may not appear on central PFMS (pfms.nic.in).',
    });
  } else if (input.dbtIssue === 'failed') {
    items.push({
      id: 'dec-dbt-failed',
      tone: 'warning',
      title: 'DBT failed or returned — obtain the rejection reason code',
      action:
        'Update account/IFSC details directly with your bank branch and official relief office (never share OTPs or PINs). If unresolved 30 days after a written bank complaint, consider the RBI Integrated Ombudsman (cms.rbi.org.in).',
    });
  }

  return items;
}

function buildBenefitCoordinationMatrix(input, enrichedById) {
  const isUrban = input.localBodyType === 'urban_municipal';
  const stateSourceIds = [...enrichedById.values()]
    .filter((s) => s.tier === 'state' && s.stateCodes.includes(input.stateCode))
    .map((s) => s.id);
  const lossLabelMap = new Map(LOSS_CATEGORIES.map((c) => [c.id, c.label]));

  const definitions = {
    ex_gratia_injury: {
      leadAuthority: 'District Collector / DDMA / State Relief Commissioner (SDRF)',
      parallelPrograms: [
        'Ayushman Bharat PM-JAY or State Health Scheme (hospital care)',
        'e-Shram / State Labour Board accident welfare (if unorganized worker)',
        'NALSA / DLSA free legal aid (succession or contested claim support)',
      ],
      sequencingSteps: [
        'Seek urgent medical care via official hospital / 112 first; obtain discharge/MLC/death summary.',
        'File SDRF ex-gratia or disability/injury inquiry with the District Relief Branch using the notified state form.',
        'Check whether inpatient bills were settled cashlessly under PM-JAY / state insurance before claiming reimbursement separately.',
      ],
      overlapConflictWarning:
        'Potential overlap: Hospitalization relief under SDRF norms and cashless treatment under PM-JAY/state schemes are administered by separate agencies. Confirm state non-duplication rules before submitting bills twice.',
      hasConflict: true,
      sourceIds: ['mha-dm-sdrf-norms', 'pmjay-health', 'eshram-portal', 'nalsa-legal-aid', ...stateSourceIds, 'district-ddma-collector'],
    },
    house_shelter: {
      leadAuthority: 'Revenue Dept. / District Collector (SDRF immediate damage aid)',
      parallelPrograms: [
        isUrban ? 'PMAY-U (Urban permanent housing reconstruction)' : 'PMAY-G (Rural permanent housing reconstruction)',
        isUrban ? 'Urban Local Body / UDMA temporary shelter coordination' : 'Gram Panchayat / Block temporary relief camp register',
        'NFSA / State emergency relief ration kit',
      ],
      sequencingSteps: [
        'Ensure safety and log temporary stay with the official camp or ward/village relief desk.',
        'Complete joint panchnama / engineer structural inspection before clearing debris where safe.',
        'Track immediate SDRF repair aid separately from any long-term PMAY reconstruction allocation.',
      ],
      overlapConflictWarning:
        'Immediate SDRF repair assistance and permanent PMAY housing schemes have separate eligibility lists, funding cycles, and approval orders.',
      hasConflict: false,
      sourceIds: [
        'mha-dm-sdrf-norms',
        'dm-amendment-2025-udma',
        isUrban ? 'pmay-urban' : 'pmay-gramin',
        isUrban ? 'local-urban-ulb' : input.localBodyType === 'cantonment_ut' ? 'local-cantonment-ut' : 'local-rural-panchayat',
        ...stateSourceIds,
        'district-ddma-collector',
      ],
    },
    crop_agri: {
      leadAuthority: 'Agriculture & Revenue Dept. (Joint Crop Loss Assessment)',
      parallelPrograms: [
        'PMFBY crop insurance (separate insurer notification window)',
        'PM-KISAN (regular income support — NOT disaster compensation)',
        'State agricultural input subsidy / disaster top-up orders',
      ],
      sequencingSteps: [
        'Check whether the crop is enrolled in PMFBY and submit timely insurer intimation per policy rules.',
        'Register for the state Revenue/Agriculture joint crop-loss survey (Patwari/Lekhpal/Agri officer).',
        'Keep a non-duplication log separating insurance payout details from SDRF input subsidy claims.',
      ],
      overlapConflictWarning:
        'High overlap risk: PMFBY insurance claims and SDRF agricultural input subsidies do NOT automatically notify each other, and duplicate-claim rules vary by state order.',
      hasConflict: true,
      sourceIds: ['mha-dm-sdrf-norms', 'pmfby-crop-insurance', 'pmkisan-agricoop', 'csc-assisted-desk', ...stateSourceIds, 'district-ddma-collector'],
    },
    livelihood_worker: {
      leadAuthority: 'District Collector / Sectoral Dept. (Fisheries, Animal Husbandry, Labour)',
      parallelPrograms: [
        'e-Shram / State unorganized & construction worker welfare boards',
        'Department of Animal Husbandry / Fisheries boat, net & livestock loss verification',
        'CSC kiosks for assisted document/portal updates',
      ],
      sequencingSteps: [
        'Document lost tools, boats, or livestock with objective records and local officer verification.',
        'File under the specific sectoral desk designated in the district notification (not only the Revenue office).',
        'Confirm if worker-board relief applies alongside or independently of SDRF assistance.',
      ],
      overlapConflictWarning:
        'Livelihood and worker-welfare benefits are split across Revenue, Labour, Fisheries, and Animal Husbandry departments; verify each department order separately.',
      hasConflict: false,
      sourceIds: ['mha-dm-sdrf-norms', 'eshram-portal', 'csc-assisted-desk', ...stateSourceIds, 'district-ddma-collector'],
    },
    household_food: {
      leadAuthority: 'District Administration / Food & Civil Supplies Dept.',
      parallelPrograms: [
        'NFSA / One Nation One Ration Card (ONORC) portability',
        'State emergency dry-ration / cooked-food relief camps',
        'Local body / ward gratuitous relief distribution lists',
      ],
      sequencingSteps: [
        'Confirm whether your household is listed on the camp or ward/village gratuitous relief roll.',
        'If displaced across districts/states, use NFSA/ONORC portals to verify ration portability.',
        'Keep camp/distribution slips if required to link clothing/utensils or displacement relief.',
      ],
      overlapConflictWarning: '',
      hasConflict: false,
      sourceIds: [
        'mha-dm-sdrf-norms',
        'nfsa-onorc',
        isUrban ? 'local-urban-ulb' : input.localBodyType === 'cantonment_ut' ? 'local-cantonment-ut' : 'local-rural-panchayat',
        ...stateSourceIds,
        'district-ddma-collector',
      ],
    },
    docs_banking: {
      leadAuthority: 'Issuing Dept. / Bank Branch / PFMS / Treasury',
      parallelPrograms: [
        'DigiLocker digital document retrieval',
        'PFMS (pfms.nic.in) central/linked DBT lookup',
        'RBI Integrated Ombudsman (bank-side failure after 30 days)',
      ],
      sequencingSteps: [
        'Retrieve verified digital copies via DigiLocker and ask the relief office about disaster-loss affidavit/camp attestation options.',
        'Confirm whether disbursement goes via state treasury or central PFMS before assuming a transfer is missing.',
        'For failed/returned credits, request the exact rejection code and complain in writing to your bank branch first.',
      ],
      overlapConflictWarning:
        'Conflict note: Official circulars alternate between pfms.nic.in and pfms.gov.in, and state-treasury-only SDRF payments may not appear on central PFMS lookup.',
      hasConflict: true,
      sourceIds: ['digilocker-docs', 'pfms-dbt', 'rbi-ombudsman', 'csc-assisted-desk', 'nalsa-legal-aid'],
    },
  };

  return input.lossCategories.map((id) => {
    const def = definitions[id];
    return {
      lossCategoryId: id,
      lossCategoryLabel: lossLabelMap.get(id) || id,
      leadAuthority: def.leadAuthority,
      parallelPrograms: def.parallelPrograms,
      sequencingSteps: def.sequencingSteps,
      overlapConflictWarning: def.overlapConflictWarning,
      hasConflict: def.hasConflict,
      sources: findSourcesByIds(def.sourceIds, enrichedById),
    };
  });
}

function buildDynamicDocuments(input) {
  const flags = new Set(input.householdFlags || []);
  const losses = new Set(input.lossCategories || []);
  const docs = [
    {
      id: 'doc-event-notice',
      title: 'Copy or reference of active disaster notification / GO',
      category: 'common',
      required: true,
      whyNeeded: 'Confirms which rule version, filing window, and loss norms apply.',
      disasterLossFallback: 'Request the notice date and number from the Ward/Block/Tahsil notice board or official state portal.',
    },
    {
      id: 'doc-id-proof',
      title: 'Identity proof (verified copy — do not upload raw numbers here)',
      category: 'common',
      required: true,
      whyNeeded: 'Confirms household identity during verification and sanction.',
      disasterLossFallback: 'Retrieve digital copies via DigiLocker or request camp attestation / self-declaration allowed by the state order.',
    },
    {
      id: 'doc-bank-passbook',
      title: 'Active bank account & IFSC verification proof',
      category: 'common',
      required: true,
      whyNeeded: 'Used only at official offices for Direct Benefit Transfer (DBT) credit.',
      disasterLossFallback: 'Obtain a stamped account confirmation slip from your bank branch if the physical passbook was lost.',
    },
    {
      id: 'doc-survey-receipt',
      title: 'Signed acknowledgement / panchnama / survey slip',
      category: 'common',
      required: true,
      whyNeeded: 'Creates an audit trail for follow-up if the entry is delayed or miscategorized.',
      disasterLossFallback: 'Record inspection date, inspecting desk/designation, and ask the Tahsil/Ward office for a register reference.',
    },
  ];

  if (losses.has('ex_gratia_injury')) {
    docs.push(
      {
        id: 'doc-medical-death',
        title: 'Hospital discharge/injury summary or official death/MLC record',
        category: 'ex_gratia_injury',
        required: true,
        whyNeeded: 'Establishes medical severity or cause of death for ex-gratia inquiry.',
        disasterLossFallback: 'Request a certified duplicate from the government hospital/police station or civil registration desk.',
      },
      {
        id: 'doc-legal-heir',
        title: 'Legal heir / next-of-kin declaration & non-duplication note',
        category: 'ex_gratia_injury',
        required: true,
        whyNeeded: 'Identifies eligible claimant and clarifies prior PM-JAY / insurance claims.',
        disasterLossFallback: 'Contact District Legal Services Authority (DLSA / NALSA) for free assistance with succession certificates.',
      }
    );
  }

  if (losses.has('house_shelter')) {
    docs.push(
      {
        id: 'doc-residence-proof',
        title: 'Residence / property link proof (or tenancy/utility record)',
        category: 'house_shelter',
        required: true,
        whyNeeded: 'Links the damaged structure to the affected household.',
        disasterLossFallback: 'Where title papers are lost or absent, use voter/ration/electricity records, lease proof, or Ward/Panchayat certification.',
      },
      {
        id: 'doc-damage-photos',
        title: 'Objective dated photos of structural damage (no ID cards in frame)',
        category: 'house_shelter',
        required: false,
        whyNeeded: 'Supports re-verification if field survey damage tier is disputed.',
        disasterLossFallback: 'Rely on the joint panchnama report and independent engineer note if photos could not be captured safely.',
      }
    );
  }

  if (losses.has('crop_agri')) {
    docs.push(
      {
        id: 'doc-land-crop-record',
        title: 'Cultivation / land / sowing record (Khata/Khasra or sharecropper certificate)',
        category: 'crop_agri',
        required: true,
        whyNeeded: 'Establishes affected area and crop type for SDRF or insurer assessment.',
        disasterLossFallback: 'Check official state land-record portals or obtain a Patwari/Lekhpal/Agri officer verification note.',
      },
      {
        id: 'doc-pmfby-note',
        title: 'PMFBY enrolment & separate intimation confirmation (if insured)',
        category: 'crop_agri',
        required: flags.has('crop_insured_pmfby'),
        whyNeeded: 'Prevents missed insurance deadlines and supports non-duplication disclosure.',
        disasterLossFallback: 'Confirm policy status directly with your lending bank branch, CSC kiosk, or pmfby.gov.in.',
      }
    );
  }

  if (losses.has('livelihood_worker')) {
    docs.push({
      id: 'doc-livelihood-proof',
      title: 'Trade/worker/livestock proof (e-Shram, board card, or vet/fisheries slip)',
      category: 'livelihood_worker',
      required: true,
      whyNeeded: 'Routes the claim to the right sectoral department.',
      disasterLossFallback: 'Request a field verification memo from the local Block, Fisheries, Animal Husbandry, or Labour officer.',
    });
  }

  if (losses.has('household_food')) {
    docs.push({
      id: 'doc-ration-camp',
      title: 'Ration card / camp registration / ward relief slip',
      category: 'household_food',
      required: false,
      whyNeeded: 'Supports gratuitous relief rolls and ONORC food portability.',
      disasterLossFallback: 'Ask the camp officer or Fair Price Shop to verify family entry through NFSA/state food registers.',
    });
  }

  if (flags.has('tenant_non_titleholder')) {
    docs.push({
      id: 'doc-tenant-attestation',
      title: 'Tenant / sharecropper occupancy proof & owner non-claim note',
      category: 'special_flag',
      required: true,
      whyNeeded: 'Helps separate occupant livelihood/belongings loss from owner structural claims.',
      disasterLossFallback: 'Ask local relief officers for the notified state rule covering non-titleholder occupants.',
    });
  }

  if (flags.has('migrant_displaced')) {
    docs.push({
      id: 'doc-portability-log',
      title: 'Origin/host district note for ration (ONORC) & worker portability',
      category: 'special_flag',
      required: false,
      whyNeeded: 'Supports cross-state food/welfare continuity without returning to home district.',
      disasterLossFallback: 'Approach the host District Relief Desk or DLSA helpdesk for inter-state coordination.',
    });
  }

  if (flags.has('pwd_elderly')) {
    docs.push({
      id: 'doc-accessibility-support',
      title: 'Assisted/home-visit survey request (disability or older-adult support)',
      category: 'special_flag',
      required: false,
      whyNeeded: 'Requests accessible camp placement or doorstep panchnama verification.',
      disasterLossFallback: 'Ask the Ward/Panchayat desk or DDMA control room for assisted documentation support.',
    });
  }

  if (flags.has('documents_lost') || losses.has('docs_banking')) {
    docs.push({
      id: 'doc-loss-affidavit',
      title: 'Lost-document intimation / disaster camp attestation request',
      category: 'special_flag',
      required: true,
      whyNeeded: 'Records destroyed IDs/passbooks so replacement or alternative proofs are accepted.',
      disasterLossFallback: 'Check DigiLocker first and request certified duplicates via official issuing counters.',
    });
  }

  if (input.dbtIssue === 'failed') {
    docs.push({
      id: 'doc-dbt-rejection',
      title: 'Written bank rejection reason & branch complaint receipt',
      category: 'special_flag',
      required: true,
      whyNeeded: 'Required to fix the account error and escalate to RBI Ombudsman after 30 days.',
      disasterLossFallback: 'Ask the sanctioning office for the treasury/PFMS return code printed against the payment batch.',
    });
  }

  return docs;
}

function buildEscalationLadder(input, stateProfile, localBodyProfile, enrichedById) {
  const stateSourceIds = [...enrichedById.values()]
    .filter((s) => s.tier === 'state' && s.stateCodes.includes(input.stateCode))
    .map((s) => s.id);

  return [
    {
      step: 1,
      level: 'Local Field Desk',
      authority: localBodyProfile.fieldDesk,
      whenToUse: 'First check for camp register entry, panchnama schedule, or acknowledgement receipt.',
      whatToBring: 'Dated copy of request, masked receipt reference, objective damage facts.',
      sources: findSourcesByIds(
        [
          input.localBodyType === 'urban_municipal'
            ? 'local-urban-ulb'
            : input.localBodyType === 'cantonment_ut'
              ? 'local-cantonment-ut'
              : 'local-rural-panchayat',
        ],
        enrichedById
      ),
    },
    {
      step: 2,
      level: 'Sub-Divisional / District Authority',
      authority: 'Tahsildar / SDM / District Collector / DDMA Relief Branch',
      whenToUse: 'Missed survey, disputed damage tier, missing defect memo, or unrecorded packet.',
      whatToBring: 'Written factual application referencing notice date and prior field request.',
      sources: findSourcesByIds(['district-ddma-collector'], enrichedById),
    },
    {
      step: 3,
      level: `State / UT Nodal Authority (${stateProfile.name})`,
      authority: 'State Relief Commissioner / SDMA / State Public Grievance Portal',
      whenToUse: 'Unresolved district delay, conflicting state orders, or sanction-to-treasury hold.',
      whatToBring: 'District acknowledgement, written speaking order (if issued), active rule version.',
      sources: findSourcesByIds([...stateSourceIds, 'india-gov-fallback'], enrichedById),
    },
    {
      step: 4,
      level: 'Central Scheme Grievance (CPGRAMS)',
      authority: 'CPGRAMS (pgportal.gov.in)',
      whenToUse: 'Delays in Central ministries or centrally sponsored schemes (PMFBY, PMAY, policy issues).',
      whatToBring: 'Scheme name, submission date, prior state/insurer complaint reference.',
      sources: findSourcesByIds(['cpgrams-grievance'], enrichedById),
    },
    {
      step: 5,
      level: 'Banking / DBT Failure Escalation',
      authority: 'RBI Integrated Ombudsman (cms.rbi.org.in)',
      whenToUse: 'Bank-side DBT rejection, account freeze, or branch error unresolved 30 days after written bank complaint.',
      whatToBring: 'Bank complaint copy & rejection code (do not post OTPs/PINs or raw account numbers publicly).',
      sources: findSourcesByIds(['rbi-ombudsman', 'pfms-dbt'], enrichedById),
    },
    {
      step: 6,
      level: 'Free Legal Aid & Appeal Support',
      authority: 'NALSA / SLSA / DLSA / TLSC',
      whenToUse: 'Contested rejection orders, legal-heir disputes, or inability to obtain lost mandatory documents.',
      whatToBring: 'Written rejection/defect memo and timeline summary.',
      sources: findSourcesByIds(['nalsa-legal-aid'], enrichedById),
    },
  ];
}

/**
 * Main pure workflow resolver for Issue #6910.
 */
export function resolveReliefWorkflow(rawInput, referenceDate = getTodayIsoDate()) {
  const validation = validateGuideInput(rawInput);
  const input = validation.normalized;
  const enrichedSources = OFFICIAL_SOURCES.map((s) => enrichSource(s, referenceDate));
  const enrichedById = new Map(enrichedSources.map((s) => [s.id, s]));

  const stateProfile =
    STATE_PROFILES.find((s) => s.code === input.stateCode) ||
    STATE_PROFILES[STATE_PROFILES.length - 1];
  const localBodyProfile =
    LOCAL_BODY_TYPES.find((l) => l.id === input.localBodyType) || LOCAL_BODY_TYPES[0];

  const relevantSources = enrichedSources.filter((s) => {
    if (!matchesState(s, input.stateCode)) return false;
    if (s.tier === 'local') {
      if (input.localBodyType === 'urban_municipal' && s.id !== 'local-urban-ulb') return false;
      if (input.localBodyType === 'rural_panchayat' && s.id !== 'local-rural-panchayat') return false;
      if (input.localBodyType === 'cantonment_ut' && s.id !== 'local-cantonment-ut') return false;
    }
    return true;
  });

  const authorityTiers = {
    central: relevantSources.filter((s) => s.tier === 'central'),
    state: relevantSources.filter((s) => s.tier === 'state'),
    district: relevantSources.filter((s) => s.tier === 'district'),
    local: relevantSources.filter((s) => s.tier === 'local'),
  };

  const decisionGuidance = buildDecisionGuidance(input, stateProfile, localBodyProfile);
  const coordinationMatrix = buildBenefitCoordinationMatrix(input, enrichedById);
  const documents = buildDynamicDocuments(input);
  const escalationLadder = buildEscalationLadder(input, stateProfile, localBodyProfile, enrichedById);

  const processStages = CLAIM_STAGES.map((stage) => {
    const stageSources = relevantSources.filter(
      (s) => Array.isArray(s.stageIds) && s.stageIds.includes(stage.id)
    );
    return {
      ...stage,
      isCurrent: stage.id === input.claimStage,
      sources: stageSources.slice(0, 5),
    };
  });

  const gapAlerts = [];
  if (input.stateCode === 'OTHER') {
    gapAlerts.push({
      id: 'gap-other-state',
      severity: 'partial',
      title: 'State/UT fallback active',
      message:
        'A dedicated profile for your State/UT is not mapped yet. Verify official orders through your State SDMA, Revenue Department, and india.gov.in.',
    });
  }
  if (input.stateCode === 'MP') {
    gapAlerts.push({
      id: 'gap-mp-https',
      severity: 'unavailable',
      title: 'Madhya Pradesh portal HTTPS unconfirmed',
      message:
        'The known MPSDMA URL could not be confirmed over HTTPS, so no clickable link is displayed. Verify orders at your District Collector office.',
    });
  }
  if (input.stateCode === 'DL') {
    gapAlerts.push({
      id: 'gap-dl-udma',
      severity: 'conflicting',
      title: 'Delhi NCT excluded from Section 41A UDMA',
      message:
        'Under the Disaster Management (Amendment) Act, 2025, Section 41A UDMA creation explicitly excludes Delhi NCT and Chandigarh. DDMA remains the nodal authority.',
    });
  }
  if (relevantSources.some((s) => s.freshness.status === 'conflicting')) {
    gapAlerts.push({
      id: 'gap-conflicting-rules',
      severity: 'conflicting',
      title: 'Conflicting or overlapping rules detected',
      message:
        'Check overlap notices on PMFBY vs. SDRF, PM-JAY vs. SDRF, Section 41A UDMA transition, and PFMS (.nic.in vs. .gov.in) before filing.',
    });
  }
  if (relevantSources.some((s) => s.freshness.status === 'outdated')) {
    gapAlerts.push({
      id: 'gap-outdated-reference',
      severity: 'outdated',
      title: 'Superseded or outdated reference visible for transparency',
      message:
        'Superseded 2015–20 SDRF/NDRF norms or overdue entries remain flagged visibly so older brochures are not mistaken for active rules.',
    });
  }

  return {
    validation,
    input,
    referenceDate,
    stateProfile,
    localBodyProfile,
    authorityTiers,
    tierComparison: TIER_COMPARISON_MATRIX,
    decisionGuidance,
    coordinationMatrix,
    processStages,
    documents,
    escalationLadder,
    gapAlerts,
    sources: relevantSources,
    allSources: enrichedSources,
  };
}

export function filterSources(sources, { query = '', tier = 'all', status = 'all' } = {}) {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return (Array.isArray(sources) ? sources : []).filter((source) => {
    if (tier !== 'all' && source.tier !== tier) return false;
    if (status !== 'all' && source.freshness.status !== status) return false;
    if (!needle) return true;
    const hay = [
      source.title,
      source.issuingAuthority,
      source.applicableGeography,
      source.ruleOrNoticeVersion,
      source.conflictOrGapNote,
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(needle);
  });
}

export function filterStatuses(statuses, { query = '', stage = 'all' } = {}) {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return (Array.isArray(statuses) ? statuses : []).filter((item) => {
    if (stage !== 'all' && item.stage !== stage) return false;
    if (!needle) return true;
    const hay = [item.code, item.category, item.meaning, item.nextSafeAction, item.escalationHint]
      .join(' ')
      .toLowerCase();
    return hay.includes(needle);
  });
}

export function calculateReadinessSummary(documents, checkedDocIds) {
  const list = Array.isArray(documents) ? documents : [];
  const checked = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const required = list.filter((d) => d.required);
  const completedTotal = list.filter((d) => checked.has(d.id)).length;
  const completedRequired = required.filter((d) => checked.has(d.id)).length;
  return {
    total: list.length,
    completedTotal,
    requiredTotal: required.length,
    completedRequired,
    percentComplete: list.length > 0 ? Math.round((completedTotal / list.length) * 100) : 0,
  };
}

/**
 * Generates a private local-only JSON preparation packet (`isPublicView: false`).
 * Redacts personal/financial identifiers and masks optional reference hints.
 */
export function buildPrivatePreparationPacket({
  resolved,
  checkedDocIds = [],
  personalNotes = '',
  referenceHint = '',
}) {
  const redactedNotes = redactDisasterReliefText(personalNotes);
  const maskedRef = maskReference(referenceHint);
  const readiness = calculateReadinessSummary(resolved.documents, checkedDocIds);
  const checkedSet = new Set(checkedDocIds);

  return {
    schemaVersion: SCHEMA_VERSION,
    issue: '6910',
    isPublicView: false,
    privacyNotice:
      'Private local preparation packet. Review carefully before sharing externally; never include raw IDs, bank account numbers, OTPs, or passwords.',
    disclaimer: OUT_OF_SCOPE_NOTICE,
    generatedOn: resolved.referenceDate,
    jurisdiction: {
      stateCode: resolved.input.stateCode,
      stateName: resolved.stateProfile.name,
      localBodyType: resolved.input.localBodyType,
      hazardType: resolved.input.hazardType,
      claimStage: resolved.input.claimStage,
      disasterNotified: resolved.input.disasterNotified,
      surveyCompleted: resolved.input.surveyCompleted,
      priorBenefitFiled: resolved.input.priorBenefitFiled,
      dbtIssue: resolved.input.dbtIssue,
    },
    maskedReference: maskedRef || null,
    redactedNotes: redactedNotes.text,
    redactedKindsRemoved: redactedNotes.redactedKinds,
    readiness,
    decisionSummary: resolved.decisionGuidance.map((d) => ({ title: d.title, action: d.action })),
    checklist: resolved.documents.map((doc) => ({
      id: doc.id,
      title: doc.title,
      required: doc.required,
      ready: checkedSet.has(doc.id),
      fallback: doc.disasterLossFallback,
    })),
    officialSources: resolved.sources.map((s) => ({
      id: s.id,
      title: s.title,
      issuingAuthority: s.issuingAuthority,
      sourceUrl: s.freshness.safeUrl,
      ruleOrNoticeVersion: s.ruleOrNoticeVersion,
      lastVerifiedDate: s.lastVerifiedDate,
      freshnessStatus: s.freshness.status,
    })),
  };
}

/**
 * Exports strictly public-safe official catalog metadata as CSV (CWE-1236 neutralized).
 */
export function buildPublicCatalogCsv(sources) {
  const headers = [
    'id',
    'title',
    'issuingAuthority',
    'tier',
    'applicableGeography',
    'sourceType',
    'sourceUrl',
    'ruleOrNoticeVersion',
    'lastVerifiedDate',
    'verificationStatus',
    'conflictOrGapNote',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const item of Array.isArray(sources) ? sources : []) {
    const publicRecord = toPublicSourceRecord(item);
    if (!publicRecord) continue;
    rows.push(headers.map((key) => escapeCsvCell(publicRecord[key] ?? '')).join(','));
  }
  return rows.join('\n');
}

/**
 * Builds a local redacted correction-report draft (`isPublicView: false`).
 * Rejects unofficial or non-HTTPS URLs and automatically redacts personal data.
 */
export function buildCorrectionDraft(rawDraft, allSources, referenceDate = getTodayIsoDate()) {
  const validIds = new Set((allSources || []).map((s) => s.id));
  const validation = validateCorrectionDraftInput(rawDraft, validIds);
  const errors = { ...validation.errors };

  let sanitizedRefUrl = '';
  if (validation.normalized.officialReferenceUrl) {
    sanitizedRefUrl = sanitizeOfficialUrl(validation.normalized.officialReferenceUrl);
    if (!sanitizedRefUrl) {
      errors.officialReferenceUrl =
        'Provide a credential-free HTTPS URL on an allowlisted official government/regulator domain, or leave blank.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, draft: null };
  }

  const targetSource = (allSources || []).find((s) => s.id === validation.normalized.sourceId);
  const redactedDesc = redactDisasterReliefText(validation.normalized.description);
  const categoryObj = CORRECTION_CATEGORIES.find((c) => c.id === validation.normalized.category);

  const markdown = [
    '### Incorrect or Outdated Disaster Relief Source Report (#6910)',
    `- **Source ID:** \`${validation.normalized.sourceId}\``,
    `- **Current Title:** ${targetSource ? targetSource.title : 'Unknown'}`,
    `- **Category:** ${categoryObj ? categoryObj.label : validation.normalized.category}`,
    `- **Observed Date:** ${validation.normalized.observedDate || referenceDate}`,
    `- **Official Reference URL:** ${sanitizedRefUrl || 'Not supplied'}`,
    `- **Redaction Applied:** ${redactedDesc.wasRedacted ? `Yes (${redactedDesc.redactedKinds.join(', ') || 'sanitized'})` : 'No sensitive patterns detected'}`,
    '',
    '#### Summary of Issue (Personal Data Removed)',
    redactedDesc.text,
  ].join('\n');

  return {
    valid: true,
    errors: {},
    draft: {
      isPublicView: false,
      sourceId: validation.normalized.sourceId,
      category: validation.normalized.category,
      observedDate: validation.normalized.observedDate || referenceDate,
      officialReferenceUrl: sanitizedRefUrl || null,
      redactedDescription: redactedDesc.text,
      redactedKinds: redactedDesc.redactedKinds,
      wasRedacted: redactedDesc.wasRedacted,
      markdown,
    },
  };
}
