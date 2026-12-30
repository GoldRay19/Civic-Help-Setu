/**
 * @file PdsPortabilityDisputeAssistant6914.jsx
 * @description Responsive, keyboard- and screen-reader-accessible civic workflow
 * for Public Distribution System Portability and Ration Entitlement Dispute
 * Assistant (#6914).
 *
 * Independent informational and navigation aid only — never implies delivery,
 * approval, legal determination, emergency dispatch, or live government checks.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CorrectionReportPanel,
  DocumentsAndEntitlementPanel,
  EscalationAndDraftPanel,
  GlossaryPanel,
  JurisdictionRoutingPanel,
  ProcessAndFollowUpPanel,
  SourceMetadataCard,
  SourcesDirectoryPanel,
} from './AssistantPanels.jsx';
import {
  DISPUTE_SCENARIOS,
  GUIDE_META,
  LOCAL_BODY_VARIATIONS,
  PORTABILITY_MODE_META,
  STATE_PROFILES,
  getSourceById,
} from './catalog.js';
import { evaluateSourceFreshness, resolveJurisdictionPlan } from './engine.js';
import {
  DEFAULT_REFERENCE_DATE,
  LOCAL_BODY_TYPES,
  PORTABILITY_MODES,
  isValidIsoDate,
  validateWorkflowInput,
} from './schema.js';
import {
  clearAssistantState,
  getDefaultAssistantState,
  loadAssistantState,
  saveAssistantState,
} from './storage.js';
import './workspace.css';

const TABS = [
  { key: 'route', label: '1. Routing' },
  { key: 'docs', label: '2. Documents' },
  { key: 'process', label: '3. Process & Log' },
  { key: 'escalate', label: '4. Escalation & Draft' },
  { key: 'sources', label: '5. Sources' },
  { key: 'correction', label: '6. Report Gap' },
  { key: 'glossary', label: '7. Glossary' },
];

export default function PdsPortabilityDisputeAssistant6914({
  initialViewState = 'ready',
  initialTab = 'route',
}) {
  const saved = useMemo(() => loadAssistantState(), []);

  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.key === initialTab) ? initialTab : 'route'
  );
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
  const [referenceDate, setReferenceDate] = useState(
    saved.referenceDate || DEFAULT_REFERENCE_DATE
  );
  const [checkedDocIds, setCheckedDocIds] = useState(saved.checkedDocIds);
  const [draftNote, setDraftNote] = useState(saved.draftNote);
  const [followUps, setFollowUps] = useState(saved.followUps);
  const [storageFeedback, setStorageFeedback] = useState('');

  const tabRefs = useRef([]);
  const effectiveRefDate = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;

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
    const res = saveAssistantState({
      consentToLocalSave,
      homeStateId,
      destinationStateId,
      portabilityMode,
      localBodyType,
      scenarioId,
      incidentDate,
      referenceDate: effectiveRefDate,
      checkedDocIds,
      draftNote,
      followUps,
    });
    if (consentToLocalSave) {
      setStorageFeedback(
        res.saved
          ? 'Opt-in local save active (redacted fields only).'
          : `Local save paused: ${res.reason}.`
      );
    }
  }, [
    consentToLocalSave,
    homeStateId,
    destinationStateId,
    portabilityMode,
    localBodyType,
    scenarioId,
    incidentDate,
    effectiveRefDate,
    checkedDocIds,
    draftNote,
    followUps,
  ]);

  const validStateIds = useMemo(() => STATE_PROFILES.map((s) => s.id), []);
  const workflowValidation = useMemo(
    () =>
      validateWorkflowInput(
        {
          homeStateId,
          destinationStateId,
          portabilityMode,
          localBodyType,
          scenarioId,
          incidentDate,
          referenceDate,
        },
        validStateIds
      ),
    [
      homeStateId,
      destinationStateId,
      portabilityMode,
      localBodyType,
      scenarioId,
      incidentDate,
      referenceDate,
      validStateIds,
    ]
  );

  const plan = useMemo(
    () =>
      resolveJurisdictionPlan({
        homeStateId,
        destinationStateId,
        portabilityMode,
        localBodyType,
        scenarioId,
        referenceDate: effectiveRefDate,
      }),
    [homeStateId, destinationStateId, portabilityMode, localBodyType, scenarioId, effectiveRefDate]
  );

  const centralFreshness = useMemo(
    () => evaluateSourceFreshness(getSourceById('src-nfsa-portal'), effectiveRefDate),
    [effectiveRefDate]
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== -1) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleToggleDoc(docId) {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  }

  function handleClearAll() {
    clearAssistantState();
    const defaults = getDefaultAssistantState();
    setConsentToLocalSave(false);
    setHomeStateId(defaults.homeStateId);
    setDestinationStateId(defaults.destinationStateId);
    setPortabilityMode(defaults.portabilityMode);
    setLocalBodyType(defaults.localBodyType);
    setScenarioId(defaults.scenarioId);
    setIncidentDate(defaults.incidentDate);
    setReferenceDate(defaults.referenceDate);
    setCheckedDocIds([]);
    setDraftNote('');
    setFollowUps([]);
    setStorageFeedback('All local browser data cleared and reset to defaults.');
  }

  function handleRetry() {
    setRetryCount((prev) => prev + 1);
    setViewState('ready');
  }

  return (
    <div className="pds6914-page">
      <a href="#pds6914-main" className="pds6914-skip-link">
        Skip to PDS dispute assistant workspace
      </a>

      <StandardPageHeader
        eyebrow="Civic Navigation Guide · Issue #6914"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'PDS Portability & Dispute Assistant' },
        ]}
        title="Public Distribution System Portability & Ration Entitlement Dispute Assistant"
        subtitle="Jurisdiction-aware guide for ONORC ration portability, entitlement safeguards, document prep, and safe grievance escalation."
        badgeText={`Rule catalog ${GUIDE_META.ruleVersion} · Reviewed ${GUIDE_META.lastReviewedDate}`}
        badgeType="warning"
        align="left"
      />

      <main id="pds6914-main">
        <div className="pds6914-banner pds6914-banner--scope" role="note">
          <p><strong>Scope notice:</strong> {GUIDE_META.scopeNotice}</p>
        </div>

        <div className="pds6914-banner pds6914-banner--privacy" role="note">
          <p><strong>Privacy minimization:</strong> {GUIDE_META.privacyNotice}</p>
          <div className="pds6914-checkbox-row pds6914-no-print">
            <input
              id="pds6914-consent-save"
              type="checkbox"
              checked={consentToLocalSave}
              onChange={(e) => {
                const next = e.target.checked;
                setConsentToLocalSave(next);
                if (!next) {
                  clearAssistantState();
                  setStorageFeedback('Local saving disabled and stored copy removed.');
                }
              }}
            />
            <label htmlFor="pds6914-consent-save">
              Opt in to save redacted progress on this device only (off by default)
            </label>
          </div>
          {storageFeedback && (
            <p role="status" aria-live="polite"><small>{storageFeedback}</small></p>
          )}
        </div>

        {isOffline && (
          <div className="pds6914-banner pds6914-banner--offline" role="alert">
            <p>
              <strong>Offline mode:</strong> Built-in guidance, routing, redaction, and checklists
              continue to work offline. Official government links require internet access to verify
              latest updates.
            </p>
          </div>
        )}

        {viewState === 'loading' && (
          <LoadingState
            title="Loading PDS reference catalog"
            message="Preparing versioned central, state, district, and local-body guidance..."
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to display reference workspace"
            errorCode="PDS_VIEW_ERROR"
            message="A temporary display error interrupted the workspace. Retry to reload offline-ready static rules."
            retryCount={retryCount}
            onRetry={handleRetry}
            fallbackContent={
              <SourceMetadataCard source={centralFreshness} />
            }
          />
        )}

        {viewState === 'ready' && (
          <>
            <div className="pds6914-status-bar">
              <span>
                <strong>Sources needing caution in current view:</strong> {plan.cautionCount}
              </span>
              <div className="pds6914-btn-row pds6914-no-print" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  className="pds6914-btn pds6914-btn--secondary"
                  onClick={handleClearAll}
                >
                  Clear saved data &amp; reset
                </button>
              </div>
            </div>

            <section className="pds6914-panel" aria-labelledby="pds6914-inputs-heading">
              <h2 id="pds6914-inputs-heading">Guided Decision Inputs</h2>
              <div className="pds6914-controls-grid">
                <div className="pds6914-field">
                  <label htmlFor="pds6914-portability">Portability mode</label>
                  <select
                    id="pds6914-portability"
                    className="pds6914-select"
                    value={portabilityMode}
                    onChange={(e) => setPortabilityMode(e.target.value)}
                  >
                    {PORTABILITY_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {PORTABILITY_MODE_META[mode].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pds6914-field">
                  <label htmlFor="pds6914-scenario">Dispute or service issue</label>
                  <select
                    id="pds6914-scenario"
                    className="pds6914-select"
                    value={scenarioId}
                    onChange={(e) => setScenarioId(e.target.value)}
                  >
                    {DISPUTE_SCENARIOS.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pds6914-field">
                  <label htmlFor="pds6914-home-state">Home State / UT (where card is registered)</label>
                  <select
                    id="pds6914-home-state"
                    className="pds6914-select"
                    value={homeStateId}
                    onChange={(e) => setHomeStateId(e.target.value)}
                  >
                    {STATE_PROFILES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>

                {portabilityMode === 'inter_state' && (
                  <div className="pds6914-field">
                    <label htmlFor="pds6914-dest-state">
                      Destination State / UT (where attempting to lift grain)
                    </label>
                    <select
                      id="pds6914-dest-state"
                      className="pds6914-select"
                      value={destinationStateId}
                      onChange={(e) => setDestinationStateId(e.target.value)}
                    >
                      {STATE_PROFILES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="pds6914-field">
                  <label htmlFor="pds6914-local-body">Local body area type</label>
                  <select
                    id="pds6914-local-body"
                    className="pds6914-select"
                    value={localBodyType}
                    onChange={(e) => setLocalBodyType(e.target.value)}
                  >
                    {LOCAL_BODY_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {LOCAL_BODY_VARIATIONS[type].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pds6914-field">
                  <label htmlFor="pds6914-incident-date">
                    Incident date (optional, YYYY-MM-DD)
                  </label>
                  <input
                    id="pds6914-incident-date"
                    type="text"
                    className="pds6914-input"
                    placeholder="2026-12-28"
                    value={incidentDate}
                    onChange={(e) => setIncidentDate(e.target.value)}
                  />
                </div>

                <div className="pds6914-field">
                  <label htmlFor="pds6914-ref-date">
                    Freshness check date (YYYY-MM-DD)
                  </label>
                  <input
                    id="pds6914-ref-date"
                    type="text"
                    className="pds6914-input"
                    value={referenceDate}
                    onChange={(e) => setReferenceDate(e.target.value)}
                  />
                </div>
              </div>

              {!workflowValidation.valid && (
                <ul className="pds6914-error-list" role="alert">
                  {workflowValidation.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              )}
            </section>

            <div
              className="pds6914-tablist pds6914-no-print"
              role="tablist"
              aria-label="PDS assistant workflow sections"
            >
              {TABS.map((tab, index) => (
                <button
                  key={tab.key}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`pds6914-tab-${tab.key}`}
                  aria-selected={activeTab === tab.key}
                  aria-controls={`pds6914-panel-${tab.key}`}
                  tabIndex={activeTab === tab.key ? 0 : -1}
                  className="pds6914-tab"
                  onClick={() => setActiveTab(tab.key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              role="tabpanel"
              id={`pds6914-panel-${activeTab}`}
              aria-labelledby={`pds6914-tab-${activeTab}`}
            >
              {activeTab === 'route' && <JurisdictionRoutingPanel plan={plan} />}
              {activeTab === 'docs' && (
                <DocumentsAndEntitlementPanel
                  plan={plan}
                  checkedDocIds={checkedDocIds}
                  onToggleDoc={handleToggleDoc}
                />
              )}
              {activeTab === 'process' && (
                <ProcessAndFollowUpPanel
                  followUps={followUps}
                  onAddFollowUp={(entry) => setFollowUps((prev) => [entry, ...prev])}
                  onClearFollowUps={() => setFollowUps([])}
                  referenceDate={effectiveRefDate}
                />
              )}
              {activeTab === 'escalate' && (
                <EscalationAndDraftPanel
                  plan={plan}
                  incidentDate={incidentDate}
                  draftNote={draftNote}
                  onDraftNoteChange={setDraftNote}
                  referenceDate={effectiveRefDate}
                />
              )}
              {activeTab === 'sources' && (
                <SourcesDirectoryPanel referenceDate={effectiveRefDate} />
              )}
              {activeTab === 'correction' && (
                <CorrectionReportPanel referenceDate={effectiveRefDate} />
              )}
              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
