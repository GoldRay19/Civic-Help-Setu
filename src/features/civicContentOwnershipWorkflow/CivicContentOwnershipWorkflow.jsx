/**
 * @file CivicContentOwnershipWorkflow.jsx
 * @description Main accessible, responsive workspace for Issue #7509:
 * Civic Service Content Ownership and Multi-Review Publishing Workflow.
 * Reuses StandardPageHeader and AsyncStatePanel; stores practice state strictly
 * in local browser storage with memory fallback (zero backend transmission).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA } from './catalog.js';
import {
  DEFAULT_REFERENCE_DATE,
  ROLE_DEFINITIONS,
  WORKFLOW_ROLES,
} from './schema.js';
import {
  createDraftRecord,
  createRollbackDraft,
  getJurisdictionConfigForTier,
  raiseAmbiguityFlag,
  recordGateReview,
  resolveAmbiguityFlag,
  transitionRecordStage,
} from './engine.js';
import {
  clearWorkflowState,
  loadWorkflowState,
  saveWorkflowState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  HistoryAuditPanel,
  IntakePrivacyPanel,
  PolicyOwnershipPanel,
  QueuePanel,
  WorkbenchPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['queue', 'workbench', 'history', 'policy', 'intake'];

export default function CivicContentOwnershipWorkflow({
  initialTab = 'queue',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'queue';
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

  const [persisted, setPersisted] = useState(() => loadWorkflowState());
  const [storageMode, setStorageMode] = useState(() =>
    typeof window !== 'undefined' && window.localStorage ? 'localStorage' : 'memory',
  );
  const [selectedRecordId, setSelectedRecordId] = useState(() => persisted.records[0]?.id || '');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const copy = UI_COPY[language] || UI_COPY.en;
  const isOffline = simulateOffline || browserOffline;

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

  const selectedRecord = useMemo(
    () => persisted.records.find((r) => r.id === selectedRecordId) || persisted.records[0] || null,
    [persisted.records, selectedRecordId],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveWorkflowState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleRoleChange = (nextRole) => {
    const nextHandle = ROLE_DEFINITIONS[nextRole]?.defaultHandle || persisted.activeActorHandle;
    persistNext(
      { ...persisted, activeRole: nextRole, activeActorHandle: nextHandle },
      `Switched perspective to ${ROLE_DEFINITIONS[nextRole]?.label}.`,
    );
  };

  const handleHandleChange = (nextHandle) => {
    persistNext({ ...persisted, activeActorHandle: nextHandle.toUpperCase() });
  };

  const handleSelectRecord = (id, targetTab = 'workbench') => {
    setSelectedRecordId(id);
    if (TAB_KEYS.includes(targetTab)) setActiveTab(targetTab);
  };

  const updateRecordById = (id, updater) => {
    let outcome = { ok: false, error: 'Record not found.' };
    const nextRecords = persisted.records.map((rec) => {
      if (rec.id !== id) return rec;
      outcome = updater(rec);
      return outcome.ok ? outcome.record : rec;
    });
    if (outcome.ok) {
      persistNext({ ...persisted, records: nextRecords }, `Updated ${outcome.record.serviceCode}.`);
    }
    return outcome;
  };

  const handleGateReview = (id, payload) =>
    updateRecordById(id, (rec) =>
      recordGateReview(rec, {
        ...payload,
        actorRole: persisted.activeRole,
        actorHandle: persisted.activeActorHandle,
        referenceDate,
      }),
    );

  const handleTransition = (id, payload) =>
    updateRecordById(id, (rec) => {
      const cfg = getJurisdictionConfigForTier(persisted.jurisdictionConfigs, rec.jurisdictionTier);
      return transitionRecordStage(rec, {
        ...payload,
        actorRole: persisted.activeRole,
        actorHandle: persisted.activeActorHandle,
        config: cfg,
        referenceDate,
      });
    });

  const handleRaiseAmbiguity = (id, payload) =>
    updateRecordById(id, (rec) =>
      raiseAmbiguityFlag(rec, {
        ...payload,
        actorRole: persisted.activeRole,
        actorHandle: persisted.activeActorHandle,
        referenceDate,
      }),
    );

  const handleResolveAmbiguity = (id, payload) =>
    updateRecordById(id, (rec) =>
      resolveAmbiguityFlag(rec, {
        ...payload,
        actorRole: persisted.activeRole,
        actorHandle: persisted.activeActorHandle,
        referenceDate,
      }),
    );

  const handleRollbackDraft = (id, payload) =>
    updateRecordById(id, (rec) =>
      createRollbackDraft(
        rec,
        payload.targetVersion,
        persisted.activeActorHandle,
        persisted.activeRole,
        payload.rationale,
        referenceDate,
      ),
    );

  const handleCreateDraft = (input) => {
    const cfg = getJurisdictionConfigForTier(persisted.jurisdictionConfigs, input.jurisdictionTier);
    const res = createDraftRecord(input, cfg, referenceDate);
    if (!res.ok) return res;
    persistNext(
      { ...persisted, records: [res.record, ...persisted.records] },
      `Created local draft ${res.record.serviceCode}.`,
    );
    setSelectedRecordId(res.record.id);
    return res;
  };

  const handleUpdateJurisdictionConfig = (tier, updatedCfg) => {
    const nextConfigs = persisted.jurisdictionConfigs.map((cfg) =>
      cfg.tier === tier ? updatedCfg : cfg,
    );
    persistNext(
      { ...persisted, jurisdictionConfigs: nextConfigs },
      `Updated jurisdiction configuration for ${updatedCfg.label}.`,
    );
  };

  const handleResetLocal = () => {
    const reset = clearWorkflowState();
    setPersisted(reset);
    setSelectedRecordId(reset.records[0]?.id || '');
    setLiveAnnouncement('Local practice workflow reset to catalog defaults.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;
    event.preventDefault();
    const nextTab = TAB_KEYS[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  return (
    <main className={`ccow-shell${compactPrint ? ' ccow-shell--compact' : ''}`}>
      <div className="ccow-sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText={`Catalog ${CATALOG_METADATA.version}`}
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Content Ownership Workflow' },
        ]}
      >
        <div className="ccow-toolbar">
          <label className="ccow-control-group">
            <span>Language:</span>
            <select
              className="ccow-select"
              style={{ width: 'auto' }}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>{lang.label}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="ccow-btn"
            aria-pressed={compactPrint}
            onClick={() => setCompactPrint((prev) => !prev)}
          >
            {compactPrint ? copy.printOn : copy.printOff}
          </button>
          <button type="button" className="ccow-btn" onClick={handleResetLocal}>
            {copy.resetLocal}
          </button>
        </div>
      </StandardPageHeader>

      <section className="ccow-banner ccow-banner--disclaimer" aria-label="Informational guidance notice">
        <h2>{copy.bannerHeading}</h2>
        <p>{copy.bannerBody}</p>
        <p className="ccow-skip-note" style={{ marginTop: '0.35rem' }}>
          {CATALOG_METADATA.nonOfficialNotice} Local storage mode: <strong>{storageMode}</strong>.
        </p>
      </section>

      {isOffline && (
        <div className="ccow-banner ccow-banner--warning" role="status">
          <p>{copy.offlineNotice}</p>
        </div>
      )}

      {effectiveLoadState === 'loading' ? (
        <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
      ) : effectiveLoadState === 'error' ? (
        <ErrorState
          title={copy.errorTitle}
          message={copy.errorMessage}
          errorCode="CCOW-LOAD-01"
          retryCount={retryCount}
          onRetry={() => {
            setRetryCount((c) => c + 1);
            setLoadState('ready');
          }}
        />
      ) : (
        <>
          <section className="ccow-actor-bar ccow-no-print" aria-label="Role perspective selector">
            <div className="ccow-field">
              <label htmlFor="ccow-active-role">Active governance role (simulates RBAC &amp; SoD)</label>
              <select
                id="ccow-active-role"
                className="ccow-select"
                value={persisted.activeRole}
                onChange={(e) => handleRoleChange(e.target.value)}
              >
                {WORKFLOW_ROLES.map((roleId) => (
                  <option key={roleId} value={roleId}>{ROLE_DEFINITIONS[roleId].label}</option>
                ))}
              </select>
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-active-handle">Masked actor handle (no personal IDs)</label>
              <input
                id="ccow-active-handle"
                className="ccow-input"
                type="text"
                value={persisted.activeActorHandle}
                onChange={(e) => handleHandleChange(e.target.value)}
              />
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-selected-record">Focused service record</label>
              <select
                id="ccow-selected-record"
                className="ccow-select"
                value={selectedRecord?.id || ''}
                onChange={(e) => setSelectedRecordId(e.target.value)}
              >
                {persisted.records.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.serviceCode} ({rec.stage})
                  </option>
                ))}
              </select>
            </div>
          </section>

          <div className="ccow-tabs" role="tablist" aria-label="Content ownership workflow sections">
            {TAB_KEYS.map((key, index) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`ccow-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`ccow-panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`ccow-tab${selected ? ' ccow-tab--active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              );
            })}
          </div>

          <div
            id={`ccow-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`ccow-tab-${activeTab}`}
          >
            {activeTab === 'queue' && (
              <QueuePanel
                records={persisted.records}
                selectedRecordId={selectedRecord?.id || ''}
                onSelectRecord={handleSelectRecord}
                referenceDate={referenceDate}
              />
            )}
            {activeTab === 'workbench' && (
              <WorkbenchPanel
                record={selectedRecord}
                jurisdictionConfigs={persisted.jurisdictionConfigs}
                activeRole={persisted.activeRole}
                activeActorHandle={persisted.activeActorHandle}
                referenceDate={referenceDate}
                onGateReview={handleGateReview}
                onTransition={handleTransition}
                onRaiseAmbiguity={handleRaiseAmbiguity}
                onResolveAmbiguity={handleResolveAmbiguity}
              />
            )}
            {activeTab === 'history' && (
              <HistoryAuditPanel
                records={persisted.records}
                selectedRecord={selectedRecord}
                activeRole={persisted.activeRole}
                referenceDate={referenceDate}
                onRollbackDraft={handleRollbackDraft}
              />
            )}
            {activeTab === 'policy' && (
              <PolicyOwnershipPanel
                jurisdictionConfigs={persisted.jurisdictionConfigs}
                onUpdateJurisdictionConfig={handleUpdateJurisdictionConfig}
              />
            )}
            {activeTab === 'intake' && (
              <IntakePrivacyPanel
                records={persisted.records}
                onCreateDraft={handleCreateDraft}
              />
            )}
          </div>
        </>
      )}
    </main>
  );
}
