import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Globe,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  GUIDE_META,
  STATES_AND_JURISDICTIONS,
} from './catalog.js';
import {
  buildDocumentChecklist,
  evaluateEligibility,
  exportMilestonesAsCsv,
  exportWorkspaceAsJson,
  filterSchemes,
  getJurisdictionProfile,
  reconcileDisbursement,
} from './engine.js';
import {
  DiscoverAndEligibilityPanel,
  DocumentsChecklistPanel,
  LifecycleAndCorrectionsPanel,
  ReconciliationPanel,
  SourcesAndUpdatesPanel,
} from './LifecyclePanels.jsx';
import { redactScholarshipText } from './privacy.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { getCopy } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['discover', 'documents', 'lifecycle', 'reconcile', 'sources'];

function triggerDownload(filename, content, mimeType) {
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
  } catch {
    // Gracefully skip downloads in non-DOM or restricted environments.
  }
}

export default function StateScholarshipLifecycleNavigator() {
  const initialLoad = useMemo(() => loadWorkspaceState(), []);
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('discover');
  const [stateCode, setStateCode] = useState(initialLoad.state.stateCode || 'MH');
  const [checkedDocs, setCheckedDocs] = useState(initialLoad.state.checkedDocs || {});
  const [milestones, setMilestones] = useState(initialLoad.state.milestones || []);
  const [storageCorrupted, setStorageCorrupted] = useState(initialLoad.corrupted);
  const [usingMemoryFallback, setUsingMemoryFallback] = useState(initialLoad.usingMemoryFallback);
  const [statusMessage, setStatusMessage] = useState('');
  const [isRefreshingMetadata, setIsRefreshingMetadata] = useState(false);

  const [filters, setFilters] = useState({
    educationLevel: 'ALL',
    applicationType: 'ALL',
    query: '',
  });
  const [selectedSchemeId, setSelectedSchemeId] = useState('');
  const [docAppType, setDocAppType] = useState('fresh');

  const [eligibilityInput, setEligibilityInput] = useState({
    educationLevel: 'higher_education',
    applicationType: 'fresh',
    studyMode: 'regular',
    instituteRecognised: 'yes',
    annualIncomeInr: '',
    prevYearPercent: '',
    studyingOutsideDomicile: false,
    receivingOtherGovtScholarship: false,
    hasAadhaarSeededBank: true,
  });
  const [eligibilityResult, setEligibilityResult] = useState(null);

  const [reconcileInput, setReconcileInput] = useState({
    portalStage: 'pfms_sent',
    pfmsStatus: 'api_unavailable',
    bankStatus: 'not_checked',
    expectedAmountInr: '',
    receivedAmountInr: '',
    daysSinceLastUpdate: '',
  });
  const [reconcileResult, setReconcileResult] = useState(null);

  const tabRefs = useRef({});
  const copy = getCopy(lang);
  const jurisdiction = useMemo(() => getJurisdictionProfile(stateCode), [stateCode]);

  const filteredSchemes = useMemo(
    () => filterSchemes({ ...filters, stateCode }),
    [filters, stateCode],
  );

  const checklist = useMemo(
    () =>
      buildDocumentChecklist({
        stateCode,
        applicationType: docAppType,
        schemeId: selectedSchemeId,
        checkedMap: checkedDocs,
      }),
    [stateCode, docAppType, selectedSchemeId, checkedDocs],
  );

  useEffect(() => {
    const res = saveWorkspaceState({ stateCode, checkedDocs, milestones });
    if (res.usingMemoryFallback) {
      setUsingMemoryFallback(true);
    }
  }, [stateCode, checkedDocs, milestones]);

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TAB_KEYS[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  }

  function handleRunEligibility(event) {
    event.preventDefault();
    const result = evaluateEligibility({ ...eligibilityInput, stateCode });
    setEligibilityResult(result);
    if (result.ok) {
      setStatusMessage(`Eligibility evaluation completed: ${result.outcome.replaceAll('_', ' ')}.`);
    }
  }

  function handleRunReconcile(event) {
    event.preventDefault();
    const result = reconcileDisbursement({ ...reconcileInput, stateCode });
    setReconcileResult(result);
    if (result.ok) {
      setStatusMessage(`Payment reconciliation updated: ${result.title}.`);
    }
  }

  function handleToggleDoc(docId) {
    setCheckedDocs((prev) => ({ ...prev, [docId]: !prev[docId] }));
  }

  function handleResetDocs() {
    setCheckedDocs({});
    setStatusMessage('Document checklist selections cleared.');
  }

  function handleAddMilestone({ stage, date, stateCode: entryState, note }) {
    const entry = {
      id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      stage,
      date,
      stateCode: entryState,
      note: redactScholarshipText(note, { max: 500 }),
    };
    setMilestones((prev) => [entry, ...prev].slice(0, 100));
  }

  function handleDeleteMilestone(id) {
    setMilestones((prev) => prev.filter((item) => item.id !== id));
    setStatusMessage('Milestone note removed.');
  }

  function handleSelectSchemeForDocs(schemeId) {
    setSelectedSchemeId(schemeId);
    setActiveTab('documents');
    setStatusMessage('Filtered reusable document checklist to selected scheme.');
  }

  function handleClearLocalData() {
    const empty = clearWorkspaceState();
    setStateCode(empty.stateCode);
    setCheckedDocs(empty.checkedDocs);
    setMilestones(empty.milestones);
    setStorageCorrupted(false);
    setStatusMessage('All local checklist and milestone data cleared from this device.');
  }

  function handleExportJson() {
    const json = exportWorkspaceAsJson({ stateCode, checkedDocs, milestones });
    triggerDownload(
      `scholarship-lifecycle-${stateCode.toLowerCase()}.json`,
      json,
      'application/json;charset=utf-8',
    );
    setStatusMessage('Exported sanitized JSON workspace snapshot.');
  }

  function handleExportCsv() {
    const csv = exportMilestonesAsCsv(milestones);
    triggerDownload(
      `scholarship-milestones-${stateCode.toLowerCase()}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
    setStatusMessage('Exported redacted milestone log CSV.');
  }

  function handleCheckMetadata() {
    setIsRefreshingMetadata(true);
    setStatusMessage('');
    setTimeout(() => {
      setIsRefreshingMetadata(false);
      setStatusMessage(
        `Catalog rule version ${GUIDE_META.ruleVersion} reviewed as of ${GUIDE_META.referenceDate}. Live PFMS/state status APIs remain unavailable — check official portals directly.`,
      );
    }, 150);
  }

  return (
    <div className="ssl-shell">
      <a href="#ssl-main-workspace" className="ssl-skip-link">
        {copy.skipToContent}
      </a>

      <div className="ssl-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          eyebrowIcon={<ShieldCheck size={16} />}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={copy.badge}
          badgeType="accent"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'State Scholarship Lifecycle' },
          ]}
        >
          <div className="ssl-header-controls">
            <label className="ssl-control-inline">
              <Globe size={16} aria-hidden="true" />
              <span>{copy.languageLabel}</span>
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>

            <label className="ssl-control-inline">
              <span>{copy.stateLabel}</span>
              <select value={stateCode} onChange={(e) => setStateCode(e.target.value)}>
                {STATES_AND_JURISDICTIONS.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </StandardPageHeader>

        <section className="ssl-banner ssl-banner--info" aria-label={copy.disclaimerTitle}>
          <div className="ssl-banner-title">
            <AlertTriangle size={18} aria-hidden="true" />
            <strong>{copy.disclaimerTitle}</strong>
          </div>
          <p>{GUIDE_META.disclaimerShort}</p>
          <p className="ssl-banner-meta">
            Rule version <strong>{GUIDE_META.ruleVersion}</strong> · Reference date{' '}
            <strong>{GUIDE_META.referenceDate}</strong> · {copy.apiNotice}
          </p>
        </section>

        {storageCorrupted && (
          <ErrorState
            title="Saved local data could not be parsed"
            message="Corrupted browser storage was ignored so the workspace remains usable. You can reset local storage below."
            compact
          />
        )}

        {usingMemoryFallback && (
          <div className="ssl-callout ssl-callout--warning" role="status" aria-live="polite">
            Browser storage is unavailable in this session; checklist and milestone changes are kept in memory only.
          </div>
        )}

        <div className="ssl-toolbar" role="region" aria-label="Workspace actions">
          <button
            type="button"
            className="ssl-btn ssl-btn--secondary"
            onClick={handleCheckMetadata}
            disabled={isRefreshingMetadata}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {copy.simulateLoading}
          </button>
          <button type="button" className="ssl-btn ssl-btn--secondary" onClick={handleExportJson}>
            <Download size={15} aria-hidden="true" />
            {copy.exportJson}
          </button>
          <button
            type="button"
            className="ssl-btn ssl-btn--danger-outline"
            onClick={handleClearLocalData}
          >
            <Trash2 size={15} aria-hidden="true" />
            {copy.resetLocal}
          </button>
        </div>

        {isRefreshingMetadata && (
          <LoadingState
            title="Checking local catalog metadata"
            message="Validating dated source entries (no external government API is queried)."
            compact
          />
        )}

        {statusMessage && !isRefreshingMetadata && (
          <div className="ssl-callout ssl-callout--success" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        <main id="ssl-main-workspace">
          <div
            className="ssl-tablist"
            role="tablist"
            aria-label="Scholarship lifecycle sections"
          >
            {TAB_KEYS.map((key, index) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`ssl-tab-${key}`}
                  aria-selected={selected}
                  aria-controls={`ssl-panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`ssl-tab ${selected ? 'ssl-tab--active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={`ssl-panel-${activeTab}`}
            aria-labelledby={`ssl-tab-${activeTab}`}
            className="ssl-tabpanel"
          >
            {activeTab === 'discover' && (
              <DiscoverAndEligibilityPanel
                copy={copy}
                stateCode={stateCode}
                jurisdiction={jurisdiction}
                filters={filters}
                onFiltersChange={setFilters}
                filteredSchemes={filteredSchemes}
                onResetFilters={() =>
                  setFilters({ educationLevel: 'ALL', applicationType: 'ALL', query: '' })
                }
                eligibilityInput={eligibilityInput}
                onEligibilityChange={setEligibilityInput}
                onRunEligibility={handleRunEligibility}
                eligibilityResult={eligibilityResult}
                onSelectSchemeForDocs={handleSelectSchemeForDocs}
              />
            )}

            {activeTab === 'documents' && (
              <DocumentsChecklistPanel
                jurisdiction={jurisdiction}
                schemes={filteredSchemes}
                selectedSchemeId={selectedSchemeId}
                onSelectSchemeId={setSelectedSchemeId}
                applicationType={docAppType}
                onApplicationTypeChange={setDocAppType}
                checklist={checklist}
                onToggleDoc={handleToggleDoc}
                onResetChecks={handleResetDocs}
              />
            )}

            {activeTab === 'lifecycle' && (
              <LifecycleAndCorrectionsPanel
                stateCode={stateCode}
                jurisdiction={jurisdiction}
                milestones={milestones}
                onAddMilestone={handleAddMilestone}
                onDeleteMilestone={handleDeleteMilestone}
                onExportCsv={handleExportCsv}
              />
            )}

            {activeTab === 'reconcile' && (
              <ReconciliationPanel
                stateCode={stateCode}
                reconcileInput={reconcileInput}
                onReconcileChange={setReconcileInput}
                onRunReconcile={handleRunReconcile}
                reconcileResult={reconcileResult}
              />
            )}

            {activeTab === 'sources' && <SourcesAndUpdatesPanel stateCode={stateCode} />}
          </div>
        </main>
      </div>
    </div>
  );
}
