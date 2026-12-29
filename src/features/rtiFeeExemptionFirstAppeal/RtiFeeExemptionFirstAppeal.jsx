/**
 * @file RtiFeeExemptionFirstAppeal.jsx
 * @description Main responsive, keyboard- and screen-reader-accessible workflow
 * for the RTI Application Fee Exemption and First Appeal Preparation Assistant (#7306).
 *
 * Includes both Citizen Assistant and Administrator Source Maintenance views.
 * Independent informational platform — never files RTIs, implies government
 * affiliation, guarantees outcomes, or claims live portal status.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  AdminMaintenancePanel,
  FeeExemptionPanel,
  GlossaryPanel,
  RequestPrepPanel,
  SourcesPanel,
  TrackingAppealPanel,
} from './AssistantPanels.jsx';
import { GUIDE_META, OFFICIAL_SOURCES } from './catalog.js';
import {
  applyAdminSourceUpdate,
  buildExportJson,
  buildSourcesCsv,
  calculateRtiAndAppealTimelines,
  evaluateFeeAndExemption,
  resolveJurisdictionRouting,
} from './engine.js';
import {
  clearAdminAuditLog,
  clearGuideState,
  loadAdminAuditLog,
  loadGuideState,
  saveAdminAuditLog,
  saveGuideState,
} from './storage.js';
import { TRANSLATIONS } from './translations.js';
import './workspace.css';

const CITIZEN_TABS = ['request', 'fees', 'appeal', 'sources', 'glossary'];

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function RtiFeeExemptionFirstAppeal({
  initialOffline = false,
  initialViewState = 'ready',
  initialMode = 'citizen',
} = {}) {
  const [lang, setLang] = useState('en');
  const [mode, setMode] = useState(initialMode);
  const [activeTab, setActiveTab] = useState('request');
  const [viewState, setViewState] = useState(initialViewState);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  // Citizen state
  const [jurisdictionId, setJurisdictionId] = useState('central');
  const [tierId, setTierId] = useState('central');
  const [authorityExampleId, setAuthorityExampleId] = useState('');
  const [isBpl, setIsBpl] = useState(false);
  const [hasValidBplProof, setHasValidBplProof] = useState(false);
  const [isLifeOrLiberty, setIsLifeOrLiberty] = useState(false);
  const [isDelayedBeyondDeadline, setIsDelayedBeyondDeadline] = useState(false);
  const [pagesA3OrSmaller, setPagesA3OrSmaller] = useState(0);
  const [disksOrCds, setDisksOrCds] = useState(0);
  const [inspectionHours, setInspectionHours] = useState(0);
  const [estimatedPostageInr, setEstimatedPostageInr] = useState(0);
  const [questionsText, setQuestionsText] = useState('');
  const [checkedReqIds, setCheckedReqIds] = useState([]);

  // Tracking & First Appeal state
  const [filingDate, setFilingDate] = useState('');
  const [filedViaApio, setFiledViaApio] = useState(false);
  const [transferDate, setTransferDate] = useState('');
  const [responseDate, setResponseDate] = useState('');
  const [outcome, setOutcome] = useState('pending');
  const [selectedGroundIds, setSelectedGroundIds] = useState([]);
  const [appealNotes, setAppealNotes] = useState('');
  const [checkedAppealIds, setCheckedAppealIds] = useState([]);

  // Consent-gated storage
  const [storageConsent, setStorageConsent] = useState(false);

  // Admin preview state
  const [sources, setSources] = useState(OFFICIAL_SOURCES);
  const [auditLog, setAuditLog] = useState([]);

  const tabRefs = useRef({});
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  useEffect(() => {
    const saved = loadGuideState();
    if (saved) {
      setStorageConsent(true);
      if (saved.jurisdictionId) setJurisdictionId(saved.jurisdictionId);
      if (saved.tierId) setTierId(saved.tierId);
      if (typeof saved.isBpl === 'boolean') setIsBpl(saved.isBpl);
      if (typeof saved.hasValidBplProof === 'boolean') setHasValidBplProof(saved.hasValidBplProof);
      if (typeof saved.isLifeOrLiberty === 'boolean') setIsLifeOrLiberty(saved.isLifeOrLiberty);
      if (typeof saved.questionsText === 'string') setQuestionsText(saved.questionsText);
      if (Array.isArray(saved.checkedReqIds)) setCheckedReqIds(saved.checkedReqIds);
      if (typeof saved.filingDate === 'string') setFilingDate(saved.filingDate);
      if (typeof saved.outcome === 'string') setOutcome(saved.outcome);
      if (Array.isArray(saved.selectedGroundIds)) setSelectedGroundIds(saved.selectedGroundIds);
      if (typeof saved.appealNotes === 'string') setAppealNotes(saved.appealNotes);
      if (Array.isArray(saved.checkedAppealIds)) setCheckedAppealIds(saved.checkedAppealIds);
    }
    const savedAudit = loadAdminAuditLog();
    if (savedAudit.length > 0) setAuditLog(savedAudit);
  }, []);

  useEffect(() => {
    if (!storageConsent) return;
    saveGuideState(
      {
        jurisdictionId,
        tierId,
        isBpl,
        hasValidBplProof,
        isLifeOrLiberty,
        questionsText,
        checkedReqIds,
        filingDate,
        outcome,
        selectedGroundIds,
        appealNotes,
        checkedAppealIds,
      },
      { hasConsent: true },
    );
  }, [
    storageConsent,
    jurisdictionId,
    tierId,
    isBpl,
    hasValidBplProof,
    isLifeOrLiberty,
    questionsText,
    checkedReqIds,
    filingDate,
    outcome,
    selectedGroundIds,
    appealNotes,
    checkedAppealIds,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const routing = useMemo(
    () =>
      resolveJurisdictionRouting({
        jurisdictionId,
        tierId,
        authorityExampleId,
        sources,
      }),
    [jurisdictionId, tierId, authorityExampleId, sources],
  );

  const feeResult = useMemo(
    () =>
      evaluateFeeAndExemption({
        routing,
        isBpl,
        hasValidBplProof,
        isDelayedBeyondDeadline,
        pagesA3OrSmaller,
        disksOrCds,
        inspectionHours,
        estimatedPostageInr,
      }),
    [
      routing,
      isBpl,
      hasValidBplProof,
      isDelayedBeyondDeadline,
      pagesA3OrSmaller,
      disksOrCds,
      inspectionHours,
      estimatedPostageInr,
    ],
  );

  const timelinesResult = useMemo(() => {
    if (!filingDate) return { valid: true, errors: [], milestones: null };
    return calculateRtiAndAppealTimelines({
      filingDate,
      filedViaApio,
      isLifeOrLiberty,
      transferDate,
      responseDate,
      outcome,
    });
  }, [filingDate, filedViaApio, isLifeOrLiberty, transferDate, responseDate, outcome]);

  const toggleItem = (setter) => (id) =>
    setter((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % CITIZEN_TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + CITIZEN_TABS.length) % CITIZEN_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = CITIZEN_TABS.length - 1;
    else return;
    event.preventDefault();
    const targetTab = CITIZEN_TABS[nextIndex];
    setActiveTab(targetTab);
    tabRefs.current[targetTab]?.focus();
  };

  const handleDownloadDraft = (filename, content) => {
    triggerDownload(filename, content, 'text/plain;charset=utf-8');
    setFeedbackMessage(`Downloaded redacted file: ${filename}`);
  };

  const handleDownloadSourcesCsv = () => {
    const csv = buildSourcesCsv(sources);
    triggerDownload('rti-official-sources.csv', csv, 'text/csv;charset=utf-8');
    setFeedbackMessage('Exported official source directory as CSV.');
  };

  const handleApplyAdminUpdate = (updateInput) => {
    const res = applyAdminSourceUpdate(sources, updateInput);
    if (res.ok) {
      setSources(res.sources);
      const nextLog = [res.auditEntry, ...auditLog];
      setAuditLog(nextLog);
      if (storageConsent) {
        saveAdminAuditLog(nextLog, { hasConsent: true });
      }
      setFeedbackMessage('Applied local source review preview.');
    }
    return res;
  };

  const handleExportAudit = () => {
    const json = buildExportJson({ auditLog });
    triggerDownload('rti-source-audit-log.json', json, 'application/json;charset=utf-8');
    setFeedbackMessage('Exported sanitized admin audit log JSON.');
  };

  const handleClearAudit = () => {
    setSources(OFFICIAL_SOURCES);
    setAuditLog([]);
    clearAdminAuditLog();
    setFeedbackMessage('Reset local source preview updates to catalog defaults.');
  };

  const handleConsentChange = (checked) => {
    setStorageConsent(checked);
    if (!checked) {
      clearGuideState();
      clearAdminAuditLog();
      setFeedbackMessage('Local draft storage disabled and cleared.');
    } else {
      setFeedbackMessage('Redacted draft saving enabled locally in this browser.');
    }
  };

  const handleClearLocal = () => {
    clearGuideState();
    clearAdminAuditLog();
    setQuestionsText('');
    setAppealNotes('');
    setCheckedReqIds([]);
    setCheckedAppealIds([]);
    setFilingDate('');
    setTransferDate('');
    setResponseDate('');
    setSelectedGroundIds([]);
    setStorageConsent(false);
    setFeedbackMessage('Cleared all locally saved drafts and preferences.');
  };

  return (
    <main className="rti-assist" id="rti-main-content">
      <a className="rti-assist__skip" href="#rti-workspace-body">
        Skip to RTI workspace
      </a>

      <StandardPageHeader
        eyebrow={t.eyebrow}
        title={t.title}
        subtitle={t.subtitle}
        badgeText={t.independentBadge}
        badgeType="warning"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'RTI Fee Exemption & First Appeal Assistant' },
        ]}
        align="left"
      />

      <div className="rti-assist__toolbar">
        <div className="rti-assist__btn-group" role="group" aria-label="Workspace mode">
          <button
            type="button"
            className={`rti-assist__btn${mode === 'citizen' ? ' rti-assist__btn--primary' : ''}`}
            aria-pressed={mode === 'citizen'}
            onClick={() => setMode('citizen')}
          >
            {t.modeCitizen}
          </button>
          <button
            type="button"
            className={`rti-assist__btn${mode === 'admin' ? ' rti-assist__btn--primary' : ''}`}
            aria-pressed={mode === 'admin'}
            onClick={() => setMode('admin')}
          >
            {t.modeAdmin}
          </button>
        </div>

        <div className="rti-assist__btn-group" role="group" aria-label="Language">
          <button
            type="button"
            className={`rti-assist__btn${lang === 'en' ? ' rti-assist__btn--primary' : ''}`}
            aria-pressed={lang === 'en'}
            onClick={() => setLang('en')}
          >
            English
          </button>
          <button
            type="button"
            className={`rti-assist__btn${lang === 'hi' ? ' rti-assist__btn--primary' : ''}`}
            aria-pressed={lang === 'hi'}
            onClick={() => setLang('hi')}
          >
            हिंदी
          </button>
        </div>
      </div>

      {isOffline && (
        <div className="rti-assist__notice rti-assist__notice--warn" role="status" aria-live="polite">
          {t.offlineBanner}
        </div>
      )}

      <div className="rti-assist__notice rti-assist__notice--info" role="note">
        <p style={{ margin: '0 0 0.35rem' }}>
          {lang === 'hi' ? GUIDE_META.disclaimerHi : GUIDE_META.disclaimerEn}
        </p>
        <p style={{ margin: '0 0 0.35rem' }}>{t.noLiveStatus}</p>
        <p style={{ margin: 0 }}>{t.privacyNote}</p>
      </div>

      {feedbackMessage && (
        <div className="rti-assist__notice rti-assist__notice--success" role="status" aria-live="polite">
          {feedbackMessage}
        </div>
      )}

      <div id="rti-workspace-body">
        {viewState === 'loading' && (
          <LoadingState
            title="Loading RTI rules catalog"
            message="Preparing local statutory references and checklists..."
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No RTI data loaded"
            message="Reload the local catalog to continue preparing your RTI request or First Appeal."
            actionLabel="Load RTI Guide"
            onAction={() => setViewState('ready')}
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to display RTI workspace"
            message="An unexpected error occurred while reading local guide state."
            onRetry={() => setViewState('ready')}
            retryLabel="Retry Loading Guide"
          />
        )}

        {viewState === 'ready' && mode === 'admin' && (
          <AdminMaintenancePanel
            sources={sources}
            auditLog={auditLog}
            onApplyUpdate={handleApplyAdminUpdate}
            onExportAudit={handleExportAudit}
            onClearAudit={handleClearAudit}
          />
        )}

        {viewState === 'ready' && mode === 'citizen' && (
          <>
            <div
              className="rti-assist__tabs"
              role="tablist"
              aria-label="RTI preparation workflow steps"
            >
              {CITIZEN_TABS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`rti-tab-${key}`}
                  type="button"
                  role="tab"
                  className="rti-assist__tab"
                  aria-selected={activeTab === key}
                  aria-controls={`rti-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {t.tabs[key]}
                </button>
              ))}
            </div>

            <div
              id="rti-panel-request"
              role="tabpanel"
              aria-labelledby="rti-tab-request"
              hidden={activeTab !== 'request'}
            >
              {activeTab === 'request' && (
                <RequestPrepPanel
                  jurisdictionId={jurisdictionId}
                  setJurisdictionId={setJurisdictionId}
                  tierId={tierId}
                  setTierId={setTierId}
                  authorityExampleId={authorityExampleId}
                  setAuthorityExampleId={setAuthorityExampleId}
                  isBpl={isBpl}
                  setIsBpl={setIsBpl}
                  isLifeOrLiberty={isLifeOrLiberty}
                  setIsLifeOrLiberty={setIsLifeOrLiberty}
                  questionsText={questionsText}
                  setQuestionsText={setQuestionsText}
                  checkedReqIds={checkedReqIds}
                  toggleReqCheck={toggleItem(setCheckedReqIds)}
                  routing={routing}
                  feeResult={feeResult}
                  onDownloadDraft={handleDownloadDraft}
                />
              )}
            </div>

            <div
              id="rti-panel-fees"
              role="tabpanel"
              aria-labelledby="rti-tab-fees"
              hidden={activeTab !== 'fees'}
            >
              {activeTab === 'fees' && (
                <FeeExemptionPanel
                  routing={routing}
                  isBpl={isBpl}
                  setIsBpl={setIsBpl}
                  hasValidBplProof={hasValidBplProof}
                  setHasValidBplProof={setHasValidBplProof}
                  isDelayedBeyondDeadline={isDelayedBeyondDeadline}
                  setIsDelayedBeyondDeadline={setIsDelayedBeyondDeadline}
                  pagesA3OrSmaller={pagesA3OrSmaller}
                  setPagesA3OrSmaller={setPagesA3OrSmaller}
                  disksOrCds={disksOrCds}
                  setDisksOrCds={setDisksOrCds}
                  inspectionHours={inspectionHours}
                  setInspectionHours={setInspectionHours}
                  estimatedPostageInr={estimatedPostageInr}
                  setEstimatedPostageInr={setEstimatedPostageInr}
                  sources={sources}
                />
              )}
            </div>

            <div
              id="rti-panel-appeal"
              role="tabpanel"
              aria-labelledby="rti-tab-appeal"
              hidden={activeTab !== 'appeal'}
            >
              {activeTab === 'appeal' && (
                <TrackingAppealPanel
                  routing={routing}
                  filingDate={filingDate}
                  setFilingDate={setFilingDate}
                  filedViaApio={filedViaApio}
                  setFiledViaApio={setFiledViaApio}
                  isLifeOrLiberty={isLifeOrLiberty}
                  transferDate={transferDate}
                  setTransferDate={setTransferDate}
                  responseDate={responseDate}
                  setResponseDate={setResponseDate}
                  outcome={outcome}
                  setOutcome={setOutcome}
                  timelinesResult={timelinesResult}
                  selectedGroundIds={selectedGroundIds}
                  toggleGround={toggleItem(setSelectedGroundIds)}
                  appealNotes={appealNotes}
                  setAppealNotes={setAppealNotes}
                  checkedAppealIds={checkedAppealIds}
                  toggleAppealCheck={toggleItem(setCheckedAppealIds)}
                  onDownloadDraft={handleDownloadDraft}
                />
              )}
            </div>

            <div
              id="rti-panel-sources"
              role="tabpanel"
              aria-labelledby="rti-tab-sources"
              hidden={activeTab !== 'sources'}
            >
              {activeTab === 'sources' && (
                <SourcesPanel sources={sources} onDownloadCsv={handleDownloadSourcesCsv} />
              )}
            </div>

            <div
              id="rti-panel-glossary"
              role="tabpanel"
              aria-labelledby="rti-tab-glossary"
              hidden={activeTab !== 'glossary'}
            >
              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>
          </>
        )}
      </div>

      <section className="rti-assist__consent" aria-label="Local storage privacy controls">
        <label className="rti-assist__checkbox" htmlFor="rti-storage-consent">
          <input
            id="rti-storage-consent"
            type="checkbox"
            checked={storageConsent}
            onChange={(e) => handleConsentChange(e.target.checked)}
          />
          <span>{t.consentLabel}</span>
        </label>
        <button
          type="button"
          className="rti-assist__btn rti-assist__btn--danger"
          onClick={handleClearLocal}
        >
          {t.clearSaved}
        </button>
      </section>
    </main>
  );
}
