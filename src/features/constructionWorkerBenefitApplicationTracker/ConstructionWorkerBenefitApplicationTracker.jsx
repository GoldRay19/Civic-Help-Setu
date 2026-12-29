/**
 * @file ConstructionWorkerBenefitApplicationTracker.jsx
 * @description Accessible, responsive end-to-end citizen navigator for
 * Construction Worker Welfare Board registration, renewal, education assistance,
 * maternity support, pension, and accident-benefit claims (#7273).
 *
 * Independent informational guide only — does not imply government affiliation,
 * submit applications, guarantee outcomes, or collect sensitive personal data.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { GUIDE_META } from './catalog.js';
import {
  evaluateEligibilityAndContribution,
  getDocumentChecklistForWorkflow,
  resolveEscalationPath,
} from './engine.js';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate, validateEligibilityInput } from './schema.js';
import { clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';
import {
  AppealEscalationPanel,
  ApplicationStageTrackerPanel,
  DocumentMatrixPanel,
  EligibilityAndContributionPanel,
  GlossaryPanel,
  ReportDataGapPanel,
  SourceRegistryPanel,
} from './TrackerPanels.jsx';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'eligibility',
  'documents',
  'tracker',
  'escalation',
  'sources',
  'gap',
  'glossary',
];

export default function ConstructionWorkerBenefitApplicationTracker({
  initialViewState = 'ready',
  initialTab = 'eligibility',
}) {
  const initialSaved = useMemo(() => loadTrackerState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'eligibility');
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [formState, setFormState] = useState(initialSaved);
  const [fieldErrors, setFieldErrors] = useState({});
  const [storageWarning, setStorageWarning] = useState('');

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
    const result = saveTrackerState(formState);
    if (!result.ok && result.error) {
      setStorageWarning(result.error);
    } else {
      setStorageWarning('');
    }
  }, [formState]);

  const evaluation = useMemo(
    () => evaluateEligibilityAndContribution(formState, effectiveRefDate),
    [formState, effectiveRefDate]
  );

  const docs = useMemo(
    () =>
      getDocumentChecklistForWorkflow({
        boardId: formState.boardId,
        benefitType: formState.benefitType,
      }),
    [formState.boardId, formState.benefitType]
  );

  const escalationSteps = useMemo(() => {
    const gap =
      formState.unpaidContributionMonths === ''
        ? null
        : Number(formState.unpaidContributionMonths);
    return resolveEscalationPath({
      boardId: formState.boardId,
      hasRejectionOrder: formState.hasRejectionOrder,
      contributionGapMonths: Number.isFinite(gap) ? gap : null,
    });
  }, [formState.boardId, formState.hasRejectionOrder, formState.unpaidContributionMonths]);

  const handleFieldChange = (field, value) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleCheck = () => {
    const validation = validateEligibilityInput(formState);
    setFieldErrors(validation.errors);
  };

  const handleReset = () => {
    setFormState(clearTrackerState());
    setFieldErrors({});
  };

  const handleToggleDoc = (docId) => {
    setFormState((prev) => {
      const exists = prev.checkedDocIds.includes(docId);
      const checkedDocIds = exists
        ? prev.checkedDocIds.filter((id) => id !== docId)
        : [...prev.checkedDocIds, docId];
      return { ...prev, checkedDocIds };
    });
  };

  const handleAddApplication = (entry) => {
    setFormState((prev) => ({
      ...prev,
      applications: [entry, ...prev.applications].slice(0, 50),
    }));
  };

  const handleUpdateStage = (id, stage) => {
    setFormState((prev) => ({
      ...prev,
      applications: prev.applications.map((item) =>
        item.id === id ? { ...item, stage, lastCheckedDate: effectiveRefDate } : item
      ),
    }));
  };

  const handleDeleteApplication = (id) => {
    setFormState((prev) => ({
      ...prev,
      applications: prev.applications.filter((item) => item.id !== id),
    }));
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
    setViewState('ready');
  };

  return (
    <div className="cwbat-shell">
      <a href="#cwbat-main" className="cwbat-skip-link">
        Skip to benefit tracker workspace
      </a>

      <div className="cwbat-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'BOCW Benefit Application Tracker' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={`Rules ${GUIDE_META.ruleVersion}`}
          badgeType="neutral"
        >
          <div className="cwbat-header-controls">
            <label className="cwbat-inline-field" htmlFor="cwbat-lang">
              <span>{copy.languageLabel}</span>
              <select
                id="cwbat-lang"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="cwbat-inline-field" htmlFor="cwbat-ref-date">
              <span>{copy.referenceDateLabel}</span>
              <input
                id="cwbat-ref-date"
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </label>
          </div>
        </StandardPageHeader>

        <div className="cwbat-banner cwbat-banner--safeguard" role="note">
          <strong>Important Safeguard:</strong> {copy.safeguardBanner}
        </div>

        {isOffline && (
          <div className="cwbat-banner cwbat-banner--offline" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        {storageWarning && (
          <div className="cwbat-banner cwbat-banner--warning" role="status" aria-live="polite">
            {storageWarning}
          </div>
        )}

        {viewState === 'loading' && (
          <LoadingState
            title="Loading BOCW Benefit Tracker"
            message="Preparing board rules, document matrices, and official source review dates..."
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to load tracker workspace"
            message="Cached welfare board guidance could not be initialized. Retry to reload the local informational view."
            errorCode="CWBAT_INIT"
            onRetry={handleRetry}
            retryLabel="Retry Workspace"
            retryCount={retryCount}
          />
        )}

        {viewState === 'ready' && (
          <main id="cwbat-main">
            <div className="cwbat-tablist" role="tablist" aria-label="BOCW tracker sections">
              {TAB_KEYS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`cwbat-tab-${key}`}
                  type="button"
                  role="tab"
                  className="cwbat-tab"
                  aria-selected={activeTab === key}
                  aria-controls={`cwbat-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              id={`cwbat-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`cwbat-tab-${activeTab}`}
            >
              {activeTab === 'eligibility' && (
                <EligibilityAndContributionPanel
                  copy={copy}
                  formState={formState}
                  fieldErrors={fieldErrors}
                  evaluation={evaluation}
                  docs={docs}
                  onFieldChange={handleFieldChange}
                  onCheck={handleCheck}
                  onReset={handleReset}
                />
              )}

              {activeTab === 'documents' && (
                <DocumentMatrixPanel
                  board={evaluation.board}
                  benefit={evaluation.benefit}
                  docs={docs}
                  checkedDocIds={formState.checkedDocIds}
                  onToggleDoc={handleToggleDoc}
                />
              )}

              {activeTab === 'tracker' && (
                <ApplicationStageTrackerPanel
                  copy={copy}
                  defaultBoardId={formState.boardId}
                  defaultBenefitType={formState.benefitType}
                  applications={formState.applications}
                  referenceDate={effectiveRefDate}
                  onAddApplication={handleAddApplication}
                  onUpdateStage={handleUpdateStage}
                  onDeleteApplication={handleDeleteApplication}
                />
              )}

              {activeTab === 'escalation' && (
                <AppealEscalationPanel
                  board={evaluation.board}
                  hasRejectionOrder={formState.hasRejectionOrder}
                  onToggleRejectionOrder={(checked) => handleFieldChange('hasRejectionOrder', checked)}
                  escalationSteps={escalationSteps}
                />
              )}

              {activeTab === 'sources' && (
                <SourceRegistryPanel referenceDate={effectiveRefDate} />
              )}

              {activeTab === 'gap' && (
                <ReportDataGapPanel defaultBoardId={formState.boardId} />
              )}

              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>

            <p className="cwbat-meta" style={{ marginTop: '1.2rem' }}>
              {copy.verifyOnPortalNote}
            </p>
          </main>
        )}
      </div>
    </div>
  );
}
