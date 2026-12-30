import { useEffect, useMemo, useRef, useState } from 'react';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  AccountabilityPanel,
  DocumentsDraftPanel,
  GuidedRoutingPanel,
  SourcesCorrectionsPanel,
} from './DashboardPanels.jsx';
import { resolveJurisdictionRoute } from './engine.js';
import { DEFAULT_REFERENCE_DATE, SCHEMA_VERSION } from './schema.js';
import {
  clearPersistedState,
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'route', label: 'Guided Routing' },
  { id: 'documents', label: 'Documents & Draft' },
  { id: 'accountability', label: 'Hotspot Accountability' },
  { id: 'sources', label: 'Sources & Corrections' },
];

export default function UrbanFloodingDrainageHub({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialError = null,
  storageScope = 'default',
  storage,
}) {
  const [activeTab, setActiveTab] = useState('route');
  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [offlinePreview, setOfflinePreview] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(
    () => (typeof navigator !== 'undefined' ? navigator.onLine === false : false),
  );
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [selectedSourceId, setSelectedSourceId] = useState(OFFICIAL_SOURCES[0].id);

  const [persisted, setPersisted] = useState(() => {
    const loaded = loadPersistedState({ scope: storageScope, storage });
    return loaded;
  });
  const [storageNotice, setStorageNotice] = useState(persisted.notice || null);
  const tabRefs = useRef([]);

  const isOffline = browserOffline || offlinePreview;
  const draft = persisted.state.draft;
  const checkedDocs = persisted.state.checkedDocs;
  const correctionQueue = persisted.state.correctionQueue;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const result = savePersistedState(persisted.state, { scope: storageScope, storage });
    if (!result.ok && result.error) {
      setStorageNotice(result.error);
    }
  }, [persisted.state, storageScope, storage]);

  const resolution = useMemo(
    () => resolveJurisdictionRoute(draft, referenceDate),
    [draft, referenceDate],
  );

  function updateDraft(patch) {
    setPersisted((prev) => ({
      ...prev,
      state: {
        ...prev.state,
        draft: { ...prev.state.draft, ...patch },
      },
    }));
  }

  function toggleDoc(docId) {
    setPersisted((prev) => {
      const exists = prev.state.checkedDocs.includes(docId);
      const next = exists
        ? prev.state.checkedDocs.filter((id) => id !== docId)
        : [...prev.state.checkedDocs, docId];
      return {
        ...prev,
        state: { ...prev.state, checkedDocs: next },
      };
    });
  }

  function addCorrection(item) {
    setPersisted((prev) => ({
      ...prev,
      state: {
        ...prev.state,
        correctionQueue: [item, ...prev.state.correctionQueue],
      },
    }));
  }

  function handleFlagSource(sourceId) {
    setSelectedSourceId(sourceId);
    setActiveTab('sources');
    setAnnouncement(`Opened correction form for source ${sourceId}.`);
  }

  function handleClearLocalData() {
    clearPersistedState({ scope: storageScope, storage });
    setPersisted({ state: createDefaultPersistedState(), status: 'cleared', notice: null });
    setStorageNotice('Cleared all local drafts, checklist items, and queued corrections from this browser.');
    setAnnouncement('Local workspace data cleared.');
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
      setAnnouncement(`${targetTab.label} panel selected.`);
    }
  }

  return (
    <div className="ufda-shell" data-low-bandwidth={lowBandwidth ? 'true' : 'false'}>
      <a className="ufda-skip-link" href="#ufda-main-content">
        Skip to main content
      </a>

      <header className="ufda-header">
        <p className="ufda-kicker">Civic Help Setu · Navigation Aid · Schema v{SCHEMA_VERSION}</p>
        <h1>Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard</h1>
        <p className="ufda-subtitle">
          Jurisdiction-aware guidance across Central, State, District, and Local Body authorities — with official source freshness, privacy-minimized local preparation, and safe escalation options.
        </p>

        <div className="ufda-scope-banner" role="note">
          <strong>Important scope notice:</strong> This is an <strong>information and navigation aid only</strong>. Civic Help Setu does <strong>not</strong> submit, deliver, track, or approve government complaints, does <strong>not</strong> make legal or asset-ownership determinations, is <strong>not</strong> an emergency dispatch service, and cannot guarantee any outcome.
        </div>

        <div className="ufda-utility-row">
          <button
            type="button"
            className="ufda-btn"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((v) => !v)}
          >
            {lowBandwidth ? 'Low-bandwidth mode: On' : 'Low-bandwidth mode: Off'}
          </button>
          <button
            type="button"
            className="ufda-btn"
            aria-pressed={offlinePreview}
            onClick={() => setOfflinePreview((v) => !v)}
          >
            {offlinePreview ? 'Exit offline preview' : 'Preview offline mode'}
          </button>
          <button
            type="button"
            className="ufda-btn ufda-btn--danger"
            onClick={handleClearLocalData}
          >
            Clear local data
          </button>
        </div>
      </header>

      <div aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {announcement}
      </div>

      {resolution.safetyTriggered && (
        <div className="ufda-alert ufda-alert--danger" role="alert">
          <strong>Immediate safety warning (not emergency dispatch):</strong> Stay away from flooded underpasses, open manholes, fast-moving water, and downed power lines. Move to dry, higher ground and contact your local emergency services directly (e.g., India emergency number <strong>112</strong>).
        </div>
      )}

      {isOffline && (
        <div className="ufda-alert ufda-alert--warn" role="alert">
          <strong>Offline mode active:</strong> Saved reference rules, guided routing, checklist, and local draft tools remain available offline. External official portal links require an internet connection to open.
        </div>
      )}

      {storageNotice && (
        <div className="ufda-alert ufda-alert--info" role="status">
          {storageNotice}
        </div>
      )}

      <nav aria-label="Dashboard sections">
        <div className="ufda-tablist" role="tablist" aria-label="Urban flooding workflow tabs">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`ufda-tab-${tab.id}`}
                ref={(el) => { tabRefs.current[index] = el; }}
                type="button"
                role="tab"
                className="ufda-tab"
                aria-selected={selected}
                aria-controls={`ufda-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="ufda-main-content">
        {isLoading ? (
          <section className="ufda-card" role="status" aria-busy="true">
            <h2>Loading urban flooding workflow…</h2>
            <p className="ufda-muted">Preparing local source catalog and freshness checks.</p>
            <button type="button" className="ufda-btn" onClick={() => setIsLoading(false)}>
              Show workspace now
            </button>
          </section>
        ) : errorMessage ? (
          <section className="ufda-card" role="alert">
            <h2>Unable to load workspace state</h2>
            <p>{errorMessage}</p>
            <button
              type="button"
              className="ufda-btn ufda-btn--primary"
              onClick={() => {
                setErrorMessage(null);
                setAnnouncement('Recovered workspace view.');
              }}
            >
              Retry and restore workspace
            </button>
          </section>
        ) : (
          <>
            {activeTab === 'route' && (
              <div id="ufda-panel-route" role="tabpanel" aria-labelledby="ufda-tab-route">
                <GuidedRoutingPanel
                  draft={draft}
                  onUpdateDraft={updateDraft}
                  resolution={resolution}
                  onFlagSource={handleFlagSource}
                  onGoToDocuments={() => {
                    setActiveTab('documents');
                    setAnnouncement('Moved to Documents and Draft panel.');
                  }}
                />
              </div>
            )}
            {activeTab === 'documents' && (
              <div id="ufda-panel-documents" role="tabpanel" aria-labelledby="ufda-tab-documents">
                <DocumentsDraftPanel
                  draft={draft}
                  onUpdateDraft={updateDraft}
                  checkedDocs={checkedDocs}
                  onToggleDoc={toggleDoc}
                  resolution={resolution}
                  isOffline={isOffline}
                  onAnnounce={setAnnouncement}
                />
              </div>
            )}
            {activeTab === 'accountability' && (
              <div id="ufda-panel-accountability" role="tabpanel" aria-labelledby="ufda-tab-accountability">
                <AccountabilityPanel
                  referenceDate={referenceDate}
                  onFlagSource={handleFlagSource}
                  onAnnounce={setAnnouncement}
                />
              </div>
            )}
            {activeTab === 'sources' && (
              <div id="ufda-panel-sources" role="tabpanel" aria-labelledby="ufda-tab-sources">
                <SourcesCorrectionsPanel
                  referenceDate={referenceDate}
                  selectedSourceId={selectedSourceId}
                  onSelectSourceId={setSelectedSourceId}
                  correctionQueue={correctionQueue}
                  onAddCorrection={addCorrection}
                  onAnnounce={setAnnouncement}
                />
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
