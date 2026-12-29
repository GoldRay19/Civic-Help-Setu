/**
 * @file PropertyRegistrationNavigator.jsx
 * @description State-aware preparation workflow for property registration
 * appointments, indicative stamp duty reference calculations, identity and
 * witness requirements, and common document defect cures (#6454).
 *
 * Independent informational guide — does not submit applications, book SRO
 * slots, adjudicate stamp duty, or verify title/legal eligibility.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DEED_TYPE_META,
  LOCALITY_TIER_META,
  NAVIGATOR_META,
  SAMPLE_SCENARIOS,
  STATE_PROFILES,
} from './catalog.js';
import { resolveRegistrationJurisdiction } from './engine.js';
import {
  AppointmentPrepPanel,
  DocumentDefectPanel,
  IdentityWitnessPanel,
  SourceLinkCard,
  SourcesDirectoryPanel,
  StampDutyReferencePanel,
} from './NavigatorPanels.jsx';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import './workspace.css';

const TAB_DEFS = [
  { key: 'appointment', label: '1. Authority & Appointment' },
  { key: 'calculator', label: '2. Stamp Duty Reference' },
  { key: 'identity', label: '3. Identity & Witnesses' },
  { key: 'defects', label: '4. Document Defects' },
  { key: 'prep', label: '5. Private Prep Log' },
  { key: 'sources', label: '6. Official Sources' },
];

export default function PropertyRegistrationNavigator({
  initialViewState = 'ready',
  initialTab = 'appointment',
}) {
  const initialSaved = useMemo(() => loadNavigatorState(), []);
  const hasMutatedRef = useRef(false);

  const [activeTab, setActiveTab] = useState(
    TAB_DEFS.some((t) => t.key === initialTab) ? initialTab : 'appointment'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [stateId, setStateId] = useState(initialSaved.stateId);
  const [localityTier, setLocalityTier] = useState(initialSaved.localityTier);
  const [deedType, setDeedType] = useState(initialSaved.deedType);
  const [buyerProfile, setBuyerProfile] = useState(initialSaved.buyerProfile);
  const [declaredConsideration, setDeclaredConsideration] = useState(
    initialSaved.declaredConsideration
  );
  const [guidelineValue, setGuidelineValue] = useState(initialSaved.guidelineValue);
  const [usesPoa, setUsesPoa] = useState(initialSaved.usesPoa);
  const [checkedSteps, setCheckedSteps] = useState(initialSaved.checkedSteps);
  const [prepEntries, setPrepEntries] = useState(initialSaved.prepEntries);
  const [sampleMessage, setSampleMessage] = useState('');

  const tabRefs = useRef([]);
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
    if (!hasMutatedRef.current) return;
    saveNavigatorState({
      stateId,
      localityTier,
      deedType,
      buyerProfile,
      declaredConsideration,
      guidelineValue,
      usesPoa,
      checkedSteps,
      prepEntries,
    });
  }, [
    stateId,
    localityTier,
    deedType,
    buyerProfile,
    declaredConsideration,
    guidelineValue,
    usesPoa,
    checkedSteps,
    prepEntries,
  ]);

  const jurisdiction = useMemo(
    () =>
      resolveRegistrationJurisdiction({
        stateId,
        localityTier,
        deedType,
        referenceDate: effectiveRefDate,
      }),
    [stateId, localityTier, deedType, effectiveRefDate]
  );

  function markInteracted(setter) {
    return (value) => {
      hasMutatedRef.current = true;
      setter(value);
    };
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_DEFS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_DEFS.length) % TAB_DEFS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_DEFS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    setActiveTab(TAB_DEFS[nextIndex].key);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleToggleStep(stepId) {
    hasMutatedRef.current = true;
    setCheckedSteps((prev) =>
      prev.includes(stepId) ? prev.filter((item) => item !== stepId) : [...prev, stepId]
    );
  }

  function handleAddPrepEntry(entry) {
    hasMutatedRef.current = true;
    setPrepEntries((prev) => [entry, ...prev].slice(0, 40));
  }

  function handleRemovePrepEntry(id) {
    hasMutatedRef.current = true;
    setPrepEntries((prev) => prev.filter((item) => item.id !== id));
  }

  function handleClearPrepEntries() {
    hasMutatedRef.current = true;
    setPrepEntries([]);
    clearNavigatorState();
  }

  function handleLoadSample(scenario) {
    hasMutatedRef.current = true;
    setStateId(scenario.stateId);
    setLocalityTier(scenario.localityTier);
    setDeedType(scenario.deedType);
    setBuyerProfile(scenario.buyerProfile);
    setDeclaredConsideration(scenario.declaredConsideration);
    setGuidelineValue(scenario.guidelineValue);
    setUsesPoa(Boolean(scenario.usesPoa));
    setSampleMessage(`Loaded synthetic non-PII preset: ${scenario.label}.`);
  }

  function handleRetry() {
    setRetryCount((c) => c + 1);
    setViewState('ready');
  }

  return (
    <div className="prn-shell" data-testid="property-registration-navigator">
      <a href="#prn-main-workspace" className="prn-skip-link">
        Skip to property registration navigator
      </a>

      <div className="prn-container">
        <StandardPageHeader
          eyebrow="Civic Help Setu · Property Registration Preparation"
          title="Property Registration Appointment, Stamp Duty Reference & Document Defect Navigator"
          subtitle="Identify the jurisdictional registration authority, preview indicative stamp duty estimates alongside official portals, verify identity and witness rules, and cure common deed objections before visiting the Sub-Registrar Office."
          badgeText={`Rule v${NAVIGATOR_META.ruleVersion} · Last reviewed ${NAVIGATOR_META.lastReviewedDate}`}
          badgeType="accent"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Property Registration Navigator' },
          ]}
        >
          <div className="prn-header-controls">
            <div className="prn-control-inline">
              <label htmlFor="prn-ref-date">Source freshness check date</label>
              <input
                id="prn-ref-date"
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </div>
          </div>
        </StandardPageHeader>

        <aside
          className="prn-banner prn-banner--safeguard"
          aria-label="Independence and non-submission disclosure"
        >
          <strong>Independent Preparation Tool — Not a Government Portal:</strong> Civic Help Setu
          does <strong>not</strong> book Sub-Registrar Office appointments, adjudicate official stamp
          duty, verify property title/encumbrances, or submit registration filings. All calculator
          outputs are illustrative estimates only; confirm live rates, exemptions, and slot
          availability directly on the linked official State IGR / NGDRS portal.
        </aside>

        {isOffline && (
          <div className="prn-banner prn-banner--offline" role="status" aria-live="polite">
            Offline mode detected: checklists and your local preparation log remain usable on this
            device, while external government portals require internet access.
          </div>
        )}

        <section className="prn-sample-bar" aria-label="Synthetic sample presets">
          <span className="prn-sample-label">Try synthetic non-PII presets:</span>
          <div className="prn-actions">
            {SAMPLE_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className="prn-btn prn-btn--subtle"
                onClick={() => handleLoadSample(sc)}
              >
                {sc.label}
              </button>
            ))}
          </div>
          {sampleMessage && (
            <p className="prn-muted" role="status" aria-live="polite">
              {sampleMessage}
            </p>
          )}
        </section>

        <main id="prn-main-workspace" tabIndex={-1}>
          {viewState === 'loading' && (
            <LoadingState
              title="Loading registration rules and portals"
              message="Preparing state profiles, stamp duty references, and document defect checklists..."
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title="Unable to initialize local preparation state"
              message="Local workspace state could not be loaded cleanly. Retry to restore default reference data."
              errorCode="PRN_LOCAL_INIT"
              onRetry={handleRetry}
              retryCount={retryCount}
              maxRetries={3}
            />
          )}

          {viewState === 'ready' && (
            <>
              <div
                className="prn-tablist"
                role="tablist"
                aria-label="Property registration preparation sections"
              >
                {TAB_DEFS.map((tab, index) => {
                  const isActive = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      id={`prn-tab-${tab.key}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`prn-panel-${tab.key}`}
                      tabIndex={isActive ? 0 : -1}
                      className={`prn-tab${isActive ? ' prn-tab--active' : ''}`}
                      onClick={() => setActiveTab(tab.key)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {activeTab === 'appointment' && (
                <section
                  id="prn-panel-appointment"
                  role="tabpanel"
                  aria-labelledby="prn-tab-appointment"
                  className="prn-panel"
                >
                  <h2>State-Aware Authority &amp; Appointment Preparation</h2>
                  <p className="prn-muted">
                    Select your State/UT, locality tier, and deed type to identify the competent
                    Registration &amp; Stamps authority, e-Stamping payment channel, mutation body,
                    and Sub-Registrar slot prerequisites.
                  </p>

                  <div className="prn-form-grid">
                    <div className="prn-field">
                      <label htmlFor="prn-route-state">State / Union Territory</label>
                      <select
                        id="prn-route-state"
                        value={stateId}
                        onChange={(e) => markInteracted(setStateId)(e.target.value)}
                      >
                        {STATE_PROFILES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name} ({st.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="prn-field">
                      <label htmlFor="prn-route-locality">District / Locality Tier</label>
                      <select
                        id="prn-route-locality"
                        value={localityTier}
                        onChange={(e) => markInteracted(setLocalityTier)(e.target.value)}
                      >
                        {LOCALITY_TIER_META.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="prn-field">
                      <label htmlFor="prn-route-deed">Instrument / Deed Type</label>
                      <select
                        id="prn-route-deed"
                        value={deedType}
                        onChange={(e) => markInteracted(setDeedType)(e.target.value)}
                      >
                        {DEED_TYPE_META.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {jurisdiction.jurisdictionWarnings.length > 0 && (
                    <div className="prn-banner prn-banner--warning" role="note">
                      <strong>Jurisdiction &amp; Freshness Notices:</strong>
                      <ul>
                        {jurisdiction.jurisdictionWarnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="prn-card">
                    <h3>Competent Authority &amp; Service Channels</h3>
                    <dl className="prn-dl">
                      <div>
                        <dt>Primary Registration Authority</dt>
                        <dd>{jurisdiction.primaryAuthority}</dd>
                      </div>
                      <div>
                        <dt>Official State Portal</dt>
                        <dd>{jurisdiction.state.portalName}</dd>
                      </div>
                      <div>
                        <dt>Stamp Duty Payment Channel</dt>
                        <dd>{jurisdiction.eStampChannel}</dd>
                      </div>
                      <div>
                        <dt>Official Valuation Benchmark</dt>
                        <dd>{jurisdiction.valuationTerm}</dd>
                      </div>
                      <div>
                        <dt>Post-Registration Mutation / Tax Authority</dt>
                        <dd>{jurisdiction.mutationAuthority}</dd>
                      </div>
                      <div>
                        <dt>Locality / Department Variation</dt>
                        <dd>
                          {jurisdiction.locality.departmentHint} —{' '}
                          {jurisdiction.locality.variationNote}
                        </dd>
                      </div>
                    </dl>
                    <p className="prn-muted">
                      <strong>State &amp; District Caveat:</strong>{' '}
                      {jurisdiction.state.districtVariationNote}
                    </p>
                    <p className="prn-muted">
                      <strong>Deed Rule Note:</strong> {jurisdiction.deed.witnessRule}
                    </p>
                    <div className="prn-actions">
                      {jurisdiction.appointmentUrl && (
                        <a
                          href={jurisdiction.appointmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="prn-button-link"
                        >
                          Open Official Portal ({jurisdiction.state.code})
                          {isOffline ? ' (requires internet)' : ''} ↗
                        </a>
                      )}
                      <button
                        type="button"
                        className="prn-btn"
                        onClick={() => setActiveTab('calculator')}
                      >
                        Go to Stamp Duty Reference &rarr;
                      </button>
                    </div>
                  </div>

                  <div className="prn-card-grid">
                    <div className="prn-card">
                      <h3>{jurisdiction.state.name} Pre-Appointment Prerequisites</h3>
                      <ul>
                        {jurisdiction.state.appointmentPrerequisites.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="prn-card">
                      <h3>Standard 5-Step Registration Flow</h3>
                      <ol>
                        {jurisdiction.appointmentSteps.map((stepObj) => (
                          <li key={stepObj.step}>
                            <strong>{stepObj.title}:</strong> {stepObj.detail}
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>

                  <div className="prn-card-grid">
                    <SourceLinkCard source={jurisdiction.primarySource} isOffline={isOffline} />
                    {jurisdiction.secondaryConflictSource && (
                      <SourceLinkCard
                        source={jurisdiction.secondaryConflictSource}
                        isOffline={isOffline}
                      />
                    )}
                    <SourceLinkCard
                      source={jurisdiction.registrationActSource}
                      isOffline={isOffline}
                    />
                  </div>
                </section>
              )}

              {activeTab === 'calculator' && (
                <StampDutyReferencePanel
                  stateId={stateId}
                  localityTier={localityTier}
                  deedType={deedType}
                  buyerProfile={buyerProfile}
                  declaredConsideration={declaredConsideration}
                  guidelineValue={guidelineValue}
                  referenceDate={effectiveRefDate}
                  isOffline={isOffline}
                  onStateChange={markInteracted(setStateId)}
                  onLocalityChange={markInteracted(setLocalityTier)}
                  onDeedChange={markInteracted(setDeedType)}
                  onBuyerProfileChange={markInteracted(setBuyerProfile)}
                  onDeclaredChange={markInteracted(setDeclaredConsideration)}
                  onGuidelineChange={markInteracted(setGuidelineValue)}
                />
              )}

              {activeTab === 'identity' && (
                <IdentityWitnessPanel
                  stateId={stateId}
                  deedType={deedType}
                  buyerProfile={buyerProfile}
                  usesPoa={usesPoa}
                  declaredConsideration={declaredConsideration}
                  referenceDate={effectiveRefDate}
                  isOffline={isOffline}
                  onTogglePoa={markInteracted(setUsesPoa)}
                />
              )}

              {activeTab === 'defects' && (
                <DocumentDefectPanel referenceDate={effectiveRefDate} isOffline={isOffline} />
              )}

              {activeTab === 'prep' && (
                <AppointmentPrepPanel
                  stateId={stateId}
                  localityTier={localityTier}
                  deedType={deedType}
                  jurisdiction={jurisdiction}
                  checkedSteps={checkedSteps}
                  prepEntries={prepEntries}
                  referenceDate={effectiveRefDate}
                  onToggleStep={handleToggleStep}
                  onAddPrepEntry={handleAddPrepEntry}
                  onRemovePrepEntry={handleRemovePrepEntry}
                  onClearPrepEntries={handleClearPrepEntries}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesDirectoryPanel referenceDate={effectiveRefDate} isOffline={isOffline} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
