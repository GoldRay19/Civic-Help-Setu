/**
 * @file SeniorCitizenServiceAccessPlanner.jsx
 * @description Main accessible, responsive workspace for the Senior Citizen
 * Service Access Coordination and Escalation Planner (#7502).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  GOVERNANCE_ROLES,
  PLANNER_RULE_VERSION,
  ROLE_DEFINITIONS,
} from './schema.js';
import { EMERGENCY_CONTACTS } from './catalog.js';
import {
  applyWorkflowTransition,
  buildLocalCorrectionDraft,
  computePlannerMetrics,
  createDraftCoordinationRecord,
  createRollbackDraft,
  raiseAmbiguityFlag,
  resolveAmbiguityFlag,
  updateJurisdictionPolicy,
} from './engine.js';
import {
  clearPlannerState,
  loadPlannerState,
  savePlannerState,
} from './storage.js';
import { TRANSLATIONS } from './translations.js';
import {
  IntakePrivacyPanel,
  PolicyRolesPanel,
  ReviewAmbiguityPanel,
  ServiceQueuePanel,
  VersionsAuditPanel,
} from './PlannerPanels.jsx';
import './workspace.css';

const TAB_ORDER = ['queue', 'review', 'versions', 'policy', 'intake'];

export default function SeniorCitizenServiceAccessPlanner({
  initialTab = 'queue',
  initialRole = GOVERNANCE_ROLES.PUBLISHING_APPROVER,
  initialLang = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  asOfDate = '2026-12-29',
} = {}) {
  const [lang, setLang] = useState(TRANSLATIONS[initialLang] ? initialLang : 'en');
  const [activeTab, setActiveTab] = useState(TAB_ORDER.includes(initialTab) ? initialTab : 'queue');
  const [activeRole, setActiveRole] = useState(
    ROLE_DEFINITIONS[initialRole] ? initialRole : GOVERNANCE_ROLES.PUBLISHING_APPROVER,
  );
  const [actorHandle, setActorHandle] = useState(
    ROLE_DEFINITIONS[initialRole]?.defaultHandle ||
      ROLE_DEFINITIONS[GOVERNANCE_ROLES.PUBLISHING_APPROVER].defaultHandle,
  );
  const [sessionOnly, setSessionOnly] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [compactPrint, setCompactPrint] = useState(false);
  const [loadState, setLoadState] = useState(simulateLoadError ? 'error' : initialLoadState);
  const [isOnline, setIsOnline] = useState(
    simulateOffline
      ? false
      : typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
        ? navigator.onLine
        : true,
  );

  const [initialLoad] = useState(() => loadPlannerState({ sessionOnly: false }));
  const [store, setStore] = useState(initialLoad.state);
  const [selectedRecordId, setSelectedRecordId] = useState(
    () => initialLoad.state.records[0]?.id || '',
  );
  const [feedback, setFeedback] = useState(
    initialLoad.recovered ? { type: 'warning', message: initialLoad.warning } : null,
  );
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  const copy = TRANSLATIONS[lang] || TRANSLATIONS.en;

  useEffect(() => {
    if (simulateOffline || typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [simulateOffline]);

  const metrics = useMemo(
    () => computePlannerMetrics(store.records, store.policies, asOfDate),
    [store.records, store.policies, asOfDate],
  );

  const announce = (type, message) => {
    setFeedback({ type, message });
    setAnnouncement(message);
  };

  const commitStore = (nextStore, successMessage) => {
    const saved = savePlannerState(nextStore, { sessionOnly });
    if (!saved.ok) {
      announce('error', saved.error);
      return false;
    }
    setStore(nextStore);
    announce('success', successMessage);
    return true;
  };

  const handleRoleChange = (nextRole) => {
    setActiveRole(nextRole);
    setActorHandle(ROLE_DEFINITIONS[nextRole]?.defaultHandle || 'SC-CIT-01');
    announce('info', `Switched role perspective to ${ROLE_DEFINITIONS[nextRole]?.label}.`);
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_ORDER.length - 1;
    else return;

    event.preventDefault();
    const targetTab = TAB_ORDER[nextIdx];
    setActiveTab(targetTab);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleTransition = ({ recordId, toStage, note }) => {
    const result = applyWorkflowTransition(store, {
      recordId,
      toStage,
      role: activeRole,
      actorHandle,
      note,
      asOfDate,
    });
    if (!result.ok) {
      announce('error', result.error);
      return false;
    }
    return commitStore(result.store, `Updated ${recordId} workflow stage to ${toStage}.`);
  };

  const handleRaiseAmbiguity = (payload) => {
    const result = raiseAmbiguityFlag(store, {
      ...payload,
      role: activeRole,
      actorHandle,
      asOfDate,
    });
    if (!result.ok) {
      announce('error', result.error);
      return false;
    }
    return commitStore(result.store, `Raised ambiguity flag ${result.flagId} on ${payload.recordId}.`);
  };

  const handleResolveAmbiguity = (payload) => {
    const result = resolveAmbiguityFlag(store, {
      ...payload,
      role: activeRole,
      actorHandle,
      asOfDate,
    });
    if (!result.ok) {
      announce('error', result.error);
      return false;
    }
    return commitStore(result.store, `Updated ambiguity flag ${payload.flagId}.`);
  };

  const handleRollbackDraft = ({ recordId, targetVersion }) => {
    const result = createRollbackDraft(store, {
      recordId,
      targetVersion,
      role: activeRole,
      actorHandle,
      asOfDate,
    });
    if (!result.ok) {
      announce('error', result.error);
      return false;
    }
    return commitStore(
      result.store,
      `Created non-destructive rollback draft from v${targetVersion} for ${recordId}.`,
    );
  };

  const handleUpdatePolicy = (patch) => {
    const result = updateJurisdictionPolicy(store, {
      role: activeRole,
      actorHandle,
      patch,
      asOfDate,
    });
    if (!result.ok) {
      announce('error', result.error);
      return false;
    }
    return commitStore(result.store, `Saved policy configuration for ${patch.tier}.`);
  };

  const handleCreateDraft = (input) => {
    const result = createDraftCoordinationRecord(store, {
      input,
      role: activeRole,
      actorHandle,
      asOfDate,
    });
    if (!result.ok) {
      announce('error', result.error);
      return false;
    }
    const ok = commitStore(result.store, `Created draft pathway ${result.recordId}.`);
    if (ok) {
      setSelectedRecordId(result.recordId);
    }
    return ok;
  };

  const handleSaveCorrectionDraft = (payload) => {
    const result = buildLocalCorrectionDraft(store, {
      ...payload,
      actorHandle,
      asOfDate,
    });
    if (!result.ok) {
      announce('error', result.error);
      return false;
    }
    return commitStore(
      result.store,
      `Saved local correction draft ${result.draft.id} (transmitted: false).`,
    );
  };

  const handleResetDemo = () => {
    const reset = clearPlannerState();
    setStore(reset);
    setSelectedRecordId(reset.records[0]?.id || '');
    announce('info', 'Planner data reset to verified default records.');
  };

  const rootClassName = [
    'sc-workspace',
    largeText ? 'sc-workspace--large-text' : '',
    compactPrint ? 'sc-workspace--print-compact' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClassName}>
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        maxWidth="900px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Senior Citizen Service Access Planner' },
        ]}
      >
        <span className="sc-meta-pill">Rule v{PLANNER_RULE_VERSION}</span>
        <span className="sc-meta-pill">Reference Date: {asOfDate}</span>
        <button
          type="button"
          className="sc-btn sc-btn--secondary"
          onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
        >
          {copy.langToggleLabel}
        </button>
        <button
          type="button"
          className={`sc-btn ${largeText ? 'sc-btn--primary' : 'sc-btn--secondary'}`}
          aria-pressed={largeText}
          onClick={() => setLargeText((prev) => !prev)}
        >
          {copy.largeTextLabel}
        </button>
        <button
          type="button"
          className={`sc-btn ${compactPrint ? 'sc-btn--primary' : 'sc-btn--secondary'}`}
          aria-pressed={compactPrint}
          onClick={() => setCompactPrint((prev) => !prev)}
        >
          {copy.printLabel}
        </button>
        <button type="button" className="sc-btn sc-btn--secondary" onClick={handleResetDemo}>
          {copy.resetDemoLabel}
        </button>
      </StandardPageHeader>

      <div className="sc-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <section className="sc-banner sc-banner--emergency" aria-label="Emergency senior helplines">
        <div>
          <strong>{copy.emergencyTitle}</strong>
          <p>{copy.emergencyBody}</p>
        </div>
        <div className="sc-emergency-numbers">
          {EMERGENCY_CONTACTS.map((contact) => (
            <div key={contact.number} className="sc-emergency-chip">
              <strong>{contact.number}</strong>
              <span>{contact.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="sc-banner sc-banner--info" aria-label="Informational guidance boundary">
        <strong>{copy.infoBoundaryTitle}</strong>
        <p>{copy.infoBoundaryBody}</p>
      </section>

      {!isOnline && (
        <section className="sc-banner sc-banner--offline" role="status">
          <strong>Offline Mode:</strong> {copy.offlineNotice}
        </section>
      )}

      {loadState === 'loading' && (
        <LoadingState
          title="Loading service coordination workspace"
          message="Validating official-source provenance and jurisdiction policies..."
        />
      )}

      {loadState === 'error' && (
        <ErrorState
          title="Unable to load planner data"
          message="Local coordination records could not be initialized. Retry to reload verified defaults."
          onRetry={() => {
            setLoadState('ready');
            announce('info', 'Reloaded verified default coordination records.');
          }}
          retryLabel="Reload defaults"
        />
      )}

      {loadState === 'ready' && (
        <>
          <section className="sc-controls-strip" aria-label="Role and privacy controls">
            <div className="sc-field sc-field--inline">
              <label htmlFor="sc-role-select">{copy.roleLabel}</label>
              <select
                id="sc-role-select"
                value={activeRole}
                onChange={(e) => handleRoleChange(e.target.value)}
              >
                {Object.values(ROLE_DEFINITIONS).map((def) => (
                  <option key={def.id} value={def.id}>
                    {def.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sc-field sc-field--inline">
              <label htmlFor="sc-handle-input">{copy.handleLabel}</label>
              <input
                id="sc-handle-input"
                type="text"
                value={actorHandle}
                onChange={(e) => setActorHandle(e.target.value)}
                placeholder="SC-SRC-01"
              />
            </div>
            <label className="sc-checkbox">
              <input
                type="checkbox"
                checked={sessionOnly}
                onChange={(e) => {
                  const next = e.target.checked;
                  setSessionOnly(next);
                  announce(
                    'info',
                    next
                      ? 'Session-Only Mode enabled: edits stay in memory only.'
                      : 'Local browser persistence re-enabled.',
                  );
                }}
              />
              {copy.sessionOnlyLabel}
            </label>
          </section>

          <section className="sc-kpi-grid" aria-label="Governance summary metrics">
            <div className="sc-kpi-card">
              <span className="sc-kpi-value">{metrics.total}</span>
              <span className="sc-kpi-label">{copy.kpis.total}</span>
            </div>
            <div className="sc-kpi-card sc-kpi-card--success">
              <span className="sc-kpi-value">{metrics.published}</span>
              <span className="sc-kpi-label">{copy.kpis.published}</span>
            </div>
            <div className="sc-kpi-card sc-kpi-card--danger">
              <span className="sc-kpi-value">{metrics.ambiguityHold}</span>
              <span className="sc-kpi-label">{copy.kpis.ambiguityHold}</span>
            </div>
            <div className="sc-kpi-card sc-kpi-card--accent">
              <span className="sc-kpi-value">{metrics.readyForPublish}</span>
              <span className="sc-kpi-label">{copy.kpis.ready}</span>
            </div>
            <div className="sc-kpi-card sc-kpi-card--warning">
              <span className="sc-kpi-value">{metrics.needsAttention}</span>
              <span className="sc-kpi-label">{copy.kpis.attention}</span>
            </div>
          </section>

          {feedback && (
            <div
              className={`sc-callout sc-callout--${feedback.type === 'error' ? 'danger' : feedback.type === 'warning' ? 'warning' : feedback.type === 'success' ? 'success' : 'info'}`}
              role={feedback.type === 'error' ? 'alert' : 'status'}
            >
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="sc-tablist" role="tablist" aria-label="Planner sections">
            {TAB_ORDER.map((tabId, idx) => {
              const selected = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`sc-tab-${tabId}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`sc-panel-${tabId}`}
                  tabIndex={selected ? 0 : -1}
                  className={`sc-tab${selected ? ' sc-tab--active' : ''}`}
                  onClick={() => setActiveTab(tabId)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[tabId]}
                </button>
              );
            })}
          </div>

          {activeTab === 'queue' && (
            <ServiceQueuePanel
              store={store}
              selectedRecordId={selectedRecordId}
              onSelectRecord={setSelectedRecordId}
              asOfDate={asOfDate}
            />
          )}
          {activeTab === 'review' && (
            <ReviewAmbiguityPanel
              store={store}
              selectedRecordId={selectedRecordId}
              onSelectRecord={setSelectedRecordId}
              activeRole={activeRole}
              actorHandle={actorHandle}
              asOfDate={asOfDate}
              onTransition={handleTransition}
              onRaiseAmbiguity={handleRaiseAmbiguity}
              onResolveAmbiguity={handleResolveAmbiguity}
            />
          )}
          {activeTab === 'versions' && (
            <VersionsAuditPanel
              store={store}
              selectedRecordId={selectedRecordId}
              onSelectRecord={setSelectedRecordId}
              activeRole={activeRole}
              asOfDate={asOfDate}
              onRollbackDraft={handleRollbackDraft}
            />
          )}
          {activeTab === 'policy' && (
            <PolicyRolesPanel
              store={store}
              activeRole={activeRole}
              onUpdatePolicy={handleUpdatePolicy}
            />
          )}
          {activeTab === 'intake' && (
            <IntakePrivacyPanel
              store={store}
              activeRole={activeRole}
              asOfDate={asOfDate}
              onCreateDraft={handleCreateDraft}
              onSaveCorrectionDraft={handleSaveCorrectionDraft}
            />
          )}
        </>
      )}
    </div>
  );
}
