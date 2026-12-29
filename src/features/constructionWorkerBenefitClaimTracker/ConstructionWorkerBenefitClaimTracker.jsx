/**
 * @file ConstructionWorkerBenefitClaimTracker.jsx
 * @description Main accessible, offline-ready, privacy-first workflow component
 * for Construction Worker Welfare Board Registration and Benefit Claim Tracker (#6944).
 *
 * Independent information and navigation aid only — NOT a government service,
 * legal determination, emergency dispatch system, or guarantee of outcome.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { validateDecisionInput } from './schema.js';
import { resolveGuidancePlan, buildRedactedExport } from './engine.js';
import { saveTrackerState, loadTrackerState, clearTrackerState } from './storage.js';
import { getCopy } from './translations.js';
import {
  TriagePanel,
  AuthorityPanel,
  DocumentsPanel,
  ProcessTrackerPanel,
  EscalationPanel,
  SourcesPanel,
  CorrectionPanel,
} from './TrackerPanels.jsx';
import './workspace.css';

const DEFAULT_STATE = {
  jurisdictionId: 'maharashtra',
  tierId: 'state',
  areaType: 'urban',
  tradeId: 'mason',
  workflowId: 'new_registration',
  benefitCategoryId: 'education',
  workerAge: '',
  workedDaysLast12Months: '',
  hasActiveCard: false,
  hasWorkCert: true,
  lastRenewalDate: '',
  claimSubmittedDate: '',
  currentStatusCode: 'not_started',
  interStateMigration: false,
  moneyDemanded: false,
  emergencyIncident: false,
  checkedDocIds: [],
  claimMilestones: [],
  notes: '',
  followUpNote: '',
};

function triggerDownload(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function ConstructionWorkerBenefitClaimTracker({
  initialViewState = 'ready',
  initialTab = 'triage',
  initialLang = 'en',
}) {
  const [lang, setLang] = useState(initialLang);
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  const [consentGiven, setConsentGiven] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [state, setState] = useState(() => {
    const saved = loadTrackerState();
    if (saved) {
      return { ...DEFAULT_STATE, ...saved };
    }
    return { ...DEFAULT_STATE };
  });

  const tabRefs = useRef([]);
  const copy = getCopy(lang);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    const saved = loadTrackerState();
    if (saved && saved.consentGiven === true) {
      setConsentGiven(true);
    }
  }, []);

  const validation = useMemo(() => validateDecisionInput(state), [state]);
  const plan = useMemo(() => resolveGuidancePlan(state), [state]);

  function updateState(patch) {
    setState((prev) => ({ ...prev, ...patch }));
  }

  function handleTabKeyDown(e, index) {
    const total = copy.tabs.length;
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % total;
    if (e.key === 'ArrowLeft') nextIndex = (index - 1 + total) % total;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = total - 1;
    if (nextIndex !== null) {
      e.preventDefault();
      const targetTab = copy.tabs[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleConsentToggle(checked) {
    setConsentGiven(checked);
    if (!checked) {
      clearTrackerState();
      setStorageNotice('Consent withdrawn — local saved draft cleared from browser storage.');
    }
  }

  function handleSaveDraft() {
    const res = saveTrackerState(state, { consentGiven });
    if (!res.saved) {
      setStorageNotice('Check the consent box first to save your redacted draft locally.');
      return;
    }
    const redactedInfo =
      res.redactedFields.length > 0
        ? ` Auto-redacted/stripped fields: ${res.redactedFields.join(', ')}.`
        : '';
    setStorageNotice(`Saved locally via ${res.storageMode} (zero server upload).${redactedInfo}`);
  }

  function handleClearDraft() {
    clearTrackerState();
    setState({ ...DEFAULT_STATE });
    setConsentGiven(false);
    setStorageNotice('Local draft deleted and tracker reset.');
  }

  function handleExport(format) {
    const content = buildRedactedExport(state, format);
    const filename = `bocw-tracker-summary.${format}`;
    const mimeType = format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
    triggerDownload(content, filename, mimeType);
    setStorageNotice(`Downloaded redacted ${format.toUpperCase()} summary locally.`);
  }

  return (
    <div className="cwb-page">
      <a href="#cwb-main-workspace" className="cwb-skip-link">
        {copy.skipLink}
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Construction Worker Welfare Board Tracker' },
        ]}
      />

      <div className="cwb-banner cwb-banner--disclaimer" role="note">
        <h2>{copy.disclaimerHeading}</h2>
        <p>{copy.disclaimerBody}</p>
      </div>

      <div className="cwb-banner cwb-banner--privacy" role="note">
        <p>{copy.privacyBanner}</p>
      </div>

      {state.emergencyIncident && (
        <div className="cwb-banner cwb-banner--critical" role="alert">
          <h2>{copy.emergencyAlertTitle}</h2>
          <p>{copy.emergencyAlertBody}</p>
        </div>
      )}

      {state.moneyDemanded && (
        <div className="cwb-banner cwb-banner--warning" role="alert">
          <h2>{copy.bribeAlertTitle}</h2>
          <p>{copy.bribeAlertBody}</p>
        </div>
      )}

      {!isOnline && (
        <div className="cwb-banner cwb-banner--offline" role="status" aria-live="polite">
          <p>{copy.offlineStatus}</p>
        </div>
      )}

      <div className="cwb-status-bar">
        <span
          className={`cwb-pill ${isOnline ? 'cwb-pill--online' : 'cwb-pill--offline'}`}
          role="status"
          aria-live="polite"
        >
          {isOnline ? copy.onlineStatus : copy.offlineStatus}
        </span>

        <div className="cwb-toolbar">
          <label htmlFor="cwb-lang-select" className="cwb-meta">
            {copy.languageLabel}
          </label>
          <select
            id="cwb-lang-select"
            className="cwb-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>

          <div role="group" aria-label={copy.stateToolbarLabel} style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {[
              { id: 'ready', label: copy.stateReady },
              { id: 'loading', label: copy.stateLoading },
              { id: 'empty', label: copy.stateEmpty },
              { id: 'error', label: copy.stateError },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`cwb-btn ${viewState === item.id ? 'cwb-btn--active' : ''}`}
                aria-pressed={viewState === item.id}
                onClick={() => setViewState(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main id="cwb-main-workspace">
        <AsyncStateContainer
          status={viewState}
          loadingProps={{
            title: copy.loadingTitle,
            message: copy.loadingMessage,
          }}
          emptyProps={{
            title: copy.emptyTitle,
            message: copy.emptyMessage,
            actionLabel: copy.emptyAction,
            onAction: () => setViewState('ready'),
          }}
          errorProps={{
            title: copy.errorTitle,
            message: copy.errorMessage,
            retryLabel: copy.retryLabel,
            onRetry: () => setViewState('ready'),
          }}
        >
          <div
            className="cwb-tablist"
            role="tablist"
            aria-label="Construction worker tracker workflow steps"
          >
            {copy.tabs.map((tab, idx) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`cwb-tab-${tab.id}`}
                type="button"
                role="tab"
                className="cwb-tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`cwb-tabpanel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            id={`cwb-tabpanel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`cwb-tab-${activeTab}`}
          >
            {activeTab === 'triage' && (
              <TriagePanel
                state={state}
                updateState={updateState}
                plan={plan}
                validationErrors={validation.errors}
              />
            )}
            {activeTab === 'authority' && (
              <AuthorityPanel state={state} plan={plan} copy={copy} />
            )}
            {activeTab === 'documents' && (
              <DocumentsPanel state={state} updateState={updateState} plan={plan} />
            )}
            {activeTab === 'tracker' && (
              <ProcessTrackerPanel state={state} updateState={updateState} plan={plan} />
            )}
            {activeTab === 'escalation' && <EscalationPanel plan={plan} copy={copy} />}
            {activeTab === 'sources' && <SourcesPanel copy={copy} />}
            {activeTab === 'correction' && <CorrectionPanel plan={plan} />}
          </div>

          <aside className="cwb-storage-bar" aria-label="Local draft privacy controls">
            <label className="cwb-check-row">
              <input
                type="checkbox"
                className="cwb-checkbox"
                checked={consentGiven}
                onChange={(e) => handleConsentToggle(e.target.checked)}
              />
              <span>{copy.consentLabel}</span>
            </label>

            <div className="cwb-toolbar">
              <button
                type="button"
                className="cwb-btn cwb-btn--primary"
                onClick={handleSaveDraft}
              >
                {copy.saveDraftBtn}
              </button>
              <button
                type="button"
                className="cwb-btn cwb-btn--danger"
                onClick={handleClearDraft}
              >
                {copy.clearDraftBtn}
              </button>
              <button
                type="button"
                className="cwb-btn"
                onClick={() => handleExport('txt')}
              >
                {copy.exportTxtBtn}
              </button>
              <button
                type="button"
                className="cwb-btn"
                onClick={() => handleExport('json')}
              >
                {copy.exportJsonBtn}
              </button>
            </div>

            {storageNotice && (
              <p className="cwb-meta" role="status" aria-live="polite">
                {storageNotice}
              </p>
            )}
          </aside>
        </AsyncStateContainer>
      </main>
    </div>
  );
}
