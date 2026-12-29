/**
 * Telecom Complaint Escalation & Network Outage Evidence Workbench (#6078).
 *
 * Independent civic-information tool:
 * - Zero remote uploads, zero fabricated live statuses or contact details.
 * - Reuses `StandardPageHeader`, `AsyncStateContainer`, `fillTextPrintWindow`,
 *   `PETITION_PRINT_BODY_STYLE`, `duration`/`indiaNow`, and `isFormDirty`.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../../utils/printHtml.js';
import {
  CITIZEN_JOURNEY_STEPS,
  CONTENT_KINDS,
  I18N_MESSAGES,
  INITIAL_SOURCE_RECORDS,
  NON_AUTHORITY_DISCLAIMER,
  WORKBENCH_REFERENCE_DATE,
} from './catalog.js';
import {
  applySourceReview,
  buildCsvExport,
  buildJsonExport,
  buildPrintableSummary,
  createEmptyCase,
  createUserNote,
  detectDuplicateSources,
  detectSourceConflicts,
  getRolePermissions,
  indiaNow,
  isFormDirty,
  normalizeSourceRecord,
  publishSourceAmendment,
  validateBillingDispute,
  validateComplaintTicket,
  validateOutageWindow,
  validateSourceRecord,
} from './workbenchEngine.js';
import {
  BillingDisputesPanel,
  JourneyAndChronologyPanel,
  OutageAndDocketsPanel,
  ReviewAndChangeLogPanel,
  SourcesAndRoutesPanel,
  SummaryAndExportPanel,
} from './WorkbenchPanels.jsx';
import {
  clearWorkbenchDraft,
  loadWorkbenchDraft,
  saveWorkbenchDraft,
} from './storage.js';
import './workbench.css';

function downloadText(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TAB_ORDER = ['sources', 'outage', 'billing', 'journey', 'review', 'summary'];

export default function TelecomComplaintOutageWorkbench({
  initialRecords = null,
  initialStatus = 'ready',
  initialError = '',
  onRetryLoad = null,
  referenceDate = WORKBENCH_REFERENCE_DATE,
}) {
  const [savedDraft] = useState(() => (initialRecords ? null : loadWorkbenchDraft()));
  const [viewStatus, setViewStatus] = useState(initialStatus);
  const [loadError, setLoadError] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);

  const [language, setLanguage] = useState(savedDraft?.state?.language === 'hi' ? 'hi' : 'en');
  const [compactMode, setCompactMode] = useState(Boolean(savedDraft?.state?.compactMode));
  const [consentToSave, setConsentToSave] = useState(Boolean(savedDraft?.state?.consentToSave));
  const [storageNotice, setStorageNotice] = useState(
    savedDraft?.reason === 'corrupted'
      ? 'Previous draft could not be read and was safely skipped.'
      : savedDraft?.reason === 'loaded'
        ? 'Restored your locally saved draft.'
        : '',
  );

  const [activeTab, setActiveTab] = useState('sources');
  const [actorRole, setActorRole] = useState('resident');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );

  const [records, setRecords] = useState(() => {
    if (Array.isArray(initialRecords)) {
      return initialRecords.map((r) => normalizeSourceRecord(r));
    }
    if (Array.isArray(savedDraft?.state?.records) && savedDraft.state.records.length > 0) {
      return savedDraft.state.records.map((r) => normalizeSourceRecord(r));
    }
    return INITIAL_SOURCE_RECORDS.map((r) => normalizeSourceRecord(r));
  });

  const [caseData, setCaseData] = useState(() => {
    if (savedDraft?.state?.caseData && typeof savedDraft.state.caseData === 'object') {
      return { ...createEmptyCase(), ...savedDraft.state.caseData };
    }
    return createEmptyCase();
  });

  const [baselineContext] = useState(() => ({
    providerAlias: caseData.providerAlias,
    serviceType: caseData.serviceType,
    stateOrUt: caseData.stateOrUt,
    locality: caseData.locality,
    planLabel: caseData.planLabel,
  }));

  const tabRefs = useRef([]);
  const messages = I18N_MESSAGES[language] || I18N_MESSAGES.en;
  const permissions = useMemo(() => getRolePermissions(actorRole), [actorRole]);
  const conflicts = useMemo(() => detectSourceConflicts(records), [records]);

  const contextDirty = isFormDirty(
    {
      providerAlias: caseData.providerAlias,
      serviceType: caseData.serviceType,
      stateOrUt: caseData.stateOrUt,
      locality: caseData.locality,
      planLabel: caseData.planLabel,
    },
    baselineContext,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!consentToSave || initialRecords) return;
    saveWorkbenchDraft({
      language,
      compactMode,
      consentToSave,
      records,
      caseData,
    });
  }, [consentToSave, language, compactMode, records, caseData, initialRecords]);

  const summaryText = useMemo(
    () =>
      buildPrintableSummary({
        caseData,
        sourceRecords: records,
        journeySteps: CITIZEN_JOURNEY_STEPS,
        referenceDate,
      }),
    [caseData, records, referenceDate],
  );

  const effectiveStatus =
    viewStatus === 'ready' && records.length === 0 ? 'empty' : viewStatus;

  function handleRetry() {
    setRetryCount((c) => c + 1);
    if (typeof onRetryLoad === 'function') {
      onRetryLoad();
    } else {
      setLoadError('');
      setViewStatus('ready');
    }
  }

  function handleTabKeyDown(event, index) {
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_ORDER.length - 1;
    if (nextIdx >= 0) {
      event.preventDefault();
      setActiveTab(TAB_ORDER[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  }

  function handleUpdateContext(patch) {
    setCaseData((prev) => ({ ...prev, ...patch }));
  }

  function handleAddWindow(raw) {
    const res = validateOutageWindow(raw, indiaNow());
    if (res.valid) {
      setCaseData((prev) => ({ ...prev, windows: [...prev.windows, res.entry] }));
    }
    return res;
  }

  function handleRemoveWindow(id) {
    setCaseData((prev) => ({ ...prev, windows: prev.windows.filter((w) => w.id !== id) }));
  }

  function handleAddTicket(raw) {
    const res = validateComplaintTicket(raw, caseData.tickets, indiaNow());
    if (res.valid) {
      setCaseData((prev) => ({ ...prev, tickets: [...prev.tickets, res.entry] }));
    }
    return res;
  }

  function handleRemoveTicket(id) {
    setCaseData((prev) => ({ ...prev, tickets: prev.tickets.filter((t) => t.id !== id) }));
  }

  function handleAddDispute(raw) {
    const res = validateBillingDispute(raw, caseData.billingDisputes, referenceDate);
    if (res.valid) {
      setCaseData((prev) => ({
        ...prev,
        billingDisputes: [...prev.billingDisputes, res.entry],
      }));
    }
    return res;
  }

  function handleRemoveDispute(id) {
    setCaseData((prev) => ({
      ...prev,
      billingDisputes: prev.billingDisputes.filter((d) => d.id !== id),
    }));
  }

  function handleToggleEvidence(itemId) {
    setCaseData((prev) => ({
      ...prev,
      checkedEvidence: {
        ...prev.checkedEvidence,
        [itemId]: !prev.checkedEvidence[itemId],
      },
    }));
  }

  function handleAddNote(text) {
    const res = createUserNote({ text, noteDate: referenceDate });
    if (res.ok) {
      setCaseData((prev) => ({ ...prev, userNotes: [res.note, ...prev.userNotes] }));
    }
    return res;
  }

  function handleAddSourceRecord(raw) {
    const validation = validateSourceRecord(raw);
    if (!validation.valid) {
      return { ok: false, error: 'Validation failed. Review the fields below.', errors: validation.errors };
    }
    const duplicate = detectDuplicateSources(raw, records);
    if (duplicate.isDuplicate) {
      return {
        ok: false,
        error: `Possible duplicate detected: ${duplicate.matches[0].reasons.join(' ')}`,
      };
    }
    const created = normalizeSourceRecord({
      ...raw,
      id: `src-local-${Date.now()}`,
      sourceUrl: validation.normalizedUrl || '',
      verificationStatus: raw.allowIncomplete && !validation.normalizedUrl ? 'incomplete' : 'unverified',
      contentKind: CONTENT_KINDS.GENERAL_GUIDANCE,
      changeHistory: [
        {
          id: `ch-add-${Date.now()}`,
          at: new Date().toISOString(),
          actorRole,
          action: 'source_added',
          summary: 'Added new source record locally pending verification.',
        },
      ],
    });
    setRecords((prev) => [created, ...prev]);
    return { ok: true, record: created };
  }

  function handlePublishAmendment({ previousRecordId, amendment }) {
    const res = publishSourceAmendment({
      existingRecords: records,
      previousRecordId,
      amendment,
      actorRole,
    });
    if (res.ok) setRecords(res.records);
    return res;
  }

  function handleApplyReview({ recordId, noteText, nextStatus }) {
    const res = applySourceReview({
      existingRecords: records,
      recordId,
      noteText,
      nextStatus,
      actorRole,
    });
    if (res.ok) setRecords(res.records);
    return res;
  }

  function handleClearDraft() {
    clearWorkbenchDraft();
    setConsentToSave(false);
    setCaseData(createEmptyCase());
    setRecords(INITIAL_SOURCE_RECORDS.map((r) => normalizeSourceRecord(r)));
    setStorageNotice('Local draft cleared and reset to initial reference records.');
  }

  function handlePrint() {
    if (typeof window === 'undefined') return;
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (win) {
      fillTextPrintWindow(
        win,
        'Telecom Complaint & Outage Evidence Summary',
        summaryText,
        PETITION_PRINT_BODY_STYLE,
      );
      win.print?.();
    }
  }

  const tabMeta = [
    { id: 'sources', label: messages.tabSources },
    { id: 'outage', label: messages.tabOutage },
    { id: 'billing', label: messages.tabBilling },
    { id: 'journey', label: messages.tabJourney },
    { id: 'review', label: messages.tabReview },
    { id: 'summary', label: messages.tabSummary },
  ];

  return (
    <main className={`tcow-root${compactMode ? ' tcow-root--compact' : ''}`}>
      <StandardPageHeader
        eyebrow={messages.eyebrow}
        badgeText={messages.badge}
        badgeType="neutral"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Telecom Complaint & Outage Workbench' },
        ]}
        title={messages.title}
        subtitle={messages.subtitle}
      />

      <p className="tcow-disclaimer" role="note">
        {NON_AUTHORITY_DISCLAIMER}
      </p>

      {!isOnline && (
        <div className="tcow-offline" role="status" aria-live="polite">
          {messages.offlineBanner}
        </div>
      )}

      <div className="tcow-toolbar">
        <label className="tcow-toolbar-inline" htmlFor="tcow-lang-select">
          Language
          <select
            id="tcow-lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi starter)</option>
          </select>
        </label>

        <label className="tcow-toolbar-inline" htmlFor="tcow-compact-toggle">
          <input
            id="tcow-compact-toggle"
            type="checkbox"
            checked={compactMode}
            onChange={(e) => setCompactMode(e.target.checked)}
          />
          {messages.compactLabel}
        </label>

        <label className="tcow-toolbar-inline" htmlFor="tcow-consent-toggle">
          <input
            id="tcow-consent-toggle"
            type="checkbox"
            checked={consentToSave}
            onChange={(e) => {
              const checked = e.target.checked;
              setConsentToSave(checked);
              if (!checked) {
                clearWorkbenchDraft();
                setStorageNotice('Draft saving disabled; local browser copy removed.');
              } else {
                const res = saveWorkbenchDraft({
                  language,
                  compactMode,
                  consentToSave: true,
                  records,
                  caseData,
                });
                setStorageNotice(
                  res.ok
                    ? 'Draft saving enabled in this browser.'
                    : 'Browser storage is unavailable or full; changes remain in memory only.',
                );
              }
            }}
          />
          {messages.saveDraftLabel}
        </label>

        <button
          type="button"
          className="tcow-btn tcow-btn--secondary"
          onClick={handleClearDraft}
        >
          Clear saved draft
        </button>

        {contextDirty && !consentToSave && (
          <span className="tcow-pill tcow-pill--warn">Unsaved in-memory changes</span>
        )}
      </div>

      {storageNotice && (
        <p className="tcow-notice" role="status" aria-live="polite">
          {storageNotice}
        </p>
      )}

      <AsyncStateContainer
        status={effectiveStatus}
        loadingProps={{
          title: messages.loadingTitle,
          message: 'Preparing verified source pointers and local workspace...',
        }}
        emptyProps={{
          title: messages.emptyTitle,
          message: 'No telecom source pointers are currently loaded.',
          actionLabel: 'Reload default reference sources',
          onAction: () => {
            setRecords(INITIAL_SOURCE_RECORDS.map((r) => normalizeSourceRecord(r)));
            setViewStatus('ready');
          },
        }}
        errorProps={{
          title: messages.errorTitle,
          message: loadError || 'An unexpected error occurred while initializing the workbench.',
          onRetry: handleRetry,
          retryCount,
        }}
      >
        <div className="tcow-tabs" role="tablist" aria-label="Telecom workbench sections">
          {tabMeta.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`tcow-tab-${tab.id}`}
                type="button"
                role="tab"
                className="tcow-tab"
                aria-selected={selected}
                aria-controls={`tcow-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'sources' && (
          <SourcesAndRoutesPanel
            records={records}
            caseData={caseData}
            conflicts={conflicts}
            referenceDate={referenceDate}
            messages={messages}
          />
        )}
        {activeTab === 'outage' && (
          <OutageAndDocketsPanel
            caseData={caseData}
            onUpdateContext={handleUpdateContext}
            onAddWindow={handleAddWindow}
            onRemoveWindow={handleRemoveWindow}
            onAddTicket={handleAddTicket}
            onRemoveTicket={handleRemoveTicket}
            messages={messages}
          />
        )}
        {activeTab === 'billing' && (
          <BillingDisputesPanel
            disputes={caseData.billingDisputes}
            onAddDispute={handleAddDispute}
            onRemoveDispute={handleRemoveDispute}
            messages={messages}
          />
        )}
        {activeTab === 'journey' && (
          <JourneyAndChronologyPanel
            caseData={caseData}
            records={records}
            onToggleEvidence={handleToggleEvidence}
            onAddNote={handleAddNote}
            messages={messages}
          />
        )}
        {activeTab === 'review' && (
          <ReviewAndChangeLogPanel
            records={records}
            actorRole={actorRole}
            onChangeRole={setActorRole}
            permissions={permissions}
            onAddSourceRecord={handleAddSourceRecord}
            onPublishAmendment={handlePublishAmendment}
            onApplyReview={handleApplyReview}
            referenceDate={referenceDate}
          />
        )}
        {activeTab === 'summary' && (
          <SummaryAndExportPanel
            summaryText={summaryText}
            onPrint={handlePrint}
            onDownloadText={() => downloadText('telecom-evidence-summary.txt', summaryText)}
            onDownloadCsv={() =>
              downloadText(
                'telecom-sources-provenance.csv',
                buildCsvExport(records, referenceDate),
                'text/csv;charset=utf-8',
              )
            }
            onDownloadJson={() =>
              downloadText(
                'telecom-evidence-bundle.json',
                buildJsonExport({ caseData, sourceRecords: records, referenceDate }),
                'application/json;charset=utf-8',
              )
            }
          />
        )}
      </AsyncStateContainer>
    </main>
  );
}
