/**
 * @file GovernmentSchoolBuildingChecklist.jsx
 * @description Integrated Government School Building Safety and Essential Facilities
 * Audit workspace (#4290). Supports discovery across 5 authority tiers, deterministic
 * search/filtering with context-preserving reset, configurable volatility freshness
 * blocking, 7-dimension evidence-led checklist, local EXIF/metadata-stripped evidence,
 * repair follow-up status lifecycle, review-gated editable summary export, correction/
 * appeal submission, and RBAC-enforced maintainer source governance with audit trail.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  ClipboardCheck,
  History,
  FileText,
  ShieldCheck,
  WifiOff,
  AlertTriangle,
  School,
  RefreshCw,
} from 'lucide-react';
import {
  INSPECTION_DIMENSIONS,
  DIMENSION_META,
  FRESHNESS_INTERVALS_DAYS,
  canTransitionAuditStatus,
  NON_LEGAL_FAULT_DISCLAIMER,
  EXTERNAL_SUBMISSION_NOTICE,
} from '../schemas/governmentSchoolBuildingSafetySchema.js';
import {
  GOVERNMENT_SCHOOL_SAFETY_CATALOG_VERSION,
  STATE_OPTIONS,
  JURISDICTION_AUTHORITIES,
  INITIAL_SAFETY_SOURCE_CATALOG,
  RELATED_SCHOOL_ROUTES,
} from '../data/governmentSchoolBuildingSources.js';
import {
  searchAndFilterSources,
  evaluateSourceFreshnessPolicy,
} from '../utils/sourceUtils.js';
import {
  createSchoolBuildingSafetyGovernanceEngine,
  verifyAuditChain,
} from '../../../services/governmentSchoolBuildingSafetyService.js';
import {
  createEmptyDraft,
  loadDraftState,
  saveDraftState,
  clearScopedDraft,
  purgeOnConsentWithdrawal,
  importRedactedDraftJson,
} from '../../../services/governmentSchoolBuildingSafetyStorage.js';
import { can } from '../../../services/accessControl.js';
import { getServiceFallbackStatus } from '../../../utils/translationCoverage.js';
import SchoolDirectoryTable from './SchoolDirectoryTable.jsx';
import AuditForm from './AuditForm.jsx';
import StatusTracker from './StatusTracker.jsx';
import ChecklistExport from './ChecklistExport.jsx';
import './GovernmentSchoolBuildingSafety.css';

const TABS = [
  { id: 'directory', labelKey: 'schoolBuildingSafety.tabs.directory', fallback: '1. Standards & Authorities', icon: Search },
  { id: 'checklist', labelKey: 'schoolBuildingSafety.tabs.checklist', fallback: '2. 7-Dimension Checklist', icon: ClipboardCheck },
  { id: 'followup', labelKey: 'schoolBuildingSafety.tabs.followup', fallback: '3. Repair Follow-Up', icon: History },
  { id: 'export', labelKey: 'schoolBuildingSafety.tabs.export', fallback: '4. Summary & Export', icon: FileText },
  { id: 'review', labelKey: 'schoolBuildingSafety.tabs.review', fallback: '5. Corrections & Audit', icon: ShieldCheck },
];

const JOURNEY_STEPS = [
  { step: '1. Discover & Verify', detail: 'Check school management tier and current official norms.' },
  { step: '2. Prepare Evidence', detail: 'Record 7 facility dimensions and strip photo/PDF metadata locally.' },
  { step: '3. Submission Guidance', detail: 'Review and edit your structured summary before opening an official portal.' },
  { step: '4. Follow-Up', detail: 'Track SMC, BEO/DEO, and State responses without skipping inspection steps.' },
];

const CORRECTION_REASONS = [
  { value: 'outdated_circular', label: 'Outdated circular or broken portal link' },
  { value: 'wrong_jurisdiction', label: 'Wrong authority tier or state jurisdiction' },
  { value: 'missing_authority', label: 'Missing state or local authority channel' },
  { value: 'classification_appeal', label: 'Appeal automated severity or channel classification' },
  { value: 'other_factual_mismatch', label: 'Other factual mismatch in source summary' },
];

export default function GovernmentSchoolBuildingChecklist(props) {
  const scopeKey = `${props.accountScope || 'guest-device'}:${props.initialViewState || 'ready'}:${props.initialTab || 'directory'}`;
  return <GovernmentSchoolBuildingChecklistInner key={scopeKey} {...props} />;
}

function GovernmentSchoolBuildingChecklistInner({
  accountScope = 'guest-device',
  initialViewState = 'ready', // 'ready' | 'loading' | 'empty' | 'partial_offline' | 'network_error' | 'server_error'
  initialTab = 'directory',
  initialRecords = INITIAL_SAFETY_SOURCE_CATALOG,
  referenceDate = new Date('2026-12-27T00:00:00Z'),
  language = 'en',
  isOnline = true,
  t = (_key, fallback) => fallback || _key,
  apiClient = null,
  onCopySummary = null,
  onDownloadChecklist = null,
  onShare = null,
}) {
  const loaded = useMemo(() => loadDraftState(accountScope), [accountScope]);
  const [engine] = useState(() =>
    createSchoolBuildingSafetyGovernanceEngine({
      initialRecords,
      enforceClientPermission: true,
      referenceDate,
    })
  );

  const [activeTab, setActiveTab] = useState(initialTab);
  const [viewState, setViewState] = useState(initialViewState);
  const [records, setRecords] = useState(() => engine.listAllRawRecords());
  const [liveStatusMessage, setLiveStatusMessage] = useState('');
  const [networkErrorDetail, setNetworkErrorDetail] = useState('');

  // Search & combinable filters (context-preserving reset clears only these)
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [localAuthorityFilter, setLocalAuthorityFilter] = useState('');
  const [freshnessFilter, setFreshnessFilter] = useState('all');

  // Configurable freshness interval override state
  const [intervalOverrides, setIntervalOverrides] = useState({ ...FRESHNESS_INTERVALS_DAYS });

  // Account-less consent-gated draft state
  const [consentGranted, setConsentGranted] = useState(loaded.consentGranted);
  const [draft, setDraft] = useState(loaded.draft);
  const [lastSavedAt, setLastSavedAt] = useState(loaded.draft.updatedAt);
  const [storageWarning, setStorageWarning] = useState('');
  const [lowBandwidth, setLowBandwidth] = useState(Boolean(loaded.draft.lowBandwidth));

  // Public correction / appeal form
  const [correctionTargetType, setCorrectionTargetType] = useState('source_record');
  const [correctionRecordId, setCorrectionRecordId] = useState(initialRecords[0]?.id || 'SRC-RTE-ACT-2009');
  const [correctionReason, setCorrectionReason] = useState('outdated_circular');
  const [correctionNote, setCorrectionNote] = useState('');
  const [correctionSuggestedUrl, setCorrectionSuggestedUrl] = useState('');
  const [correctionFeedback, setCorrectionFeedback] = useState(null);

  // Maintainer review & audit state
  const [selectedReviewId, setSelectedReviewId] = useState(initialRecords[0]?.id || 'SRC-RTE-ACT-2009');
  const [reviewAction, setReviewAction] = useState('approve');
  const [reviewReason, setReviewReason] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState(null);
  const [auditEntries, setAuditEntries] = useState([]);
  const [pendingCorrections, setPendingCorrections] = useState([]);

  const tabRefs = useRef({});
  const canReview = can('schoolBuildingSafety.review');
  const canAudit = can('schoolBuildingSafety.audit');
  const fallbackStatus = useMemo(() => getServiceFallbackStatus(language), [language]);

  useEffect(() => {
    if (!apiClient || initialViewState !== 'ready') return undefined;
    let cancelled = false;
    apiClient.fetchCatalog().then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setViewState('partial_offline');
        setNetworkErrorDetail(res.error || 'Live review overlay unavailable.');
        return;
      }
      if (Array.isArray(res.data?.items) && res.data.items.length > 0) {
        setRecords(res.data.items);
        setViewState(res.data.liveReviewStatus === 'unavailable' ? 'partial_offline' : 'ready');
      } else {
        setViewState('empty');
      }
      setNetworkErrorDetail('');
    });
    return () => {
      cancelled = true;
    };
  }, [apiClient, initialViewState]);

  const syncFromServer = async () => {
    if (!apiClient) {
      setViewState('ready');
      setLiveStatusMessage('Using bundled authoritative reference records.');
      return;
    }
    setViewState('loading');
    const res = await apiClient.fetchCatalog();
    if (!res.ok) {
      const nextState = res.errorType === 'server_error' ? 'server_error' : 'network_error';
      setViewState(nextState);
      setNetworkErrorDetail(res.error || 'Could not reach server catalog.');
      setLiveStatusMessage('Live catalog refresh failed; bundled official records remain available.');
      return;
    }
    if (Array.isArray(res.data?.items) && res.data.items.length > 0) {
      setRecords(res.data.items);
      setViewState(res.data.liveReviewStatus === 'unavailable' ? 'partial_offline' : 'ready');
    } else {
      setViewState('empty');
    }
    setNetworkErrorDetail('');
    setLiveStatusMessage('Catalog refreshed from server.');
  };

  const searchResult = useMemo(() => {
    if (viewState === 'empty') {
      return { items: [], rankingExplanation: '' };
    }
    return searchAndFilterSources(records, {
      query: searchQuery,
      stateCode: stateFilter,
      jurisdictionLevel: tierFilter,
      category: categoryFilter,
      localAuthority: localAuthorityFilter,
      freshnessFilter,
      referenceDate,
      intervalOverrides,
    });
  }, [
    viewState,
    records,
    searchQuery,
    stateFilter,
    tierFilter,
    categoryFilter,
    localAuthorityFilter,
    freshnessFilter,
    referenceDate,
    intervalOverrides,
  ]);

  const staleCount = useMemo(
    () =>
      records.filter((r) => !evaluateSourceFreshnessPolicy(r, referenceDate, intervalOverrides).canPresentAsCurrentVerified)
        .length,
    [records, referenceDate, intervalOverrides]
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setStateFilter('ALL');
    setTierFilter('all');
    setCategoryFilter('all');
    setLocalAuthorityFilter('');
    setFreshnessFilter('all');
    setLiveStatusMessage('Directory filters reset. Your active checklist draft and tab were preserved.');
  };

  const handleUpdateDraft = (patch) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      if (consentGranted) {
        const res = saveDraftState({ consentGranted: true, draft: next, accountScope });
        if (!res.saved) {
          setStorageWarning(
            res.reason === 'SENSITIVE_DATA_BLOCKED'
              ? 'Draft auto-save blocked because sensitive details were detected.'
              : 'Unable to persist draft locally.'
          );
        } else {
          setStorageWarning('');
          setLastSavedAt(res.draft.updatedAt);
        }
      }
      return next;
    });
  };

  const handleAddEvidence = (item) => {
    handleUpdateDraft({
      evidenceInventory: [...(draft.evidenceInventory || []), item],
    });
    setLiveStatusMessage(`Attached sanitized evidence "${item.displayName}".`);
  };

  const handleRemoveEvidence = (id) => {
    handleUpdateDraft({
      evidenceInventory: (draft.evidenceInventory || []).filter((item) => item.id !== id),
    });
    setLiveStatusMessage('Evidence attachment removed from checklist.');
  };

  const handleStatusTransition = ({ nextStatus, actor, notes }) => {
    const check = canTransitionAuditStatus(draft.status, nextStatus);
    if (!check.allowed) return;
    const entry = {
      status: nextStatus,
      timestamp: new Date().toISOString().slice(0, 10),
      actor,
      notes,
    };
    handleUpdateDraft({
      status: nextStatus,
      statusHistory: [...(draft.statusHistory || []), entry],
    });
    setLiveStatusMessage(`Follow-up status recorded as ${nextStatus}.`);
  };

  const handleSubmitAppeal = async (appeal) => {
    const nextAppeals = [
      ...(draft.appeals || []),
      { ...appeal, recordedAt: new Date().toISOString() },
    ];
    handleUpdateDraft({ appeals: nextAppeals });

    const payload = {
      targetType: 'automated_classification',
      recordId: 'automated-classification',
      reason: 'classification_appeal',
      note: `${appeal.dimensionId}: ${appeal.reason}`,
      dimensionId: appeal.dimensionId,
      requestedSeverity: appeal.requestedSeverity,
      requestedTier: appeal.requestedTier,
    };
    if (apiClient) {
      await apiClient.submitCorrectionOrAppeal(payload);
    } else {
      engine.submitCorrectionOrAppeal(payload);
    }
    setLiveStatusMessage('Automated classification appeal recorded.');
  };

  const handleToggleConsent = (nextConsent) => {
    if (!nextConsent) {
      purgeOnConsentWithdrawal();
      setConsentGranted(false);
      setLastSavedAt(null);
      setStorageWarning('');
      setLiveStatusMessage('Storage consent withdrawn and locally saved drafts purged.');
      return;
    }
    setConsentGranted(true);
    const res = saveDraftState({ consentGranted: true, draft, accountScope });
    if (res.saved) {
      setLastSavedAt(res.draft.updatedAt);
      setStorageWarning('');
      setLiveStatusMessage('Device-local draft saving enabled.');
    }
  };

  const handleSaveDraft = () => {
    const res = saveDraftState({ consentGranted, draft, accountScope });
    if (!res.saved) {
      setStorageWarning(
        res.reason === 'CONSENT_REQUIRED'
          ? 'Enable consent-gated local draft saving first.'
          : 'Draft could not be saved locally (check for sensitive data).'
      );
      return;
    }
    setLastSavedAt(res.draft.updatedAt);
    setStorageWarning('');
    setLiveStatusMessage('Checklist draft saved locally without requiring an account.');
  };

  const handleClearDraft = () => {
    clearScopedDraft(accountScope);
    setDraft(createEmptyDraft());
    setLastSavedAt(null);
    setStorageWarning('');
    setLiveStatusMessage('Scoped checklist draft cleared.');
  };

  const handleImportDraft = (rawJson) => {
    const imported = importRedactedDraftJson(rawJson);
    handleUpdateDraft(imported);
    setLiveStatusMessage('Checklist draft restored from JSON backup.');
  };

  const handleFlagFromTable = (recordId) => {
    setCorrectionTargetType('source_record');
    setCorrectionRecordId(recordId);
    setActiveTab('review');
    setLiveStatusMessage(`Opened correction form for ${recordId}.`);
  };

  const handleSubmitCorrectionForm = async (event) => {
    event.preventDefault();
    setCorrectionFeedback(null);

    const payload = {
      targetType: correctionTargetType,
      recordId: correctionTargetType === 'source_record' ? correctionRecordId : 'automated-classification',
      reason: correctionReason,
      note: correctionNote,
      suggestedUrl: correctionSuggestedUrl,
    };

    if (apiClient) {
      const res = await apiClient.submitCorrectionOrAppeal(payload);
      if (!res.ok) {
        setCorrectionFeedback({ ok: false, message: res.error || res.errors?.[0] || 'Unable to submit correction.' });
        return;
      }
      setCorrectionFeedback({
        ok: true,
        message: `Queued for maintainer review. Receipt: ${res.data?.receiptCode}. Live records stay unchanged until verified.`,
      });
    } else {
      const res = engine.submitCorrectionOrAppeal(payload);
      if (!res.ok) {
        setCorrectionFeedback({ ok: false, message: res.errors.join(' ') });
        return;
      }
      setCorrectionFeedback({
        ok: true,
        message: `Queued locally for maintainer review. Receipt: ${res.item.receiptCode}.`,
      });
    }
    setCorrectionNote('');
    setCorrectionSuggestedUrl('');
    if (canReview) {
      setPendingCorrections(engine.getReviewQueue().corrections);
    }
    setLiveStatusMessage('Correction or appeal request submitted.');
  };

  const handleMaintainerReviewSubmit = async (event) => {
    event.preventDefault();
    setReviewFeedback(null);
    try {
      if (apiClient) {
        const target = records.find((r) => r.id === selectedReviewId);
        const res = await apiClient.submitReviewDecision({
          recordId: selectedReviewId,
          action: reviewAction,
          reason: reviewReason,
          expectedRevision: target?.revision ?? 1,
        });
        if (!res.ok) {
          setReviewFeedback({ ok: false, message: res.error || 'Server rejected review update.' });
          return;
        }
        await syncFromServer();
        const auditRes = await apiClient.fetchAuditTrail();
        if (auditRes.ok && Array.isArray(auditRes.data?.entries)) {
          setAuditEntries(auditRes.data.entries);
        }
      } else {
        engine.reviewRecord({
          recordId: selectedReviewId,
          action: reviewAction,
          reason: reviewReason,
        });
        setRecords(engine.listAllRawRecords());
        if (canAudit) {
          setAuditEntries(engine.getAuditLog());
        }
      }
      setReviewReason('');
      setReviewFeedback({ ok: true, message: `Updated ${selectedReviewId} (${reviewAction}) and recorded audit entry.` });
      setLiveStatusMessage(`Source record ${selectedReviewId} reviewed.`);
    } catch (err) {
      setReviewFeedback({ ok: false, message: err?.message || 'Permission or validation failure.' });
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  const auditChainCheck = useMemo(() => verifyAuditChain(auditEntries), [auditEntries]);

  return (
    <div className={`gsbs-page ${lowBandwidth ? 'gsbs-low-bandwidth' : ''}`}>
      <a href="#gsbs-main-panel" className="gsbs-skip-link">
        Skip to school building safety workspace
      </a>

      <div className="gsbs-container">
        {/* Header (single H1 on page) */}
        <header className="gsbs-header">
          <div className="gsbs-header-top">
            <div>
              <div className="gsbs-eyebrow">
                <School size={15} aria-hidden="true" />
                <span>{t('schoolBuildingSafety.eyebrow', 'Public School Infrastructure & Safety Audit')}</span>
              </div>
              <h1 className="gsbs-title">
                {t('schoolBuildingSafety.title', 'Government School Building Safety and Essential Facilities Audit')}
              </h1>
              <p className="gsbs-subtitle">
                {t(
                  'schoolBuildingSafety.subtitle',
                  'Evidence-led checklist for classrooms, sanitation, drinking water, electrical safety, fire exits, ramps, and repair follow-up with separated Central, State, District, Municipal, and School responsibilities.'
                )}
              </p>
            </div>

            <div className="gsbs-header-controls">
              <span className="gsbs-badge gsbs-badge--user">Catalog v{GOVERNMENT_SCHOOL_SAFETY_CATALOG_VERSION}</span>
              <label className="gsbs-check-row" htmlFor="gsbs-low-bandwidth-toggle" style={{ margin: 0 }}>
                <input
                  id="gsbs-low-bandwidth-toggle"
                  type="checkbox"
                  checked={lowBandwidth}
                  onChange={(e) => {
                    setLowBandwidth(e.target.checked);
                    handleUpdateDraft({ lowBandwidth: e.target.checked });
                  }}
                />
                <span>Low-bandwidth mode</span>
              </label>
            </div>
          </div>
        </header>

        {/* Independent Disclaimer & Non-Translation Caveat */}
        <div className="gsbs-banner gsbs-banner--info">
          <span>{NON_LEGAL_FAULT_DISCLAIMER}</span>
        </div>

        {fallbackStatus.usesEnglishServiceFallback && (
          <div className="gsbs-banner gsbs-banner--warn" role="note">
            <span>
              Interface labels are shown in your selected language ({fallbackStatus.interfaceCoverage.percent}% UI coverage). Official legal norms, circular titles, and procedural source summaries remain in English so wording is never altered by machine translation.
            </span>
          </div>
        )}

        {/* Offline / Partial / Error Recovery Banners */}
        {(!isOnline || viewState === 'partial_offline') && (
          <div className="gsbs-banner gsbs-banner--warn" role="status">
            <span>
              <WifiOff size={15} aria-hidden="true" />{' '}
              {!isOnline
                ? 'Offline mode active. Bundled official standards, your 7-dimension checklist, and local export remain usable.'
                : 'Live maintainer review overlay is unavailable (partial data mode). Showing bundled verified baseline records.'}
            </span>
            <button type="button" className="gsbs-btn" onClick={syncFromServer}>
              <RefreshCw size={13} aria-hidden="true" /> Retry live sync
            </button>
          </div>
        )}

        {(viewState === 'network_error' || viewState === 'server_error') && (
          <div className="gsbs-banner gsbs-banner--danger" role="alert">
            <span>
              <AlertTriangle size={15} aria-hidden="true" />{' '}
              {viewState === 'server_error'
                ? `Server error while loading live overlay: ${networkErrorDetail || 'Service temporarily unavailable.'}`
                : `Network error: ${networkErrorDetail || 'Unable to reach server.'}`}{' '}
              You can recover immediately using bundled verified baseline records.
            </span>
            <div className="gsbs-actions">
              <button type="button" className="gsbs-btn" onClick={syncFromServer}>
                Retry
              </button>
              <button
                type="button"
                className="gsbs-btn gsbs-btn--primary"
                onClick={() => {
                  setViewState('ready');
                  setLiveStatusMessage('Switched to bundled verified baseline records.');
                }}
              >
                Continue with bundled records
              </button>
            </div>
          </div>
        )}

        {staleCount > 0 && (
          <div className="gsbs-banner gsbs-banner--warn" role="status">
            <span>
              <AlertTriangle size={15} aria-hidden="true" /> {staleCount} catalog entry/entries are flagged as stale, unverified, or unavailable and cannot be treated as current verified facts without re-checking the issuing authority.
            </span>
          </div>
        )}

        {/* Live Region for Screen Readers */}
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {liveStatusMessage}
        </div>

        {/* Accessible Tablist */}
        <div className="gsbs-tablist" role="tablist" aria-label="Government School Building Safety Sections">
          {TABS.map((tab, index) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`gsbs-tab-${tab.id}`}
                type="button"
                role="tab"
                className="gsbs-tab"
                aria-selected={selected}
                aria-controls={`gsbs-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{t(tab.labelKey, tab.fallback)}</span>
              </button>
            );
          })}
        </div>

        {/* Active Panel */}
        <main id="gsbs-main-panel">
          {activeTab === 'directory' && (
            <section
              id="gsbs-panel-directory"
              role="tabpanel"
              aria-labelledby="gsbs-tab-directory"
              className="gsbs-panel"
            >
              <h2 style={{ marginTop: 0 }}>User Journey, 5-Tier Authorities &amp; Official Sources</h2>

              {/* User Journey */}
              {!lowBandwidth && (
                <div className="gsbs-grid" style={{ marginBottom: '1rem' }}>
                  {JOURNEY_STEPS.map((item) => (
                    <div key={item.step} className="gsbs-card">
                      <strong>{item.step}</strong>
                      <p style={{ margin: '0.3rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* 5-Tier Jurisdiction Matrix */}
              <h3>Who Is Responsible (Central, State, District, Municipal &amp; School/SMC)</h3>
              <div className="gsbs-grid" style={{ marginBottom: '1.15rem' }}>
                {Object.values(JURISDICTION_AUTHORITIES).map((tier) => (
                  <div key={tier.tier} className="gsbs-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <strong>{tier.label}</strong>
                      <span
                        className={`gsbs-badge ${
                          tier.availabilityState === 'available'
                            ? 'gsbs-badge--verified'
                            : tier.availabilityState === 'unavailable'
                              ? 'gsbs-badge--unavailable'
                              : 'gsbs-badge--stale'
                        }`}
                      >
                        {tier.availabilityState}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.84rem', margin: '0.4rem 0' }}>{tier.responsibilityScope}</p>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0 }}>
                      {tier.contactEscalation}
                    </p>
                  </div>
                ))}
              </div>

              {/* Search & Combinable Filters */}
              <h3>Search &amp; Filter Authoritative Sources</h3>
              <div className="gsbs-grid" style={{ marginBottom: '0.85rem' }}>
                <div className="gsbs-field">
                  <label className="gsbs-label" htmlFor="gsbs-search-input">
                    Plain-language phrase, authority, location, or record ID
                  </label>
                  <input
                    id="gsbs-search-input"
                    type="search"
                    className="gsbs-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g., ramps, SRC-RTE-ACT-2009, Jansunwai, drinking water"
                  />
                </div>

                <div className="gsbs-field">
                  <label className="gsbs-label" htmlFor="gsbs-filter-state">State / UT</label>
                  <select
                    id="gsbs-filter-state"
                    className="gsbs-select"
                    value={stateFilter}
                    onChange={(e) => setStateFilter(e.target.value)}
                  >
                    {STATE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div className="gsbs-field">
                  <label className="gsbs-label" htmlFor="gsbs-filter-tier">Authority tier</label>
                  <select
                    id="gsbs-filter-tier"
                    className="gsbs-select"
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value)}
                  >
                    <option value="all">All 5 jurisdiction tiers</option>
                    <option value="central">Central</option>
                    <option value="state">State / UT</option>
                    <option value="district">District / Block</option>
                    <option value="municipal">Municipal / Panchayat</option>
                    <option value="institutional">School / SMC (Institutional)</option>
                  </select>
                </div>

                <div className="gsbs-field">
                  <label className="gsbs-label" htmlFor="gsbs-filter-category">Facility category</label>
                  <select
                    id="gsbs-filter-category"
                    className="gsbs-select"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="all">All 7 audit dimensions</option>
                    {INSPECTION_DIMENSIONS.map((dim) => (
                      <option key={dim} value={dim}>{DIMENSION_META[dim].label}</option>
                    ))}
                  </select>
                </div>

                <div className="gsbs-field">
                  <label className="gsbs-label" htmlFor="gsbs-filter-authority">Local authority name</label>
                  <input
                    id="gsbs-filter-authority"
                    type="text"
                    className="gsbs-input"
                    value={localAuthorityFilter}
                    onChange={(e) => setLocalAuthorityFilter(e.target.value)}
                    placeholder="e.g., BEO, PHED, SMC, DoE"
                  />
                </div>

                <div className="gsbs-field">
                  <label className="gsbs-label" htmlFor="gsbs-filter-freshness">Verification &amp; freshness state</label>
                  <select
                    id="gsbs-filter-freshness"
                    className="gsbs-select"
                    value={freshnessFilter}
                    onChange={(e) => setFreshnessFilter(e.target.value)}
                  >
                    <option value="all">All states (including flagged)</option>
                    <option value="current">Current verified only</option>
                    <option value="needs_review">Stale / unverified / partial</option>
                    <option value="unavailable">Unavailable local rosters</option>
                  </select>
                </div>
              </div>

              <div className="gsbs-actions" style={{ marginBottom: '1rem' }}>
                <button type="button" className="gsbs-btn" onClick={handleResetFilters}>
                  Reset directory filters (preserve checklist)
                </button>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Showing {searchResult.items.length} matching source record(s).
                </span>
              </div>

              <SchoolDirectoryTable
                sources={searchResult.items}
                rankingExplanation={searchResult.rankingExplanation}
                lowBandwidth={lowBandwidth}
                loading={viewState === 'loading'}
                onResetFilters={handleResetFilters}
                onRetry={syncFromServer}
                onFlagCorrection={handleFlagFromTable}
              />

              {/* Related existing routes */}
              <div className="gsbs-card" style={{ marginTop: '1.25rem' }}>
                <h3 style={{ marginTop: 0 }}>Related existing Civic Help Setu workspaces</h3>
                <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                  {RELATED_SCHOOL_ROUTES.map((item) => (
                    <li key={item.to} style={{ marginBottom: '0.35rem' }}>
                      <Link to={item.to}>{item.title}</Link> — {item.summary}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {activeTab === 'checklist' && (
            <section
              id="gsbs-panel-checklist"
              role="tabpanel"
              aria-labelledby="gsbs-tab-checklist"
              className="gsbs-panel"
            >
              <h2 style={{ marginTop: 0 }}>7-Dimension Facility Checklist &amp; Private Evidence</h2>
              <AuditForm
                draft={draft}
                onUpdateDraft={handleUpdateDraft}
                onAddEvidence={handleAddEvidence}
                onRemoveEvidence={handleRemoveEvidence}
                onSubmitAppeal={handleSubmitAppeal}
                lowBandwidth={lowBandwidth}
                onCompleteChecklist={() => setActiveTab('export')}
              />
            </section>
          )}

          {activeTab === 'followup' && (
            <section
              id="gsbs-panel-followup"
              role="tabpanel"
              aria-labelledby="gsbs-tab-followup"
              className="gsbs-panel"
            >
              <h2 style={{ marginTop: 0 }}>Repair Follow-Up Lifecycle &amp; Chronology</h2>
              <StatusTracker
                currentStatus={draft.status}
                statusHistory={draft.statusHistory}
                onStatusTransition={handleStatusTransition}
              />
            </section>
          )}

          {activeTab === 'export' && (
            <section
              id="gsbs-panel-export"
              role="tabpanel"
              aria-labelledby="gsbs-tab-export"
              className="gsbs-panel"
            >
              <h2 style={{ marginTop: 0 }}>Editable Summary, Account-Less Save &amp; Official Destinations</h2>
              <ChecklistExport
                draft={draft}
                selectedSources={searchResult.items.length ? searchResult.items : records}
                consentGranted={consentGranted}
                lastSavedAt={lastSavedAt}
                storageWarning={storageWarning}
                onToggleConsent={handleToggleConsent}
                onSaveDraft={handleSaveDraft}
                onClearDraft={handleClearDraft}
                onWithdrawConsent={() => handleToggleConsent(false)}
                onImportDraft={handleImportDraft}
                referenceDate={referenceDate}
                onCopySummary={onCopySummary}
                onDownloadChecklist={onDownloadChecklist}
                onShare={onShare}
              />
            </section>
          )}

          {activeTab === 'review' && (
            <section
              id="gsbs-panel-review"
              role="tabpanel"
              aria-labelledby="gsbs-tab-review"
              className="gsbs-panel"
            >
              <h2 style={{ marginTop: 0 }}>Corrections, Appeals &amp; Maintainer Governance</h2>
              <p className="gsbs-banner gsbs-banner--info">
                <span>{EXTERNAL_SUBMISSION_NOTICE} Public corrections and appeals never alter published standards until verified by an authorized maintainer.</span>
              </p>

              <div className="gsbs-grid--wide">
                {/* Public Correction & Appeal Form */}
                <form className="gsbs-card" onSubmit={handleSubmitCorrectionForm}>
                  <h3 style={{ marginTop: 0 }}>Report Source Issue or Appeal Classification</h3>

                  <div className="gsbs-field" style={{ marginBottom: '0.6rem' }}>
                    <label className="gsbs-label" htmlFor="gsbs-cor-target-type">Submission type</label>
                    <select
                      id="gsbs-cor-target-type"
                      className="gsbs-select"
                      value={correctionTargetType}
                      onChange={(e) => setCorrectionTargetType(e.target.value)}
                    >
                      <option value="source_record">Source record correction</option>
                      <option value="automated_classification">Appeal automated severity/channel classification</option>
                    </select>
                  </div>

                  {correctionTargetType === 'source_record' && (
                    <div className="gsbs-field" style={{ marginBottom: '0.6rem' }}>
                      <label className="gsbs-label" htmlFor="gsbs-cor-record-id">Target source record</label>
                      <select
                        id="gsbs-cor-record-id"
                        className="gsbs-select"
                        value={correctionRecordId}
                        onChange={(e) => setCorrectionRecordId(e.target.value)}
                      >
                        {records.map((r) => (
                          <option key={r.id} value={r.id}>{r.id} — {r.title}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="gsbs-field" style={{ marginBottom: '0.6rem' }}>
                    <label className="gsbs-label" htmlFor="gsbs-cor-reason">Reason</label>
                    <select
                      id="gsbs-cor-reason"
                      className="gsbs-select"
                      value={correctionReason}
                      onChange={(e) => setCorrectionReason(e.target.value)}
                    >
                      {CORRECTION_REASONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="gsbs-field" style={{ marginBottom: '0.6rem' }}>
                    <label className="gsbs-label" htmlFor="gsbs-cor-note">Factual details (no names, phones, or student PII)</label>
                    <textarea
                      id="gsbs-cor-note"
                      rows={3}
                      className="gsbs-textarea"
                      value={correctionNote}
                      onChange={(e) => setCorrectionNote(e.target.value)}
                      placeholder="Describe what changed or why the automated tier/severity should be corrected."
                    />
                  </div>

                  <div className="gsbs-field" style={{ marginBottom: '0.6rem' }}>
                    <label className="gsbs-label" htmlFor="gsbs-cor-url">Official https:// reference URL (optional)</label>
                    <input
                      id="gsbs-cor-url"
                      type="url"
                      className="gsbs-input"
                      value={correctionSuggestedUrl}
                      onChange={(e) => setCorrectionSuggestedUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </div>

                  {correctionFeedback && (
                    <p
                      className={`gsbs-banner ${correctionFeedback.ok ? 'gsbs-banner--info' : 'gsbs-banner--danger'}`}
                      role={correctionFeedback.ok ? 'status' : 'alert'}
                    >
                      {correctionFeedback.message}
                    </p>
                  )}

                  <button type="submit" className="gsbs-btn gsbs-btn--primary">
                    Submit for maintainer review
                  </button>
                </form>

                {/* Maintainer Governance Panel */}
                <div className="gsbs-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <h3 style={{ margin: 0 }}>Maintainer Source Review &amp; Freshness Policy</h3>
                    <span className={`gsbs-badge ${canReview ? 'gsbs-badge--verified' : 'gsbs-badge--user'}`}>
                      {canReview ? 'Admin reviewer active' : 'Read-only citizen view'}
                    </span>
                  </div>

                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    Maintainer actions require server-verified <code>admin</code> role metadata (never email or display name). Every update records who changed the record, field-level changes, timestamp, and reason.
                  </p>

                  {/* Configurable Freshness Intervals */}
                  <div className="gsbs-grid" style={{ marginBottom: '0.75rem' }}>
                    <div className="gsbs-field">
                      <label className="gsbs-label" htmlFor="gsbs-freshness-route">Repair route interval (days)</label>
                      <input
                        id="gsbs-freshness-route"
                        type="number"
                        min={7}
                        max={365}
                        disabled={!canReview}
                        className="gsbs-input"
                        value={intervalOverrides.repair_contact_route}
                        onChange={(e) =>
                          setIntervalOverrides((prev) => ({
                            ...prev,
                            repair_contact_route: Math.max(7, Number(e.target.value) || 30),
                          }))
                        }
                      />
                    </div>
                    <div className="gsbs-field">
                      <label className="gsbs-label" htmlFor="gsbs-freshness-circular">Circular interval (days)</label>
                      <input
                        id="gsbs-freshness-circular"
                        type="number"
                        min={14}
                        max={365}
                        disabled={!canReview}
                        className="gsbs-input"
                        value={intervalOverrides.inspection_circular}
                        onChange={(e) =>
                          setIntervalOverrides((prev) => ({
                            ...prev,
                            inspection_circular: Math.max(14, Number(e.target.value) || 90),
                          }))
                        }
                      />
                    </div>
                  </div>

                  {!canReview ? (
                    <p className="gsbs-banner gsbs-banner--warn">
                      Restricted to admin maintainer role. Citizens can submit correction requests on the left; server endpoints reject unauthorized review mutations with HTTP 401/403.
                    </p>
                  ) : (
                    <form onSubmit={handleMaintainerReviewSubmit}>
                      <div className="gsbs-field" style={{ marginBottom: '0.5rem' }}>
                        <label className="gsbs-label" htmlFor="gsbs-rev-record">Record to review</label>
                        <select
                          id="gsbs-rev-record"
                          className="gsbs-select"
                          value={selectedReviewId}
                          onChange={(e) => setSelectedReviewId(e.target.value)}
                        >
                          {records.map((r) => (
                            <option key={r.id} value={r.id}>{r.id} ({r.verificationStatus})</option>
                          ))}
                        </select>
                      </div>

                      <div className="gsbs-field" style={{ marginBottom: '0.5rem' }}>
                        <label className="gsbs-label" htmlFor="gsbs-rev-action">Review decision</label>
                        <select
                          id="gsbs-rev-action"
                          className="gsbs-select"
                          value={reviewAction}
                          onChange={(e) => setReviewAction(e.target.value)}
                        >
                          <option value="approve">Approve / Re-verify</option>
                          <option value="correct">Correct record</option>
                          <option value="flag_stale">Flag as stale</option>
                          <option value="flag_conflict">Flag conflict</option>
                          <option value="retire">Retire record</option>
                          <option value="reopen">Reopen as unverified</option>
                        </select>
                      </div>

                      <div className="gsbs-field" style={{ marginBottom: '0.5rem' }}>
                        <label className="gsbs-label" htmlFor="gsbs-rev-reason">Audit reason (required)</label>
                        <input
                          id="gsbs-rev-reason"
                          type="text"
                          className="gsbs-input"
                          value={reviewReason}
                          onChange={(e) => setReviewReason(e.target.value)}
                          placeholder="e.g., Re-verified circular link against official portal"
                        />
                      </div>

                      {reviewFeedback && (
                        <p
                          className={`gsbs-banner ${reviewFeedback.ok ? 'gsbs-banner--info' : 'gsbs-banner--danger'}`}
                          role={reviewFeedback.ok ? 'status' : 'alert'}
                        >
                          {reviewFeedback.message}
                        </p>
                      )}

                      <button type="submit" className="gsbs-btn gsbs-btn--primary">
                        Apply maintainer decision
                      </button>

                      {canAudit && (
                        <div style={{ marginTop: '0.9rem' }}>
                          <h4 style={{ marginBottom: '0.35rem' }}>
                            Append-Only Audit Trail ({auditChainCheck.valid ? 'Chain verified' : 'Chain mismatch'})
                          </h4>
                          {pendingCorrections.length > 0 && (
                            <p style={{ fontSize: '0.8rem' }}>
                              Pending user corrections: {pendingCorrections.length}
                            </p>
                          )}
                          {auditEntries.length === 0 ? (
                            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                              No review changes recorded in this session yet.
                            </p>
                          ) : (
                            <ul style={{ paddingLeft: '1.1rem', fontSize: '0.8rem' }}>
                              {auditEntries.map((entry) => (
                                <li key={entry.id}>
                                  <code>{entry.recordId}</code> · {entry.action} ({entry.previousStatus} → {entry.nextStatus}) by <strong>{entry.actorId}</strong> at {entry.at} — {entry.reason}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </form>
                  )}
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
