/**
 * @file GovtRecruitmentCorrectionDvPlanner.jsx
 * @description Main accessible, responsive, offline-ready, privacy-first
 * planner component for:
 * Issue #6940 — Government Recruitment Application Correction and Document Verification Planner.
 *
 * Independent information and navigation aid only — NOT a government service,
 * legal determination, recruitment authority, emergency dispatch system, or
 * guarantee of outcome.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import {
  resolveGuidancePlan,
  getAllCatalogSources,
  buildRedactedExport,
} from './engine.js';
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
} from './PlannerPanels.jsx';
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
  pathwayId: 'ssc_central',
  issueTypeId: 'name_spelling_mismatch',
  windowStateId: 'window_open',
  currentStatusId: 'draft_submitted',
  areaType: 'urban',
  suspectedFraudOrBribery: false,
  needsAnonymousOrRetaliationSafe: false,
  checkedDocIds: [],
};

function downloadLocalFile(filename, mimeType, content) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Gracefully no-op in non-browser or restricted environments.
  }
}

export default function GovtRecruitmentCorrectionDvPlanner({
  initialStatus = 'ready',
  initialError = '',
  forceOffline = null,
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('triage');
  const [viewStatus, setViewStatus] = useState(initialStatus);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof forceOffline === 'boolean') return forceOffline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [consentGiven, setConsentGiven] = useState(false);
  const [guideState, setGuideState] = useState(DEFAULT_STATE);
  const [exportMessage, setExportMessage] = useState('');
  const tabRefs = useRef([]);

  // Hydrate optional local preferences only after mount (SSR-safe).
  useEffect(() => {
    const loaded = loadGuideState();
    if (loaded.consentGiven && loaded.state) {
      setConsentGiven(true);
      setGuideState(loaded.state);
    }
  }, []);

  useEffect(() => {
    if (typeof forceOffline === 'boolean') {
      setIsOffline(forceOffline);
      return undefined;
    }
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [forceOffline]);

  const copy = useMemo(() => getCopy(lang), [lang]);

  const plan = useMemo(() => resolveGuidancePlan(guideState), [guideState]);
  const allSources = useMemo(() => getAllCatalogSources(), []);

  const updateState = (patch) => {
    setGuideState((prev) => {
      const next = { ...prev, ...patch };
      if (consentGiven) {
        saveGuideState(next, true);
      }
      return next;
    });
  };

  const toggleDoc = (docId) => {
    setGuideState((prev) => {
      const exists = prev.checkedDocIds.includes(docId);
      const checkedDocIds = exists
        ? prev.checkedDocIds.filter((id) => id !== docId)
        : [...prev.checkedDocIds, docId];
      const next = { ...prev, checkedDocIds };
      if (consentGiven) {
        saveGuideState(next, true);
      }
      return next;
    });
  };

  const handleConsentChange = (checked) => {
    setConsentGiven(checked);
    if (checked) {
      saveGuideState(guideState, true);
    } else {
      clearGuideState();
    }
  };

  const handleClearData = () => {
    clearGuideState();
    setConsentGiven(false);
    setGuideState(DEFAULT_STATE);
    setExportMessage('Saved local selections cleared.');
  };

  const handleExport = (format) => {
    const exported = buildRedactedExport(guideState, format);
    downloadLocalFile(exported.filename, exported.mimeType, exported.content);
    setExportMessage(`Prepared local redacted export: ${exported.filename}`);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_IDS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleRetry = () => {
    setErrorMessage('');
    setViewStatus('ready');
  };

  return (
    <main className="grdv-root">
      <a className="grdv-skip-link" href="#grdv-main-content">
        {copy.skipToContent}
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: copy.title },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText="Navigation Aid"
        badgeType="warning"
        align="left"
      />

      <section className="grdv-scope-banner" aria-label="Scope and non-delivery notice">
        <strong>{copy.scopeBannerTitle}</strong>
        <p>{copy.scopeBannerBody}</p>
      </section>

      <div className="grdv-utility-bar">
        <span
          className={`grdv-status-pill ${
            isOffline ? 'grdv-status-pill--offline' : 'grdv-status-pill--online'
          }`}
          role="status"
          aria-live="polite"
        >
          {isOffline ? copy.offlineLabel : copy.onlineLabel}
        </span>

        <div className="grdv-utility-actions">
          <button
            type="button"
            className="grdv-btn"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {copy.langToggleLabel}
          </button>
          <button type="button" className="grdv-btn" onClick={() => handleExport('txt')}>
            {copy.exportTxtBtn}
          </button>
          <button type="button" className="grdv-btn" onClick={() => handleExport('json')}>
            {copy.exportJsonBtn}
          </button>
          <button type="button" className="grdv-btn" onClick={() => handleExport('csv')}>
            {copy.exportCsvBtn}
          </button>
        </div>
      </div>

      {exportMessage && (
        <p className="grdv-hint" role="status" aria-live="polite" style={{ marginBottom: '0.75rem' }}>
          {exportMessage}
        </p>
      )}

      <div className="grdv-consent-box">
        <label className="grdv-checkbox-row">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => handleConsentChange(e.target.checked)}
          />
          <span>
            <strong>{copy.consentLabel}</strong>
            <br />
            <span className="grdv-hint">
              {consentGiven ? copy.consentOnHint : copy.consentOffHint}
            </span>
          </span>
        </label>

        <button
          type="button"
          className="grdv-btn grdv-btn--danger"
          onClick={handleClearData}
        >
          {copy.clearDataBtn}
        </button>
      </div>

      <div id="grdv-main-content">
        <AsyncStateContainer
          status={viewStatus}
          loadingProps={{ title: copy.loadingTitle, message: copy.loadingMsg }}
          errorProps={{
            title: copy.errorTitle,
            message: errorMessage || 'Could not render planner data.',
            onRetry: handleRetry,
            retryLabel: copy.retryLabel,
          }}
        >
          <div
            className="grdv-tablist"
            role="tablist"
            aria-label="Recruitment correction and document verification planner steps"
          >
            {TAB_IDS.map((tabId, index) => (
              <button
                key={tabId}
                id={`tab-${tabId}`}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                aria-selected={activeTab === tabId}
                aria-controls={`panel-${tabId}`}
                tabIndex={activeTab === tabId ? 0 : -1}
                className="grdv-tab"
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[tabId]}
              </button>
            ))}
          </div>

          {activeTab === 'triage' && (
            <TriagePanel plan={plan} onChange={updateState} isOffline={isOffline} />
          )}
          {activeTab === 'authority' && <AuthorityPanel plan={plan} isOffline={isOffline} />}
          {activeTab === 'documents' && (
            <DocumentsPanel plan={plan} onToggleDoc={toggleDoc} isOffline={isOffline} />
          )}
          {activeTab === 'process' && (
            <ProcessStatusPanel plan={plan} onChange={updateState} isOffline={isOffline} />
          )}
          {activeTab === 'escalation' && <EscalationPanel plan={plan} isOffline={isOffline} />}
          {activeTab === 'sources' && (
            <SourcesPanel sources={allSources} copy={copy} isOffline={isOffline} />
          )}
          {activeTab === 'correction' && <CorrectionPanel />}
        </AsyncStateContainer>
      </div>

      <aside className="grdv-helplines" aria-label={copy.helplineStripTitle}>
        <strong>{copy.helplineStripTitle}</strong>
        <p className="grdv-hint">{copy.zeroFeeNote}</p>
        <p className="grdv-hint" style={{ marginTop: '0.35rem' }}>
          Emergency: <strong>112</strong> · Cyber Crime / Recruitment Scams: <strong>1930</strong> ·
          NALSA Free Legal Aid: <strong>15100</strong>
        </p>
      </aside>
    </main>
  );
}
