/**
 * @file PdsPortabilityDisputeAssistant.jsx
 * @description Responsive, keyboard- and screen-reader-accessible guided
 * workflow for Public Distribution System Portability and Ration Entitlement
 * Dispute Assistant (#6894).
 *
 * Independent informational and navigation aid only — never submits complaints,
 * checks live ration records, determines legal eligibility, or implies
 * government approval.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DISPUTE_SCENARIOS,
  GUIDE_META,
  LOCAL_BODY_VARIATIONS,
  PORTABILITY_MODE_META,
  STATE_PROFILES,
} from './catalog.js';
import { resolveJurisdictionPlan } from './engine.js';
import {
  DEFAULT_REFERENCE_DATE,
  DISPUTE_SCENARIO_IDS,
  LOCAL_BODY_TYPES,
  PORTABILITY_MODES,
  isValidIsoDate,
} from './schema.js';
import {
  clearAssistantState,
  getDefaultAssistantState,
  loadAssistantState,
  saveAssistantState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import {
  CorrectionReportPanel,
  DocumentPrepPanel,
  EscalationAndDraftPanel,
  GlossaryPanel,
  JurisdictionGuidePanel,
  ProcessAndStatusPanel,
  SourcesDirectoryPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'checklist',
  'process',
  'escalate',
  'sources',
  'correction',
  'glossary',
];

export default function PdsPortabilityDisputeAssistant({
  initialViewState = 'ready',
  initialTab = 'route',
}) {
  const saved = useMemo(() => loadAssistantState(), []);

  const [lang, setLang] = useState('en');
  const [plainMode, setPlainMode] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'route'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [consentToLocalSave, setConsentToLocalSave] = useState(saved.consentToLocalSave);
  const [homeStateId, setHomeStateId] = useState(saved.homeStateId);
  const [destinationStateId, setDestinationStateId] = useState(saved.destinationStateId);
  const [portabilityMode, setPortabilityMode] = useState(saved.portabilityMode);
  const [localBodyType, setLocalBodyType] = useState(saved.localBodyType);
  const [scenarioId, setScenarioId] = useState(saved.scenarioId);
  const [incidentDate, setIncidentDate] = useState(saved.incidentDate);
  const [referenceDate, setReferenceDate] = useState(saved.referenceDate || DEFAULT_REFERENCE_DATE);
  const [checkedDocIds, setCheckedDocIds] = useState(saved.checkedDocIds);
  const [draftNote, setDraftNote] = useState(saved.draftNote);
  const [followUps, setFollowUps] = useState(saved.followUps);
  const [storageFeedback, setStorageFeedback] = useState('');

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
    saveAssistantState({
      consentToLocalSave,
      homeStateId,
      destinationStateId,
      portabilityMode,
      localBodyType,
      scenarioId,
      incidentDate,
      checkedDocIds,
      draftNote,
      followUps,
      referenceDate: effectiveRefDate,
    });
  }, [
    consentToLocalSave,
    homeStateId,
    destinationStateId,
    portabilityMode,
    localBodyType,
    scenarioId,
    incidentDate,
    checkedDocIds,
    draftNote,
    followUps,
    effectiveRefDate,
  ]);

  const routingResult = useMemo(
    () =>
      resolveJurisdictionPlan({
        homeStateId,
        destinationStateId,
        portabilityMode,
        localBodyType,
        scenarioId,
        incidentDate,
        referenceDate: effectiveRefDate,
      }),
    [
      homeStateId,
      destinationStateId,
      portabilityMode,
      localBodyType,
      scenarioId,
      incidentDate,
      effectiveRefDate,
    ]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleToggleDoc = (docId) => {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleAddFollowUp = (entry) => {
    setFollowUps((prev) => [entry, ...prev]);
  };

  const handleDeleteFollowUp = (id) => {
    setFollowUps((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearSavedData = () => {
    clearAssistantState();
    const defaults = getDefaultAssistantState();
    setConsentToLocalSave(false);
    setHomeStateId(defaults.homeStateId);
    setDestinationStateId(defaults.destinationStateId);
    setPortabilityMode(defaults.portabilityMode);
    setLocalBodyType(defaults.localBodyType);
    setScenarioId(defaults.scenarioId);
    setIncidentDate('');
    setReferenceDate(DEFAULT_REFERENCE_DATE);
    setCheckedDocIds([]);
    setDraftNote('');
    setFollowUps([]);
    setStorageFeedback('All locally saved draft data was cleared and opt-in storage disabled.');
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setViewState('ready');
  };

  return (
    <div className={`pds-assistant ${lowBandwidth ? 'pds-assistant--low-bw' : ''}`}>
      <a href="#pds-main-content" className="pds-skip-link">
        {copy.skipLink}
      </a>

      <div className="pds-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={`Rule v${GUIDE_META.ruleVersion}`}
          badgeType="neutral"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'PDS Portability & Ration Dispute Assistant' },
          ]}
          title={plainMode ? copy.plainTitle : copy.title}
          subtitle={copy.subtitle}
        />

        <div className="pds-callout pds-callout--scope" role="note" aria-label="Service scope disclaimer">
          <strong>{copy.scopeBannerTitle}:</strong> {copy.scopeBannerBody}
        </div>

        {isOffline && (
          <div className="pds-callout pds-callout--warning" role="status" aria-live="polite">
            <strong>{copy.offlineBannerTitle}:</strong> {copy.offlineBannerBody}
          </div>
        )}

        <div className="pds-toolbar" role="region" aria-label="Display and privacy controls">
          <div className="pds-toolbar-group">
            <label htmlFor="pds-lang-select" className="pds-inline-label">
              {copy.controls.languageLabel}
            </label>
            <select
              id="pds-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>

          <label className="pds-toggle">
            <input
              type="checkbox"
              checked={plainMode}
              onChange={(e) => setPlainMode(e.target.checked)}
            />
            <span>{copy.controls.plainMode}</span>
          </label>

          <label className="pds-toggle">
            <input
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            <span>{copy.controls.lowBandwidth}</span>
          </label>

          <label className="pds-toggle">
            <input
              type="checkbox"
              checked={consentToLocalSave}
              onChange={(e) => {
                setConsentToLocalSave(e.target.checked);
                setStorageFeedback(
                  e.target.checked
                    ? 'Opt-in device-only storage enabled. Sensitive identifiers are always redacted.'
                    : 'Device storage disabled. Previously saved data removed.'
                );
              }}
            />
            <span>{copy.controls.consentSave}</span>
          </label>

          <button
            type="button"
            className="pds-btn pds-btn--secondary"
            onClick={handleClearSavedData}
          >
            {copy.controls.clearDeviceData}
          </button>
        </div>

        <p className="pds-privacy-line">
          <span className="pds-tag pds-tag--private">{copy.privacyBadge}</span>
          {storageFeedback && (
            <span className="pds-status-inline" role="status" aria-live="polite">
              {' '}{storageFeedback}
            </span>
          )}
        </p>

        {copy.sourceFallbackNote && (
          <p className="pds-muted" role="note">{copy.sourceFallbackNote}</p>
        )}

        <main id="pds-main-content">
          {viewState === 'loading' && (
            <LoadingState
              title="Loading PDS portability guide"
              message="Preparing bundled jurisdiction rules and source freshness metadata..."
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title="Unable to display workflow"
              message="A local view error occurred while preparing the guidance module. All data remains offline on your device."
              errorCode="PDS_VIEW_ERROR"
              retryCount={retryCount}
              onRetry={handleRetry}
              fallbackContent={
                <p className="pds-muted">
                  You can still verify national guidance directly at{' '}
                  <a href="https://nfsa.gov.in/" target="_blank" rel="noopener noreferrer">
                    https://nfsa.gov.in/
                  </a>
                  .
                </p>
              }
            />
          )}

          {viewState === 'ready' && (
            <>
              <section className="pds-card pds-intake" aria-labelledby="pds-intake-heading">
                <h2 id="pds-intake-heading" className="pds-h2">
                  Guided Questions (No Personal IDs Required)
                </h2>
                <div className="pds-form-grid">
                  <div className="pds-field">
                    <label htmlFor="pds-portability-mode">Where are you trying to collect ration?</label>
                    <select
                      id="pds-portability-mode"
                      value={portabilityMode}
                      onChange={(e) => setPortabilityMode(e.target.value)}
                    >
                      {PORTABILITY_MODES.map((m) => (
                        <option key={m} value={m}>{PORTABILITY_MODE_META[m].label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="pds-field">
                    <label htmlFor="pds-home-state">Home State / UT (issued the ration card)</label>
                    <select
                      id="pds-home-state"
                      value={homeStateId}
                      onChange={(e) => setHomeStateId(e.target.value)}
                      aria-invalid={Boolean(routingResult.fieldErrors.homeStateId)}
                    >
                      {STATE_PROFILES.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                    {routingResult.fieldErrors.homeStateId && (
                      <span className="pds-field-error" role="alert">
                        {routingResult.fieldErrors.homeStateId}
                      </span>
                    )}
                  </div>

                  {portabilityMode === 'inter_state' && (
                    <div className="pds-field">
                      <label htmlFor="pds-dest-state">Destination State / UT (Fair Price Shop location)</label>
                      <select
                        id="pds-dest-state"
                        value={destinationStateId}
                        onChange={(e) => setDestinationStateId(e.target.value)}
                        aria-invalid={Boolean(routingResult.fieldErrors.destinationStateId)}
                        aria-describedby={
                          routingResult.fieldErrors.destinationStateId ? 'pds-dest-err' : undefined
                        }
                      >
                        {STATE_PROFILES.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                      {routingResult.fieldErrors.destinationStateId && (
                        <span id="pds-dest-err" className="pds-field-error" role="alert">
                          {routingResult.fieldErrors.destinationStateId}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="pds-field">
                    <label htmlFor="pds-local-body">Local area type (for local-body variation)</label>
                    <select
                      id="pds-local-body"
                      value={localBodyType}
                      onChange={(e) => setLocalBodyType(e.target.value)}
                    >
                      {LOCAL_BODY_TYPES.map((t) => (
                        <option key={t} value={t}>{LOCAL_BODY_VARIATIONS[t].label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="pds-field">
                    <label htmlFor="pds-scenario">What problem occurred?</label>
                    <select
                      id="pds-scenario"
                      value={scenarioId}
                      onChange={(e) => setScenarioId(e.target.value)}
                    >
                      {DISPUTE_SCENARIO_IDS.map((id) => {
                        const sc = DISPUTE_SCENARIOS.find((s) => s.id === id);
                        return (
                          <option key={id} value={id}>
                            {plainMode ? sc.plainTitle : sc.title}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="pds-field">
                    <label htmlFor="pds-incident-date">Visit / incident date (optional)</label>
                    <input
                      id="pds-incident-date"
                      type="text"
                      inputMode="numeric"
                      placeholder="YYYY-MM-DD"
                      value={incidentDate}
                      onChange={(e) => setIncidentDate(e.target.value)}
                      aria-invalid={Boolean(routingResult.fieldErrors.incidentDate)}
                      aria-describedby={routingResult.fieldErrors.incidentDate ? 'pds-inc-err' : undefined}
                    />
                    {routingResult.fieldErrors.incidentDate && (
                      <span id="pds-inc-err" className="pds-field-error" role="alert">
                        {routingResult.fieldErrors.incidentDate}
                      </span>
                    )}
                  </div>

                  <div className="pds-field">
                    <label htmlFor="pds-ref-date">Freshness check date</label>
                    <input
                      id="pds-ref-date"
                      type="date"
                      value={referenceDate}
                      onChange={(e) => setReferenceDate(e.target.value)}
                    />
                  </div>
                </div>
              </section>

              <div
                className="pds-tablist"
                role="tablist"
                aria-label="PDS portability and entitlement dispute assistant sections"
              >
                {TAB_KEYS.map((key, index) => {
                  const isSelected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      id={`pds-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      aria-controls={`pds-panel-${key}`}
                      tabIndex={isSelected ? 0 : -1}
                      className={`pds-tab ${isSelected ? 'pds-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`pds-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`pds-tab-${activeTab}`}
                className="pds-tabpanel"
              >
                {activeTab === 'route' && (
                  <JurisdictionGuidePanel
                    plan={routingResult.plan}
                    plainMode={plainMode}
                    lowBandwidth={lowBandwidth}
                  />
                )}
                {activeTab === 'checklist' && (
                  <DocumentPrepPanel
                    plan={routingResult.plan}
                    checkedDocIds={checkedDocIds}
                    onToggleDoc={handleToggleDoc}
                  />
                )}
                {activeTab === 'process' && (
                  <ProcessAndStatusPanel
                    followUps={followUps}
                    onAddFollowUp={handleAddFollowUp}
                    onDeleteFollowUp={handleDeleteFollowUp}
                    referenceDate={effectiveRefDate}
                    recommendedStageId={routingResult.plan?.recommendedStage?.id || 'prepared_locally'}
                  />
                )}
                {activeTab === 'escalate' && (
                  <EscalationAndDraftPanel
                    plan={routingResult.plan}
                    checkedDocIds={checkedDocIds}
                    draftNote={draftNote}
                    onChangeDraftNote={setDraftNote}
                    referenceDate={effectiveRefDate}
                  />
                )}
                {activeTab === 'sources' && (
                  <SourcesDirectoryPanel referenceDate={effectiveRefDate} />
                )}
                {activeTab === 'correction' && <CorrectionReportPanel />}
                {activeTab === 'glossary' && <GlossaryPanel lang={lang} />}
              </div>
            </>
          )}
        </main>

        <footer className="pds-footer">
          <p>
            Last catalog review: <strong>{GUIDE_META.lastReviewedDate}</strong> · Cadence:{' '}
            {GUIDE_META.reviewCadenceLabel}. Not a government service, legal determination, or
            emergency dispatch system.
          </p>
        </footer>
      </div>
    </div>
  );
}
