/**
 * Sensitive Browser-Storage Inventory and Automated Leak Guard Service
 *
 * Defines:
 * - Documented allowlist of authorized browser storage keys, data classifications, retention rules, and owners.
 * - Runtime leak guard interceptor scanning proposed storage writes for prohibited sensitive data
 *   (e.g. raw JWT tokens, passwords, 12-digit Aadhaar numbers, unencrypted document base64/bytes, private AI prompts).
 * - Explicit prohibitions: No authentication tokens or sensitive identity numbers in unencrypted localStorage.
 * - Export, clear-data, and consent withdrawal purge operations.
 */

export const STORAGE_DATA_CLASSIFICATIONS = {
  PREFERENCE: 'PREFERENCE',
  TRANSIENT_STATE: 'TRANSIENT_STATE',
  CONSENT_RECORD: 'CONSENT_RECORD',
  OFFLINE_DRAFT: 'OFFLINE_DRAFT',
  CACHE_AGGREGATE: 'CACHE_AGGREGATE'
};

export const STORAGE_INVENTORY_ALLOWLIST = {
  'civicbridge_theme': {
    owner: 'UI/ThemeContext',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.PREFERENCE,
    retention: 'Persistent until user changes',
    consentRequired: false,
    description: 'User UI theme preference (light/dark/system)'
  },
  'civicbridge_lang': {
    owner: 'i18n/LanguageContext',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.PREFERENCE,
    retention: 'Persistent',
    consentRequired: false,
    description: 'User preferred interface language code'
  },
  'civicbridge_privacy_consent': {
    owner: 'Privacy/ConsentManager',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.CONSENT_RECORD,
    retention: '1 year or until revoked',
    consentRequired: true,
    description: 'Cryptographically hashed or boolean consent timestamps'
  },
  'chs_post_auth_dest': {
    owner: 'Auth/OAuthRedirectService',
    storageType: 'sessionStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.TRANSIENT_STATE,
    retention: 'Transient, cleared immediately upon post-login navigation',
    consentRequired: false,
    description: 'Sanitized relative URL for post-authentication return'
  },
  'civicbridge_location_denied': {
    owner: 'Location/PermissionHelper',
    storageType: 'sessionStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.TRANSIENT_STATE,
    retention: 'Session duration',
    consentRequired: false,
    description: 'Flag indicating citizen denied GPS prompt to avoid re-prompting'
  },
  'chs_offline_report_drafts': {
    owner: 'Emergency/OfflineReportQueue',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until network connectivity resumes or user explicitly clears',
    consentRequired: true,
    description: 'Sanitized disaster reports drafted while offline'
  },
  'chs_facility_maintenance_progress': {
    owner: 'Learn/FacilityMaintenanceGame',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.TRANSIENT_STATE,
    retention: 'Until user resets or revokes consent',
    consentRequired: true,
    description: 'Consent-gated local practice progress for Public Facility Maintenance Prioritisation Game'
  },
  'chs_community_budget_game_progress': {
    owner: 'Learn/CommunityBudgetAssemblyGame',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit player consent; cleared on reset or consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated synthetic practice progress for Community Budget Assembly Game (no personal identifiers or ballot linkage)'
  },
  'chs_noise_evidence_lab_progress': {
    owner: 'Learn/NeighbourhoodNoiseEvidenceLab',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit player consent; cleared on reset or consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated synthetic practice progress for Neighbourhood Noise Evidence Lab (no personal identifiers or covert media)'
  },
  'civicbridge_rights_escape_v1': {
    owner: 'Learn/CivicRightsEscapeRoom',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets room progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Civic Rights Escape Room progress snapshots (no personal data)'
  },
  'civicbridge_impact_eval_v1': {
    owner: 'Learn/CivicImpactEvaluationLab',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets room progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Civic Impact Evaluation Lab progress snapshots (no personal data)'
  },
  'civicbridge_discharge_continuity_sim_v1': {
    owner: 'Learn/DischargeContinuitySimulator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Public Hospital Discharge Continuity Simulator progress snapshots (no personal or clinical data)'
  },
  'civicbridge_heat_equity_v1': {
    owner: 'Learn/UrbanHeatEquityDetective',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Synthetic Urban Heat Equity Detective progress snapshots (no personal data)'
  },
  'civicbridge_translation_tournament_v1': {
    owner: 'Learn/TranslationTournament',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Civic Translation Quality Tournament progress snapshots (no personal data)'
  },
  'chs_notice_deadline_planner_progress': {
    owner: 'Learn/NoticeDeadlinePlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit player consent; cleared on reset or consent withdrawal',
    consentRequired: true,
    description: 'Synthetic notice deadline planner challenge progress (scenario slug, stage, choices, checklist ticks)'
  },
  'civicbridge_forensics_lab_v1': {
    owner: 'Learn/CivicDataForensicsLab',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Civic Data Forensics Lab progress snapshots (no personal data)'
  },
  'chs_emergency_relay_game_progress': {
    owner: 'Learn/EmergencyRelayGame',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit player consent; cleared on reset or consent withdrawal',
    consentRequired: true,
    description: 'Synthetic emergency communication relay simulation progress (scenario slug, stage, channel selections, no personal data)'
  },
  'civicbridge_pollution_evidence_quest_v1': {
    owner: 'Learn/PollutionEvidenceQuest',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Citizen Science Pollution Evidence Quest progress snapshots (no personal data)'
  },
  'civicbridge_samarth_care_notes_v1': {
    owner: 'Services/SamarthNavigator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user deletes state or all notes',
    consentRequired: false,
    description: 'PII-blocked local family/care enquiry notes for National Trust Samarth Navigator (no Aadhaar, PAN, phone, email, or medical IDs)'
  },
  'civicbridge_ward_boundary_sim_v1': {
    owner: 'Learn/WardBoundarySimulator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Municipal Boundary Change Impact Simulator progress snapshots (no personal data)'
  },
  'civicbridge_kiosk_usability_v1': {
    owner: 'Learn/KioskUsabilityChallenge',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Public Digital Kiosk Usability Challenge progress snapshots (no personal data)'
  },
  'civicbridge_volunteer_dispatch_v1': {
    owner: 'Learn/VolunteerDispatchSimulation',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Community Volunteer Dispatch Simulation progress snapshots (no personal data)'
  },
  'civicbridge_bias_investigation_v1': {
    owner: 'Learn/CivicDataBiasInvestigationGame',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Civic Data Bias Investigation Game progress snapshots (no personal data)'
  },
  'civicbridge_public_asset_mystery_v1': {
    owner: 'Learn/PublicAssetMystery',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Public Asset Ownership Mystery progress snapshots (no personal data)'
  },
  'chs_heatwave_action_dashboard_v1': {
    owner: 'HeatwaveAction/Dashboard',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored only with explicit user consent; cleared on reset or consent withdrawal',
    consentRequired: true,
    description: 'Private heatwave case milestones, non-PII facility correction drafts, and review queue audit log'
  },
  'chs_bulk_waste_booking_v1': {
    owner: 'Services/BulkWastePickupGuide',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user clears saved checklist or withdraws storage consent',
    consentRequired: true,
    description: 'Sanitized local bulk waste pickup checklist, custom locality rules, and masked booking reference tracker (no personal data)'
  },
  'chs_animal_carcass_removal_v1': {
    owner: 'Services/AnimalCarcassRemoval',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user deletes requests or withdraws storage consent',
    consentRequired: true,
    description: 'Sanitized approximate-location carcass removal requests, docket acknowledgements, and completion receipts (no personal data or precise reporter location)'
  },
  'chs_procurement_monitor_v1': {
    owner: 'Procurement/TenderAccessibilityMonitor',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets notice notes or withdraws storage consent',
    consentRequired: true,
    description: 'Consent-gated local small-supplier tender readiness checklists, redacted evidence notes, and low-bandwidth preference (no credentials or PII)'
  },
  'civicbridge_data_interop_quest_v1': {
    owner: 'Learn/DataInteropQuest',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Synthetic Local Government Data Interoperability Quest progress snapshots (no personal data)'
  },
  'civicbridge_evidence_redaction_v1': {
    owner: 'Learn/CivicEvidenceRedactionPuzzle',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Synthetic Civic Evidence Redaction Puzzle progress snapshots (segment action IDs and stage choices only; no personal data)'
  },
  'civicbridge_park_equipment_repair_v1': {
    owner: 'Parks/EquipmentRepairBoard',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets local board data or withdraws storage consent',
    consentRequired: true,
    description: 'Non-identifying park equipment defect reports, corrections, and authority inspection logs (zero PII, zero images)'
  },
  'chs_water_standpost_repairs_v1': {
    owner: 'Civic/WaterStandpostRepair',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local device storage; user can correct, export, or delete any/all reports anytime',
    consentRequired: true,
    description: 'No-login public drinking-water standpost repair reports and repair milestone tracking (no personal or household consumption data)'
  },
  'chs_cd_debris_records_v1': {
    owner: 'Civic/ConstructionDebrisFinder',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports individual correction/deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Minimised C&D waste disposal & receipt logs (non-personal site label, ward, stream, masked challan ref)'
  },
  'civicbridge_scheme_change_impact_v1': {
    owner: 'Learn/SchemeChangeImpactSimulator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Public Scheme Change-Impact Simulator progress snapshots (no personal data)'
  },
  'civicbridge_ethics_dilemma_v1': {
    owner: 'Learn/CivicEthicsDilemmaSimulator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets progress or withdraws storage consent',
    consentRequired: true,
    description: 'Synthetic Civic Ethics Dilemma Simulator progress snapshots (decision IDs and redaction actions only; no personal data)'
  },
  'chs_transit_disruption_game_progress': {
    owner: 'Learn/TransitDisruptionGame',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit player consent; cleared on reset or consent withdrawal',
    consentRequired: true,
    description: 'Synthetic public transport disruption response game progress (scenario slug, stage, reroute choices, no personal data)'
  },
  'civicbridge_community_mediation_v1': {
    owner: 'Learn/CommunityMediationArena',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user resets exercise progress or withdraws storage consent',
    consentRequired: true,
    description: 'Fictional Community Mediation Practice Arena progress & non-binding draft clauses (no personal data)'
  },
  'chs_library_facility_feedback_v1': {
    owner: 'Civic/LibraryFacilityFeedback',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports individual correction/deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Privacy-minimised public library facility & accessibility feedback logs (no personal identifiers, borrowing history, or reading preferences)'
  },
  'chs_service_reliability_quest_v1': {
    owner: 'Learn/ServiceReliabilityQuest',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit learner consent; supports per-level reset, full delete, and consent revocation purge',
    consentRequired: true,
    description: 'Consent-gated synthetic practice progress for Digital Public Service Reliability Quest (level, stage, clue IDs, choices; no personal data)'
  },
  'chs_public_hearing_objection_v1': {
    owner: 'Civic/PublicHearingObjectionHub',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local device storage; supports deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Private citizen objection drafts, masked submission proofs, case milestones, checklist ticks, and private-by-default observations (zero credentials or sensitive PII)'
  },
  'chs_environmental_consultation_builder_v1': {
    owner: 'Services/EnvironmentalConsultationBuilder',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports clearing observations, comment drafts, milestones, and consent revocation purge',
    consentRequired: true,
    description: 'Private environmental consultation impact comment drafts, community observations, case milestones, and review queue audit entries (zero credentials or unnecessary PII)'
  },
  'chs_unclaimed_property_notes_v1': {
    owner: 'Civic/UnclaimedPropertyGuide',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated device-only notes and checklists; user can export, delete individual entries, or purge all anytime',
    consentRequired: true,
    description: 'Non-identifying local preparation notes and checklist progress for Abandoned & Unclaimed Property Guide (zero credentials or PII)'
  },
  'chs_product_recall_aggregator_v1': {
    owner: 'Civic/ProductRecallAggregator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Device-local only; supports per-notice delete, clear-all, JSON export, and consent withdrawal purge',
    consentRequired: true,
    description: 'Device-local recall action checklists, privacy-screened evidence notes, separated unverified observations, and human-review audit log'
  },
  'civic_fare_revision_notes_v1': {
    owner: 'Civic/FareRevisionExplainer',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports per-record delete, JSON export, and consent revocation purge',
    consentRequired: true,
    description: 'Device-local passenger verification checklist and privacy-minimised evidence notes for Fare Revision Explainer (no credentials or PII)'
  },
  'chs_bus_contract_evidence_v1': {
    owner: 'Services/BusContractPerformancePortal',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports checklist/private-note editing, redacted JSON export, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated public bus missed-trip observations, checklists, private non-PII notes, review queue, and audit logs (no personal identifiers or credentials)'
  },
  'chs_public_works_tracker_v1': {
    owner: 'Civic/PublicWorksMilestoneTracker',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports item deletion, JSON export, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Device-only public works verification checklists, private non-PII field notes, citizen observations, and local human-review audit log'
  },
  'chs_property_tax_reassessment_planner_v1': {
    owner: 'Services/PropertyTaxReassessmentPlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; user can clear saved notes, cases, and human review drafts anytime',
    consentRequired: true,
    description: 'Sanitized local property tax objection checklist, masked case tracker, redacted private notes, and review drafts (zero credentials or PII)'
  },
  'chs_trade_licence_noc_planner_v1': {
    owner: 'Services/TradeLicenceNocPlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports export, clear, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated device-only trade licence renewal & NOC checklist progress, non-PII shop label, and local verification queue draft audit log (zero OTPs, passwords, Aadhaar, PAN, or docs)'
  },
  'chs_cremation_booking_fee_audit_v1': {
    owner: 'Civic/CremationBookingFeeAudit',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports individual deletion, JSON export, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Privacy-minimised cremation/burial checklist progress, fee discrepancy reports, and auditable correction history (no PII, OTPs, passwords, or deceased records)'
  },
  'chs_school_transfer_guide_v1': {
    owner: 'Services/SchoolTransferEquivalenceGuide',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports clear, JSON export, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated device-local school transfer checklist progress and sanitized preparation notes (zero OTPs, passwords, Aadhaar, or student PII)'
  },
  'chs_scholarship_reconciliation_v1': {
    owner: 'Civic/ScholarshipReconciliationWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit applicant consent; supports export, reset, and consent withdrawal purge',
    consentRequired: true,
    description: 'Privacy-minimised local scholarship progress, checklist completion, masked-ref chronology, user reports, and correction history (no Aadhaar, PAN, IFSC, bank account, phone, email, OTP, or passwords)'
  },
  'chs_exam_accommodation_tracker_v1': {
    owner: 'Civic/ExamAccommodationPlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated device-only storage; supports per-case delete, JSON export, and full consent revocation purge',
    consentRequired: true,
    description: 'Privacy-minimised exam accommodation request, decision, and appeal progress tracker (no OTPs, passwords, Aadhaar, roll numbers, or clinical diagnoses)'
  },
  'chs_meeting_minutes_game_v1': {
    owner: 'Learn/MeetingMinutesReconstructionGame',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit learner consent; supports per-level reset, full delete, and consent revocation purge',
    consentRequired: true,
    description: 'Consent-gated synthetic practice progress for Public Meeting Minutes Reconstruction Game (level, stage, record IDs, choices; no personal data)'
  },
  'chs_supply_chain_resilience_progress': {
    owner: 'Learn/SupplyChainResilienceGame',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit player consent; cleared on reset or consent withdrawal',
    consentRequired: true,
    description: 'Synthetic civic supply chain resilience game progress (scenario slug, stage, zone allocations, escalation choice, no personal or clinical data)'
  },
  'chs_land_mutation_planner_v1': {
    owner: 'Civic/LandMutationCasePlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local device storage; supports deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Private local land mutation case notes, masked application references, notice/hearing/appeal milestones, and checklist progress (zero OTPs, passwords, Aadhaar, PAN, or personal contact info)'
  },
  'chs_rti_prep_engine_v1': {
    owner: 'Civic/RtiPreparationEngine',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports individual deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated private RTI case milestones, checklist progress, and private observations (zero credentials or sensitive PII)'
  },
  'chs_legal_aid_guide_v1': {
    owner: 'Civic/LegalServicesAuthorityGuide',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports individual deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated private legal aid case milestones and role-checklist progress (zero credentials or sensitive PII)'
  },
  'chs_overseas_rule_verification_v1': {
    owner: 'Civic/OverseasRuleVerificationEngine',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local storage with bounded retention (7/30/90 days), auto-expiry on read, revocable share grants, and immediate full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated overseas service checklist progress, non-PII preparation notes, and revocable share grant metadata (zero passwords, OTPs, Aadhaar, PAN, passport/visa numbers, phone, emails, or document scans)'
  }
};

export const PROHIBITED_STORAGE_PATTERNS = [
  { name: 'JWT_BEARER_TOKEN', regex: /eyJ[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_.+/=]*/i },
  { name: 'AADHAAR_NUMBER', regex: /\b\d{4}\s?\d{4}\s?\d{4}\b/ },
  { name: 'PASSWORD_FIELD', regex: /"?(?:password|passcode|secretKey|auth_token)"?\s*[:=]\s*["']?[^"',\s}]+/i },
  { name: 'PRIVATE_KEY_PEM', regex: /-----BEGIN\s+(?:RSA\s+)?PRIVATE\s+KEY-----/i },
  { name: 'RAW_DOCUMENT_BASE64', regex: /data:application\/(?:pdf|octet-stream);base64,[A-Za-z0-9+/=]{100,}/i }
];

/**
 * Validates a storage write attempt against allowlist and sensitive leak patterns.
 * @param {string} key
 * @param {any} value
 * @param {'localStorage'|'sessionStorage'} [targetStorage='localStorage']
 * @returns {Object} validation result
 */
export function inspectStorageWrite(key, value, targetStorage = 'localStorage') {
  const itemDef = STORAGE_INVENTORY_ALLOWLIST[key];

  if (!itemDef) {
    return {
      allowed: false,
      reason: `Unapproved storage key '${key}'. All browser storage keys must be registered in the storage inventory allowlist.`,
      violationType: 'UNAPPROVED_KEY'
    };
  }

  if (itemDef.storageType !== targetStorage) {
    return {
      allowed: false,
      reason: `Storage type mismatch for key '${key}'. Expected ${itemDef.storageType}, but attempted ${targetStorage}.`,
      violationType: 'STORAGE_TYPE_MISMATCH'
    };
  }

  const stringified = typeof value === 'string' ? value : JSON.stringify(value);

  for (const pattern of PROHIBITED_STORAGE_PATTERNS) {
    if (pattern.regex.test(stringified)) {
      return {
        allowed: false,
        reason: `Sensitive data leak detected in payload for key '${key}': Matched prohibited pattern ${pattern.name}.`,
        violationType: 'PROHIBITED_SENSITIVE_DATA',
        patternMatched: pattern.name
      };
    }
  }

  return {
    allowed: true,
    classification: itemDef.classification,
    owner: itemDef.owner
  };
}

/**
 * Executes safe storage write guarded against sensitive leaks and unapproved keys.
 * @param {string} key
 * @param {any} value
 * @param {Storage} [storage=localStorage]
 * @returns {boolean} success
 */
export function safeStorageWrite(key, value, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return false;
  const storageType = storage === (typeof sessionStorage !== 'undefined' ? sessionStorage : null)
    ? 'sessionStorage'
    : 'localStorage';

  const check = inspectStorageWrite(key, value, storageType);
  if (!check.allowed) {
    console.warn(`[LeakGuard Blocked Write]: ${check.reason}`);
    return false;
  }

  try {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    storage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

/**
 * Purges all citizen draft and state keys when consent is withdrawn.
 * @param {Storage} [storage=localStorage]
 * @returns {Array<string>} list of purged keys
 */
export function purgeCitizenStorageOnConsentWithdrawal(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return [];
  const purged = [];

  for (const [key, itemDef] of Object.entries(STORAGE_INVENTORY_ALLOWLIST)) {
    if (itemDef.consentRequired) {
      try {
        storage.removeItem(key);
        purged.push(key);
      } catch {
        // Continue
      }
    }
  }

  return purged;
}

export const STORAGE_EXPORT_POLICY = {
  ALLOW_EXPORT: true,
  EXCLUDED_KEY_PATTERNS: ['token', 'secret', 'password', 'key'],
  MAX_EXPORT_PAYLOAD_BYTES: 1048576 // 1MB
};

/**
 * Exports citizen stored preferences and local drafts into a sanitized JSON package.
 * @param {Storage} [storage=localStorage]
 * @returns {string} JSON export payload
 */
export function exportSanitizedCitizenStorage(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return JSON.stringify({ exportedAt: new Date().toISOString(), entries: {} });

  const exportPackage = {
    exportedAt: new Date().toISOString(),
    schemaVersion: '1.0.0',
    entries: {}
  };

  for (const [key, itemDef] of Object.entries(STORAGE_INVENTORY_ALLOWLIST)) {
    try {
      const val = storage.getItem(key);
      if (val !== null) {
        const check = inspectStorageWrite(key, val, itemDef.storageType);
        if (check.allowed) {
          exportPackage.entries[key] = {
            classification: itemDef.classification,
            owner: itemDef.owner,
            data: val
          };
        }
      }
    } catch {
      // Ignore read errors
    }
  }

  return JSON.stringify(exportPackage, null, 2);
}

/**
 * Verifies that a storage module audit scan passes all CI assertions.
 * @param {Object} auditReport
 * @returns {boolean}
 */
export function assertStorageCompliance(auditReport = {}) {
  const unapprovedCount = Number(auditReport.unapprovedKeyCount) || 0;
  const sensitiveLeaks = Number(auditReport.sensitiveLeakCount) || 0;
  return unapprovedCount === 0 && sensitiveLeaks === 0;
}