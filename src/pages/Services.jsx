import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import ApplicationChannelDirectory from '../components/services/ApplicationChannelDirectory';
import ClearCategoryFilterAction from '../components/services/ClearCategoryFilterAction';
import RelatedCategoryRecovery from '../components/services/RelatedCategoryRecovery';
import MultiServicePreparationPanel from '../components/services/MultiServicePreparationPanel';
import { Link, useSearchParams } from 'react-router-dom';
import { loadDirectoryServices, retryAnnouncement } from '../services/directoryLoadService';
import ServiceCard from '../components/ServiceCard';
import RegionalDirectoryStatus from '../components/services/RegionalDirectoryStatus';
import FilterToolbar from '../components/services/FilterToolbar';
import LifeSituationDiscoveryWizard from '../components/services/LifeSituationDiscoveryWizard';
import '../components/services/LifeSituationDiscoveryWizard.css';
import SchemeDeadlineTracker from '../components/services/SchemeDeadlineTracker';
import GovernmentResponsibilityExplainer from '../components/services/GovernmentResponsibilityExplainer';
import StateServiceLandingPanel from '../components/services/StateServiceLandingPanel';
import StateServiceCoverageMatrix from '../components/services/StateServiceCoverageMatrix';
import QuickFilterPresets from '../components/services/QuickFilterPresets';
import { QUICK_PRESETS } from '../components/services/quickPresets';
import DirectoryStatePanel from '../components/services/DirectoryStatePanel';
import SearchAnalyticsBar from '../components/services/SearchAnalyticsBar';
import ServiceComparisonModal from '../components/services/ServiceComparisonModal';
import ComparisonFloatingTray from '../components/services/ComparisonFloatingTray';
import { comparisonService, MAX_COMPARE_LIMIT } from '../services/comparisonService';
import { getSearchSuggestions, rankAndFilterServices } from '../services/searchRankingEngine';
import StandardPageHeader from '../components/common/StandardPageHeader';
import { Layers, Scale, Building2 } from 'lucide-react';
import {
  parseServiceFilters,
  normalizeSearchQuery,
  buildShareableDirectoryUrl,
  isSensitiveShareText,
  listOmittedShareFilters,
} from '../utils/searchParams';
import { parseJurisdictionFilters } from '../services/jurisdictionService';
import RtiBuilderModal from '../components/services/RtiBuilderModal';
import GrievanceClassificationRouterModal from '../components/grievance/GrievanceClassificationRouterModal';
import DirectoryKeyboardHelp from '../components/services/DirectoryKeyboardHelp';
import SelectedServicesCsvExportControl from '../components/services/SelectedServicesCsvExportControl';
import CategoryBreadcrumbs from '../components/services/CategoryBreadcrumbs';
import DirectoryShareLink from '../components/services/DirectoryShareLink';
import RecentServicesPanel from '../components/services/RecentServicesPanel';
import { PERSONAL_DETAILS_NOTICE } from '../services/directoryShareLinkService';
import { parseServiceComparisonUrl } from '../utils/serviceComparisonShare';
import { getFilterAnnouncement, sanitizeServiceFilterParams } from '../utils/serviceFilterUrlState';

const CHIP_LINK_STYLE = {
  padding: '0.55rem 1.25rem',
  borderRadius: '99px',
  border: '1px solid var(--border-main)',
  background: 'var(--bg-surface)',
  color: 'var(--text-primary)',
  fontWeight: 700,
  fontSize: '0.85rem',
  display: 'inline-flex',
  alignItems: 'center',
};

const UTILITY_LINKS = [
  { to: '/learn/road-blackspot-budget-outcome', label: 'Road blackspot budget and outcome monitor' },
  { to: '/accessible-shelters', label: 'Accessible emergency shelters', variant: 'button' },
  { to: '/policy-comments', label: 'Public consultation comments', variant: 'button' },
  { to: '/device-support', label: 'Assistive device repair and support', variant: 'button' },
  { to: '/childcare-explorer', label: 'Public childcare and inspections', variant: 'button' },
  { to: '/facility-standards', label: 'Compare cremation and burial services', variant: 'button' },
  { to: '/workplace-accommodation', label: 'Workplace accommodation and grievances', variant: 'button' },
  { to: '/bereavement-planner', label: 'Funeral and bereavement checklist', variant: 'button' },
  { to: '/public-consultation-workspace', label: 'Public consultation evidence workspace', variant: 'button' },
  { to: '/assistive-device-lifecycle', label: 'Assistive device support', variant: 'button' },
  { to: '/accessible-shelter-readiness', label: 'Accessible shelter readiness', variant: 'button' },
  { to: '/interstate-welfare-handover', label: 'Family service handoff', variant: 'button' },
  { to: '/transit-concessions', label: 'Public transport concessions' },
  { to: '/bus-pass-navigator', label: 'Bus pass eligibility, renewal & dispute navigator' },
  { to: '/community-hall-dispute-assistant', label: 'Community hall booking, fee & cancellation dispute assistant' },
  { to: '/fare-revision-explainer', label: 'Public transport fare revisions' },
  { to: '/early-intervention-directory', label: 'Early intervention & disability support' },
  { to: '/ddrs-directory', label: 'DDRS rehabilitation providers' },
  { to: '/product-recalls', label: 'Consumer product recalls & alerts' },
  { to: '/veterinary-services', label: 'Public veterinary services', variant: 'button' },
  { to: '/inclusive-education-locator', label: 'Inclusive Education Locator' },
  { to: '/unclaimed-property-guide', label: 'Unclaimed Property Notice Guide' },
  { to: '/school-transfer-guide', label: 'School Transfer & Equivalence Guide' },
  { to: '/exam-accommodation-planner', label: 'Exam Accommodation Planner' },
  { to: '/caregiver-benefits', label: 'Caregiver & high-support benefits' },
  { to: '/samarth-navigator', label: 'Samarth residential & respite care' },
  { to: '/gharaunda-guide', label: 'Gharaunda adult group-home guide' },
  { to: '/legal-guardianship-planner', label: 'National Trust legal guardianship (LLC)' },
  { to: '/women-disability-support', label: 'Girls & women with disabilities support' },
  { to: '/workplace-accommodation', label: 'Workplace accommodation requests', variant: 'button' },
  { to: '/disability-grievance-navigator', label: 'Disability grievance & commissioner navigator' },
  { to: '/niramaya-guide', label: 'Niramaya Health Insurance Guide' },
  { to: '/pwd-disaster-support', label: 'PwD Disaster & Assistive-Device Support' },
  { to: '/public-health-insurance-guide', label: 'Disability Public Health & Insurance Guide' },
  { to: '/disability-tax-deduction', label: 'Disability Tax Deduction Assistant' },
  { to: '/public-works-tracker', label: 'Public Works Milestone Tracker' },
  { to: '/road-excavation-tracker', label: 'Road Excavation Permit and Post-Work Restoration Compliance Tracker' },
  { to: '/public-toilet-audit-network', label: 'Public Toilet Availability, Accessibility & Maintenance Audit Network' },
  { to: '/parking-fee-dispute', label: 'Municipal Parking Fee Dispute & Digital Receipt Verification Assistant' },
  { to: '/scholarship-reconciliation', label: 'Scholarship reconciliation & verification' },
  { to: '/cooperative-housing', label: 'Cooperative Housing, Audit Guide & Registrar Prep' },
  { to: '/lpg-delivery-subsidy-guide', label: 'LPG Delivery & Subsidy Troubleshooting' },
  { to: '/public-housing-allotment', label: 'Public Housing Draw & Waitlist Explorer' },
  { to: '/tenant-deposit-dispute', label: 'Tenant Deposit Dispute & Legal Aid Guide' },
  { to: '/fisherfolk-closure-relief', label: 'Fisherfolk Seasonal Closure Relief & Marine Accident Support Navigator' },
  { to: '/irrigation-canal', label: 'Irrigation Canal Rotation & Water Access Grievance' },
  { to: '/inland-waterways', label: 'Inland Waterway Terminals & Cargo Notices' },
  { to: '/drainage-catchment-audit', label: 'Drainage Catchment & Desilting Audit' },
  { to: '/public-childcare-explorer', label: 'Public Childcare & Inspection Explorer' },
  { to: '/anganwadi-supply-navigator', label: 'Anganwadi Service Delivery & Nutrition Supply Navigator' },
  { to: '/school-midday-meal-oversight', label: 'School Midday Meal Quality & Delivery Oversight Portal' },
  { to: '/school-meal-inspection-register', label: 'Public Government School Meal Quality Inspection & Corrective Action Register' },
  { to: '/footpath-resolution', label: 'Footpath Encroachment & Accessible Walking Route Resolution Planner' },

  { to: '/pension-family-transition', label: 'Public Government Pension Family Benefit Transition & Document Readiness Planner' },

  { to: '/traffic-signal-junction-safety', label: 'Traffic Signal Failure & Junction Safety Incident Coordination System' },


  { to: '/traffic-echallan-review', label: 'Traffic E-Challan Evidence Review & Grievance Preparation Workspace' },
  { to: '/market-fire-safety-tracker', label: 'Local Market Fire Safety Inspection & Corrective Action Transparency Tracker' },

  { to: '/cemetery-navigator', label: 'Cemetery Land Record & Grievance Navigator' },
  { to: '/data-quality-lineage', label: 'Data Quality & Version Lineage' },
  { to: '/product-safety-workspace', label: 'Product Safety & Regulator Routing' },
  { to: '/consumer-facilitation-directory', label: 'Consumer Facilitation Directory' },
  { to: '/mediation-directory', label: 'Mediation Directory & Suitability Guide' },
  { to: '/crematorium-environmental-compliance', label: 'Crematorium Environmental Information' },
  { to: '/weighbridge-calibration-guide', label: 'Weighbridge calibration & measurement guide' },
  { to: '/street-vendor-hygiene-directory', label: 'Street food vendor hygiene training & municipal support directory' },
  { to: '/urban-tree-census-register', label: 'Urban tree census, pruning permission & citizen objection register' },

  { to: '/municipal-abc-coverage-map', label: 'Municipal ABC programme coverage & sterilization transparency map' },

  { to: '/animal-bite-official-care-locator', label: 'Stray animal bite incident referral & municipal coordination' },

  { to: '/pds-weighing-scale-tracker', label: 'PDS weighing scale verification & complaint tracker' },
  { to: '/pds-epos-case-builder', label: 'PDS ePoS transaction failure & ration denial case builder' },
  { to: '/packaged-goods-evidence-guide', label: 'Packaged goods overcharge & short-weight guide' },
  { to: '/market-auction-transparency', label: 'Agricultural market auction & trader licence transparency' },
  { to: '/university-affiliation-monitor', label: 'University affiliation & course intake monitor' },
  { to: '/inland-port-customs-directory', label: 'Inland port customs facilitation directory & notice tracker' },
  { to: '/agricultural-procurement-dispute', label: 'Agricultural procurement dispute preparation' },
  { to: '/crop-loss-compensation-tracker', label: 'Agricultural Crop-Loss Compensation Evidence & Multi-Agency Claim Tracker' },
  { to: '/utility-meter-evidence', label: 'Meter reading & bill correction evidence' },
  { to: '/planned-shutdown-monitor', label: 'Planned shutdown & restoration monitor' },
  { to: '/benefit-payment-reversal', label: 'Benefit payment reversal & failed credit assistant' },
  { to: '/waterbody-safety-directory', label: 'Waterbody Safety & Access Notices' },
  { to: '/government-school-building-safety', label: 'Government School Building Safety & Essential Facilities Audit' },
  { to: '/government-college-anti-ragging-navigator', label: 'Public Government College Anti-Ragging Complaint Process and Support Referral Navigator' },
  { to: '/community-pond-encroachment', label: 'Community Pond Encroachment Evidence & Restoration Follow-Up' },
  { to: '/apprenticeship-compliance-explorer', label: 'Apprenticeship Compliance & Evidence Explorer' },
  { to: '/msw-facility-compliance', label: 'MSW Processing Facility Compliance Disclosure Explorer' },
  { to: '/streetlight-repair-monitor', label: 'Streetlight Failure Mapping & Repair Service-Level Monitor' },
];

const Services = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [comparedServices, setComparedServices] = useState(() => comparisonService.getComparedServices());
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [isRtiModalOpen, setIsRtiModalOpen] = useState(false);
  const [isGrievanceRouterOpen, setIsGrievanceRouterOpen] = useState(false);

  const [compareNotice, setCompareNotice] = useState('');
  const comparedIds = comparedServices.map((s) => s.id);
  const compareFull = comparedServices.length >= MAX_COMPARE_LIMIT;

  const handleToggleCompare = (id) => {
    if (comparisonService.isCompared(id)) {
      comparisonService.removeService(id);
      setCompareNotice('Removed from comparison.');
    } else {
      const res = comparisonService.addService(id);
      setCompareNotice(
        res.success ? 'Added to comparison.' : `You can compare up to ${MAX_COMPARE_LIMIT} services. Remove one first.`
      );
    }
    setComparedServices(comparisonService.getComparedServices());
  };

  const handleRemoveCompared = (id) => {
    comparisonService.removeService(id);
    setComparedServices(comparisonService.getComparedServices());
    setCompareNotice('Removed from comparison.');
  };

  const handleClearCompared = () => {
    comparisonService.clearAll();
    setComparedServices([]);
    setCompareNotice('Comparison cleared.');
  };

  const [directoryState, setDirectoryState] = useState(loadDirectoryServices);
  const [directoryAnnouncement, setDirectoryAnnouncement] = useState('');
  const allServices = Array.isArray(directoryState?.services)
    ? directoryState.services.filter((service) => service && typeof service === 'object' && typeof service.id === 'string' && service.id.trim())
    : [];

  const resultsRef = useRef(null);
  const failedRetries = useRef(0);
  const [focusResultsRequest, setFocusResultsRequest] = useState(0);
  useEffect(() => {
    if (focusResultsRequest > 0) resultsRef.current?.focus();
  }, [focusResultsRequest]);

  const handleRetryLoad = () => {
    const result = loadDirectoryServices();
    failedRetries.current = result.status === 'ready' ? 0 : failedRetries.current + 1;
    setDirectoryState(result);
    setDirectoryAnnouncement(retryAnnouncement(result, failedRetries.current));
    if (result.status === 'ready') setFocusResultsRequest((n) => n + 1);
  };

  const categories = useMemo(() => {
    return ['All', ...new Set(allServices.map((s) => s.category))];
  }, [allServices]);

  const departments = useMemo(() => {
    return [...new Set(allServices.map((s) => s.department).filter(Boolean))];
  }, [allServices]);

  const restoredComparisonRef = useRef('');
  useEffect(() => {
    const sharedValue = searchParams.get('compare');
    if (!sharedValue || restoredComparisonRef.current === sharedValue) return;
    restoredComparisonRef.current = sharedValue;
    const parsed = parseServiceComparisonUrl(
      `/services?compare=${encodeURIComponent(sharedValue)}`,
      allServices.map((service) => service.id)
    );
    if (parsed.ids.length) {
      comparisonService.replaceSelection(parsed.ids);
      setComparedServices(comparisonService.getComparedServices());
      setCompareNotice(
        parsed.invalid.length
          ? 'Some unavailable service IDs were ignored while restoring this comparison.'
          : 'Shared comparison restored from this link.'
      );
    }
  }, [searchParams, allServices]);

  const [lifeWizardOpen, setLifeWizardOpen] = useState(false);
  const [filterUrlAnnouncement, setFilterUrlAnnouncement] = useState('');
  useEffect(() => {
    const safeParams = sanitizeServiceFilterParams(searchParams, { categories, departments });
    setFilterUrlAnnouncement(getFilterAnnouncement(Object.fromEntries(safeParams.entries())));
  }, [searchParams, categories, departments]);

  const {
    searchQuery,
    category: activeCategory,
    department: selectedDepartment,
    mode: selectedMode,
    eligibility: eligibilityQuery,
    difficulty: selectedDifficulty,
    fee: selectedFee,
    speed: selectedSpeed,
    sortBy,
  } = useMemo(
    () => parseServiceFilters(searchParams, { categories, departments }),
    [searchParams, categories, departments]
  );

  const deferredSearchQuery = useDeferredValue(searchQuery);
  const isSearchPending = searchQuery !== deferredSearchQuery;
  const searchStatusText = isSearchPending
    ? 'Updating service results…'
    : 'Service results are up to date.';

  const selectedBeneficiary = searchParams.get('beneficiary') || 'All';
  const selectedScope = searchParams.get('scope') || 'All';

  const {
    state: selectedState,
    district: selectedDistrict,
    districtOptions,
  } = useMemo(() => parseJurisdictionFilters(searchParams, allServices), [searchParams, allServices]);

  const searchSuggestions = useMemo(
    () => getSearchSuggestions(allServices, searchQuery),
    [allServices, searchQuery]
  );

  const updateParam = (key, value, defaultValue = 'All', { replace = false } = {}) => {
    const nextParams = new URLSearchParams(searchParams);
    if (!value || value === defaultValue || value === '') {
      nextParams.delete(key);
    } else {
      nextParams.set(key, value);
    }
    setSearchParams(nextParams, { replace });
  };

  const [personalDetailsNotice, setPersonalDetailsNotice] = useState('');
  const updateFreeTextParam = (key, value) => {
    if (isSensitiveShareText(value)) {
      setPersonalDetailsNotice(PERSONAL_DETAILS_NOTICE);
      return;
    }
    setPersonalDetailsNotice('');
    updateParam(key, value, '', { replace: true });
  };

  const handleCategoryChange = (cat) => updateParam('cat', cat, 'All');
  const handleSearchChange = (query) => updateFreeTextParam('q', normalizeSearchQuery(query));
  const handleModeChange = (mode) => updateParam('mode', mode, 'All');
  const handleEligibilityChange = (value) => updateFreeTextParam('elig', value);
  const handleDifficultyChange = (diff) => updateParam('diff', diff, 'All');
  const handleDepartmentChange = (dept) => updateParam('dept', dept, 'All');
  const handleStateChange = (state) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('district');
    if (!state || state === 'All') nextParams.delete('state');
    else nextParams.set('state', state);
    setSearchParams(nextParams, { replace: false });
  };
  const handleDistrictChange = (district) => updateParam('district', district, 'All');
  const handleFeeChange = (fee) => updateParam('fee', fee, 'All');
  const handleSpeedChange = (speed) => updateParam('speed', speed, 'All');
  const handleSortChange = (sort) => updateParam('sort', sort, 'relevance');

  const handleSelectPreset = (preset) => {
    if (!preset) {
      handleResetFilters();
      return;
    }
    const nextParams = new URLSearchParams(searchParams);
    Object.entries(preset.filterParams).forEach(([k, v]) => {
      nextParams.set(k, v);
    });
    setSearchParams(nextParams, { replace: false });
  };

  const activePresetId = useMemo(() => {
    for (const preset of QUICK_PRESETS) {
      const match = Object.entries(preset.filterParams).every(([k, v]) => searchParams.get(k) === v);
      if (match) return preset.id;
    }
    return null;
  }, [searchParams]);

  const handleResetFilters = () => {
    setPersonalDetailsNotice('');
    setSearchParams({}, { replace: false });
    setDirectoryAnnouncement('All directory filters reset.');
  };

  const buildShareLink = () => {
    const filters = {
      searchQuery,
      category: activeCategory,
      department: selectedDepartment,
      mode: selectedMode,
      eligibility: eligibilityQuery,
      difficulty: selectedDifficulty,
      fee: selectedFee,
      speed: selectedSpeed,
      sortBy,
      state: selectedState,
      district: selectedDistrict,
    };
    const sharePath = buildShareableDirectoryUrl('/services', filters, { categories, departments });
    const url = typeof window !== 'undefined' ? `${window.location.origin}${sharePath}` : sharePath;
    return { url, omitted: listOmittedShareFilters(filters) };
  };

  const handleSelectChip = (chip) => {
    const nextParams = new URLSearchParams(searchParams);
    if (chip.query) nextParams.set('q', chip.query);
    if (chip.feeType) nextParams.set('fee', chip.feeType);
    if (chip.speed) nextParams.set('speed', chip.speed);
    setSearchParams(nextParams, { replace: true });
  };

  const hasFilterFacets = Boolean(
    activeCategory !== 'All' ||
      selectedMode !== 'All' ||
      eligibilityQuery.trim() !== '' ||
      selectedDifficulty !== 'All' ||
      selectedDepartment !== 'All' ||
      selectedFee !== 'All' ||
      selectedSpeed !== 'All' ||
      selectedState !== 'All' ||
      selectedDistrict !== 'All' ||
      selectedBeneficiary !== 'All' ||
      selectedScope !== 'All'
  );

  const hasActiveFilters = Boolean(hasFilterFacets || searchQuery || sortBy !== 'relevance');

  const filteredServices = useMemo(() => {
    const ranked = rankAndFilterServices(allServices, {
      searchQuery: deferredSearchQuery,
      category: activeCategory,
      department: selectedDepartment,
      mode: selectedMode,
      eligibility: eligibilityQuery,
      difficulty: selectedDifficulty,
      feeType: selectedFee,
      speedFilter: selectedSpeed,
      state: selectedState,
      district: selectedDistrict,
      sortBy,
    });
    return ranked.filter((service) => {
      const rawBeneficiaries =
        service.beneficiaryGroup || service.targetBeneficiaries || service.beneficiaries || [];
      const beneficiaries = (Array.isArray(rawBeneficiaries) ? rawBeneficiaries : [rawBeneficiaries])
        .filter((value) => typeof value === 'string')
        .map((value) => value.toLowerCase());
      const beneficiaryMatch =
        selectedBeneficiary === 'All' ||
        beneficiaries.some((value) => value.includes(selectedBeneficiary.toLowerCase()));
      const level =
        typeof service.jurisdiction === 'object'
          ? service.jurisdiction?.level
          : String(service.jurisdiction || '').toLowerCase() === 'national'
            ? 'national'
            : 'state';
      const scopeMatch =
        selectedScope === 'All' ||
        (selectedScope === 'Central'
          ? level === 'national'
          : selectedScope === 'State'
            ? level === 'state' || level === 'district'
            : level === 'local');
      return beneficiaryMatch && scopeMatch;
    });
  }, [
    allServices,
    deferredSearchQuery,
    activeCategory,
    selectedDepartment,
    selectedMode,
    eligibilityQuery,
    selectedDifficulty,
    selectedFee,
    selectedSpeed,
    selectedState,
    selectedDistrict,
    selectedBeneficiary,
    selectedScope,
    sortBy,
  ]);

  return (
    <div
      className="section services-page-container animate-fade-in"
      style={{
        paddingTop: '2rem',
        paddingBottom: comparedServices.length > 0 ? '12rem' : '6rem',
      }}
    >
      <style>{`
.service-search-loading-status{display:block;min-height:1.25rem;line-height:1.5;overflow-wrap:anywhere;color:var(--text-secondary);font-size:.82rem}
.service-search-loading-status span{display:inline-flex;align-items:center;gap:.45rem;max-width:100%;white-space:normal}
.service-search-loading-dot{width:.55rem;height:.55rem;flex:0 0 auto;border-radius:50%;border:1px solid var(--accent-main);background:var(--accent-main);display:inline-block}
.services-page-container [aria-busy="true"]{cursor:progress}
.services-page-container [aria-busy="true"] .service-card{opacity:.78;pointer-events:none;transition:opacity .12s ease}
.services-page-container [aria-busy="false"] .service-card{opacity:1}
@keyframes service-search-pulse{from{opacity:.35;transform:scale(.85)}to{opacity:1;transform:scale(1.1)}}
.services-page-container [aria-busy="true"] .service-search-loading-dot{animation:service-search-pulse 1s ease-in-out infinite alternate}
.service-search-loading-status{max-width:100%;overflow-wrap:anywhere;min-width:0;white-space:normal}
.service-search-loading-status[aria-live="polite"]{contain:layout style}
.service-search-loading-status[role="status"]{contain:layout style}
.service-search-loading-status:empty{display:block;min-height:1.25rem}
.service-search-loading-dot{vertical-align:middle}
@media(max-width:640px){.service-search-loading-status{font-size:.78rem;padding-inline:.25rem}}
@media(max-width:480px){.service-search-loading-status{font-size:.76rem;line-height:1.5}}
@media(max-width:420px){.service-search-loading-status{font-size:.76rem;margin-block:.35rem}}
@media(max-width:360px){.service-search-loading-status{font-size:.72rem}}
@media(prefers-reduced-motion:reduce){.services-page-container [aria-busy="true"] .service-card,.services-page-container [aria-busy="true"] .service-search-loading-dot{transition:none;animation:none}}
@media(prefers-contrast:more){.service-search-loading-status{font-weight:800}}
@media(forced-colors:active){.service-search-loading-status{color:CanvasText}.service-search-loading-dot{background:CanvasText;border:1px solid CanvasText}}
      `}</style>
      <div className="container">
        <StandardPageHeader
          eyebrow="Verified Citizen Portals & Guides"
          eyebrowIcon={<Layers size={16} />}
          badgeText="Central & State"
          badgeType="accent"
          title="Public Services Directory"
          subtitle="Find step-by-step procedures, required documents, authority contacts, and fee breakdowns for central and state public services."
          maxWidth="700px"
        >
          <div
            className="services-utility-actions"
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '0.85rem',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              onClick={() => setIsRtiModalOpen(true)}
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid rgba(37, 99, 235, 0.4)',
                background: 'rgba(37, 99, 235, 0.08)',
                color: '#2563eb',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 4px rgba(37, 99, 235, 0.08)',
                transition: 'all 0.2s ease',
              }}
            >
              <Scale size={15} />
              <span>Citizen RTI Request Builder (Section 6(1))</span>
            </button>

            <button
              type="button"
              onClick={() => setIsGrievanceRouterOpen(true)}
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid rgba(234, 88, 12, 0.4)',
                background: 'rgba(234, 88, 12, 0.08)',
                color: '#ea580c',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 4px rgba(234, 88, 12, 0.08)',
                transition: 'all 0.2s ease',
              }}
            >
              <Building2 size={15} />
              <span>Civic Grievance &amp; Department Router</span>
          
  </button>
           <Link className="btn btn-secondary" to="/accessible-shelters">Accessible emergency shelters</Link>
            <Link className="btn btn-secondary" to="/policy-comments">
              Public consultation comments
            </Link>
            <Link className="btn btn-secondary" to="/device-support">
              Assistive device repair and support
            </Link>
            <Link className="btn btn-secondary" to="/childcare-explorer">
              Public childcare and inspections
            </Link>
            <Link className="btn btn-secondary" to="/facility-standards">
              Compare cremation and burial services
            </Link>
            <Link className="btn btn-secondary" to="/workplace-accommodation">
              Workplace accommodation and grievances
            </Link>
            <Link className="btn btn-secondary" to="/bereavement-planner">
              Funeral and bereavement checklist
            </Link>
            <Link className="btn btn-secondary" to="/public-consultation-workspace">
              Public consultation evidence workspace
            </Link>
            <Link className="btn btn-secondary" to="/assistive-device-lifecycle">
              Assistive device support
            </Link>
            <Link className="btn btn-secondary" to="/accessible-shelter-readiness">
              Accessible shelter readiness
            </Link>
            <Link className="btn btn-secondary" to="/interstate-welfare-handover">
              Family service handoff
            </Link>
            <Link
              to="/transit-concessions"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public transport concessions
            </Link>
            <Link
              to="/bus-pass-navigator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Bus pass eligibility, renewal &amp; dispute navigator
            </Link>
            <Link
              to="/community-hall-dispute-assistant"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Community hall booking, fee &amp; cancellation dispute assistant
            </Link>
            <Link
              to="/fare-revision-explainer"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public transport fare revisions
            </Link>
            <Link
              to="/early-intervention-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Early intervention &amp; disability support
            </Link>
            <Link
              to="/ddrs-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              DDRS rehabilitation providers
            </Link>
            <Link
              to="/product-recalls"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Consumer product recalls &amp; alerts
            </Link>
            <Link className="btn btn-secondary" to="/veterinary-services">
              Public veterinary services
            </Link>
            <Link
              to="/inclusive-education-locator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Inclusive Education Locator
            </Link>
            <Link
              to="/unclaimed-property-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Unclaimed Property Notice Guide
            </Link>
            <Link
              to="/school-transfer-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              School Transfer &amp; Equivalence Guide
            </Link>
            <Link
              to="/exam-accommodation-planner"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Exam Accommodation Planner
            </Link>
            <Link
              to="/guides/student-exam-revaluation"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Exam Revaluation &amp; Answer Script Planner
            </Link>
            <Link
              to="/caregiver-benefits"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Caregiver &amp; high-support benefits
            </Link>
            <Link
              to="/samarth-navigator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Samarth residential &amp; respite care
            </Link>
            <Link
              to="/gharaunda-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Gharaunda adult group-home guide
            </Link>
            <Link
              to="/legal-guardianship-planner"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              National Trust legal guardianship (LLC)
            </Link>
            <Link
              to="/women-disability-support"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Girls &amp; women with disabilities support
            </Link>
            <Link className="btn btn-secondary" to="/workplace-accommodation">
              Workplace accommodation requests
            </Link>
            <Link
              to="/disability-grievance-navigator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Disability grievance &amp; commissioner navigator
            </Link>
            <Link
              to="/niramaya-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Niramaya Health Insurance Guide
            </Link>
            <Link
              to="/pwd-disaster-support"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              PwD Disaster &amp; Assistive-Device Support
            </Link>
            <Link
              to="/public-health-insurance-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Disability Public Health &amp; Insurance Guide
            </Link>
            <Link
              to="/disability-tax-deduction"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Disability Tax Deduction Assistant
            </Link>
            <Link
              to="/public-works-tracker"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public Works Milestone Tracker
            </Link>
            <Link
              to="/scholarship-reconciliation"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Scholarship reconciliation &amp; verification
            </Link>
            <Link
              to="/cooperative-housing"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Cooperative Housing, Audit Guide &amp; Registrar Prep
            </Link>
            <Link
              to="/lpg-delivery-subsidy-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              LPG Delivery &amp; Subsidy Troubleshooting
            </Link>
            <Link
              to="/public-housing-allotment"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public Housing Draw &amp; Waitlist Explorer
            </Link>
            <Link
              to="/irrigation-canal"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Irrigation Canal Rotation &amp; Water Access Grievance
            </Link>
            <Link
              to="/drainage-catchment-audit"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Drainage Catchment &amp; Desilting Audit
            </Link>
            <Link
              to="/public-childcare-explorer"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public Childcare &amp; Inspection Explorer
            </Link>
            <Link
              to="/cemetery-navigator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Cemetery Land Record &amp; Grievance Navigator
            </Link>
            <Link
              to="/data-quality-lineage"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Data Quality &amp; Version Lineage
            </Link>
            <Link
              to="/product-safety-workspace"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Product Safety &amp; Regulator Routing
            </Link>
            <Link
              to="/mediation-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Mediation Directory &amp; Suitability Guide
            </Link>
            <Link
              to="/crematorium-environmental-compliance"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Crematorium Environmental Information
            </Link>
            <Link
              to="/weighbridge-calibration-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Weighbridge calibration &amp; measurement guide
            </Link>
            <Link
              to="/market-auction-transparency"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Agricultural market auction &amp; trader licence transparency
            </Link>
            <Link
              to="/inland-port-customs-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Inland port customs facilitation directory &amp; notice tracker
            </Link>
            <Link
              to="/agricultural-procurement-dispute"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Agricultural procurement dispute preparation
            </Link>
            <Link
              to="/utility-meter-evidence"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Meter reading &amp; bill correction evidence
            </Link>
            <Link
              to="/planned-shutdown-monitor"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Planned shutdown &amp; restoration monitor
            </Link>
            <Link
              to="/benefit-payment-reversal"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Benefit payment reversal &amp; failed credit assistant
            </Link>
            <Link
              to="/waterbody-safety-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Waterbody Safety &amp; Access Notices
            </Link>
            <Link
              to="/apprenticeship-compliance-explorer"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Apprenticeship Compliance &amp; Evidence Explorer
            </Link>


            <Link className="btn btn-secondary" to="/accessible-shelters">Accessible emergency shelters</Link>
            <Link className="btn btn-secondary" to="/policy-comments">
              Public consultation comments
            </Link>
            <Link className="btn btn-secondary" to="/device-support">
              Assistive device repair and support
            </Link>
            <Link className="btn btn-secondary" to="/childcare-explorer">
              Public childcare and inspections
            </Link>
            <Link className="btn btn-secondary" to="/facility-standards">
              Compare cremation and burial services
            </Link>
            <Link className="btn btn-secondary" to="/workplace-accommodation">
              Workplace accommodation and grievances
            </Link>
            <Link className="btn btn-secondary" to="/bereavement-planner">
              Funeral and bereavement checklist
            </Link>
            <Link className="btn btn-secondary" to="/public-consultation-workspace">
              Public consultation evidence workspace
            </Link>
            <Link className="btn btn-secondary" to="/assistive-device-lifecycle">
              Assistive device support
            </Link>
            <Link className="btn btn-secondary" to="/accessible-shelter-readiness">
              Accessible shelter readiness
            </Link>
            <Link className="btn btn-secondary" to="/interstate-welfare-handover">
              Family service handoff
            </Link>
            <Link
              to="/transit-concessions"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public transport concessions
            </Link>
            <Link
              to="/bus-pass-navigator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Bus pass eligibility, renewal &amp; dispute navigator
            </Link>
            <Link
              to="/community-hall-dispute-assistant"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Community hall booking, fee &amp; cancellation dispute assistant
            </Link>
            <Link
              to="/fare-revision-explainer"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public transport fare revisions
            </Link>
            <Link
              to="/early-intervention-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Early intervention &amp; disability support
            </Link>
            <Link
              to="/ddrs-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              DDRS rehabilitation providers
            </Link>
            <Link
              to="/product-recalls"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Consumer product recalls &amp; alerts
            </Link>
            <Link className="btn btn-secondary" to="/veterinary-services">
              Public veterinary services
            </Link>
            <Link
              to="/inclusive-education-locator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Inclusive Education Locator
            </Link>
            <Link
              to="/unclaimed-property-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Unclaimed Property Notice Guide
            </Link>
            <Link
              to="/school-transfer-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              School Transfer &amp; Equivalence Guide
            </Link>
            <Link
              to="/college-migration-eligibility-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              University Migration &amp; Recognition Checklist
            </Link>
            <Link
              to="/exam-accommodation-planner"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Exam Accommodation Planner
            </Link>
            <Link
              to="/caregiver-benefits"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Caregiver &amp; high-support benefits
            </Link>
            <Link
              to="/samarth-navigator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Samarth residential &amp; respite care
            </Link>
            <Link
              to="/gharaunda-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Gharaunda adult group-home guide
            </Link>
            <Link
              to="/legal-guardianship-planner"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              National Trust legal guardianship (LLC)
            </Link>
            <Link
              to="/women-disability-support"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Girls &amp; women with disabilities support
            </Link>
            <Link className="btn btn-secondary" to="/workplace-accommodation">
              Workplace accommodation requests
            </Link>
            <Link
              to="/disability-grievance-navigator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Disability grievance &amp; commissioner navigator
            </Link>
            <Link
              to="/niramaya-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Niramaya Health Insurance Guide
            </Link>
            <Link
              to="/pwd-disaster-support"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              PwD Disaster &amp; Assistive-Device Support
            </Link>
            <Link
              to="/public-health-insurance-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Disability Public Health &amp; Insurance Guide
            </Link>
            <Link
              to="/disability-tax-deduction"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Disability Tax Deduction Assistant
            </Link>
            <Link
              to="/public-works-tracker"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public Works Milestone Tracker
            </Link>
            <Link
              to="/scholarship-reconciliation"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Scholarship reconciliation &amp; verification
            </Link>
            <Link
              to="/cooperative-housing"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Cooperative Housing, Audit Guide &amp; Registrar Prep
            </Link>
            <Link
              to="/lpg-delivery-subsidy-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              LPG Delivery &amp; Subsidy Troubleshooting
            </Link>
            <Link
              to="/public-housing-allotment"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public Housing Draw &amp; Waitlist Explorer
            </Link>
            <Link
              to="/irrigation-canal"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Irrigation Canal Rotation &amp; Water Access Grievance
            </Link>
            <Link
              to="/drainage-catchment-audit"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Drainage Catchment &amp; Desilting Audit
            </Link>
            <Link
              to="/public-childcare-explorer"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Public Childcare &amp; Inspection Explorer
            </Link>
            <Link
              to="/cemetery-navigator"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Cemetery Land Record &amp; Grievance Navigator
            </Link>
            <Link
              to="/data-quality-lineage"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Data Quality &amp; Version Lineage
            </Link>
            <Link
              to="/product-safety-workspace"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Product Safety &amp; Regulator Routing
            </Link>
            <Link
              to="/mediation-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Mediation Directory &amp; Suitability Guide
            </Link>
            <Link
              to="/crematorium-environmental-compliance"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Crematorium Environmental Information
            </Link>
            <Link
              to="/weighbridge-calibration-guide"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Weighbridge calibration &amp; measurement guide
            </Link>
            <Link
              to="/market-auction-transparency"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Agricultural market auction &amp; trader licence transparency
            </Link>
            <Link
              to="/inland-port-customs-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Inland port customs facilitation directory &amp; notice tracker
            </Link>
            <Link
              to="/agricultural-procurement-dispute"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Agricultural procurement dispute preparation
            </Link>
            <Link
              to="/utility-meter-evidence"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Meter reading &amp; bill correction evidence
            </Link>
            <Link
              to="/planned-shutdown-monitor"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Planned shutdown &amp; restoration monitor
            </Link>
            <Link
              to="/benefit-payment-reversal"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Benefit payment reversal &amp; failed credit assistant
            </Link>
            <Link
              to="/waterbody-safety-directory"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Waterbody Safety &amp; Access Notices
            </Link>
            <Link
              to="/apprenticeship-compliance-explorer"
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '99px',
                border: '1px solid var(--border-main)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Apprenticeship Compliance &amp; Evidence Explorer
            </Link>


            {UTILITY_LINKS.map(({ to, label, variant }) => (
              <Link
                key={`${to}-${label}`}
                to={to}
                className={variant === 'button' ? 'btn btn-secondary' : undefined}
                style={variant === 'button' ? undefined : CHIP_LINK_STYLE}
              >
                {label}
              </Link>
            ))}


            <DirectoryKeyboardHelp />
            <SelectedServicesCsvExportControl services={filteredServices} />
          </div>
        </StandardPageHeader>
        <RecentServicesPanel />

        <nav aria-label="Filter services by category" style={{ marginBottom: '1rem' }}>
          <div
            style={{
              display: 'flex',
              gap: '0.5rem',
              overflowX: 'auto',
              paddingBottom: '0.5rem',
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
            }}
          >
            {categories.map((cat) => {
              const isActive = activeCategory.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  aria-pressed={isActive}
                  style={{
                    padding: '0.5rem 1.15rem',
                    borderRadius: '99px',
                    fontWeight: '600',
                    fontSize: '0.88rem',
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    border: isActive ? '1px solid var(--accent-main)' : '1px solid var(--border-light)',
                    background: isActive ? 'var(--accent-main)' : 'var(--glass-bg)',
                    color: isActive ? 'var(--bg-main)' : 'var(--text-secondary)',
                    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                    boxShadow: isActive ? '0 4px 12px rgba(56, 189, 248, 0.25)' : 'none',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </nav>

        <SearchAnalyticsBar
          searchQuery={searchQuery}
          onSelectSuggestion={(sugg) => handleSearchChange(sugg)}
          onSelectChip={handleSelectChip}
        />

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <QuickFilterPresets activePresetId={activePresetId} onSelectPreset={handleSelectPreset} />
          <DirectoryShareLink buildLink={buildShareLink} resetKey={searchParams.toString()} />
        </div>
        <noscript>
          <form
            method="get"
            action="/services"
            style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}
          >
            <input
              type="text"
              name="q"
              defaultValue={searchQuery}
              aria-label="Search civic services"
              placeholder="Search services..."
            />
            <button type="submit">Apply Directory Filters</button>
          </form>
        </noscript>

        <p
          className={personalDetailsNotice ? undefined : 'sr-only'}
          role="status"
          aria-live="polite"
          style={
            personalDetailsNotice
              ? {
                  margin: '0.75rem 0',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.75rem',
                  border: '1px solid rgba(234, 88, 12, 0.45)',
                  background: 'rgba(234, 88, 12, 0.08)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                }
              : undefined
          }
        >
          {personalDetailsNotice}
        </p>

        <div className="life-situation-wizard-launch">
          <button type="button" className="btn btn-secondary" onClick={() => setLifeWizardOpen(true)}>
            Find services by life situation
          </button>
        </div>
        {lifeWizardOpen && (
          <LifeSituationDiscoveryWizard services={allServices} onClose={() => setLifeWizardOpen(false)} />
        )}
        <SchemeDeadlineTracker services={allServices} />
        <GovernmentResponsibilityExplainer />
        <FilterToolbar
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          searchSuggestions={searchSuggestions}
          selectedMode={selectedMode}
          onModeChange={handleModeChange}
          selectedDifficulty={selectedDifficulty}
          onDifficultyChange={handleDifficultyChange}
          departments={departments}
          selectedDepartment={selectedDepartment}
          onDepartmentChange={handleDepartmentChange}
          selectedState={selectedState}
          selectedDistrict={selectedDistrict}
          districtOptions={districtOptions}
          eligibility={eligibilityQuery}
          onEligibilityChange={handleEligibilityChange}
          onStateChange={handleStateChange}
          onDistrictChange={handleDistrictChange}
          feeType={selectedFee}
          onFeeTypeChange={handleFeeChange}
          speedFilter={selectedSpeed}
          onSpeedFilterChange={handleSpeedChange}
          sortBy={sortBy}
          onSortChange={handleSortChange}
          totalResults={filteredServices.length}
          isSearchPending={isSearchPending}
          onResetFilters={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
        />

        <RegionalDirectoryStatus services={filteredServices} />
        {selectedState !== 'All' && (
          <StateServiceLandingPanel stateName={selectedState} services={allServices} />
        )}
        <StateServiceCoverageMatrix services={allServices} />
        <ApplicationChannelDirectory services={allServices} />
        <CategoryBreadcrumbs
          category={activeCategory}
          department={selectedDepartment}
          searchParams={searchParams}
        />
        <ClearCategoryFilterAction category={activeCategory} onClear={() => handleCategoryChange('All')} />

        <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {isSearchPending ? searchStatusText : ''}
        </span>
        <div
          ref={resultsRef}
          tabIndex={-1}
          role="region"
          aria-label="Service directory results"
          aria-busy={isSearchPending}
        >
          {directoryState.status === 'loading' || directoryState.status === 'error' ? (
            <DirectoryStatePanel
              status={directoryState.status}
              hasActiveFilters={hasFilterFacets}
              onReset={handleResetFilters}
              onRetry={handleRetryLoad}
            />
          ) : filteredServices.length > 0 ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(320px, 100%), 1fr))',
                gap: '1.75rem',
              }}
            >
              {filteredServices.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  searchQuery={deferredSearchQuery}
                  isCompared={comparedIds.includes(service.id)}
                  compareDisabled={compareFull && !comparedIds.includes(service.id)}
                  onToggleCompare={handleToggleCompare}
                  showOverview
                />
              ))}
            </div>
          ) : (
            <>
              <DirectoryStatePanel
                status="empty"
                searchQuery={deferredSearchQuery}
                activeCategory={activeCategory}
                hasActiveFilters={hasFilterFacets}
                totalServices={allServices.length}
                onReset={handleResetFilters}
                onClearSearch={() => handleSearchChange('')}
              />
              <RelatedCategoryRecovery
                visible={directoryState.status === 'ready' && filteredServices.length === 0 && Boolean(deferredSearchQuery.trim())}
                searchQuery={deferredSearchQuery}
                onClear={handleResetFilters}
              />
            </>
          )}
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {directoryAnnouncement}
        </p>
        <p className="sr-only" role="status" aria-live="polite">
          {filterUrlAnnouncement}
        </p>

        <MultiServicePreparationPanel
          selectedServices={comparedServices}
          onRemoveService={handleRemoveCompared}
        />

        <ComparisonFloatingTray
          comparedServices={comparedServices}
          onOpenModal={() => setIsCompareModalOpen(true)}
          onClear={handleClearCompared}
          onRemove={handleRemoveCompared}
        />
        <p className="sr-only" role="status" aria-live="polite">
          {compareNotice}
        </p>
        {compareFull && (
          <p className="compare-limit-note">
            Comparison is full ({MAX_COMPARE_LIMIT} services). Remove one to add another.
          </p>
        )}

        <ServiceComparisonModal
          isOpen={isCompareModalOpen}
          onClose={() => setIsCompareModalOpen(false)}
          comparedServices={comparedServices}
          onRemove={handleRemoveCompared}
          onClear={handleClearCompared}
        />

        <RtiBuilderModal isOpen={isRtiModalOpen} onClose={() => setIsRtiModalOpen(false)} />

        <GrievanceClassificationRouterModal
          isOpen={isGrievanceRouterOpen}
          onClose={() => setIsGrievanceRouterOpen(false)}
        />
      </div>
    </div>
  );
};

export default Services;