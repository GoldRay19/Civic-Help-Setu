/**
 * Sensitive Browser-Storage Inventory and Automated Leak Guard Service
 *
 * Defines:
 * - Documented allowlist of authorized browser storage keys, data classifications, retention rules, and owners.
 * - Runtime leak guard interceptor scanning proposed storage writes for prohibited sensitive data
 *   (e.g. raw JWT tokens, passwords, 12-digit identity numbers, unencrypted document base64/bytes, private AI prompts).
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
    retention: 'Until user resets room progress or withdraws storage consent',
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
    description: 'PII-blocked local family/care enquiry notes for National Trust Samarth Navigator (no national IDs, PAN, phone, email, or medical IDs)'
  },
  'civicbridge_caregiver_benefit_notes_v1': {
    owner: 'Services/CaregiverBenefitsDirectory',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user deletes state note or clears all notes',
    consentRequired: false,
    description: 'PII-blocked browser-local caregiver benefit preparation notes and application stages (no national IDs, PAN, phone, email, OTP, or bank account numbers)'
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
  'chs_bwg_compliance_tracker_v1': {
    owner: 'Services/BwgComplianceGuidance',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Until user clears saved draft or withdraws storage consent',
    consentRequired: true,
    description: 'Consent-gated local BWG compliance checklist, non-personal notice reference tracker, and draft recovery state (no credentials or PII)'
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
  'chs_bus_depot_fitness_v1': {
    owner: 'Services/BusDepotFitnessPortal',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports sanitized JSON export and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated citizen recurring bus defect report drafts strictly separated from official fleet-level disclosures (no credentials, PII, or security vulnerabilities)'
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
    description: 'Consent-gated device-only trade licence renewal & NOC checklist progress, non-PII shop label, and local verification queue draft audit log (zero OTPs, passwords, national IDs, PAN, or docs)'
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
    description: 'Consent-gated device-local school transfer checklist progress and sanitized preparation notes (zero OTPs, passwords, national IDs, or student PII)'
  },
  'chs_school_continuity_planner_v1': {
    owner: 'Features/SchoolContinuityPlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Local-only drafts saved only with explicit consent; supports per-child reset, JSON export, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated multi-child isolated school transfer continuity checklists, subject mappings, and timeline drafts (no national IDs, OTPs, passwords, phone numbers, emails, or student IDs)'
  },
  'chs_scholarship_reconciliation_v1': {
    owner: 'Civic/ScholarshipReconciliationWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit applicant consent; supports export, reset, and consent withdrawal purge',
    consentRequired: true,
    description: 'Privacy-minimised local scholarship progress, checklist completion, masked-ref chronology, user reports, and correction history (no national IDs, PAN, IFSC, bank account, phone, email, OTP, or passwords)'
  },
  'chs_exam_accommodation_tracker_v1': {
    owner: 'Civic/ExamAccommodationPlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated device-only storage; supports per-case delete, JSON export, and full consent revocation purge',
    consentRequired: true,
    description: 'Privacy-minimised exam accommodation request, decision, and appeal progress tracker (no OTPs, passwords, national IDs, roll numbers, or clinical diagnoses)'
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
    description: 'Private local land mutation case notes, masked application references, notice/hearing/appeal milestones, and checklist progress (zero OTPs, passwords, national IDs, PAN, or personal contact info)'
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
  'chs_disability_grievance_navigator_v1': {
    owner: 'Civic/DisabilityGrievanceNavigator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports per-item deletion, JSON export, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated device-local disability grievance office notes and neutral complaint summary drafts (zero national IDs, PAN, UDID numbers, contacts, or credentials)'
  },
  'chs_pwd_disaster_support_v1': {
    owner: 'Civic/PwdDisasterSupportGuide',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports JSON export, delete-all, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Optional local PwD emergency preparedness checklist ticks, accessible alert preferences, and non-identifying notes (zero home addresses, GPS, medical details, or identity numbers)'
  },
  'chs_public_health_entitlement_notes_v1': {
    owner: 'Civic/PublicHealthEntitlementGuide',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local browser storage; supports JSON export, immediate deletion, and consent withdrawal purge',
    consentRequired: true,
    description: 'Consent-gated private public health insurance and treatment preparation notes and checklist progress (zero national IDs, UDID, ABHA, phone, email, or bank details)'
  },
  'chs_migrant_welfare_portability_v1': {
    owner: 'Civic/MigrantWelfarePortability',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports clearing and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated local portability checklist, district context, document readiness, masked handover tracker, and source-review drafts with submission status (zero national IDs, bank/IFSC, or credentials)'
  },
  'chs_ration_portability_exception_v1': {
    owner: 'Civic/RationPortabilityExceptionGuide',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports clearing and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated local migrant worker ration portability exception checklist, non-sensitive context, and user-entered chronology (zero national IDs, ration card numbers, OTPs, passwords, bank/IFSC, or document uploads)'
  },
  'chs_gig_worker_journey_v1': {
    owner: 'Civic/GigWorkerJourney',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports individual deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated local-only document readiness, evidence ticks, manual status timeline, district context, and unsubmitted source correction drafts for Gig & Platform Worker Registration Journey (zero credentials or sensitive PII)'
  },
  'chs_bocw_benefit_reconciliation_v1': {
    owner: 'Civic/BocwBenefitReconciliation',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports clearing and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated local BOCW jurisdiction context, registration dates, checklist progress, masked evidence chronology, and private source-review drafts (no sensitive uploads, national IDs, PAN, bank/IFSC, or credentials)'
  },
  'chs_cooperative_housing_v1': {
    owner: 'Civic/CooperativeHousingWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports export, immediate deletion, and purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated cooperative housing complaint preparation drafts, checklist states, and sanitized attachment metadata (zero raw files, national IDs, PAN, phone, email, IFSC, or credentials)'
  },
  'chs_public_housing_allotment_v1': {
    owner: 'Civic/PublicHousingAllotmentExplorer',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and isolated per account reference; supports immediate clearing and purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated public housing draw and waitlist correction checklist ticks, display preferences, and non-sensitive personal notes (zero passwords, OTPs, full IDs, phone, email, IFSC, bank numbers, or raw documents)'
  },
  'chs_irrigation_canal_v1': {
    owner: 'Civic/IrrigationCanalWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports export, immediate deletion, and purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated irrigation canal water-access grievance drafts, checklist states, and sanitized attachment metadata (zero raw files, national IDs, PAN, phone, email, IFSC, or credentials)'
  },
  'chs_inland_waterway_v1': {
    owner: 'Civic/InlandWaterwayWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports clearing on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated inland waterway service enquiry drafts and low-bandwidth preference (zero national IDs, PAN, phone, email, IFSC, bank numbers, or restricted navigation details)'
  },
  'chs_drainage_catchment_audit_v1': {
    owner: 'Civic/DrainageCatchmentAuditWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports immediate deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated non-identifying measurement book checklist progress and anonymized blocked-drain observation drafts (zero reporter identity, phone, email, national IDs, PAN, or credentials)'
  },
  'chs_cemetery_navigator_v1': {
    owner: 'Civic/CemeteryNavigatorWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports export, immediate deletion, and purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated public cemetery non-PII checklist states, masked receipt/correspondence/reference suffixes, and handoff response milestones (zero file uploads, deceased names, family PII, national IDs, PAN, phone, or credentials)'
  },
  'chs_data_quality_portal_v1': {
    owner: 'Civic/DataQualityLineageWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and isolated per account reference; supports export, deletion, and purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated validation rule configurations, correction-request preparation drafts, and reviewed notice text (zero raw files or personal identifiers)'
  },
  'chs_product_safety_v1': {
    owner: 'Civic/ProductSafetyWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports immediate deletion, rollback, and purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated consumer product safety evidence checklists, private incident chronologies, and sanitized attachment metadata (zero raw files, national IDs, PAN, phone, email, IFSC, or credentials)'
  },
  'chs_consumer_facilitation_v1': {
    owner: 'Civic/ConsumerFacilitationDirectoryWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports immediate deletion, rollback, and purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated consumer facilitation journey progress, required/optional evidence checklist, and non-sensitive private timeline notes (zero passwords, OTPs, full IDs, bank credentials, or official case claims)'
  },
  'chs_planned_shutdown_monitor_v1': {
    owner: 'Civic/PlannedShutdownMonitorWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports immediate clear/reset and purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated planned utility shutdown checklist states, user-entered timeline observations, and redacted private notes (zero passwords, OTPs, bank/IFSC details, national IDs, PAN, phone, or email)'
  },
  'chs_waterbody_safety_directory_v1': {
    owner: 'Civic/WaterbodySafetyDirectoryWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports immediate deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated waterbody safety watchlist selections, preparation checklist state, and non-PII notes (zero raw bytes, exact sensitive GPS coordinates, national IDs, PAN, phone, email, or tokens)'
  },
  'chs_pond_encroachment_v1': {
    owner: 'Civic/CommunityPondEncroachmentPage',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports immediate deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated community pond encroachment checklist progress, masked acknowledgement references, and non-PII dated observations (zero raw bytes, exact GPS coordinates, national IDs, PAN, phone, email, IFSC, or tokens)'
  },
  'chs_apprenticeship_compliance_explorer_v1': {
    owner: 'Civic/ApprenticeshipComplianceExplorer',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports JSON export, immediate deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated local apprenticeship pre-joining checklist progress and non-sensitive notes (zero OTPs, national IDs, PAN, bank/IFSC, phone, email, or compliance certifications)'
  },
  'chs_mediation_directory_v1': {
    owner: 'Civic/MediationDirectoryWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports export, immediate deletion, and purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated mediation triage selections, preparation checklist progress, and non-PII notes (zero national IDs, PAN, phone, email, IFSC, or credentials)'
  },
  'chs_weighbridge_calibration_v1': {
    owner: 'Civic/WeighbridgeCalibrationWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and isolated per account scope; supports immediate deletion, snapshot rollback, and consent withdrawal purge',
    consentRequired: true,
    description: 'Consent-gated, account-isolated private weighment slip notes, verification-mark observations, sanitized attachment metadata, and reviewed summary drafts (zero raw binary files, national IDs, PAN, phone numbers, emails, IFSC, or passwords)'
  },
  'chs_pds_weighing_scale_v1': {
    owner: 'Civic/PdsWeighingScaleTrackerPage',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports immediate clear, schema migration rollback, and consent withdrawal purge',
    consentRequired: true,
    description: 'Consent-gated local draft notes, checklist progress, and redacted personal chronology for PDS Weighing Scale Verification Tracker (zero passwords, OTPs, full national IDs, full ration card numbers, or bank credentials)'
  },
  'chs_packaged_goods_evidence_v1': {
    owner: 'Civic/PackagedGoodsEvidenceWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports immediate clear/reset and consent withdrawal purge',
    consentRequired: true,
    description: 'Consent-gated local packaged-goods label/receipt checklist progress, redacted product observations, and private evidence chronology (zero passwords, OTPs, national IDs, PAN, phone, email, or bank credentials)'
  },
  'chs_street_food_hygiene_v1': {
    owner: 'Civic/StreetFoodHygieneDirectoryPage',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and isolated per account scope; supports immediate clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated checklist progress, jurisdiction filter preferences, and redacted user-entered preparation reminders for Street Food Vendor Hygiene Directory (zero passwords, OTPs, full ID numbers, bank/IFSC details, phone numbers, or emails)'
  },
  'chs_urban_tree_census_v1': {
    owner: 'Civic/UrbanTreeCensusRegisterPage',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and isolated per account scope; supports immediate clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated checklist progress, jurisdiction filters, low-bandwidth preference, and redacted user-entered notes for Urban Tree Census, Pruning Permission & Citizen Objection Register (zero passwords, OTPs, full ID numbers, bank/IFSC details, phone numbers, or emails)'
  },
  'chs_abc_coverage_map_v1': {
    owner: 'Civic/AbcCoverageMapPage',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and isolated per account scope; supports immediate clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated checklist progress, zone/jurisdiction filter preferences, and redacted user-entered notes for Municipal ABC Coverage Map (zero passwords, OTPs, full ID numbers, bank/IFSC details, phone numbers, emails, or exact GPS coordinates)'
  },
  'chs_animal_bite_referral_v1': {
    owner: 'Civic/AnimalBiteCareLocatorWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; cleared on reset or consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, redacted local draft, checklist progress, user-entered incident chronology, and review overlay for Animal Bite First-Response and Care Locator (no passwords, OTPs, national IDs/PAN, phone numbers, emails, or bank details)'
  },
  'chs_utility_meter_evidence_v1': {
    owner: 'Civic/UtilityMeterEvidenceWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports export, immediate deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated private meter reading comparisons, inspection records, edited summaries, and cleaned attachment metadata (zero raw files, national IDs, PAN, full consumer account numbers, phone numbers, or credentials)'
  },
  'chs_benefit_payment_reversal_v1': {
    owner: 'Civic/BenefitPaymentReversalAssistant',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and scoped per account reference; supports export, immediate deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated, account-isolated private benefit payment reversal checklist progress, masked intake details, edited summary drafts, and cleaned attachment metadata (zero raw files, national IDs, PAN, full bank accounts, OTPs, or credentials)'
  },
  'chs_fra_claim_workspace_v1': {
    owner: 'Civic/ForestRightsWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local device storage; supports clearing and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated local FRA claim evidence checklist progress, private Gram Sabha minutes/resolution drafts, and manual objection/hearing/submission records (never publishes claimant names, maps, or community evidence by default; zero credentials or sensitive PII)'
  },
  'chs_disability_tax_prep_v1': {
    owner: 'Services/DisabilityTaxDeductionAssistant',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent; supports JSON export, deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated browser-local disability tax deduction filing checklist and private non-PII prep notes (zero PAN, national IDs, UDID numbers, IFSC/bank details, or credentials)'
  },
  'chs_bus_pass_navigator_v1': {
    owner: 'Civic/BusPassNavigatorWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and isolated per account scope; supports immediate deletion, snapshot rollback, and consent withdrawal purge',
    consentRequired: true,
    description: 'Consent-gated, account-isolated private bus pass intake drafts, checklist state, sanitized attachment metadata, and reviewed dispute summaries (zero raw binaries, national IDs, PAN, phone, email, IFSC, or passwords)'
  },
  'chs_community_hall_dispute_v1': {
    owner: 'Civic/CommunityHallDisputeWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit user consent and isolated per account scope; supports immediate purge, snapshot rollback, and consent withdrawal wipe',
    consentRequired: true,
    description: 'Consent-gated, account-isolated private community hall booking/fee/cancellation dispute drafts, checklist progress, sanitized local attachment metadata, and reviewed summaries (zero raw binaries, national IDs, PAN, phone, email, IFSC/bank, UPI, or OTP)'
  },
  'chs_international_access_v1': {
    owner: 'Civic/InternationalServicesAccessLayer',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local storage with bounded retention (7/30/90 days), auto-expiry, revocable share grants, and immediate full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated international service checklist ticks, non-sensitive prep notes, and revocable share grant metadata (zero passwords, OTPs, national IDs, PAN, passport/visa numbers, phone, emails, or document scans)'
  },
  'chs_overseas_rule_verification_v1': {
    owner: 'Civic/OverseasRuleVerificationEngine',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local storage with bounded retention (7/30/90 days), auto-expiry on read, revocable share grants, and immediate full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated overseas service checklist progress, non-PII preparation notes, and revocable share grant metadata (zero passwords, OTPs, national IDs, PAN, passport/visa numbers, phone, emails, or document scans)'
  },
  'chs_family_emergency_vault_v1': {
    owner: 'Civic/FamilyEmergencyVault',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Opt-in consent-gated local AES-256-GCM encrypted emergency profile with bounded retention (7/30/90 days), auto-expiry purge, revocable share grants, and sanitized access logs (zero passport scans, passwords, OTPs, or financial credentials)',
    consentRequired: true,
    description: 'Encrypted Indian family emergency contact hints, policy references, document-location hints, revocable family share grants, and sanitized access logs'
  },
  'chs_cross_border_scam_guide_v1': {
    owner: 'Civic/CrossBorderScamReportingGuide',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local storage with bounded retention (7/30/90 days), auto-expiry on read, revocable share grants, and immediate full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated cross-border scam evidence checklist progress, minimised chronology entries, and non-PII prep notes (zero OTPs, PINs, CVVs, passwords, full card numbers, national IDs, PAN, phone, emails, or remote-access codes)'
  },
  'chs_climate_town_planner_v1': {
    owner: 'Learn/ClimateAdaptationTownPlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit player consent; cleared on reset or consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated synthetic practice progress for Climate Adaptation Town Planner (scenario ID, adapter ID, ward zone placements, and stage choices; zero personal data)'
  },
  'chs_overseas_tax_residency_v1': {
    owner: 'Civic/OverseasTaxResidencyNavigator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local storage with bounded retention (7/30/90 days), auto-expiry on read, revocable share grants, and immediate full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated overseas tax residency & DTAA checklist ticks, evidence status labels, non-PII preparation timelines, and revocable share grant metadata (zero passwords, OTPs, PAN, national IDs, SSN/ITIN, passport numbers, phone/email, IFSC, or document scans)'
  },
  'chs_clinical_establishment_explorer_v1': {
    owner: 'Civic/ClinicalEstablishmentExplorer',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored when explicit device-local consent is enabled; supports JSON draft export, immediate deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated private clinical establishment explorer stage, disclosure checklist ticks, and sanitized non-PII notes (zero OTPs, passwords, national IDs, ABHA, PAN, phone, email, or patient records)'
  },
  'chs_public_childcare_explorer_v1': {
    owner: 'Civic/PublicChildcareExplorer',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored when explicit device-local consent is enabled; supports sanitized JSON draft export, immediate deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated public childcare explorer caregiver checklist ticks and facility-level observation notes (zero children names, images/videos, DOBs, individual attendance logs, OTPs, passwords, national IDs, PAN, phone, or email)'
  },
  'chs_patient_rights_records_v1': {
    owner: 'Civic/PatientRightsMedicalRecordWorkflow',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored when explicit device-local consent is enabled; supports JSON draft export, immediate deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated private patient-rights checklist progress, non-identifying evidence index metadata, and offline prep notes (zero OTPs, passwords, national IDs, ABHA, PAN, UHID/MRN, diagnoses, phone, email, or raw medical files)'
  },
  'chs_university_grievance_tracker_v1': {
    owner: 'Civic/UniversityGrievanceOmbudspersonTracker',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored when explicit device-local consent is enabled; supports JSON draft export, immediate deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated private student grievance checklist progress, confidential chronology entries, non-identifying evidence index metadata, and acknowledgement window tracking (zero OTPs, passwords, national IDs/APAAR, PAN, full roll/enrolment numbers, phone, email, bank/IFSC, or document scans)'
  },
  'chs_tenant_deposit_dispute_v1': {
    owner: 'Civic/TenantDepositDisputeLedger',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local device storage; supports deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Private local tenant deposit dispute evidence ledger metadata, masked application references, notice/response/appeal chronology, checklist progress, and device-only private notes (zero OTPs, passwords, national IDs, PAN, phone, email, bank account/IFSC, or document scans)'
  },
  'chs_fisherfolk_support_navigator_v1': {
    owner: 'Civic/FisherfolkSupportNavigator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local device storage; supports deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Private local fisherfolk seasonal closure, registration, marine accident, vessel loss, and relief evidence metadata, masked application references, notice/response/appeal chronology, checklist progress, and device-only private notes (zero OTPs, passwords, national IDs, PAN, phone, email, vessel registration IDs, exact GPS coordinates, bank account/IFSC, or document scans)'
  },
  'chs_crop_loss_compensation_v1': {
    owner: 'Civic/CropLossCompensationTracker',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local device storage; supports deletion and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Private local crop-loss inventory, evidence ledger metadata, masked application references, notice/inspection/appeal chronology, checklist progress, and device-only private notes (zero OTPs, passwords, national IDs, PAN, phone, email, KCC/loan IDs, exact GPS coordinates, bank account/IFSC, or document scans)'
  },
  'chs_medicine_price_control_progress_v1': {
    owner: 'Civic/MedicinePriceControlComparison',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored when explicit device-local consent is enabled; supports JSON draft export, immediate deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated private medicine price-control journey stage, checklist progress, and sanitized non-PII notes (zero OTPs, passwords, national IDs, ABHA, PAN, phone, email, or prescription files)'
  },
  'chs_ddrs_directory_notes_v1': {
    owner: 'Civic/DdrsServiceProviderDirectory',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored with explicit device-local consent; supports per-entry delete, delete-all, JSON export, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated private DDRS enquiry checklists and non-PII preparation notes (zero national IDs, UDID numbers, PAN, phone, email, IFSC/bank details, or clinical records)'
  },
  'chs_gharaunda_guide_v1': {
    owner: 'Services/GharaundaGuide',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated browser-local storage; supports JSON export, per-entry deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated Gharaunda admission checklist progress, private non-PII family/guardian enquiry notes, and local outdated/inaccessible listing report drafts (zero national IDs, PAN, UDID numbers, phone, email, or medical IDs)'
  },
  'chs_legal_guardianship_prep_v1': {
    owner: 'Services/LegalGuardianshipPlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored when explicit browser-local consent is enabled; supports JSON export, immediate deletion, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated National Trust Legal Guardianship LLC checklist ticks, preparation stage, coarse State/UT reference, and sanitized non-PII prep notes (zero national IDs, UDID numbers, PAN, phone, email, bank/IFSC, or case files)'
  },
  'chs_apprenticeship_cert_navigator_v1': {
    owner: 'Features/ApprenticeshipCertificateNavigator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored when explicit device-local consent is enabled; supports clear, sanitized export, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated sanitized apprenticeship certificate verification and correction checklist, masked references, provider-change metadata, and acknowledgement chronology (zero national IDs, PAN, bank/IFSC, passwords, OTPs, or certificate QR secrets)'
  },
  'chs_gov_school_building_safety_v1': {
    owner: 'Features/GovernmentSchoolBuildingSafetyAudit',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated per-user scoped browser storage; supports JSON export, immediate clear, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated 7-dimension school safety checklist progress, coarse location alias, sanitized evidence metadata inventory, follow-up chronology, and classification appeals (zero student faces, names, Aadhaar, passwords, payment details, or raw file bytes)'
  },
  'chs_anganwadi_supply_v1': {
    owner: 'Features/AnganwadiSupplyNavigator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope; supports immediate per-user clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated Anganwadi service/supply gap checklist, non-identifying observation notes, process chronology, and evidence metadata inventory (zero child names, mother names, national IDs, health/MUAC records, raw files, passwords, or OTPs)'
  },
  'chs_school_tc_delay_escalation_v1': {
    owner: 'Features/SchoolTransferCertificateEscalation',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored when explicit device-local consent is enabled; supports export, clear, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Consent-gated local draft for school TC delay follow-up: jurisdiction selection, checklist progress, non-official follow-up notes, and redacted enquiry prep (zero national IDs, PAN, OTPs, passwords, bank credentials, phones, emails, or student IDs)'
  },
  'chs_school_meal_oversight_v1': {
    owner: 'Features/SchoolMealOversightPortal',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope; supports immediate per-user clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated midday meal availability/menu/hygiene observation draft, follow-up chronology, and evidence metadata inventory (zero student names, class/roll numbers, parent phones, national IDs, raw files, passwords, or OTPs)'
  },
  'chs_school_meal_inspection_register_v1': {
    owner: 'Features/SchoolMealInspectionRegister',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope; supports immediate per-user clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated school meal inspection register workspace, custom drafts, user-entered reminders, checklist progress, and stripped evidence metadata (zero child identities, Aadhaar, phones, passwords, OTPs, or raw file bytes)'
  },
  'chs_footpath_resolution_v1': {
    owner: 'Features/FootpathResolutionPlanner',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope; supports immediate per-user clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated footpath link-by-link sketch, detour accessibility checks, checklist state, and stripped-evidence metadata inventory (zero national IDs, PAN, phones, personal emails, passwords, OTPs, or raw image bytes)'
  },
  'chs_pension_family_transition_v1': {
    owner: 'Features/PensionFamilyTransition',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated per-user/guest local storage; supports immediate clear and consent-withdrawal purge',
    consentRequired: true,
    description: 'Per-user isolated pension family transition document readiness checklist, non-official reminders, follow-up chronology, and locally metadata-stripped file inventory (zero Aadhaar, PAN, PPO/UAN/PRAN, bank account/IFSC, phones, emails, OTPs, or raw bytes)'
  },
  'chs_streetlight_monitor_v1': {
    owner: 'Features/StreetlightRepairMonitor',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope; supports JSON export, immediate per-user clear, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated ward streetlight failure cell chronology, accessibility concern tags, checklist state, and stripped-evidence metadata inventory (zero names, phones, emails, national IDs, passwords, OTPs, or raw unstripped files)'
  },
  'chs_road_excavation_tracker_v1': {
    owner: 'Features/RoadExcavationTracker',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope; supports immediate per-user clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated road excavation permit comparison draft, checklist ticks, and evidence metadata inventory (zero national IDs, phone numbers, emails, passwords, OTPs, or raw image bytes)'
  },
  'chs_toilet_audit_network_v1': {
    owner: 'Features/ToiletAuditNetwork',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope; supports immediate per-user clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated public toilet 6-dimension audit checklist, neutral observation notes, editable summary, and sanitized local evidence metadata inventory (zero Aadhaar, PAN, phones, emails, passwords, OTPs, or raw image bytes)'
  },

  'chs_hospital_queue_navigator_v1': {
    owner: 'Features/HospitalQueueNavigator',

  'chs_traffic_signal_junction_safety_v1': {
    owner: 'Features/TrafficSignalJunctionSafety',

    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope; supports immediate per-user clear and full purge on consent withdrawal',
    consentRequired: true,

    description: 'Per-user isolated government hospital OPD appointment channel, token/schedule checkpoint checklist, non-identifying visitor observations, and stripped-evidence metadata inventory (zero patient names, Aadhaar, ABHA, MRN/UHID, phones, emails, passwords, OTPs, or raw image bytes)'



    description: 'Per-user isolated time-bounded signal failure & junction arm observations, safety checks, checklist state, and stripped-evidence metadata inventory (zero Aadhaar, PAN, vehicle registration plates, phones, personal emails, passwords, OTPs, or raw image bytes)'
  },

  'chs_traffic_challan_review_v1': {
    owner: 'Features/TrafficChallanReviewWorkspace',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope; supports JSON export, immediate per-user clear, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated e-challan observation checklist, signage/location/payment comparison notes, editable summary, and stripped-evidence metadata inventory (zero Aadhaar, PAN, phones, emails, passwords, OTPs, bank/UPI credentials, or raw image bytes)'
  },
  'civicbridge_parking_dispute_draft_v1': {
    owner: 'Features/ParkingDispute',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Stored locally per user/guest scope (keyed with :userId or :guest); supports immediate clear and consent-withdrawal purge',
    consentRequired: true,
    description: 'Per-user isolated municipal parking receipt comparison draft, evidence checklist, redacted chronology, and sanitized file metadata inventory (zero Aadhaar, PAN, phones, emails, passwords, OTPs, or raw image bytes)'

  },
  'chs_market_fire_safety_v1': {
    owner: 'Features/MarketFireSafetyTracker',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local draft scoped per user/guest ID; supports immediate clear and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated market fire-safety hazard observation draft, corrective-action timeline, checklist ticks, and stripped-evidence metadata inventory (zero Aadhaar, PAN, phones, emails, passwords, OTPs, or raw image bytes)',
  },
  'chs_msw_facility_compliance_v1': {
    owner: 'Features/MswFacilityComplianceExplorer',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Only stored when explicit device-local consent is enabled; supports immediate clear and consent-withdrawal purge',
    consentRequired: true,
    description: 'Consent-gated local evidence checklist, private non-official reminders, sanitized file metadata, and draft observations/corrections for MSW Processing Facility Compliance Explorer (zero raw bytes, Aadhaar, PAN, phone, email, or credentials)'
  },
  'chs_gov_college_anti_ragging_v1': {
    owner: 'Features/GovernmentCollegeAntiRaggingNavigator',
    storageType: 'localStorage',
    classification: STORAGE_DATA_CLASSIFICATIONS.OFFLINE_DRAFT,
    retention: 'Consent-gated local draft scoped per user/guest; supports JSON export, immediate clear, and full purge on consent withdrawal',
    consentRequired: true,
    description: 'Per-user isolated anti-ragging process state, confidentiality preference, personal reminders, sanitized evidence metadata inventory, and redacted notes (zero student/accused names, room numbers, Aadhaar, PAN, phones, emails, passwords, OTPs, or raw file bytes)'

  }
};

export const PROHIBITED_STORAGE_PATTERNS = [
  { name: 'JWT_BEARER_TOKEN', regex: /eyJ[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_.+/=]*/i },
  { name: 'NATIONAL_ID_NUMBER', regex: /\b\d{4}\s?\d{4}\s?\d{4}\b/ },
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