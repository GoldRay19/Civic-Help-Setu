/**
 * @file StateBusPassEligibilityRulesEngine.jsx
 * @description State and operator-aware bus pass eligibility, renewal,
 * rejection, and correction rules engine (#7286). Independent informational
 * platform — never implies government affiliation, never submits applications,
 * never guarantees outcomes, and never collects sensitive personal data.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CARD_STATUS_META,
  OPERATORS,
  PASS_CATEGORY_META,
  RULES_ENGINE_META,
  SERVICE_CLASS_META,
  WORKFLOW_META,
} from './catalog.js';
import { evaluateEligibility } from './engine.js';
import {
  DocumentVariantsPanel,
  EligibilityAndRulesPanel,
  GlossaryPanel,
  RejectionCorrectionPanel,
  RenewalPlannerPanel,
  ReportGapPanel,
  RuleVersionsAndSourcesPanel,
} from './NavigatorPanels.jsx';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import {
  clearWorkspaceState,
  getDefaultWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['eligibility', 'documents', 'renewal', 'correction', 'sources', 'gap', 'glossary'];

export default function StateBusPassEligibilityRulesEngine({
  initialViewState = 'ready',
  initialTab = 'eligibility',
}) {
  const initialLoaded = useMemo(() => loadWorkspaceState(), []);
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'eligibility',
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [workspaceState, setWorkspaceState] = useState(initialLoaded.state);
  const [storageNotice, setStorageNotice] = useState(initialLoaded.storageError || '');
  const [announcement, setAnnouncement] = useState('');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );

  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const effectiveReferenceDate = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;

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
    const result = saveWorkspaceState(workspaceState);
    if (result.error) {
      setStorageNotice(result.error);
    }
  }, [workspaceState]);

  const evaluation = useMemo(
    () =>
      evaluateEligibility(
        {
          operatorId: workspaceState.operatorId,
          passCategory: workspaceState.passCategory,
          workflow: workspaceState.workflow,
          serviceClass: workspaceState.serviceClass,
          cardStatus: workspaceState.cardStatus,
          domicileStatus: workspaceState.domicileStatus,
          studentMode: workspaceState.studentMode,
          hasInstitutionAttestation: workspaceState.hasInstitutionAttestation,
          applicantAge: workspaceState.applicantAge,
          disabilityPercent: workspaceState.disabilityPercent,
          disabilityCertType: workspaceState.disabilityCertType,
          needsEscort: workspaceState.needsEscort,
          expiryDate: workspaceState.expiryDate,
          referenceDate,
        },
        null,
      ),
    [workspaceState, referenceDate],
  );

  const updateField = (field, value) => {
    setWorkspaceState((prev) => ({ ...prev, [field]: value }));
  };

  const handleToggleDoc = (docId) => {
    setWorkspaceState((prev) => {
      const exists = prev.checkedDocIds.includes(docId);
      return {
        ...prev,
        checkedDocIds: exists
          ? prev.checkedDocIds.filter((id) => id !== docId)
          : [...prev.checkedDocIds, docId],
      };
    });
  };

  const handleSaveDraft = (draft) => {
    setWorkspaceState((prev) => ({
      ...prev,
      savedCorrectionDrafts: [draft, ...prev.savedCorrectionDrafts].slice(0, 20),
    }));
  };

  const handleDeleteDraft = (draftId) => {
    setWorkspaceState((prev) => ({
      ...prev,
      savedCorrectionDrafts: prev.savedCorrectionDrafts.filter((item) => item.id !== draftId),
    }));
    setAnnouncement('Deleted local correction draft.');
  };

  const handleClearLocalData = () => {
    const res = clearWorkspaceState();
    setWorkspaceState(getDefaultWorkspaceState());
    setReferenceDate(DEFAULT_REFERENCE_DATE);
    setStorageNotice(res.error || 'Cleared local selections and drafts from this browser.');
    setAnnouncement('Cleared all local bus pass selections and drafts.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setViewState('ready');
    setAnnouncement('Reloaded local bus pass rules engine.');
  };

  const validationErrors = evaluation.validationErrors || {};

  return (
    <div className="sbp-shell">
      <a href="#sbp-main-workspace" className="sbp-skip-link">
        {copy.skipLink}
      </a>
      <div className="sbp-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'State Bus Pass Rules Engine' },
          ]}
        >
          <div className="sbp-header-controls">
            <label className="sbp-inline-control">
              <span>{copy.languageLabel}</span>
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                {SUPPORTED_LANGUAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="sbp-inline-control">
              <span>{copy.refDateLabel}</span>
              <input
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
                aria-invalid={Boolean(validationErrors.referenceDate)}
              />
            </label>
            <span className="sbp-chip">
              Engine v{RULES_ENGINE_META.engineVersion} · Catalog {RULES_ENGINE_META.lastCatalogReviewDate}
            </span>
          </div>
        </StandardPageHeader>

        <div className="sbp-banner sbp-banner--safeguard" role="note">
          <strong>{copy.safeguardTitle}:</strong> {copy.safeguardBody}
        </div>

        {isOffline && (
          <div className="sbp-banner sbp-banner--offline" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        {storageNotice && (
          <div className="sbp-banner sbp-banner--info" role="status" aria-live="polite">
            {storageNotice}
          </div>
        )}

        <div className="sbp-state-controls" aria-label={copy.stateControlsLabel}>
          <span className="sbp-meta">{copy.stateControlsLabel}:</span>
          <button
            type="button"
            className="sbp-btn sbp-btn--sm"
            aria-pressed={viewState === 'ready'}
            onClick={() => setViewState('ready')}
          >
            {copy.simulateReady}
          </button>
          <button
            type="button"
            className="sbp-btn sbp-btn--sm"
            aria-pressed={viewState === 'loading'}
            onClick={() => setViewState('loading')}
          >
            {copy.simulateLoading}
          </button>
          <button
            type="button"
            className="sbp-btn sbp-btn--sm"
            aria-pressed={viewState === 'empty'}
            onClick={() => setViewState('empty')}
          >
            {copy.simulateEmpty}
          </button>
          <button
            type="button"
            className="sbp-btn sbp-btn--sm"
            aria-pressed={viewState === 'error'}
            onClick={() => setViewState('error')}
          >
            {copy.simulateError}
          </button>
        </div>

        <p className="sbp-sr-only" role="status" aria-live="polite">
          {announcement}
        </p>

        <main id="sbp-main-workspace">
          {viewState === 'loading' && (
            <LoadingState
              title="Loading bus pass rules catalog"
              message="Evaluating versioned operator rules and official source freshness locally..."
            />
          )}

          {viewState === 'empty' && (
            <EmptyState
              title="No operator rule profile loaded"
              message="Choose a state or municipal bus operator to view eligibility rules, document variants, and renewal steps."
              actionLabel="Restore default operator view"
              onAction={() => setViewState('ready')}
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title="Unable to load rule snapshot"
              errorCode="SBP_RULES_READ"
              message="The simulated rule fetch failed. Retry to return to the cached local rules catalog — no data was sent or lost."
              retryCount={retryCount}
              onRetry={handleRetry}
            />
          )}

          {viewState === 'ready' && (
            <>
              <section className="sbp-card" aria-labelledby="sbp-form-heading">
                <h2 id="sbp-form-heading" className="sbp-section-title">
                  {copy.formHeading}
                </h2>
                <div className="sbp-form-grid">
                  <div className="sbp-field">
                    <label htmlFor="sbp-operator">{copy.operatorLabel}</label>
                    <select
                      id="sbp-operator"
                      value={workspaceState.operatorId}
                      onChange={(e) => updateField('operatorId', e.target.value)}
                      aria-invalid={Boolean(validationErrors.operatorId)}
                    >
                      {OPERATORS.map((op) => (
                        <option key={op.id} value={op.id}>
                          {op.code} — {op.state} ({op.jurisdiction})
                        </option>
                      ))}
                    </select>
                    {validationErrors.operatorId && (
                      <p className="sbp-field-error" role="alert">
                        {validationErrors.operatorId}
                      </p>
                    )}
                  </div>

                  <div className="sbp-field">
                    <label htmlFor="sbp-category">{copy.categoryLabel}</label>
                    <select
                      id="sbp-category"
                      value={workspaceState.passCategory}
                      onChange={(e) => updateField('passCategory', e.target.value)}
                    >
                      {Object.values(PASS_CATEGORY_META).map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sbp-field">
                    <label htmlFor="sbp-workflow">{copy.workflowLabel}</label>
                    <select
                      id="sbp-workflow"
                      value={workspaceState.workflow}
                      onChange={(e) => updateField('workflow', e.target.value)}
                    >
                      {Object.values(WORKFLOW_META).map((wf) => (
                        <option key={wf.id} value={wf.id}>
                          {wf.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sbp-field">
                    <label htmlFor="sbp-service-class">{copy.serviceClassLabel}</label>
                    <select
                      id="sbp-service-class"
                      value={workspaceState.serviceClass}
                      onChange={(e) => updateField('serviceClass', e.target.value)}
                    >
                      {Object.values(SERVICE_CLASS_META).map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sbp-field">
                    <label htmlFor="sbp-card-status">{copy.cardStatusLabel}</label>
                    <select
                      id="sbp-card-status"
                      value={workspaceState.cardStatus}
                      onChange={(e) => updateField('cardStatus', e.target.value)}
                    >
                      {Object.entries(CARD_STATUS_META).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sbp-field">
                    <label htmlFor="sbp-domicile">{copy.domicileLabel}</label>
                    <select
                      id="sbp-domicile"
                      value={workspaceState.domicileStatus}
                      onChange={(e) => updateField('domicileStatus', e.target.value)}
                    >
                      <option value="state_resident">Resident of operator state</option>
                      <option value="out_of_state">Out-of-state resident</option>
                      <option value="unknown">Unsure / not verified</option>
                    </select>
                  </div>

                  {workspaceState.passCategory === 'student' && (
                    <>
                      <div className="sbp-field">
                        <label htmlFor="sbp-student-mode">{copy.studentModeLabel}</label>
                        <select
                          id="sbp-student-mode"
                          value={workspaceState.studentMode}
                          onChange={(e) => updateField('studentMode', e.target.value)}
                        >
                          <option value="regular_recognized">Regular / recognized school, college, ITI, or university</option>
                          <option value="distance_or_open">Distance / open learning course</option>
                          <option value="coaching_private">Private coaching institute</option>
                          <option value="unknown">Unsure</option>
                        </select>
                      </div>
                      <div className="sbp-field sbp-field--align-end">
                        <label className="sbp-check-label">
                          <input
                            type="checkbox"
                            checked={workspaceState.hasInstitutionAttestation}
                            onChange={(e) =>
                              updateField('hasInstitutionAttestation', e.target.checked)
                            }
                          />
                          <span>{copy.attestationLabel}</span>
                        </label>
                      </div>
                    </>
                  )}

                  {workspaceState.passCategory === 'senior_citizen' && (
                    <div className="sbp-field">
                      <label htmlFor="sbp-age">{copy.ageLabel}</label>
                      <input
                        id="sbp-age"
                        type="number"
                        min={1}
                        max={120}
                        inputMode="numeric"
                        placeholder="Leave blank if unsure"
                        value={workspaceState.applicantAge}
                        onChange={(e) => updateField('applicantAge', e.target.value)}
                        aria-invalid={Boolean(validationErrors.applicantAge)}
                        aria-describedby={
                          validationErrors.applicantAge ? 'sbp-age-err' : undefined
                        }
                      />
                      {validationErrors.applicantAge && (
                        <p id="sbp-age-err" className="sbp-field-error" role="alert">
                          {validationErrors.applicantAge}
                        </p>
                      )}
                    </div>
                  )}

                  {workspaceState.passCategory === 'disability' && (
                    <>
                      <div className="sbp-field">
                        <label htmlFor="sbp-disability-pct">{copy.disabilityPctLabel}</label>
                        <input
                          id="sbp-disability-pct"
                          type="number"
                          min={0}
                          max={100}
                          inputMode="decimal"
                          placeholder="e.g., 40"
                          value={workspaceState.disabilityPercent}
                          onChange={(e) => updateField('disabilityPercent', e.target.value)}
                          aria-invalid={Boolean(validationErrors.disabilityPercent)}
                          aria-describedby={
                            validationErrors.disabilityPercent
                              ? 'sbp-disability-pct-err'
                              : undefined
                          }
                        />
                        {validationErrors.disabilityPercent && (
                          <p id="sbp-disability-pct-err" className="sbp-field-error" role="alert">
                            {validationErrors.disabilityPercent}
                          </p>
                        )}
                      </div>
                      <div className="sbp-field">
                        <label htmlFor="sbp-disability-cert">{copy.disabilityCertLabel}</label>
                        <select
                          id="sbp-disability-cert"
                          value={workspaceState.disabilityCertType}
                          onChange={(e) => updateField('disabilityCertType', e.target.value)}
                        >
                          <option value="permanent_udid">Permanent UDID / Swavlamban Card</option>
                          <option value="temporary_udid_valid">Temporary UDID (currently valid)</option>
                          <option value="temporary_udid_expired">Temporary UDID / medical certificate (expired)</option>
                          <option value="state_board_only">State medical board / SADAREM only</option>
                          <option value="missing_or_unknown">Missing / unsure</option>
                        </select>
                      </div>
                      <div className="sbp-field sbp-field--full">
                        <label className="sbp-check-label">
                          <input
                            type="checkbox"
                            checked={workspaceState.needsEscort}
                            onChange={(e) => updateField('needsEscort', e.target.checked)}
                          />
                          <span>{copy.escortLabel}</span>
                        </label>
                      </div>
                    </>
                  )}

                  <div className="sbp-field">
                    <label htmlFor="sbp-expiry">{copy.expiryLabel}</label>
                    <input
                      id="sbp-expiry"
                      type="date"
                      value={workspaceState.expiryDate}
                      onChange={(e) => updateField('expiryDate', e.target.value)}
                      aria-invalid={Boolean(validationErrors.expiryDate)}
                      aria-describedby={
                        validationErrors.expiryDate ? 'sbp-expiry-err' : undefined
                      }
                    />
                    {validationErrors.expiryDate && (
                      <p id="sbp-expiry-err" className="sbp-field-error" role="alert">
                        {validationErrors.expiryDate}
                      </p>
                    )}
                  </div>
                </div>

                {validationErrors.referenceDate && (
                  <p className="sbp-field-error" role="alert">
                    {validationErrors.referenceDate}
                  </p>
                )}

                <div className="sbp-form-footer">
                  <label className="sbp-check-label">
                    <input
                      type="checkbox"
                      checked={workspaceState.persistLocally}
                      onChange={(e) => updateField('persistLocally', e.target.checked)}
                    />
                    <span>{copy.persistLabel}</span>
                  </label>
                  <div className="sbp-actions">
                    <button
                      type="button"
                      className="sbp-btn sbp-btn--primary"
                      onClick={() => {
                        setActiveTab('eligibility');
                        setAnnouncement('Displayed evaluated eligibility rules and verdict.');
                      }}
                    >
                      {copy.evaluateBtn}
                    </button>
                    <button type="button" className="sbp-btn" onClick={handleClearLocalData}>
                      {copy.clearLocalBtn}
                    </button>
                  </div>
                </div>
              </section>

              <div className="sbp-tablist" role="tablist" aria-label="Bus pass rules sections">
                {TAB_KEYS.map((key, index) => (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`sbp-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    aria-controls={`sbp-panel-${key}`}
                    tabIndex={activeTab === key ? 0 : -1}
                    className={`sbp-tab${activeTab === key ? ' is-active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                ))}
              </div>

              {activeTab === 'eligibility' && (
                <div
                  id="sbp-panel-eligibility"
                  role="tabpanel"
                  aria-labelledby="sbp-tab-eligibility"
                >
                  <EligibilityAndRulesPanel
                    evaluation={evaluation}
                    inputs={workspaceState}
                    onAnnounce={setAnnouncement}
                  />
                </div>
              )}

              {activeTab === 'documents' && (
                <div
                  id="sbp-panel-documents"
                  role="tabpanel"
                  aria-labelledby="sbp-tab-documents"
                >
                  <DocumentVariantsPanel
                    variants={evaluation.documentVariants}
                    checkedDocIds={workspaceState.checkedDocIds}
                    onToggleDoc={handleToggleDoc}
                    categoryLabel={
                      PASS_CATEGORY_META[workspaceState.passCategory]?.label ||
                      workspaceState.passCategory
                    }
                  />
                </div>
              )}

              {activeTab === 'renewal' && (
                <div id="sbp-panel-renewal" role="tabpanel" aria-labelledby="sbp-tab-renewal">
                  <RenewalPlannerPanel
                    renewalPlan={evaluation.renewalPlan}
                    expiryDate={workspaceState.expiryDate}
                    onExpiryDateChange={(val) => updateField('expiryDate', val)}
                    expiryError={validationErrors.expiryDate}
                  />
                </div>
              )}

              {activeTab === 'correction' && (
                <div
                  id="sbp-panel-correction"
                  role="tabpanel"
                  aria-labelledby="sbp-tab-correction"
                >
                  <RejectionCorrectionPanel
                    operatorId={workspaceState.operatorId}
                    passCategory={workspaceState.passCategory}
                    selectedIssueCode={workspaceState.selectedRejectionCode}
                    onIssueCodeChange={(val) => updateField('selectedRejectionCode', val)}
                    savedDrafts={workspaceState.savedCorrectionDrafts}
                    onSaveDraft={handleSaveDraft}
                    onDeleteDraft={handleDeleteDraft}
                    referenceDate={effectiveReferenceDate}
                    onAnnounce={setAnnouncement}
                  />
                </div>
              )}

              {activeTab === 'sources' && (
                <div id="sbp-panel-sources" role="tabpanel" aria-labelledby="sbp-tab-sources">
                  <RuleVersionsAndSourcesPanel
                    passCategory={workspaceState.passCategory}
                    referenceDate={effectiveReferenceDate}
                  />
                </div>
              )}

              {activeTab === 'gap' && (
                <div id="sbp-panel-gap" role="tabpanel" aria-labelledby="sbp-tab-gap">
                  <ReportGapPanel
                    defaultOperatorId={workspaceState.operatorId}
                    onAnnounce={setAnnouncement}
                  />
                </div>
              )}

              {activeTab === 'glossary' && (
                <div id="sbp-panel-glossary" role="tabpanel" aria-labelledby="sbp-tab-glossary">
                  <GlossaryPanel />
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
