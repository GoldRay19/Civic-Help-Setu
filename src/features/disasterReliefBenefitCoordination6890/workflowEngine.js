/**
 * @file workflowEngine.js
 * @description Pure, deterministic jurisdiction-aware workflow engine, freshness evaluator,
 * multi-agency coordination matrix, checklist generator, exporter, and correction-draft
 * builder for Issue #6890.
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

/**
 * Returns today's ISO YYYY-MM-DD date (UTC) for freshness checks.
 */
export function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Evaluates source freshness and transparency status relative to a reference date.
 * Never masks `conflicting`, `unavailable`, `out_of_scope`, or `outdated` states behind age checks.
 * @param {Record<string, any>} source
 * @param {string} [referenceDate]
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
      reason: source.conflictOrGapNote || 'Official source URL or live notice is currently unavailable.',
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
  return ids.map((id) => enrichedById.get(id)).filter(Boolean);
}

/**
 * Builds the multi-agency benefit coordination matrix for the selected loss categories.
 */
function buildBenefitCoordinationMatrix(input, enrichedById) {
  const isUrban = input.localBodyType === 'urban_municipal';
  const stateSources = [...enrichedById.values()].filter(
    (s) => s.tier === 'state' && s.stateCodes.includes(input.stateCode)
  );
  const stateSourceIds = stateSources.map((s) => s.id);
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
        'Potential overlap: Hospitalization relief under SDRF norms and cashless treatment under PM-JAY/state schemes are administered by separate agencies. Confirm state-specific non-duplication rules before submitting bills twice.',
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
        'Document general exterior/structural damage safely (only after authorities clear re-entry).',
        'Request the joint field panchnama/damage inspection through the local desk to record damage category.',
        'Treat immediate SDRF house-damage assistance and long-term PMAY-G / PMAY-U reconstruction as separate applications with separate approvals.',
      ],
      overlapConflictWarning:
        input.householdFlags.includes('tenant_non_titleholder')
          ? 'Title/tenancy gap: Structural damage grants often require ownership records, while essential household-item or camp relief may follow different residency criteria. Ask the Tahsil/Ward desk about tenant documentation rules.'
          : 'Rule transition notice: Under DM (Amendment) Act, 2025 Sec. 41A, urban relief coordination between municipal UDMA and District DDMA varies by state (Delhi NCT & Chandigarh excluded).',
      hasConflict:
        input.householdFlags.includes('tenant_non_titleholder') || isUrban,
      sourceIds: [
        'mha-dm-sdrf-norms',
        'dm-amendment-2025-udma',
        isUrban ? 'pmay-urban' : 'pmay-gramin',
        isUrban ? 'local-urban-ulb' : input.localBodyType === 'rural_panchayat' ? 'local-rural-panchayat' : 'local-cantonment-ut',
        ...stateSourceIds,
        'district-ddma-collector',
      ],
    },
    crop_agri: {
      leadAuthority: 'State Agriculture & Revenue Departments (SDRF agricultural input subsidy)',
      parallelPrograms: [
        'PMFBY / Crop Insurance Company (separate insurance claim)',
        'PM-KISAN (regular income support — NOT disaster relief)',
        'IMD Mausam / CWC weather & basin records (corroborating event proof)',
      ],
      sequencingSteps: [
        'Notify the PMFBY insurer/bank/portal separately if your crop is insured — do not wait for the Revenue panchnama alone.',
        'Request joint crop-loss verification (Girdawari / Crop Cutting / Revenue assessment) through the local office.',
        'Track SDRF input-subsidy disbursement and PMFBY claim settlement under separate reference numbers.',
      ],
      overlapConflictWarning:
        'High conflict / overlap risk: PMFBY insurance intimation deadlines and loss-assessment rules are independent of SDRF input subsidies. Verify state orders on whether both can be drawn for the same plot and season.',
      hasConflict: true,
      sourceIds: ['mha-dm-sdrf-norms', 'pmfby-crop-insurance', 'pmkisan-agricoop', 'imd-mausam', 'cwc-flood-portal', ...stateSourceIds, 'district-ddma-collector'],
    },
    livelihood_worker: {
      leadAuthority: 'District Collector / State Line Department (Fisheries, Animal Husbandry, MSME, or Labour)',
      parallelPrograms: [
        'e-Shram unorganized worker registration',
        'INCOIS marine advisories (for coastal fishing livelihoods)',
        'CSC assisted filing kiosks for linked central portals',
      ],
      sequencingSteps: [
        'Identify the exact line department matching the loss (e.g., Fisheries for boats/nets, Animal Husbandry for cattle, Labour board for workers).',
        'Obtain a dated loss verification memo from the local revenue or line-department officer.',
        'Check state government orders for artisan, street-vendor, or micro-livelihood packages beyond standard SDRF ceilings.',
      ],
      overlapConflictWarning:
        'Coverage varies sharply by state: SDRF covers notified items (e.g., certain livestock and fishing equipment), while micro-business or wage-loss packages depend on state-specific announcements.',
      hasConflict: false,
      sourceIds: ['mha-dm-sdrf-norms', 'eshram-portal', 'incois-coastal', 'csc-assisted-desk', ...stateSourceIds, 'district-ddma-collector'],
    },
    household_food: {
      leadAuthority: 'State Food & Civil Supplies Dept. + District Collector / Relief Camp Officer',
      parallelPrograms: [
        'NFSA / One Nation One Ration Card (ONORC) interstate portability',
        'Local-body / camp gratuitous relief distribution register',
      ],
      sequencingSteps: [
        'Check official district relief-camp and emergency ration distribution announcements.',
        'If displaced across districts/states with an NFSA card, verify ration portability via nfsa.gov.in or the nearest Fair Price Shop.',
        'Save any camp-stay or relief-receipt slip if also requesting household utensils/clothing assistance.',
      ],
      overlapConflictWarning:
        'Migrant / non-ration-card caveat: ONORC requires existing NFSA linkage; non-cardholders displaced by disasters must ask the District/Camp desk for state emergency gratuitous-relief provisions.',
      hasConflict: input.householdFlags.includes('migrant_displaced'),
      sourceIds: ['mha-dm-sdrf-norms', 'nfsa-onorc', ...stateSourceIds, 'district-ddma-collector'],
    },
    docs_banking: {
      leadAuthority: 'Sanctioning Relief Office + Bank Branch / Treasury / PFMS',
      parallelPrograms: [
        'DigiLocker (electronic replacement copies)',
        'PFMS (Central & linked DBT payment status lookup)',
        'RBI Integrated Ombudsman (bank-side failure escalation after bank complaint)',
      ],
      sequencingSteps: [
        'Retrieve electronic identity/certificate copies via DigiLocker or request camp/Revenue duplicate attestations if originals were lost.',
        'Verify whether your payment uses PFMS central DBT or a state-only treasury portal (some state SDRF credits do not appear on PFMS).',
        'If DBT failed at the bank level, log a written complaint with your branch first before escalating to RBI CMS after the waiting period.',
      ],
      overlapConflictWarning:
        'Portal transition ambiguity: Official circulars alternately cite pfms.nic.in and pfms.gov.in, and RBI Ombudsman covers only bank-side failures (never government claim denials).',
      hasConflict: true,
      sourceIds: ['digilocker-docs', 'pfms-dbt', 'rbi-ombudsman', 'csc-assisted-desk', 'nalsa-legal-aid'],
    },
  };

  return input.lossCategories.map((lossId) => {
    const def = definitions[lossId];
    return {
      lossId,
      label: lossLabelMap.get(lossId) || lossId,
      leadAuthority: def.leadAuthority,
      parallelPrograms: def.parallelPrograms,
      sequencingSteps: def.sequencingSteps,
      overlapConflictWarning: def.overlapConflictWarning,
      hasConflict: def.hasConflict,
      sources: findSourcesByIds([...new Set(def.sourceIds)], enrichedById),
    };
  });
}

/**
 * Generates a dynamic document preparation checklist with disaster-loss fallback paths.
 */
function buildDocumentChecklist(input) {
  const docsLost = input.householdFlags.includes('documents_lost');
  const items = [
    {
      id: 'official_event_notice',
      title: 'Copy or reference number of the official disaster notification / order',
      category: 'Baseline',
      requiredFor: 'All applications',
      whyNeeded: 'Confirms the hazard, affected area, applicable rule version, and filing deadline.',
      missingDocFallback:
        'If not posted online, photograph the District Collectorate/Tahsil notice board or note the issuing office and date.',
      privacyTip: 'Record the order number and date only; do not post personal household details alongside it.',
    },
    {
      id: 'identity_residency_proof',
      title: 'Identity & general residency proof (for official office verification only)',
      category: 'Baseline',
      requiredFor: 'All applications',
      whyNeeded: 'Establishes affected household identity at the competent government desk.',
      missingDocFallback: docsLost
        ? 'PRIORITY FALLBACK: Use DigiLocker electronic copies, relief-camp registration slips, or a Village/Ward officer identity attestation.'
        : 'Carry copies only to official offices; ask about DigiLocker or local attestation if originals are unavailable.',
      privacyTip: 'NEVER enter Aadhaar, VID, passport, or ID numbers into Civic Help Setu.',
    },
    {
      id: 'bank_passbook_copy',
      title: 'Active bank account details / passbook copy (for official DBT filing only)',
      category: 'Disbursement',
      requiredFor: 'Cash relief & ex-gratia',
      whyNeeded: 'Used by Treasury/PFMS to credit sanctioned relief directly into an active account.',
      missingDocFallback:
        'If passbooks were damaged, request an attested account confirmation slip from your bank branch.',
      privacyTip: 'Keep account numbers and IFSC codes strictly between you, your bank, and the official government office.',
    },
    {
      id: 'panchnama_ack',
      title: 'Field verification / panchnama slip or dated submission acknowledgement',
      category: 'Evidence',
      requiredFor: 'Tracking & escalation',
      whyNeeded: 'Proves damage was inspected or your claim was received within notified windows.',
      missingDocFallback:
        'If a receipt was not given, request a stamped diary/register entry number or record submission date & office name.',
      privacyTip: 'Store only masked last-4 digits if tracking locally.',
    },
  ];

  if (input.lossCategories.includes('ex_gratia_injury')) {
    items.push({
      id: 'medical_death_record',
      title: 'Official death certificate, post-mortem/FIR (where applicable), or hospital discharge summary',
      category: 'Ex-Gratia / Injury',
      requiredFor: 'Life loss, disability, or hospitalization',
      whyNeeded: 'Establishes disaster-linked cause and injury/disability tier required by state norms.',
      missingDocFallback:
        'Request certified copies from the hospital/municipal registrar; DLSA free legal aid can help with heir/succession disputes.',
      privacyTip: 'Do not enter medical diagnoses, MRN, or ABHA IDs in online notes or public drafts.',
    });
  }

  if (input.lossCategories.includes('house_shelter')) {
    items.push({
      id: 'housing_damage_proof',
      title: 'General structural damage photos + occupancy/utility/tenancy or title record',
      category: 'House & Shelter',
      requiredFor: 'Dwelling damage & PMAY referral',
      whyNeeded: 'Supports damage categorization (partial, severe, or fully damaged) and residency check.',
      missingDocFallback: input.householdFlags.includes('tenant_non_titleholder')
        ? 'No title deed? Gather rent receipts, electricity/water bills, or local-body survey slips showing occupancy.'
        : 'Ask the Revenue/Ward team for certified extracts if land or house papers were washed away.',
      privacyTip: 'Avoid showing neighbours’ faces, children, or visible house ID documents in photos.',
    });
  }

  if (input.lossCategories.includes('crop_agri')) {
    items.push({
      id: 'crop_land_record',
      title: 'Land/cultivation record (RoR / Khata / sharecropper proof) + crop sowing proof',
      category: 'Agriculture',
      requiredFor: 'SDRF input subsidy & PMFBY check',
      whyNeeded: 'Verifies affected plot area and sown crop for both Revenue and insurance reviews.',
      missingDocFallback:
        'Retrieve digital land extracts through your state revenue office or provide sowing receipts/bank crop-loan statements.',
      privacyTip: 'Do not publish Khata/Khasra/PMFBY policy numbers in public forums.',
    });
  }

  if (input.householdFlags.includes('crop_insured_pmfby') || input.lossCategories.includes('crop_agri')) {
    items.push({
      id: 'pmfby_intimation_proof',
      title: 'PMFBY insurer intimation acknowledgement (if crop is insured)',
      category: 'Agriculture (Parallel)',
      requiredFor: 'Insured crop loss coordination',
      whyNeeded: 'Insurance intimation runs on separate deadlines from Revenue SDRF surveys.',
      missingDocFallback:
        'Confirm enrolment status directly with your lending bank branch, CSC kiosk, or pmfby.gov.in.',
      privacyTip: 'Keep policy numbers masked in local tracking.',
    });
  }

  if (input.lossCategories.includes('livelihood_worker')) {
    items.push({
      id: 'livelihood_tool_proof',
      title: 'Line-department loss memo (livestock, vessel/nets, artisan tools, or e-Shram card)',
      category: 'Livelihood',
      requiredFor: 'Livelihood & worker welfare schemes',
      whyNeeded: 'Links loss to the correct department (Fisheries, Animal Husbandry, Labour, or MSME).',
      missingDocFallback:
        'Ask the local veterinary officer, fisheries inspector, or panchayat secretary for a written verification memo.',
      privacyTip: 'Exclude raw UAN/e-Shram numbers from shared notes.',
    });
  }

  if (input.lossCategories.includes('household_food')) {
    items.push({
      id: 'ration_camp_proof',
      title: 'NFSA Ration card copy (if available) or relief-camp stay / displacement slip',
      category: 'Rations & Camp',
      requiredFor: 'Food portability & gratuitous relief',
      whyNeeded: 'Supports ONORC ration portability or state emergency food/utensil assistance.',
      missingDocFallback:
        'If displaced without a card, request inclusion on the camp/ward relief register under local emergency orders.',
      privacyTip: 'Do not enter ration card numbers here.',
    });
  }

  if (input.householdFlags.includes('pwd_elderly')) {
    items.push({
      id: 'pwd_accessibility_request',
      title: 'Request note for accessible/home-visit verification or camp accommodation',
      category: 'Accessibility',
      requiredFor: 'PwD, older adults & homebound households',
      whyNeeded: 'Allows requesting doorstep survey assistance, accessible shelter facilities, or scribe help.',
      missingDocFallback:
        'No certificate needed to request urgent life-safety assistance or accessible evacuation support.',
      privacyTip: 'Keep medical details minimal and share only with authorised officials.',
    });
  }

  if (input.householdFlags.includes('migrant_displaced')) {
    items.push({
      id: 'migrant_portability_record',
      title: 'Origin-state & current-district coordination summary (without private IDs)',
      category: 'Portability',
      requiredFor: 'Inter-state displaced households',
      whyNeeded: 'Separates immediate host-district relief/ONORC rations from home-state property/crop claims.',
      missingDocFallback:
        'Contact the host District Relief Desk or DLSA for cross-state document verification guidance.',
      privacyTip: 'Avoid sending ID photos over unverified messaging groups.',
    });
  }

  return items;
}

/**
 * Generates interactive decision-point guidance based on user choices.
 */
function buildDecisionGuidance(input, stateProfile) {
  const cards = [];

  if (input.disasterNotified === 'no') {
    cards.push({
      id: 'decision-not-notified',
      severity: 'warning',
      title: 'Event not yet officially notified',
      guidance:
        'Most SDRF/NDRF relief claims require a formal state or district notification covering your location and hazard. Check state SDMA/Revenue bulletins and ask your local office whether a preliminary loss report has been sent upward.',
    });
  } else if (input.disasterNotified === 'unsure') {
    cards.push({
      id: 'decision-check-notice',
      severity: 'info',
      title: 'Verify official notification first',
      guidance:
        'Before spending money on document copies or travel, confirm the exact event notification number, covered blocks/wards, and filing deadline on your State SDMA portal or District Collectorate notice board.',
    });
  } else {
    cards.push({
      id: 'decision-notified-yes',
      severity: 'ok',
      title: 'Proceed with deadline & panchnama verification',
      guidance:
        'Keep the official notification number alongside every submission. Check whether separate benefit tracks (e.g., PMFBY, PMAY, PM-JAY) carry their own shorter filing windows.',
    });
  }

  if (input.surveyCompleted === 'no') {
    cards.push({
      id: 'decision-survey-pending',
      severity: 'info',
      title: 'Field survey / panchnama not completed yet',
      guidance:
        'Contact the local field desk listed below to confirm when joint inspection teams are visiting your area. Request a written diary/acknowledgement number for your visit request.',
    });
  } else if (input.surveyCompleted === 'disputed') {
    cards.push({
      id: 'decision-survey-disputed',
      severity: 'warning',
      title: 'Damage category or survey listing disputed',
      guidance:
        'Do not alter official sheets. Submit a factual written re-verification request to the Tahsildar/SDM citing objective dated evidence and requesting a speaking reply.',
    });
  }

  if (input.dbtIssue === 'failed') {
    cards.push({
      id: 'decision-dbt-failed',
      severity: 'warning',
      title: 'DBT transfer failed or returned',
      guidance:
        'Obtain the exact rejection reason from the sanctioning office, resolve account dormancy/IFSC/name mismatch directly with your bank branch, and keep a dated branch receipt. Unresolved bank-side failures can be escalated to the RBI Integrated Ombudsman (cms.rbi.org.in). Never share OTPs or PINs.',
    });
  } else if (input.dbtIssue === 'pending') {
    cards.push({
      id: 'decision-dbt-pending',
      severity: 'info',
      title: 'Sanctioned / awaiting Treasury or PFMS credit',
      guidance:
        'State-treasury SDRF batches may not appear on central PFMS lookup. Confirm the sanction order date with the District Relief Branch before filing a delay grievance.',
    });
  }

  if (input.stateCode === 'DL') {
    cards.push({
      id: 'decision-delhi-udma',
      severity: 'info',
      title: 'Delhi NCT statutory note (DM Amendment Act, 2025)',
      guidance: stateProfile.udmaNote,
    });
  }

  if (input.householdFlags.includes('documents_lost')) {
    cards.push({
      id: 'decision-docs-lost',
      severity: 'warning',
      title: 'Lost-document fallback activated',
      guidance:
        'Checklist below highlights DigiLocker, relief-camp registration slips, and Revenue/bank attestations so missing paper originals do not stall your preparation.',
    });
  }

  return cards;
}

/**
 * Builds the 7 official process stages with point-of-use sources.
 */
function buildProcessStages(input, enrichedById) {
  const stateSourceIds = [...enrichedById.values()]
    .filter((s) => s.tier === 'state' && s.stateCodes.includes(input.stateCode))
    .map((s) => s.id);
  const localId =
    input.localBodyType === 'urban_municipal'
      ? 'local-urban-ulb'
      : input.localBodyType === 'rural_panchayat'
        ? 'local-rural-panchayat'
        : 'local-cantonment-ut';

  const stageSpecs = {
    immediate_safety: {
      summary: 'Prioritize life safety, official alerts, and emergency rescue — never wait on paperwork.',
      actions: [
        'Call 112 directly for rescue, fire, ambulance, or life-safety emergencies.',
        'Monitor geo-targeted CAP alerts on Sachet and IMD/CWC/INCOIS advisories.',
        'Move to designated official shelters if instructed by local authorities.',
      ],
      blockers: ['Civic Help Setu cannot dispatch emergency response or confirm open shelter capacity in real time.'],
      sourceIds: ['erss-112', 'ndma-sachet-cap', 'imd-mausam', 'cwc-flood-portal', 'incois-coastal', 'ndrf-portal'],
    },
    notification_check: {
      summary: 'Confirm whether the event is officially notified and identify the active rule version.',
      actions: [
        'Check your State SDMA / Relief Commissioner portal and District Collectorate notice board.',
        'Compare central 2022–26 SDRF/NDRF frameworks against newer state top-up orders.',
        'Note whether municipal UDMA transition rules apply in your city.',
      ],
      blockers: ['Older web pages may still cite superseded 2015–20 norms.', 'District orders are rarely indexed centrally.'],
      sourceIds: ['mha-dm-sdrf-norms', 'dm-amendment-2025-udma', 'legacy-sdrf-norms-2015-20', ...stateSourceIds, 'district-ddma-collector'],
    },
    field_survey: {
      summary: 'Record official onsite damage verification (panchnama / joint inspection).',
      actions: [
        'Coordinate with the Ward/Panchayat/Patwari/Lekhpal desk for the joint survey schedule.',
        'Capture objective dated photos safely after official clearance.',
        'Request a written receipt, survey number, or diary entry confirming inspection.',
      ],
      blockers: ['Skipped streets/hamlets, disputed damage tiers, or undocumented tenant occupancy.'],
      sourceIds: [localId, 'district-ddma-collector', ...stateSourceIds, 'pmfby-crop-insurance'],
    },
    application_packet: {
      summary: 'Prepare separate non-duplicating packets for each competent agency.',
      actions: [
        'Use the dynamic checklist to gather baseline proofs or disaster-loss fallback records.',
        'Submit PMFBY, PMAY, PM-JAY, e-Shram, or ration portability requests through their own official portals/desks.',
        'Keep a clear note distinguishing which loss component each application covers.',
      ],
      blockers: ['Submitting only to one portal assuming automatic inter-agency forwarding.'],
      sourceIds: ['digilocker-docs', 'csc-assisted-desk', 'nfsa-onorc', 'pmfby-crop-insurance', 'pmay-gramin', 'pmay-urban', 'district-ddma-collector'],
    },
    scrutiny_status: {
      summary: 'Track verification, duplicate checks, and formal sanction orders via official channels.',
      actions: [
        'Follow up using your official receipt/acknowledgement number directly with the issuing office.',
        'Respond in writing to any defect memo or duplicate-claim overlap query.',
        'Save the speaking sanction order or rejection order citing the rule clause.',
      ],
      blockers: ['Offline district registers may show no online status for days or weeks.'],
      sourceIds: ['district-ddma-collector', 'pfms-dbt', ...stateSourceIds],
    },
    dbt_reconciliation: {
      summary: 'Confirm Treasury/PFMS processing and resolve bank-side transfer rejections safely.',
      actions: [
        'Check whether your state releases SDRF funds via PFMS or a state-only treasury portal.',
        'If credit fails, request the rejection reason code and verify account status at your bank branch.',
        'Escalate unresolved bank-side errors (not eligibility disputes) to RBI CMS after complaining to the bank first.',
      ],
      blockers: ['Dormant accounts, IFSC mergers, name mismatches, and pfms.nic.in / .gov.in confusion.'],
      sourceIds: ['pfms-dbt', 'rbi-ombudsman', 'digilocker-docs', 'district-ddma-collector'],
    },
    escalation_appeal: {
      summary: 'Escalate delays, disputed surveys, or rejections in order through public oversight channels.',
      actions: [
        'Escalate sequentially: Local desk -> SDM/District Collector (DDMA) -> State Relief Commissioner/SDMA -> CPGRAMS (for central schemes).',
        'Attach objective dates, masked prior references, and the cited official notice version.',
        'Contact NALSA / DLSA for free legal aid on succession, heirship, or contested rejection orders.',
      ],
      blockers: ['Skipping the written speaking-order request makes appeals harder to verify.'],
      sourceIds: ['district-ddma-collector', ...stateSourceIds, 'cpgrams-grievance', 'rbi-ombudsman', 'nalsa-legal-aid'],
    },
  };

  return CLAIM_STAGES.map((stage) => {
    const spec = stageSpecs[stage.id];
    return {
      ...stage,
      isCurrent: stage.id === input.claimStage,
      summary: spec.summary,
      actions: spec.actions,
      blockers: spec.blockers,
      sources: findSourcesByIds([...new Set(spec.sourceIds)], enrichedById),
    };
  });
}

/**
 * Builds the 4-tier authority overview and ordered escalation ladder.
 */
function buildTierAuthorities(input, stateProfile, localBodyProfile, enrichedById) {
  const stateSources = [...enrichedById.values()].filter(
    (s) => s.tier === 'state' && s.stateCodes.includes(input.stateCode)
  );
  const localId =
    input.localBodyType === 'urban_municipal'
      ? 'local-urban-ulb'
      : input.localBodyType === 'rural_panchayat'
        ? 'local-rural-panchayat'
        : 'local-cantonment-ut';

  return [
    {
      tier: 'local',
      title: 'Local Body / Field Desk',
      authority: localBodyProfile.fieldDesk,
      role: 'Evacuation/camp logs, preliminary listing, panchnama scheduling, and forwarding packets upward (does NOT sanction funds).',
      jurisdictionNote: localBodyProfile.scopeNote,
      sources: findSourcesByIds([localId], enrichedById),
    },
    {
      tier: 'district',
      title: 'District Authority',
      authority: 'District Collector / District Magistrate / DDMA / SDM / Tahsildar',
      role: 'Official disaster notification execution, damage categorization review, inter-department coordination, and SDRF claim sanction.',
      jurisdictionNote:
        'Live district relief notices, camp lists, and deadlines are NOT centrally indexed here — confirm at the District Collectorate or district NIC portal.',
      sources: findSourcesByIds(['district-ddma-collector'], enrichedById),
    },
    {
      tier: 'state',
      title: `State / UT Authority (${stateProfile.name})`,
      authority: `${stateProfile.name} SDMA / Revenue & Disaster Management Department`,
      role: 'State disaster notifications, top-up relief orders, appellate oversight, and line-department coordination.',
      jurisdictionNote: stateProfile.udmaNote,
      sources: stateSources.length > 0 ? stateSources : findSourcesByIds(['india-gov-fallback'], enrichedById),
    },
    {
      tier: 'central',
      title: 'Central / National Frameworks & Oversight',
      authority: 'MHA (DM Division), NDMA, Central Scheme Ministries, RBI CMS & NALSA',
      role: 'National statutory standards (DM Act 2005 / 2025 Amendment), SDRF/NDRF ceiling norms, linked central schemes, central grievances, and legal aid.',
      jurisdictionNote:
        'NDMA and MHA do not adjudicate individual household claims; escalate central-scheme grievances on CPGRAMS and bank failures on RBI CMS.',
      sources: findSourcesByIds(
        ['mha-dm-sdrf-norms', 'ndma-national-portal', 'cpgrams-grievance', 'rbi-ombudsman', 'nalsa-legal-aid'],
        enrichedById
      ),
    },
  ];
}

function buildEscalationLadder(input, stateProfile, enrichedById) {
  const stateSources = [...enrichedById.values()].filter(
    (s) => s.tier === 'state' && s.stateCodes.includes(input.stateCode)
  );
  const localId =
    input.localBodyType === 'urban_municipal'
      ? 'local-urban-ulb'
      : input.localBodyType === 'rural_panchayat'
        ? 'local-rural-panchayat'
        : 'local-cantonment-ut';

  return [
    {
      step: 1,
      level: 'Local / Field Desk',
      whenToUse: 'Missing survey visit, unlogged receipt, or camp/ration coordination gap.',
      whatToBring: 'Dated written request, general photos, and receipt/diary reference (exclude raw sensitive IDs in public notes).',
      timelineNote: 'Verify local/state published service standards — timelines vary by district and emergency phase.',
      sources: findSourcesByIds([localId], enrichedById),
    },
    {
      step: 2,
      level: 'District Collector / DDMA / SDM',
      whenToUse: 'Survey discrepancy, missing-document defect dispute, multi-agency hold, or sanction delay.',
      whatToBring: 'Prior local acknowledgement, objective evidence summary, and written request for a speaking order.',
      timelineNote: 'Follow the specific deadline stated in the active district or state disaster order.',
      sources: findSourcesByIds(['district-ddma-collector'], enrichedById),
    },
    {
      step: 3,
      level: `State Relief Commissioner / ${stateProfile.name} SDMA`,
      whenToUse: 'Unresolved district delay, conflicting local vs. state instructions, or review of a rejection order.',
      whatToBring: 'Copy of district speaking order, rule/notice version cited, and chronological date log.',
      timelineNote: 'Check your state disaster relief manual or state public grievance portal SLA.',
      sources: stateSources.length > 0 ? stateSources : findSourcesByIds(['india-gov-fallback'], enrichedById),
    },
    {
      step: 4,
      level: 'Central Grievance, Banking Regulator & Free Legal Aid',
      whenToUse: 'Central-scheme issues (CPGRAMS), bank-side DBT failure after bank complaint (RBI CMS), or succession/contested order aid (NALSA/DLSA).',
      whatToBring: 'Sanction order date, masked bank complaint reference, and speaking order (if appealing).',
      timelineNote: 'RBI CMS typically expects you to complain to your bank first and wait for the published response window.',
      sources: findSourcesByIds(['cpgrams-grievance', 'rbi-ombudsman', 'nalsa-legal-aid'], enrichedById),
    },
  ];
}

/**
 * Surfaces incomplete, conflicting, unavailable, and outdated source signals transparently.
 */
function buildTransparencyAlerts(input, stateProfile, tierAuthorities, coordinationMatrix, allEnriched) {
  const alerts = [];
  const seen = new Set();

  const pushAlert = (key, kind, title, detail, sourceId = null) => {
    if (seen.has(key)) return;
    seen.add(key);
    alerts.push({ id: key, kind, title, detail, sourceId });
  };

  if (input.stateCode === 'OTHER') {
    pushAlert(
      'incomplete-state',
      'incomplete',
      'Fallback State/UT mode active',
      'No dedicated state relief portal is mapped for this selection yet. Verify live orders via india.gov.in, your State SDMA, and District Collectorate.',
      'india-gov-fallback'
    );
  }

  for (const auth of tierAuthorities) {
    for (const src of auth.sources) {
      const status = src.freshness.status;
      if (status === 'unavailable') {
        pushAlert(
          `unavail-${src.id}`,
          'unavailable',
          `${src.title} — Unavailable`,
          src.freshness.reason,
          src.id
        );
      } else if (status === 'conflicting') {
        pushAlert(
          `conflict-${src.id}`,
          'conflicting',
          `${src.title} — Conflicting / Overlap`,
          src.freshness.reason,
          src.id
        );
      } else if (status === 'outdated') {
        pushAlert(
          `outdated-${src.id}`,
          'outdated',
          `${src.title} — Outdated`,
          src.freshness.reason,
          src.id
        );
      } else if (status === 'partial') {
        pushAlert(
          `partial-${src.id}`,
          'incomplete',
          `${src.title} — Partial Scope`,
          src.freshness.reason,
          src.id
        );
      }
    }
  }

  for (const track of coordinationMatrix) {
    for (const src of track.sources) {
      if (src.freshness.status === 'conflicting') {
        pushAlert(
          `matrix-conflict-${src.id}`,
          'conflicting',
          `${src.title} — Multi-Agency Overlap`,
          src.freshness.reason,
          src.id
        );
      }
    }
  }

  const legacyNorms = allEnriched.find((s) => s.id === 'legacy-sdrf-norms-2015-20');
  if (legacyNorms && legacyNorms.freshness.status === 'outdated') {
    pushAlert(
      'legacy-sdrf-visible',
      'outdated',
      'Watch for superseded 2015–20 SDRF/NDRF brochures',
      legacyNorms.freshness.reason,
      legacyNorms.id
    );
  }

  if (input.stateCode === 'DL') {
    pushAlert(
      'delhi-udma-note',
      'conflicting',
      'Delhi NCT excluded from Sec. 41A UDMA transition',
      stateProfile.udmaNote,
      'dm-amendment-2025-udma'
    );
  }

  return alerts;
}

/**
 * Master pure workflow resolver.
 * @param {Record<string, unknown>} rawInput
 * @param {string} [referenceDate]
 * @param {ReadonlyArray<Record<string, any>>} [catalog]
 */
export function resolveReliefWorkflow(
  rawInput,
  referenceDate = getTodayIsoDate(),
  catalog = OFFICIAL_SOURCES
) {
  const validation = validateGuideInput(rawInput);
  const input = validation.normalized;
  const allEnriched = catalog.map((src) => enrichSource(src, referenceDate));
  const enrichedById = new Map(allEnriched.map((src) => [src.id, src]));

  const stateProfile =
    STATE_PROFILES.find((s) => s.code === input.stateCode) ||
    STATE_PROFILES[STATE_PROFILES.length - 1];
  const localBodyProfile =
    LOCAL_BODY_TYPES.find((l) => l.id === input.localBodyType) || LOCAL_BODY_TYPES[0];

  const tierAuthorities = buildTierAuthorities(input, stateProfile, localBodyProfile, enrichedById);
  const coordinationMatrix = buildBenefitCoordinationMatrix(input, enrichedById);
  const checklist = buildDocumentChecklist(input);
  const decisionGuidance = buildDecisionGuidance(input, stateProfile);
  const stages = buildProcessStages(input, enrichedById);
  const escalationLadder = buildEscalationLadder(input, stateProfile, enrichedById);
  const transparencyAlerts = buildTransparencyAlerts(
    input,
    stateProfile,
    tierAuthorities,
    coordinationMatrix,
    allEnriched
  );

  return {
    validation,
    input,
    stateProfile,
    localBodyProfile,
    tierAuthorities,
    decisionGuidance,
    transparencyAlerts,
    coordinationMatrix,
    stages,
    checklist,
    escalationLadder,
    allSources: allEnriched,
    referenceDate,
    outOfScopeNotice: OUT_OF_SCOPE_NOTICE,
  };
}

/**
 * Filters enriched sources by search text, tier, freshness status, and geography.
 */
export function filterSources(sources, { query = '', tier = 'all', status = 'all', stateCode = 'ALL' } = {}) {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return sources.filter((src) => {
    if (tier !== 'all' && src.tier !== tier) return false;
    if (status !== 'all' && src.freshness.status !== status) return false;
    if (stateCode !== 'ALL' && !matchesState(src, stateCode)) return false;
    if (!needle) return true;
    const haystack = [
      src.id,
      src.title,
      src.issuingAuthority,
      src.applicableGeography,
      src.ruleOrNoticeVersion,
      src.conflictOrGapNote,
      src.freshness.label,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
}

/**
 * Filters official status explanations by query and stage.
 */
export function filterStatuses(statuses, { query = '', stage = 'all' } = {}) {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return statuses.filter((item) => {
    if (stage !== 'all' && item.stage !== stage) return false;
    if (!needle) return true;
    const haystack = [item.code, item.category, item.meaning, item.nextSafeAction, item.escalationHint]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
}

/**
 * Calculates document preparation readiness (NOT eligibility or approval likelihood).
 */
export function calculateReadinessSummary(checklist, checkedIds = []) {
  const total = Array.isArray(checklist) ? checklist.length : 0;
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const completed = total === 0 ? 0 : checklist.filter((item) => checkedSet.has(item.id)).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return {
    total,
    completed,
    remaining: Math.max(0, total - completed),
    percent,
    disclaimer: 'Document preparation progress only — does not determine eligibility or approval.',
  };
}

/**
 * Builds a privacy-minimized, non-public JSON preparation packet.
 * Explicitly sets `isPublicView: false`, masks optional reference IDs, and redacts notes.
 */
export function buildPrivatePreparationPacket({
  resolved,
  checkedIds = [],
  referenceInput = '',
  notesInput = '',
}) {
  const maskedReference = maskReference(referenceInput);
  const redactedNotes = redactDisasterReliefText(notesInput, { maxLength: 1500 });
  const readiness = calculateReadinessSummary(resolved.checklist, checkedIds);
  const checkedSet = new Set(checkedIds);

  return {
    schemaVersion: SCHEMA_VERSION,
    isPublicView: false,
    privacyNotice:
      'Private local preparation packet generated in your browser. Not transmitted to Civic Help Setu or any government portal. Do not publish publicly.',
    outOfScopeNotice: OUT_OF_SCOPE_NOTICE,
    referenceDate: resolved.referenceDate,
    jurisdiction: {
      stateCode: resolved.stateProfile.code,
      stateName: resolved.stateProfile.name,
      localBodyType: resolved.localBodyProfile.id,
      localBodyLabel: resolved.localBodyProfile.label,
    },
    selections: {
      hazardType: resolved.input.hazardType,
      lossCategories: resolved.input.lossCategories,
      claimStage: resolved.input.claimStage,
      householdFlags: resolved.input.householdFlags,
      disasterNotified: resolved.input.disasterNotified,
      surveyCompleted: resolved.input.surveyCompleted,
      dbtIssue: resolved.input.dbtIssue,
    },
    maskedReference: maskedReference || null,
    redactedNotes: redactedNotes.text,
    redactedKindsDetected: redactedNotes.redactedKinds,
    notesWereRedacted: redactedNotes.wasRedacted,
    preparationReadiness: readiness,
    checklist: resolved.checklist.map((item) => ({
      id: item.id,
      title: item.title,
      checked: checkedSet.has(item.id),
    })),
    citedSources: resolved.coordinationMatrix
      .flatMap((m) => m.sources)
      .filter((src, idx, arr) => arr.findIndex((other) => other.id === src.id) === idx)
      .map((src) => ({
        id: src.id,
        title: src.title,
        issuingAuthority: src.issuingAuthority,
        sourceUrl: src.freshness.safeUrl,
        lastVerifiedDate: src.lastVerifiedDate,
        ruleOrNoticeVersion: src.ruleOrNoticeVersion,
        freshnessStatus: src.freshness.status,
      })),
  };
}

/**
 * Exports ONLY verified-safe public source catalog entries as CWE-1236-safe CSV.
 */
export function buildPublicCatalogCsv(sources, referenceDate = getTodayIsoDate()) {
  const headers = [
    'id',
    'title',
    'issuingAuthority',
    'tier',
    'applicableGeography',
    'sourceType',
    'sourceUrl',
    'ruleOrNoticeVersion',
    'publicationDate',
    'lastVerifiedDate',
    'freshnessStatus',
    'freshnessAgeDays',
    'conflictOrGapNote',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const src of sources) {
    const publicRecord = toPublicSourceRecord(src);
    if (!publicRecord) continue;
    const freshness = evaluateSourceFreshness(src, referenceDate);
    rows.push(
      [
        publicRecord.id,
        publicRecord.title,
        publicRecord.issuingAuthority,
        publicRecord.tier,
        publicRecord.applicableGeography,
        publicRecord.sourceType,
        publicRecord.sourceUrl || '',
        publicRecord.ruleOrNoticeVersion,
        publicRecord.publicationDate || '',
        publicRecord.lastVerifiedDate || '',
        freshness.status,
        freshness.ageDays === null ? '' : String(freshness.ageDays),
        publicRecord.conflictOrGapNote,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}

/**
 * Validates and builds a local, redacted correction-report draft for repository review.
 * Never transmits externally and blocks non-allowlisted or insecure URLs.
 */
export function buildCorrectionDraft(rawDraft, catalog = OFFICIAL_SOURCES) {
  const validSourceIds = new Set(catalog.map((s) => s.id));
  const validation = validateCorrectionDraftInput(rawDraft, validSourceIds);
  const errors = { ...validation.errors };

  let sanitizedUrl = '';
  if (validation.normalized.officialReferenceUrl) {
    sanitizedUrl = sanitizeOfficialUrl(validation.normalized.officialReferenceUrl);
    if (!sanitizedUrl) {
      errors.officialReferenceUrl =
        'Reference URL must use HTTPS on an allowlisted official government/regulator domain (no http://, query secrets, or unofficial sites).';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, draft: null };
  }

  const targetSource = catalog.find((s) => s.id === validation.normalized.sourceId);
  const categoryObj = CORRECTION_CATEGORIES.find((c) => c.id === validation.normalized.category);
  const redactedDesc = redactDisasterReliefText(validation.normalized.description, {
    maxLength: 1500,
  });

  const markdown = [
    '### Incorrect Information Draft — Disaster Relief Workflow (#6890)',
    '',
    `- **Source ID:** \`${targetSource.id}\``,
    `- **Source Title:** ${targetSource.title}`,
    `- **Category:** ${categoryObj ? categoryObj.label : validation.normalized.category}`,
    `- **Observed Date:** ${validation.normalized.observedDate || 'Not specified'}`,
    `- **Suggested Official URL:** ${sanitizedUrl || 'None provided'}`,
    `- **Automated Redaction Applied:** ${redactedDesc.wasRedacted ? 'Yes (review before posting)' : 'None detected'}`,
    '',
    '**What needs verification / correction (no personal data):**',
    redactedDesc.text,
    '',
    '> Local draft only (`isPublicView: false`). Review carefully to ensure zero personal data before copying into a public issue.',
  ].join('\n');

  return {
    valid: true,
    errors: {},
    draft: {
      isPublicView: false,
      sourceId: targetSource.id,
      category: validation.normalized.category,
      observedDate: validation.normalized.observedDate || null,
      officialReferenceUrl: sanitizedUrl || null,
      redactedDescription: redactedDesc.text,
      redactedKinds: redactedDesc.redactedKinds,
      wasRedacted: redactedDesc.wasRedacted,
      markdown,
    },
  };
}
