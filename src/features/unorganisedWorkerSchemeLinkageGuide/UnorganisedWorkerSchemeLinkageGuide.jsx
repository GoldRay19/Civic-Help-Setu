import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { GUIDE_META, WORKER_CATEGORIES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildRedactedExport,
  filterSources,
  getApplicableSchemes,
  resolveJurisdictionRoute,
} from './engine.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getCopy } from './translations.js';
import {
  CorrectionReportPanel,
  EscalationPanel,
  DocumentsPanel,
  NavigatorPanel,
  SchemesPanel,
  SourcesPanel,
  StagesPanel,
} from './GuidePanels.jsx';
import './workspace.css';

const DEFAULT_STATE = {
  jurisdictionId: 'national_central',
  tierId: 'central',
  areaType: 'urban',
  workerCategoryId: 'general_unorganised',
  taskId: 'profile_correction',
  hasEshramUan: false,
  hasStateBoardCard: false,
  otpAccessLost: false,
  moneyDemanded: false,
  checkedDocIds: [],
  notes: '',
  followUpNote: '',
};

const DEFAULT_FILTERS = {
  tier: 'all',
  status: 'all',
  query: '',
};

const DEFAULT_CORRECTION = {
  issueType: 'outdated_url',
  geography: '',
  officialUrl: '',
  summary: '',
};

function triggerDownload(filename, mimeType, content) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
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
    // Ignore download failures in restricted test/browser contexts.
  }
}

export default function UnorganisedWorkerSchemeLinkageGuide({ initialViewState = 'ready' }) {
  const [lang, setLang] = useState('en');
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState('navigator');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true
  );
  const [guideState, setGuideState] = useState(() => {
    const saved = loadGuideState();
    return saved ? { ...DEFAULT_STATE, ...saved } : DEFAULT_STATE;
  });
  const [consentGiven, setConsentGiven] = useState(() => Boolean(loadGuideState()?.consentGiven));
  const [storageMessage, setStorageMessage] = useState('');
  const [sourceFilters, setSourceFilters] = useState(DEFAULT_FILTERS);
  const [correctionForm, setCorrectionForm] = useState(DEFAULT_CORRECTION);
  const [correctionResult, setCorrectionResult] = useState(null);

  const tabRefs = useRef([]);
  const copy = getCopy(lang);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const route = useMemo(() => resolveJurisdictionRoute(guideState), [guideState]);
  const checklist = useMemo(
    () =>
      buildDocumentChecklist({
        taskId: guideState.taskId,
        workerCategoryId: guideState.workerCategoryId,
        checkedDocIds: guideState.checkedDocIds,
      }),
    [guideState.taskId, guideState.workerCategoryId, guideState.checkedDocIds]
  );
  const schemes = useMemo(
    () => getApplicableSchemes(guideState.workerCategoryId),
    [guideState.workerCategoryId]
  );
  const filteredSources = useMemo(
    () =>
      filterSources({
        tier: sourceFilters.tier,
        status: sourceFilters.status,
        query: sourceFilters.query,
        jurisdictionId: guideState.jurisdictionId,
      }),
    [sourceFilters.tier, sourceFilters.status, sourceFilters.query, guideState.jurisdictionId]
  );
  const workerCategoryLabel =
    WORKER_CATEGORIES.find((w) => w.id === guideState.workerCategoryId)?.label ||
    WORKER_CATEGORIES[0].label;

  const updateField = (field, value) => {
    setGuideState((prev) => ({ ...prev, [field]: value }));
  };

  const toggleDoc = (docId) => {
    setGuideState((prev) => {
      const exists = prev.checkedDocIds.includes(docId);
      const checkedDocIds = exists
        ? prev.checkedDocIds.filter((id) => id !== docId)
        : [...prev.checkedDocIds, docId];
      return { ...prev, checkedDocIds };
    });
  };

  const handleConsentChange = (nextConsent) => {
    setConsentGiven(nextConsent);
    if (!nextConsent) {
      clearGuideState();
      setStorageMessage('Consent withdrawn. Local browser draft deleted.');
    } else {
      setStorageMessage('Local saving enabled. Press "Save Local Draft" to store redacted notes.');
    }
  };

  const handleSaveDraft = () => {
    const res = saveGuideState(guideState, { consentGiven });
    if (!res.saved) {
      setStorageMessage('Enable the consent checkbox before saving locally.');
      return;
    }
    const redactedNote =
      res.redactedFields.length > 0
        ? ` Redacted sensitive fields: ${res.redactedFields.join(', ')}.`
        : '';
    setStorageMessage(`Saved locally (${res.storageMode}).${redactedNote}`);
  };

  const handleClearDraft = () => {
    clearGuideState();
    setConsentGiven(false);
    setGuideState(DEFAULT_STATE);
    setStorageMessage('All local draft data cleared.');
  };

  const handleExport = (format) => {
    const exported = buildRedactedExport(guideState, format);
    triggerDownload(exported.filename, exported.mimeType, exported.content);
    setStorageMessage(`Prepared redacted ${format.toUpperCase()} export locally (not sent).`);
  };

  const handleCorrectionSubmit = () => {
    setCorrectionResult(buildCorrectionReportDraft(correctionForm));
  };

  const handleTabKeyDown = (event, index) => {
    const count = copy.tabs.length;
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = count - 1;

    if (nextIndex >= 0) {
      event.preventDefault();
      const nextTab = copy.tabs[nextIndex];
      setActiveTab(nextTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const activeContent = (
    <>
      <div className="uwg-tablist" role="tablist" aria-label="Guide sections">
        {copy.tabs.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`uwg-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`uwg-tabpanel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className={`uwg-tab${isSelected ? ' uwg-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        id={`uwg-tabpanel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`uwg-tab-${activeTab}`}
      >
        {activeTab === 'navigator' && (
          <NavigatorPanel state={guideState} onChange={updateField} route={route} />
        )}
        {activeTab === 'documents' && (
          <DocumentsPanel checklist={checklist} onToggleDoc={toggleDoc} route={route} />
        )}
        {activeTab === 'stages' && <StagesPanel />}
        {activeTab === 'schemes' && (
          <SchemesPanel schemes={schemes} workerCategoryLabel={workerCategoryLabel} />
        )}
        {activeTab === 'sources' && (
          <SourcesPanel
            sources={filteredSources}
            filters={sourceFilters}
            onFilterChange={(field, value) =>
              setSourceFilters((prev) => ({ ...prev, [field]: value }))
            }
            onResetFilters={() => setSourceFilters(DEFAULT_FILTERS)}
            emptyTitle={copy.emptyTitle}
            emptyMessage={copy.emptyMessage}
            resetLabel={copy.resetFilters}
          />
        )}
        {activeTab === 'escalation' && (
          <EscalationPanel
            state={guideState}
            onChange={updateField}
            consentGiven={consentGiven}
            onConsentChange={handleConsentChange}
            storageMessage={storageMessage}
            onSaveDraft={handleSaveDraft}
            onClearDraft={handleClearDraft}
            onExport={handleExport}
          />
        )}
        {activeTab === 'correction' && (
          <CorrectionReportPanel
            form={correctionForm}
            onFormChange={(field, value) =>
              setCorrectionForm((prev) => ({ ...prev, [field]: value }))
            }
            onSubmit={handleCorrectionSubmit}
            result={correctionResult}
            onDownloadDraft={() => {
              if (!correctionResult?.draft) return;
              triggerDownload(
                'unorganised-worker-correction-draft.json',
                'application/json;charset=utf-8',
                JSON.stringify(correctionResult.draft, null, 2)
              );
            }}
          />
        )}
      </div>
    </>
  );

  return (
    <div className="uwg-shell">
      <a href="#uwg-main" className="uwg-skip-link">
        {copy.skipLink}
      </a>
      <main id="uwg-main" className="uwg-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: copy.title },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="uwg-header-controls">
            <label htmlFor="uwg-lang" className="uwg-inline-label">
              {copy.languageLabel}
            </label>
            <select
              id="uwg-lang"
              className="uwg-select uwg-select--auto"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
            <span className="uwg-pill">Rule Snapshot: {GUIDE_META.ruleVersion}</span>
            <span className="uwg-pill">Ref Date: {GUIDE_META.referenceDate}</span>
          </div>
        </StandardPageHeader>

        {!isOnline && (
          <div className="uwg-alert uwg-alert--medium" role="status" aria-live="polite">
            <strong>Offline Mode</strong>
            <p>{copy.offlineBanner}</p>
          </div>
        )}

        <div className="uwg-disclaimer" role="note">
          <p>{GUIDE_META.disclaimer}</p>
          <p className="uwg-muted">{GUIDE_META.emergencyNotice}</p>
        </div>

        <AsyncStateContainer
          status={viewState}
          loadingProps={{
            title: copy.loadingTitle,
            message: copy.loadingMessage,
          }}
          emptyProps={{
            title: copy.emptyTitle,
            message: copy.emptyMessage,
            actionLabel: copy.resetFilters,
            onAction: () => {
              setSourceFilters(DEFAULT_FILTERS);
              setViewState('ready');
            },
          }}
          errorProps={{
            title: copy.errorTitle,
            message: copy.errorMessage,
            errorCode: 'LOCAL_VIEW',
            onRetry: () => setViewState('ready'),
          }}
        >
          {activeContent}
        </AsyncStateContainer>
      </main>
    </div>
  );
}
