/**
 * @file AirPollutionIndustrialEmissionGuide.jsx
 * @description State-aware, accessible, responsive workflow for reporting
 * industrial air emissions, identifying regulator jurisdiction, interpreting
 * public monitoring data and its limitations, and tracking complaint outcomes
 * (#7316). Independent informational platform — never submits complaints or
 * implies government affiliation.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EMISSION_CATEGORY_META,
  FACILITY_SCALE_META,
  GUIDE_META,
  STATE_PROFILES,
} from './catalog.js';
import { resolveRegulatorRoute } from './engine.js';
import {
  CorrectionReportPanel,
  EscalationPanel,
  EvidenceChecklistAndDraftPanel,
  FollowUpLogPanel,
  GlossaryPanel,
  MonitoringInterpreterPanel,
  SourceLinkCard,
  SourcesDirectoryPanel,
} from './GuidePanels.jsx';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'monitoring',
  'checklist',
  'followup',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

export default function AirPollutionIndustrialEmissionGuide({
  initialViewState = 'ready',
  initialTab = 'route',
}) {
  const initialSaved = useMemo(() => loadGuideState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'route'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [stateId, setStateId] = useState(initialSaved.stateId);
  const [emissionCategory, setEmissionCategory] = useState(initialSaved.emissionCategory);
  const [facilityScale, setFacilityScale] = useState(initialSaved.facilityScale);
  const [inNcrZone, setInNcrZone] = useState(initialSaved.inNcrZone);
  const [hasAcuteSymptoms, setHasAcuteSymptoms] = useState(initialSaved.hasAcuteSymptoms);
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(initialSaved.checkedChecklistIds);
  const [followUpEntries, setFollowUpEntries] = useState(initialSaved.followUpEntries);

  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    saveGuideState({
      stateId,
      emissionCategory,
      facilityScale,
      inNcrZone,
      hasAcuteSymptoms,
      checkedChecklistIds,
      followUpEntries,
    });
  }, [
    stateId,
    emissionCategory,
    facilityScale,
    inNcrZone,
    hasAcuteSymptoms,
    checkedChecklistIds,
    followUpEntries,
  ]);

  const route = useMemo(
    () =>
      resolveRegulatorRoute({
        stateId,
        emissionCategory,
        facilityScale,
        inNcrZone,
        hasAcuteSymptoms,
        referenceDate: effectiveRefDate,
      }),
    [stateId, emissionCategory, facilityScale, inNcrZone, hasAcuteSymptoms, effectiveRefDate]
  );

  const selectedState = STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES[0];

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleToggleChecklist(id) {
    setCheckedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleAddFollowUp(entry) {
    setFollowUpEntries((prev) => [entry, ...prev].slice(0, 50));
  }

  function handleUpdateStage(id, newStage) {
    setFollowUpEntries((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, stage: newStage, updatedAt: effectiveRefDate } : item
      )
    );
  }

  function handleRemoveEntry(id) {
    setFollowUpEntries((prev) => prev.filter((item) => item.id !== id));
  }

  function handleClearAllEntries() {
    setFollowUpEntries([]);
    clearGuideState();
  }

  function handleRetry() {
    setRetryCount((count) => count + 1);
    setViewState('ready');
  }

  return (
    <div className="aie-shell">
      <a href="#aie-main-workspace" className="aie-skip-link">
        {copy.skipLink}
      </a>

      <div className="aie-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={`Rule v${GUIDE_META.ruleVersion} · Last reviewed ${GUIDE_META.lastReviewedDate}`}
          badgeType="accent"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Air Pollution Industrial Emission Guide' },
          ]}
        >
          <div className="aie-header-controls">
            <div className="aie-control-inline">
              <label htmlFor="aie-lang-select">{copy.langLabel}</label>
              <select
                id="aie-lang-select"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="aie-control-inline">
              <label htmlFor="aie-ref-date">{copy.refDateLabel}</label>
              <input
                id="aie-ref-date"
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </div>
          </div>
        </StandardPageHeader>

        <aside className="aie-banner aie-banner--safeguard" aria-label="Independence and data safeguards">
          <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
        </aside>

        {isOffline && (
          <div className="aie-banner aie-banner--offline" role="status" aria-live="polite">
            {copy.offlineNotice}
          </div>
        )}

        {route.isEmergency && (
          <div className="aie-banner aie-banner--emergency" role="alert" aria-live="assertive">
            <strong>{copy.emergencyTitle}:</strong> {copy.emergencyBody}
          </div>
        )}

        <main id="aie-main-workspace" tabIndex={-1}>
          {viewState === 'loading' && (
            <LoadingState
              title={copy.states.loadingTitle}
              message={copy.states.loadingMessage}
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title={copy.states.errorTitle}
              message={copy.states.errorMessage}
              errorCode="AIE_LOCAL_STATE"
              onRetry={handleRetry}
              retryCount={retryCount}
              maxRetries={3}
            />
          )}

          {viewState === 'ready' && (
            <>
              <div
                className="aie-tablist"
                role="tablist"
                aria-label="Industrial emission guide sections"
              >
                {TAB_KEYS.map((key, index) => {
                  const isActive = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      id={`aie-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`aie-panel-${key}`}
                      tabIndex={isActive ? 0 : -1}
                      className={`aie-tab${isActive ? ' aie-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              {activeTab === 'route' && (
                <div
                  id="aie-panel-route"
                  role="tabpanel"
                  aria-labelledby="aie-tab-route"
                  className="aie-panel"
                >
                  <h2>State-Aware Regulator Jurisdiction Finder</h2>
                  <p className="aie-muted">
                    Select your state/UT, emission type, and industrial scale to see which statutory
                    authority handles inspections, applicable law, data freshness, and next steps.
                  </p>

                  <div className="aie-form-grid">
                    <div className="aie-field">
                      <label htmlFor="aie-route-state">State / Union Territory</label>
                      <select
                        id="aie-route-state"
                        value={stateId}
                        onChange={(e) => setStateId(e.target.value)}
                      >
                        {STATE_PROFILES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name} ({st.boardCode})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="aie-field">
                      <label htmlFor="aie-route-cat">Emission / issue type</label>
                      <select
                        id="aie-route-cat"
                        value={emissionCategory}
                        onChange={(e) => setEmissionCategory(e.target.value)}
                      >
                        {EMISSION_CATEGORY_META.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="aie-field">
                      <label htmlFor="aie-route-scale">Industrial category / scale</label>
                      <select
                        id="aie-route-scale"
                        value={facilityScale}
                        onChange={(e) => setFacilityScale(e.target.value)}
                      >
                        {FACILITY_SCALE_META.map((scale) => (
                          <option key={scale.id} value={scale.id}>
                            {scale.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="aie-grid">
                    {selectedState.ncrEligible && (
                      <label className="aie-checkbox-row" htmlFor="aie-route-ncr">
                        <input
                          id="aie-route-ncr"
                          type="checkbox"
                          checked={Boolean(selectedState.alwaysNcr || inNcrZone)}
                          disabled={Boolean(selectedState.alwaysNcr)}
                          onChange={(e) => setInNcrZone(e.target.checked)}
                        />
                        <span>
                          {selectedState.alwaysNcr
                            ? 'NCR / CAQM jurisdiction always applies in NCT Delhi.'
                            : 'District lies inside NCR / adjoining CAQM area (enables GRAP guidance).'}
                        </span>
                      </label>
                    )}

                    <label className="aie-checkbox-row" htmlFor="aie-route-acute">
                      <input
                        id="aie-route-acute"
                        type="checkbox"
                        checked={hasAcuteSymptoms}
                        onChange={(e) => setHasAcuteSymptoms(e.target.checked)}
                      />
                      <span>Acute breathing/eye irritation or suspected toxic gas leak right now</span>
                    </label>
                  </div>

                  <article className="aie-card" aria-live="polite">
                    <div className="aie-card-header">
                      <h3>Recommended Routing Summary</h3>
                      <span className={`aie-badge aie-badge--${route.dataFreshnessStatus}`}>
                        Source status: {route.dataFreshnessStatus}
                      </span>
                    </div>
                    <dl className="aie-dl">
                      <div>
                        <dt>Primary Authority</dt>
                        <dd>{route.primaryAuthority}</dd>
                      </div>
                      <div>
                        <dt>Secondary / Escalation</dt>
                        <dd>{route.secondaryAuthority}</dd>
                      </div>
                      <div>
                        <dt>Applicable Law</dt>
                        <dd>{route.relevantLaw}</dd>
                      </div>
                      <div>
                        <dt>Jurisdiction Last Verified</dt>
                        <dd>{route.lastVerifiedDate || 'Pending / Not recorded'}</dd>
                      </div>
                      <div>
                        <dt>Fees &amp; SLA</dt>
                        <dd>{route.feeAndSlaNote}</dd>
                      </div>
                      <div>
                        <dt>Estate / Local Body Note</dt>
                        <dd>{route.estateAuthorityNote}</dd>
                      </div>
                    </dl>

                    {route.routingNotes.length > 0 && (
                      <>
                        <h3>Jurisdiction notes &amp; caveats</h3>
                        <ul className="aie-list">
                          {route.routingNotes.map((note) => (
                            <li key={note}>{note}</li>
                          ))}
                        </ul>
                      </>
                    )}

                    <h3>Clear next steps</h3>
                    <ol className="aie-list">
                      {route.nextSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  </article>

                  <h3>Linked Official Sources for This Route</h3>
                  <div className="aie-grid">
                    {route.linkedSources.map((src) => (
                      <SourceLinkCard key={src.id} source={src} isOffline={isOffline} />
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'monitoring' && (
                <div
                  id="aie-panel-monitoring"
                  role="tabpanel"
                  aria-labelledby="aie-tab-monitoring"
                >
                  <MonitoringInterpreterPanel />
                </div>
              )}

              {activeTab === 'checklist' && (
                <div
                  id="aie-panel-checklist"
                  role="tabpanel"
                  aria-labelledby="aie-tab-checklist"
                >
                  <EvidenceChecklistAndDraftPanel
                    route={route}
                    checkedChecklistIds={checkedChecklistIds}
                    onToggleChecklist={handleToggleChecklist}
                    referenceDate={effectiveRefDate}
                  />
                </div>
              )}

              {activeTab === 'followup' && (
                <div
                  id="aie-panel-followup"
                  role="tabpanel"
                  aria-labelledby="aie-tab-followup"
                >
                  <FollowUpLogPanel
                    entries={followUpEntries}
                    onAddEntry={handleAddFollowUp}
                    onUpdateStage={handleUpdateStage}
                    onRemoveEntry={handleRemoveEntry}
                    onClearAll={handleClearAllEntries}
                    stateId={stateId}
                    emissionCategory={emissionCategory}
                    facilityScale={facilityScale}
                    inNcrZone={route.isNcrActive}
                    referenceDate={effectiveRefDate}
                    copy={copy}
                  />
                </div>
              )}

              {activeTab === 'escalation' && (
                <div
                  id="aie-panel-escalation"
                  role="tabpanel"
                  aria-labelledby="aie-tab-escalation"
                >
                  <EscalationPanel referenceDate={effectiveRefDate} />
                </div>
              )}

              {activeTab === 'sources' && (
                <div
                  id="aie-panel-sources"
                  role="tabpanel"
                  aria-labelledby="aie-tab-sources"
                >
                  <SourcesDirectoryPanel
                    referenceDate={effectiveRefDate}
                    isOffline={isOffline}
                  />
                </div>
              )}

              {activeTab === 'correction' && (
                <div
                  id="aie-panel-correction"
                  role="tabpanel"
                  aria-labelledby="aie-tab-correction"
                >
                  <CorrectionReportPanel referenceDate={effectiveRefDate} />
                </div>
              )}

              {activeTab === 'glossary' && (
                <div
                  id="aie-panel-glossary"
                  role="tabpanel"
                  aria-labelledby="aie-tab-glossary"
                >
                  <GlossaryPanel referenceDate={effectiveRefDate} />
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
