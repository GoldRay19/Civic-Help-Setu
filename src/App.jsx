import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider, Routes, Route } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { ThemeProvider } from './context/ThemeContext';
import { NetworkProvider } from './context/NetworkContext';
import { ConfirmationDialogProvider } from './context/ConfirmationDialogContext';

import SkipToContent from './components/common/SkipToContent';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ToastContainer from './components/ToastContainer';
import AccessibilityToolbar from './components/AccessibilityToolbar';
import ProtectedRoute from './components/ProtectedRoute';
import OfflineBanner from './components/common/OfflineBanner';
import BackToTop from './components/common/BackToTop';
import RouteErrorFallback from './components/common/RouteErrorFallback';
import RouteErrorBoundary from './components/common/RouteErrorBoundary';
import { ServiceCardSkeletonGrid } from './components/ServiceCardSkeleton';
const CitizenDataWallet = lazy(() => import('./pages/CitizenDataWallet'));

import VerifiableEvidenceBundleWorkspace from './pages/VerifiableEvidenceBundleWorkspace';



import ZkAttributeVerifierView from './pages/ZkAttributeVerifierView';
import FederatedQueryExplorer from './pages/FederatedQueryExplorer';
import WardAnalyticsDashboard from './pages/WardAnalyticsDashboard';


const ResourceExchangePage = lazy(() => import('./components/resource-exchange/ResourceExchangePage'));
const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const SignUpPage = lazy(() => import('./pages/SignUp'));
const SSOCallback = lazy(() => import('./pages/SSOCallback'));
const Assistant = lazy(() => import('./pages/Assistant'));
const CounterJourney = lazy(() => import('./pages/CounterJourney'));
const NationalCivicDocumentHub = lazy(() => import('./pages/NationalCivicDocumentHub'));
const UpFloodRoutePlanner = lazy(() => import('./components/flood/UpFloodRoutePlanner'));
const ComplaintEvidenceOrganizerPage = lazy(() => import('./pages/ComplaintEvidenceOrganizerPage'));
const TextRouteDirectory = lazy(() => import('./components/flood/TextRouteDirectory'));
const UpFloodResponseBoard = lazy(() => import('./pages/UpFloodResponseBoard'));
const WaterBillVisualizerPage = lazy(() => import('./pages/WaterBillVisualizerPage'));
const ServiceDetails = lazy(() => import('./pages/ServiceDetails'));
const Acronyms = lazy(() => import('./pages/Acronyms'));
const Eligibility = lazy(() => import('./pages/Eligibility'));
const EligibilityExplanationTrailPage = lazy(() => import('./pages/EligibilityExplanationTrailPage'));
const EligibilityRulesCheckWorkspace = lazy(() => import('./pages/EligibilityRulesCheckWorkspace'));
const EligibilityPolicyStaffWorkspace = lazy(() => import('./pages/EligibilityPolicyStaffWorkspace'));
const TemporalPolicyWorkspace = lazy(() => import('./pages/TemporalPolicyWorkspace'));
const NearbyOffices = lazy(() => import('./pages/NearbyOffices'));
const AppointmentPrepChecklistPage = lazy(() => import('./pages/AppointmentPrepChecklistPage'));
const Track = lazy(() => import('./pages/Track'));
const DuplicateCaseDetectorWorkspace = lazy(() => import('./pages/DuplicateCaseDetectorWorkspace'));
const JurisdictionSearchWorkspace = lazy(() => import('./pages/JurisdictionSearchWorkspace'));
const ApplicationPreparationPacketWorkspace = lazy(() => import('./pages/ApplicationPreparationPacketWorkspace'));
const FeeReceiptDirectoryWorkspace = lazy(() => import('./pages/FeeReceiptDirectoryWorkspace'));
const DepartmentEscalationGuideWorkspace = lazy(() => import('./pages/DepartmentEscalationGuideWorkspace'));
const ComplaintAcknowledgementSlipWorkspace = lazy(() => import('./pages/ComplaintAcknowledgementSlipWorkspace'));
const GrievanceSlaPlannerWorkspace = lazy(() => import('./pages/GrievanceSlaPlannerWorkspace'));
const RtiCaseManagerWorkspace = lazy(() => import('./pages/RtiCaseManagerWorkspace'));
const RtiPreparationEnginePage = lazy(() => import('./pages/RtiPreparationEnginePage'));
const TenderWatchlistWorkspace = lazy(() => import('./pages/TenderWatchlistWorkspace'));
const WardWorksExplorerWorkspace = lazy(() => import('./pages/WardWorksExplorerWorkspace'));
const WardBoundaryLookupPage = lazy(() => import('./pages/WardBoundaryLookupPage'));
const ElectricalHazardReportingGuide = lazy(() => import('./pages/ElectricalHazardReportingGuide'));
const StructuredFeedbackWorkspace = lazy(() => import('./pages/StructuredFeedbackWorkspace'));
const OfflineDirectoryCacheWorkspace = lazy(() => import('./pages/OfflineDirectoryCacheWorkspace'));
const SubmissionReceiptsWorkspace = lazy(() => import('./pages/SubmissionReceiptsWorkspace'));
const InternationalDocumentCourierWorkspace = lazy(() => import('./pages/InternationalDocumentCourierWorkspace'));
const InternationalSupportHub = lazy(() => import('./pages/InternationalSupportHub'));
const ApplicationStatusAuditWorkspace = lazy(() => import('./pages/ApplicationStatusAuditWorkspace'));
const BulkEditPreviewWorkspace = lazy(() => import('./pages/BulkEditPreviewWorkspace'));
const ScheduledPublicationWorkspace = lazy(() => import('./pages/ScheduledPublicationWorkspace'));
const CatalogDuplicateReviewWorkspace = lazy(() => import('./pages/CatalogDuplicateReviewWorkspace'));
const ServiceArchiveRestoreWorkspace = lazy(() => import('./pages/ServiceArchiveRestoreWorkspace'));
const CatalogChangeReasonWorkspace = lazy(() => import('./pages/CatalogChangeReasonWorkspace'));
const ContentChangeSummaryWorkspace = lazy(() => import('./pages/ContentChangeSummaryWorkspace'));
const RoleScopedCatalogPermissionsWorkspace = lazy(() => import('./pages/RoleScopedCatalogPermissionsWorkspace'));
const StaleServiceReviewQueueWorkspace = lazy(() => import('./pages/StaleServiceReviewQueueWorkspace'));
const Saved = lazy(() => import('./pages/Saved'));
const Vault = lazy(() => import('./pages/Vault'));
const Profile = lazy(() => import('./pages/Profile'));
const OpenSource = lazy(() => import('./pages/OpenSource'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Admin = lazy(() => import('./pages/Admin'));
const CatalogBulkEditPage = lazy(() => import('./pages/CatalogBulkEditPage'));
const TenantAdministrationWorkspace = lazy(() => import('./pages/TenantAdministrationWorkspace'));
const SharedChecklistView = lazy(() => import('./pages/SharedChecklistView'));
const SharedDirectoryView = lazy(() => import('./pages/SharedDirectoryView'));
const PublicApplicationStatusView = lazy(() => import('./pages/PublicApplicationStatusView'));
const SharedProfileView = lazy(() => import('./pages/SharedProfileView'));
const EligibilityCompareWorkspacePage = lazy(() => import('./pages/EligibilityCompareWorkspacePage'));
const JurisdictionRequirementComparisonPage = lazy(() => import('./pages/JurisdictionRequirementComparisonPage'));
const ApplicationDeadlineRulesPage = lazy(() => import('./pages/ApplicationDeadlineRulesPage'));
const NotFound = lazy(() => import('./pages/NotFound'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const AadhaarGuidePage = lazy(() => import('./pages/AadhaarGuidePage'));
const AccommodationRequestGuidePage = lazy(() => import('./pages/AccommodationRequestGuidePage'));
const LearnRoutes = lazy(() => import('./learn/LearnRoutes'));
const PropertyTaxNoDuesGuidePage = lazy(() => import('./pages/PropertyTaxNoDuesGuidePage'));
const SmallBusinessLicencePage = lazy(() => import('./pages/SmallBusinessLicencePage'));
const TradeLicenceNocPlannerPage = lazy(() => import('./pages/TradeLicenceNocPlannerPage'));
const FireSafetyGuidePage = lazy(() => import('./pages/FireSafetyGuidePage'));
const ReliefDocumentReadinessPage = lazy(() => import('./pages/ReliefDocumentReadinessPage'));
const TreePermissionGuidePage = lazy(() => import('./pages/TreePermissionGuidePage'));
const DataPortabilityPage = lazy(() => import('./pages/DataPortabilityPage'));
const TransgenderCertificateWelfarePage = lazy(() => import('./pages/TransgenderCertificateWelfarePage'));
const CivicWorksBoard = lazy(() => import('./pages/CivicWorksBoard'));
const AccessibleOfficeDirectoryPage = lazy(() => import('./pages/AccessibleOfficeDirectoryPage'));
const SignageClarityReporterPage = lazy(() => import('./pages/SignageClarityReporterPage'));
const MicroVolunteerTaskBoard = lazy(() => import('./pages/MicroVolunteerTaskBoard'));
const TreeHealthInventory = lazy(() => import('./pages/TreeHealthInventory'));
const TreeHealthReportingWorkspace = lazy(() => import('./pages/TreeHealthReportingWorkspace'));
const CrematoriumDirectory = lazy(() => import('./pages/CrematoriumDirectory'));
const CremationBookingFeeAuditWorkspace = lazy(() => import('./pages/CremationBookingFeeAuditWorkspace'));
const FairPriceShopBoard = lazy(() => import('./pages/FairPriceShopBoard'));
const TenderReadinessWorkspace = lazy(() => import('./pages/TenderReadinessWorkspace'));
const ProcurementAccessibilityMonitorPage = lazy(() => import('./pages/ProcurementAccessibilityMonitorPage'));
const PublicWorksMilestoneTrackerPage = lazy(() => import('./pages/PublicWorksMilestoneTrackerPage'));
const CommunityFacilityDirectory = lazy(() => import('./pages/CommunityFacilityDirectory'));
const RoadSafetyDashboard = lazy(() => import('./pages/RoadSafetyDashboard'));
const RoadSignInspectionWorkspace = lazy(() => import('./pages/RoadSignInspectionWorkspace'));
const UpSchoolZoneSafetyAudit = lazy(() => import('./pages/UpSchoolZoneSafetyAudit'));
const LibraryDirectory = lazy(() => import('./pages/LibraryDirectory'));
const LibraryFacilityFeedbackPage = lazy(() => import('./pages/LibraryFacilityFeedbackPage'));
const PlainLanguageReviewPage = lazy(() => import('./pages/PlainLanguageReviewPage'));
const MultilingualGlossaryPage = lazy(() => import('./pages/MultilingualGlossaryPage'));
const CorrectionBannerWorkflowPage = lazy(() => import('./pages/CorrectionBannerWorkflowPage'));
const TransitConcessionsDirectory = lazy(() => import('./pages/TransitConcessionsDirectory'));
const FareRevisionExplainerPage = lazy(() => import('./pages/FareRevisionExplainerPage'));
const EarlyInterventionDirectoryPage = lazy(() => import('./pages/EarlyInterventionDirectoryPage'));
const ProductRecallAggregatorPage = lazy(() => import('./pages/ProductRecallAggregatorPage'));
const InclusiveEducationLocator = lazy(() => import('./pages/InclusiveEducationLocator'));
const UnclaimedPropertyGuidePage = lazy(() => import('./pages/UnclaimedPropertyGuidePage'));
const SchoolTransferEquivalenceGuide = lazy(() => import('./pages/SchoolTransferEquivalenceGuide'));
const ExamAccommodationPlannerPage = lazy(() => import('./pages/ExamAccommodationPlannerPage'));
const WomenDisabilitySupportDirectory = lazy(() => import('./pages/WomenDisabilitySupportDirectory'));
const DisabilityGrievanceNavigatorPage = lazy(() => import('./pages/DisabilityGrievanceNavigatorPage'));
const NiramayaHealthInsuranceGuide = lazy(() => import('./pages/NiramayaHealthInsuranceGuide'));
const PublicHealthEntitlementGuidePage = lazy(() => import('./pages/PublicHealthEntitlementGuidePage'));
const DisabilityTaxDeductionPage = lazy(() => import('./pages/DisabilityTaxDeductionPage'));
const WaterTankerTracker = lazy(() => import('./pages/WaterTankerTracker'));
const RoadworkNoticeboard = lazy(() => import('./pages/RoadworkNoticeboard'));
const WaterPointLocator = lazy(() => import('./pages/WaterPointLocator'));
const WaterStandpostRepairWorkspace = lazy(() => import('./pages/WaterStandpostRepairWorkspace'));
const SeniorCitizenPathwayPage = lazy(() => import('./pages/SeniorCitizenPathwayPage'));
const DocumentAuthenticityPage = lazy(() => import('./pages/DocumentAuthenticityPage'));
const WaterNoticesPage = lazy(() => import('./pages/WaterNoticesPage'));
const ScamTriagePage = lazy(() => import('./pages/ScamTriagePage'));
const HealthDirectoryPage = lazy(() => import('./pages/HealthDirectoryPage'));
const WasteCollectionPage = lazy(() => import('./pages/WasteCollectionPage'));
const BulkWastePickupPage = lazy(() => import('./pages/BulkWastePickupPage'));
const EwasteCollectionGuidePage = lazy(() => import('./pages/EwasteCollectionGuidePage'));
const ConstructionDebrisFinderPage = lazy(() => import('./pages/ConstructionDebrisFinderPage'));
const AlgorithmRegistryPage = lazy(() => import('./pages/AlgorithmRegistryPage'));
const ComplaintDraftsPage = lazy(() => import('./pages/ComplaintDraftsPage'));
const RecordsRequestTrackerPage = lazy(() => import('./pages/RecordsRequestTrackerPage'));
const AddressChangePlanner = lazy(() => import('./pages/AddressChangePlanner'));
const FloodPreparednessChecklistPage = lazy(() => import('./pages/FloodPreparednessChecklistPage'));
const PwdDisasterSupportPage = lazy(() => import('./pages/PwdDisasterSupportPage'));
const FormFieldExplainerAssistant = lazy(() => import('./pages/FormFieldExplainerAssistant'));
const FormFieldTranslationMemoryWorkspace = lazy(() => import('./pages/FormFieldTranslationMemoryWorkspace'));
const NoticeOrderExplainerWorkspace = lazy(() => import('./pages/NoticeOrderExplainerWorkspace'));
const CaregiverChecklistWorkspace = lazy(() => import('./pages/CaregiverChecklistWorkspace'));
const CaregiverBenefitsDirectory = lazy(() => import('./pages/CaregiverBenefitsDirectory'));
const SamarthNavigatorPage = lazy(() => import('./pages/SamarthNavigatorPage'));
const SeniorProxyAssistanceWorkspace = lazy(() => import('./pages/SeniorProxyAssistanceWorkspace'));
const MgnregaEvidenceWorkspace = lazy(() => import('./pages/MgnregaEvidenceWorkspace'));
const GuidedChecklistBuilderPage = lazy(() => import('./pages/GuidedChecklistBuilderPage'));
const PmKisanExceptionGuideWorkspace = lazy(() => import('./pages/PmKisanExceptionGuideWorkspace'));
const SchemeRenewalCalendarWorkspace = lazy(() => import('./pages/SchemeRenewalCalendarWorkspace'));
const LanguageCoveragePage = lazy(() => import('./pages/LanguageCoveragePage'));
const ServiceAvailabilityStatusPage = lazy(() => import('./pages/ServiceAvailabilityStatusPage'));
const DraftRetentionCleanupWorkspace = lazy(() => import('./pages/DraftRetentionCleanupWorkspace'));
const ServiceCatalogExportWorkspace = lazy(() => import('./pages/ServiceCatalogExportWorkspace'));
const StaleDataAlertsWorkspace = lazy(() => import('./pages/StaleDataAlertsWorkspace'));
const AdminSourceCitationCheckerWorkspace = lazy(() => import('./pages/AdminSourceCitationCheckerWorkspace'));
const OverdueGrievanceRemindersWorkspace = lazy(() => import('./pages/OverdueGrievanceRemindersWorkspace'));
const ResolutionFeedbackWorkspace = lazy(() => import('./pages/ResolutionFeedbackWorkspace'));
const ServiceNextStepGuideWorkspace = lazy(() => import('./pages/ServiceNextStepGuideWorkspace'));
const RecommendationFeedbackLoopWorkspace = lazy(() => import('./pages/RecommendationFeedbackLoopWorkspace'));
const SearchResultExplanationsWorkspace = lazy(() => import('./pages/SearchResultExplanationsWorkspace'));
const PerformanceBudgetWorkspace = lazy(() => import('./pages/PerformanceBudgetWorkspace'));
const PrivacySafeAnalyticsWorkspace = lazy(() => import('./pages/PrivacySafeAnalyticsWorkspace'));
const ContributorVerificationGuideWorkspace = lazy(() => import('./pages/ContributorVerificationGuideWorkspace'));
const CatalogCompletenessWorkspace = lazy(() => import('./pages/CatalogCompletenessWorkspace'));
const OfficialUrlValidatorWorkspace = lazy(() => import('./pages/OfficialUrlValidatorWorkspace'));
const RentalTransitionWorkspace = lazy(() => import('./pages/RentalTransitionWorkspace'));
const CitizenDraftSyncWorkspace = lazy(() => import('./pages/CitizenDraftSyncWorkspace'));
const CivicDataApi = lazy(() => import('./pages/CivicDataApi'));
const SyntheticDatasetWorkspace = lazy(() => import('./pages/SyntheticDatasetWorkspace'));
const CounterDemandForecastingWorkspace = lazy(() => import('./pages/CounterDemandForecastingWorkspace'));
const GrievanceSlaForecastingWorkspace = lazy(() => import('./pages/GrievanceSlaForecastingWorkspace'));
const WardBudgetWorkspace = lazy(() => import('./pages/WardBudgetWorkspace'));
const LineageExplorerWorkspace = lazy(() => import('./pages/LineageExplorerWorkspace'));
const CivicSurveyWorkspace = lazy(() => import('./pages/CivicSurveyWorkspace'));
const UpJanSunwaiWorkspace = lazy(() => import('./pages/UpJanSunwaiWorkspace'));
const PublicHearingObjectionHubPage = lazy(() => import('./pages/PublicHearingObjectionHubPage'));
const EnvironmentalConsultationBuilderPage = lazy(() => import('./pages/EnvironmentalConsultationBuilderPage'));
const UpHeatwaveReliefMap = lazy(() => import('./pages/UpHeatwaveReliefMap'));
const HeatwaveActionDashboardPage = lazy(() => import('./pages/HeatwaveActionDashboardPage'));
const ComparisonWorkspace = lazy(() => import('./pages/ComparisonWorkspace'));
const OfficeComparisonDetail = lazy(() => import('./pages/OfficeComparisonDetail'));
const OfficeVerificationCampaignWorkspace = lazy(() => import('./pages/OfficeVerificationCampaignWorkspace'));
const PublicToiletDirectory = lazy(() => import('./pages/PublicToiletDirectory'));
const PublicToiletReporterWorkspace = lazy(() => import('./pages/PublicToiletReporterWorkspace'));
const AccessibleRouteBarrierWorkspace = lazy(() => import('./pages/AccessibleRouteBarrierWorkspace'));
const AccessibilityRouteBuilderPage = lazy(() => import('./pages/AccessibilityRouteBuilderPage'));
const BenchRestPointInventoryWorkspace = lazy(() => import('./pages/BenchRestPointInventoryWorkspace'));
const StreetlightOutageWorkspace = lazy(() => import('./pages/StreetlightOutageWorkspace'));
const StreetlightOutageReportingWorkspace = lazy(() => import('./pages/StreetlightOutageReportingWorkspace'));
const ReliefOperationsWorkspace = lazy(() => import('./pages/ReliefOperationsWorkspace'));
const DisasterReliefBoardWorkspace = lazy(() => import('./pages/DisasterReliefBoardWorkspace'));
const FloodDepthReportingWorkspace = lazy(() => import('./pages/FloodDepthReportingWorkspace'));
const GhgInventoryWorkspace = lazy(() => import('./pages/GhgInventoryWorkspace'));
const OfflineEmergencyCardWorkspace = lazy(() => import('./pages/OfflineEmergencyCardWorkspace'));
const PublicContactDirectoryPage = lazy(() => import('./pages/PublicContactDirectoryPage'));
const WaterQualityRegister = lazy(() => import('./pages/WaterQualityRegister'));
const PublicProjectsWorkspace = lazy(() => import('./pages/PublicProjectsWorkspace'));
const WardIssueHeatmapWorkspace = lazy(() => import('./pages/WardIssueHeatmapWorkspace'));
const ContinuityPlannerWorkspace = lazy(() => import('./pages/ContinuityPlannerWorkspace'));
const SeniorCitizenTribunalWorkspace = lazy(() => import('./pages/SeniorCitizenTribunalWorkspace'));
const ReraDisputeWorkspace = lazy(() => import('./pages/ReraDisputeWorkspace'));
const StrayAnimalAbcWorkspace = lazy(() => import('./pages/StrayAnimalAbcWorkspace'));
const AnimalCarcassRemovalWorkspace = lazy(() => import('./pages/AnimalCarcassRemovalWorkspace'));
const NoisePollutionWorkspace = lazy(() => import('./pages/NoisePollutionWorkspace'));
const SolidWasteAuditWorkspace = lazy(() => import('./pages/SolidWasteAuditWorkspace'));
const RoutePlanningWorkspace = lazy(() => import('./pages/RoutePlanningWorkspace'));
const OpenContractingWorkspace = lazy(() => import('./pages/OpenContractingWorkspace'));
const ClinicalEstablishmentWorkspace = lazy(() => import('./pages/ClinicalEstablishmentWorkspace'));
const ElectricityConsumerWorkspace = lazy(() => import('./pages/ElectricityConsumerWorkspace'));
const CatalogueVisualQaWorkspace = lazy(() => import('./pages/CatalogueVisualQaWorkspace'));
const StreetVendorWorkspace = lazy(() => import('./pages/StreetVendorWorkspace'));
const StreetVendorSimulatorPage = lazy(() => import('./pages/StreetVendorSimulatorPage'));
const DarkPatternsWorkspace = lazy(() => import('./pages/DarkPatternsWorkspace'));
const AccessibilityAuditWorkspace = lazy(() => import('./pages/AccessibilityAuditWorkspace'));
const AccessibilityComplaintTrackerWorkspace = lazy(() => import('./pages/AccessibilityComplaintTrackerWorkspace'));
const CivicCaptionQuestPage = lazy(() => import('./pages/CivicCaptionQuestPage'));
const DisabilityBenefitSimulatorPage = lazy(() => import('./pages/DisabilityBenefitSimulatorPage'));
const AccessibilityConformanceTrackerPage = lazy(() => import('./pages/AccessibilityConformanceTrackerPage'));
const LegalSourceReviewWorkspace = lazy(() => import('./pages/LegalSourceReviewWorkspace'));
const PublicDataVizChallengePage = lazy(() => import('./pages/PublicDataVizChallengePage'));
const RtiRequestDesignStudioPage = lazy(() => import('./pages/RtiRequestDesignStudioPage'));
const LegalServicesAuthorityPage = lazy(() => import('./pages/LegalServicesAuthorityPage'));
const CivicContributionPipelineWorkspace = lazy(() => import('./pages/CivicContributionPipelineWorkspace'));
const RteAdmissionWorkspace = lazy(() => import('./pages/RteAdmissionWorkspace'));
const EvidenceDossierWorkspace = lazy(() => import('./pages/EvidenceDossierWorkspace'));
const ChangeFeedPage = lazy(() => import('./pages/ChangeFeedPage'));
const NfsaRationWorkspace = lazy(() => import('./pages/NfsaRationWorkspace'));
const PortalChangeMonitorWorkspace = lazy(() => import('./pages/PortalChangeMonitorWorkspace'));
const FeeEvidenceAssistant = lazy(() => import('./pages/FeeEvidenceAssistant'));
const JurisdictionHandoffWorkspace = lazy(() => import('./pages/JurisdictionHandoffWorkspace'));
const AgentSandboxWorkspace = lazy(() => import('./pages/AgentSandboxWorkspace'));
const KnowledgeGraphQueryWorkspace = lazy(() => import('./pages/KnowledgeGraphQueryWorkspace'));
const PolicySimulationWorkspace = lazy(() => import('./pages/PolicySimulationWorkspace'));
const ChaosResilienceWorkspace = lazy(() => import('./pages/ChaosResilienceWorkspace'));
const ComplaintQualityCoachWorkspace = lazy(() => import('./pages/ComplaintQualityCoachWorkspace'));
const ServiceChangeSandboxWorkspace = lazy(() => import('./pages/ServiceChangeSandboxWorkspace'));
const PrivacySafeServiceFeedbackPage = lazy(() => import('./pages/PrivacySafeServiceFeedbackPage'));
const DocumentChecklistPrintView = lazy(() => import('./pages/DocumentChecklistPrintView'));
const BiharBalikaProtsahanPage = lazy(() => import('./pages/BiharBalikaProtsahanPage'));
const WbKanyashreePathwaysPage = lazy(() => import('./pages/WbKanyashreePathwaysPage'));
const MpBirthCorrectionGuidePage = lazy(() => import('./pages/MpBirthCorrectionGuidePage'));
const WeighbridgeMeasurementGuidePage = lazy(() => import('./pages/WeighbridgeMeasurementGuidePage'));
const CivicTechIntegrationSandboxWorkspace = lazy(() => import('./pages/CivicTechIntegrationSandboxWorkspace'));
const DigitalEvidenceLockerWorkspace = lazy(() => import('./pages/DigitalEvidenceLockerWorkspace'));
const RedactedSharingRoomWorkspace = lazy(() => import('./pages/RedactedSharingRoomWorkspace'));
const CaseCollaborationWorkspace = lazy(() => import('./components/caseCollaboration/CaseCollaborationWorkspace'));
const JourneyBenchmarkPage = lazy(() => import('./pages/JourneyBenchmarkPage'));
const Services = lazy(() => import('./pages/Services'));
const ApplicationStatusGuidePage = lazy(() => import('./pages/ApplicationStatusGuidePage'));
const SearchQueryRecoveryWorkspace = lazy(() => import('./pages/SearchQueryRecoveryWorkspace'));
const ExplainableServiceRankerWorkspace = lazy(() => import('./pages/ExplainableServiceRankerWorkspace'));
const AbuseDashboardPage = lazy(() => import('./components/abuse-control-plane/AbuseDashboard'));
const CostCarbonGovernorWorkspacePage = lazy(() => import('./pages/CostCarbonGovernorWorkspace'));
const TrafficChallanWorkspace = lazy(() => import('./pages/TrafficChallanWorkspace'));
const FoodSafetyWorkspace = lazy(() => import('./pages/FoodSafetyWorkspace'));
const WorkflowCompletionAnalyticsWorkspace = lazy(() => import('./pages/WorkflowCompletionAnalyticsWorkspace'));
const ContactVerificationCampaignWorkspace = lazy(() => import('./pages/ContactVerificationCampaignWorkspace'));
const PublicNoticeArchiveWorkspace = lazy(() => import('./pages/PublicNoticeArchiveWorkspace'));
const UtilityOutageAssistanceWorkspace = lazy(() => import('./pages/UtilityOutageAssistanceWorkspace'));
const SignalOutageReportWorkspace = lazy(() => import('./pages/SignalOutageReportWorkspace'));
const AccessibilityAccommodationDirectoryWorkspace = lazy(() => import('./pages/AccessibilityAccommodationDirectoryWorkspace'));
const OfficeClosureCalendarPage = lazy(() => import('./pages/OfficeClosureCalendarPage'));
const CounterAppointmentWorkspace = lazy(() => import('./pages/CounterAppointmentWorkspace'));
const OfficeServiceHoursWorkspace = lazy(() => import('./pages/OfficeServiceHoursWorkspace'));
const OfficeQueueObservatoryWorkspace = lazy(() => import('./pages/OfficeQueueObservatoryWorkspace'));
const QueueTokenFairnessFeedbackPage = lazy(() => import('./pages/QueueTokenFairnessFeedbackPage'));
const TransportLostAndFoundWorkspace = lazy(() => import('./pages/TransportLostAndFoundWorkspace'));
const BusStopAccessibilityAuditWorkspace = lazy(() => import('./pages/BusStopAccessibilityAuditWorkspace'));
const BusStopAmenityDefectWorkspace = lazy(() => import('./pages/BusStopAmenityDefectWorkspace'));
const BusContractPerformancePortal = lazy(() => import('./pages/BusContractPerformancePortal'));
const BuildingAccessibilityAuditWorkspace = lazy(() => import('./pages/BuildingAccessibilityAuditWorkspace'));
const WasteCollectionReliabilityWorkspace = lazy(() => import('./pages/WasteCollectionReliabilityWorkspace'));
const IllegalDumpingHotspotWorkspace = lazy(() => import('./pages/IllegalDumpingHotspotWorkspace'));
const WaterMeterDisputeWorkspace = lazy(() => import('./pages/WaterMeterDisputeWorkspace'));
const PropertyTaxObjectionWorkspace = lazy(() => import('./pages/PropertyTaxObjectionWorkspace'));
const PropertyTaxReassessmentPlannerPage = lazy(() => import('./pages/PropertyTaxReassessmentPlannerPage'));
const VoterRollAssistantWorkspace = lazy(() => import('./pages/VoterRollAssistantWorkspace'));
const BirthDeathCorrectionWorkspace = lazy(() => import('./pages/BirthDeathCorrectionWorkspace'));
const PensionLifeCertificateWorkspace = lazy(() => import('./pages/PensionLifeCertificateWorkspace'));
const CertificateReadinessWorkspace = lazy(() => import('./pages/CertificateReadinessWorkspace'));
const FormOcrReviewWorkspace = lazy(() => import('./pages/FormOcrReviewWorkspace'));
const UdidJourneyNavigatorWorkspace = lazy(() => import('./pages/UdidJourneyNavigatorWorkspace'));
const ScholarshipDelayTrackerWorkspace = lazy(() => import('./pages/ScholarshipDelayTrackerWorkspace'));
const ScholarshipReconciliationWorkspace = lazy(() => import('./pages/ScholarshipReconciliationWorkspace'));
const RetentionVerificationPage = lazy(() => import('./pages/RetentionVerificationPage'));
const PolicyEngineWorkspacePage = lazy(() => import('./pages/PolicyEngineWorkspace'));
const ContractTestMarketplaceWorkspacePage = lazy(() => import('./pages/ContractTestMarketplaceWorkspace'));
const FreshnessPredictionWorkspacePage = lazy(() => import('./pages/FreshnessPredictionWorkspace'));
const RbiOmbudsmanWorkspace = lazy(() => import('./pages/RbiOmbudsmanWorkspace'));
const RecommendationExperimentationWorkspacePage = lazy(() => import('./pages/RecommendationExperimentationWorkspace'));
const CommunityEnergySimulatorPage = lazy(() => import('./pages/CommunityEnergySimulatorPage'));
const PublicHearingRoleplayStudioPage = lazy(() => import('./pages/PublicHearingRoleplayStudioPage'));

const WaterCommonsSimulatorPage = lazy(() => import('./pages/WaterCommonsSimulatorPage'));

const CyberSafetyEscapeRoomPage = lazy(() => import('./pages/CyberSafetyEscapeRoomPage'));
const OutbreakInfoSimulatorPage = lazy(() => import('./pages/OutbreakInfoSimulatorPage'));
const ForestCommonsGamePage = lazy(() => import('./pages/ForestCommonsGamePage'));
const PublicTransitRescuePage = lazy(() => import('./pages/PublicTransitRescuePage'));

const MunicipalContractMonitorPage = lazy(() => import('./pages/MunicipalContractMonitorPage'));
const CivicLanguageDecoderPage = lazy(() => import('./pages/CivicLanguageDecoderPage'));
const SiteDiaryInvestigatorPage = lazy(() => import('./pages/SiteDiaryInvestigatorPage'));
const SafeMigrationGamePage = lazy(() => import('./pages/SafeMigrationGamePage'));
const LabourRightsScenarioPage = lazy(() => import('./pages/LabourRightsScenarioPage'));
const CivicWorkflowDigitalTwinWorkspace = lazy(() => import('./pages/CivicWorkflowDigitalTwinWorkspace'));
const RecommendationFairnessAuditWorkspace = lazy(() => import('./pages/RecommendationFairnessAuditWorkspace'));
const AiHallucinationReportWorkspace = lazy(() => import('./pages/AiHallucinationReportWorkspace'));
const AgentMemoryScopeWorkspace = lazy(() => import('./pages/AgentMemoryScopeWorkspace'));
const AgentApprovalInboxWorkspace = lazy(() => import('./pages/AgentApprovalInboxWorkspace'));
const GrievanceDepartmentRoutingWorkspace = lazy(() => import('./pages/GrievanceDepartmentRoutingWorkspace'));
const GrievanceCompletenessCoachWorkspace = lazy(() => import('./pages/GrievanceCompletenessCoachWorkspace'));
const CivicIssueCategoryGuidePage = lazy(() => import('./pages/CivicIssueCategoryGuidePage'));
const AccessibilityBarrierSlaDashboard = lazy(() => import('./pages/AccessibilityBarrierSlaDashboard'));
const WaterbodyRestorationWorkspace = lazy(() => import('./pages/WaterbodyRestorationWorkspace'));
const TreePlantationSurvivalWorkspace = lazy(() => import('./pages/TreePlantationSurvivalWorkspace'));
const ParkMaintenanceScheduleWorkspace = lazy(() => import('./pages/ParkMaintenanceScheduleWorkspace'));
const ParkEquipmentRepairBoard = lazy(() => import('./pages/ParkEquipmentRepairBoard'));
const ComplaintStatusTimelineWorkspace = lazy(() => import('./pages/ComplaintStatusTimelineWorkspace'));
const AttachmentSafeUploadWorkspace = lazy(() => import('./pages/AttachmentSafeUploadWorkspace'));
const LibraryResourceDirectoryWorkspace = lazy(() => import('./pages/LibraryResourceDirectoryWorkspace'));
const AnganwadiCalendarWorkspace = lazy(() => import('./pages/AnganwadiCalendarWorkspace'));
const DocumentExpiryCalendarPage = lazy(() => import('./pages/DocumentExpiryCalendarPage'));
const SchoolDefectRegisterWorkspace = lazy(() => import('./pages/SchoolDefectRegisterWorkspace'));
const SchoolAuditQuestPage = lazy(() => import('./pages/SchoolAuditQuestPage'));
const ComplaintTriageWorkspace = lazy(() => import('./pages/ComplaintTriageWorkspace'));
const DocumentVerificationWorkspace = lazy(() => import('./pages/DocumentVerificationWorkspace'));
const DocumentIssuerWorkspace = lazy(() => import('./pages/DocumentIssuerWorkspace'));
const DuplicateGrievanceWorkspace = lazy(() => import('./pages/DuplicateGrievanceWorkspace'));
const PublicAssetDamageWorkspace = lazy(() => import('./pages/PublicAssetDamageWorkspace'));
const ToiletInspectionWorkspace = lazy(() => import('./pages/ToiletInspectionWorkspace'));
const HandwrittenIntakeWorkspace = lazy(() => import('./pages/HandwrittenIntakeWorkspace'));
const LandMutationCasePlannerPage = lazy(() => import('./pages/LandMutationCasePlannerPage'));
const MigrantWelfarePortabilityPage = lazy(() => import('./pages/MigrantWelfarePortabilityPage'));
const GigWorkerJourneyPage = lazy(() => import('./pages/GigWorkerJourneyPage'));
const BocwBenefitReconciliationPage = lazy(() => import('./pages/BocwBenefitReconciliationPage'));
const ForestRightsWorkspacePage = lazy(() => import('./pages/ForestRightsWorkspacePage'));
const InternationalServicesAccessPage = lazy(() => import('./pages/InternationalServicesAccessPage'));
const OverseasRuleVerificationPage = lazy(() => import('./pages/OverseasRuleVerificationPage'));

const ServicesFallback = () => (
  <div className="section">
    <div className="container">
      <ServiceCardSkeletonGrid />
    </div>
  </div>
);

function AppRoot() {
  return (
    <ThemeProvider>
      <AccessibilityProvider>
        <ToastProvider>
          <AuthProvider>
            <LanguageProvider>
              <NetworkProvider>
                <ConfirmationDialogProvider>
                  <div className="app-layout" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '100vw', overflowX: 'clip' }}>
                    <OfflineBanner />
                    <SkipToContent />
                    <Navbar />

                    <main id="main-content" style={{ flex: 1, minWidth: 0, width: '100%' }} tabIndex="-1">
                      <RouteErrorBoundary>

                        <Suspense fallback={<div className="section" role="status" aria-live="polite"><div className="container">Loading page…</div></div>}>
                          <Routes>
                            <Route path="/" element={<Home />} />
                            <Route path="/login/*" element={<Login />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/signup/*" element={<SignUpPage />} />
                            <Route path="/signup" element={<SignUpPage />} />
                            <Route path="/sso-callback" element={<SSOCallback />} />
                            <Route path="/signup/sso-callback" element={<SSOCallback />} />
                            <Route path="/verify-email" element={<VerifyEmail />} />
                            <Route path="/assistant" element={<Assistant />} />
                            <Route path="/services" element={<Suspense fallback={<ServicesFallback />}><Services /></Suspense>} />
                            <Route path="/search-recovery" element={<SearchQueryRecoveryWorkspace />} />
                            <Route path="/query-understanding" element={<SearchQueryRecoveryWorkspace />} />
                            <Route path="/service-ranker" element={<ExplainableServiceRankerWorkspace />} />
                            <Route path="/explainable-recommendations" element={<ExplainableServiceRankerWorkspace />} />
                            <Route path="/services/aadhaar-guide" element={<AadhaarGuidePage />} />
                            <Route path="/aadhaar-guide" element={<AadhaarGuidePage />} />

                            <Route path="/national-civic-document-hub" element={<NationalCivicDocumentHub />} />
                            <Route path="/national-civic-document-hub/" element={<NationalCivicDocumentHub />} />

                            <Route path="/services/property-tax-no-dues" element={<PropertyTaxNoDuesGuidePage />} />
                            <Route path="/property-tax-no-dues" element={<PropertyTaxNoDuesGuidePage />} />

                            <Route path="/complaint-drafts" element={
                                <ProtectedRoute>
                                    <ComplaintDraftsPage />
                                </ProtectedRoute>
                            } />
                            <Route path="/wallet" element={
                                <ProtectedRoute>
                                    <CitizenDataWallet />
                                </ProtectedRoute>
                            } />
                            <Route path="/data-wallet" element={
                                <ProtectedRoute>
                                    <CitizenDataWallet />
                                </ProtectedRoute>
                            } />
                            <Route path="/services/business-licence-checklist" element={<SmallBusinessLicencePage />} />
                            <Route path="/business-licence-checklist" element={<SmallBusinessLicencePage />} />
                            <Route path="/services/trade-licence-noc-planner" element={<TradeLicenceNocPlannerPage />} />
                            <Route path="/trade-licence-noc-planner" element={<TradeLicenceNocPlannerPage />} />
                            <Route path="/services/fire-noc-guide" element={<FireSafetyGuidePage />} />
                            <Route path="/fire-noc-guide" element={<FireSafetyGuidePage />} />
                            <Route path="/services/transgender-certificate-welcome" element={<TransgenderCertificateWelfarePage />} />
                            <Route path="/transgender-certificate-welcome" element={<TransgenderCertificateWelfarePage />} />
                            <Route path="/services/transgender-certificate-welfare" element={<TransgenderCertificateWelfarePage />} />
                            <Route path="/transgender-certificate-welfare" element={<TransgenderCertificateWelfarePage />} />
                            <Route path="/services/tree-permission-guide" element={<TreePermissionGuidePage />} />
                            <Route path="/bihar-balika-protsahan" element={<BiharBalikaProtsahanPage />} />
                            <Route path="/bihar-intermediate-protsahan" element={<BiharBalikaProtsahanPage />} />
                            <Route path="/west-bengal-kanyashree" element={<WbKanyashreePathwaysPage />} />
                            <Route path="/kanyashree-pathways" element={<WbKanyashreePathwaysPage />} />
                            <Route path="/madhya-pradesh-birth-correction" element={<MpBirthCorrectionGuidePage />} />
                            <Route path="/mp-birth-correction" element={<MpBirthCorrectionGuidePage />} />
                            <Route path="/weighbridge-measurement-guide" element={<WeighbridgeMeasurementGuidePage />} />
                            <Route path="/market-measurement-complaint-guide" element={<WeighbridgeMeasurementGuidePage />} />
                            <Route path="/tree-permission-guide" element={<TreePermissionGuidePage />} />
                            <Route path="/services/ward-issue-heatmap" element={<WardIssueHeatmapWorkspace />} />
                            <Route path="/ward-issue-heatmap" element={<WardIssueHeatmapWorkspace />} />
                            <Route path="/civic-issue-heatmap" element={<WardIssueHeatmapWorkspace />} />
                            <Route path="/services/catalogue-visual-qa" element={<CatalogueVisualQaWorkspace />} />
                            <Route path="/catalogue-visual-qa" element={<CatalogueVisualQaWorkspace />} />
                            <Route path="/visual-qa" element={<CatalogueVisualQaWorkspace />} />
                            <Route path="/services/jurisdiction-handoff" element={<JurisdictionHandoffWorkspace />} />
                            <Route path="/jurisdiction-handoff" element={<JurisdictionHandoffWorkspace />} />
                            <Route path="/services/:id/jurisdiction-map" element={<JurisdictionHandoffWorkspace />} />
                            <Route path="/jurisdiction-map" element={<JurisdictionHandoffWorkspace />} />

                            {/* Secure agent sandbox for untrusted civic document processing */}
                            <Route path="/agent-sandbox" element={<AgentSandboxWorkspace />} />
                            {/* Civic-tech integration sandbox (#1916) */}
                            <Route path="/civic-tech-sandbox" element={<CivicTechIntegrationSandboxWorkspace />} />
                            <Route path="/integration-sandbox" element={<CivicTechIntegrationSandboxWorkspace />} />

                            {/* Public service journey benchmark and open evaluation dataset */}
                            <Route path="/journey-benchmark" element={<JourneyBenchmarkPage />} />
                            <Route path="/checklist-builder" element={<GuidedChecklistBuilderPage />} />
                            <Route path="/service-feedback" element={<PrivacySafeServiceFeedbackPage />} />
                            <Route path="/services/:id/feedback" element={<PrivacySafeServiceFeedbackPage />} />
                            <Route path="/checklist-print" element={<DocumentChecklistPrintView />} />
                            <Route path="/services/:id/checklist-print" element={<DocumentChecklistPrintView />} />
                            <Route path="/benchmark" element={<JourneyBenchmarkPage />} />
                            <Route path="/knowledge-graph" element={<KnowledgeGraphQueryWorkspace />} />
                            <Route path="/knowledge-graph-query" element={<KnowledgeGraphQueryWorkspace />} />
                            <Route path="/services/change-feed" element={<ChangeFeedPage />} />
                            <Route path="/change-feed" element={<ChangeFeedPage />} />
                            <Route path="/correction-banners" element={<CorrectionBannerWorkflowPage />} />
                            <Route path="/portal-monitor" element={<PortalChangeMonitorWorkspace />} />
                            <Route path="/broken-link-monitor" element={<PortalChangeMonitorWorkspace />} />
                            <Route path="/services/ward-budget-proposal" element={<WardBudgetWorkspace />} />
                            <Route path="/ward-budget" element={<WardBudgetWorkspace />} />
                            <Route path="/ward-budget/:id" element={<WardBudgetWorkspace />} />
                            <Route path="/digital-twin" element={<CivicWorkflowDigitalTwinWorkspace />} />
                            <Route path="/eligibility-compare" element={<EligibilityCompareWorkspacePage />} />
                            <Route path="/compare-jurisdictions" element={<JurisdictionRequirementComparisonPage />} />
                            <Route path="/jurisdiction-comparison" element={<JurisdictionRequirementComparisonPage />} />
                            <Route path="/admin/digital-twin" element={<CivicWorkflowDigitalTwinWorkspace />} />
                            <Route path="/services/:id" element={<ServiceDetails />} />
                            <Route path="/acronyms" element={<Acronyms />} />
                            <Route path="/accommodation-request" element={<AccommodationRequestGuidePage />} />
                            <Route path="/learn/*" element={<LearnRoutes />} />
                            <Route path="/application-status-guide" element={<ApplicationStatusGuidePage />} />
                            <Route path="/relief-readiness" element={<ReliefDocumentReadinessPage />} />
                            <Route path="/eligibility" element={<Eligibility />} />
                            <Route path="/eligibility/explanation-trail" element={<EligibilityExplanationTrailPage />} />
                            <Route path="/eligibility/rules-check" element={<EligibilityRulesCheckWorkspace />} />
                            <Route path="/eligibility/policy-workspace" element={<EligibilityPolicyStaffWorkspace />} />
                            <Route path="/temporal-policy" element={<TemporalPolicyWorkspace />} />
                            <Route path="/policy-timeline" element={<TemporalPolicyWorkspace />} />
                            <Route path="/nearby" element={<NearbyOffices />} />
                            <Route path="/nearby-offices" element={<NearbyOffices />} />
                            <Route path="/plain-language-review" element={<PlainLanguageReviewPage />} />
                            <Route path="/comparison" element={<ComparisonWorkspace />} />
                            <Route path="/office/:officeId" element={<OfficeComparisonDetail />} />
                            <Route path="/office-verification-campaigns" element={<OfficeVerificationCampaignWorkspace />} />
                            <Route path="/office-campaigns" element={<OfficeVerificationCampaignWorkspace />} />
                            <Route path="/crematorium-directory" element={<CrematoriumDirectory />} />
                            <Route path="/crematoriums" element={<CrematoriumDirectory />} />
                            <Route path="/cremation-booking-fee-audit" element={<CremationBookingFeeAuditWorkspace />} />
                            <Route path="/services/cremation-booking-fee-audit" element={<CremationBookingFeeAuditWorkspace />} />
                            <Route path="/pds-shops" element={<FairPriceShopBoard />} />
                            <Route path="/fair-price-shops" element={<FairPriceShopBoard />} />
                            <Route path="/tenders" element={<TenderReadinessWorkspace />} />
                            <Route path="/tender-readiness" element={<TenderReadinessWorkspace />} />
                            <Route path="/procurement-monitor" element={<ProcurementAccessibilityMonitorPage />} />
                            <Route path="/tender-accessibility-monitor" element={<ProcurementAccessibilityMonitorPage />} />
                            <Route path="/public-works-tracker" element={<PublicWorksMilestoneTrackerPage />} />
                            <Route path="/tender-milestone-tracker" element={<PublicWorksMilestoneTrackerPage />} />
                            <Route path="/open-contracting" element={<OpenContractingWorkspace />} />
                            <Route path="/procurement-analytics" element={<OpenContractingWorkspace />} />
                            <Route path="/open-contracting/:id" element={<OpenContractingWorkspace />} />
                            <Route path="/municipal-contract-monitor" element={<MunicipalContractMonitorPage />} />
                            <Route path="/contract-monitor" element={<MunicipalContractMonitorPage />} />
                            <Route path="/contract-anomaly-simulator" element={<MunicipalContractMonitorPage />} />
                            <Route path="/community-facilities" element={<CommunityFacilityDirectory />} />
                            <Route path="/senior-pathway" element={<SeniorCitizenPathwayPage />} />
                            <Route path="/document-authenticity" element={<DocumentAuthenticityPage />} />
                            <Route path="/water-notices" element={<WaterNoticesPage />} />
                            <Route path="/scam-reports" element={<ScamTriagePage />} />
                            <Route path="/health-services" element={<HealthDirectoryPage />} />
                            <Route path="/waste-collection" element={<WasteCollectionPage />} />
                            <Route path="/bulk-waste-pickup" element={<BulkWastePickupPage />} />
                            <Route path="/services/bulk-waste-pickup" element={<BulkWastePickupPage />} />
                            <Route path="/ewaste-collection" element={<EwasteCollectionGuidePage />} />
                            <Route path="/construction-debris" element={<ConstructionDebrisFinderPage />} />
                            <Route path="/cd-waste-finder" element={<ConstructionDebrisFinderPage />} />
                            <Route path="/algorithm-registry" element={<AlgorithmRegistryPage />} />
                            <Route path="/records-requests" element={<RecordsRequestTrackerPage />} />
                            <Route path="/glossary" element={<MultilingualGlossaryPage />} />
                            <Route path="/data-portability" element={<DataPortabilityPage />} />
                            <Route path="/facility-directory" element={<CommunityFacilityDirectory />} />
                            <Route path="/neighbourhood-resource-exchange" element={<ResourceExchangePage />} />
                            <Route path="/water-tanker" element={<WaterTankerTracker />} />
                            <Route path="/water-tankers" element={<WaterTankerTracker />} />
                            <Route path="/roadworks" element={<RoadworkNoticeboard />} />
                            <Route path="/water-points" element={<WaterPointLocator />} />
                            <Route path="/water-standpost-repair" element={<WaterStandpostRepairWorkspace />} />
                            <Route path="/standpost-repair" element={<WaterStandpostRepairWorkspace />} />
                            <Route path="/complaint-evidence" element={<ComplaintEvidenceOrganizerPage />} />

                            <Route path="/flood-planner" element={<UpFloodRoutePlanner />} />
                            <Route path="/flood-checklist" element={<FloodPreparednessChecklistPage />} />
                            <Route path="/flood-directory" element={<TextRouteDirectory />} />
                            <Route path="/flood-board" element={<UpFloodResponseBoard />} />
                            <Route path="/up-floods" element={<UpFloodResponseBoard />} />
                            <Route path="/waterlogging" element={<UpFloodResponseBoard />} />

                            {/* Counter journey simulator — public catalogue, evaluable for any citizen */}
                            <Route path="/counter-journey" element={<CounterJourney />} />

                            {/* Focus on one service's counter journey */}
                            <Route path="/services/:serviceId/counter-journey" element={<CounterJourney />} />

                            {/* Agent-based civic policy scenario simulator */}
                            <Route path="/policy-simulation" element={<PolicySimulationWorkspace />} />
                            <Route path="/services/:serviceId/policy-simulation" element={<PolicySimulationWorkspace />} />
                            <Route path="/chaos-engineering" element={<ChaosResilienceWorkspace />} />
                            <Route path="/resilience" element={<ChaosResilienceWorkspace />} />

                            {/* Agentic Civic Complaint Quality and Completeness Coach (#1190) */}
                            <Route path="/complaint-coach" element={<ComplaintQualityCoachWorkspace />} />
                            <Route path="/services/:serviceId/complaint-coach" element={<ComplaintQualityCoachWorkspace />} />
                            {/* Civic case collaboration space with granular, revocable sharing */}
                            <Route path="/case-collaboration" element={<CaseCollaborationWorkspace />} />
                            {/* Civic service change sandbox with shadow traffic evaluation */}
                            <Route path="/service-change-sandbox" element={<ServiceChangeSandboxWorkspace />} />

                            <Route path="/water-bill-visualizer" element={<WaterBillVisualizerPage />} />

                            <Route path="/services/water-quality-register" element={<WaterQualityRegister />} />
                            <Route path="/water-quality" element={<WaterQualityRegister />} />
                            <Route path="/appointment-prep" element={<AppointmentPrepChecklistPage />} />
                            <Route path="/water-quality-register" element={<WaterQualityRegister />} />

                            <Route path="/rental-checklist" element={<RentalTransitionWorkspace />} />
                            <Route path="/rental-transition" element={<RentalTransitionWorkspace />} />
                            <Route path="/rental-records" element={<RentalTransitionWorkspace />} />
                            <Route path="/library-directory" element={<LibraryDirectory />} />
                            <Route path="/library-facility-feedback" element={<LibraryFacilityFeedbackPage />} />
                            <Route path="/transit-concessions" element={<TransitConcessionsDirectory />} />
                            <Route path="/services/transit-concessions" element={<TransitConcessionsDirectory />} />
                            <Route path="/fare-revision-explainer" element={<FareRevisionExplainerPage />} />
                            <Route path="/services/fare-revision-explainer" element={<FareRevisionExplainerPage />} />
                            <Route path="/early-intervention-directory" element={<EarlyInterventionDirectoryPage />} />
                            <Route path="/services/early-intervention-directory" element={<EarlyInterventionDirectoryPage />} />
                            <Route path="/product-recalls" element={<ProductRecallAggregatorPage />} />
                            <Route path="/services/product-recalls" element={<ProductRecallAggregatorPage />} />
                            <Route path="/inclusive-education-locator" element={<InclusiveEducationLocator />} />
                            <Route path="/services/inclusive-education-locator" element={<InclusiveEducationLocator />} />
                            <Route path="/unclaimed-property-guide" element={<UnclaimedPropertyGuidePage />} />
                            <Route path="/services/unclaimed-property-guide" element={<UnclaimedPropertyGuidePage />} />
                            <Route path="/school-transfer-guide" element={<SchoolTransferEquivalenceGuide />} />
                            <Route path="/services/school-transfer-guide" element={<SchoolTransferEquivalenceGuide />} />
                            <Route path="/exam-accommodation-planner" element={<ExamAccommodationPlannerPage />} />
                            <Route path="/services/exam-accommodation-planner" element={<ExamAccommodationPlannerPage />} />
                            <Route path="/women-disability-support" element={<WomenDisabilitySupportDirectory />} />
                            <Route path="/services/women-disability-support" element={<WomenDisabilitySupportDirectory />} />
                            <Route path="/disability-grievance-navigator" element={<DisabilityGrievanceNavigatorPage />} />
                            <Route path="/services/disability-grievance-navigator" element={<DisabilityGrievanceNavigatorPage />} />
                            <Route path="/niramaya-guide" element={<NiramayaHealthInsuranceGuide />} />
                            <Route path="/services/niramaya-guide" element={<NiramayaHealthInsuranceGuide />} />
                            <Route path="/pwd-disaster-support" element={<PwdDisasterSupportPage />} />
                            <Route path="/services/pwd-disaster-support" element={<PwdDisasterSupportPage />} />
                            <Route path="/public-health-insurance-guide" element={<PublicHealthEntitlementGuidePage />} />
                            <Route path="/services/public-health-insurance-guide" element={<PublicHealthEntitlementGuidePage />} />
                            <Route path="/disability-tax-deduction" element={<DisabilityTaxDeductionPage />} />
                            <Route path="/services/disability-tax-deduction" element={<DisabilityTaxDeductionPage />} />
                            <Route path="/libraries" element={<LibraryDirectory />} />
                            <Route path="/address-change-planner" element={<AddressChangePlanner />} />
                            <Route path="/address-change" element={<AddressChangePlanner />} />
                            <Route path="/deadline-calculator" element={<ApplicationDeadlineRulesPage />} />
                            <Route path="/move-planner" element={<AddressChangePlanner />} />
                            <Route path="/safe-migration-game" element={<SafeMigrationGamePage />} />
                            <Route path="/safe-migration-planner" element={<SafeMigrationGamePage />} />
                            <Route path="/migration-safety-game" element={<SafeMigrationGamePage />} />
                            <Route path="/labour-rights-scenario" element={<LabourRightsScenarioPage />} />
                            <Route path="/labour-rights-game" element={<LabourRightsScenarioPage />} />
                            <Route path="/workplace-rights-simulator" element={<LabourRightsScenarioPage />} />
                            <Route path="/office-directory" element={<AccessibleOfficeDirectoryPage />} />
                            <Route path="/office-signage-reporter" element={<SignageClarityReporterPage />} />
                            <Route path="/form-field-explainer" element={<FormFieldExplainerAssistant />} />
                            <Route path="/up-form-explainer" element={<FormFieldExplainerAssistant />} />
                            <Route path="/form-explainer" element={<FormFieldExplainerAssistant />} />
                            <Route path="/form-translation-memory" element={<FormFieldTranslationMemoryWorkspace />} />
                            <Route path="/translation-memory" element={<FormFieldTranslationMemoryWorkspace />} />
                            <Route path="/notice-explainer" element={<NoticeOrderExplainerWorkspace />} />
                            <Route path="/order-explainer" element={<NoticeOrderExplainerWorkspace />} />
                            <Route path="/civic-language-decoder" element={<CivicLanguageDecoderPage />} />
                            <Route path="/language-decoder" element={<CivicLanguageDecoderPage />} />
                            <Route path="/notice-decoder" element={<CivicLanguageDecoderPage />} />
                            <Route path="/caregiver-checklist" element={<CaregiverChecklistWorkspace />} />
                            <Route path="/caregiver-benefits" element={<CaregiverBenefitsDirectory />} />
                            <Route path="/services/caregiver-benefits" element={<CaregiverBenefitsDirectory />} />
                            <Route path="/caregiver-allowance-directory" element={<CaregiverBenefitsDirectory />} />
                            <Route path="/samarth-navigator" element={<SamarthNavigatorPage />} />
                            <Route path="/services/samarth-navigator" element={<SamarthNavigatorPage />} />
                            <Route path="/status" element={<ServiceAvailabilityStatusPage />} />
                            <Route path="/service-status" element={<ServiceAvailabilityStatusPage />} />
                            <Route path="/draft-retention" element={<DraftRetentionCleanupWorkspace />} />
                            <Route path="/draft-cleanup" element={<DraftRetentionCleanupWorkspace />} />
                            <Route path="/catalog-export" element={<ServiceCatalogExportWorkspace />} />
                            <Route path="/service-catalog-export" element={<ServiceCatalogExportWorkspace />} />
                            <Route path="/stale-alerts" element={<StaleDataAlertsWorkspace />} />
                            <Route path="/stale-data-alerts" element={<StaleDataAlertsWorkspace />} />
                            <Route path="/admin/citation-checker" element={<AdminSourceCitationCheckerWorkspace />} />
                            <Route path="/admin-citation-checker" element={<AdminSourceCitationCheckerWorkspace />} />
                            <Route path="/admin/overdue-reminders" element={<OverdueGrievanceRemindersWorkspace />} />
                            <Route path="/resolution-feedback" element={<ResolutionFeedbackWorkspace />} />
                            <Route path="/admin/resolution-feedback" element={<ResolutionFeedbackWorkspace initialIdentity="admin" />} />
                            <Route path="/next-step-guide" element={<ServiceNextStepGuideWorkspace />} />
                            <Route path="/service-next-steps" element={<ServiceNextStepGuideWorkspace />} />
                            <Route path="/recommendation-feedback" element={<RecommendationFeedbackLoopWorkspace />} />
                            <Route path="/feedback-loop" element={<RecommendationFeedbackLoopWorkspace />} />
                            <Route path="/search-explanations" element={<SearchResultExplanationsWorkspace />} />
                            <Route path="/directory-explanations" element={<SearchResultExplanationsWorkspace />} />
                            <Route path="/performance-budget" element={<PerformanceBudgetWorkspace />} />
                            <Route path="/performance-checks" element={<PerformanceBudgetWorkspace />} />
                            <Route path="/feature-analytics" element={<PrivacySafeAnalyticsWorkspace />} />
                            <Route path="/privacy-analytics" element={<PrivacySafeAnalyticsWorkspace />} />
                            <Route path="/contributor-verification-guide" element={<ContributorVerificationGuideWorkspace />} />
                            <Route path="/verify-data-guide" element={<ContributorVerificationGuideWorkspace />} />
                            <Route path="/catalog-completeness" element={<CatalogCompletenessWorkspace />} />
                            <Route path="/completeness-score" element={<CatalogCompletenessWorkspace />} />
                            <Route path="/official-url-validator" element={<OfficialUrlValidatorWorkspace />} />
                            <Route path="/url-validator" element={<OfficialUrlValidatorWorkspace />} />
                            <Route path="/household-checklists" element={<CaregiverChecklistWorkspace />} />
                            <Route path="/senior-proxy" element={<SeniorProxyAssistanceWorkspace />} />
                            <Route path="/proxy-assistance" element={<SeniorProxyAssistanceWorkspace />} />
                            <Route path="/mgnrega-evidence" element={<MgnregaEvidenceWorkspace />} />
                            <Route path="/wage-delay-evidence" element={<MgnregaEvidenceWorkspace />} />
                            <Route path="/pm-kisan-guide" element={<PmKisanExceptionGuideWorkspace />} />
                            <Route path="/pm-kisan-exceptions" element={<PmKisanExceptionGuideWorkspace />} />
                            <Route path="/scheme-renewal-calendar" element={<SchemeRenewalCalendarWorkspace />} />
                            <Route path="/renewal-calendar" element={<SchemeRenewalCalendarWorkspace />} />
                            <Route path="/language-coverage" element={<LanguageCoveragePage />} />
                            <Route path="/workflow-completion-analytics" element={<WorkflowCompletionAnalyticsWorkspace />} />
                            <Route path="/maintainer-analytics" element={<WorkflowCompletionAnalyticsWorkspace />} />
                            <Route path="/contact-verification-campaign" element={<ContactVerificationCampaignWorkspace />} />
                            <Route path="/public-notice-archive" element={<PublicNoticeArchiveWorkspace />} />
                            <Route path="/notice-archive" element={<PublicNoticeArchiveWorkspace />} />
                            <Route path="/utility-outage-assistance" element={<UtilityOutageAssistanceWorkspace />} />
                            <Route path="/outage-assistance" element={<UtilityOutageAssistanceWorkspace />} />
                            <Route path="/signal-outage-reports" element={<SignalOutageReportWorkspace />} />
                            <Route path="/traffic-signal-outages" element={<SignalOutageReportWorkspace />} />
                            <Route path="/accessibility-accommodation" element={<AccessibilityAccommodationDirectoryWorkspace />} />
                            <Route path="/accommodation-directory" element={<AccessibilityAccommodationDirectoryWorkspace />} />
                            <Route path="/citizen-drafts" element={<CitizenDraftSyncWorkspace />} />
                            <Route path="/draft-sync" element={<CitizenDraftSyncWorkspace />} />

                            <Route path="/civic-data-api" element={<CivicDataApi />} />
                            <Route path="/developer-api" element={<CivicDataApi />} />

                            <Route path="/synthetic-datasets" element={<SyntheticDatasetWorkspace />} />
                            <Route path="/dataset-generator" element={<SyntheticDatasetWorkspace />} />
                            <Route path="/provenance" element={<LineageExplorerWorkspace />} />
                            <Route path="/provenance/:id" element={<LineageExplorerWorkspace />} />
                            <Route path="/lineage-explorer" element={<LineageExplorerWorkspace />} />
                            <Route path="/counter-demand" element={<CounterDemandForecastingWorkspace />} />
                            <Route path="/counter-demand-forecasting" element={<CounterDemandForecastingWorkspace />} />
                            <Route path="/queue-staffing" element={<CounterDemandForecastingWorkspace />} />
                            <Route path="/office-queue-observatory" element={<OfficeQueueObservatoryWorkspace />} />
                            <Route path="/queue-observatory" element={<OfficeQueueObservatoryWorkspace />} />
                            <Route path="/queue-feedback" element={<QueueTokenFairnessFeedbackPage />} />
                            <Route path="/queue-token-fairness" element={<QueueTokenFairnessFeedbackPage />} />
                            <Route path="/transport-lost-and-found" element={<TransportLostAndFoundWorkspace />} />
                            <Route path="/lost-and-found" element={<TransportLostAndFoundWorkspace />} />
                            <Route path="/bus-stop-accessibility" element={<BusStopAccessibilityAuditWorkspace />} />
                            <Route path="/bus-stop-audit" element={<BusStopAccessibilityAuditWorkspace />} />
                            <Route path="/bus-stop-defect-reporter" element={<BusStopAmenityDefectWorkspace />} />
                            <Route path="/bus-stop-amenity-defects" element={<BusStopAmenityDefectWorkspace />} />
                            <Route path="/bus-contract-performance" element={<BusContractPerformancePortal />} />
                            <Route path="/services/bus-contract-performance" element={<BusContractPerformancePortal />} />
                            <Route path="/bus-missed-trip-evidence" element={<BusContractPerformancePortal />} />
                            <Route path="/building-accessibility-audits" element={<BuildingAccessibilityAuditWorkspace />} />
                            <Route path="/public-building-accessibility-audit" element={<BuildingAccessibilityAuditWorkspace />} />
                            <Route path="/waste-collection-reliability" element={<WasteCollectionReliabilityWorkspace />} />
                            <Route path="/missed-pickup-tracker" element={<WasteCollectionReliabilityWorkspace />} />
                            <Route path="/illegal-dumping" element={<IllegalDumpingHotspotWorkspace />} />
                            <Route path="/illegal-dumping-hotspots" element={<IllegalDumpingHotspotWorkspace />} />
                            <Route path="/water-meter-dispute" element={<WaterMeterDisputeWorkspace />} />
                            <Route path="/water-bill-dispute" element={<WaterMeterDisputeWorkspace />} />
                            <Route path="/property-tax-objection" element={<PropertyTaxObjectionWorkspace />} />
                            <Route path="/property-tax-calculator" element={<PropertyTaxObjectionWorkspace />} />
                            <Route path="/property-tax-reassessment-planner" element={<PropertyTaxReassessmentPlannerPage />} />
                            <Route path="/services/property-tax-reassessment-planner" element={<PropertyTaxReassessmentPlannerPage />} />
                            <Route path="/voter-roll-assistant" element={<VoterRollAssistantWorkspace />} />
                            <Route path="/electoral-assistant" element={<VoterRollAssistantWorkspace />} />
                            <Route path="/birth-death-correction" element={<BirthDeathCorrectionWorkspace />} />
                            <Route path="/civil-record-correction" element={<BirthDeathCorrectionWorkspace />} />
                            <Route path="/pension-life-certificate" element={<PensionLifeCertificateWorkspace />} />
                            <Route path="/jeevan-pramaan" element={<PensionLifeCertificateWorkspace />} />
                            <Route path="/certificate-readiness" element={<CertificateReadinessWorkspace />} />
                            <Route path="/readiness-checker" element={<CertificateReadinessWorkspace />} />
                            <Route path="/form-ocr-review" element={<FormOcrReviewWorkspace />} />
                            <Route path="/government-form-review" element={<FormOcrReviewWorkspace />} />
                            <Route path="/udid-journey-navigator" element={<UdidJourneyNavigatorWorkspace />} />
                            <Route path="/disability-certificate" element={<UdidJourneyNavigatorWorkspace />} />
                            <Route path="/scholarship-delay-tracker" element={<ScholarshipDelayTrackerWorkspace />} />
                            <Route path="/scholarship-appeal" element={<ScholarshipDelayTrackerWorkspace />} />
                            <Route path="/scholarship-reconciliation" element={<ScholarshipReconciliationWorkspace />} />
                            <Route path="/scholarship-verification" element={<ScholarshipReconciliationWorkspace />} />
                            <Route path="/grievance-sla" element={<GrievanceSlaForecastingWorkspace />} />
                            <Route path="/grievance-sla-forecasting" element={<GrievanceSlaForecastingWorkspace />} />
                            <Route path="/bottleneck-analytics" element={<GrievanceSlaForecastingWorkspace />} />
                            <Route path="/surveys" element={<CivicSurveyWorkspace />} />
                            <Route path="/survey-builder" element={<CivicSurveyWorkspace />} />
                            <Route path="/civic-surveys" element={<CivicSurveyWorkspace />} />
                            <Route path="/up-jan-sunwai" element={<UpJanSunwaiWorkspace />} />
                            <Route path="/jan-sunwai" element={<UpJanSunwaiWorkspace />} />
                            <Route path="/jan-sunwai-workspace" element={<UpJanSunwaiWorkspace />} />
                            <Route path="/public-hearings" element={<UpJanSunwaiWorkspace />} />
                            <Route path="/public-hearing-roleplay-studio" element={<PublicHearingRoleplayStudioPage />} />
                            <Route path="/public-hearing-studio" element={<PublicHearingRoleplayStudioPage />} />
                            <Route path="/community-decision-roleplay" element={<PublicHearingRoleplayStudioPage />} />
                            <Route path="/public-hearing-objection-hub" element={<PublicHearingObjectionHubPage />} />
                            <Route path="/objection-readiness-hub" element={<PublicHearingObjectionHubPage />} />
                            <Route path="/environmental-consultation-builder" element={<EnvironmentalConsultationBuilderPage />} />
                            <Route path="/services/environmental-consultation-builder" element={<EnvironmentalConsultationBuilderPage />} />
                            <Route path="/up-heatwave-relief" element={<UpHeatwaveReliefMap />} />
                            <Route path="/heatwave-action-dashboard" element={<HeatwaveActionDashboardPage />} />
                            <Route path="/heatwave-relief" element={<UpHeatwaveReliefMap />} />
                            <Route path="/cooling-relief" element={<UpHeatwaveReliefMap />} />
                            <Route path="/heatwave-cooling-directory" element={<UpHeatwaveReliefMap />} />
                            <Route path="/cooling-directory" element={<UpHeatwaveReliefMap />} />
                            <Route path="/public-toilets" element={<PublicToiletDirectory />} />
                            <Route path="/toilet-directory" element={<PublicToiletDirectory />} />
                            <Route path="/toilets" element={<PublicToiletDirectory />} />
                            <Route path="/toilet-status-board" element={<PublicToiletDirectory />} />
                            <Route path="/public-toilet-status-board" element={<PublicToiletDirectory />} />
                            <Route path="/public-toilet-reporter" element={<PublicToiletReporterWorkspace />} />
                            <Route path="/report-public-toilet" element={<PublicToiletReporterWorkspace />} />
                            <Route path="/pedestrian-barrier-map" element={<AccessibleRouteBarrierWorkspace />} />
                            <Route path="/accessible-routes" element={<AccessibleRouteBarrierWorkspace />} />
                            <Route path="/pedestrian-routes" element={<AccessibleRouteBarrierWorkspace />} />
                            <Route path="/accessibility-route-builder" element={<AccessibilityRouteBuilderPage />} />
                            <Route path="/accessibility-route-challenge" element={<AccessibilityRouteBuilderPage />} />
                            <Route path="/repair-public-journey" element={<AccessibilityRouteBuilderPage />} />
                            <Route path="/bench-inventory" element={<BenchRestPointInventoryWorkspace />} />
                            <Route path="/rest-points" element={<BenchRestPointInventoryWorkspace />} />
                            <Route path="/continuity-planner" element={<ContinuityPlannerWorkspace />} />
                            <Route path="/continuity-planner/:id" element={<ContinuityPlannerWorkspace />} />
                            <Route path="/incident-drills" element={<ContinuityPlannerWorkspace />} />
                            <Route path="/senior-citizen-tribunal" element={<SeniorCitizenTribunalWorkspace />} />
                            <Route path="/senior-tribunal" element={<SeniorCitizenTribunalWorkspace />} />
                            <Route path="/rera-dispute-workspace" element={<ReraDisputeWorkspace />} />
                            <Route path="/rera-homebuyer-rights" element={<ReraDisputeWorkspace />} />
                            <Route path="/stray-animal-workspace" element={<StrayAnimalAbcWorkspace />} />
                            <Route path="/rabies-pep-tracker" element={<StrayAnimalAbcWorkspace />} />
                            <Route path="/animal-birth-control" element={<StrayAnimalAbcWorkspace />} />
                            <Route path="/animal-carcass-removal" element={<AnimalCarcassRemovalWorkspace />} />
                            <Route path="/services/animal-carcass-removal" element={<AnimalCarcassRemovalWorkspace />} />
                            <Route path="/noise-pollution-workspace" element={<NoisePollutionWorkspace />} />
                            <Route path="/decibel-logger" element={<NoisePollutionWorkspace />} />
                            <Route path="/noise-curfew-auditor" element={<NoisePollutionWorkspace />} />
                            <Route path="/solid-waste-workspace" element={<SolidWasteAuditWorkspace />} />
                            <Route path="/bulk-waste-audit" element={<SolidWasteAuditWorkspace />} />
                            <Route path="/ngt-compensation" element={<SolidWasteAuditWorkspace />} />
                            <Route path="/route-planning" element={<RoutePlanningWorkspace />} />
                            <Route path="/planning" element={<RoutePlanningWorkspace />} />
                            <Route path="/clinical-establishment-workspace" element={<ClinicalEstablishmentWorkspace />} />
                            <Route path="/patient-rights-charter" element={<ClinicalEstablishmentWorkspace />} />
                            <Route path="/hospital-billing-audit" element={<ClinicalEstablishmentWorkspace />} />
                            <Route path="/electricity-consumer-workspace" element={<ElectricityConsumerWorkspace />} />
                            <Route path="/discom-outage-audit" element={<ElectricityConsumerWorkspace />} />
                            <Route path="/cgrf-compensation-drafter" element={<ElectricityConsumerWorkspace />} />
                            <Route path="/community-energy-simulator" element={<CommunityEnergySimulatorPage />} />
                            <Route path="/energy-transition-simulator" element={<CommunityEnergySimulatorPage />} />
                            <Route path="/local-power-mix" element={<CommunityEnergySimulatorPage />} />

                            <Route path="/water-commons-simulator" element={<WaterCommonsSimulatorPage />} />
                            <Route path="/water-commons" element={<WaterCommonsSimulatorPage />} />
                            <Route path="/watershed-simulation" element={<WaterCommonsSimulatorPage />} />

                            <Route path="/cyber-safety-escape-room" element={<CyberSafetyEscapeRoomPage />} />
                            <Route path="/defend-service-account" element={<CyberSafetyEscapeRoomPage />} />
                            <Route path="/cyber-escape-room" element={<CyberSafetyEscapeRoomPage />} />
                            <Route path="/outbreak-info-simulator" element={<OutbreakInfoSimulatorPage />} />
                            <Route path="/public-health-outbreak-simulator" element={<OutbreakInfoSimulatorPage />} />
                            <Route path="/signal-vs-rumour" element={<OutbreakInfoSimulatorPage />} />
                            <Route path="/transit-rescue-game" element={<PublicTransitRescuePage />} />
                            <Route path="/public-transit-rescue" element={<PublicTransitRescuePage />} />
                            <Route path="/last-mile-journey-puzzle" element={<PublicTransitRescuePage />} />

                            <Route path="/accessibility-audit-workspace" element={<AccessibilityAuditWorkspace />} />
                            <Route path="/accessibility-tracker" element={<AccessibilityComplaintTrackerWorkspace />} />
                            <Route path="/accessibility-complaint-tracker" element={<AccessibilityComplaintTrackerWorkspace />} />
                            <Route path="/accessibility-escalation" element={<AccessibilityComplaintTrackerWorkspace />} />
                            <Route path="/services/accessibility-tracker" element={<AccessibilityComplaintTrackerWorkspace />} />
                            <Route path="/accessibility-caption-quest" element={<CivicCaptionQuestPage />} />
                            <Route path="/notice-accessibility-quest" element={<CivicCaptionQuestPage />} />
                            <Route path="/caption-quest" element={<CivicCaptionQuestPage />} />
                            <Route path="/disability-benefit-simulator" element={<DisabilityBenefitSimulatorPage />} />
                            <Route path="/disability-journey-simulator" element={<DisabilityBenefitSimulatorPage />} />
                            <Route path="/accessibility-conformance" element={<AccessibilityConformanceTrackerPage />} />
                            <Route path="/dark-patterns-workspace" element={<DarkPatternsWorkspace />} />
                            <Route path="/drip-pricing-audit" element={<DarkPatternsWorkspace />} />
                            <Route path="/ccpa-redressal" element={<DarkPatternsWorkspace />} />
                            <Route path="/street-vendor-workspace" element={<StreetVendorWorkspace />} />
                            <Route path="/vendor-eviction-immunity" element={<StreetVendorWorkspace />} />
                            <Route path="/goods-seizure-reconciler" element={<StreetVendorWorkspace />} />
                            <Route path="/street-vendor-simulator" element={<StreetVendorSimulatorPage />} />
                            <Route path="/street-vendor-livelihood-simulator" element={<StreetVendorSimulatorPage />} />
                            <Route path="/vendor-permits-simulator" element={<StreetVendorSimulatorPage />} />
                            <Route path="/rte-quota-workspace" element={<RteAdmissionWorkspace />} />
                            <Route path="/rte-admission-audit" element={<RteAdmissionWorkspace />} />
                            <Route path="/rte-screening-redressal" element={<RteAdmissionWorkspace />} />
                            <Route path="/legal-sources" element={<LegalSourceReviewWorkspace />} />
                            <Route path="/legal-source-review" element={<LegalSourceReviewWorkspace />} />
                            <Route path="/legal-aid-guide" element={<LegalServicesAuthorityPage />} />
                            <Route path="/legal-services-authority" element={<LegalServicesAuthorityPage />} />
                            <Route path="/free-legal-aid" element={<LegalServicesAuthorityPage />} />
                            <Route path="/civic-contributions" element={<CivicContributionPipelineWorkspace />} />
                            <Route path="/contribution-pipeline" element={<CivicContributionPipelineWorkspace />} />
                            <Route path="/workspace-template-sources" element={<LegalSourceReviewWorkspace />} />
                            <Route path="/public-data-viz-challenge" element={<PublicDataVizChallengePage />} />
                            <Route path="/data-visualisation-challenge" element={<PublicDataVizChallengePage />} />
                            <Route path="/data-viz-challenge" element={<PublicDataVizChallengePage />} />
                            <Route path="/rti-request-design-studio" element={<RtiRequestDesignStudioPage />} />
                            <Route path="/rti-design-studio" element={<RtiRequestDesignStudioPage />} />
                            <Route path="/rti-studio" element={<RtiRequestDesignStudioPage />} />
                            <Route path="/evidence-bundles" element={<VerifiableEvidenceBundleWorkspace />} />
                            <Route path="/verifiable-evidence-bundles" element={<VerifiableEvidenceBundleWorkspace />} />
                            <Route path="/evidence-dossier" element={<EvidenceDossierWorkspace />} />
                            <Route path="/verify-evidence" element={<EvidenceDossierWorkspace />} />
                            <Route path="/evidence-manifest" element={<EvidenceDossierWorkspace />} />

                            <Route path="/digital-evidence-locker" element={<DigitalEvidenceLockerWorkspace />} />
                            <Route path="/evidence-locker" element={<DigitalEvidenceLockerWorkspace />} />
                            <Route path="/encrypted-locker" element={<DigitalEvidenceLockerWorkspace />} />
                            <Route path="/track" element={<Track />} />
                            <Route path="/office-closure-calendar" element={<OfficeClosureCalendarPage />} />
                            <Route path="/counter-appointments" element={<CounterAppointmentWorkspace />} />
                            <Route path="/office-service-hours" element={<OfficeServiceHoursWorkspace />} />
                            <Route path="/retention-verification" element={<RetentionVerificationPage />} />
                            <Route path="/duplicate-case-detector" element={<DuplicateCaseDetectorWorkspace />} />
                            <Route path="/related-cases" element={<DuplicateCaseDetectorWorkspace />} />
                            <Route path="/jurisdiction-search" element={<JurisdictionSearchWorkspace />} />
                            <Route path="/services/jurisdiction" element={<JurisdictionSearchWorkspace />} />
                            <Route path="/preparation-packet" element={<ApplicationPreparationPacketWorkspace />} />
                            <Route path="/application-packet" element={<ApplicationPreparationPacketWorkspace />} />
                            <Route path="/fee-evidence" element={<FeeEvidenceAssistant />} />
                            <Route path="/fee-evidence-assistant" element={<FeeEvidenceAssistant />} />
                            <Route path="/service-centre-fees" element={<FeeEvidenceAssistant />} />
                            <Route path="/fee-receipt-directory" element={<FeeReceiptDirectoryWorkspace />} />
                            <Route path="/fee-directory" element={<FeeReceiptDirectoryWorkspace />} />
                            <Route path="/escalation-guide" element={<DepartmentEscalationGuideWorkspace />} />
                            <Route path="/department-escalation-guide" element={<DepartmentEscalationGuideWorkspace />} />
                            <Route path="/complaint-slip" element={<ComplaintAcknowledgementSlipWorkspace />} />
                            <Route path="/complaint-acknowledgement-slip" element={<ComplaintAcknowledgementSlipWorkspace />} />
                            <Route path="/grievance-sla-planner" element={<GrievanceSlaPlannerWorkspace />} />
                            <Route path="/grievance-escalation-planner" element={<GrievanceSlaPlannerWorkspace />} />
                            <Route path="/rti-case-manager" element={<RtiCaseManagerWorkspace />} />
                            <Route path="/rti-deadlines" element={<RtiCaseManagerWorkspace />} />
                            <Route path="/rti-preparation-engine" element={<RtiPreparationEnginePage />} />
                            <Route path="/rti-first-appeal" element={<RtiPreparationEnginePage />} />
                            <Route path="/rti-workflow" element={<RtiPreparationEnginePage />} />
                            <Route path="/tender-watchlist" element={<TenderWatchlistWorkspace />} />
                            <Route path="/procurement-watchlist" element={<TenderWatchlistWorkspace />} />
                            <Route path="/ward-works-explorer" element={<WardWorksExplorerWorkspace />} />
                            <Route path="/ward-budget-outcome" element={<WardWorksExplorerWorkspace />} />
                            <Route path="/ward-boundary-lookup" element={<WardBoundaryLookupPage />} />
                            <Route path="/electrical-hazard-guide" element={<ElectricalHazardReportingGuide />} />
                            <Route path="/structured-feedback" element={<StructuredFeedbackWorkspace />} />
                            <Route path="/feedback-categories" element={<StructuredFeedbackWorkspace />} />
                            <Route path="/offline-directory" element={<OfflineDirectoryCacheWorkspace />} />
                            <Route path="/offline-service-directory" element={<OfflineDirectoryCacheWorkspace />} />
                            <Route path="/submission-receipts" element={<SubmissionReceiptsWorkspace />} />
                            <Route path="/receipts" element={<SubmissionReceiptsWorkspace />} />
                            <Route path="/application-status-audit" element={<ApplicationStatusAuditWorkspace />} />
                            <Route path="/status-audit-trail" element={<ApplicationStatusAuditWorkspace />} />
                            <Route path="/bulk-edit-preview" element={<BulkEditPreviewWorkspace />} />
                            <Route path="/admin/bulk-edit-preview" element={<BulkEditPreviewWorkspace />} />
                            <Route path="/scheduled-publication" element={<ScheduledPublicationWorkspace />} />
                            <Route path="/scheduled-updates" element={<ScheduledPublicationWorkspace />} />
                            {/* Merging or archiving catalogue records is an admin action (#1973). */}
                            <Route path="/catalog-duplicate-review" element={
                              <ProtectedRoute requiredRole="admin">
                                <CatalogDuplicateReviewWorkspace />
                              </ProtectedRoute>
                            } />
                            <Route path="/duplicate-review" element={
                              <ProtectedRoute requiredRole="admin">
                                <CatalogDuplicateReviewWorkspace />
                              </ProtectedRoute>
                            } />
                            <Route path="/service-archive-restore" element={<ServiceArchiveRestoreWorkspace />} />
                            <Route path="/archive-restore" element={<ServiceArchiveRestoreWorkspace />} />
                            <Route path="/catalog-change-reason" element={<CatalogChangeReasonWorkspace />} />
                            <Route path="/content-change-summary" element={<ContentChangeSummaryWorkspace />} />
                            <Route path="/maintainer-change-summary" element={<ContentChangeSummaryWorkspace />} />
                            <Route path="/change-reason" element={<CatalogChangeReasonWorkspace />} />
                            <Route path="/role-scoped-catalog-permissions" element={<RoleScopedCatalogPermissionsWorkspace />} />
                            <Route path="/catalog-permissions" element={<RoleScopedCatalogPermissionsWorkspace />} />
                            <Route path="/stale-service-review-queue" element={<StaleServiceReviewQueueWorkspace />} />
                            <Route path="/stale-review-queue" element={<StaleServiceReviewQueueWorkspace />} />
                            <Route path="/civic-works" element={<CivicWorksBoard />} />
                            <Route path="/micro-volunteer-board" element={<MicroVolunteerTaskBoard />} />
                            <Route path="/micro-volunteer" element={<MicroVolunteerTaskBoard />} />
                            <Route path="/services/micro-volunteer-board" element={<MicroVolunteerTaskBoard />} />
                            <Route path="/public-projects" element={<PublicProjectsWorkspace />} />
                            <Route path="/projects" element={<PublicProjectsWorkspace />} />
                            <Route path="/public-projects/:id" element={<PublicProjectsWorkspace />} />
                            <Route path="/site-diary-investigator" element={<SiteDiaryInvestigatorPage />} />
                            <Route path="/public-works-investigator" element={<SiteDiaryInvestigatorPage />} />
                            <Route path="/site-diary-game" element={<SiteDiaryInvestigatorPage />} />
                            <Route path="/road-safety" element={<RoadSafetyDashboard />} />
                            <Route path="/blackspots" element={<RoadSafetyDashboard />} />
                            <Route path="/road-sign-inspections" element={<RoadSignInspectionWorkspace />} />
                            <Route path="/school-zone-safety" element={<UpSchoolZoneSafetyAudit />} />
                            <Route path="/school-safety" element={<UpSchoolZoneSafetyAudit />} />
                            <Route path="/up-school-safety" element={<UpSchoolZoneSafetyAudit />} />
                            <Route path="/tree-health" element={<TreeHealthInventory />} />
                            <Route path="/tree-inventory" element={<TreeHealthInventory />} />
                            <Route path="/tree-health-reports" element={<TreeHealthReportingWorkspace />} />
                            <Route path="/streetlights" element={<StreetlightOutageWorkspace />} />
                            <Route path="/streetlight-outages" element={<StreetlightOutageWorkspace />} />
                            <Route path="/services/streetlight-outages" element={<StreetlightOutageWorkspace />} />
                            <Route path="/streetlight-outage-reports" element={<StreetlightOutageReportingWorkspace />} />
                            <Route path="/report-streetlight" element={<StreetlightOutageReportingWorkspace />} />
                            <Route path="/relief-operations" element={<ReliefOperationsWorkspace />} />
                            <Route path="/disaster-relief" element={<ReliefOperationsWorkspace />} />
                            <Route path="/services/relief-operations" element={<ReliefOperationsWorkspace />} />
                            <Route path="/disaster-relief-board" element={<DisasterReliefBoardWorkspace />} />
                            <Route path="/relief-camp-board" element={<DisasterReliefBoardWorkspace />} />
                            <Route path="/flood-depth-reports" element={<FloodDepthReportingWorkspace />} />
                            <Route path="/services/flood-depth-reports" element={<FloodDepthReportingWorkspace />} />
                            <Route path="/ghg-inventory" element={<GhgInventoryWorkspace />} />
                            <Route path="/emissions-inventory" element={<GhgInventoryWorkspace />} />
                            <Route path="/services/ghg-inventory" element={<GhgInventoryWorkspace />} />
                            <Route path="/rbi-banking-workspace" element={<RbiOmbudsmanWorkspace />} />
                            <Route path="/rbi-ombudsman" element={<RbiOmbudsmanWorkspace />} />
                            <Route path="/banking-deficiency-dispute" element={<RbiOmbudsmanWorkspace />} />
                            <Route path="/traffic-echallan-workspace" element={<TrafficChallanWorkspace />} />
                            <Route path="/echallan-dispute" element={<TrafficChallanWorkspace />} />
                            <Route path="/traffic-fine-contest" element={<TrafficChallanWorkspace />} />
                            <Route path="/food-safety-workspace" element={<FoodSafetyWorkspace />} />
                            <Route path="/fssai-redressal" element={<FoodSafetyWorkspace />} />
                            <Route path="/food-adulteration-audit" element={<FoodSafetyWorkspace />} />
                            <Route path="/contact-directory" element={<PublicContactDirectoryPage />} />
                            <Route path="/public-contact-directory" element={<PublicContactDirectoryPage />} />
                            <Route path="/offline-emergency-card" element={<OfflineEmergencyCardWorkspace />} />
                            <Route path="/emergency-card" element={<OfflineEmergencyCardWorkspace />} />
                            <Route path="/services/offline-emergency-card" element={<OfflineEmergencyCardWorkspace />} />
                            <Route path="/shared-checklist/:token" element={<SharedChecklistView />} />
                            <Route path="/shared-directory/:token" element={<SharedDirectoryView />} />
                            <Route path="/app-status/:token" element={<PublicApplicationStatusView />} />
                            <Route path="/shared-profile/:token" element={<SharedProfileView />} />
                            <Route path="/redacted-sharing-room" element={<RedactedSharingRoomWorkspace />} />
                            <Route path="/sharing-room" element={<RedactedSharingRoomWorkspace />} />

                            <Route path="/saved" element={
                              <ProtectedRoute>
                                <Saved />
                              </ProtectedRoute>
                            } />

                            <Route path="/vault" element={
                              <ProtectedRoute>
                                <Vault />
                              </ProtectedRoute>
                            } />

                            <Route path="/profile" element={
                              <ProtectedRoute>
                                <Profile />
                              </ProtectedRoute>
                            } />

                            <Route path="/open-source" element={<OpenSource />} />
                            <Route path="/privacy" element={<Privacy />} />
                            <Route path="/document-expiry-calendar" element={<DocumentExpiryCalendarPage />} />
                            <Route path="/recommendation-fairness-audit" element={<RecommendationFairnessAuditWorkspace />} />
                            <Route path="/fairness-audit" element={<RecommendationFairnessAuditWorkspace />} />
                            <Route path="/ai-hallucination-reports" element={<AiHallucinationReportWorkspace />} />
                            <Route path="/report-ai-claim" element={<AiHallucinationReportWorkspace />} />
                            <Route path="/agent-memory-scope" element={<AgentMemoryScopeWorkspace />} />
                            <Route path="/memory-isolation" element={<AgentMemoryScopeWorkspace />} />
                            <Route path="/agent-approval-inbox" element={<AgentApprovalInboxWorkspace />} />
                            <Route path="/approval-inbox" element={<AgentApprovalInboxWorkspace />} />
                            <Route path="/grievance-department-routing" element={<GrievanceDepartmentRoutingWorkspace />} />
                            <Route path="/department-routing" element={<GrievanceDepartmentRoutingWorkspace />} />
                            <Route path="/issue-category-guide" element={<CivicIssueCategoryGuidePage />} />
                            <Route path="/complaint-categories" element={<CivicIssueCategoryGuidePage />} />
                            <Route path="/grievance-completeness-coach" element={<GrievanceCompletenessCoachWorkspace />} />
                            <Route path="/grievance-coach" element={<GrievanceCompletenessCoachWorkspace />} />
                            <Route path="/accessibility-barrier-sla" element={<AccessibilityBarrierSlaDashboard />} />
                            <Route path="/barrier-sla-dashboard" element={<AccessibilityBarrierSlaDashboard />} />
                            <Route path="/waterbody-restoration" element={<WaterbodyRestorationWorkspace />} />
                            <Route path="/waterbody-tracker" element={<WaterbodyRestorationWorkspace />} />
                            <Route path="/tree-plantation-survival" element={<TreePlantationSurvivalWorkspace />} />
                            <Route path="/green-asset-registry" element={<TreePlantationSurvivalWorkspace />} />
                            <Route path="/park-maintenance-schedule" element={<ParkMaintenanceScheduleWorkspace />} />
                            <Route path="/park-inspections" element={<ParkMaintenanceScheduleWorkspace />} />
                            <Route path="/park-equipment-repair" element={<ParkEquipmentRepairBoard />} />
                            <Route path="/park-equipment-board" element={<ParkEquipmentRepairBoard />} />
                            <Route path="/complaint-status" element={<ComplaintStatusTimelineWorkspace />} />
                            <Route path="/complaint-timeline" element={<ComplaintStatusTimelineWorkspace />} />
                            <Route path="/complaint-attachments" element={<AttachmentSafeUploadWorkspace />} />
                            <Route path="/safe-upload" element={<AttachmentSafeUploadWorkspace />} />
                            <Route path="/library-resource-directory" element={<LibraryResourceDirectoryWorkspace />} />
                            <Route path="/community-learning-directory" element={<LibraryResourceDirectoryWorkspace />} />
                            <Route path="/anganwadi-calendar" element={<AnganwadiCalendarWorkspace />} />
                            <Route path="/anganwadi-services" element={<AnganwadiCalendarWorkspace />} />
                            <Route path="/school-defect-register" element={<SchoolDefectRegisterWorkspace />} />
                            <Route path="/school-infrastructure-register" element={<SchoolDefectRegisterWorkspace />} />
                            <Route path="/school-infrastructure-audit-quest" element={<SchoolAuditQuestPage />} />
                            <Route path="/school-audit-quest" element={<SchoolAuditQuestPage />} />
                            <Route path="/school-infrastructure-quest" element={<SchoolAuditQuestPage />} />
                            <Route path="/document-verification" element={<DocumentVerificationWorkspace />} />
                            <Route path="/verify-document" element={<DocumentVerificationWorkspace />} />
                            <Route path="/document-verification/issuers" element={<DocumentIssuerWorkspace />} />
                            <Route path="/document-issuer-dashboard" element={<DocumentIssuerWorkspace />} />
                            <Route path="/duplicate-grievances" element={<DuplicateGrievanceWorkspace />} />
                            <Route path="/complaint-duplicates" element={<DuplicateGrievanceWorkspace />} />
                            <Route path="/public-asset-damage" element={<PublicAssetDamageWorkspace />} />
                            <Route path="/report-damaged-bench" element={<PublicAssetDamageWorkspace />} />
                            <Route path="/toilet-inspections" element={<ToiletInspectionWorkspace />} />
                            <Route path="/public-toilet-inspections" element={<ToiletInspectionWorkspace />} />
                            <Route path="/handwritten-intake" element={<HandwrittenIntakeWorkspace />} />
                            <Route path="/counter-intake" element={<HandwrittenIntakeWorkspace />} />

                            <Route path="/admin/imports" element={
                              <ProtectedRoute requiredRole="admin">
                                <Admin />
                              </ProtectedRoute>
                            } />
                            <Route path="/admin/import" element={
                              <ProtectedRoute requiredRole="admin">
                                <Admin />
                              </ProtectedRoute>
                            } />
                            <Route path="/admin/bulk-edit" element={
                              <ProtectedRoute requiredRole="admin">
                                <CatalogBulkEditPage />
                              </ProtectedRoute>
                            } />
                            <Route path="/abuse-control-plane" element={
                              <ProtectedRoute requiredRole="admin">
                                <AbuseDashboardPage />
                              </ProtectedRoute>
                            } />

                            {/* Civic Agent Cost & Carbon Budget Governor (public, read-only aggregates) */}
                            <Route path="/cost-carbon-governor" element={<CostCarbonGovernorWorkspacePage />} />

                            {/* Civic Agent Workflow Policy-as-Code Engine (public evaluation UI) */}
                            <Route path="/policy-engine" element={<PolicyEngineWorkspacePage />} />

                            {/* Civic Service Integration Contract Test Marketplace (maintainer QA UI) */}
                            <Route path="/contract-test-marketplace" element={<ContractTestMarketplaceWorkspacePage />} />
                            {/* Civic Information Freshness Prediction & Review Prioritization (maintainer triage UI) */}
                            <Route path="/freshness-prediction" element={<FreshnessPredictionWorkspacePage />} />
                            {/* Civic Service Recommendation Experimentation Platform with Guardrails (#1193) */}
                            <Route path="/recommendation-experimentation" element={<RecommendationExperimentationWorkspacePage />} />

                            <Route path="/tenants" element={<TenantAdministrationWorkspace />} />
                            <Route path="/tenants/:tenantId" element={<TenantAdministrationWorkspace />} />
                            <Route path="/tenant-workspace" element={<TenantAdministrationWorkspace />} />

                            <Route path="/nfsa-ration-workspace" element={<NfsaRationWorkspace />} />
                            <Route path="/ration-entitlement-dispute" element={<NfsaRationWorkspace />} />
                            <Route path="/food-commission-grievance" element={<NfsaRationWorkspace />} />

                            <Route path="/complaint-triage" element={<ComplaintTriageWorkspace />} />
                            <Route path="/report-complaint" element={<ComplaintTriageWorkspace />} />

                            <Route path="/land-mutation-planner" element={<LandMutationCasePlannerPage />} />
                            <Route path="/mutation-case-planner" element={<LandMutationCasePlannerPage />} />
                            <Route path="/revenue-record-correction" element={<LandMutationCasePlannerPage />} />

                            <Route path="/migrant-welfare-portability" element={<MigrantWelfarePortabilityPage />} />
                            <Route path="/interstate-welfare-handover" element={<MigrantWelfarePortabilityPage />} />
                            <Route path="/migrant-case-handover" element={<MigrantWelfarePortabilityPage />} />
                            <Route path="/gig-worker-registration-journey" element={<GigWorkerJourneyPage />} />
                            <Route path="/gig-platform-worker-journey" element={<GigWorkerJourneyPage />} />
                            <Route path="/platform-worker-social-security" element={<GigWorkerJourneyPage />} />
                            <Route path="/bocw-benefit-reconciliation" element={<BocwBenefitReconciliationPage />} />
                            <Route path="/bocw-reconciliation" element={<BocwBenefitReconciliationPage />} />
                            <Route path="/construction-worker-benefits" element={<BocwBenefitReconciliationPage />} />
                            <Route path="/forest-rights-workspace" element={<ForestRightsWorkspacePage />} />
                            <Route path="/fra-claim-workspace" element={<ForestRightsWorkspacePage />} />
                            <Route path="/gram-sabha-resolution-workspace" element={<ForestRightsWorkspacePage />} />
                            <Route path="/forest-commons-game" element={<ForestCommonsGamePage />} />
                            <Route path="/forest-commons-stewardship" element={<ForestCommonsGamePage />} />
                            <Route path="/forest-rights-map-game" element={<ForestCommonsGamePage />} />
                            <Route path="/international-services" element={<InternationalServicesAccessPage />} />
                            <Route path="/international-services-access" element={<InternationalServicesAccessPage />} />
                            <Route path="/overseas-services-guide" element={<InternationalServicesAccessPage />} />
                            <Route path="/overseas-rule-verification" element={<OverseasRuleVerificationPage />} />
                            <Route path="/overseas-source-registry" element={<OverseasRuleVerificationPage />} />
                            <Route path="/international-rule-changes" element={<OverseasRuleVerificationPage />} />
                            <Route path="/international-document-courier" element={<InternationalDocumentCourierWorkspace />} />
                            <Route path="/international-support" element={<InternationalSupportHub />} />
                            <Route path="/document-courier-checklist" element={<InternationalDocumentCourierWorkspace />} />

                            <Route path="*" element={<NotFound />} />
                          </Routes>
                        </Suspense>
                      </RouteErrorBoundary>
                    </main>
                    <Footer />
                    <BackToTop />
                    <ToastContainer />
                    <AccessibilityToolbar />
                  </div>
                </ConfirmationDialogProvider>
              </NetworkProvider>
            </LanguageProvider>

          </AuthProvider>
        </ToastProvider>
      </AccessibilityProvider>
    </ThemeProvider>
  );
}

// A data router is required for useBlocker (unsaved-changes warning).
// A single splat route keeps all existing <Routes> behaviour unchanged.
const router = createBrowserRouter([{ path: '*', element: <AppRoot />, errorElement: <RouteErrorFallback /> }]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;