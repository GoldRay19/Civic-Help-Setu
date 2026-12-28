/**
 * @file OutageCorrelationDashboard.jsx
 * @description Main accessible, responsive workspace for the Public Utility
 * Outage Correlation & Multi-Department Incident Dashboard (#6963).
 *
 * Reuses repository-standard StandardPageHeader and AsyncStatePanel.
 * Zero network calls, zero file uploads, consent-gated localStorage only.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { GUIDE_META, OFFICIAL_SOURCES, SYNTHETIC_INCIDENT_CLUSTERS } from './catalog.js';
import {
  correlateIncidents,
  resolveAuthorityMatrix,
  summarizeDataHealth,
} from './engine.js';
import {
  CorrelationBoardPanel,
  CorrectionReportPanel,
  DocumentPrepPanel,
  GlossaryPanel,
  GuidedWorkflowPanel,
  SourcesAndHealthPanel,
  StagesAndStatusPanel,
} from './DashboardPanels.jsx';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'dashboard', label: 'Correlation Dashboard' },
  { id: 'guide', label: 'Guided Authority Finder' },
  { id: 'documents', label: 'Document Prep & Brief' },
  { id: 'stages', label: 'Stages & Escalation' },
  { id: 'sources', label: 'Sources & Freshness' },
  { id: 'correction', label: 'Report Correction' },
  { id: 'glossary', label: 'Glossary' },
];

const DEFAULT_FILTERS = {
  stateId: 'ALL',
  utilityType: 'ALL',
  tier: 'ALL',
  qualityFlag: 'ALL',
  search: '',
};

export default function OutageCorrelationDashboard({
  initialStatus = 'ready',
  initialError = '',
  onRefreshData = null,
}) {
  const initialPersisted = useMemo(() => loadWorkspaceState(), []);
  const tabRefs = useRef([]);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [consentToSave, setConsentToSave] = useState(initialPersisted.consentToSave);
  const [stateId, setStateId] = useState(initialPersisted.stateId);
  const [selectedUtilities, setSelectedUtilities] = useState(initialPersisted.selectedUtilities);
  const [isEmergency, setIsEmergency] = useState(initialPersisted.isEmergency);
  const [checkedDocs, setCheckedDocs] = useState(initialPersisted.checkedDocs);
  const [draft, setDraft] = useState(initialPersisted.draft);
  const [localCorrections, setLocalCorrections] = useState(initialPersisted.localCorrections);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [storageNotice, setStorageNotice] = useState('');

  const [asyncStatus, setAsyncStatus] = useState(initialStatus);
  const [asyncError, setAsyncError] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);

  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? !navigator.onLine
      : false
  );

  // Listen for browser online/offline transitions
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Persist ONLY when user explicitly opts in
  useEffect(() => {
    if (!consentToSave) {
      return;
    }
    const result = saveWorkspaceState({
      consentToSave,
      stateId,
      selectedUtilities,
      isEmergency,
      checkedDocs,
      draft,
      localCorrections,
    });
    if (!result.saved && result.reason === 'storage_write_failed') {
      setStorageNotice('Browser storage is full or blocked; changes remain in memory only.');
    }
  }, [consentToSave, stateId, selectedUtilities, isEmergency, checkedDocs, draft, localCorrections]);

  const clusters = useMemo(
    () => correlateIncidents(SYNTHETIC_INCIDENT_CLUSTERS, filters),
    [filters]
  );

  const authorityMatrix = useMemo(
    () => resolveAuthorityMatrix({ stateId, selectedUtilities, isEmergency }),
    [stateId, selectedUtilities, isEmergency]
  );

  const dataHealth = useMemo(
    () => summarizeDataHealth(OFFICIAL_SOURCES, SYNTHETIC_INCIDENT_CLUSTERS),
    []
  );

  const handleToggleConsent = () => {
    setStorageNotice('');
    if (consentToSave) {
      setConsentToSave(false);
      clearWorkspaceState();
      setStorageNotice('Local saving turned off and saved data cleared from this browser.');
    } else {
      setConsentToSave(true);
      setStorageNotice('Local saving enabled for non-sensitive workflow preferences and redacted drafts.');
    }
  };

  const handleClearSaved = () => {
    clearWorkspaceState();
    setConsentToSave(false);
    setCheckedDocs({});
    setDraft({ corridor: '', observedSince: '', notes: '' });
    setLocalCorrections([]);
    setStorageNotice('All locally stored dashboard data has been erased.');
  };

  const handleFilterChange = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const handleToggleUtility = useCallback((utilityId) => {
    setSelectedUtilities((prev) => {
      if (prev.includes(utilityId)) {
        return prev.length > 1 ? prev.filter((id) => id !== utilityId) : prev;
      }
      return [...prev, utilityId];
    });
  }, []);

  const handleToggleDoc = useCallback((docId) => {
    setCheckedDocs((prev) => ({ ...prev, [docId]: !prev[docId] }));
  }, []);

  const handleDraftChange = useCallback((field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleInspectCluster = useCallback((cluster) => {
    setStateId(cluster.stateId);
    setSelectedUtilities(cluster.utilityTypes);
    setIsEmergency(cluster.hasHazard);
    setDraft((prev) => ({
      ...prev,
      corridor: cluster.corridor,
    }));
    setActiveTab('guide');
  }, []);

  const handleAddCorrection = useCallback((record) => {
    setLocalCorrections((prev) => [record, ...prev].slice(0, 20));
  }, []);

  const handleRetry = useCallback(async () => {
    setRetryCount((c) => c + 1);
    setAsyncStatus('loading');
    setAsyncError('');
    try {
      if (typeof onRefreshData === 'function') {
        await onRefreshData();
      }
      setAsyncStatus('ready');
    } catch (err) {
      setAsyncError(err?.message || 'Unable to reload scenario data.');
      setAsyncStatus('error');
    }
  }, [onRefreshData]);

  // Keyboard arrow-key navigation across ARIA tablist
  const handleTabKeyDown = (e, index) => {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== -1) {
      e.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="uoc-workspace">
      <a href="#uoc-main-content" className="uoc-skip-link">
        Skip to incident dashboard content
      </a>

      <StandardPageHeader
        eyebrow={GUIDE_META.eyebrow}
        badgeText={GUIDE_META.badgeText}
        badgeType="accent"
        title={GUIDE_META.title}
        subtitle={GUIDE_META.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Utility Outage Correlation' },
        ]}
      />

      <div className="uoc-banner uoc-banner--disclaimer" role="note" aria-label="Service disclaimer">
        <div>
          <strong>Important Notice:</strong> {GUIDE_META.disclaimer}
        </div>
      </div>

      <div className="uoc-banner uoc-banner--emergency" role="note" aria-label="Emergency helpline notice">
        <div>
          <strong>Active Hazard or Emergency?</strong> Call <strong>112</strong> (National Emergency), <strong>1906</strong> (Piped Gas Leak), <strong>1912</strong> (Electricity Hazard), or <strong>1916</strong> (Water Main / Contamination) directly. Never rely on this guide for emergency dispatch.
        </div>
      </div>

      {isOffline && (
        <div className="uoc-banner uoc-banner--offline" role="status" aria-live="polite">
          <div>
            <strong>Offline Mode:</strong> No network connection detected. Cached directory references, authority mappings, checklists, and privacy-safe summary tools continue working locally in your browser. External official portal links require connectivity.
          </div>
        </div>
      )}

      <div className="uoc-banner uoc-banner--privacy">
        <div className="uoc-consent-bar" style={{ width: '100%' }}>
          <label className="uoc-consent-label">
            <input
              type="checkbox"
              checked={consentToSave}
              onChange={handleToggleConsent}
            />
            Save non-sensitive preferences &amp; redacted drafts in this browser only (off by default)
          </label>
          <button
            type="button"
            className="uoc-btn uoc-btn--danger"
            onClick={handleClearSaved}
          >
            Clear Saved Data
          </button>
        </div>
        {storageNotice && (
          <p role="status" aria-live="polite" style={{ margin: '0.35rem 0 0', fontSize: '0.84rem', fontWeight: 600 }}>
            {storageNotice}
          </p>
        )}
      </div>

      <div className="uoc-kpi-grid" aria-label="Dashboard overview metrics">
        <div className="uoc-kpi-card">
          <div className="uoc-kpi-card__value">{dataHealth.clusters.total}</div>
          <div className="uoc-kpi-card__label">Synthetic Clusters</div>
        </div>
        <div className="uoc-kpi-card">
          <div className="uoc-kpi-card__value">{dataHealth.clusters.multiDepartment}</div>
          <div className="uoc-kpi-card__label">Multi-Dept Overlaps</div>
        </div>
        <div className="uoc-kpi-card">
          <div className="uoc-kpi-card__value">{dataHealth.clusters.conflicting}</div>
          <div className="uoc-kpi-card__label">Conflicting ETA Alerts</div>
        </div>
        <div className="uoc-kpi-card">
          <div className="uoc-kpi-card__value">{dataHealth.sources.outdated + dataHealth.sources.incomplete + dataHealth.sources.unavailable}</div>
          <div className="uoc-kpi-card__label">Source Warnings Flagged</div>
        </div>
      </div>

      <div
        className="uoc-tablist"
        role="tablist"
        aria-label="Outage correlation dashboard sections"
      >
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            className="uoc-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <main id="uoc-main-content" tabIndex={-1}>
        {activeTab === 'dashboard' && (
          <CorrelationBoardPanel
            clusters={clusters}
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
            onInspectCluster={handleInspectCluster}
            asyncStatus={asyncStatus}
            asyncError={asyncError}
            onRetry={handleRetry}
            retryCount={retryCount}
          />
        )}

        {activeTab === 'guide' && (
          <GuidedWorkflowPanel
            stateId={stateId}
            onStateChange={setStateId}
            selectedUtilities={selectedUtilities}
            onToggleUtility={handleToggleUtility}
            isEmergency={isEmergency}
            onEmergencyChange={setIsEmergency}
            authorityMatrix={authorityMatrix}
            onProceedToDocs={() => setActiveTab('documents')}
          />
        )}

        {activeTab === 'documents' && (
          <DocumentPrepPanel
            stateId={stateId}
            selectedUtilities={selectedUtilities}
            isEmergency={isEmergency}
            checkedDocs={checkedDocs}
            onToggleDoc={handleToggleDoc}
            draft={draft}
            onDraftChange={handleDraftChange}
          />
        )}

        {activeTab === 'stages' && <StagesAndStatusPanel />}

        {activeTab === 'sources' && <SourcesAndHealthPanel dataHealth={dataHealth} />}

        {activeTab === 'correction' && (
          <CorrectionReportPanel
            localCorrections={localCorrections}
            onAddCorrection={handleAddCorrection}
          />
        )}

        {activeTab === 'glossary' && <GlossaryPanel />}
      </main>
    </div>
  );
}
