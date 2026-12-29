/**
 * @file PublicLibraryAccessibilityDirectory.jsx
 * @description Main workspace for Public Library Accessibility and Membership
 * Service Directory (#7305). Includes citizen directory/workflow/correction
 * experiences and a local administrator data-maintenance console.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Info, RotateCcw, ShieldCheck } from 'lucide-react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AdminPanel } from './AdminPanel.jsx';
import { DIRECTORY_META } from './catalog.js';
import {
  CorrectionReportPanel,
  DirectoryBrowserPanel,
  ServiceWorkflowPanel,
  SourcesAndGlossaryPanel,
} from './CitizenPanels.jsx';
import {
  buildDirectoryRecords,
  createCorrectionRecord,
  createFollowUpRecord,
  filterDirectoryRecords,
} from './engine.js';
import { redactLibraryNote } from './privacy.js';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import {
  clearDirectoryState,
  loadDirectoryState,
  saveDirectoryState,
} from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Directory' },
  { id: 'workflow', label: 'Service Workflow' },
  { id: 'correction', label: 'Submit Correction' },
  { id: 'sources', label: 'Sources & Ownership' },
  { id: 'admin', label: 'Admin Maintenance' },
];

const INITIAL_FILTERS = {
  query: '',
  state: 'all',
  libraryType: 'all',
  accessibilityNeed: 'all',
  freshness: 'all',
  includeIllustrative: true,
};

export default function PublicLibraryAccessibilityDirectory({
  initialViewState = 'ready',
  initialTab = 'directory',
  initialError = '',
  customStorage = undefined,
} = {}) {
  const loaded = useMemo(() => loadDirectoryState(customStorage), [customStorage]);

  const [viewState, setViewState] = useState(initialViewState);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'directory'
  );
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [selectedLibraryId, setSelectedLibraryId] = useState(loaded.state.selectedLibraryId);
  const [selectedIntent, setSelectedIntent] = useState(loaded.state.selectedIntent);
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(loaded.state.checkedChecklistIds);
  const [corrections, setCorrections] = useState(loaded.state.corrections);
  const [adminOverrides, setAdminOverrides] = useState(loaded.state.adminOverrides);
  const [followUps, setFollowUps] = useState(loaded.state.followUps);
  const [auditLog, setAuditLog] = useState(loaded.state.auditLog);
  const [storageWarning, setStorageWarning] = useState(loaded.corrupted ? 'Saved browser state could not be parsed and was reset safely.' : '');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const tabRefs = useRef([]);
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    saveDirectoryState(
      {
        selectedLibraryId,
        selectedIntent,
        selectedState: filters.state,
        checkedChecklistIds,
        corrections,
        adminOverrides,
        followUps,
        auditLog,
      },
      customStorage
    );
  }, [
    selectedLibraryId,
    selectedIntent,
    filters.state,
    checkedChecklistIds,
    corrections,
    adminOverrides,
    followUps,
    auditLog,
    customStorage,
  ]);

  const records = useMemo(
    () =>
      buildDirectoryRecords({
        adminOverrides,
        referenceDate: effectiveRefDate,
      }),
    [adminOverrides, effectiveRefDate]
  );

  const filteredRecords = useMemo(
    () => filterDirectoryRecords(records, filters),
    [records, filters]
  );

  const selectedLibrary =
    filteredRecords.find((r) => r.id === selectedLibraryId) ||
    records.find((r) => r.id === selectedLibraryId) ||
    filteredRecords[0] ||
    records[0] ||
    null;

  const appendAudit = (action, targetId, summary) => {
    const entry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action,
      targetId,
      summary,
      timestamp: effectiveRefDate,
    };
    setAuditLog((prev) => [entry, ...prev].slice(0, 80));
  };

  const handleTabKeyDown = (event, idx) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let nextIdx = idx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TABS.length - 1;
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleResetAll = () => {
    clearDirectoryState(customStorage);
    setFilters(INITIAL_FILTERS);
    setSelectedLibraryId('delhi-public-library-central');
    setSelectedIntent('membership');
    setCheckedChecklistIds([]);
    setCorrections([]);
    setAdminOverrides({});
    setFollowUps([]);
    setAuditLog([]);
    setStorageWarning('All local directory data has been cleared.');
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setErrorMessage('');
    setViewState('ready');
  };

  const handleToggleChecklist = (id) => {
    setCheckedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmitCorrection = (payload) => {
    const record = createCorrectionRecord({ ...payload, nowIso: `${effectiveRefDate}T00:00:00Z` });
    setCorrections((prev) => [record, ...prev].slice(0, 50));
    appendAudit('correction_submitted', record.libraryId, `${record.issueType} report queued`);
  };

  const handleReviewCorrection = (id, nextStatus, rawNote) => {
    const note = redactLibraryNote(rawNote || '', { max: 400, multiline: true });
    setCorrections((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: nextStatus, reviewerNote: note, reviewedAt: effectiveRefDate }
          : item
      )
    );
    appendAudit(`correction_${nextStatus}`, id, note || `Marked as ${nextStatus}`);
  };

  const handleSaveOverride = (override) => {
    const stamped = {
      ...override,
      updatedAt: effectiveRefDate,
    };
    setAdminOverrides((prev) => ({ ...prev, [override.libraryId]: stamped }));
    appendAudit('override_saved', override.libraryId, `Status: ${override.recordStatus}, Verified: ${override.lastVerifiedDate}`);
  };

  const handleClearOverride = (libraryId) => {
    setAdminOverrides((prev) => {
      const next = { ...prev };
      delete next[libraryId];
      return next;
    });
    appendAudit('override_reverted', libraryId, 'Reverted to verified seed record');
  };

  const handleAddFollowUp = (payload) => {
    const entry = createFollowUpRecord({ ...payload, nowIso: `${effectiveRefDate}T00:00:00Z` });
    setFollowUps((prev) => [entry, ...prev].slice(0, 40));
  };

  const handleUpdateFollowUpStatus = (id, status) => {
    setFollowUps((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status, updatedAt: effectiveRefDate } : item))
    );
  };

  const handleDeleteFollowUp = (id) => {
    setFollowUps((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <main className="plad-page">
      <a href="#plad-main-content" className="plad-skip-link">
        Skip to directory content
      </a>

      <StandardPageHeader
        eyebrow="Civic Service Directory • Issue #7305"
        eyebrowIcon={<BookOpen size={16} />}
        title="Public Library Accessibility and Membership Service Directory"
        subtitle="Verified guidance on library membership rules, accessible formats, digital resources, disability access, complaint channels, update ownership, and transparent source corrections."
        badgeText="Independent Informational Platform"
        badgeType="neutral"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Public Library Accessibility Directory' },
        ]}
      />

      <div className="plad-banner-stack" role="region" aria-label="Platform safeguards and disclaimers">
        <div className="plad-alert plad-alert--info">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>{DIRECTORY_META.disclaimer}</span>
        </div>
        <div className="plad-alert plad-alert--neutral">
          <Info size={16} aria-hidden="true" />
          <span>
            <strong>Privacy & Live Data Notice:</strong> {DIRECTORY_META.liveStatusNotice} {DIRECTORY_META.privacyNotice}
          </span>
        </div>
        {isOffline && (
          <div className="plad-alert plad-alert--warning" role="status">
            Offline mode detected: directory seed data and local progress remain available in this browser.
          </div>
        )}
        {storageWarning && (
          <div className="plad-alert plad-alert--info" role="status">
            {storageWarning}
          </div>
        )}
      </div>

      <div className="plad-toolbar">
        <label className="plad-inline-field">
          <span>Freshness Reference Date</span>
          <input
            type="text"
            value={referenceDate}
            onChange={(e) => setReferenceDate(e.target.value)}
            aria-label="Reference date for freshness evaluation (YYYY-MM-DD)"
          />
        </label>
        <button type="button" className="plad-btn plad-btn--secondary" onClick={handleResetAll}>
          <RotateCcw size={16} aria-hidden="true" /> Reset Local Data
        </button>
      </div>

      {viewState === 'loading' ? (
        <LoadingState
          title="Loading Public Library Directory"
          message="Preparing verified library attributes, accessibility status, and source audit metadata..."
        />
      ) : viewState === 'error' ? (
        <ErrorState
          title="Unable to load directory view"
          message={errorMessage || 'A temporary error occurred while preparing directory records.'}
          errorCode="PLAD_LOAD_ERROR"
          onRetry={handleRetry}
          retryCount={retryCount}
        />
      ) : (
        <div id="plad-main-content">
          <div className="plad-tablist" role="tablist" aria-label="Library directory sections">
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`plad-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`plad-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  className={`plad-tab${selected ? ' plad-tab--active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                  {tab.id === 'admin' && corrections.filter((c) => c.status === 'pending').length > 0 && (
                    <span className="plad-badge plad-badge--warning">
                      {corrections.filter((c) => c.status === 'pending').length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            id={`plad-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`plad-tab-${activeTab}`}
            className="plad-tabpanel"
          >
            {activeTab === 'directory' && (
              <DirectoryBrowserPanel
                records={records}
                filteredRecords={filteredRecords}
                filters={filters}
                onFiltersChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
                onResetFilters={() => setFilters(INITIAL_FILTERS)}
                selectedLibrary={selectedLibrary}
                onSelectLibrary={setSelectedLibraryId}
                onJumpToWorkflow={() => setActiveTab('workflow')}
                onJumpToCorrection={() => setActiveTab('correction')}
              />
            )}

            {activeTab === 'workflow' && (
              <ServiceWorkflowPanel
                records={records}
                selectedLibrary={selectedLibrary}
                onSelectLibrary={setSelectedLibraryId}
                selectedIntent={selectedIntent}
                onSelectIntent={setSelectedIntent}
                checkedChecklistIds={checkedChecklistIds}
                onToggleChecklist={handleToggleChecklist}
                followUps={followUps}
                onAddFollowUp={handleAddFollowUp}
                onUpdateFollowUpStatus={handleUpdateFollowUpStatus}
                onDeleteFollowUp={handleDeleteFollowUp}
                referenceDate={effectiveRefDate}
              />
            )}

            {activeTab === 'correction' && (
              <CorrectionReportPanel
                records={records}
                defaultLibraryId={selectedLibrary?.id}
                corrections={corrections}
                onSubmitCorrection={handleSubmitCorrection}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesAndGlossaryPanel
                records={records}
                referenceDate={effectiveRefDate}
              />
            )}

            {activeTab === 'admin' && (
              <AdminPanel
                records={records}
                corrections={corrections}
                adminOverrides={adminOverrides}
                auditLog={auditLog}
                onReviewCorrection={handleReviewCorrection}
                onSaveOverride={handleSaveOverride}
                onClearOverride={handleClearOverride}
                referenceDate={effectiveRefDate}
              />
            )}
          </div>
        </div>
      )}
    </main>
  );
}
