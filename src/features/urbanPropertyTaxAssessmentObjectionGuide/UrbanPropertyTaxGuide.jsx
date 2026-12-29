import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { GUIDE_META, ILLUSTRATIVE_SAMPLE_INPUT } from './catalog.js';
import {
  buildEvidenceChecklist,
  buildObjectionDossierDraft,
  computeAssessmentEstimate,
  computeWorkflowProgress,
  discoverEligibleRebates,
  evaluateCategoryCorrection,
  exportDossierJson,
  exportPaymentsCsv,
  reconcilePayments,
  resolveMunicipalityProfile,
} from './engine.js';
import {
  AssessmentPanel,
  CategoryCorrectionPanel,
  ObjectionDraftPanel,
  OverviewPanel,
  RebatesPanel,
  ReconciliationPanel,
  SourcesAndGlossaryPanel,
} from './GuidePanels.jsx';
import { redactSensitiveText } from './privacy.js';
import {
  clearGuideState,
  createDefaultPersistedState,
  loadGuideState,
  saveGuideState,
} from './storage.js';
import { UI_STRINGS } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['overview', 'assessment', 'category', 'rebates', 'reconciliation', 'objection', 'sources'];

function downloadTextFile(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function UrbanPropertyTaxGuide() {
  const initialLoad = useMemo(() => loadGuideState(), []);
  const [persisted, setPersisted] = useState(initialLoad.state);
  const [viewStatus, setViewStatus] = useState('ready'); // 'ready' | 'loading' | 'error'
  const [errorBanner, setErrorBanner] = useState(
    initialLoad.recoveredFromError
      ? 'Saved local data was corrupted or from an older version and has been safely reset.'
      : '',
  );
  const [activeTab, setActiveTab] = useState('overview');
  const [liveMessage, setLiveMessage] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');
  const tabRefs = useRef([]);

  const [assessmentInput, setAssessmentInput] = useState({
    areaSqFt: '',
    baseRateOrValue: '',
    usageFactor: '',
    ageFactor: '',
    occupancyFactor: '',
    taxRatePercent: '',
    billedAnnualTax: '',
    claimedRebatePercent: '',
  });
  const [hasCalculated, setHasCalculated] = useState(false);

  const [categoryInput, setCategoryInput] = useState({
    currentCategory: 'residential_self_occupied',
    claimedCategory: 'residential_self_occupied',
    noticeDate: '',
    reasonIds: [],
  });

  const [rebateInput, setRebateInput] = useState({
    fullAnnualPayment: false,
    withinEarlyWindow: false,
    selfOccupied: true,
    residential: true,
    specialCategoryEligible: false,
    smallAreaEligible: false,
    ecoCompliance: false,
    exemptionCategory: false,
  });

  const [reconInput, setReconInput] = useState({
    demandAmount: '',
    arrearsAmount: '0',
    penaltyAmount: '0',
    targetFinancialYear: initialLoad.state.financialYear || '2026-27',
  });

  useEffect(() => {
    saveGuideState(persisted);
  }, [persisted]);

  const strings = UI_STRINGS[persisted.language] || UI_STRINGS.en;
  const { profile, isFallback } = useMemo(
    () => resolveMunicipalityProfile(persisted.municipalityId),
    [persisted.municipalityId],
  );

  const estimate = useMemo(
    () => (hasCalculated ? computeAssessmentEstimate(assessmentInput, profile) : null),
    [hasCalculated, assessmentInput, profile],
  );

  const categoryResult = useMemo(
    () => evaluateCategoryCorrection(categoryInput, profile),
    [categoryInput, profile],
  );

  const rebateEvaluation = useMemo(
    () => discoverEligibleRebates({ ...rebateInput, applicantRole: persisted.applicantRole }, profile),
    [rebateInput, persisted.applicantRole, profile],
  );

  const reconciliationResult = useMemo(() => {
    if (reconInput.demandAmount === '' && persisted.payments.length === 0) {
      return null;
    }
    return reconcilePayments({
      ...reconInput,
      demandAmount: reconInput.demandAmount === '' ? '0' : reconInput.demandAmount,
      payments: persisted.payments,
    });
  }, [reconInput, persisted.payments]);

  const checklist = useMemo(
    () =>
      buildEvidenceChecklist(
        {
          applicantRole: persisted.applicantRole,
          workflow: persisted.workflow,
          checkedIds: persisted.checkedEvidenceIds,
        },
        profile,
      ),
    [persisted.applicantRole, persisted.workflow, persisted.checkedEvidenceIds, profile],
  );

  const draftText = useMemo(
    () =>
      buildObjectionDossierDraft(
        {
          applicantRole: persisted.applicantRole,
          workflow: persisted.workflow,
          financialYear: persisted.financialYear,
          propertyNickname: persisted.propertyNickname,
          freeTextSummary: persisted.freeTextSummary,
          estimate,
          reconciliation: reconciliationResult,
          checklist,
        },
        profile,
      ),
    [persisted, estimate, reconciliationResult, checklist, profile],
  );

  const progress = useMemo(
    () =>
      computeWorkflowProgress({
        municipalitySelected: Boolean(profile),
        roleSelected: Boolean(persisted.applicantRole),
        estimateDone: estimate?.status === 'indicative_estimate',
        rebatesReviewed: persisted.rebatesReviewed,
        reconciliationDone: Boolean(reconciliationResult?.summary),
        checklistReadiness: checklist.readinessPercent,
      }),
    [profile, persisted.applicantRole, persisted.rebatesReviewed, estimate, reconciliationResult, checklist],
  );

  const announce = (msg) => {
    setLiveMessage(msg);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextIndex]?.focus();
      announce(`Switched to ${strings.tabs[nextKey]}`);
    }
  };

  const handleLoadSample = () => {
    setAssessmentInput({
      areaSqFt: ILLUSTRATIVE_SAMPLE_INPUT.areaSqFt,
      baseRateOrValue: ILLUSTRATIVE_SAMPLE_INPUT.baseRateOrValue,
      usageFactor: ILLUSTRATIVE_SAMPLE_INPUT.usageFactor,
      ageFactor: ILLUSTRATIVE_SAMPLE_INPUT.ageFactor,
      occupancyFactor: ILLUSTRATIVE_SAMPLE_INPUT.occupancyFactor,
      taxRatePercent: ILLUSTRATIVE_SAMPLE_INPUT.taxRatePercent,
      billedAnnualTax: ILLUSTRATIVE_SAMPLE_INPUT.billedAnnualTax,
      claimedRebatePercent: ILLUSTRATIVE_SAMPLE_INPUT.claimedRebatePercent,
    });
    setHasCalculated(true);
    announce('Loaded illustrative example numbers (not official municipal rates).');
  };

  const handleResetAll = () => {
    clearGuideState();
    const fresh = createDefaultPersistedState();
    setPersisted(fresh);
    setAssessmentInput({
      areaSqFt: '',
      baseRateOrValue: '',
      usageFactor: '',
      ageFactor: '',
      occupancyFactor: '',
      taxRatePercent: '',
      billedAnnualTax: '',
      claimedRebatePercent: '',
    });
    setHasCalculated(false);
    setCategoryInput({
      currentCategory: 'residential_self_occupied',
      claimedCategory: 'residential_self_occupied',
      noticeDate: '',
      reasonIds: [],
    });
    setReconInput({
      demandAmount: '',
      arrearsAmount: '0',
      penaltyAmount: '0',
      targetFinancialYear: fresh.financialYear,
    });
    setActiveTab('overview');
    setViewStatus('ready');
    setErrorBanner('');
    setCopyFeedback('');
    announce('All local data cleared.');
  };

  const handleCopyDraft = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(draftText);
        setCopyFeedback('Draft copied (redacted)');
      } else {
        setCopyFeedback('Clipboard unavailable — select and copy text manually');
      }
    } catch {
      setCopyFeedback('Clipboard unavailable — select and copy text manually');
    }
    announce('Draft copy action completed.');
  };

  const handleSaveCase = () => {
    const newCase = {
      id: `case-${Date.now()}`,
      title: `${profile.shortName} — ${persisted.workflow.replaceAll('_', ' ')}`,
      municipalityId: profile.id,
      applicantRole: persisted.applicantRole,
      workflow: persisted.workflow,
      stage: 'draft_prepared',
      financialYear: persisted.financialYear,
      note: redactSensitiveText(persisted.freeTextSummary || 'Prepared draft for citizen review.', { max: 500 }),
      createdAt: GUIDE_META.asOfDate,
    };
    setPersisted((prev) => ({
      ...prev,
      cases: [newCase, ...prev.cases].slice(0, 30),
    }));
    setCopyFeedback('Saved redacted local follow-up entry');
    announce('Saved local follow-up entry.');
  };

  const handleReloadReference = () => {
    setViewStatus('loading');
    announce('Reloading local reference data');
    setTimeout(() => {
      setViewStatus('ready');
      announce('Reference data ready.');
    }, 250);
  };

  const handleRetryFromError = () => {
    setViewStatus('ready');
    setErrorBanner('');
    announce('Recovered from error state.');
  };

  return (
    <main className="uptg-page" id="main-content">
      <a href="#uptg-workspace-panel" className="uptg-skip-link">
        Skip to active workflow step
      </a>

      <div className="uptg-print-only">
        <strong>{strings.title}</strong> — {profile.state} ({profile.municipality}) • Reference date: {GUIDE_META.asOfDate} • {GUIDE_META.disclaimer}
      </div>

      <StandardPageHeader
        eyebrow={strings.eyebrow}
        title={strings.title}
        subtitle={strings.subtitle}
        badgeText={strings.independentBadge}
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Urban Property Tax Guide' },
        ]}
      >
        <div className="uptg-header-actions">
          <button
            type="button"
            className="uptg-btn uptg-btn--secondary"
            onClick={() =>
              setPersisted((prev) => ({
                ...prev,
                language: prev.language === 'en' ? 'hi' : 'en',
              }))
            }
          >
            {strings.langToggle}
          </button>
          <button
            type="button"
            className="uptg-btn uptg-btn--secondary"
            onClick={handleReloadReference}
          >
            {strings.simulateLoadingBtn}
          </button>
          <button
            type="button"
            className="uptg-btn uptg-btn--secondary"
            onClick={() => setViewStatus('error')}
          >
            {strings.simulateErrorBtn}
          </button>
          <button
            type="button"
            className="uptg-btn uptg-btn--secondary"
            onClick={() => window.print()}
          >
            {strings.printBtn}
          </button>
          <button
            type="button"
            className="uptg-btn uptg-btn--danger"
            onClick={handleResetAll}
          >
            {strings.resetBtn}
          </button>
        </div>
      </StandardPageHeader>

      <div className="uptg-notice-banner uptg-notice-banner--safeguard" role="note">
        <strong>Independent Civic Assistance:</strong> {GUIDE_META.disclaimer}
        <br />
        <strong>Privacy Notice:</strong> {GUIDE_META.privacyNotice}
      </div>

      {errorBanner && (
        <div className="uptg-notice-banner uptg-notice-banner--warning" role="alert">
          {errorBanner}
        </div>
      )}

      <div className="uptg-progress-card" aria-label="Workflow readiness">
        <div className="uptg-progress-meta">
          <span>
            <strong>Workflow readiness:</strong> {progress.completed}/{progress.total} milestones ({progress.percent}%)
          </span>
          <span>
            {strings.jurisdictionLabel}: <strong>{profile.shortName}</strong> • Role:{' '}
            <strong>{persisted.applicantRole === 'authorised_representative' ? strings.repRole : strings.ownerRole}</strong>{' '}
            • Rule v{GUIDE_META.ruleVersion}
          </span>
        </div>
        <div
          className="uptg-progress-track"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Workflow completion percentage"
        >
          <div className="uptg-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>
      </div>

      <div className="uptg-sr-only" role="status" aria-live="polite">
        {liveMessage}
      </div>

      {viewStatus === 'loading' && (
        <LoadingState
          title="Loading property tax reference guide"
          message="Checking municipality rules, verification dates, and privacy guards..."
        />
      )}

      {viewStatus === 'error' && (
        <ErrorState
          title="Reference workspace encountered a simulated error"
          message="Could not refresh the municipal reference snapshot. No personal or tax data was lost or sent anywhere."
          errorCode="REFERENCE_UNAVAILABLE"
          onRetry={handleRetryFromError}
          retryLabel="Restore Workspace"
        />
      )}

      {viewStatus === 'ready' && (
        <>
          <div className="uptg-tablist" role="tablist" aria-label="Property tax guide steps">
            {TAB_KEYS.map((key, index) => (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`uptg-tab-${key}`}
                type="button"
                role="tab"
                className="uptg-tab"
                aria-selected={activeTab === key}
                aria-controls={`uptg-tabpanel-${key}`}
                tabIndex={activeTab === key ? 0 : -1}
                onClick={() => {
                  setActiveTab(key);
                  announce(`Switched to ${strings.tabs[key]}`);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {strings.tabs[key]}
              </button>
            ))}
          </div>

          <div
            id={`uptg-tabpanel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`uptg-tab-${activeTab}`}
            tabIndex={0}
          >
            <div id="uptg-workspace-panel">
              {activeTab === 'overview' && (
                <OverviewPanel
                  profile={profile}
                  isFallback={isFallback}
                  municipalityId={persisted.municipalityId}
                  onMunicipalityChange={(id) =>
                    setPersisted((prev) => ({ ...prev, municipalityId: id }))
                  }
                  applicantRole={persisted.applicantRole}
                  onRoleChange={(role) =>
                    setPersisted((prev) => ({ ...prev, applicantRole: role }))
                  }
                  workflow={persisted.workflow}
                  onWorkflowChange={(workflow) =>
                    setPersisted((prev) => ({ ...prev, workflow }))
                  }
                  financialYear={persisted.financialYear}
                  onFinancialYearChange={(financialYear) => {
                    setPersisted((prev) => ({ ...prev, financialYear }));
                    setReconInput((prev) => ({ ...prev, targetFinancialYear: financialYear }));
                  }}
                  onContinue={setActiveTab}
                  strings={strings}
                />
              )}

              {activeTab === 'assessment' && (
                <AssessmentPanel
                  profile={profile}
                  assessmentInput={assessmentInput}
                  onChange={(key, value) =>
                    setAssessmentInput((prev) => ({ ...prev, [key]: value }))
                  }
                  estimate={estimate}
                  onCalculate={() => {
                    setHasCalculated(true);
                    announce('Assessment calculation reviewed.');
                  }}
                  onLoadSample={handleLoadSample}
                  onContinue={setActiveTab}
                  strings={strings}
                />
              )}

              {activeTab === 'category' && (
                <CategoryCorrectionPanel
                  profile={profile}
                  input={categoryInput}
                  onChange={(key, value) =>
                    setCategoryInput((prev) => ({ ...prev, [key]: value }))
                  }
                  result={categoryResult}
                  onContinue={setActiveTab}
                  strings={strings}
                />
              )}

              {activeTab === 'rebates' && (
                <RebatesPanel
                  profile={profile}
                  rebateInput={rebateInput}
                  onChange={(key, value) =>
                    setRebateInput((prev) => ({ ...prev, [key]: value }))
                  }
                  evaluation={rebateEvaluation}
                  onMarkReviewed={() => {
                    setPersisted((prev) => ({ ...prev, rebatesReviewed: true }));
                    announce('Marked rebate eligibility review complete.');
                  }}
                  onContinue={setActiveTab}
                  strings={strings}
                />
              )}

              {activeTab === 'reconciliation' && (
                <ReconciliationPanel
                  profile={profile}
                  reconInput={reconInput}
                  onReconChange={(key, value) =>
                    setReconInput((prev) => ({ ...prev, [key]: value }))
                  }
                  payments={persisted.payments}
                  onAddPayment={(payment) => {
                    setPersisted((prev) => ({
                      ...prev,
                      payments: [
                        ...prev.payments,
                        {
                          ...payment,
                          label: redactSensitiveText(payment.label, { max: 100, multiline: false }),
                          note: redactSensitiveText(payment.note, { max: 200, multiline: false }),
                        },
                      ],
                    }));
                    announce('Added payment entry.');
                  }}
                  onRemovePayment={(id) => {
                    setPersisted((prev) => ({
                      ...prev,
                      payments: prev.payments.filter((p) => p.id !== id),
                    }));
                    announce('Removed payment entry.');
                  }}
                  result={reconciliationResult}
                  onExportCsv={() =>
                    downloadTextFile(
                      'property-tax-payments-redacted.csv',
                      exportPaymentsCsv(persisted.payments),
                      'text/csv;charset=utf-8',
                    )
                  }
                  onContinue={setActiveTab}
                  strings={strings}
                />
              )}

              {activeTab === 'objection' && (
                <ObjectionDraftPanel
                  profile={profile}
                  applicantRole={persisted.applicantRole}
                  checklist={checklist}
                  onToggleEvidence={(id) =>
                    setPersisted((prev) => {
                      const exists = prev.checkedEvidenceIds.includes(id);
                      return {
                        ...prev,
                        checkedEvidenceIds: exists
                          ? prev.checkedEvidenceIds.filter((x) => x !== id)
                          : [...prev.checkedEvidenceIds, id],
                      };
                    })
                  }
                  propertyNickname={persisted.propertyNickname}
                  onPropertyNicknameChange={(val) =>
                    setPersisted((prev) => ({ ...prev, propertyNickname: val }))
                  }
                  freeTextSummary={persisted.freeTextSummary}
                  onSummaryChange={(val) =>
                    setPersisted((prev) => ({ ...prev, freeTextSummary: val }))
                  }
                  draftText={draftText}
                  onCopyDraft={handleCopyDraft}
                  onDownloadJson={() =>
                    downloadTextFile(
                      'property-tax-objection-snapshot-redacted.json',
                      exportDossierJson({
                        municipalityId: profile.id,
                        applicantRole: persisted.applicantRole,
                        workflow: persisted.workflow,
                        financialYear: persisted.financialYear,
                        freeTextSummary: persisted.freeTextSummary,
                        estimate,
                        reconciliation: reconciliationResult,
                        checkedEvidenceIds: persisted.checkedEvidenceIds,
                      }),
                      'application/json;charset=utf-8',
                    )
                  }
                  onSaveCase={handleSaveCase}
                  cases={persisted.cases}
                  onDeleteCase={(id) =>
                    setPersisted((prev) => ({
                      ...prev,
                      cases: prev.cases.filter((c) => c.id !== id),
                    }))
                  }
                  copyFeedback={copyFeedback}
                  strings={strings}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesAndGlossaryPanel language={persisted.language} strings={strings} />
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
