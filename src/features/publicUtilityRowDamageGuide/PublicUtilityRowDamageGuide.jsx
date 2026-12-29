/**
 * @file PublicUtilityRowDamageGuide.jsx
 * @description Responsive, keyboard-accessible, jurisdiction-aware workflow
 * for property or livelihood damage caused by public utility Right-of-Way works
 * (#7313). Independent informational platform — never implies government
 * affiliation, guarantees outcomes, or implies live portal integration.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DAMAGE_TYPES,
  GUIDE_META,
  LAND_TENURES,
  STATE_PROFILES,
  UTILITY_TYPES,
} from './catalog.js';
import { resolveClaimRoute } from './engine.js';
import {
  ContractorIdentificationPanel,
  CorrectionReportPanel,
  EscalationPanel,
  EvidenceChecklistAndDraftPanel,
  FollowUpLogPanel,
  GlossaryPanel,
  SourceLinkCard,
  SourcesDirectoryPanel,
} from './GuidePanels.jsx';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'identify',
  'checklist',
  'followup',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

export default function PublicUtilityRowDamageGuide({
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
  const [utilityType, setUtilityType] = useState(initialSaved.utilityType);
  const [damageType, setDamageType] = useState(initialSaved.damageType);
  const [landTenure, setLandTenure] = useState(initialSaved.landTenure);
  const [hasImmediateSafetyHazard, setHasImmediateSafetyHazard] = useState(
    initialSaved.hasImmediateSafetyHazard
  );
  const [contractorIdentified, setContractorIdentified] = useState(
    initialSaved.contractorIdentified
  );
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(
    initialSaved.checkedChecklistIds
  );
  const [followUpEntries, setFollowUpEntries] = useState(initialSaved.followUpEntries);

  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const refDateValid = isValidIsoDate(referenceDate);
  const effectiveRefDate = refDateValid ? referenceDate : DEFAULT_REFERENCE_DATE;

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
      utilityType,
      damageType,
      landTenure,
      hasImmediateSafetyHazard,
      contractorIdentified,
      checkedChecklistIds,
      followUpEntries,
    });
  }, [
    stateId,
    utilityType,
    damageType,
    landTenure,
    hasImmediateSafetyHazard,
    contractorIdentified,
    checkedChecklistIds,
    followUpEntries,
  ]);

  const route = useMemo(
    () =>
      resolveClaimRoute({
        stateId,
        utilityType,
        damageType,
        landTenure,
        hasImmediateSafetyHazard,
        contractorIdentified,
        referenceDate: effectiveRefDate,
      }),
    [
      stateId,
      utilityType,
      damageType,
      landTenure,
      hasImmediateSafetyHazard,
      contractorIdentified,
      effectiveRefDate,
    ]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== -1) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleToggleChecklist = (id) => {
    setCheckedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleReset = () => {
    clearGuideState();
    setStateId('maharashtra');
    setUtilityType('telecom_ofc_tower');
    setDamageType('property_structure');
    setLandTenure('private_owned');
    setHasImmediateSafetyHazard(false);
    setContractorIdentified(false);
    setCheckedChecklistIds([]);
    setFollowUpEntries([]);
    setReferenceDate(DEFAULT_REFERENCE_DATE);
    setViewState('ready');
    setActiveTab('route');
  };

  return (
    <main className="row-guide">
      <div className="row-guide__topbar">
        <div className="row-guide__inline-controls">
          <label htmlFor="row-lang-select"><strong>Language:</strong></label>
          <select
            id="row-lang-select"
            className="row-guide__select"
            style={{ width: 'auto' }}
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        </div>

        <div className="row-guide__inline-controls">
          <label htmlFor="row-ref-date"><strong>{copy.refDateLabel}:</strong></label>
          <input
            id="row-ref-date"
            className="row-guide__input"
            style={{ width: 'auto' }}
            type="date"
            value={referenceDate}
            onChange={(e) => setReferenceDate(e.target.value)}
            aria-invalid={!refDateValid}
          />
          {!refDateValid && (
            <span className="row-guide__error" role="alert">
              Invalid date — using {DEFAULT_REFERENCE_DATE}
            </span>
          )}
        </div>
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        maxWidth="920px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Utility RoW Damage Guide' },
        ]}
      />

      <aside className="row-guide__banner row-guide__banner--safeguard" aria-label={copy.safeguardTitle}>
        <strong>{copy.safeguardTitle}:</strong> {copy.safeguardBody}
        <br />
        <small>
          Rule version: <code>{GUIDE_META.ruleVersion}</code> · Last reviewed:{' '}
          <strong>{GUIDE_META.lastReviewedDate}</strong> · Freshness check date:{' '}
          <strong>{effectiveRefDate}</strong>
        </small>
      </aside>

      {isOffline && (
        <div className="row-guide__banner row-guide__banner--offline" role="status" aria-live="polite">
          {copy.offlineNotice}
        </div>
      )}

      {viewState === 'loading' && (
        <section className="row-guide__card">
          <LoadingState
            title="Loading Utility RoW Routing Rules"
            message="Preparing static official references and jurisdiction rules locally..."
          />
          <div className="row-guide__btn-row">
            <button
              type="button"
              className="row-guide__btn row-guide__btn--secondary"
              onClick={() => setViewState('ready')}
            >
              {copy.controls.backToReady}
            </button>
          </div>
        </section>
      )}

      {viewState === 'error' && (
        <section className="row-guide__card">
          <ErrorState
            title="Simulated Reference Load Failure"
            errorCode="ROW_REF_OFFLINE"
            message="Unable to refresh remote portal metadata. Static offline references remain available below once you return."
            retryCount={retryCount}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setViewState('ready');
            }}
            fallbackContent={
              <p style={{ marginTop: '0.75rem' }}>
                For immediate safety emergencies (live wires, gas smell, deep open trench), call <strong>112</strong> directly.
              </p>
            }
          />
        </section>
      )}

      {viewState === 'empty' && (
        <section className="row-guide__card">
          <EmptyState
            title="No utility scenario selected"
            message="Choose your state, utility work category, and damage type to see official authorities, restoration rules, and evidence checklists."
            actionLabel={copy.controls.backToReady}
            onAction={() => setViewState('ready')}
            provenanceNote="Independent static guide — no live ticket status."
          />
        </section>
      )}

      {viewState === 'ready' && (
        <>
          <div className="row-guide__tablist" role="tablist" aria-label="Utility RoW damage guide sections">
            {TAB_KEYS.map((key, idx) => (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`tab-${key}`}
                type="button"
                role="tab"
                className="row-guide__tab"
                aria-selected={activeTab === key}
                aria-controls={`panel-${key}`}
                tabIndex={activeTab === key ? 0 : -1}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[key]}
              </button>
            ))}
          </div>

          <div
            id={`panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`tab-${activeTab}`}
          >
            {activeTab === 'route' && (
              <div className="row-guide__grid">
                <section className="row-guide__card">
                  <h2>Jurisdiction-Aware Claim Routing Finder</h2>
                  <div className="row-guide__grid row-guide__grid--2">
                    <div className="row-guide__field">
                      <label htmlFor="route-state">{copy.controls.state}</label>
                      <select
                        id="route-state"
                        className="row-guide__select"
                        value={stateId}
                        onChange={(e) => setStateId(e.target.value)}
                      >
                        {STATE_PROFILES.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="row-guide__field">
                      <label htmlFor="route-utility">{copy.controls.utility}</label>
                      <select
                        id="route-utility"
                        className="row-guide__select"
                        value={utilityType}
                        onChange={(e) => setUtilityType(e.target.value)}
                      >
                        {Object.values(UTILITY_TYPES).map((u) => (
                          <option key={u.id} value={u.id}>{u.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="row-guide__field">
                      <label htmlFor="route-damage">{copy.controls.damage}</label>
                      <select
                        id="route-damage"
                        className="row-guide__select"
                        value={damageType}
                        onChange={(e) => setDamageType(e.target.value)}
                      >
                        {Object.values(DAMAGE_TYPES).map((d) => (
                          <option key={d.id} value={d.id}>{d.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="row-guide__field">
                      <label htmlFor="route-tenure">{copy.controls.tenure}</label>
                      <select
                        id="route-tenure"
                        className="row-guide__select"
                        value={landTenure}
                        onChange={(e) => setLandTenure(e.target.value)}
                      >
                        {Object.entries(LAND_TENURES).map(([id, label]) => (
                          <option key={id} value={id}>{label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="row-guide__grid row-guide__grid--2" style={{ marginTop: '0.9rem' }}>
                    <label className="row-guide__checkbox">
                      <input
                        type="checkbox"
                        checked={hasImmediateSafetyHazard}
                        onChange={(e) => setHasImmediateSafetyHazard(e.target.checked)}
                      />
                      <span>{copy.controls.hazard}</span>
                    </label>
                    <label className="row-guide__checkbox">
                      <input
                        type="checkbox"
                        checked={contractorIdentified}
                        onChange={(e) => setContractorIdentified(e.target.checked)}
                      />
                      <span>{copy.controls.contractorId}</span>
                    </label>
                  </div>
                </section>

                {!route.ok ? (
                  <section className="row-guide__card">
                    <ErrorState
                      title="Invalid Routing Selection"
                      message={Object.values(route.errors).join(' ')}
                    />
                  </section>
                ) : (
                  <>
                    {route.warnings.map((warn) => (
                      <div
                        key={warn.title}
                        className={`row-guide__banner row-guide__banner--${warn.tone}`}
                        role={warn.tone === 'critical' ? 'alert' : 'status'}
                      >
                        <strong>{warn.title}:</strong> {warn.detail}
                      </div>
                    ))}

                    <section className="row-guide__card">
                      <div className="row-guide__source-head">
                        <h2>Routing Summary — {route.jurisdictionLabel}</h2>
                        {route.staleOrProblematicCount > 0 && (
                          <span className="row-guide__badge row-guide__badge--stale">
                            ⚠ {route.staleOrProblematicCount} source caveat(s)
                          </span>
                        )}
                      </div>
                      <p><em>{route.noLiveIntegrationNote}</em></p>

                      <dl className="row-guide__dl">
                        <div>
                          <dt>{copy.routeLabels.primaryForum}</dt>
                          <dd><strong>{route.primaryForum}</strong></dd>
                        </div>
                        <div>
                          <dt>{copy.routeLabels.authorityNote}</dt>
                          <dd>{route.authorityNote}</dd>
                        </div>
                        <div>
                          <dt>{copy.routeLabels.primaryLaw}</dt>
                          <dd>{route.primaryLaw}</dd>
                        </div>
                        <div>
                          <dt>{copy.routeLabels.responsibleChain}</dt>
                          <dd>{route.responsibleChain}</dd>
                        </div>
                        <div>
                          <dt>{copy.routeLabels.compensationBasis}</dt>
                          <dd>{route.compensationBasis}</dd>
                        </div>
                        <div>
                          <dt>{copy.routeLabels.appeal}</dt>
                          <dd>{route.appealOrEscalation}</dd>
                        </div>
                        <div>
                          <dt>{copy.routeLabels.fees}</dt>
                          <dd>{route.feeDisclosure}</dd>
                        </div>
                        <div>
                          <dt>{copy.routeLabels.deadlines}</dt>
                          <dd>{route.deadlineDisclosure}</dd>
                        </div>
                      </dl>

                      <h3 style={{ marginTop: '1.1rem' }}>{copy.routeLabels.nextSteps}</h3>
                      <ol className="row-guide__list">
                        {route.nextSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </section>

                    <section className="row-guide__card">
                      <h3>{copy.routeLabels.linkedSources}</h3>
                      <div className="row-guide__grid">
                        {route.sources.map((src) => (
                          <SourceLinkCard key={src.id} source={src} />
                        ))}
                      </div>
                    </section>
                  </>
                )}
              </div>
            )}

            {activeTab === 'identify' && (
              <ContractorIdentificationPanel
                referenceDate={effectiveRefDate}
                onApplyUtilityType={(selectedType) => {
                  setUtilityType(selectedType);
                  setActiveTab('route');
                }}
              />
            )}

            {activeTab === 'checklist' && route.ok && (
              <EvidenceChecklistAndDraftPanel
                route={route}
                checkedChecklistIds={checkedChecklistIds}
                onToggleChecklist={handleToggleChecklist}
                referenceDate={effectiveRefDate}
              />
            )}

            {activeTab === 'followup' && (
              <FollowUpLogPanel
                entries={followUpEntries}
                defaultStateId={stateId}
                defaultUtilityType={utilityType}
                defaultDamageType={damageType}
                defaultLandTenure={landTenure}
                referenceDate={effectiveRefDate}
                onAddEntry={(entry) => setFollowUpEntries((prev) => [entry, ...prev])}
                onDeleteEntry={(id) =>
                  setFollowUpEntries((prev) => prev.filter((item) => item.id !== id))
                }
                onClearAll={() => setFollowUpEntries([])}
              />
            )}

            {activeTab === 'escalation' && (
              <EscalationPanel referenceDate={effectiveRefDate} />
            )}

            {activeTab === 'sources' && (
              <SourcesDirectoryPanel referenceDate={effectiveRefDate} />
            )}

            {activeTab === 'correction' && <CorrectionReportPanel />}

            {activeTab === 'glossary' && <GlossaryPanel />}
          </div>
        </>
      )}

      <div className="row-guide__demo-bar" aria-label="Workspace state controls">
        <button type="button" className="row-guide__btn row-guide__btn--secondary" onClick={() => setViewState('loading')}>
          {copy.controls.loadingDemo}
        </button>
        <button type="button" className="row-guide__btn row-guide__btn--secondary" onClick={() => setViewState('error')}>
          {copy.controls.errorDemo}
        </button>
        <button type="button" className="row-guide__btn row-guide__btn--secondary" onClick={() => setViewState('empty')}>
          {copy.controls.emptyDemo}
        </button>
        <button type="button" className="row-guide__btn row-guide__btn--danger" onClick={handleReset}>
          {copy.controls.reset}
        </button>
      </div>
    </main>
  );
}
