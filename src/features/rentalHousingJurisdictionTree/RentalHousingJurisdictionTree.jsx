/**
 * @file RentalHousingJurisdictionTree.jsx
 * @description Accessible, responsive, jurisdiction-aware decision tree
 * workspace routing Indian rental housing disputes to appropriate public
 * authorities with explainable trace steps, official source dates, conflict
 * review, audit history, and strict Official vs. Unverified record separation
 * (#7487).
 *
 * Independent informational guidance only — never makes official legal
 * determinations or submits government applications.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  AGREEMENT_STATUSES,
  CATALOG_META,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  RENT_BANDS,
  TENANCY_TYPES,
} from './catalog.js';
import {
  appendAuditEvent,
  applyConflictReview,
  buildExportBundleJson,
  buildLocalReportsCsv,
  buildPrivacySafeBrief,
  evaluateDecisionTree,
} from './engine.js';
import { sanitizeLocalReportForStorage } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  MAX_LOCAL_RECORDS,
} from './schema.js';
import {
  clearWorkspaceState,
  getDefaultWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import {
  AuditHistoryPanel,
  ConflictReviewPanel,
  CorrectionAndGlossaryPanel,
  DecisionTreeTracePanel,
  ProcessStagesAndRemediesPanel,
  RecordsAndReportsPanel,
  SourcesAndFreshnessPanel,
} from './TreePanels.jsx';
import './workspace.css';

const TAB_KEYS = ['tree', 'stages', 'conflicts', 'reports', 'audit', 'sources', 'glossary'];

export default function RentalHousingJurisdictionTree({
  initialViewState = 'ready',
  initialTab = 'tree',
}) {
  const initialState = useMemo(() => loadWorkspaceState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'tree');
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [briefStatus, setBriefStatus] = useState('');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [workspace, setWorkspace] = useState(initialState);
  const [storageBackend, setStorageBackend] = useState(() =>
    initialState.sessionOnlyMode ? 'session_memory_only' : 'localStorage'
  );

  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    const result = saveWorkspaceState(workspace);
    setStorageBackend(result.backend);
  }, [workspace]);

  const evaluation = useMemo(
    () => evaluateDecisionTree(workspace.decisionInput, effectiveRefDate),
    [workspace.decisionInput, effectiveRefDate]
  );

  const updateDecisionField = (field, value) => {
    setWorkspace((prev) => {
      const nextInput = { ...prev.decisionInput, [field]: value };
      const nextAudit = appendAuditEvent(prev.auditHistory, {
        action: 'decision_evaluated',
        actorRole: 'citizen_local',
        summary: `Updated ${field} to "${String(value)}" for ${nextInput.stateId}.`,
        redactionApplied: true,
      });
      return { ...prev, decisionInput: nextInput, auditHistory: nextAudit };
    });
  };

  const handleTogglePrivacyMode = () => {
    setWorkspace((prev) => {
      const nextMode = !prev.sessionOnlyMode;
      const nextAudit = appendAuditEvent(prev.auditHistory, {
        action: 'privacy_mode_toggled',
        actorRole: 'citizen_local',
        summary: nextMode
          ? 'Enabled session-only privacy mode (localStorage cleared).'
          : 'Disabled session-only privacy mode (local auto-redacted persistence enabled).',
        redactionApplied: true,
      });
      return { ...prev, sessionOnlyMode: nextMode, auditHistory: nextAudit };
    });
  };

  const handleAddReport = (draft, hadRedactions) => {
    const cleanRecord = sanitizeLocalReportForStorage({
      ...draft,
      id: `loc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: new Date().toISOString(),
    });
    setWorkspace((prev) => ({
      ...prev,
      localReports: [cleanRecord, ...prev.localReports].slice(0, MAX_LOCAL_RECORDS),
      auditHistory: appendAuditEvent(prev.auditHistory, {
        action: 'report_added',
        actorRole: 'citizen_local',
        summary: `Added unverified local report "${cleanRecord.shortLabel}" (${cleanRecord.stateId}).`,
        redactionApplied: hadRedactions,
      }),
    }));
  };

  const handleUpdateReportStage = (id, stage) => {
    setWorkspace((prev) => ({
      ...prev,
      localReports: prev.localReports.map((item) =>
        item.id === id ? { ...item, stage, updatedAt: new Date().toISOString() } : item
      ),
      auditHistory: appendAuditEvent(prev.auditHistory, {
        action: 'report_updated',
        actorRole: 'citizen_local',
        summary: `Moved local report stage to "${stage}".`,
        redactionApplied: true,
      }),
    }));
  };

  const handleDeleteReport = (id) => {
    setWorkspace((prev) => ({
      ...prev,
      localReports: prev.localReports.filter((item) => item.id !== id),
      auditHistory: appendAuditEvent(prev.auditHistory, {
        action: 'report_deleted',
        actorRole: 'citizen_local',
        summary: 'Removed a local unverified report.',
        redactionApplied: true,
      }),
    }));
  };

  const handleSaveConflictReview = (reviewInput) => {
    const outcome = applyConflictReview(workspace.conflictReviews, reviewInput);
    if (!outcome.ok) return outcome;
    setWorkspace((prev) => ({
      ...prev,
      conflictReviews: outcome.reviews,
      auditHistory: appendAuditEvent(prev.auditHistory, {
        action: 'conflict_reviewed',
        actorRole: 'citizen_local',
        summary: `Reviewed conflict "${reviewInput.conflictId}" as ${reviewInput.resolutionStatus}.`,
        redactionApplied: true,
      }),
    }));
    return outcome;
  };

  const handleCopyBrief = async () => {
    const text = buildPrivacySafeBrief(evaluation);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setBriefStatus(copy.briefCopied);
    } catch {
      setBriefStatus('Brief prepared locally (clipboard unavailable in this browser).');
    }
    setWorkspace((prev) => ({
      ...prev,
      auditHistory: appendAuditEvent(prev.auditHistory, {
        action: 'brief_copied',
        actorRole: 'citizen_local',
        summary: `Generated sanitized prep brief for ${evaluation?.jurisdiction?.name || 'selected state'}.`,
        redactionApplied: true,
      }),
    }));
  };

  const handleExportJson = () => {
    const json = buildExportBundleJson(workspace, evaluation);
    setWorkspace((prev) => ({
      ...prev,
      auditHistory: appendAuditEvent(prev.auditHistory, {
        action: 'export_json',
        actorRole: 'citizen_local',
        summary: 'Exported JSON bundle with Official vs. Unverified labels.',
        redactionApplied: true,
      }),
    }));
    return json;
  };

  const handleExportCsv = () => {
    const csv = buildLocalReportsCsv(workspace.localReports);
    setWorkspace((prev) => ({
      ...prev,
      auditHistory: appendAuditEvent(prev.auditHistory, {
        action: 'export_csv',
        actorRole: 'citizen_local',
        summary: `Exported ${workspace.localReports.length} unverified local report(s) as formula-safe CSV.`,
        redactionApplied: true,
      }),
    }));
    return csv;
  };

  const handleReset = () => {
    clearWorkspaceState();
    const defaults = getDefaultWorkspaceState();
    setWorkspace({
      ...defaults,
      auditHistory: appendAuditEvent([], {
        action: 'workspace_reset',
        actorRole: 'citizen_local',
        summary: 'Workspace reset to defaults and local storage cleared.',
        redactionApplied: true,
      }),
    });
    setBriefStatus('');
    setReferenceDate(DEFAULT_REFERENCE_DATE);
  };

  const handleTabKeyDown = (event, index) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setViewState('ready');
  };

  if (viewState === 'loading') {
    return (
      <main className="rh-workspace">
        <LoadingState
          title="Loading rental housing jurisdiction rules"
          message="Preparing offline statutory references and decision tree nodes..."
        />
      </main>
    );
  }

  if (viewState === 'error') {
    return (
      <main className="rh-workspace">
        <ErrorState
          title="Unable to initialize decision tree"
          message="A temporary rule-catalog error occurred. Retry to load the verified local reference bundle."
          errorCode="RH_INIT_RETRY"
          retryCount={retryCount}
          onRetry={handleRetry}
        />
      </main>
    );
  }

  return (
    <main className="rh-workspace" id="main-content">
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText={`Rule v${CATALOG_META.ruleVersion}`}
        badgeType="accent"
        align="left"
        maxWidth="960px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Rental Housing Decision Tree' },
        ]}
      />

      <section className="rh-disclaimer" role="note" aria-label={copy.disclaimerTitle}>
        <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
      </section>

      {isOffline && (
        <div className="rh-offline-banner" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <div className="rh-toolbar" aria-label="Workspace controls">
        <div className="rh-toolbar-group">
          <label htmlFor="rh-lang-select">Language</label>
          <select id="rh-lang-select" value={lang} onChange={(e) => setLang(e.target.value)}>
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>

          <label htmlFor="rh-ref-date">Source check date</label>
          <input
            id="rh-ref-date"
            type="date"
            value={referenceDate}
            onChange={(e) => setReferenceDate(e.target.value)}
          />
        </div>

        <div className="rh-toolbar-group">
          <label className="rh-inline-check">
            <input
              type="checkbox"
              checked={workspace.sessionOnlyMode}
              onChange={handleTogglePrivacyMode}
            />
            {copy.privacyToggle}
          </label>
          <span className="rh-badge rh-badge--muted">
            {workspace.sessionOnlyMode ? copy.sessionOnlyOn : `${copy.sessionOnlyOff} (${storageBackend})`}
          </span>
          <button type="button" className="rh-btn rh-btn--secondary" onClick={handleReset}>
            {copy.resetBtn}
          </button>
        </div>
      </div>

      <section className="rh-card rh-intake" aria-labelledby="rh-intake-heading">
        <h2 id="rh-intake-heading">{copy.intakeHeading}</h2>
        <div className="rh-form-grid">
          <div>
            <label htmlFor="rh-state">State / Union Territory</label>
            <select
              id="rh-state"
              value={workspace.decisionInput.stateId}
              onChange={(e) => updateDecisionField('stateId', e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rh-tenancy">Tenancy / Housing Type</label>
            <select
              id="rh-tenancy"
              value={workspace.decisionInput.tenancyType}
              onChange={(e) => updateDecisionField('tenancyType', e.target.value)}
            >
              {TENANCY_TYPES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rh-issue">Issue Category</label>
            <select
              id="rh-issue"
              value={workspace.decisionInput.issueCategory}
              onChange={(e) => updateDecisionField('issueCategory', e.target.value)}
            >
              {ISSUE_CATEGORIES.map((i) => (
                <option key={i.id} value={i.id}>{i.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rh-agreement">Agreement Status</label>
            <select
              id="rh-agreement"
              value={workspace.decisionInput.agreementStatus}
              onChange={(e) => updateDecisionField('agreementStatus', e.target.value)}
            >
              {AGREEMENT_STATUSES.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rh-rent-band">Statutory Rent Band</label>
            <select
              id="rh-rent-band"
              value={workspace.decisionInput.rentBand}
              onChange={(e) => updateDecisionField('rentBand', e.target.value)}
            >
              {RENT_BANDS.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
          </div>
          <div className="rh-checkbox-col">
            <label>
              <input
                type="checkbox"
                checked={workspace.decisionInput.urgentLockoutOrCutoff}
                onChange={(e) => updateDecisionField('urgentLockoutOrCutoff', e.target.checked)}
              />
              Urgent forcible lockout, safety threat, or active utility cut-off
            </label>
            <label>
              <input
                type="checkbox"
                checked={workspace.decisionInput.isPublicHousingAllotment}
                onChange={(e) => updateDecisionField('isPublicHousingAllotment', e.target.checked)}
              />
              Public housing / govt quarter / slum rehab transit allotment
            </label>
            <label>
              <input
                type="checkbox"
                checked={workspace.decisionInput.hasConsumerBrokerDispute}
                onChange={(e) => updateDecisionField('hasConsumerBrokerDispute', e.target.checked)}
              />
              Involves paid broker, platform, or managed PG service fee
            </label>
            <label>
              <input
                type="checkbox"
                checked={workspace.decisionInput.priorNoticeSent}
                onChange={(e) => updateDecisionField('priorNoticeSent', e.target.checked)}
              />
              Written notice already sent externally
            </label>
          </div>
        </div>
      </section>

      <div className="rh-tablist" role="tablist" aria-label="Decision tree workspace sections">
        {TAB_KEYS.map((key, index) => {
          const isSelected = activeTab === key;
          const badgeCount =
            key === 'conflicts'
              ? evaluation?.activeConflicts?.length || 0
              : key === 'reports'
              ? workspace.localReports.length
              : key === 'audit'
              ? workspace.auditHistory.length
              : null;

          return (
            <button
              key={key}
              id={`rh-tab-${key}`}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`rh-panel-${key}`}
              tabIndex={isSelected ? 0 : -1}
              className={`rh-tab${isSelected ? ' rh-tab--active' : ''}`}
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[key]}
              {badgeCount !== null && <span className="rh-tab-count">{badgeCount}</span>}
            </button>
          );
        })}
      </div>

      <section
        id={`rh-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`rh-tab-${activeTab}`}
        className="rh-tabpanel"
      >
        {activeTab === 'tree' && (
          <DecisionTreeTracePanel
            evaluation={evaluation}
            copy={copy}
            onCopyBrief={handleCopyBrief}
            briefStatus={briefStatus}
          />
        )}
        {activeTab === 'stages' && <ProcessStagesAndRemediesPanel evaluation={evaluation} />}
        {activeTab === 'conflicts' && (
          <ConflictReviewPanel
            evaluation={evaluation}
            conflictReviews={workspace.conflictReviews}
            onSaveConflictReview={handleSaveConflictReview}
            referenceDate={effectiveRefDate}
          />
        )}
        {activeTab === 'reports' && (
          <RecordsAndReportsPanel
            decisionInput={workspace.decisionInput}
            localReports={workspace.localReports}
            onAddReport={handleAddReport}
            onUpdateStage={handleUpdateReportStage}
            onDeleteReport={handleDeleteReport}
            onExportJson={handleExportJson}
            onExportCsv={handleExportCsv}
            copy={copy}
          />
        )}
        {activeTab === 'audit' && <AuditHistoryPanel auditHistory={workspace.auditHistory} />}
        {activeTab === 'sources' && (
          <SourcesAndFreshnessPanel
            referenceDate={effectiveRefDate}
            stateId={workspace.decisionInput.stateId}
          />
        )}
        {activeTab === 'glossary' && (
          <CorrectionAndGlossaryPanel stateId={workspace.decisionInput.stateId} lang={lang} />
        )}
      </section>
    </main>
  );
}
