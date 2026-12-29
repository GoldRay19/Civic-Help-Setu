import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_METADATA,
  ILLUSTRATIVE_SAMPLE_ENTRIES,
  RELATED_INTERNAL_GUIDES,
} from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { buildJurisdictionPlan } from './engine.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  AuthorityRouterPanel,
  DocsAndStagesPanel,
  EscalationAndTermsPanel,
  OfficialSourcesPanel,
  TrackerAndFeedbackPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['pathway', 'documents', 'sources', 'escalation', 'tracker'];

export default function PublicRoadWorkQualityDlpWorkflow({
  initialTab = 'pathway',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'pathway';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactPrint, setCompactPrint] = useState(false);

  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState =
    simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [selections, setSelections] = useState({
    stateCode: 'MH',
    roadCategoryId: 'urban_municipal_road',
    localBodyTypeId: 'municipal_corporation',
    defectScenarioId: 'premature_surface_failure',
    dlpWindowId: 'active_dlp',
    reporterRoleId: 'resident_commuter',
  });

  const [persisted, setPersisted] = useState(() => loadWorkspaceState().state);
  const [storageMode, setStorageMode] = useState(() => loadWorkspaceState().mode);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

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

  const plan = useMemo(
    () =>
      buildJurisdictionPlan({
        ...selections,
        referenceDate,
      }),
    [selections, referenceDate],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveWorkspaceState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleFieldChange = (field, value) => {
    setSelections((prev) => ({ ...prev, [field]: value }));
    setLiveAnnouncement('Jurisdiction routing updated.');
  };

  const handleToggleDoc = (docId) => {
    const current = new Set(persisted.checkedDocs);
    if (current.has(docId)) current.delete(docId);
    else current.add(docId);
    persistNext(
      { ...persisted, checkedDocs: Array.from(current) },
      'Document checklist updated locally.',
    );
  };

  const handleClearCheckedDocs = () => {
    persistNext({ ...persisted, checkedDocs: [] }, 'Checklist ticks cleared.');
  };

  const handleAddEntry = (entry) => {
    persistNext(
      { ...persisted, entries: [entry, ...persisted.entries] },
      `Saved ${entry.stretchLabel} locally.`,
    );
  };

  const handleDeleteEntry = (id) => {
    persistNext(
      { ...persisted, entries: persisted.entries.filter((item) => item.id !== id) },
      'Local note removed.',
    );
  };

  const handleLoadSamples = () => {
    persistNext(
      { ...persisted, entries: [...ILLUSTRATIVE_SAMPLE_ENTRIES] },
      'Synthetic demo entries loaded locally.',
    );
  };

  const handleAddCorrectionDraft = (draft) => {
    persistNext(
      { ...persisted, correctionDrafts: [draft, ...persisted.correctionDrafts] },
      'Local source correction draft saved.',
    );
  };

  const handleDeleteCorrectionDraft = (id) => {
    persistNext(
      {
        ...persisted,
        correctionDrafts: persisted.correctionDrafts.filter((item) => item.id !== id),
      },
      'Source correction draft removed.',
    );
  };

  const handleClearAllLocalData = () => {
    const cleared = clearWorkspaceState();
    setPersisted(cleared.state);
    setStorageMode(cleared.mode);
    setLiveAnnouncement(copy.clearDataDone);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
    setLoadState('ready');
    setLiveAnnouncement('Workflow reloaded.');
  };

  return (
    <div className={`prwqd-workspace${compactPrint ? ' prwqd-compact' : ''}`}>
      <a href="#prwqd-main-content" className="prwqd-skip-link">
        {copy.skipLink}
      </a>

      <div className="prwqd-sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        align="left"
        title={copy.pageTitle}
        subtitle={copy.pageSubtitle}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Road Work Quality & DLP Follow-Up' },
        ]}
      />

      <div className="prwqd-toolbar prwqd-no-print">
        <div className="prwqd-toolbar-group">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              className={`prwqd-btn prwqd-btn-sm${language === lang.code ? ' prwqd-btn-primary' : ''}`}
              aria-pressed={language === lang.code}
              onClick={() => setLanguage(lang.code)}
            >
              {lang.label}
            </button>
          ))}
          <button
            type="button"
            className="prwqd-btn prwqd-btn-sm"
            aria-pressed={compactPrint}
            onClick={() => setCompactPrint((prev) => !prev)}
          >
            {compactPrint ? copy.printToggleOn : copy.printToggleOff}
          </button>
        </div>

        <div className="prwqd-toolbar-group">
          <span className="prwqd-storage-note">
            {storageMode === 'localStorage' ? copy.storageLabelLocal : copy.storageLabelMemory}
          </span>
          <button
            type="button"
            className="prwqd-btn prwqd-btn-sm prwqd-btn-danger"
            onClick={handleClearAllLocalData}
          >
            {copy.clearDataBtn}
          </button>
        </div>
      </div>

      <div className="prwqd-banner prwqd-banner-danger" role="note">
        <strong>{copy.scopeBannerTitle}</strong>
        <p>{copy.scopeBannerBody}</p>
      </div>

      {isOffline && (
        <div className="prwqd-banner prwqd-banner-warning" role="status">
          <strong>{copy.offlineBannerTitle}</strong>
          <p>{copy.offlineBannerBody}</p>
        </div>
      )}

      <main id="prwqd-main-content">
        {effectiveLoadState === 'loading' && (
          <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title={copy.errorTitle}
            message={copy.errorMessage}
            errorCode="PRWQD-INIT"
            onRetry={handleRetry}
            retryLabel={copy.retryLabel}
            retryCount={retryCount}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <>
            <div
              className="prwqd-tablist prwqd-no-print"
              role="tablist"
              aria-label="Road work quality and DLP workflow sections"
            >
              {TAB_KEYS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`prwqd-tab-${key}`}
                  type="button"
                  role="tab"
                  className="prwqd-tab"
                  aria-selected={activeTab === key}
                  aria-controls={`prwqd-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              id={`prwqd-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`prwqd-tab-${activeTab}`}
            >
              {activeTab === 'pathway' && (
                <AuthorityRouterPanel
                  {...selections}
                  onChangeField={handleFieldChange}
                  plan={plan}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'documents' && (
                <DocsAndStagesPanel
                  plan={plan}
                  checkedDocs={persisted.checkedDocs}
                  onToggleDoc={handleToggleDoc}
                  onClearCheckedDocs={handleClearCheckedDocs}
                />
              )}

              {activeTab === 'sources' && (
                <OfficialSourcesPanel
                  referenceDate={referenceDate}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'escalation' && (
                <EscalationAndTermsPanel plan={plan} isOffline={isOffline} />
              )}

              {activeTab === 'tracker' && (
                <TrackerAndFeedbackPanel
                  plan={plan}
                  entries={persisted.entries}
                  checkedDocs={persisted.checkedDocs}
                  correctionDrafts={persisted.correctionDrafts}
                  sampleEntries={ILLUSTRATIVE_SAMPLE_ENTRIES}
                  referenceDate={referenceDate}
                  onAddEntry={handleAddEntry}
                  onDeleteEntry={handleDeleteEntry}
                  onLoadSamples={handleLoadSamples}
                  onAddCorrectionDraft={handleAddCorrectionDraft}
                  onDeleteCorrectionDraft={handleDeleteCorrectionDraft}
                />
              )}
            </div>
          </>
        )}
      </main>

      <aside className="prwqd-card prwqd-no-print" aria-labelledby="prwqd-related-heading" style={{ marginTop: '1.25rem' }}>
        <h2 id="prwqd-related-heading">{copy.relatedHeading}</h2>
        <ul className="prwqd-related-list">
          {RELATED_INTERNAL_GUIDES.map((guide) => (
            <li key={guide.path}>
              <Link to={guide.path}>{guide.title}</Link>
              <span className="prwqd-muted"> — {guide.note}</span>
            </li>
          ))}
        </ul>
      </aside>

      <footer className="prwqd-meta-footer">
        <p style={{ margin: '0 0 0.3rem' }}>{CATALOG_METADATA.scopeNotice}</p>
        <p style={{ margin: 0 }}>
          Schema v{CATALOG_METADATA.schemaVersion} &nbsp;|&nbsp; Rule snapshot{' '}
          {CATALOG_METADATA.ruleVersion} &nbsp;|&nbsp; Reference date {plan.meta.referenceDate}{' '}
          &nbsp;|&nbsp; {CATALOG_METADATA.dataGovernanceNotice}
        </p>
      </footer>
    </div>
  );
}
