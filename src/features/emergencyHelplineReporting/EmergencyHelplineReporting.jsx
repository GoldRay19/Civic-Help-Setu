/**
 * @file EmergencyHelplineReporting.jsx
 * @description Standalone, responsive, plain-language, keyboard-accessible
 * workflow for reporting disconnected, incorrect, duplicated, or misrouted
 * emergency and public-service helpline numbers (Issue #8100).
 */

import { Component, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { BASELINE_HELPLINES } from './catalog.js';
import {
  buildPublicDirectoryView,
  buildPublicQueueSummary,
  createInitialWorkflowState,
  exportAuditLogCsv,
  getDirectoryCategories,
  submitHelplineReport,
  transitionReportStatus,
} from './reportEngine.js';
import {
  AuditHistoryPanel,
  PublicDirectoryPanel,
  ReportIssuePanel,
  ReviewQueuePanel,
  SourcesAndOwnershipPanel,
  UrgentFallbackBanner,
} from './ReportingPanels.jsx';
import { ROLES, SOURCE_STATUSES, getTodayIsoDate } from './schema.js';
import { clearPersistedState, loadPersistedState, savePersistedState } from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Directory' },
  { id: 'report', label: 'Report an issue' },
  { id: 'review', label: 'Review queue' },
  { id: 'audit', label: 'Audit history' },
  { id: 'sources', label: 'Sources & limits' },
];

function subscribeOnlineStatus(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') return true;
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

class ReportingErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error && error.message ? String(error.message) : 'Unexpected error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="ehr-page">
          <ErrorState
            title="Unable to display helpline reporting tool"
            message={`A client-side error interrupted this view (${this.state.errorMessage}). No data was sent to any server.`}
            onRetry={() => {
              clearPersistedState();
              this.setState({ hasError: false, errorMessage: '' });
            }}
            retryLabel="Reset and try again"
          />
        </main>
      );
    }
    return this.props.children;
  }
}

function triggerCsvDownload(filename, csvContent) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

function ReportingWorkspace({
  referenceDate,
  initialLoading = false,
  initialError = '',
  forceError = false,
}) {
  if (forceError) {
    throw new Error('Simulated reporting workspace error');
  }

  const [loaded] = useState(() => loadPersistedState());
  const [workflowState, setWorkflowState] = useState(() => createInitialWorkflowState(loaded.state));
  const [storageNotice, setStorageNotice] = useState(loaded.notice);
  const [activeTab, setActiveTab] = useState('directory');
  const [actorRole, setActorRole] = useState(ROLES.RESIDENT);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedListingId, setSelectedListingId] = useState(BASELINE_HELPLINES[0]?.id || 'unlisted');
  const [copiedId, setCopiedId] = useState(null);
  const [copyErrorId, setCopyErrorId] = useState(null);
  const [exportNotice, setExportNotice] = useState('');
  const [loading, setLoading] = useState(Boolean(initialLoading));
  const [loadError, setLoadError] = useState(initialError);

  const tabRefs = useRef([]);
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const effectiveDate = referenceDate || getTodayIsoDate();
  const categories = getDirectoryCategories();
  const allListings = buildPublicDirectoryView(workflowState, { referenceDate: effectiveDate });
  const filteredListings = buildPublicDirectoryView(workflowState, {
    query,
    category,
    statusFilter,
    referenceDate: effectiveDate,
  });
  const queueSummary = buildPublicQueueSummary(workflowState);
  const staleCount = allListings.filter((item) => item.freshness === 'stale').length;
  const unavailableCount = allListings.filter(
    (item) => item.sourceStatus === SOURCE_STATUSES.UNAVAILABLE
  ).length;

  function persistIfEnabled(nextState) {
    setWorkflowState(nextState);
    if (nextState.persistLocally) {
      const saved = savePersistedState(nextState);
      setStorageNotice(saved.notice);
    }
  }

  function handleSubmitReport(rawInput, allowLinkAsDuplicate) {
    const result = submitHelplineReport(workflowState, rawInput, {
      referenceDate: effectiveDate,
      allowLinkAsDuplicate,
    });
    if (result.state !== workflowState) {
      persistIfEnabled(result.state);
    }
    return result;
  }

  function handleTransition(input) {
    const result = transitionReportStatus(workflowState, input, {
      actorRole,
      referenceDate: effectiveDate,
    });
    if (result.ok) {
      persistIfEnabled(result.state);
    }
    return result;
  }

  function handleTogglePersist(checked) {
    if (checked) {
      const next = { ...workflowState, persistLocally: true };
      const saved = savePersistedState(next);
      setWorkflowState(saved.ok ? next : { ...workflowState, persistLocally: false });
      setStorageNotice(saved.notice);
    } else {
      clearPersistedState();
      setWorkflowState({ ...workflowState, persistLocally: false });
      setStorageNotice('Local saving disabled and saved browser copy removed.');
    }
  }

  function handleClearLocalData() {
    clearPersistedState();
    setWorkflowState(createInitialWorkflowState({ persistLocally: false }));
    setStorageNotice('All local reports, staged corrections, and audit entries were cleared.');
  }

  async function handleCopyNumber(id, number) {
    try {
      if (typeof navigator !== 'undefined' && navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(number);
        setCopiedId(id);
        setCopyErrorId(null);
      } else {
        setCopyErrorId(id);
      }
    } catch {
      setCopyErrorId(id);
    }
  }

  function handleExportCsv() {
    const csv = exportAuditLogCsv(workflowState.auditLog);
    const ok = triggerCsvDownload('helpline-report-audit-log.csv', csv);
    setExportNotice(
      ok
        ? 'Audit history exported as a formula-safe CSV file.'
        : 'File download is unavailable in this environment.'
    );
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <main className="ehr-page">
      <a className="ehr-skip-link" href="#ehr-main-panel">
        Skip to helpline reporting workspace
      </a>

      <header className="ehr-header">
        <p className="ehr-eyebrow">Civic Help Setu · Public Directory Safety</p>
        <h1>Emergency Helpline Wrong-Number &amp; Failed-Contact Reporting</h1>
        <p className="ehr-lead">
          Report disconnected, wrong, duplicate, or misrouted emergency and public-service phone
          numbers. Public listings stay unchanged until a reviewer checks an authoritative{' '}
          <code>.gov.in</code> or <code>.nic.in</code> source.
        </p>
        <p className="ehr-muted" style={{ marginTop: 0 }}>
          <Link to="/learn">Back to Civic Help Setu learning tools</Link>
        </p>
      </header>

      <UrgentFallbackBanner
        isOnline={isOnline}
        staleCount={staleCount}
        unavailableCount={unavailableCount}
        onCopyNumber={handleCopyNumber}
        copiedId={copiedId}
        copyErrorId={copyErrorId}
      />

      {loading ? (
        <LoadingState
          title="Loading helpline directory"
          message="Checking baseline listings and official source notes..."
        />
      ) : loadError ? (
        <ErrorState
          title="Unable to load helpline reporting workspace"
          message={loadError}
          onRetry={() => {
            setLoadError('');
            setLoading(false);
          }}
          retryLabel="Retry loading"
        />
      ) : (
        <>
          <div className="ehr-tablist" role="tablist" aria-label="Helpline reporting sections">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`ehr-tab-${tab.id}`}
                type="button"
                role="tab"
                className="ehr-tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`ehr-tabpanel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            id="ehr-main-panel"
            tabIndex={-1}
          >
            {exportNotice && (
              <div className="ehr-alert ehr-alert--info" role="status" aria-live="polite">
                {exportNotice}
              </div>
            )}

            <div
              id={`ehr-tabpanel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`ehr-tab-${activeTab}`}
            >
              {activeTab === 'directory' && (
                <PublicDirectoryPanel
                  listings={filteredListings}
                  categories={categories}
                  queueSummary={queueSummary}
                  query={query}
                  category={category}
                  statusFilter={statusFilter}
                  onQueryChange={setQuery}
                  onCategoryChange={setCategory}
                  onStatusFilterChange={setStatusFilter}
                  onResetFilters={() => {
                    setQuery('');
                    setCategory('All');
                    setStatusFilter('all');
                  }}
                  onStartReport={(id) => {
                    setSelectedListingId(id);
                    setActiveTab('report');
                  }}
                  onCopyNumber={handleCopyNumber}
                  copiedId={copiedId}
                  copyErrorId={copyErrorId}
                />
              )}

              {activeTab === 'report' && (
                <ReportIssuePanel
                  selectedListingId={selectedListingId}
                  onSelectedListingChange={setSelectedListingId}
                  onSubmitReport={handleSubmitReport}
                  referenceDate={effectiveDate}
                />
              )}

              {activeTab === 'review' && (
                <ReviewQueuePanel
                  reports={workflowState.reports}
                  actorRole={actorRole}
                  onRoleChange={setActorRole}
                  referenceDate={effectiveDate}
                  onTransition={handleTransition}
                  onJumpToReport={() => setActiveTab('report')}
                />
              )}

              {activeTab === 'audit' && (
                <AuditHistoryPanel
                  auditLog={workflowState.auditLog}
                  onExportCsv={handleExportCsv}
                />
              )}

              {activeTab === 'sources' && <SourcesAndOwnershipPanel listings={allListings} />}
            </div>
          </div>
        </>
      )}

      <footer className="ehr-storage-bar" aria-label="Local privacy and storage controls">
        <div>
          <label className="ehr-checkbox-label">
            <input
              type="checkbox"
              checked={workflowState.persistLocally}
              onChange={(e) => handleTogglePersist(e.target.checked)}
            />
            <span>Save redacted draft reports in this browser (off by default)</span>
          </label>
          {storageNotice && (
            <p className="ehr-muted" role="status" style={{ margin: '0.2rem 0 0' }}>
              {storageNotice}
            </p>
          )}
        </div>
        <button type="button" className="ehr-btn" onClick={handleClearLocalData}>
          Clear local data
        </button>
      </footer>
    </main>
  );
}

export default function EmergencyHelplineReporting(props) {
  return (
    <ReportingErrorBoundary>
      <ReportingWorkspace {...props} />
    </ReportingErrorBoundary>
  );
}
