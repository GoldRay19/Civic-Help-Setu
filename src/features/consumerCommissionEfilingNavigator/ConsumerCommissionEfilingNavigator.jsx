/**
 * @file ConsumerCommissionEfilingNavigator.jsx
 * @description Consumer Commission E-Filing Readiness and Case Defect Rectification
 * Navigator (#6077).
 *
 * Independent civic-information platform:
 * - Reuses `StandardPageHeader`, `AsyncStateContainer`, `fillTextPrintWindow`,
 *   `PETITION_PRINT_BODY_STYLE`, `isFormDirty`, and CPA 2019 statutory arithmetic
 *   from `consumer-commission-filing.js` (#3162).
 * - Zero remote uploads, zero fabricated live statuses, zero `dangerouslySetInnerHTML`.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { isFormDirty } from '../../utils/formDraft.js';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../../utils/printHtml.js';
import {
  DEFAULT_REFERENCE_DATE,
  I18N_MESSAGES,
  INITIAL_SOURCE_RECORDS,
  NON_AUTHORITY_DISCLAIMER,
  PRIVACY_BANNER_TEXT,
  SAMPLE_SCENARIO,
} from './catalog.js';
import {
  addSourceRecord,
  applySourceReview,
  buildCsvExport,
  buildJsonExport,
  buildPrintableSummary,
  buildTxtExport,
  createDefectRecord,
  publishSourceAmendment,
  updateDefectStatus,
  validateChronologyEvent,
  validateEvidenceItem,
} from './navigatorEngine.js';
import {
  DefectRectificationPanel,
  EvidenceChronologyPanel,
  ReadinessAndJurisdictionPanel,
  ReviewAndAuditPanel,
  SourcesAndProvenancePanel,
  SummaryAndExportPanel,
} from './NavigatorPanels.jsx';
import { createAuditEntry } from './privacy.js';
import { clearDraft, loadDraft, saveDraft } from './storage.js';
import './navigator.css';

const TAB_ORDER = ['readiness', 'defects', 'evidence', 'sources', 'review', 'summary'];

function downloadBlob(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const EMPTY_BASELINE = {
  jurisdictionLevel: 'district',
  stateName: '',
  considerationInput: '',
  filingDate: '',
  complainantDistrict: '',
  causeDistrict: '',
  oppositePartyDistricts: '',
  unfairContract: false,
  defectCount: 0,
  evidenceCount: 0,
  eventCount: 0,
  checkedCount: 0,
};

export default function ConsumerCommissionEfilingNavigator({
  initialSources = null,
  initialStatus = 'ready',
  initialError = '',
  onRetryLoad = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [savedDraft] = useState(() => (initialSources ? { state: null, reason: 'skipped' } : loadDraft()));
  const restored = savedDraft.state;

  const [viewStatus, setViewStatus] = useState(initialStatus);
  const [loadError, setLoadError] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [language, setLanguage] = useState(restored?.language === 'hi' ? 'hi' : 'en');
  const [compactMode, setCompactMode] = useState(Boolean(restored?.compactMode));
  const [consentToSave, setConsentToSave] = useState(Boolean(restored?.consentToSave));
  const [actorRole, setActorRole] = useState('resident');
  const [activeTab, setActiveTab] = useState('readiness');

  const [jurisdictionLevel, setJurisdictionLevel] = useState(restored?.jurisdictionLevel || 'district');
  const [stateName, setStateName] = useState(restored?.stateName || '');
  const [considerationInput, setConsiderationInput] = useState(restored?.considerationInput || '');
  const [filingDate, setFilingDate] = useState(restored?.filingDate || '');
  const [complainantDistrict, setComplainantDistrict] = useState(restored?.complainantDistrict || '');
  const [causeDistrict, setCauseDistrict] = useState(restored?.causeDistrict || '');
  const [oppositePartyDistricts, setOppositePartyDistricts] = useState(
    restored?.oppositePartyDistricts || ''
  );
  const [unfairContract, setUnfairContract] = useState(Boolean(restored?.unfairContract));
  const [checkedItems, setCheckedItems] = useState(restored?.checkedItems || {});

  const [defects, setDefects] = useState(restored?.defects || []);
  const [evidenceItems, setEvidenceItems] = useState(restored?.evidenceItems || []);
  const [chronologyEvents, setChronologyEvents] = useState(restored?.chronologyEvents || []);
  const [sources, setSources] = useState(() =>
    initialSources
      ? [...initialSources]
      : restored?.sources && restored.sources.length > 0
        ? restored.sources
        : INITIAL_SOURCE_RECORDS.map((s) => ({ ...s }))
  );
  const [auditLog, setAuditLog] = useState(restored?.auditLog || []);

  const [statusMessage, setStatusMessage] = useState(() => {
    if (savedDraft.reason === 'loaded') return 'Restored your locally saved draft.';
    if (savedDraft.reason === 'corrupted') return 'Previous local draft could not be read and was safely skipped.';
    if (savedDraft.reason === 'version_mismatch') return 'Older draft format was skipped to avoid inconsistent rules.';
    return '';
  });
  const [defectErrors, setDefectErrors] = useState([]);
  const [evidenceErrors, setEvidenceErrors] = useState([]);
  const [eventErrors, setEventErrors] = useState([]);
  const [sourceErrors, setSourceErrors] = useState([]);
  const [sourceWarnings, setSourceWarnings] = useState([]);
  const [reviewFeedback, setReviewFeedback] = useState('');

  const tabRefs = useRef([]);
  const seqRef = useRef(1);
  const t = I18N_MESSAGES[language] || I18N_MESSAGES.en;

  const nextTimestamp = () => `${referenceDate}T00:${String(seqRef.current++ % 60).padStart(2, '0')}:00Z`;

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

  useEffect(() => {
    if (consentToSave) {
      saveDraft({
        language,
        compactMode,
        consentToSave,
        jurisdictionLevel,
        stateName,
        considerationInput,
        filingDate,
        complainantDistrict,
        causeDistrict,
        oppositePartyDistricts,
        unfairContract,
        checkedItems,
        defects,
        evidenceItems,
        chronologyEvents,
        sources,
        auditLog,
      });
    }
  }, [
    consentToSave,
    language,
    compactMode,
    jurisdictionLevel,
    stateName,
    considerationInput,
    filingDate,
    complainantDistrict,
    causeDistrict,
    oppositePartyDistricts,
    unfairContract,
    checkedItems,
    defects,
    evidenceItems,
    chronologyEvents,
    sources,
    auditLog,
  ]);

  const dirty = useMemo(
    () =>
      isFormDirty(
        {
          jurisdictionLevel,
          stateName,
          considerationInput,
          filingDate,
          complainantDistrict,
          causeDistrict,
          oppositePartyDistricts,
          unfairContract,
          defectCount: defects.length,
          evidenceCount: evidenceItems.length,
          eventCount: chronologyEvents.length,
          checkedCount: Object.values(checkedItems).filter(Boolean).length,
        },
        EMPTY_BASELINE
      ),
    [
      jurisdictionLevel,
      stateName,
      considerationInput,
      filingDate,
      complainantDistrict,
      causeDistrict,
      oppositePartyDistricts,
      unfairContract,
      defects.length,
      evidenceItems.length,
      chronologyEvents.length,
      checkedItems,
    ]
  );

  const summaryText = useMemo(
    () =>
      buildPrintableSummary({
        referenceDate,
        jurisdictionLevel,
        stateName,
        considerationInput,
        filingDate,
        complainantDistrict,
        causeDistrict,
        oppositePartyDistricts,
        unfairContract,
        checkedItems,
        defects,
        evidenceItems,
        chronologyEvents,
        sources,
      }),
    [
      referenceDate,
      jurisdictionLevel,
      stateName,
      considerationInput,
      filingDate,
      complainantDistrict,
      causeDistrict,
      oppositePartyDistricts,
      unfairContract,
      checkedItems,
      defects,
      evidenceItems,
      chronologyEvents,
      sources,
    ]
  );

  const handleToggleConsent = (checked) => {
    setConsentToSave(checked);
    if (!checked) {
      clearDraft();
      setStatusMessage('Local draft saving disabled and existing device draft cleared.');
    } else {
      setStatusMessage('Local draft saving enabled on this device only. Nothing is uploaded.');
    }
  };

  const handleClearDraft = () => {
    clearDraft();
    setConsentToSave(false);
    setStatusMessage('Local draft cleared from this device.');
  };

  const handleLoadSample = () => {
    setJurisdictionLevel(SAMPLE_SCENARIO.jurisdictionLevel);
    setStateName(SAMPLE_SCENARIO.stateName);
    setConsiderationInput(SAMPLE_SCENARIO.considerationInput);
    setFilingDate(SAMPLE_SCENARIO.filingDate);
    setComplainantDistrict(SAMPLE_SCENARIO.complainantDistrict);
    setCauseDistrict(SAMPLE_SCENARIO.causeDistrict);
    setOppositePartyDistricts(SAMPLE_SCENARIO.oppositePartyDistricts);
    setUnfairContract(SAMPLE_SCENARIO.unfairContract);
    setCheckedItems({ ...SAMPLE_SCENARIO.checkedItems });
    setDefects(SAMPLE_SCENARIO.defects.map((d) => ({ ...d, cureChecked: { ...d.cureChecked }, statusHistory: [...d.statusHistory] })));
    setEvidenceItems(SAMPLE_SCENARIO.evidenceItems.map((e) => ({ ...e })));
    setChronologyEvents(SAMPLE_SCENARIO.chronologyEvents.map((c) => ({ ...c })));
    setDefectErrors([]);
    setEvidenceErrors([]);
    setEventErrors([]);
    setAuditLog((prev) => [
      createAuditEntry({
        id: `audit-sample-${prev.length + 1}`,
        timestamp: nextTimestamp(),
        actorRole,
        action: 'sample_loaded',
        targetType: 'workspace',
        targetId: 'sample-scenario',
        summary: 'Loaded invented appliance dispute sample scenario.',
      }),
      ...prev,
    ]);
    setStatusMessage('Loaded invented sample scenario (no real personal data).');
  };

  const handleReset = () => {
    clearDraft();
    setConsentToSave(false);
    setJurisdictionLevel('district');
    setStateName('');
    setConsiderationInput('');
    setFilingDate('');
    setComplainantDistrict('');
    setCauseDistrict('');
    setOppositePartyDistricts('');
    setUnfairContract(false);
    setCheckedItems({});
    setDefects([]);
    setEvidenceItems([]);
    setChronologyEvents([]);
    setSources(INITIAL_SOURCE_RECORDS.map((s) => ({ ...s })));
    setAuditLog([]);
    setDefectErrors([]);
    setEvidenceErrors([]);
    setEventErrors([]);
    setSourceErrors([]);
    setSourceWarnings([]);
    setReviewFeedback('');
    setStatusMessage('Workspace reset to clean defaults.');
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    if (typeof onRetryLoad === 'function') {
      const result = onRetryLoad();
      if (result && result.error) {
        setLoadError(result.error);
        setViewStatus('error');
      } else {
        setLoadError('');
        setViewStatus(sources.length === 0 ? 'empty' : 'ready');
      }
      return;
    }
    setLoadError('');
    setViewStatus(sources.length === 0 ? 'empty' : 'ready');
    setStatusMessage('Reloaded bundled guidance records.');
  };

  const handleToggleCheck = (id) => {
    setCheckedItems((cur) => ({ ...cur, [id]: !cur[id] }));
  };

  const handleAddDefect = (input) => {
    const result = createDefectRecord(input, defects, nextTimestamp());
    if (!result.ok) {
      setDefectErrors(result.errors);
      return false;
    }
    setDefectErrors([]);
    setDefects((cur) => [result.record, ...cur]);
    setAuditLog((prev) => [
      createAuditEntry({
        id: `audit-def-${prev.length + 1}`,
        timestamp: nextTimestamp(),
        actorRole,
        action: 'defect_noted',
        targetType: 'defect',
        targetId: result.record.id,
        summary: `Logged user defect note (${result.record.category}, ref ${result.record.filingRefMasked || 'none'}).`,
      }),
      ...prev,
    ]);
    setStatusMessage('Defect notice saved as a user-entered note (NOT an official portal status).');
    return true;
  };

  const handleUpdateDefectStatus = (id, nextStatus, note) => {
    const target = defects.find((d) => d.id === id);
    if (!target) return;
    const result = updateDefectStatus(target, nextStatus, note, nextTimestamp());
    if (!result.ok) {
      setDefectErrors([result.error]);
      return;
    }
    setDefectErrors([]);
    setDefects((cur) => cur.map((d) => (d.id === id ? result.record : d)));
    setStatusMessage('Updated personal defect tracking note.');
  };

  const handleToggleCureDoc = (defectId, docLabel) => {
    setDefects((cur) =>
      cur.map((d) =>
        d.id === defectId
          ? {
              ...d,
              cureChecked: {
                ...(d.cureChecked || {}),
                [docLabel]: !d.cureChecked?.[docLabel],
              },
            }
          : d
      )
    );
  };

  const handleDeleteDefect = (defectId) => {
    setDefects((cur) => cur.filter((d) => d.id !== defectId));
    setStatusMessage('Removed defect note.');
  };

  const handleAddEvidence = (input) => {
    const check = validateEvidenceItem(input, evidenceItems);
    if (!check.valid) {
      setEvidenceErrors(check.errors);
      return false;
    }
    setEvidenceErrors([]);
    const code = `E${evidenceItems.length + 1}`;
    const item = {
      id: `ev-${evidenceItems.length + 1}-${seqRef.current}`,
      code,
      ...check.normalized,
    };
    setEvidenceItems((cur) => [...cur, item]);
    setStatusMessage(`Added evidence metadata ${code}.`);
    return true;
  };

  const handleRemoveEvidence = (id) => {
    setEvidenceItems((cur) => cur.filter((e) => e.id !== id));
  };

  const handleAddEvent = (input) => {
    const check = validateChronologyEvent(input, chronologyEvents);
    if (!check.valid) {
      setEventErrors(check.errors);
      return false;
    }
    setEventErrors([]);
    const item = {
      id: `ch-${chronologyEvents.length + 1}-${seqRef.current}`,
      ...check.normalized,
    };
    setChronologyEvents((cur) => [...cur, item]);
    setStatusMessage('Added chronology event.');
    return true;
  };

  const handleRemoveEvent = (id) => {
    setChronologyEvents((cur) => cur.filter((e) => e.id !== id));
  };

  const handleAddSource = (input) => {
    const result = addSourceRecord(sources, auditLog, input, {
      actorRole,
      referenceDate,
      nowIso: nextTimestamp(),
    });
    if (!result.ok) {
      setSourceErrors(result.errors || ['Unable to add source record.']);
      setSourceWarnings(result.warnings || []);
      setReviewFeedback('');
      return false;
    }
    setSourceErrors([]);
    setSourceWarnings(result.warnings || []);
    setSources(result.sources);
    setAuditLog(result.auditLog);
    setReviewFeedback(`Added draft source "${result.record.title}" for review.`);
    return true;
  };

  const handleReviewSource = (sourceId, action, note, supersededBy) => {
    const result = applySourceReview(sources, auditLog, sourceId, action, {
      actorRole,
      reviewerNote: note,
      supersededBy,
      referenceDate,
      nowIso: nextTimestamp(),
    });
    if (!result.ok) {
      setReviewFeedback(result.error);
      return;
    }
    setSources(result.sources);
    setAuditLog(result.auditLog);
    setReviewFeedback(`Recorded review action "${action}" on "${result.record.title}".`);
  };

  const handleAmendSource = (sourceId, amendment) => {
    const result = publishSourceAmendment(sources, auditLog, sourceId, amendment, {
      actorRole,
      referenceDate,
      nowIso: nextTimestamp(),
    });
    if (!result.ok) {
      setReviewFeedback(result.error);
      return false;
    }
    setSources(result.sources);
    setAuditLog(result.auditLog);
    setReviewFeedback(`Published amendment v${result.record.version} (previous version archived).`);
    return true;
  };

  const handlePrint = () => {
    const printWin = window.open('', '_blank');
    if (!printWin) {
      setStatusMessage('Popup blocked. Use Download .txt or browser Print instead.');
      return;
    }
    fillTextPrintWindow(
      printWin,
      'Consumer Commission E-Filing Readiness Summary',
      summaryText,
      PETITION_PRINT_BODY_STYLE
    );
    printWin.focus();
    printWin.print();
    setStatusMessage('Opened printable redacted summary window.');
  };

  const handleDownloadTxt = () => {
    downloadBlob(
      'consumer-efiling-readiness-summary.txt',
      buildTxtExport({
        referenceDate,
        jurisdictionLevel,
        stateName,
        considerationInput,
        filingDate,
        complainantDistrict,
        causeDistrict,
        oppositePartyDistricts,
        unfairContract,
        checkedItems,
        defects,
        evidenceItems,
        chronologyEvents,
        sources,
      })
    );
    setStatusMessage('Downloaded redacted .txt summary.');
  };

  const handleDownloadCsv = () => {
    downloadBlob(
      'consumer-efiling-readiness.csv',
      buildCsvExport({
        jurisdictionLevel,
        checkedItems,
        defects,
        evidenceItems,
      }),
      'text/csv;charset=utf-8'
    );
    setStatusMessage('Downloaded formula-safe .csv export.');
  };

  const handleDownloadJson = () => {
    downloadBlob(
      'consumer-efiling-readiness.json',
      buildJsonExport({
        referenceDate,
        jurisdictionLevel,
        stateName,
        checkedItems,
        defects,
        evidenceItems,
        chronologyEvents,
        sources,
      }),
      'application/json;charset=utf-8'
    );
    setStatusMessage('Downloaded redacted .json export.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const targetId = TAB_ORDER[nextIndex];
    setActiveTab(targetId);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <main className={`ccn-page${compactMode ? ' ccn-compact' : ''}`}>
      <StandardPageHeader
        eyebrow={t.eyebrow}
        badgeText="Independent civic guide"
        badgeType="warning"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Consumer E-Filing & Defect Navigator' },
        ]}
        title={t.pageTitle}
        subtitle={t.pageSubtitle}
      />

      <div className="ccn-banner ccn-banner--disclaimer" role="note">
        <strong>Not a government authority:</strong> {NON_AUTHORITY_DISCLAIMER}
      </div>

      <div className="ccn-banner ccn-banner--privacy" role="note">
        <strong>Privacy & data minimization:</strong> {PRIVACY_BANNER_TEXT}
      </div>

      {isOffline && (
        <div className="ccn-banner ccn-banner--offline" role="alert">
          <strong>Offline:</strong> {t.offlineBanner}
        </div>
      )}

      <div className="ccn-hero-controls" aria-label="Workspace controls">
        <div className="ccn-control-group">
          <label className="ccn-inline-label" htmlFor="ccn-lang-select">
            {t.languageLabel}
            <select
              id="ccn-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value === 'hi' ? 'hi' : 'en')}
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </label>

          <label className="ccn-inline-label" htmlFor="ccn-role-select">
            {t.roleLabel}
            <select
              id="ccn-role-select"
              value={actorRole}
              onChange={(e) => setActorRole(e.target.value === 'reviewer' ? 'reviewer' : 'resident')}
            >
              <option value="resident">{t.residentRole}</option>
              <option value="reviewer">{t.reviewerRole}</option>
            </select>
          </label>

          <label className="ccn-inline-label">
            <input
              type="checkbox"
              checked={compactMode}
              onChange={(e) => setCompactMode(e.target.checked)}
            />
            {t.compactMode}
          </label>

          <label className="ccn-inline-label">
            <input
              type="checkbox"
              checked={consentToSave}
              onChange={(e) => handleToggleConsent(e.target.checked)}
            />
            {t.saveDraftLabel}
          </label>
        </div>

        <div className="ccn-control-group">
          <button type="button" className="ccn-btn ccn-btn--secondary" onClick={handleLoadSample}>
            {t.loadSample}
          </button>
          <button type="button" className="ccn-btn ccn-btn--secondary" onClick={handleClearDraft}>
            {t.clearDraft}
          </button>
          <button type="button" className="ccn-btn ccn-btn--danger" onClick={handleReset}>
            {t.resetAll}
          </button>
        </div>
      </div>

      {statusMessage && (
        <p className="ccn-banner ccn-banner--status" role="status" aria-live="polite">
          {statusMessage}
          {dirty && !consentToSave ? ' (Unsaved changes stay in memory only until draft saving is enabled.)' : ''}
        </p>
      )}

      <AsyncStateContainer
        status={viewStatus}
        loadingProps={{
          title: 'Loading consumer e-filing guidance',
          message: 'Preparing jurisdiction checklists and source-freshness metadata...',
          compact: compactMode,
        }}
        emptyProps={{
          title: 'No official source records loaded',
          message: 'No guidance records are currently available. Retry loading the bundled source registry.',
          actionLabel: 'Reload guidance',
          onAction: handleRetry,
          compact: compactMode,
        }}
        errorProps={{
          title: 'Unable to load guidance records',
          message: loadError || 'A temporary loading issue occurred. No data was lost.',
          retryCount,
          onRetry: handleRetry,
          compact: compactMode,
        }}
      >
        <div className="ccn-tabs" role="tablist" aria-label="Navigator sections">
          {TAB_ORDER.map((tabId, index) => (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`ccn-tab-${tabId}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tabId}
              aria-controls={`ccn-panel-${tabId}`}
              tabIndex={activeTab === tabId ? 0 : -1}
              className="ccn-tab"
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {t.tabs[tabId]}
            </button>
          ))}
        </div>

        <div
          id={`ccn-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`ccn-tab-${activeTab}`}
        >
          {activeTab === 'readiness' && (
            <ReadinessAndJurisdictionPanel
              t={t}
              jurisdictionLevel={jurisdictionLevel}
              onChangeLevel={setJurisdictionLevel}
              stateName={stateName}
              onChangeStateName={setStateName}
              considerationInput={considerationInput}
              onChangeConsideration={setConsiderationInput}
              filingDate={filingDate}
              onChangeFilingDate={setFilingDate}
              complainantDistrict={complainantDistrict}
              onChangeComplainantDistrict={setComplainantDistrict}
              causeDistrict={causeDistrict}
              onChangeCauseDistrict={setCauseDistrict}
              oppositePartyDistricts={oppositePartyDistricts}
              onChangeOppositePartyDistricts={setOppositePartyDistricts}
              unfairContract={unfairContract}
              onChangeUnfairContract={setUnfairContract}
              checkedItems={checkedItems}
              onToggleCheck={handleToggleCheck}
              chronologyEvents={chronologyEvents}
              sources={sources}
              referenceDate={referenceDate}
            />
          )}

          {activeTab === 'defects' && (
            <DefectRectificationPanel
              t={t}
              defects={defects}
              jurisdictionLevel={jurisdictionLevel}
              onAddDefect={handleAddDefect}
              onUpdateDefectStatus={handleUpdateDefectStatus}
              onToggleCureDoc={handleToggleCureDoc}
              onDeleteDefect={handleDeleteDefect}
              defectErrors={defectErrors}
            />
          )}

          {activeTab === 'evidence' && (
            <EvidenceChronologyPanel
              t={t}
              evidenceItems={evidenceItems}
              chronologyEvents={chronologyEvents}
              onAddEvidence={handleAddEvidence}
              onRemoveEvidence={handleRemoveEvidence}
              onAddEvent={handleAddEvent}
              onRemoveEvent={handleRemoveEvent}
              evidenceErrors={evidenceErrors}
              eventErrors={eventErrors}
            />
          )}

          {activeTab === 'sources' && (
            <SourcesAndProvenancePanel sources={sources} referenceDate={referenceDate} />
          )}

          {activeTab === 'review' && (
            <ReviewAndAuditPanel
              actorRole={actorRole}
              sources={sources}
              auditLog={auditLog}
              referenceDate={referenceDate}
              onAddSource={handleAddSource}
              onReviewSource={handleReviewSource}
              onAmendSource={handleAmendSource}
              reviewFeedback={reviewFeedback}
              sourceErrors={sourceErrors}
              sourceWarnings={sourceWarnings}
            />
          )}

          {activeTab === 'summary' && (
            <SummaryAndExportPanel
              t={t}
              summaryText={summaryText}
              onPrint={handlePrint}
              onDownloadTxt={handleDownloadTxt}
              onDownloadCsv={handleDownloadCsv}
              onDownloadJson={handleDownloadJson}
            />
          )}
        </div>
      </AsyncStateContainer>

      <footer className="ccn-footer-meta">
        Reference date: {referenceDate} · Civic Help Setu (#6077) · Independent civic-information tool. Always confirm
        live rules, fees, defect windows, and case status on official <code>.gov.in</code> / <code>.nic.in</code>{' '}
        portals.
      </footer>
    </main>
  );
}
