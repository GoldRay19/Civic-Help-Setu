/**
 * @file RentalHousingDepositDisputeGuide.jsx
 * @description Responsive, accessible, jurisdiction-aware workflow for
 * documenting rental deposit deductions, reviewing tenancy terms, comparing
 * state-law differences, finding Rent Authority / mediation routes, and
 * preparing a privacy-safe grievance draft (#7312).
 *
 * Independent informational platform — never implies government affiliation,
 * never submits anything externally, and never guarantees legal outcomes.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  AGREEMENT_STATUS_META,
  DISPUTE_TYPE_META,
  GUIDE_META,
  STATE_PROFILES,
} from './catalog.js';
import { analyzeDeductions, resolveTenancyRoute } from './engine.js';
import {
  CorrectionReportPanel,
  DeductionLedgerPanel,
  EscalationPanel,
  EvidenceAndDraftPanel,
  FollowUpLogPanel,
  GlossaryPanel,
  SourceLinkCard,
  SourcesDirectoryPanel,
  TenancyTermsPanel,
} from './GuidePanels.jsx';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import {
  clearGuideState,
  getDefaultGuideState,
  loadGuideState,
  saveGuideState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'deductions',
  'terms',
  'evidence',
  'followup',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

export default function RentalHousingDepositDisputeGuide({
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
  const [premisesType, setPremisesType] = useState(initialSaved.premisesType);
  const [agreementStatus, setAgreementStatus] = useState(initialSaved.agreementStatus);
  const [disputeType, setDisputeType] = useState(initialSaved.disputeType);
  const [isUrgentEssentialCutoff, setIsUrgentEssentialCutoff] = useState(
    initialSaved.isUrgentEssentialCutoff
  );
  const [totalDepositInput, setTotalDepositInput] = useState(initialSaved.totalDepositInput);
  const [monthlyRentInput, setMonthlyRentInput] = useState(initialSaved.monthlyRentInput);
  const [deductions, setDeductions] = useState(initialSaved.deductions);
  const [termAnswers, setTermAnswers] = useState(initialSaved.termAnswers);
  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState(initialSaved.checkedEvidenceIds);
  const [followUpEntries, setFollowUpEntries] = useState(initialSaved.followUpEntries);
  const [storageConsent, setStorageConsent] = useState(initialSaved.storageConsent);
  const [clearFeedback, setClearFeedback] = useState('');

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
      premisesType,
      agreementStatus,
      disputeType,
      isUrgentEssentialCutoff,
      totalDepositInput,
      monthlyRentInput,
      deductions,
      termAnswers,
      checkedEvidenceIds,
      followUpEntries,
      storageConsent,
    });
  }, [
    stateId,
    premisesType,
    agreementStatus,
    disputeType,
    isUrgentEssentialCutoff,
    totalDepositInput,
    monthlyRentInput,
    deductions,
    termAnswers,
    checkedEvidenceIds,
    followUpEntries,
    storageConsent,
  ]);

  const route = useMemo(
    () =>
      resolveTenancyRoute({
        stateId,
        premisesType,
        agreementStatus,
        disputeType,
        isUrgentEssentialCutoff,
        referenceDate: effectiveRefDate,
      }),
    [
      stateId,
      premisesType,
      agreementStatus,
      disputeType,
      isUrgentEssentialCutoff,
      effectiveRefDate,
    ]
  );

  const ledger = useMemo(
    () =>
      analyzeDeductions({
        totalDepositInput,
        monthlyRentInput,
        deductions,
        stateId,
        premisesType,
      }),
    [totalDepositInput, monthlyRentInput, deductions, stateId, premisesType]
  );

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

  function handleAddDeduction(item) {
    setDeductions((prev) => [item, ...prev]);
  }

  function handleRemoveDeduction(id) {
    setDeductions((prev) => prev.filter((item) => item.id !== id));
  }

  function handleToggleDeductionStatus(id, tenantStatus) {
    setDeductions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, tenantStatus } : item))
    );
  }

  function handleTermAnswerChange(questionId, answer) {
    setTermAnswers((prev) => ({ ...prev, [questionId]: answer }));
  }

  function handleToggleEvidence(id) {
    setCheckedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleAddFollowUp(entry) {
    setFollowUpEntries((prev) => [entry, ...prev]);
  }

  function handleUpdateStage(id, newStage) {
    setFollowUpEntries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, stage: newStage } : item))
    );
  }

  function handleRemoveFollowUp(id) {
    setFollowUpEntries((prev) => prev.filter((item) => item.id !== id));
  }

  function handleClearAll() {
    clearGuideState();
    const defaults = getDefaultGuideState();
    setStateId(defaults.stateId);
    setPremisesType(defaults.premisesType);
    setAgreementStatus(defaults.agreementStatus);
    setDisputeType(defaults.disputeType);
    setIsUrgentEssentialCutoff(defaults.isUrgentEssentialCutoff);
    setTotalDepositInput(defaults.totalDepositInput);
    setMonthlyRentInput(defaults.monthlyRentInput);
    setDeductions([]);
    setTermAnswers({});
    setCheckedEvidenceIds([]);
    setFollowUpEntries([]);
    setStorageConsent(false);
    setClearFeedback('All local entries and saved preferences were cleared.');
  }

  function handleRetry() {
    setRetryCount((count) => count + 1);
    setViewState('ready');
  }

  return (
    <div className="rhd-shell">
      <a href="#rhd-main-workspace" className="rhd-skip-link">
        {copy.skipLink}
      </a>

      <div className="rhd-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={`Rule v${GUIDE_META.ruleVersion} · Last reviewed ${GUIDE_META.lastReviewedDate}`}
          badgeType="accent"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Rental Housing Deposit Dispute Guide' },
          ]}
        >
          <div className="rhd-header-controls">
            <div className="rhd-control-inline">
              <label htmlFor="rhd-lang-select">{copy.langLabel}</label>
              <select
                id="rhd-lang-select"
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
            <div className="rhd-control-inline">
              <label htmlFor="rhd-ref-date">{copy.refDateLabel}</label>
              <input
                id="rhd-ref-date"
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </div>
          </div>
        </StandardPageHeader>

        <aside
          className="rhd-banner rhd-banner--safeguard"
          aria-label="Independence and privacy safeguards"
        >
          <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
        </aside>

        {isOffline && (
          <div className="rhd-banner rhd-banner--offline" role="status" aria-live="polite">
            {copy.offlineNotice}
          </div>
        )}

        {route.urgentEssentialSafeguard && (
          <div className="rhd-banner rhd-banner--urgent" role="alert" aria-live="assertive">
            <strong>{copy.urgentTitle}:</strong> {copy.urgentBody}
          </div>
        )}

        <div className="rhd-consent-bar">
          <label className="rhd-consent-label">
            <input
              type="checkbox"
              checked={storageConsent}
              onChange={(e) => {
                setStorageConsent(e.target.checked);
                setClearFeedback('');
              }}
            />
            <span>
              <strong>{copy.consentLabel}</strong>
              <br />
              <span className="rhd-hint">{copy.consentHint}</span>
            </span>
          </label>
          <button
            type="button"
            className="rhd-btn rhd-btn--danger"
            onClick={handleClearAll}
          >
            {copy.clearDataBtn}
          </button>
        </div>

        {clearFeedback && (
          <p className="rhd-banner rhd-banner--success" role="status" aria-live="polite">
            {clearFeedback}
          </p>
        )}

        <main id="rhd-main-workspace" tabIndex={-1}>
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
              errorCode="RHD_LOCAL_STATE"
              onRetry={handleRetry}
              retryCount={retryCount}
              maxRetries={3}
            />
          )}

          {viewState === 'ready' && (
            <>
              <div
                className="rhd-tabs"
                role="tablist"
                aria-label="Deposit dispute guide sections"
              >
                {TAB_KEYS.map((key, index) => (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`rhd-tab-${key}`}
                    type="button"
                    role="tab"
                    className="rhd-tab"
                    aria-selected={activeTab === key}
                    aria-controls={`rhd-panel-${key}`}
                    tabIndex={activeTab === key ? 0 : -1}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                ))}
              </div>

              <div
                id={`rhd-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`rhd-tab-${activeTab}`}
              >
                {activeTab === 'route' && (
                  <section className="rhd-panel" aria-labelledby="rhd-route-heading">
                    <h2 id="rhd-route-heading">Jurisdiction & Dispute Routing</h2>
                    <p>
                      Tenancy rules differ across every Indian State and Union Territory. Select your
                      jurisdiction, premises type, agreement status, and dispute focus to inspect
                      official routes and caveats.
                    </p>

                    <div className="rhd-grid">
                      <div className="rhd-field">
                        <label htmlFor="rhd-state-select">State / Union Territory</label>
                        <select
                          id="rhd-state-select"
                          value={stateId}
                          onChange={(e) => setStateId(e.target.value)}
                        >
                          {STATE_PROFILES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="rhd-field">
                        <label htmlFor="rhd-premises-select">Premises type</label>
                        <select
                          id="rhd-premises-select"
                          value={premisesType}
                          onChange={(e) => setPremisesType(e.target.value)}
                        >
                          <option value="residential">Residential</option>
                          <option value="commercial">Commercial / Non-residential</option>
                        </select>
                      </div>

                      <div className="rhd-field">
                        <label htmlFor="rhd-agreement-select">Agreement status</label>
                        <select
                          id="rhd-agreement-select"
                          value={agreementStatus}
                          onChange={(e) => setAgreementStatus(e.target.value)}
                        >
                          {Object.entries(AGREEMENT_STATUS_META).map(([key, meta]) => (
                            <option key={key} value={key}>
                              {meta.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="rhd-field">
                        <label htmlFor="rhd-dispute-select">Main dispute focus</label>
                        <select
                          id="rhd-dispute-select"
                          value={disputeType}
                          onChange={(e) => setDisputeType(e.target.value)}
                        >
                          {Object.entries(DISPUTE_TYPE_META).map(([key, meta]) => (
                            <option key={key} value={key}>
                              {meta.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <label className="rhd-checkbox-row">
                      <input
                        type="checkbox"
                        checked={isUrgentEssentialCutoff}
                        onChange={(e) => setIsUrgentEssentialCutoff(e.target.checked)}
                      />
                      <span>
                        Essential services (water/electricity) cut off or unlawful lock-out risk
                      </span>
                    </label>

                    <p className="rhd-hint">{route.disputeHint}</p>

                    {route.warnings.length > 0 && (
                      <div className="rhd-banner rhd-banner--warning" role="status">
                        <strong>Jurisdiction & freshness caveats:</strong>
                        <ul className="rhd-list">
                          {route.warnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="rhd-source-card">
                      <h3>{route.stateLabel} — Statutory Routing Summary</h3>
                      <p>
                        <strong>Applicable framework:</strong> {route.statuteName}
                      </p>
                      <p>
                        <strong>Primary forum route:</strong> {route.primaryForum}
                      </p>
                      <p>
                        <strong>Pre-litigation mediation / legal aid:</strong>{' '}
                        {route.mediationForum}
                      </p>
                      <p>
                        <strong>Deposit cap guidance:</strong> {route.depositCapSummary}
                      </p>
                      <p>
                        <strong>Registration note:</strong> {route.registrationNote}
                      </p>
                      <p>
                        <strong>Fees & timelines:</strong> {route.feeAndTimelineNote}
                      </p>
                      <p className="rhd-hint">{route.noLiveIntegrationNotice}</p>
                    </div>

                    <h3>Linked official sources for {route.stateLabel}</h3>
                    {route.sources.map((src) => (
                      <SourceLinkCard
                        key={src.id}
                        source={src}
                        referenceDate={effectiveRefDate}
                      />
                    ))}
                  </section>
                )}

                {activeTab === 'deductions' && (
                  <DeductionLedgerPanel
                    totalDepositInput={totalDepositInput}
                    onTotalDepositChange={setTotalDepositInput}
                    monthlyRentInput={monthlyRentInput}
                    onMonthlyRentChange={setMonthlyRentInput}
                    deductions={deductions}
                    onAddDeduction={handleAddDeduction}
                    onRemoveDeduction={handleRemoveDeduction}
                    onToggleDeductionStatus={handleToggleDeductionStatus}
                    ledger={ledger}
                    route={route}
                    referenceDate={effectiveRefDate}
                  />
                )}

                {activeTab === 'terms' && (
                  <TenancyTermsPanel
                    termAnswers={termAnswers}
                    onTermAnswerChange={handleTermAnswerChange}
                    selectedStateId={stateId}
                  />
                )}

                {activeTab === 'evidence' && (
                  <EvidenceAndDraftPanel
                    route={route}
                    ledger={ledger}
                    termAnswers={termAnswers}
                    checkedEvidenceIds={checkedEvidenceIds}
                    onToggleEvidence={handleToggleEvidence}
                    referenceDate={effectiveRefDate}
                  />
                )}

                {activeTab === 'followup' && (
                  <FollowUpLogPanel
                    entries={followUpEntries}
                    onAddEntry={handleAddFollowUp}
                    onUpdateStage={handleUpdateStage}
                    onRemoveEntry={handleRemoveFollowUp}
                    referenceDate={effectiveRefDate}
                  />
                )}

                {activeTab === 'escalation' && (
                  <EscalationPanel referenceDate={effectiveRefDate} />
                )}

                {activeTab === 'sources' && (
                  <SourcesDirectoryPanel referenceDate={effectiveRefDate} />
                )}

                {activeTab === 'correction' && (
                  <CorrectionReportPanel selectedStateLabel={route.stateLabel} />
                )}

                {activeTab === 'glossary' && <GlossaryPanel />}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
