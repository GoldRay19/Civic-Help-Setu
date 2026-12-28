/**
 * @file MigrantBenefitPortabilityRecoveryGuide.jsx
 * @description Main accessible, offline-ready, privacy-first workflow component
 * for Migrant Worker Inter-State Benefit Portability and Document Recovery (#6943).
 *
 * Independent information and navigation aid only — NOT a government service,
 * legal determination, emergency dispatch system, or guarantee of outcome.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { validateDecisionInput } from './schema.js';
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
} from './GuidePanels.jsx';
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
  originStateId: 'bihar',
  destinationStateId: 'maharashtra',
  tierId: 'state',
  areaType: 'urban',
  workflowGoalId: 'both',
  selectedBenefitIds: ['onorc_ration', 'eshram', 'bocw_board'],
  selectedRecoveryDocIds: ['aadhaar', 'digilocker_bundle'],
  docIssueType: 'lost',
  monthsAtDestination: '',
  lastKnownUpdateDate: '',
  grievanceSubmittedDate: '',
  currentStatusCode: 'not_started',
  documentWithheld: false,
  agentFeeDemanded: false,
  emergencyIncident: false,
  checkedDocIds: [],
  completedStageIds: [],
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

export default function MigrantBenefitPortabilityRecoveryGuide({
  initialViewState = 'ready',
  initialTab = 'triage',
  initialLang = 'en',
}) {
  const [lang, setLang] = useState(initialLang);
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState(TAB_IDS.includes(initialTab) ? initialTab : 'triage');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  const [consentGiven, setConsentGiven] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [state, setState] = useState(() => {
    const saved = loadGuideState();
    return saved ? { ...DEFAULT_STATE, ...saved } : { ...DEFAULT_STATE };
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

  const validation = useMemo(() => validateDecisionInput(state), [state]);
  const plan = useMemo(() => resolveGuidancePlan(state), [state]);

  function handlePatch(patch) {
    setState((prev) => {
      const next = { ...prev, ...patch };
      if (consentGiven) {
        const res = saveGuideState(next, { consent: true });
        setStorageNotice(
          res.backend === 'localStorage'
            ? 'Saved redacted progress locally in this browser.'
            : 'Saved redacted progress in temporary session memory (localStorage unavailable).',
        );
      }
      return next;
    });
  }

  function handleConsentToggle(checked) {
    setConsentGiven(checked);
    if (checked) {
      const res = saveGuideState(state, { consent: true });
      setStorageNotice(
        res.backend === 'localStorage'
          ? 'Consent granted: redacted progress saved locally in this browser.'
          : 'Consent granted: saved in memory because localStorage is unavailable.',
      );
    } else {
      clearGuideState();
      setStorageNotice('Consent withdrawn: local browser copy removed.');
    }
  }

  function handleClearSaved() {
    clearGuideState();
    setConsentGiven(false);
    setState({ ...DEFAULT_STATE });
    setStorageNotice('Saved local data cleared and workflow reset.');
  }

  function handleExport(format) {
    const artifact = buildRedactedExport(state, format);
    triggerDownload(artifact.content, artifact.filename, artifact.mimeType);
    setStorageNotice(`Exported redacted summary (${artifact.filename}).`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_IDS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="mbpr-shell">
      <a href="#mbpr-main-content" className="mbpr-skip-link">
        {copy.skipLink}
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: copy.title },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
      />

      <div className="mbpr-banner mbpr-banner--disclaimer" role="note">
        <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
      </div>

      {!isOnline && (
        <div className="mbpr-banner mbpr-banner--offline" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <div className="mbpr-banner mbpr-banner--privacy" role="note">
        {copy.privacyBanner}
      </div>

      <div className="mbpr-toolbar">
        <div className="mbpr-toolbar-group">
          <label className="mbpr-consent-label">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => handleConsentToggle(e.target.checked)}
            />
            <span>{copy.consentLabel}</span>
          </label>
          <button type="button" className="mbpr-btn mbpr-btn--danger" onClick={handleClearSaved}>
            {copy.clearSaved}
          </button>
        </div>

        <div className="mbpr-toolbar-group">
          <label htmlFor="mbpr-lang-select" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
            {copy.langLabel}
          </label>
          <select
            id="mbpr-lang-select"
            className="mbpr-select"
            style={{ width: 'auto', minWidth: '120px' }}
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>
          <button type="button" className="mbpr-btn" onClick={() => handleExport('txt')}>
            {copy.exportTxt}
          </button>
          <button type="button" className="mbpr-btn" onClick={() => handleExport('json')}>
            {copy.exportJson}
          </button>
          <button
            type="button"
            className="mbpr-btn"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            {copy.printBtn}
          </button>
        </div>
      </div>

      {storageNotice && (
        <p className="mbpr-notice" role="status" aria-live="polite">
          {storageNotice}
        </p>
      )}

      <main id="mbpr-main-content">
        <AsyncStateContainer
          status={viewState}
          loadingProps={{
            title: 'Loading portability & recovery rules',
            message: 'Preparing local jurisdiction-aware guidance...',
          }}
          emptyProps={{
            title: 'No matching benefits or documents selected',
            message: 'Reset filters to load the default inter-state portability and recovery workflow.',
            actionLabel: 'Restore default workflow',
            onAction: () => {
              setState({ ...DEFAULT_STATE });
              setViewState('ready');
            },
          }}
          errorProps={{
            title: 'Unable to display guidance',
            message: 'An unexpected view error occurred while loading the local guide.',
            retryLabel: 'Retry loading guide',
            onRetry: () => setViewState('ready'),
          }}
        >
          <div className="mbpr-tablist" role="tablist" aria-label="Portability and recovery workflow steps">
            {TAB_IDS.map((tabId, index) => (
              <button
                key={tabId}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`mbpr-tab-${tabId}`}
                type="button"
                role="tab"
                className="mbpr-tab"
                aria-selected={activeTab === tabId}
                aria-controls={`mbpr-panel-${tabId}`}
                tabIndex={activeTab === tabId ? 0 : -1}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[tabId]}
              </button>
            ))}
          </div>

          <div
            id={`mbpr-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`mbpr-tab-${activeTab}`}
          >
            {activeTab === 'triage' && (
              <TriagePanel
                state={state}
                errors={validation.errors}
                onChange={handlePatch}
                lang={lang}
              />
            )}
            {activeTab === 'authority' && <AuthorityPanel plan={plan} lang={lang} />}
            {activeTab === 'documents' && (
              <DocumentsPanel plan={plan} state={state} onChange={handlePatch} lang={lang} />
            )}
            {activeTab === 'process' && (
              <ProcessStatusPanel
                plan={plan}
                state={state}
                errors={validation.errors}
                onChange={handlePatch}
              />
            )}
            {activeTab === 'escalation' && <EscalationPanel plan={plan} />}
            {activeTab === 'sources' && <SourcesPanel referenceDate={plan.meta.referenceDate} />}
            {activeTab === 'correction' && <CorrectionPanel />}
          </div>
        </AsyncStateContainer>
      </main>
    </div>
  );
}
