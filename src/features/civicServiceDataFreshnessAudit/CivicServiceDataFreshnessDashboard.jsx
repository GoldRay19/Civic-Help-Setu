import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA, INITIAL_EVIDENCE_SNAPSHOTS } from './catalog.js';
import { DEFAULT_REFERENCE_DATE, RULE_VERSION, SCHEMA_VERSION } from './schema.js';
import {
  buildAuditDataset,
  buildAuditWorkflowPlan,
  createAuditLogEvent,
} from './engine.js';
import { buildSafeExportPayload } from './privacy.js';
import {
  clearAuditState,
  loadAuditState,
  saveAuditState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  ChecklistsAndWarningsPanel,
  ConflictsAndStalePanel,
  EvidenceSnapshotsPanel,
  OverviewRoutingPanel,
  ReviewQueuePanel,
  SourcesAndFollowUpPanel,
} from './DashboardPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['overview', 'queue', 'conflicts', 'snapshots', 'checklists', 'sources'];

export default function CivicServiceDataFreshnessDashboard({
  initialTab = 'overview',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'overview';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactPrint, setCompactPrint] = useState(false);

  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState = simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [selectedJurisdiction, setSelectedJurisdiction] = useState('MH');
  const [customJurisdiction, setCustomJurisdiction] = useState('XX');
  const [serviceId, setServiceId] = useState('all');
  const [auditReferenceDate, setAuditReferenceDate] = useState(referenceDate);

  const [initialStorage] = useState(() => loadAuditState());
  const [persisted, setPersisted] = useState(initialStorage.state);
  const [storageMode, setStorageMode] = useState(initialStorage.mode);
  const [storageWarning, setStorageWarning] = useState(initialStorage.error || '');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const effectiveJurisdictionCode =
    selectedJurisdiction === 'CUSTOM' ? customJurisdiction || 'XX' : selectedJurisdiction;

  const dataset = useMemo(
    () =>
      buildAuditDataset({
        referenceDate: auditReferenceDate,
        reviewDecisions: persisted.reviewDecisions,
      }),
    [auditReferenceDate, persisted.reviewDecisions],
  );

  const plan = useMemo(
    () =>
      buildAuditWorkflowPlan({
        jurisdictionCode: effectiveJurisdictionCode,
        serviceId,
        referenceDate: auditReferenceDate,
        reviewDecisions: persisted.reviewDecisions,
      }),
    [effectiveJurisdictionCode, serviceId, auditReferenceDate, persisted.reviewDecisions],
  );

  const allSnapshots = useMemo(
    () => [...persisted.evidenceSnapshots, ...INITIAL_EVIDENCE_SNAPSHOTS],
    [persisted.evidenceSnapshots],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveAuditState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    setStorageWarning(result.error || '');
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleSaveDecision = (item, decision) => {
    const event = createAuditLogEvent({
      action: `review:${decision.status}`,
      targetId: item.id,
      summary: `${item.label} updated to ${decision.status} (${decision.reviewerRole}).`,
      actorAlias: decision.reviewerAlias,
      timestamp: decision.decidedAt,
    });
    persistNext(
      {
        ...persisted,
        reviewDecisions: {
          ...persisted.reviewDecisions,
          [item.id]: decision,
        },
        auditLog: [event, ...persisted.auditLog].slice(0, 120),
      },
      `Saved local review decision for ${item.label}.`,
    );
  };

  const handleAddSnapshot = (snapshot) => {
    const event = createAuditLogEvent({
      action: 'snapshot:captured',
      targetId: snapshot.itemId,
      summary: `Captured ${snapshot.checkOutcome} snapshot for ${snapshot.sourceUrl}.`,
      actorAlias: snapshot.capturedByAlias,
      timestamp: snapshot.snapshotDate,
    });
    persistNext(
      {
        ...persisted,
        evidenceSnapshots: [snapshot, ...persisted.evidenceSnapshots].slice(0, 100),
        auditLog: [event, ...persisted.auditLog].slice(0, 120),
      },
      `Saved evidence snapshot for ${snapshot.itemId}.`,
    );
  };

  const handleToggleChecklist = (checklistId) => {
    const next = new Set(persisted.checkedChecklistIds);
    if (next.has(checklistId)) next.delete(checklistId);
    else next.add(checklistId);
    persistNext(
      { ...persisted, checkedChecklistIds: Array.from(next) },
      'Checklist progress updated locally.',
    );
  };

  const handleClearChecklists = () => {
    persistNext(
      { ...persisted, checkedChecklistIds: [] },
      'Checklist progress cleared.',
    );
  };

  const handleAddDraft = (draft) => {
    const event = createAuditLogEvent({
      action: 'correction_draft:saved',
      targetId: draft.serviceId,
      summary: `Drafted ${draft.issueType} correction for ${draft.jurisdictionCode}.`,
      actorAlias: 'local-auditor',
      timestamp: draft.createdAt,
    });
    persistNext(
      {
        ...persisted,
        correctionDrafts: [draft, ...persisted.correctionDrafts].slice(0, 50),
        auditLog: [event, ...persisted.auditLog].slice(0, 120),
      },
      'Saved correction report draft locally.',
    );
  };

  const handleClearAllLocal = () => {
    const res = clearAuditState();
    setPersisted(res.state);
    setStorageMode(res.mode);
    setStorageWarning('');
    setLiveAnnouncement('Local audit decisions, snapshots, checklists, and drafts cleared.');
  };

  const handleExportJson = () => {
    const payload = buildSafeExportPayload({
      schemaVersion: SCHEMA_VERSION,
      ruleVersion: RULE_VERSION,
      referenceDate: auditReferenceDate,
      reviewDecisions: persisted.reviewDecisions,
      evidenceSnapshots: allSnapshots,
      correctionDrafts: persisted.correctionDrafts,
      checkedChecklistIds: persisted.checkedChecklistIds,
    });
    if (typeof window === 'undefined' || typeof Blob === 'undefined' || !URL?.createObjectURL) {
      setLiveAnnouncement('Safe JSON export prepared (download unavailable in this environment).');
      return payload;
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civic-service-freshness-audit-${auditReferenceDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLiveAnnouncement('Exported privacy-scrubbed audit JSON locally.');
    return payload;
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const handleRetryLoad = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveAnnouncement('Freshness audit catalog reloaded.');
  };

  return (
    <div className={`fa-workspace${compactPrint ? ' fa-workspace--compact' : ''}`}>
      <div className="fa-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={`Rule version: ${CATALOG_METADATA.ruleVersion}`}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
          maxWidth="880px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Data Freshness & Source Audit' },
          ]}
        >
          <div className="fa-header-toolbar">
            <label className="fa-inline-control" htmlFor="fa-language-select">
              <span>Language</span>
              <select
                id="fa-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="fa-inline-control">
              <input
                type="checkbox"
                checked={compactPrint}
                onChange={(e) => setCompactPrint(e.target.checked)}
              />
              <span>{copy.compactPrintLabel}</span>
            </label>

            <button type="button" className="fa-btn fa-btn--secondary" onClick={handleExportJson}>
              {copy.exportJsonLabel}
            </button>

            <button type="button" className="fa-btn fa-btn--ghost" onClick={handleClearAllLocal}>
              {copy.storageResetLabel}
            </button>
          </div>
        </StandardPageHeader>

        <div className="fa-disclaimer" role="region" aria-label="Independent platform disclaimer">
          <strong>{copy.disclaimerTitle}</strong>
          <p>{copy.disclaimerBody}</p>
          <p className="fa-disclaimer__meta">
            Catalog review date: <code>{CATALOG_METADATA.lastCatalogReviewDate}</code> · Live
            integration: <strong>Inactive (recorded snapshots only)</strong> · Storage:{' '}
            <code>{storageMode}</code> ({copy.labels.localOnlyNotice})
          </p>
        </div>

        {isOffline && (
          <div className="fa-inline-alert fa-inline-alert--warning" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        {storageWarning && (
          <div className="fa-inline-alert fa-inline-alert--warning" role="status" aria-live="polite">
            {storageWarning}
          </div>
        )}

        <div className="fa-sr-only" role="status" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>

        {effectiveLoadState === 'loading' && (
          <LoadingState title={copy.loading.title} message={copy.loading.message} />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title={copy.error.title}
            message={copy.error.message}
            onRetry={handleRetryLoad}
            retryLabel="Retry loading catalog"
            retryCount={retryCount}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <>
            <nav aria-label="Freshness audit workspace sections">
              <div className="fa-tablist" role="tablist" aria-label="Audit dashboard tabs">
                {TAB_KEYS.map((key, index) => {
                  const isActive = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[key] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`fa-tab-${key}`}
                      aria-selected={isActive}
                      aria-controls={`fa-tabpanel-${key}`}
                      tabIndex={isActive ? 0 : -1}
                      className={`fa-tab${isActive ? ' fa-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>
            </nav>

            <div
              role="tabpanel"
              id={`fa-tabpanel-${activeTab}`}
              aria-labelledby={`fa-tab-${activeTab}`}
              tabIndex={0}
            >
              {activeTab === 'overview' && (
                <OverviewRoutingPanel
                  plan={plan}
                  jurisdictionCode={selectedJurisdiction}
                  onJurisdictionChange={setSelectedJurisdiction}
                  serviceId={serviceId}
                  onServiceChange={setServiceId}
                  referenceDate={auditReferenceDate}
                  onReferenceDateChange={setAuditReferenceDate}
                  customJurisdiction={customJurisdiction}
                  onCustomJurisdictionChange={setCustomJurisdiction}
                  copy={copy}
                />
              )}

              {activeTab === 'queue' && (
                <ReviewQueuePanel
                  dataset={dataset}
                  onSaveDecision={handleSaveDecision}
                  referenceDate={auditReferenceDate}
                />
              )}

              {activeTab === 'conflicts' && <ConflictsAndStalePanel dataset={dataset} />}

              {activeTab === 'snapshots' && (
                <EvidenceSnapshotsPanel
                  dataset={dataset}
                  snapshots={allSnapshots}
                  auditLog={persisted.auditLog}
                  onAddSnapshot={handleAddSnapshot}
                  referenceDate={auditReferenceDate}
                />
              )}

              {activeTab === 'checklists' && (
                <ChecklistsAndWarningsPanel
                  plan={plan}
                  checkedChecklistIds={persisted.checkedChecklistIds}
                  onToggleChecklist={handleToggleChecklist}
                  onClearChecklists={handleClearChecklists}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesAndFollowUpPanel
                  dataset={dataset}
                  correctionDrafts={persisted.correctionDrafts}
                  onAddDraft={handleAddDraft}
                  referenceDate={auditReferenceDate}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
