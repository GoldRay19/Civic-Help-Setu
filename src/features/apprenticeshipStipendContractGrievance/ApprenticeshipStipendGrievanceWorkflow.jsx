/**
 * @file ApprenticeshipStipendGrievanceWorkflow.jsx
 * @description Main accessible, responsive, offline-ready, privacy-first
 * workflow component for:
 * Issue #6941 — Apprenticeship Stipend Non-Payment and Contract Grievance Workflow.
 *
 * Independent information and navigation aid only — NOT a government service,
 * legal determination, emergency dispatch system, or guarantee of outcome.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { resolveGuidancePlan, buildRedactedExport } from './engine.js';
import { saveGuideState, loadGuideState, clearGuideState } from './storage.js';
import { getCopy } from './translations.js';
import {
  TriagePanel,
  AuthorityPanel,
  DocumentsPanel,
  ProcessStatusPanel,
  EscalationPanel,
  SourcesPanel,
  CorrectionPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_IDS = [
  'triage',
  'authority',
  'documents',
  'process',
  'escalation',
  'sources',
  'correction',
];

const DEFAULT_STATE = {
  stateId: 'maharashtra',
  tierId: 'central',
  pathwayId: 'naps_designated',
  issueCategoryId: 'stipend_non_payment',
  stipendBandId: 'iti_certificate',
  currentStatusId: 'not_started',
  areaType: 'urban',
  isUnder18: false,
  isRetaliationRisk: false,
  prefersAnonymousRoute: false,
  isImmediateSafetyRisk: false,
  askedForFeeOrOtp: false,
  hasWrittenRequestTrail: false,
  hasContractCopyOffline: false,
  reportedStipendInr: '',
  monthsDelayed: '',
  checkedDocIds: [],
  completedStageIds: [],
  notes: '',
};

function triggerDownload(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ApprenticeshipStipendGrievanceWorkflow({
  initialViewState = 'ready',
  initialError = '',
  initialOnline = undefined,
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('triage');
  const [viewState, setViewState] = useState(initialViewState);
  const [errorMsg, setErrorMsg] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);
  const [consentToStore, setConsentToStore] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [formState, setFormState] = useState(DEFAULT_STATE);
  const [isOnline, setIsOnline] = useState(() => {
    if (typeof initialOnline === 'boolean') return initialOnline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  });

  const tabRefs = useRef({});
  const copy = getCopy(lang);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof initialOnline === 'boolean') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOnline]);

  useEffect(() => {
    if (!consentToStore) return;
    const res = saveGuideState(formState, { consent: true });
    if (res.backend === 'memory') {
      setStorageNotice('localStorage unavailable — using session memory only.');
    } else {
      setStorageNotice('');
    }
  }, [consentToStore, formState]);

  const plan = useMemo(() => resolveGuidancePlan(formState), [formState]);

  const handleFieldChange = (field, value) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  const handleToggleArrayItem = (field, id) => {
    setFormState((prev) => {
      const current = Array.isArray(prev[field]) ? prev[field] : [];
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      return { ...prev, [field]: next };
    });
  };

  const handleConsentToggle = (checked) => {
    setConsentToStore(checked);
    if (checked) {
      const saved = loadGuideState({ consent: true });
      if (saved) {
        setFormState((prev) => ({ ...prev, ...saved }));
      }
      saveGuideState(saved || formState, { consent: true });
      setStorageNotice('Consent enabled: redacted workflow selections stored locally only.');
    } else {
      clearGuideState();
      setStorageNotice('Consent withdrawn: saved local data cleared immediately.');
    }
  };

  const handleClearSaved = () => {
    clearGuideState();
    setConsentToStore(false);
    setFormState(DEFAULT_STATE);
    setStorageNotice('All saved local data cleared and workflow reset.');
  };

  const handleTabKeyDown = (e, currentIndex) => {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_IDS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex === null) return;
    e.preventDefault();
    const nextId = TAB_IDS[nextIndex];
    setActiveTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setErrorMsg('');
    setViewState('ready');
  };

  const handleExport = (format) => {
    const content = buildRedactedExport(plan, formState, format);
    const mime =
      format === 'json'
        ? 'application/json;charset=utf-8'
        : format === 'csv'
          ? 'text/csv;charset=utf-8'
          : 'text/plain;charset=utf-8';
    triggerDownload(
      content,
      `apprenticeship-stipend-grievance-plan.${format}`,
      mime
    );
  };

  return (
    <div className="asgw-root">
      <a href="#asgw-main-panel" className="asgw-skip-link">
        {copy.skipToContent}
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText={`Rule catalog ${plan.meta.catalogRuleVersion}`}
        badgeType="accent"
        align="left"
        maxWidth="920px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Apprenticeship Stipend Grievance Workflow' },
        ]}
      />

      <div className="asgw-toolbar">
        <span
          role="status"
          aria-live="polite"
          className={`asgw-status-pill ${isOnline ? 'asgw-status-pill--online' : 'asgw-status-pill--offline'}`}
        >
          {isOnline ? copy.onlineLabel : copy.offlineLabel}
        </span>

        <div className="asgw-toolbar-actions">
          <button
            type="button"
            className="asgw-btn"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {copy.langToggleLabel}
          </button>
        </div>
      </div>

      <aside className="asgw-banner asgw-banner--scope" aria-label="Scope and non-government notice">
        <h2>{copy.scopeBannerTitle}</h2>
        <p>{copy.scopeBannerBody}</p>
      </aside>

      <aside className="asgw-banner asgw-banner--urgent" aria-label="Urgent help and fraud warning">
        <h2>{copy.helplineStripTitle}</h2>
        <p>{copy.zeroFeeNote}</p>
        <ul className="asgw-helplines">
          {plan.urgentHelplines.map((h) => (
            <li key={h.id} className="asgw-helpline-item">
              <strong>{h.number}</strong> — {h.label}
            </li>
          ))}
        </ul>
      </aside>

      <div className="asgw-consent-bar">
        <div>
          <label className="asgw-consent-toggle">
            <input
              type="checkbox"
              checked={consentToStore}
              onChange={(e) => handleConsentToggle(e.target.checked)}
            />
            <span>{copy.consentLabel}</span>
          </label>
          <p className="asgw-consent-hint">
            {storageNotice || (consentToStore ? copy.consentOnHint : copy.consentOffHint)}
          </p>
        </div>
        <button type="button" className="asgw-btn asgw-btn--danger" onClick={handleClearSaved}>
          {copy.clearDataBtn}
        </button>
      </div>

      <AsyncStateContainer
        status={viewState}
        loadingProps={{ title: copy.loadingTitle, message: copy.loadingMsg }}
        emptyProps={{ title: copy.emptyTitle, message: copy.emptyMsg }}
        errorProps={{
          title: copy.errorTitle,
          message: errorMsg || 'An unexpected workflow state error occurred.',
          retryCount,
          onRetry: handleRetry,
          retryLabel: copy.retryLabel,
        }}
      >
        {plan.dataQualityAlerts.length > 0 && (
          <div className="asgw-alerts" role="region" aria-label="Data quality notices">
            {plan.dataQualityAlerts.map((alert, idx) => (
              <div key={idx} className={`asgw-alert asgw-alert--${alert.kind}`}>
                <strong>{alert.badge}</strong> {alert.message}
              </div>
            ))}
          </div>
        )}

        <div
          role="tablist"
          aria-label="Apprenticeship grievance workflow steps"
          className="asgw-tablist"
        >
          {TAB_IDS.map((id, index) => (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              aria-controls={`panel-${id}`}
              tabIndex={activeTab === id ? 0 : -1}
              className="asgw-tab"
              onClick={() => setActiveTab(id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[id]}
            </button>
          ))}
        </div>

        <main id="asgw-main-panel">
          {activeTab === 'triage' && (
            <TriagePanel
              formState={formState}
              onChange={handleFieldChange}
              plan={plan}
              notes={formState.notes}
              onNotesChange={(val) => handleFieldChange('notes', val)}
            />
          )}
          {activeTab === 'authority' && <AuthorityPanel plan={plan} />}
          {activeTab === 'documents' && (
            <DocumentsPanel
              plan={plan}
              checkedDocIds={formState.checkedDocIds}
              onToggleDoc={(id) => handleToggleArrayItem('checkedDocIds', id)}
            />
          )}
          {activeTab === 'process' && (
            <ProcessStatusPanel
              plan={plan}
              completedStageIds={formState.completedStageIds}
              onToggleStage={(id) => handleToggleArrayItem('completedStageIds', id)}
            />
          )}
          {activeTab === 'escalation' && <EscalationPanel plan={plan} />}
          {activeTab === 'sources' && <SourcesPanel copy={copy} />}
          {activeTab === 'correction' && <CorrectionPanel />}
        </main>

        <div className="asgw-export-bar" aria-label="Local redacted exports">
          <button type="button" className="asgw-btn" onClick={() => handleExport('txt')}>
            {copy.exportTxtBtn}
          </button>
          <button type="button" className="asgw-btn" onClick={() => handleExport('json')}>
            {copy.exportJsonBtn}
          </button>
          <button type="button" className="asgw-btn" onClick={() => handleExport('csv')}>
            {copy.exportCsvBtn}
          </button>
        </div>
      </AsyncStateContainer>
    </div>
  );
}
