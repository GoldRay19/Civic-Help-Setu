/**
 * @file EmergencyLivestockNavigator8095.jsx
 * @description Standalone, low-bandwidth, privacy-conscious district navigator for
 * Issue #8095: Emergency livestock evacuation, veterinary referral and fodder support.
 */

import { Component, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import {
  DEFAULT_NAVIGATOR_INPUT,
  NON_GUARANTEE_BANNER,
  PRIVACY_BANNER,
  SAFETY_NON_DIAGNOSIS_BANNER,
  validateNavigatorInput,
} from './schema.js';
import {
  buildLowBandwidthPacketText,
  getTodayIsoDate,
  resolveNavigatorView,
} from './navigatorEngine.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';
import {
  ClaimsAndDocsPanel,
  ContactsPanel,
  NoticesAndReportsPanel,
  PrivacyAndCorrectionsPanel,
  ReliefAndFodderPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'contacts', label: 'Contacts & Coverage' },
  { id: 'notices', label: 'Notices vs. Public Reports' },
  { id: 'instructions', label: 'Relief & Fodder' },
  { id: 'claims', label: 'Claims & Documents' },
  { id: 'privacy', label: 'Offline & Privacy' },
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

function detectLowBandwidthPreference() {
  if (typeof navigator === 'undefined') return false;
  const conn = navigator.connection;
  if (!conn) return false;
  if (conn.saveData === true) return true;
  return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
}

class NavigatorErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error && error.message ? String(error.message) : 'Unexpected rendering error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="eln-page" aria-labelledby="eln-error-title">
          <div className="eln-card eln-alert eln-alert--danger" role="alert">
            <h1 id="eln-error-title">Unable to display Emergency Livestock Navigator</h1>
            <p>
              A browser error interrupted this page ({this.state.errorMessage}). No data was
              transmitted externally.
            </p>
            <button
              type="button"
              className="eln-btn eln-btn--primary"
              onClick={() => {
                clearPersistedState();
                this.setState({ hasError: false, errorMessage: '' });
                if (this.props.onReset) this.props.onReset();
              }}
            >
              Reset navigator &amp; try again
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

function NavigatorWorkspace({
  referenceDate,
  initialSourceState = 'ready',
  initialLowBandwidth,
  forceError = false,
}) {
  if (forceError) {
    throw new Error('Simulated navigator error state');
  }

  const [initialLoaded] = useState(() => loadPersistedState());
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    initialLoaded.state.consentToStoreLocally,
  );
  const [navigatorInput, setNavigatorInput] = useState(initialLoaded.state.navigatorInput);
  const [checkedDocIds, setCheckedDocIds] = useState(initialLoaded.state.checkedDocIds);
  const [lowBandwidthMode, setLowBandwidthMode] = useState(() =>
    typeof initialLowBandwidth === 'boolean'
      ? initialLowBandwidth
      : initialLoaded.state.lowBandwidthMode || detectLowBandwidthPreference(),
  );
  const [storageNotice, setStorageNotice] = useState(initialLoaded.notice);
  const [sourceState, setSourceState] = useState(initialSourceState);
  const [activeTab, setActiveTab] = useState('contacts');
  const [announcement, setAnnouncement] = useState('');

  // Strictly memory-only user drafts (never persisted to localStorage)
  const [publicReportDrafts, setPublicReportDrafts] = useState([]);
  const [privateDrafts, setPrivateDrafts] = useState([]);
  const [correctionTarget, setCorrectionTarget] = useState(null);

  const tabRefs = useRef([]);
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );

  const effectiveDate = referenceDate || getTodayIsoDate();
  const view = resolveNavigatorView(navigatorInput, effectiveDate, { publicReportDrafts });

  const persistIfConsented = (nextConsent, nextInput, nextLowBw, nextCheckedDocs) => {
    const result = savePersistedState({
      consentToStoreLocally: nextConsent,
      navigatorInput: nextInput,
      lowBandwidthMode: nextLowBw,
      checkedDocIds: nextCheckedDocs,
    });
    if (result.notice) setStorageNotice(result.notice);
    else if (!nextConsent) setStorageNotice('Memory-only mode active. Nothing saved locally.');
  };

  const handleUpdateInput = (patch) => {
    const next = validateNavigatorInput({ ...navigatorInput, ...patch });
    setNavigatorInput(next);
    if (consentToStoreLocally) {
      persistIfConsented(true, next, lowBandwidthMode, checkedDocIds);
    }
  };

  const handleResetFilters = () => {
    const next = { ...DEFAULT_NAVIGATOR_INPUT };
    setNavigatorInput(next);
    if (consentToStoreLocally) {
      persistIfConsented(true, next, lowBandwidthMode, checkedDocIds);
    }
    setAnnouncement('Filters reset to all verified jurisdictions.');
  };

  const handleToggleDoc = (docId) => {
    const next = checkedDocIds.includes(docId)
      ? checkedDocIds.filter((id) => id !== docId)
      : [...checkedDocIds, docId];
    setCheckedDocIds(next);
    if (consentToStoreLocally) {
      persistIfConsented(true, navigatorInput, lowBandwidthMode, next);
    }
  };

  const handleToggleLowBandwidth = (enabled) => {
    setLowBandwidthMode(enabled);
    if (consentToStoreLocally) {
      persistIfConsented(true, navigatorInput, enabled, checkedDocIds);
    }
    setAnnouncement(
      enabled ? 'Compact low-bandwidth layout enabled.' : 'Standard layout enabled.',
    );
  };

  const handleToggleConsent = (enabled) => {
    setConsentToStoreLocally(enabled);
    persistIfConsented(enabled, navigatorInput, lowBandwidthMode, checkedDocIds);
    setAnnouncement(
      enabled
        ? 'Opted in to save non-sensitive filters and checklist ticks locally.'
        : 'Local storage disabled and cleared. Memory-only mode active.',
    );
  };

  const handleClearAllData = () => {
    clearPersistedState();
    setConsentToStoreLocally(false);
    setNavigatorInput({ ...DEFAULT_NAVIGATOR_INPUT });
    setCheckedDocIds([]);
    setPublicReportDrafts([]);
    setPrivateDrafts([]);
    setCorrectionTarget(null);
    setStorageNotice('Cleared all local preferences and in-memory drafts.');
    setAnnouncement('All local data and in-memory drafts cleared.');
  };

  const handleOpenCorrection = (record) => {
    setCorrectionTarget({ id: record.id, title: record.title });
    setActiveTab('privacy');
    setAnnouncement(`Opened source-correction draft for ${record.title}.`);
  };

  const handleQuickDownloadText = () => {
    if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
    const text = buildLowBandwidthPacketText({ view, checkedDocIds, privateDrafts });
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'livestock-emergency-navigator.txt';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setAnnouncement('Downloaded compact plain-text offline packet.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className={`eln-page${lowBandwidthMode ? ' eln-page--lowbw' : ''}`}>
      <a className="eln-skip-link" href="#eln-main-content">
        Skip to navigator content
      </a>

      <nav className="eln-top-nav" aria-label="Civic navigation">
        <Link className="eln-link" to="/learn">
          ← Back to Learn Hub
        </Link>
        <div className="eln-top-controls">
          <span className={`eln-badge${isOnline ? ' eln-badge--ok' : ' eln-badge--warn'}`}>
            {isOnline ? 'Online (snapshot ready)' : 'Offline (cached view only)'}
          </span>
          <label className="eln-check-inline">
            <input
              type="checkbox"
              checked={lowBandwidthMode}
              onChange={(event) => handleToggleLowBandwidth(event.target.checked)}
            />
            Low-bandwidth mode
          </label>
          <button type="button" className="eln-btn eln-btn--sm" onClick={handleQuickDownloadText}>
            Download .txt
          </button>
        </div>
      </nav>

      <header className="eln-hero">
        <p className="eln-eyebrow">Animal Husbandry · Disaster Relief · Administrative Guidance</p>
        <h1>Emergency Livestock Evacuation, Veterinary Referral &amp; Fodder Support Navigator</h1>
        <p className="eln-lead">
          District-level public contacts, timestamped official relief notices separated from public
          reports, fodder support pathways, and livestock loss documentation guides — built for
          low-bandwidth access and privacy-conscious reporting.
        </p>
      </header>

      <div className="eln-banners">
        <div className="eln-banner eln-alert--danger" role="note">
          <strong>Emergency &amp; Non-Diagnosis Boundary:</strong> {SAFETY_NON_DIAGNOSIS_BANNER}
        </div>
        <div className="eln-banner eln-alert--info" role="note">
          <strong>Privacy Notice:</strong> {PRIVACY_BANNER}
        </div>
        <div className="eln-banner eln-alert--warn" role="note">
          <strong>No Automatic Approval:</strong> {NON_GUARANTEE_BANNER}
        </div>
      </div>

      <section className="eln-summary-grid" aria-label="Navigator snapshot counts">
        <div className="eln-stat">
          <span className="eln-stat-label">Official contacts</span>
          <strong className="eln-stat-value">{view.stats.officialContactCount}</strong>
        </div>
        <div className="eln-stat">
          <span className="eln-stat-label">Official notices</span>
          <strong className="eln-stat-value">{view.stats.officialNoticeCount}</strong>
        </div>
        <div className="eln-stat">
          <span className="eln-stat-label">Public / broadcaster reports</span>
          <strong className="eln-stat-value">{view.stats.publicReportCount}</strong>
        </div>
        <div className="eln-stat">
          <span className="eln-stat-label">Stale / archive / unavailable</span>
          <strong className="eln-stat-value">
            {view.stats.staleWarningCount} / {view.stats.unavailableCount}
          </strong>
        </div>
      </section>

      <div className="eln-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="eln-tablist" role="tablist" aria-label="Navigator sections">
        {TABS.map((tab, index) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`eln-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`eln-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className="eln-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <main id="eln-main-content" className="eln-main">
        <div
          id="eln-panel-contacts"
          role="tabpanel"
          aria-labelledby="eln-tab-contacts"
          hidden={activeTab !== 'contacts'}
        >
          <ContactsPanel
            view={view}
            sourceState={sourceState}
            onSourceStateChange={setSourceState}
            onUpdateInput={handleUpdateInput}
            onResetFilters={handleResetFilters}
            onOpenCorrection={handleOpenCorrection}
            onAnnounce={setAnnouncement}
          />
        </div>

        <div
          id="eln-panel-notices"
          role="tabpanel"
          aria-labelledby="eln-tab-notices"
          hidden={activeTab !== 'notices'}
        >
          <NoticesAndReportsPanel
            view={view}
            onAddPublicReport={(draft) => setPublicReportDrafts((prev) => [draft, ...prev])}
            onRemovePublicReport={(id) =>
              setPublicReportDrafts((prev) => prev.filter((item) => item.id !== id))
            }
            onOpenCorrection={handleOpenCorrection}
          />
        </div>

        <div
          id="eln-panel-instructions"
          role="tabpanel"
          aria-labelledby="eln-tab-instructions"
          hidden={activeTab !== 'instructions'}
        >
          <ReliefAndFodderPanel view={view} onUpdateInput={handleUpdateInput} />
        </div>

        <div
          id="eln-panel-claims"
          role="tabpanel"
          aria-labelledby="eln-tab-claims"
          hidden={activeTab !== 'claims'}
        >
          <ClaimsAndDocsPanel
            view={view}
            checkedDocIds={checkedDocIds}
            onToggleDoc={handleToggleDoc}
            privateDrafts={privateDrafts}
            onAddPrivateDraft={(entry) => setPrivateDrafts((prev) => [entry, ...prev])}
            onRemovePrivateDraft={(id) =>
              setPrivateDrafts((prev) => prev.filter((item) => item.id !== id))
            }
          />
        </div>

        <div
          id="eln-panel-privacy"
          role="tabpanel"
          aria-labelledby="eln-tab-privacy"
          hidden={activeTab !== 'privacy'}
        >
          <PrivacyAndCorrectionsPanel
            key={correctionTarget?.id || 'default'}
            view={view}
            lowBandwidthMode={lowBandwidthMode}
            onToggleLowBandwidth={handleToggleLowBandwidth}
            consentToStoreLocally={consentToStoreLocally}
            onToggleConsent={handleToggleConsent}
            storageNotice={storageNotice}
            onClearAllData={handleClearAllData}
            checkedDocIds={checkedDocIds}
            privateDrafts={privateDrafts}
            correctionTarget={correctionTarget}
            onAnnounce={setAnnouncement}
          />
        </div>
      </main>

      <footer className="eln-footer">
        <p>
          Reference date: <time dateTime={effectiveDate}>{effectiveDate}</time> · Storage:{' '}
          <strong>{consentToStoreLocally ? 'Opt-in local preferences' : 'Memory-only'}</strong> ·
          No external backend submission.
        </p>
      </footer>
    </div>
  );
}

export default function EmergencyLivestockNavigator8095(props) {
  const [resetSeed, setResetSeed] = useState(0);
  return (
    <NavigatorErrorBoundary onReset={() => setResetSeed((s) => s + 1)}>
      <NavigatorWorkspace key={resetSeed} {...props} />
    </NavigatorErrorBoundary>
  );
}
