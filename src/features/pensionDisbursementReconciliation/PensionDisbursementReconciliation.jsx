/**
 * @file PensionDisbursementReconciliation.jsx
 * @description Main accessible workspace shell for Issue #6872:
 * Pension Disbursement Reconciliation and Missing-Payment Resolution.
 */

import { useEffect, useRef, useState } from 'react';
import {
  CATALOG_AS_OF_DATE,
  CATALOG_VERSION,
} from './schema.js';
import {
  NON_GOVERNMENT_NOTICE,
  SYNTHETIC_SAMPLE_ENTRIES,
} from './catalog.js';
import {
  clearStoredState,
  DEFAULT_SESSION_STATE,
  loadStoredState,
  sanitizeStateForSave,
  saveStoredState,
} from './storage.js';
import {
  DocumentPrepPanel,
  GuidedNavigatorPanel,
  LedgerReconciliationPanel,
  PrivacyAndStoragePanel,
  SourcesAndFreshnessPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  Object.freeze({ id: 'navigator', label: 'Guided Navigator' }),
  Object.freeze({ id: 'ledger', label: 'Ledger Reconciliation' }),
  Object.freeze({ id: 'documents', label: 'Document Prep' }),
  Object.freeze({ id: 'sources', label: 'Sources & Freshness' }),
  Object.freeze({ id: 'privacy', label: 'Privacy & Storage' }),
]);

function getInitialOnlineState() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

export default function PensionDisbursementReconciliation({
  initialLoading = false,
  initialError = '',
  initialTab = 'navigator',
  storageAdapter,
}) {
  const [loading, setLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [isOnline, setIsOnline] = useState(getInitialOnlineState);
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'navigator',
  );
  const [reportSourceId, setReportSourceId] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);
  const [initialLoad] = useState(() => loadStoredState(storageAdapter));
  const [sessionState, setSessionState] = useState(initialLoad.state);
  const [storageMessage, setStorageMessage] = useState(initialLoad.warning || '');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => {
      setIsOnline(true);
      setAnnouncement('Back online. External official government links are reachable again.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setAnnouncement('You are offline. Local checklists, routing rules, and ledger calculations remain available.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const persistIfAllowed = (nextState, successMsg) => {
    const clean = sanitizeStateForSave(nextState);
    setSessionState(clean);
    const result = saveStoredState(clean, storageAdapter);
    if (result.error) {
      setStorageMessage(result.error);
    } else if (successMsg) {
      setStorageMessage(successMsg);
    } else if (!clean.consentToStoreLocally) {
      setStorageMessage('Memory-only mode active (nothing written to browser storage).');
    } else if (result.saved) {
      setStorageMessage('Saved locally inside this browser only.');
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
    setAnnouncement(`Added entry for ${entry.month}.`);
  };

  const handleRemoveEntry = (id) => {
    persistIfAllowed({
      ...sessionState,
      entries: sessionState.entries.filter((e) => e.id !== id),
    });
    setAnnouncement('Removed monthly entry.');
  };

  const handleLoadSample = () => {
    persistIfAllowed({
      ...sessionState,
      entries: [...SYNTHETIC_SAMPLE_ENTRIES],
    });
    setAnnouncement('Loaded 5 synthetic demonstration payment entries.');
  };

  const handleClearEntries = () => {
    persistIfAllowed({ ...sessionState, entries: [] });
    setAnnouncement('Cleared all monthly ledger entries.');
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
      setAnnouncement('Local storage disabled and saved browser data cleared.');
    } else {
      persistIfAllowed(
        { ...sessionState, consentToStoreLocally: true },
        'Opt-in enabled. Redacted selections and entries are saved inside this browser only.',
      );
      setAnnouncement('Local storage opt-in enabled.');
    }
  };

  const handleUpdateNotes = (privateNotes) => {
    const clean = { ...sessionState, privateNotes };
    setSessionState(clean);
    if (clean.consentToStoreLocally) {
      const res = saveStoredState(clean, storageAdapter);
      if (res.error) setStorageMessage(res.error);
    }
  };

  const handleClearAll = () => {
    clearStoredState(storageAdapter);
    setSessionState(sanitizeStateForSave(DEFAULT_SESSION_STATE));
    setReportSourceId('');
    setStorageMessage('Cleared all local data and returned to memory-only mode.');
    setAnnouncement('Cleared all local data and reset workspace.');
  };

  const handleReportSource = (sourceId) => {
    setReportSourceId(sourceId);
    setActiveTab('sources');
    setAnnouncement('Switched to Sources & Freshness to draft an incorrect-information report.');
  };

  const handleRetryLoad = () => {
    setLoadError('');
    setLoading(false);
    setAnnouncement('Reloaded local pension reconciliation workspace.');
  };

  return (
    <main className="pdr-root" aria-labelledby="pdr-page-title">
      <div className="pdr-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="pdr-skip-notice" role="note">
        <strong>Independent Civic Aid:</strong> {NON_GOVERNMENT_NOTICE}
      </div>

      <header className="pdr-hero">
        <span className="pdr-eyebrow">Civic Navigation Workflow · Issue #6872</span>
        <h1 id="pdr-page-title">Pension Disbursement Reconciliation & Missing-Payment Resolution</h1>
        <p>
          Understand which Central, State/UT, District, or Local-Body authority handles your pension, compare expected vs credited months privately, prepare required documents, verify source freshness, and escalate safely with official links.
        </p>
        <div className="pdr-status-strip">
          <span className="pdr-pill">Catalog {CATALOG_VERSION}</span>
          <span className="pdr-pill">Reviewed {CATALOG_AS_OF_DATE}</span>
          <span className={`pdr-pill ${sessionState.consentToStoreLocally ? 'pdr-pill--ok' : ''}`}>
            {sessionState.consentToStoreLocally ? 'Local storage: opted in' : 'Storage: memory-only'}
          </span>
          <span className={`pdr-pill ${isOnline ? 'pdr-pill--ok' : 'pdr-pill--warning'}`}>
            {isOnline ? 'Network: online' : 'Network: offline'}
          </span>
        </div>
      </header>

      {!isOnline && (
        <div className="pdr-banner pdr-banner--warning" role="status">
          <strong>You are currently offline</strong>
          <span>
            Jurisdiction routing, checklists, status explanations, and local ledger reconciliation continue to work offline. External official links require an internet connection to open.
          </span>
        </div>
      )}

      {loading && (
        <section className="pdr-card" role="status" aria-busy="true">
          <h2>Loading pension reconciliation workspace…</h2>
          <p className="pdr-muted">Preparing local jurisdiction rules and source-freshness indicators.</p>
        </section>
      )}

      {!loading && loadError && (
        <section className="pdr-banner pdr-banner--danger" role="alert">
          <strong>Could not initialize workspace</strong>
          <p style={{ margin: '0.25rem 0 0.75rem' }}>{loadError}</p>
          <button type="button" className="pdr-btn pdr-btn--primary" onClick={handleRetryLoad}>
            Retry loading workspace
          </button>
        </section>
      )}

      {!loading && !loadError && (
        <>
          <div role="tablist" aria-label="Pension reconciliation sections" className="pdr-tablist">
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`pdr-tab-${tab.id}`}
                  ref={(el) => { tabRefs.current[idx] = el; }}
                  type="button"
                  role="tab"
                  className="pdr-tab"
                  aria-selected={selected}
                  aria-controls={`pdr-panel-${tab.id}`}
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
            id={`pdr-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`pdr-tab-${activeTab}`}
            tabIndex={0}
          >
            {activeTab === 'navigator' && (
              <GuidedNavigatorPanel
                selection={sessionState.selection}
                onSelectionChange={handleSelectionChange}
                onReportSource={handleReportSource}
                onJumpToLedger={() => {
                  setActiveTab('ledger');
                  setAnnouncement('Switched to Ledger Reconciliation tab.');
                }}
              />
            )}

            {activeTab === 'ledger' && (
              <LedgerReconciliationPanel
                entries={sessionState.entries}
                onAddEntry={handleAddEntry}
                onRemoveEntry={handleRemoveEntry}
                onLoadSample={handleLoadSample}
                onClearEntries={handleClearEntries}
                onAnnounce={setAnnouncement}
              />
            )}

            {activeTab === 'documents' && (
              <DocumentPrepPanel
                selection={sessionState.selection}
                checkedDocIds={sessionState.checkedDocIds}
                onToggleDoc={handleToggleDoc}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesAndFreshnessPanel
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
                onAnnounce={setAnnouncement}
              />
            )}
          </section>
        </>
      )}
    </main>
  );
}
