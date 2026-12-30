/**
 * @file ConsumerCommissionEfilingReadiness.jsx
 * @description Responsive, accessible, jurisdiction-aware guided workflow for
 * Consumer Commission E-Filing Readiness and Case Progress Assistant (#6900).
 *
 * Independent informational platform only — never files complaints, queries
 * live government case statuses, gives legal determinations, or guarantees
 * outcomes.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CompactSourceLine,
  CorrectionReportPanel,
  DocumentsAndDraftPanel,
  EscalationAndSafetyPanel,
  GlossaryPanel,
  ProcessAndStatusPanel,
  SourceLinkCard,
  SourcesDirectoryPanel,
} from './AssistantPanels.jsx';
import {
  DISPUTE_TYPE_META,
  GUIDE_META,
  STATE_PROFILES,
} from './catalog.js';
import {
  computeDocumentReadiness,
  resolveAuthorityAndJurisdiction,
} from './engine.js';
import {
  DEFAULT_REFERENCE_DATE,
  DISPUTE_TYPES,
  FILING_MODES,
  isValidIsoDate,
  validateDecisionInputs,
} from './schema.js';
import {
  clearWorkspaceState,
  getDefaultWorkspaceState,
  isPersistentStorageAvailable,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import './workspace.css';

const FIELD_ERROR_TARGETS = {
  stateId: 'ccer-state',
  considerationRupees: 'ccer-consideration',
  plannedFilingDate: 'ccer-filing-date',
  causeDate: 'ccer-cause-date',
  secondaryCauseDate: 'ccer-alt-cause-date',
  customRuleDate: 'ccer-custom-date',
  customDistrictUpToRupees: 'ccer-custom-district',
  customStateUpToRupees: 'ccer-custom-state',
};

const TABS = [
  { id: 'route', label: 'Route & Check' },
  { id: 'documents', label: 'Documents' },
  { id: 'stages', label: 'Stages & Tracker' },
  { id: 'escalation', label: 'Escalation' },
  { id: 'sources', label: 'Sources' },
  { id: 'correction', label: 'Report Gap' },
  { id: 'glossary', label: 'Glossary' },
];

export default function ConsumerCommissionEfilingReadiness({
  initialViewState = 'ready',
  initialTab = 'route',
  initialOffline = null,
}) {
  const initialSaved = useMemo(() => loadWorkspaceState(), []);
  const [hasPersistentStorage] = useState(() => isPersistentStorageAvailable());
  const tabRefs = useRef([]);

  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'route'
  );
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    return typeof navigator !== 'undefined' ? navigator.onLine === false : false;
  });

  const [formState, setFormState] = useState(initialSaved);
  const [validationErrors, setValidationErrors] = useState({});
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof initialOffline === 'boolean') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOffline]);

  useEffect(() => {
    saveWorkspaceState(formState);
  }, [formState]);

  const isRefDateValid = isValidIsoDate(referenceDate);
  const effectiveRefDate = isRefDateValid ? referenceDate : DEFAULT_REFERENCE_DATE;

  const decisionResult = useMemo(
    () => resolveAuthorityAndJurisdiction(formState, effectiveRefDate),
    [formState, effectiveRefDate]
  );

  const readiness = useMemo(
    () =>
      computeDocumentReadiness(
        formState.disputeType,
        formState.filingMode,
        formState.checkedChecklistIds
      ),
    [formState.disputeType, formState.filingMode, formState.checkedChecklistIds]
  );

  function updateField(key, value) {
    setFormState((prev) => ({ ...prev, [key]: value }));
    if (validationErrors[key]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function handleValidateDecision(event) {
    event.preventDefault();
    const check = validateDecisionInputs(formState);
    setValidationErrors(check.errors);
    if (check.valid) {
      setStorageNotice('Inputs validated. Review forum, fee band, warnings, and official sources below.');
    } else {
      setStorageNotice('');
    }
  }

  function handleToggleCheck(itemId) {
    setFormState((prev) => {
      const exists = prev.checkedChecklistIds.includes(itemId);
      return {
        ...prev,
        checkedChecklistIds: exists
          ? prev.checkedChecklistIds.filter((id) => id !== itemId)
          : [...prev.checkedChecklistIds, itemId],
      };
    });
  }

  function handleAddProgressEntry(entry) {
    setFormState((prev) => ({
      ...prev,
      progressEntries: [entry, ...prev.progressEntries],
    }));
  }

  function handleDeleteProgressEntry(entryId) {
    setFormState((prev) => ({
      ...prev,
      progressEntries: prev.progressEntries.filter((entry) => entry.id !== entryId),
    }));
  }

  function handleResetAll() {
    clearWorkspaceState();
    setFormState(getDefaultWorkspaceState());
    setValidationErrors({});
    setShowResetConfirm(false);
    setStorageNotice('All local progress, checklist ticks, and notes have been cleared.');
  }

  function handleRetry() {
    setRetryCount((count) => count + 1);
    setViewState('ready');
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    if (tabRefs.current[nextIndex]) {
      tabRefs.current[nextIndex].focus();
    }
  }

  const errorEntries = Object.entries(validationErrors);

  return (
    <div className="ccer-shell">
      <a className="ccer-skip-link" href="#ccer-main-panel">
        Skip to workspace content
      </a>

      <div className="ccer-container">
        <StandardPageHeader
          eyebrow="Consumer Rights · Navigation Aid"
          badgeText="Not a government service"
          badgeType="warning"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Consumer Commission E-Filing Readiness' },
          ]}
          title={GUIDE_META.title}
          subtitle="Check the right forum tier, Rule 7(2) fee slab, limitation dates, e-Jagriti document readiness, and official case-stage meanings without sharing personal data."
          align="center"
        >
          <div className="ccer-header-controls">
            <label className="ccer-control-inline" htmlFor="ccer-ref-date">
              <span>Reference date</span>
              <input
                id="ccer-ref-date"
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </label>
            <span className="ccer-rule-chip">Rule base: {GUIDE_META.ruleVersion}</span>
          </div>
        </StandardPageHeader>

        <div className="ccer-callout ccer-callout--disclaimer" role="note">
          <strong>Scope & privacy notice:</strong> Information and navigation aid only — Civic Help Setu
          is <strong>not</strong> a government service, legal determination, emergency dispatch system, or
          guarantee of eligibility or outcome. All inputs stay strictly in your browser session / local
          storage with automatic sensitive-data masking. Never enter Aadhaar, PAN, OTPs, passwords, bank
          credentials, or full case IDs.
        </div>

        {!hasPersistentStorage && (
          <div className="ccer-callout ccer-callout--warning" role="status" aria-live="polite">
            <strong>Session-only storage:</strong> Browser local storage is blocked or unavailable.
            Checklist ticks and redacted notes stay in memory for this session only — download a summary
            or CSV before closing the tab.
          </div>
        )}

        {!isRefDateValid && (
          <div className="ccer-callout ccer-callout--warning" role="alert">
            <strong>Reference date check:</strong> Enter a valid reference date (YYYY-MM-DD). Using
            snapshot default <strong>{DEFAULT_REFERENCE_DATE}</strong> for freshness and limitation
            checks until corrected.
          </div>
        )}

        {isOffline && (
          <div className="ccer-callout ccer-callout--offline" role="status" aria-live="polite">
            <strong>Offline mode:</strong> You appear to be offline. Local guidance, calculations, and
            saved checklist notes continue to work, but official portal links cannot be fetched until
            connectivity returns.
          </div>
        )}

        {viewState === 'loading' ? (
          <LoadingState
            title="Preparing Consumer Commission guidance"
            message="Loading verified statutory reference tables and local browser checklist..."
          />
        ) : viewState === 'error' ? (
          <ErrorState
            title="Unable to display the Consumer Commission assistant"
            message="A temporary display error interrupted the workspace. Your saved browser notes remain untouched."
            errorCode="CCER_VIEW_ERR"
            retryCount={retryCount}
            onRetry={handleRetry}
          />
        ) : (
          <>
            <nav aria-label="Assistant sections" className="ccer-tablist-wrap">
              <div className="ccer-tablist" role="tablist" aria-label="Consumer Commission assistant tabs">
                {TABS.map((tab, index) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`ccer-tab-${tab.id}`}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`ccer-panel-${tab.id}`}
                      tabIndex={selected ? 0 : -1}
                      className={`ccer-tab${selected ? ' is-active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </nav>

            <main id="ccer-main-panel" tabIndex={-1}>
              <div
                id={`ccer-panel-${activeTab}`}
                className="ccer-tabpanel"
                role="tabpanel"
                aria-labelledby={`ccer-tab-${activeTab}`}
                tabIndex={0}
              >
              {activeTab === 'route' && (
                <div className="ccer-stack">
                  <section className="ccer-card" aria-labelledby="ccer-decision-heading">
                    <h2 id="ccer-decision-heading">Jurisdiction, Fee & Limitation Decision Points</h2>
                    <p className="ccer-muted">
                      Choose your geography, dispute category, actual amount paid as consideration (not
                      compensation claimed), and key dates.
                    </p>

                    {errorEntries.length > 0 && (
                      <div className="ccer-callout ccer-callout--error" role="alert">
                        <strong>Please correct {errorEntries.length} input issue(s):</strong>
                        <ul>
                          {errorEntries.map(([fieldKey, message]) => {
                            const targetId = FIELD_ERROR_TARGETS[fieldKey];
                            return (
                              <li key={fieldKey}>
                                {targetId ? (
                                  <a className="ccer-error-summary-link" href={`#${targetId}`}>
                                    {message}
                                  </a>
                                ) : (
                                  message
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                    <form onSubmit={handleValidateDecision} noValidate className="ccer-form-grid">
                      <div className="ccer-field">
                        <label htmlFor="ccer-state">State / Union Territory *</label>
                        <select
                          id="ccer-state"
                          value={formState.stateId}
                          onChange={(e) => updateField('stateId', e.target.value)}
                          aria-invalid={Boolean(validationErrors.stateId)}
                          aria-describedby={validationErrors.stateId ? 'ccer-state-err' : undefined}
                        >
                          {STATE_PROFILES.map((profile) => (
                            <option key={profile.id} value={profile.id}>
                              {profile.name}
                            </option>
                          ))}
                        </select>
                        {validationErrors.stateId && (
                          <span id="ccer-state-err" className="ccer-error" role="alert">
                            {validationErrors.stateId}
                          </span>
                        )}
                      </div>

                      <div className="ccer-field">
                        <label htmlFor="ccer-dispute">Dispute type</label>
                        <select
                          id="ccer-dispute"
                          value={formState.disputeType}
                          onChange={(e) => updateField('disputeType', e.target.value)}
                        >
                          {DISPUTE_TYPES.map((dt) => (
                            <option key={dt} value={dt}>
                              {DISPUTE_TYPE_META[dt].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="ccer-field">
                        <label htmlFor="ccer-filing-mode">Preferred filing mode</label>
                        <select
                          id="ccer-filing-mode"
                          value={formState.filingMode}
                          onChange={(e) => updateField('filingMode', e.target.value)}
                        >
                          {FILING_MODES.map((mode) => (
                            <option key={mode} value={mode}>
                              {mode === 'efiling_ejagriti'
                                ? 'Online via e-Jagriti'
                                : mode === 'physical_registry'
                                  ? 'Physical counter / registry'
                                  : 'Undecided'}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="ccer-field">
                        <label htmlFor="ccer-consideration">
                          Value paid as consideration (₹) {!formState.amountUnsure ? '*' : ''}
                        </label>
                        <input
                          id="ccer-consideration"
                          type="text"
                          inputMode="decimal"
                          value={formState.considerationRupees}
                          disabled={formState.amountUnsure}
                          onChange={(e) => updateField('considerationRupees', e.target.value)}
                          placeholder="e.g., 150000"
                          aria-invalid={Boolean(validationErrors.considerationRupees)}
                          aria-describedby={
                            validationErrors.considerationRupees
                              ? 'ccer-consideration-err'
                              : 'ccer-consideration-hint'
                          }
                        />
                        <small id="ccer-consideration-hint" className="ccer-hint">
                          Use the price actually paid for goods/services — exclude compensation claimed.
                        </small>
                        {validationErrors.considerationRupees && (
                          <span id="ccer-consideration-err" className="ccer-error" role="alert">
                            {validationErrors.considerationRupees}
                          </span>
                        )}
                      </div>

                      <div className="ccer-field">
                        <label htmlFor="ccer-planned-forum">Commission you plan to use</label>
                        <select
                          id="ccer-planned-forum"
                          value={formState.plannedForum}
                          onChange={(e) => updateField('plannedForum', e.target.value)}
                        >
                          <option value="unsure">Not sure yet</option>
                          <option value="district">District Commission (DCDRC)</option>
                          <option value="state">State Commission (SCDRC)</option>
                          <option value="national">National Commission (NCDRC)</option>
                        </select>
                      </div>

                      <div className="ccer-field">
                        <label htmlFor="ccer-filing-date">Planned filing date (optional)</label>
                        <input
                          id="ccer-filing-date"
                          type="date"
                          value={formState.plannedFilingDate}
                          onChange={(e) => updateField('plannedFilingDate', e.target.value)}
                          aria-invalid={Boolean(validationErrors.plannedFilingDate)}
                          aria-describedby={
                            validationErrors.plannedFilingDate ? 'ccer-filing-date-err' : undefined
                          }
                        />
                        {validationErrors.plannedFilingDate && (
                          <span id="ccer-filing-date-err" className="ccer-error" role="alert">
                            {validationErrors.plannedFilingDate}
                          </span>
                        )}
                      </div>

                      <div className="ccer-field">
                        <label htmlFor="ccer-cause-date">Primary cause-of-action date</label>
                        <input
                          id="ccer-cause-date"
                          type="date"
                          value={formState.causeDate}
                          onChange={(e) => updateField('causeDate', e.target.value)}
                          aria-invalid={Boolean(validationErrors.causeDate)}
                          aria-describedby={
                            validationErrors.causeDate ? 'ccer-cause-date-err' : undefined
                          }
                        />
                        {validationErrors.causeDate && (
                          <span id="ccer-cause-date-err" className="ccer-error" role="alert">
                            {validationErrors.causeDate}
                          </span>
                        )}
                      </div>

                      <div className="ccer-field">
                        <label htmlFor="ccer-alt-cause-date">
                          Alternate date (complaint / refusal)
                        </label>
                        <input
                          id="ccer-alt-cause-date"
                          type="date"
                          value={formState.secondaryCauseDate}
                          onChange={(e) => updateField('secondaryCauseDate', e.target.value)}
                          aria-invalid={Boolean(validationErrors.secondaryCauseDate)}
                          aria-describedby={
                            validationErrors.secondaryCauseDate
                              ? 'ccer-alt-cause-date-err'
                              : undefined
                          }
                        />
                        {validationErrors.secondaryCauseDate && (
                          <span id="ccer-alt-cause-date-err" className="ccer-error" role="alert">
                            {validationErrors.secondaryCauseDate}
                          </span>
                        )}
                      </div>

                      <fieldset className="ccer-fieldset ccer-field--wide">
                        <legend>Territorial & edge-case checks (Sec. 34(2) / safety)</legend>
                        <div className="ccer-checkbox-grid">
                          <label className="ccer-checkbox-inline">
                            <input
                              type="checkbox"
                              checked={formState.amountUnsure}
                              onChange={(e) => updateField('amountUnsure', e.target.checked)}
                            />
                            <span>Consideration amount is unsure / missing</span>
                          </label>
                          <label className="ccer-checkbox-inline">
                            <input
                              type="checkbox"
                              checked={formState.compensationMixedIn}
                              onChange={(e) => updateField('compensationMixedIn', e.target.checked)}
                            />
                            <span>Amount includes compensation claimed</span>
                          </label>
                          <label className="ccer-checkbox-inline">
                            <input
                              type="checkbox"
                              checked={formState.complainantLivesHere}
                              onChange={(e) => updateField('complainantLivesHere', e.target.checked)}
                            />
                            <span>I reside or work for gain in this district</span>
                          </label>
                          <label className="ccer-checkbox-inline">
                            <input
                              type="checkbox"
                              checked={formState.causeAroseHere}
                              onChange={(e) => updateField('causeAroseHere', e.target.checked)}
                            />
                            <span>Cause of action arose in this district</span>
                          </label>
                          <label className="ccer-checkbox-inline">
                            <input
                              type="checkbox"
                              checked={formState.opBusinessHere}
                              onChange={(e) => updateField('opBusinessHere', e.target.checked)}
                            />
                            <span>Opposite party operates / has branch here</span>
                          </label>
                          <label className="ccer-checkbox-inline">
                            <input
                              type="checkbox"
                              checked={formState.multipleOppositeParties}
                              onChange={(e) =>
                                updateField('multipleOppositeParties', e.target.checked)
                              }
                            />
                            <span>Multiple opposite parties</span>
                          </label>
                          {formState.multipleOppositeParties && (
                            <label className="ccer-checkbox-inline">
                              <input
                                type="checkbox"
                                checked={formState.onlySomeOpInDistrict}
                                onChange={(e) =>
                                  updateField('onlySomeOpInDistrict', e.target.checked)
                                }
                              />
                              <span>Only some opposite parties are in this district</span>
                            </label>
                          )}
                          <label className="ccer-checkbox-inline">
                            <input
                              type="checkbox"
                              checked={formState.urgentSafetyOrLoss}
                              onChange={(e) => updateField('urgentSafetyOrLoss', e.target.checked)}
                            />
                            <span>Urgent physical safety risk / injury involved</span>
                          </label>
                          <label className="ccer-checkbox-inline">
                            <input
                              type="checkbox"
                              checked={formState.useCustomRule}
                              onChange={(e) => updateField('useCustomRule', e.target.checked)}
                            />
                            <span>Compare with a newer Gazette notification (optional)</span>
                          </label>
                        </div>
                      </fieldset>

                      {formState.useCustomRule && (
                        <fieldset className="ccer-fieldset ccer-field--wide">
                          <legend>User-entered newer pecuniary limit notification (unverified)</legend>
                          <div className="ccer-form-grid">
                            <div className="ccer-field">
                              <label htmlFor="ccer-custom-title">Notification title</label>
                              <input
                                id="ccer-custom-title"
                                type="text"
                                value={formState.customRuleTitle}
                                onChange={(e) => updateField('customRuleTitle', e.target.value)}
                                placeholder="e.g., G.S.R. ..."
                              />
                            </div>
                            <div className="ccer-field">
                              <label htmlFor="ccer-custom-date">Effective date *</label>
                              <input
                                id="ccer-custom-date"
                                type="date"
                                value={formState.customRuleDate}
                                onChange={(e) => updateField('customRuleDate', e.target.value)}
                                aria-invalid={Boolean(validationErrors.customRuleDate)}
                                aria-describedby={
                                  validationErrors.customRuleDate ? 'ccer-custom-date-err' : undefined
                                }
                              />
                              {validationErrors.customRuleDate && (
                                <span id="ccer-custom-date-err" className="ccer-error" role="alert">
                                  {validationErrors.customRuleDate}
                                </span>
                              )}
                            </div>
                            <div className="ccer-field">
                              <label htmlFor="ccer-custom-district">District limit (₹) *</label>
                              <input
                                id="ccer-custom-district"
                                type="text"
                                inputMode="decimal"
                                value={formState.customDistrictUpToRupees}
                                onChange={(e) =>
                                  updateField('customDistrictUpToRupees', e.target.value)
                                }
                                aria-invalid={Boolean(validationErrors.customDistrictUpToRupees)}
                                aria-describedby={
                                  validationErrors.customDistrictUpToRupees
                                    ? 'ccer-custom-district-err'
                                    : undefined
                                }
                              />
                              {validationErrors.customDistrictUpToRupees && (
                                <span id="ccer-custom-district-err" className="ccer-error" role="alert">
                                  {validationErrors.customDistrictUpToRupees}
                                </span>
                              )}
                            </div>
                            <div className="ccer-field">
                              <label htmlFor="ccer-custom-state">State limit (₹) *</label>
                              <input
                                id="ccer-custom-state"
                                type="text"
                                inputMode="decimal"
                                value={formState.customStateUpToRupees}
                                onChange={(e) =>
                                  updateField('customStateUpToRupees', e.target.value)
                                }
                                aria-invalid={Boolean(validationErrors.customStateUpToRupees)}
                                aria-describedby={
                                  validationErrors.customStateUpToRupees
                                    ? 'ccer-custom-state-err'
                                    : undefined
                                }
                              />
                              {validationErrors.customStateUpToRupees && (
                                <span id="ccer-custom-state-err" className="ccer-error" role="alert">
                                  {validationErrors.customStateUpToRupees}
                                </span>
                              )}
                            </div>
                          </div>
                        </fieldset>
                      )}

                      <div className="ccer-actions ccer-field--wide">
                        <button type="submit" className="ccer-btn ccer-btn--primary">
                          Validate & check readiness
                        </button>
                        <button
                          type="button"
                          className="ccer-btn"
                          onClick={() => setActiveTab('documents')}
                        >
                          Open document checklist ({readiness.completed}/{readiness.total})
                        </button>
                      </div>
                    </form>

                    {storageNotice && (
                      <p className="ccer-status-msg" role="status" aria-live="polite">
                        {storageNotice}
                      </p>
                    )}
                  </section>

                  <section className="ccer-card" aria-labelledby="ccer-results-heading">
                    <h2 id="ccer-results-heading">Readiness Findings & Statutory Checks</h2>

                    {decisionResult.warnings.length > 0 && (
                      <ul className="ccer-warning-list" aria-label="Warnings and edge-case flags">
                        {decisionResult.warnings.map((warning, idx) => (
                          <li
                            key={`${warning.kind}-${idx}`}
                            className={`ccer-callout ccer-callout--${
                              warning.kind === 'safety' ? 'error' : 'warning'
                            }`}
                          >
                            <strong>[{warning.kind.toUpperCase()}]</strong> {warning.text}
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="ccer-result-grid">
                      <article className="ccer-result-box">
                        <h3>1 · Suggested Forum Tier</h3>
                        <p className="ccer-result-primary">{decisionResult.forumLabel}</p>
                        <p className="ccer-muted">
                          Consideration used: <strong>{decisionResult.valueLabel}</strong>
                        </p>
                        <p className="ccer-muted">Rule: {decisionResult.limitVersion.title}</p>
                        <CompactSourceLine
                          source={decisionResult.findingSources.forum}
                          referenceDate={effectiveRefDate}
                        />
                      </article>

                      <article className="ccer-result-box">
                        <h3>2 · Rule 7(2) Filing Fee Band</h3>
                        <p className="ccer-result-primary">
                          {decisionResult.feeEstimate
                            ? decisionResult.feeEstimate.feeLabel
                            : 'Check historical / local rules'}
                        </p>
                        <p className="ccer-muted">
                          {decisionResult.feeEstimate
                            ? `Slab: ${decisionResult.feeEstimate.bandLabel}`
                            : 'No fee table match for selected filing date or unsure amount.'}
                        </p>
                        <p className="ccer-muted">{decisionResult.stateProfile.feeModeNote}</p>
                        <CompactSourceLine
                          source={decisionResult.findingSources.fee}
                          referenceDate={effectiveRefDate}
                        />
                      </article>

                      <article className="ccer-result-box">
                        <h3>3 · Territorial Basis (Sec. 34(2))</h3>
                        <p className="ccer-result-primary">
                          {decisionResult.territorial.statusLabel}
                        </p>
                        <p className="ccer-muted">{decisionResult.territorial.note}</p>
                        <CompactSourceLine
                          source={decisionResult.findingSources.territorial}
                          referenceDate={effectiveRefDate}
                        />
                      </article>

                      <article className="ccer-result-box">
                        <h3>4 · 2-Year Limitation Check (Sec. 69)</h3>
                        <p className="ccer-result-primary">{decisionResult.limitation.headline}</p>
                        <p className="ccer-muted">{decisionResult.limitation.detail}</p>
                        {decisionResult.limitation.deadlines.length > 0 && (
                          <ul className="ccer-mini-list">
                            {decisionResult.limitation.deadlines.map((d) => (
                              <li key={d.label}>
                                {d.label}: {d.startDate} → <strong>{d.deadlineDate}</strong> (
                                {d.band === 'future_start'
                                  ? 'start date is after filing date'
                                  : d.daysRemaining >= 0
                                    ? `${d.daysRemaining} day(s) remaining`
                                    : `${Math.abs(d.daysRemaining)} day(s) past`}
                                )
                              </li>
                            ))}
                          </ul>
                        )}
                        <CompactSourceLine
                          source={decisionResult.findingSources.limitation}
                          referenceDate={effectiveRefDate}
                        />
                      </article>
                    </div>
                  </section>

                  <section className="ccer-card" aria-labelledby="ccer-state-heading">
                    <h2 id="ccer-state-heading">
                      Central, State, District & Local-Body Variations ({decisionResult.stateProfile.name})
                    </h2>
                    <div className="ccer-state-note">
                      <p>
                        <strong>State Commission:</strong>{' '}
                        {decisionResult.stateProfile.stateCommissionLabel}
                      </p>
                      <p>
                        <strong>Portal note:</strong> {decisionResult.stateProfile.portalNote}
                      </p>
                      <p>
                        <strong>Language & formatting:</strong>{' '}
                        {decisionResult.stateProfile.languageNote}
                      </p>
                      <p>
                        <strong>District / local support:</strong>{' '}
                        {decisionResult.stateProfile.localBodyNote}
                      </p>
                    </div>

                    <div className="ccer-tier-grid">
                      {decisionResult.authorityHierarchy.map((tier) => (
                        <article key={tier.level} className="ccer-tier-card">
                          <span className="ccer-tier-label">{tier.levelLabel}</span>
                          <h3>{tier.body}</h3>
                          <p>{tier.role}</p>
                          <p className="ccer-muted">
                            <strong>Boundary:</strong> {tier.caveat}
                          </p>
                          <CompactSourceLine
                            source={tier.source}
                            referenceDate={effectiveRefDate}
                          />
                        </article>
                      ))}
                    </div>
                  </section>

                  <section className="ccer-card" aria-labelledby="ccer-point-sources-heading">
                    <h2 id="ccer-point-sources-heading">Official Sources for This Check</h2>
                    <div className="ccer-source-grid">
                      {decisionResult.recommendedSources.map((source) => (
                        <SourceLinkCard
                          key={source.id}
                          source={source}
                          referenceDate={effectiveRefDate}
                          compact
                        />
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {activeTab === 'documents' && (
                <DocumentsAndDraftPanel
                  result={decisionResult}
                  readiness={readiness}
                  checkedIds={formState.checkedChecklistIds}
                  onToggleCheck={handleToggleCheck}
                  privateNote={formState.privateDraftNote}
                  onPrivateNoteChange={(val) => updateField('privateDraftNote', val)}
                  referenceDate={effectiveRefDate}
                />
              )}

              {activeTab === 'stages' && (
                <ProcessAndStatusPanel
                  referenceDate={effectiveRefDate}
                  stateId={formState.stateId}
                  forumLevel={decisionResult.forumLevel}
                  progressEntries={formState.progressEntries}
                  onAddEntry={handleAddProgressEntry}
                  onDeleteEntry={handleDeleteProgressEntry}
                />
              )}

              {activeTab === 'escalation' && (
                <EscalationAndSafetyPanel referenceDate={effectiveRefDate} />
              )}

              {activeTab === 'sources' && (
                <SourcesDirectoryPanel referenceDate={effectiveRefDate} />
              )}

              {activeTab === 'correction' && (
                <CorrectionReportPanel referenceDate={effectiveRefDate} />
              )}

              {activeTab === 'glossary' && <GlossaryPanel />}
              </div>
            </main>

            <footer className="ccer-footer">
              <p>{decisionResult.disclaimer}</p>
              <div className="ccer-footer__actions">
                {!showResetConfirm ? (
                  <button
                    type="button"
                    className="ccer-btn ccer-btn--danger-outline"
                    onClick={() => setShowResetConfirm(true)}
                  >
                    Clear local workspace data
                  </button>
                ) : (
                  <div className="ccer-confirm-group" role="group" aria-label="Confirm clearing local data">
                    <span>Clear all saved checklist items and private notes?</span>
                    <button
                      type="button"
                      className="ccer-btn ccer-btn--danger"
                      onClick={handleResetAll}
                    >
                      Yes, clear all
                    </button>
                    <button
                      type="button"
                      className="ccer-btn"
                      onClick={() => setShowResetConfirm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
