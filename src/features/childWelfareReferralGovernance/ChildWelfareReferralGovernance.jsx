/**
 * @file ChildWelfareReferralGovernance.jsx
 * @description Main accessible workspace for the Child Welfare Service Referral
 * Directory Governance System (#7503).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  GOVERNANCE_ROLES,
  GOVERNANCE_RULE_VERSION,
  ROLE_DEFINITIONS,
} from './schema.js';
import {
  applyWorkflowTransition,
  buildCorrectionDraft,
  computeGovernanceMetrics,
  createDraftReferralRecord,
  createRollbackDraft,
  raiseAmbiguityFlag,
  resolveAmbiguityFlag,
} from './engine.js';
import {
  clearGovernanceState,
  loadGovernanceState,
  saveGovernanceState,
} from './storage.js';
import { TRANSLATIONS } from './translations.js';
import {
  DirectoryQueuePanel,
  IntakePrivacyPanel,
  PolicyRolesPanel,
  ReviewAmbiguityPanel,
  VersionsAuditPanel,
} from './GovernancePanels.jsx';
import './workspace.css';

const TAB_ORDER = ['directory', 'review', 'versions', 'policy', 'intake'];

export default function ChildWelfareReferralGovernance({
  initialTab = 'directory',
  initialRole = GOVERNANCE_ROLES.PUBLISHING_APPROVER,
  initialLang = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  asOfDate = '2026-12-29',
} = {}) {
  const [lang, setLang] = useState(TRANSLATIONS[initialLang] ? initialLang : 'en');
  const [activeTab, setActiveTab] = useState(TAB_ORDER.includes(initialTab) ? initialTab : 'directory');
  const [activeRole, setActiveRole] = useState(
    ROLE_DEFINITIONS[initialRole] ? initialRole : GOVERNANCE_ROLES.PUBLISHING_APPROVER,
  );
  const [actorHandle, setActorHandle] = useState(
    ROLE_DEFINITIONS[initialRole]?.defaultHandle || ROLE_DEFINITIONS[GOVERNANCE_ROLES.PUBLISHING_APPROVER].defaultHandle,
  );
  const [sessionOnly, setSessionOnly] = useState(false);
  const [compactPrint, setCompactPrint] = useState(false);
  const [loadState, setLoadState] = useState(simulateLoadError ? 'error' : initialLoadState);
  const [isOnline, setIsOnline] = useState(
    simulateOffline
      ? false
      : typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
        ? navigator.onLine
        : true,
  );

  const [store, setStore] = useState(() => loadGovernanceState({ sessionOnly: false }).state);
  const [selectedRecordId, setSelectedRecordId] = useState(
    () => store.records[0]?.id || '',
  );
  const [feedback, setFeedback] = useState(null);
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
    () => computeGovernanceMetrics(store.records, asOfDate),
    [store.records, asOfDate],
  );

  const selectedRecord = useMemo(
    () => store.records.find((r) => r.id === selectedRecordId) || store.records[0] || null,
    [store.records, selectedRecordId],
  );

  function notify(type, message) {
    setFeedback({ type, message });
    setAnnouncement(message);
  }

  function persistNext(nextState) {
    const saved = saveGovernanceState(nextState, { sessionOnly });
    setStore(saved.state);
  }

  function handleRoleChange(nextRole) {
    setActiveRole(nextRole);
    setActorHandle(ROLE_DEFINITIONS[nextRole]?.defaultHandle || 'CW-DFT-01');
    setAnnouncement(`Switched acting role to ${ROLE_DEFINITIONS[nextRole]?.label}.`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TAB_ORDER[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleTransition(recordId, toStage, note) {
    const target = store.records.find((r) => r.id === recordId);
    const result = applyWorkflowTransition({
      record: target,
      toStage,
      role: activeRole,
      actorHandle,
      note,
      jurisdictionConfigs: store.jurisdictionConfigs,
      asOfDate,
    });
    if (!result.ok) {
      notify('error', result.error);
      return;
    }
    persistNext({
      ...store,
      records: store.records.map((r) => (r.id === recordId ? result.record : r)),
      auditLog: [result.auditEntry, ...store.auditLog],
    });
    notify('success', `${recordId} transitioned to ${toStage} (v${result.record.version}).`);
  }

  function handleRaiseAmbiguity(recordId, payload) {
    const target = store.records.find((r) => r.id === recordId);
    const result = raiseAmbiguityFlag({
      record: target,
      ...payload,
      role: activeRole,
      actorHandle,
    });
    if (!result.ok) {
      notify('error', result.error);
      return;
    }
    persistNext({
      ...store,
      records: store.records.map((r) => (r.id === recordId ? result.record : r)),
      auditLog: [result.auditEntry, ...store.auditLog],
    });
    notify('success', `Ambiguity flag ${result.flag.id} raised on ${recordId}.`);
  }

  function handleResolveAmbiguity(recordId, flagId, resolutionMode, resolutionNote) {
    const target = store.records.find((r) => r.id === recordId);
    const result = resolveAmbiguityFlag({
      record: target,
      flagId,
      resolutionMode,
      resolutionNote,
      role: activeRole,
      actorHandle,
    });
    if (!result.ok) {
      notify('error', result.error);
      return;
    }
    persistNext({
      ...store,
      records: store.records.map((r) => (r.id === recordId ? result.record : r)),
      auditLog: [result.auditEntry, ...store.auditLog],
    });
    notify('success', `Ambiguity flag ${flagId} updated (${resolutionMode}).`);
  }

  function handleRollback(recordId, targetVersion, reason) {
    const target = store.records.find((r) => r.id === recordId);
    const result = createRollbackDraft({
      record: target,
      targetVersion,
      role: activeRole,
      actorHandle,
      reason,
    });
    if (!result.ok) {
      notify('error', result.error);
      return;
    }
    persistNext({
      ...store,
      records: store.records.map((r) => (r.id === recordId ? result.record : r)),
      auditLog: [result.auditEntry, ...store.auditLog],
    });
    notify('success', `Created non-destructive rollback draft v${result.record.version} from v${targetVersion}.`);
  }

  function handleCreateRecord(formInput) {
    const result = createDraftReferralRecord(formInput, {
      role: activeRole,
      actorHandle,
    });
    if (!result.ok) {
      notify('error', result.errors[0]);
      return result;
    }
    persistNext({
      ...store,
      records: [result.record, ...store.records],
      auditLog: [result.auditEntry, ...store.auditLog],
    });
    setSelectedRecordId(result.record.id);
    notify(
      'success',
      `Saved local draft ${result.record.id}${
        result.redactionFlags.length > 0
          ? ` (auto-redacted: ${result.redactionFlags.join(', ')})`
          : ''
      }.`,
    );
    return result;
  }

  function handleUpdateJurisdictionConfig(tier, nextConfig) {
    persistNext({
      ...store,
      jurisdictionConfigs: {
        ...store.jurisdictionConfigs,
        [tier]: nextConfig,
      },
    });
    notify('success', `Updated jurisdiction policy for ${nextConfig.label}.`);
  }

  function handleResetDemo() {
    const fresh = clearGovernanceState();
    setStore(fresh);
    setSelectedRecordId(fresh.records[0]?.id || '');
    notify('success', 'Restored verified illustrative seed dataset.');
  }

  function handleRetryLoad() {
    const reloaded = loadGovernanceState({ sessionOnly }).state;
    setStore(reloaded);
    setLoadState('ready');
    notify('success', 'Workspace reloaded from local governance store.');
  }

  return (
    <div className={`cwg-workspace${compactPrint ? ' cwg-workspace--compact' : ''}`}>
      <a href="#cwg-main" className="cwg-skip-link">
        {copy.skipLink}
      </a>
      <div className="cwg-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <div className="cwg-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Child Welfare Referral Governance' },
          ]}
        >
          <div className="cwg-header-controls">
            <button
              type="button"
              className={`cwg-chip${lang === 'en' ? ' cwg-chip--active' : ''}`}
              onClick={() => setLang('en')}
            >
              English
            </button>
            <button
              type="button"
              className={`cwg-chip${lang === 'hi' ? ' cwg-chip--active' : ''}`}
              onClick={() => setLang('hi')}
            >
              हिन्दी
            </button>
            <button
              type="button"
              className={`cwg-chip${sessionOnly ? ' cwg-chip--active' : ''}`}
              aria-pressed={sessionOnly}
              onClick={() => setSessionOnly((v) => !v)}
            >
              {sessionOnly ? copy.sessionOnlyOn : copy.sessionOnlyOff}
            </button>
            <button
              type="button"
              className={`cwg-chip${compactPrint ? ' cwg-chip--active' : ''}`}
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((v) => !v)}
            >
              {compactPrint ? copy.printStandard : copy.printCompact}
            </button>
            <span className="cwg-badge cwg-badge--neutral">
              Rule version: {GOVERNANCE_RULE_VERSION}
            </span>
          </div>
        </StandardPageHeader>

        <div className="cwg-banner cwg-banner--disclaimer" role="note">
          <h2>{copy.disclaimerTitle}</h2>
          <p>{copy.disclaimerBody}</p>
        </div>

        <div className="cwg-banner cwg-banner--emergency" role="alert">
          <h2>{copy.emergencyTitle}</h2>
          <p>{copy.emergencyBody}</p>
        </div>

        {!isOnline && (
          <div className="cwg-banner cwg-banner--offline" role="status">
            <p>{copy.offlineBanner}</p>
          </div>
        )}

        <div className="cwg-banner cwg-banner--privacy">
          <p>{copy.privacyNotice}</p>
        </div>

        <main id="cwg-main">
          {loadState === 'loading' ? (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          ) : loadState === 'error' ? (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              onRetry={handleRetryLoad}
            />
          ) : (
            <>
              <div className="cwg-kpi-grid" aria-label="Governance KPI summary">
                <div className="cwg-kpi-card">
                  <span className="cwg-kpi-value">{metrics.total}</span>
                  <span className="cwg-kpi-label">{copy.kpis.total}</span>
                </div>
                <div className="cwg-kpi-card">
                  <span className="cwg-kpi-value">{metrics.published}</span>
                  <span className="cwg-kpi-label">{copy.kpis.published}</span>
                </div>
                <div className="cwg-kpi-card">
                  <span className="cwg-kpi-value">{metrics.inReview}</span>
                  <span className="cwg-kpi-label">{copy.kpis.inReview}</span>
                </div>
                <div className="cwg-kpi-card">
                  <span className="cwg-kpi-value">{metrics.ambiguityHold}</span>
                  <span className="cwg-kpi-label">{copy.kpis.ambiguity}</span>
                </div>
                <div className="cwg-kpi-card">
                  <span className="cwg-kpi-value">{metrics.needsAttention}</span>
                  <span className="cwg-kpi-label">{copy.kpis.attention}</span>
                </div>
              </div>

              <div className="cwg-role-bar" aria-label="Governance role perspective">
                <div className="cwg-field" style={{ minWidth: '230px' }}>
                  <label htmlFor="cwg-role-select">{copy.activeRoleLabel}</label>
                  <select
                    id="cwg-role-select"
                    className="cwg-select"
                    value={activeRole}
                    onChange={(e) => handleRoleChange(e.target.value)}
                  >
                    {Object.values(GOVERNANCE_ROLES).map((role) => (
                      <option key={role} value={role}>
                        {ROLE_DEFINITIONS[role].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="cwg-field" style={{ minWidth: '160px' }}>
                  <label htmlFor="cwg-handle-input">{copy.actorHandleLabel}</label>
                  <input
                    id="cwg-handle-input"
                    className="cwg-input"
                    value={actorHandle}
                    onChange={(e) => setActorHandle(e.target.value.toUpperCase())}
                    maxLength={24}
                  />
                </div>
                <p className="cwg-role-summary">
                  <strong>Authority:</strong> {ROLE_DEFINITIONS[activeRole].authoritySummary}
                </p>
                <button type="button" className="cwg-btn" onClick={handleResetDemo}>
                  {copy.resetDemo}
                </button>
              </div>

              {feedback && (
                <div
                  className={`cwg-feedback cwg-feedback--${feedback.type}`}
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                >
                  {feedback.message}
                </div>
              )}

              <div className="cwg-tablist" role="tablist" aria-label="Governance workspace sections">
                {TAB_ORDER.map((tabId, index) => (
                  <button
                    key={tabId}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`cwg-tab-${tabId}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tabId}
                    aria-controls={`cwg-panel-${tabId}`}
                    tabIndex={activeTab === tabId ? 0 : -1}
                    className={`cwg-tab${activeTab === tabId ? ' cwg-tab--active' : ''}`}
                    onClick={() => setActiveTab(tabId)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[tabId]}
                  </button>
                ))}
              </div>

              <div
                id={`cwg-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`cwg-tab-${activeTab}`}
              >
                {activeTab === 'directory' && (
                  <DirectoryQueuePanel
                    records={store.records}
                    selectedRecordId={selectedRecord?.id}
                    onSelectRecord={(id) => setSelectedRecordId(id)}
                    onOpenReview={(id) => {
                      setSelectedRecordId(id);
                      setActiveTab('review');
                    }}
                    lang={lang}
                    asOfDate={asOfDate}
                  />
                )}
                {activeTab === 'review' && (
                  <ReviewAmbiguityPanel
                    records={store.records}
                    selectedRecord={selectedRecord}
                    onSelectRecord={(id) => setSelectedRecordId(id)}
                    activeRole={activeRole}
                    actorHandle={actorHandle}
                    jurisdictionConfigs={store.jurisdictionConfigs}
                    onTransition={handleTransition}
                    onRaiseAmbiguity={handleRaiseAmbiguity}
                    onResolveAmbiguity={handleResolveAmbiguity}
                    lang={lang}
                    asOfDate={asOfDate}
                  />
                )}
                {activeTab === 'versions' && (
                  <VersionsAuditPanel
                    records={store.records}
                    selectedRecord={selectedRecord}
                    onSelectRecord={(id) => setSelectedRecordId(id)}
                    auditLog={store.auditLog}
                    activeRole={activeRole}
                    onRollback={handleRollback}
                  />
                )}
                {activeTab === 'policy' && (
                  <PolicyRolesPanel
                    jurisdictionConfigs={store.jurisdictionConfigs}
                    activeRole={activeRole}
                    onUpdateJurisdictionConfig={handleUpdateJurisdictionConfig}
                  />
                )}
                {activeTab === 'intake' && (
                  <IntakePrivacyPanel
                    onCreateRecord={handleCreateRecord}
                    onBuildCorrectionDraft={(payload) =>
                      buildCorrectionDraft({ ...payload, actorHandle })
                    }
                  />
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
