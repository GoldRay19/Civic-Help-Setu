import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_RULE_VERSION,
  OFFICIAL_SOURCES,
  REFERENCE_DATE,
  RESPONSE_TRACKER_RECORDS,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildEscalationPlan,
  buildSourceMap,
  computeCatalogHealth,
  resolveJurisdictionRouting,
} from './engine.js';
import { clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';
import { getTranslations } from './translations.js';
import {
  DocumentsChecklistPanel,
  GlossaryPanel,
  JurisdictionDecisionPanel,
  ResponseTrackerPanel,
  StagesEscalationPanel,
} from './TrackerPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['route', 'documents', 'tracker', 'escalation', 'glossary'];

function readInitialOnline() {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export default function WildlifeConflictCompensationTracker({
  initialViewState = 'ready',
  initialLang = 'en',
  referenceDate = REFERENCE_DATE,
} = {}) {
  const [lang, setLang] = useState(initialLang);
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(readInitialOnline);
  const [announcement, setAnnouncement] = useState('');
  const [selection, setSelection] = useState({
    jurisdictionId: 'maharashtra',
    damageType: 'crop_damage',
    zoneContext: 'eco_sensitive_buffer',
    statusId: 'inspection_pending',
  });

  const [storeState, setStoreState] = useState(() => loadTrackerState().state);
  const [storageWarning, setStorageWarning] = useState(() => loadTrackerState().parseError);
  const tabRefs = useRef([]);

  const t = getTranslations(lang);
  const sourceMap = useMemo(() => buildSourceMap(OFFICIAL_SOURCES), []);
  const routing = useMemo(
    () => resolveJurisdictionRouting({ ...selection, referenceDate }),
    [selection, referenceDate]
  );
  const checklist = useMemo(
    () => buildDocumentChecklist(selection),
    [selection]
  );
  const health = useMemo(
    () => computeCatalogHealth(RESPONSE_TRACKER_RECORDS, OFFICIAL_SOURCES, referenceDate),
    [referenceDate]
  );
  const escalationPlan = useMemo(
    () => buildEscalationPlan({ ...selection, referenceDate }),
    [selection, referenceDate]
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
      const saved = saveTrackerState(next);
      if (saved.fallback) {
        setAnnouncement('Browser storage unavailable; changes kept in temporary session memory.');
      }
      return saved.state;
    });
  };

  const handleToggleDoc = (docId) => {
    updateStore((prev) => {
      const exists = prev.checkedDocs.includes(docId);
      const checkedDocs = exists
        ? prev.checkedDocs.filter((id) => id !== docId)
        : [...prev.checkedDocs, docId];
      return { ...prev, checkedDocs };
    });
  };

  const handleSaveDraft = (draft) => {
    updateStore((prev) => ({
      ...prev,
      drafts: [draft, ...prev.drafts].slice(0, 25),
    }));
  };

  const handleDeleteDraft = (draftId) => {
    updateStore((prev) => ({
      ...prev,
      drafts: prev.drafts.filter((d) => d.id !== draftId),
    }));
    setAnnouncement('Local draft deleted from this device.');
  };

  const handleSaveCorrection = (correction) => {
    updateStore((prev) => ({
      ...prev,
      corrections: [correction, ...prev.corrections].slice(0, 25),
    }));
  };

  const handleClearLocalData = () => {
    const empty = clearTrackerState();
    setStoreState(empty);
    setStorageWarning(false);
    setAnnouncement('All local drafts, checklist ticks, and correction notes cleared.');
  };

  const handleRetry = () => {
    const reloaded = loadTrackerState();
    setStoreState(reloaded.state);
    setStorageWarning(reloaded.parseError);
    setViewState('ready');
    setAnnouncement('Bundled guidance reloaded.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <main className="hwc-workspace">
      <a className="hwc-skip-link" href="#hwc-main-panel">
        Skip to workflow panel
      </a>

      <StandardPageHeader
        eyebrow={t.eyebrow}
        badgeText={t.badge}
        badgeType="warning"
        title={t.title}
        subtitle={t.subtitle}
        align="center"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Wildlife Conflict Compensation Tracker' },
        ]}
      >
        <div className="hwc-toolbar">
          <button
            type="button"
            className="hwc-btn hwc-btn--secondary"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {t.langToggleLabel}: {lang === 'en' ? 'हिन्दी' : 'English'}
          </button>
          <button
            type="button"
            className="hwc-btn hwc-btn--secondary"
            onClick={handleClearLocalData}
          >
            Clear local data
          </button>
        </div>
      </StandardPageHeader>

      <div className="hwc-banner" role="note">
        <strong>{t.scopeBannerTitle}</strong> {t.scopeBannerBody}
      </div>

      <div className="hwc-banner hwc-banner--danger" role="alert">
        <strong>{t.safetyBannerTitle}</strong> {t.safetyBannerBody}
      </div>

      {!isOnline && (
        <div className="hwc-banner hwc-banner--offline" role="status" aria-live="polite">
          {t.offlineBanner}
        </div>
      )}

      {storageWarning && (
        <div className="hwc-banner" role="status">
          Previous browser data looked corrupted and was safely ignored. Bundled official references remain usable.
        </div>
      )}

      {viewState === 'loading' && (
        <LoadingState title={t.loadingTitle} message={t.loadingMessage} />
      )}

      {viewState === 'error' && (
        <ErrorState
          title={t.errorTitle}
          message={t.errorMessage}
          errorCode="HWC_LOCAL_STATE"
          onRetry={handleRetry}
          retryLabel="Reload bundled guide"
        />
      )}

      {viewState === 'empty' && (
        <EmptyState
          title="No local workflow selected"
          message="Start with bundled jurisdiction guidance to identify the right Forest Department office."
          actionLabel="Open workflow guide"
          onAction={() => setViewState('ready')}
          provenanceNote="Information aid only — no live government API connected."
        />
      )}

      {viewState === 'ready' && (
        <>
          <div
            className="hwc-tablist"
            role="tablist"
            aria-label="Wildlife conflict claim workflow sections"
          >
            {TAB_KEYS.map((key, index) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`hwc-tab-${key}`}
                  aria-selected={selected}
                  aria-controls={`hwc-panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className="hwc-tab"
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {t.tabs[key]}
                </button>
              );
            })}
          </div>

          <div
            id="hwc-main-panel"
            className="hwc-panel"
            role="tabpanel"
            aria-labelledby={`hwc-tab-${activeTab}`}
            tabIndex={-1}
          >
            <div id={`hwc-panel-${activeTab}`}>
              {activeTab === 'route' && (
                <JurisdictionDecisionPanel
                  selection={selection}
                  onChangeSelection={(patch) => setSelection((prev) => ({ ...prev, ...patch }))}
                  routing={routing}
                  t={t}
                  onGoNext={() => setActiveTab('documents')}
                />
              )}

              {activeTab === 'documents' && (
                <DocumentsChecklistPanel
                  selection={selection}
                  routing={routing}
                  checklist={checklist}
                  checkedDocs={storeState.checkedDocs}
                  onToggleDoc={handleToggleDoc}
                  drafts={storeState.drafts}
                  onSaveDraft={handleSaveDraft}
                  onDeleteDraft={handleDeleteDraft}
                  onAnnounce={setAnnouncement}
                  t={t}
                />
              )}

              {activeTab === 'tracker' && (
                <ResponseTrackerPanel
                  records={RESPONSE_TRACKER_RECORDS}
                  health={health}
                  sourceMap={sourceMap}
                  t={t}
                  referenceDate={referenceDate}
                />
              )}

              {activeTab === 'escalation' && (
                <StagesEscalationPanel
                  escalationPlan={escalationPlan}
                  corrections={storeState.corrections}
                  onSaveCorrection={handleSaveCorrection}
                  onAnnounce={setAnnouncement}
                  t={t}
                />
              )}

              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>
          </div>
        </>
      )}

      <div className="hwc-sr-status" role="status" aria-live="polite">
        {announcement}
      </div>

      <footer className="hwc-card">
        <p className="hwc-muted">
          <strong>Catalog version:</strong> {CATALOG_RULE_VERSION} ·{' '}
          <strong>Reference date:</strong> {referenceDate} ·{' '}
          <strong>Stale threshold:</strong> {STALE_AFTER_DAYS} days ·{' '}
          <strong>Data stays local:</strong> No claims or personal data are transmitted to external servers.
        </p>
      </footer>
    </main>
  );
}
