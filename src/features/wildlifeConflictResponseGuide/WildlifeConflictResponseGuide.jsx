import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_RULE_VERSION,
  OFFICIAL_SOURCES,
  REFERENCE_DATE,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  buildEscalationPlan,
  buildEvidenceChecklist,
  computeSourceHealthSummary,
  resolveJurisdictionRouting,
  resolveResponseTriage,
} from './engine.js';
import {
  clearGuideState,
  loadGuideState,
  saveGuideState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, getTranslations } from './translations.js';
import {
  CompensationProcessPanel,
  EvidenceAndNotesPanel,
  GlossaryPanel,
  JurisdictionRoutingPanel,
  SafetyResponsePanel,
} from './GuidePanels.jsx';
import './workspace.css';

const TAB_KEYS = ['response', 'routing', 'evidence', 'compensation', 'glossary'];

function readInitialOnline() {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export default function WildlifeConflictResponseGuide({
  initialViewState = 'ready',
  initialLang = 'en',
  referenceDate = REFERENCE_DATE,
} = {}) {
  const [lang, setLang] = useState(initialLang);
  const [activeTab, setActiveTab] = useState('response');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(readInitialOnline);
  const [announcement, setAnnouncement] = useState('');
  const [selection, setSelection] = useState({
    jurisdictionId: 'maharashtra',
    incidentType: 'crop_damage',
    zoneContext: 'buffer_esz',
    urgencyId: 'post_incident_damage',
  });

  const initialLoaded = useMemo(() => loadGuideState(), []);
  const [storeState, setStoreState] = useState(initialLoaded.state);
  const [storageWarning, setStorageWarning] = useState(initialLoaded.parseError);
  const [storageFallback, setStorageFallback] = useState(initialLoaded.fallback);
  const tabRefs = useRef([]);

  const t = getTranslations(lang);

  const triage = useMemo(
    () => resolveResponseTriage({
      urgencyId: selection.urgencyId,
      incidentType: selection.incidentType,
      referenceDate,
    }),
    [selection.urgencyId, selection.incidentType, referenceDate]
  );

  const routing = useMemo(
    () => resolveJurisdictionRouting({
      jurisdictionId: selection.jurisdictionId,
      incidentType: selection.incidentType,
      zoneContext: selection.zoneContext,
      referenceDate,
    }),
    [selection.jurisdictionId, selection.incidentType, selection.zoneContext, referenceDate]
  );

  const checklist = useMemo(
    () => buildEvidenceChecklist({
      incidentType: selection.incidentType,
      zoneContext: selection.zoneContext,
    }),
    [selection.incidentType, selection.zoneContext]
  );

  const escalationPlan = useMemo(
    () => buildEscalationPlan({
      jurisdictionId: selection.jurisdictionId,
      referenceDate,
    }),
    [selection.jurisdictionId, referenceDate]
  );

  const sourceHealth = useMemo(
    () => computeSourceHealthSummary(OFFICIAL_SOURCES, referenceDate),
    [referenceDate]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const updateStore = (updater) => {
    setStoreState((prev) => {
      const next = updater(prev);
      const saved = saveGuideState(next);
      if (saved.fallback) {
        setStorageFallback(true);
        setAnnouncement(t.storageFallback);
      }
      return saved.state;
    });
  };

  const handleSelectChange = (patch) => {
    setSelection((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleEvidence = (itemId) => {
    updateStore((prev) => {
      const exists = prev.checkedEvidence.includes(itemId);
      const checkedEvidence = exists
        ? prev.checkedEvidence.filter((id) => id !== itemId)
        : [...prev.checkedEvidence, itemId];
      return { ...prev, checkedEvidence };
    });
  };

  const handleSaveNote = (draft) => {
    updateStore((prev) => ({
      ...prev,
      notes: [draft, ...prev.notes].slice(0, 25),
    }));
  };

  const handleDeleteNote = (noteId) => {
    updateStore((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== noteId),
    }));
    setAnnouncement('Removed local preparation note.');
  };

  const handleSaveCorrection = (draft) => {
    updateStore((prev) => ({
      ...prev,
      correctionDrafts: [draft, ...prev.correctionDrafts].slice(0, 15),
    }));
  };

  const handleClearLocal = () => {
    const empty = clearGuideState();
    setStoreState(empty);
    setStorageWarning(false);
    setAnnouncement(t.clearConfirm);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      if (tabRefs.current[nextIndex]) tabRefs.current[nextIndex].focus();
    }
  };

  const handleGoToTab = (tabKey) => {
    if (TAB_KEYS.includes(tabKey)) {
      setViewState('ready');
      setActiveTab(tabKey);
    }
  };

  return (
    <main className="wcrs-shell" data-testid="wcrs-workspace">
      <div className="wcrs-container">
        <StandardPageHeader
          eyebrow={t.eyebrow}
          badgeText={t.badge}
          badgeType="warning"
          align="left"
          maxWidth="960px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Wildlife Conflict Response Guide' },
          ]}
          title={t.title}
          subtitle={t.subtitle}
        />

        <div className="wcrs-sr-only" aria-live="polite" role="status">
          {announcement}
        </div>

        <aside className="wcrs-disclaimer" role="note" aria-label={t.disclaimerTitle}>
          <strong>{t.disclaimerTitle}:</strong> {t.disclaimerBody}
        </aside>

        {!isOnline && (
          <div className="wcrs-alert wcrs-alert--warning" role="status">
            {t.offlineBanner}
          </div>
        )}

        {storageWarning && (
          <div className="wcrs-alert wcrs-alert--warning" role="status">
            {t.corruptRecovery}
          </div>
        )}

        {storageFallback && (
          <div className="wcrs-alert wcrs-alert--info" role="status">
            {t.storageFallback}
          </div>
        )}

        <div className="wcrs-toolbar">
          <div className="wcrs-toolbar__meta">
            <span>{t.freshnessPrefix} <strong>{referenceDate}</strong></span>
            <span>• Rule version: <code>{CATALOG_RULE_VERSION}</code></span>
            <span>• Stale threshold: {STALE_AFTER_DAYS} days</span>
            <span>• {t.noLiveStatus}</span>
          </div>

          <div className="wcrs-toolbar__controls">
            <label htmlFor="wcrs-lang-select" className="wcrs-inline-label">
              {t.languageLabel}
            </label>
            <select
              id="wcrs-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>{item.label}</option>
              ))}
            </select>

            <button
              type="button"
              className="wcrs-btn wcrs-btn--small"
              onClick={() => setViewState('loading')}
            >
              {t.stateControls.loading}
            </button>
            <button
              type="button"
              className="wcrs-btn wcrs-btn--small"
              onClick={() => {
                setViewState('empty');
                setActiveTab('evidence');
              }}
            >
              {t.stateControls.empty}
            </button>
            <button
              type="button"
              className="wcrs-btn wcrs-btn--small"
              onClick={() => setViewState('error')}
            >
              {t.stateControls.error}
            </button>
            <button
              type="button"
              className="wcrs-btn wcrs-btn--small"
              onClick={handleClearLocal}
            >
              {t.clearLocalBtn}
            </button>
          </div>
        </div>

        <div
          className="wcrs-tablist"
          role="tablist"
          aria-label="Wildlife conflict guide sections"
        >
          {TAB_KEYS.map((key, index) => {
            const selected = activeTab === key;
            return (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`wcrs-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`wcrs-tabpanel-${key}`}
                tabIndex={selected ? 0 : -1}
                className={`wcrs-tab${selected ? ' wcrs-tab--active' : ''}`}
                onClick={() => {
                  setViewState('ready');
                  setActiveTab(key);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {t.tabs[key]}
              </button>
            );
          })}
        </div>

        {viewState === 'loading' && (
          <LoadingState
            title="Loading wildlife conflict reference guide"
            message="Preparing bundled state rules, official citations, and local privacy safeguards..."
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to load live external updates"
            errorCode="LOCAL_OFFLINE_ONLY"
            message="This guide operates strictly on bundled official references with no live government portal integration. Retry to return to the verified offline workspace."
            retryLabel="Return to guide workspace"
            onRetry={() => setViewState('ready')}
          />
        )}

        {(viewState === 'ready' || viewState === 'empty') && (
          <div
            id={`wcrs-tabpanel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`wcrs-tab-${activeTab}`}
            className="wcrs-tabpanel"
          >
            {activeTab === 'response' && (
              <SafetyResponsePanel
                selection={selection}
                onSelectChange={handleSelectChange}
                triage={triage}
                referenceDate={referenceDate}
                onGoToTab={handleGoToTab}
              />
            )}
            {activeTab === 'routing' && (
              <JurisdictionRoutingPanel
                selection={selection}
                onSelectChange={handleSelectChange}
                routing={routing}
                referenceDate={referenceDate}
                onGoToTab={handleGoToTab}
              />
            )}
            {activeTab === 'evidence' && (
              <EvidenceAndNotesPanel
                selection={selection}
                routing={routing}
                checklist={checklist}
                checkedEvidence={storeState.checkedEvidence}
                onToggleEvidence={handleToggleEvidence}
                notes={storeState.notes}
                onSaveNote={handleSaveNote}
                onDeleteNote={handleDeleteNote}
                referenceDate={referenceDate}
                forceEmptyNotes={viewState === 'empty'}
                onExitEmptyPreview={() => setViewState('ready')}
                onAnnounce={setAnnouncement}
              />
            )}
            {activeTab === 'compensation' && (
              <CompensationProcessPanel
                routing={routing}
                escalationPlan={escalationPlan}
                sourceHealth={sourceHealth}
                referenceDate={referenceDate}
                correctionDrafts={storeState.correctionDrafts}
                onSaveCorrection={handleSaveCorrection}
                onAnnounce={setAnnouncement}
              />
            )}
            {activeTab === 'glossary' && (
              <GlossaryPanel referenceDate={referenceDate} />
            )}
          </div>
        )}
      </div>
    </main>
  );
}
