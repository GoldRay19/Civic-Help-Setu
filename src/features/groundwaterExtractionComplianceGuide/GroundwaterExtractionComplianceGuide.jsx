import { useEffect, useMemo, useRef, useState } from 'react';
import { Droplets, ShieldCheck, WifiOff } from 'lucide-react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { GUIDE_META, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildChecklistCsv,
  buildChecklistForRoute,
  buildDraftExportJson,
  buildPlainTextSummary,
  parseAndValidateDraftJson,
  resolveJurisdictionRouting,
  validateDecisionInput,
} from './engine.js';
import {
  AuthorityDecisionPanel,
  DocumentPrepPanel,
  OfficialSourcesPanel,
  ProcessStagesPanel,
  ReportGapPanel,
  SafetyEscalationPanel,
} from './GuidePanels.jsx';
import { redactGroundwaterNote } from './privacy.js';
import { clearOptInDraft, readOptInDraft, writeOptInDraft } from './storage.js';
import { COPY } from './translations.js';
import './workspace.css';

const DEFAULT_DECISION = {
  stateId: 'karnataka',
  districtId: 'bengaluru_urban',
  userCategory: 'domestic_household',
  activityType: 'new_borewell',
  zoneStatus: 'over_exploited',
  dailyVolumeKld: '',
};

const TAB_IDS = ['route', 'docs', 'process', 'escalation', 'sources', 'report'];

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function GroundwaterExtractionComplianceGuide({
  offline: forcedOffline,
  initialStatus = 'ready',
  sources = OFFICIAL_SOURCES,
}) {
  const [status, setStatus] = useState(() => {
    if (initialStatus !== 'ready') return initialStatus;
    return Array.isArray(sources) && sources.length > 0 ? 'ready' : 'error';
  });
  const [retryCount, setRetryCount] = useState(0);
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [networkOffline, setNetworkOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );

  // Read any previously opted-in device draft once via lazy state initializer (zero refs in render).
  const [initialDraft] = useState(() => readOptInDraft());

  const [saveOptIn, setSaveOptIn] = useState(() => Boolean(initialDraft?.found && initialDraft?.ok));
  const [decision, setDecision] = useState(() => initialDraft?.data?.decision || DEFAULT_DECISION);
  const [checklistStatus, setChecklistStatus] = useState(
    () => initialDraft?.data?.checklistStatus || {},
  );
  const [caseLabel, setCaseLabel] = useState(() => initialDraft?.data?.caseLabel || '');
  const [privateNote, setPrivateNote] = useState(() => initialDraft?.data?.privateNote || '');
  const [statusMessage, setStatusMessage] = useState(() => initialDraft?.warning || '');
  const [importError, setImportError] = useState(
    () => (initialDraft?.found && !initialDraft?.ok ? initialDraft.error : ''),
  );
  const tabRefs = useRef([]);

  useEffect(() => {
    const onOnline = () => setNetworkOffline(false);
    const onOffline = () => setNetworkOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const offline = typeof forcedOffline === 'boolean' ? forcedOffline : networkOffline;
  const copy = COPY[lang] || COPY.en;

  const validation = useMemo(() => validateDecisionInput(decision), [decision]);
  const routing = useMemo(
    () => (validation.ok ? resolveJurisdictionRouting(decision, { sources }) : null),
    [decision, sources, validation.ok],
  );
  const checklist = useMemo(
    () => buildChecklistForRoute(decision, sources),
    [decision, sources],
  );

  const persistIfOptedIn = (nextState, enabled = saveOptIn) => {
    if (!enabled) return;
    const saved = writeOptInDraft(nextState);
    if (!saved.ok) setImportError(saved.error);
  };

  const handleDecisionChange = (nextDecision) => {
    setDecision(nextDecision);
    persistIfOptedIn({ decision: nextDecision, checklistStatus, caseLabel, privateNote });
  };

  const handleToggleChecklist = (itemId, nextValue) => {
    const nextChecklist = { ...checklistStatus, [itemId]: nextValue };
    setChecklistStatus(nextChecklist);
    persistIfOptedIn({ decision, checklistStatus: nextChecklist, caseLabel, privateNote });
  };

  const handleCaseLabelChange = (value) => {
    setCaseLabel(value);
    persistIfOptedIn({ decision, checklistStatus, caseLabel: value, privateNote });
  };

  const handlePrivateNoteChange = (value) => {
    setPrivateNote(value);
    persistIfOptedIn({ decision, checklistStatus, caseLabel, privateNote: value });
  };

  const handleToggleSaveOptIn = (checked) => {
    setSaveOptIn(checked);
    setImportError('');
    if (checked) {
      const saved = writeOptInDraft({ decision, checklistStatus, caseLabel, privateNote });
      setStatusMessage(
        saved.ok
          ? 'Saved sanitized draft on this device (localStorage opt-in enabled).'
          : '',
      );
      if (!saved.ok) setImportError(saved.error);
    } else {
      clearOptInDraft();
      setStatusMessage('Cleared device copy. Continuing in session-only mode.');
    }
  };

  const handleClearAll = () => {
    clearOptInDraft();
    setSaveOptIn(false);
    setDecision(DEFAULT_DECISION);
    setChecklistStatus({});
    setCaseLabel('');
    setPrivateNote('');
    setImportError('');
    setStatusMessage('All session notes and optional local draft data cleared.');
  };

  const handleExportJson = () => {
    const json = buildDraftExportJson({
      decision,
      checklistStatus,
      caseLabel,
      privateNote,
    });
    downloadTextFile('groundwater-private-draft.json', json, 'application/json');
    setStatusMessage('Downloaded redacted private draft (.json). Delete on shared devices after use.');
  };

  const handleExportTxt = () => {
    const text = buildPlainTextSummary(routing, checklist, checklistStatus);
    downloadTextFile('groundwater-safe-summary.txt', text, 'text/plain;charset=utf-8');
    setStatusMessage('Downloaded safe summary (.txt) — private notes and case labels omitted.');
  };

  const handleExportCsv = () => {
    const csv = buildChecklistCsv(checklist, checklistStatus, routing);
    downloadTextFile('groundwater-checklist.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage('Exported checklist (.csv) with formula neutralization and no private notes.');
  };

  const handleImportJson = async (file) => {
    setImportError('');
    setStatusMessage('');
    try {
      const rawText = await file.text();
      const parsed = parseAndValidateDraftJson(rawText, GUIDE_META.guideVersion);
      if (!parsed.ok) {
        setImportError(parsed.error);
        return;
      }
      setDecision(parsed.data.decision);
      setChecklistStatus(parsed.data.checklistStatus);
      setCaseLabel(redactGroundwaterNote(parsed.data.caseLabel, { max: 60, multiline: false }));
      setPrivateNote(redactGroundwaterNote(parsed.data.privateNote, { max: 500, multiline: true }));
      setStatusMessage(
        parsed.warning || 'Private draft restored into this session with redaction applied.',
      );
      if (saveOptIn) {
        writeOptInDraft(parsed.data);
      }
    } catch {
      setImportError('Could not read the selected file.');
    }
  };

  const handleRetryCatalog = () => {
    setRetryCount((prev) => prev + 1);
    if (Array.isArray(sources) && sources.length > 0) {
      setStatus('ready');
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex !== -1) {
      event.preventDefault();
      setActiveTab(TAB_IDS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const activeIdx = TAB_IDS.indexOf(activeTab);

  return (
    <main className="gwg-shell" aria-label={copy.title}>
      <div className="gwg-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          eyebrowIcon={<Droplets size={16} aria-hidden="true" />}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Groundwater Extraction & Borewell Guide' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={`v${GUIDE_META.guideVersion}`}
          badgeType="accent"
          align="left"
          maxWidth="820px"
        >
          <button
            type="button"
            className="gwg-btn"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {copy.langToggle}
          </button>
          <span className="gwg-verified-chip">
            Last catalog review: {GUIDE_META.lastReviewedDate}
          </span>
        </StandardPageHeader>

        {offline && (
          <div className="gwg-alert gwg-alert--warning" role="status" aria-live="polite">
            <WifiOff size={18} aria-hidden="true" />
            <p>{copy.offlineBanner}</p>
          </div>
        )}

        <div className="gwg-notice-grid">
          <div className="gwg-notice-card">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <strong>{copy.disclaimerTitle}</strong>
              <p>{copy.disclaimerBody}</p>
            </div>
          </div>
          <div className="gwg-notice-card">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <strong>{copy.privacyTitle}</strong>
              <p>{copy.privacyBody}</p>
            </div>
          </div>
        </div>

        {status === 'loading' && (
          <LoadingState title={copy.loadingTitle} message={copy.loadingMsg} />
        )}

        {status === 'error' && (
          <ErrorState
            title={copy.errorTitle}
            message="The reference source catalog could not be validated. Retry to re-check local records."
            errorCode="CATALOG_UNAVAILABLE"
            onRetry={handleRetryCatalog}
            retryLabel={copy.recheckBtn}
            retryCount={retryCount}
            maxRetries={3}
          />
        )}

        {status === 'ready' && (
          <>
            <div className="gwg-tablist" role="tablist" aria-label="Groundwater guide workflow steps">
              {TAB_IDS.map((tabId, index) => (
                <button
                  key={tabId}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`gwg-tab-${tabId}`}
                  type="button"
                  role="tab"
                  className={`gwg-tab${activeTab === tabId ? ' is-active' : ''}`}
                  aria-selected={activeTab === tabId}
                  aria-controls={`gwg-panel-${tabId}`}
                  tabIndex={activeTab === tabId ? 0 : -1}
                  onClick={() => setActiveTab(tabId)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[tabId]}
                </button>
              ))}
            </div>

            <div
              id={`gwg-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`gwg-tab-${activeTab}`}
              className="gwg-tabpanel"
            >
              {activeTab === 'route' && (
                <AuthorityDecisionPanel
                  decision={decision}
                  onDecisionChange={handleDecisionChange}
                  validationErrors={validation.errors}
                  routing={routing}
                  onNext={() => setActiveTab('docs')}
                />
              )}

              {activeTab === 'docs' && (
                <DocumentPrepPanel
                  copy={copy}
                  routing={routing}
                  checklist={checklist}
                  checklistStatus={checklistStatus}
                  onToggleChecklist={handleToggleChecklist}
                  caseLabel={caseLabel}
                  onCaseLabelChange={handleCaseLabelChange}
                  privateNote={privateNote}
                  onPrivateNoteChange={handlePrivateNoteChange}
                  saveOptIn={saveOptIn}
                  onToggleSaveOptIn={handleToggleSaveOptIn}
                  onExportJson={handleExportJson}
                  onExportTxt={handleExportTxt}
                  onExportCsv={handleExportCsv}
                  onImportJson={handleImportJson}
                  onClearAll={handleClearAll}
                  statusMessage={statusMessage}
                  importError={importError}
                />
              )}

              {activeTab === 'process' && <ProcessStagesPanel />}

              {activeTab === 'escalation' && <SafetyEscalationPanel />}

              {activeTab === 'sources' && <OfficialSourcesPanel />}

              {activeTab === 'report' && <ReportGapPanel copy={copy} />}
            </div>

            <nav className="gwg-step-nav" aria-label="Step navigation">
              <button
                type="button"
                className="gwg-btn"
                disabled={activeIdx <= 0}
                onClick={() => setActiveTab(TAB_IDS[activeIdx - 1])}
              >
                {copy.prevStep}
              </button>
              <span className="gwg-muted">
                Step {activeIdx + 1} of {TAB_IDS.length}
              </span>
              <button
                type="button"
                className="gwg-btn gwg-btn--primary"
                disabled={activeIdx >= TAB_IDS.length - 1}
                onClick={() => setActiveTab(TAB_IDS[activeIdx + 1])}
              >
                {copy.nextStep}
              </button>
            </nav>
          </>
        )}
      </div>
    </main>
  );
}
