/**
 * @file PensionReconciliationGuide6892.jsx
 * @description Accessible, responsive, offline-capable civic workflow shell for Issue #6892:
 * Pension Disbursement Reconciliation and Missing-Payment Resolution.
 */

import { useEffect, useRef, useState } from 'react';
import {
  CATALOG_AS_OF_DATE,
  CATALOG_VERSION,
  getTodayIsoDate,
  ISSUE_NUMBER,
} from './schema.js';
import {
  NON_GOVERNMENT_NOTICE,
  SYNTHETIC_SAMPLE_CYCLES,
} from './sources.js';
import {
  clearStoredState,
  DEFAULT_SESSION_STATE,
  loadStoredState,
  sanitizeStateForSave,
  saveStoredState,
} from './storage.js';
import {
  DecisionGuidePanel,
  PaymentReconciliationPanel,
  PreparationAndStatusPanel,
  PrivacyAndStoragePanel,
  SourcesAndCorrectionPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  Object.freeze({ id: 'guide', label: 'Decision Guide' }),
  Object.freeze({ id: 'reconcile', label: 'Reconciliation' }),
  Object.freeze({ id: 'prepare', label: 'Docs & Statuses' }),
  Object.freeze({ id: 'sources', label: 'Sources & Report' }),
  Object.freeze({ id: 'privacy', label: 'Privacy & Storage' }),
]);

function getInitialOnlineState() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

export default function PensionReconciliationGuide6892({
  initialLoading = false,
  initialError = '',
  initialTab = 'guide',
  asOfDate,
  storageAdapter,
}) {
  const effectiveAsOfDate = asOfDate || getTodayIsoDate();
  const [loading, setLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [isOnline, setIsOnline] = useState(getInitialOnlineState);
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'guide',
  );
  const [reportSourceId, setReportSourceId] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  const [initialLoad] = useState(() => loadStoredState(storageAdapter));
  const [sessionState, setSessionState] = useState(initialLoad.state);
  const [storageMessage, setStorageMessage] = useState(initialLoad.warning || '');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => {
      setIsOnline(true);
      setAnnouncement('Back online. External official government links are available again.');
    };
    const onOffline = () => {
      setIsOnline(false);
      setAnnouncement('You are offline. Local checklists, routing rules, status explainers, and reconciliation remain available.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const persistIfAllowed = (nextState, message) => {
    const clean = sanitizeStateForSave(nextState);
    setSessionState(clean);
    const result = saveStoredState(clean, storageAdapter);
    if (result.error) {
      setStorageMessage(result.error);
    } else if (message) {
      setStorageMessage(message);
    } else if (!clean.consentToStoreLocally) {
      setStorageMessage('Memory-only mode active (nothing written to browser storage).');
    } else if (result.saved) {
      setStorageMessage('Saved redacted copy locally inside this browser only.');
    }
  };

  const handleTabKeyDown = (event, idx) => {
    let targetIdx = null;
    if (event.key === 'ArrowRight') targetIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') targetIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') targetIdx = 0;
    else if (event.key === 'End') targetIdx = TABS.length - 1;

    if (targetIdx !== null) {
      event.preventDefault();
      const targetTab = TABS[targetIdx];
      setActiveTab(targetTab.id);
      setAnnouncement(`Opened ${targetTab.label} tab.`);
      tabRefs.current[targetIdx]?.focus();
    }
  };

  const handleSelectionChange = (selection) => {
    persistIfAllowed({ ...sessionState, selection });
    setAnnouncement('Updated jurisdiction and pension workflow guidance.');
  };

  const handleAddEntry = (entry) => {
    persistIfAllowed({
      ...sessionState,
      entries: [...sessionState.entries, entry],
    });
    setAnnouncement(`Added payment cycle ${entry.month}.`);
  };

  const handleRemoveEntry = (id) => {
    persistIfAllowed({
      ...sessionState,
      entries: sessionState.entries.filter((entry) => entry.id !== id),
    });
    setAnnouncement('Removed payment cycle.');
  };

  const handleLoadSample = () => {
    persistIfAllowed({
      ...sessionState,
      entries: [...SYNTHETIC_SAMPLE_CYCLES],
    });
    setAnnouncement('Loaded 5 synthetic demonstration payment cycles.');
  };

  const handleClearEntries = () => {
    persistIfAllowed({ ...sessionState, entries: [] });
    setAnnouncement('Cleared all logged payment cycles.');
  };

  const handleToggleDoc = (docId) => {
    const exists = sessionState.checkedDocIds.includes(docId);
    const checkedDocIds = exists
      ? sessionState.checkedDocIds.filter((id) => id !== docId)
      : [...sessionState.checkedDocIds, docId];
    persistIfAllowed({ ...sessionState, checkedDocIds });
    setAnnouncement(exists ? 'Unchecked document item.' : 'Marked document item ready.');
  };

  const handleToggleConsent = (enabled) => {
    if (!enabled) {
      clearStoredState(storageAdapter);
      persistIfAllowed(
        { ...sessionState, consentToStoreLocally: false },
        'Opted out and deleted any saved browser copy. Continuing in memory only.',
      );
      setAnnouncement('Local storage disabled and saved copy cleared.');
    } else {
      persistIfAllowed(
        { ...sessionState, consentToStoreLocally: true },
        'Opt-in enabled. Redacted selections and entries are saved inside this browser only.',
      );
      setAnnouncement('Local storage opt-in enabled.');
    }
  };

  const handleUpdateNotes = (privateNotes) => {
    const updated = { ...sessionState, privateNotes };
    setSessionState(updated);
    if (updated.consentToStoreLocally) {
      const result = saveStoredState(updated, storageAdapter);
      if (result.error) setStorageMessage(result.error);
    }
  };

  const handleClearAll = () => {
    clearStoredState(storageAdapter);
    setSessionState(sanitizeStateForSave(DEFAULT_SESSION_STATE));
    setReportSourceId('');
    setStorageMessage('Cleared all local data and returned to memory-only mode.');
    setAnnouncement('Cleared all local data and reset the workspace.');
  };

  const handleReportSource = (sourceId) => {
    setReportSourceId(sourceId);
    setActiveTab('sources');
    setAnnouncement('Opened Sources & Report to prepare a redacted correction draft.');
  };

  const handleRetryLoad = () => {
    setLoadError('');
    setLoading(false);
    setAnnouncement('Reloaded local pension reconciliation workflow.');
  };

  return (
    <main className="prg6892-root" aria-labelledby="prg6892-title">
      <a href={`#prg6892-panel-${activeTab}`} className="prg6892-skip-link">
        Skip to active workflow panel
      </a>

      <div className="prg6892-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="prg6892-disclaimer" role="note">
        <strong>Independent Civic Aid:</strong> {NON_GOVERNMENT_NOTICE}
      </div>

      <header className="prg6892-hero">
        <span className="prg6892-eyebrow">Guided Civic Workflow · Issue #{ISSUE_NUMBER}</span>
        <h1 id="prg6892-title">Pension Disbursement Reconciliation &amp; Missing-Payment Resolution</h1>
        <p>
          Identify the right Central, State/UT, District, or Local-Body pension authority, track missing or short payment cycles privately, prepare official documents, understand portal statuses, check source freshness, and escalate safely.
        </p>
        <div className="prg6892-pill-row">
          <span className="prg6892-pill">Catalog {CATALOG_VERSION}</span>
          <span className="prg6892-pill">Reviewed {CATALOG_AS_OF_DATE}</span>
          <span className={`prg6892-pill ${sessionState.consentToStoreLocally ? 'prg6892-pill--ok' : ''}`}>
            {sessionState.consentToStoreLocally ? 'Storage: opted in (local only)' : 'Storage: memory-only'}
          </span>
          <span className={`prg6892-pill ${isOnline ? 'prg6892-pill--ok' : 'prg6892-pill--warn'}`}>
            {isOnline ? 'Network: online' : 'Network: offline'}
          </span>
        </div>
      </header>

      {!isOnline && (
        <div className="prg6892-banner prg6892-banner--warn" role="status">
          <strong>You are currently offline</strong>
          <span>
            Decision guidance, official process stages, status explanations, checklists, and private reconciliation continue to work offline. External government links require an internet connection.
          </span>
        </div>
      )}

      {loading && (
        <section className="prg6892-card" role="status" aria-busy="true">
          <h2>Loading pension reconciliation guide…</h2>
          <p className="prg6892-muted">Preparing local jurisdiction rules and source-freshness checks.</p>
        </section>
      )}

      {!loading && loadError && (
        <section className="prg6892-banner prg6892-banner--error" role="alert">
          <strong>Could not initialize workspace</strong>
          <p style={{ margin: '0.25rem 0 0.75rem' }}>{loadError}</p>
          <button type="button" className="prg6892-btn prg6892-btn--primary" onClick={handleRetryLoad}>
            Retry loading workspace
          </button>
        </section>
      )}

      {!loading && !loadError && (
        <>
          <div role="tablist" aria-label="Pension reconciliation workflow sections" className="prg6892-tablist">
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`prg6892-tab-${tab.id}`}
                  ref={(el) => { tabRefs.current[idx] = el; }}
                  type="button"
                  role="tab"
                  className="prg6892-tab"
                  aria-selected={selected}
                  aria-controls={`prg6892-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setAnnouncement(`Opened ${tab.label} tab.`);
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <section
            id={`prg6892-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`prg6892-tab-${activeTab}`}
            tabIndex={0}
          >
            {activeTab === 'guide' && (
              <DecisionGuidePanel
                selection={sessionState.selection}
                asOfDate={effectiveAsOfDate}
                isOnline={isOnline}
                onSelectionChange={handleSelectionChange}
                onReportSource={handleReportSource}
                onJumpToTab={(tabId) => {
                  setActiveTab(tabId);
                  const found = TABS.find((t) => t.id === tabId);
                  if (found) setAnnouncement(`Opened ${found.label} tab.`);
                }}
              />
            )}

            {activeTab === 'reconcile' && (
              <PaymentReconciliationPanel
                state={sessionState}
                asOfDate={effectiveAsOfDate}
                onAddEntry={handleAddEntry}
                onRemoveEntry={handleRemoveEntry}
                onLoadSample={handleLoadSample}
                onClearEntries={handleClearEntries}
                onAnnounce={setAnnouncement}
              />
            )}

            {activeTab === 'prepare' && (
              <PreparationAndStatusPanel
                selection={sessionState.selection}
                checkedDocIds={sessionState.checkedDocIds}
                onToggleDoc={handleToggleDoc}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesAndCorrectionPanel
                asOfDate={effectiveAsOfDate}
                isOnline={isOnline}
                preselectedSourceId={reportSourceId}
                onAnnounce={setAnnouncement}
              />
            )}

            {activeTab === 'privacy' && (
              <PrivacyAndStoragePanel
                state={sessionState}
                storageMessage={storageMessage}
                onToggleConsent={handleToggleConsent}
                onUpdateNotes={handleUpdateNotes}
                onClearAll={handleClearAll}
              />
            )}
          </section>
        </>
      )}
    </main>
  );
}
