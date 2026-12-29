/**
 * @file InterStateMigrantWelfareGuide.jsx
 * @description Main accessible, responsive, offline-ready, privacy-first workflow
 * for the Inter-State Migrant Worker Welfare and Registration Guide (#7272).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { resolveGuidancePlan, buildRedactedExport } from './engine.js';
import { saveGuideState, loadGuideState, clearGuideState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import {
  JourneyPanel,
  RegistrationPanel,
  RationPanel,
  BenefitsPanel,
  GrievancePanel,
  SourcesPanel,
} from './GuidePanels.jsx';
import './workspace.css';

const TAB_IDS = ['journey', 'registration', 'ration', 'benefits', 'grievance', 'sources'];

const DEFAULT_STATE = {
  originStateId: 'bihar',
  destinationStateId: 'maharashtra',
  sectorId: 'construction',
  hiringMode: 'contractor',
  rationCardType: 'nfsa-phh-aay',
  daysAtDestination: '',
  moveDate: '',
  hasEshramUan: false,
  hasOriginBocw: false,
  immediateDanger: false,
  medicalEmergency: false,
  documentsWithheld: false,
  unpaidWages: false,
  agentFeeDemanded: false,
  checkedDocIds: [],
  notes: '',
};

const SAMPLE_STATE = {
  ...DEFAULT_STATE,
  originStateId: 'bihar',
  destinationStateId: 'maharashtra',
  sectorId: 'construction',
  hiringMode: 'contractor',
  rationCardType: 'nfsa-phh-aay',
  daysAtDestination: '95',
  hasEshramUan: true,
  hasOriginBocw: true,
  unpaidWages: false,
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

export default function InterStateMigrantWelfareGuide({
  initialViewState = 'ready',
  initialTab = 'journey',
  initialLang = 'en',
}) {
  const [lang, setLang] = useState(initialLang);
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState(TAB_IDS.includes(initialTab) ? initialTab : 'journey');
  const [consentGiven, setConsentGiven] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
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

  const plan = useMemo(() => resolveGuidancePlan(state), [state]);

  function handlePatch(patch) {
    setState((prev) => {
      const next = { ...prev, ...patch };
      if (consentGiven) {
        const res = saveGuideState(next, { consent: true });
        setStatusNotice(
          res.backend === 'localStorage'
            ? 'Saved redacted progress in this browser.'
            : 'Saved redacted progress in session memory (localStorage unavailable).',
        );
      }
      return next;
    });
  }

  function handleConsentToggle(checked) {
    setConsentGiven(checked);
    if (checked) {
      const res = saveGuideState(state, { consent: true });
      setStatusNotice(
        res.backend === 'localStorage'
          ? 'Opt-in enabled: redacted progress saved locally.'
          : 'Opt-in enabled: saved in memory because localStorage is unavailable.',
      );
    } else {
      clearGuideState();
      setStatusNotice('Opt-in disabled: local browser data cleared.');
    }
  }

  function handleClearReset() {
    clearGuideState();
    setConsentGiven(false);
    setState({ ...DEFAULT_STATE });
    setViewState('ready');
    setStatusNotice('Cleared local data and reset the guide.');
  }

  function handleLoadSample() {
    setState({ ...SAMPLE_STATE });
    setStatusNotice('Loaded example: Bihar → Maharashtra construction corridor (95 days).');
  }

  function handleExport(format) {
    const artifact = buildRedactedExport(state, format);
    triggerDownload(artifact.content, artifact.filename, artifact.mimeType);
    setStatusNotice(`Exported redacted summary (${artifact.filename}).`);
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
    <div className="ismw-shell">
      <a href="#ismw-main-content" className="ismw-skip-link">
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

      <div className="ismw-banner ismw-banner--disclaimer" role="note">
        <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
      </div>

      {!isOnline && (
        <div className="ismw-banner ismw-banner--offline" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <div className="ismw-banner ismw-banner--privacy" role="note">
        {copy.privacyBanner}
      </div>

      <div className="ismw-toolbar">
        <div className="ismw-toolbar__group">
          <label className="ismw-check ismw-check--compact">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => handleConsentToggle(e.target.checked)}
            />
            <span>{copy.consentLabel}</span>
          </label>
          <button type="button" className="ismw-btn ismw-btn--danger" onClick={handleClearReset}>
            {copy.clearSaved}
          </button>
        </div>

        <div className="ismw-toolbar__group">
          <label htmlFor="ismw-lang-select" className="ismw-lang-label">
            {copy.langLabel}
          </label>
          <select
            id="ismw-lang-select"
            className="ismw-select ismw-select--compact"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
          <button type="button" className="ismw-btn" onClick={() => handleExport('txt')}>
            {copy.exportTxt}
          </button>
          <button type="button" className="ismw-btn" onClick={() => handleExport('json')}>
            {copy.exportJson}
          </button>
          <button type="button" className="ismw-btn" onClick={() => handleExport('csv')}>
            {copy.exportCsv}
          </button>
          <button
            type="button"
            className="ismw-btn"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            {copy.printBtn}
          </button>
        </div>
      </div>

      {statusNotice && (
        <p className="ismw-notice" role="status" aria-live="polite">
          {statusNotice}
        </p>
      )}

      <main id="ismw-main-content">
        <AsyncStateContainer
          status={viewState}
          loadingProps={{
            title: copy.states.loadingTitle,
            message: copy.states.loadingMessage,
          }}
          emptyProps={{
            title: copy.states.emptyTitle,
            message: copy.states.emptyMessage,
            actionLabel: 'Restore default guide',
            onAction: () => {
              setState({ ...DEFAULT_STATE });
              setViewState('ready');
            },
          }}
          errorProps={{
            title: copy.states.errorTitle,
            message: copy.states.errorMessage,
            retryLabel: copy.states.retryLabel,
            onRetry: () => setViewState('ready'),
          }}
        >
          <div
            className="ismw-tablist"
            role="tablist"
            aria-label="Inter-state migrant worker guide sections"
          >
            {TAB_IDS.map((tabId, index) => (
              <button
                key={tabId}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`ismw-tab-${tabId}`}
                type="button"
                role="tab"
                className="ismw-tab"
                aria-selected={activeTab === tabId}
                aria-controls={`ismw-panel-${tabId}`}
                tabIndex={activeTab === tabId ? 0 : -1}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[tabId]}
              </button>
            ))}
          </div>

          <div
            id={`ismw-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`ismw-tab-${activeTab}`}
          >
            {activeTab === 'journey' && (
              <JourneyPanel
                state={state}
                plan={plan}
                onChange={handlePatch}
                onLoadSample={handleLoadSample}
                onReset={handleClearReset}
                lang={lang}
              />
            )}
            {activeTab === 'registration' && <RegistrationPanel plan={plan} lang={lang} />}
            {activeTab === 'ration' && <RationPanel plan={plan} lang={lang} />}
            {activeTab === 'benefits' && (
              <BenefitsPanel plan={plan} state={state} onChange={handlePatch} lang={lang} />
            )}
            {activeTab === 'grievance' && <GrievancePanel plan={plan} lang={lang} />}
            {activeTab === 'sources' && <SourcesPanel plan={plan} lang={lang} />}
          </div>
        </AsyncStateContainer>
      </main>
    </div>
  );
}
