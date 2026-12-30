import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { announceToScreenReader } from '../../utils/a11yLandmarks.js';
import { fillTextPrintWindow } from '../../utils/printHtml.js';
import {
  ACCOMMODATION_LABELS,
  CHECKLIST_ITEMS,
  COMPLIANCE_RECORDS,
  INITIAL_REVIEW_QUEUE,
  TRACKER_META,
} from './catalog.js';
import {
  buildRedactedAuditJson,
  buildRedactedCitizenSummary,
  enrichRecord,
  getJurisdictionOptions,
  queryComplianceRecords,
  validateWorkflowStep,
} from './engine.js';
import { scanForSensitiveContent } from './privacy.js';
import { ACCOMMODATION_CATEGORIES } from './schema.js';
import {
  createInitialDraft,
  loadSavedDraft,
  purgeSavedDraft,
  saveDraftWithConsent,
} from './storage.js';
import {
  AdminReviewQueuePanel,
  ComplianceDirectoryPanel,
  GlossaryAndHelpPanel,
  ProvenanceAuditPanel,
  VisualSummaryPanel,
} from './TrackerPanels.jsx';
import { UI_COPY } from './translations.js';
import './workspace.css';

const DEFAULT_FILTERS = Object.freeze({
  query: '',
  state: 'all',
  district: 'all',
  municipality: 'all',
  authorityId: 'all',
  authorityType: 'all',
  complianceStatus: 'all',
  freshness: 'all',
  accommodation: 'all',
  incompleteOnly: false,
  sortBy: 'name_asc',
  page: 1,
  pageSize: 3,
});

function triggerTextDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function PublicUniversityDisabilityAccommodationTracker() {
  const initialLoad = useMemo(() => loadSavedDraft(), []);
  const [language, setLanguage] = useState('en');
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [draft, setDraft] = useState(initialLoad.draft);
  const [showRecoveredBanner, setShowRecoveredBanner] = useState(initialLoad.recovered);
  const [stepErrors, setStepErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState(initialLoad.error || '');
  const [provenanceRecordId, setProvenanceRecordId] = useState(COMPLIANCE_RECORDS[0].id);
  const [queue, setQueue] = useState([...INITIAL_REVIEW_QUEUE]);
  const [extraAuditEvents, setExtraAuditEvents] = useState([]);
  const [loadState, setLoadState] = useState('ready');
  const [retryCount, setRetryCount] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  const tabRefs = useRef([]);

  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => {
      setIsOnline(true);
      announceToScreenReader('Connection restored.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      announceToScreenReader('Offline mode active. Cached records remain readable.', 'assertive');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const jurisdictionOptions = useMemo(
    () => getJurisdictionOptions(COMPLIANCE_RECORDS, filters),
    [filters],
  );

  const queryResult = useMemo(
    () => queryComplianceRecords(COMPLIANCE_RECORDS, filters),
    [filters],
  );

  const selectedRecord = useMemo(() => {
    const found = COMPLIANCE_RECORDS.find((r) => r.id === draft.selectedRecordId);
    return found ? enrichRecord(found) : null;
  }, [draft.selectedRecordId]);

  const stepValidation = useMemo(
    () => validateWorkflowStep(draft.step, draft, COMPLIANCE_RECORDS),
    [draft],
  );

  const redactedBrief = useMemo(
    () => buildRedactedCitizenSummary(draft, selectedRecord),
    [draft, selectedRecord],
  );

  const notePrivacyScan = useMemo(
    () => scanForSensitiveContent(draft.examCycleNote || ''),
    [draft.examCycleNote],
  );

  const announce = (msg) => {
    setStatusMessage(msg);
    announceToScreenReader(msg);
  };

  const handleFilterChange = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    announce('All directory filters reset.');
  };

  const handleTabKeyDown = (event, index) => {
    const tabs = copy.tabs;
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(tabs[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleSelectForWorkflow = (recordId) => {
    setDraft((prev) => ({ ...prev, selectedRecordId: recordId, step: 0 }));
    setStepErrors([]);
    setActiveTab('workflow');
    announce('Selected university loaded into guided preparation workflow.');
  };

  const handleInspectProvenance = (recordId) => {
    setProvenanceRecordId(recordId);
    setActiveTab('provenance');
    announce('Opened notice version comparison and auditable history.');
  };

  const handleStepAdvance = () => {
    const result = validateWorkflowStep(draft.step, draft, COMPLIANCE_RECORDS);
    if (!result.valid) {
      setStepErrors(result.errors);
      announce(result.errors[0]);
      return;
    }
    setStepErrors([]);
    setDraft((prev) => ({ ...prev, step: Math.min(4, prev.step + 1) }));
    announce(`Moved to step ${Math.min(5, draft.step + 2)} of 5.`);
  };

  const handleStepBack = () => {
    setStepErrors([]);
    setDraft((prev) => ({ ...prev, step: Math.max(0, prev.step - 1) }));
  };

  const handleToggleAccommodation = (catId) => {
    setDraft((prev) => {
      const exists = prev.neededAccommodations.includes(catId);
      return {
        ...prev,
        neededAccommodations: exists
          ? prev.neededAccommodations.filter((id) => id !== catId)
          : [...prev.neededAccommodations, catId],
      };
    });
  };

  const handleToggleChecklist = (itemId) => {
    setDraft((prev) => ({
      ...prev,
      checkedChecklistIds: {
        ...prev.checkedChecklistIds,
        [itemId]: !prev.checkedChecklistIds[itemId],
      },
    }));
  };

  const handleSaveDraft = () => {
    const res = saveDraftWithConsent(draft);
    announce(res.message);
    if (res.saved) {
      setDraft((prev) => ({ ...prev, updatedAt: res.updatedAt }));
    }
  };

  const handleQuickClear = () => {
    purgeSavedDraft();
    setDraft(createInitialDraft());
    setFilters(DEFAULT_FILTERS);
    setStepErrors([]);
    setShowRecoveredBanner(false);
    announce('Session and any local saved draft have been cleared.');
  };

  const handlePrint = () => {
    if (typeof window === 'undefined') return;
    const printWin = window.open('', '_blank', 'noopener,noreferrer');
    if (printWin) {
      fillTextPrintWindow(
        printWin,
        'Civic Help Setu — Accessible Exam Accommodation Summary',
        redactedBrief,
        'font-family: monospace; padding: 1.75rem; white-space: pre-wrap; font-size: 12px; line-height: 1.5; color: #000;',
      );
      if (typeof printWin.print === 'function') printWin.print();
    } else if (typeof window.print === 'function') {
      window.print();
    }
    announce('Opened print-friendly summary view.');
  };

  const handleDownloadTxt = () => {
    triggerTextDownload(
      'university-exam-accommodation-summary.txt',
      redactedBrief,
      'text/plain;charset=utf-8',
    );
    announce('Downloaded redacted .txt preparation summary.');
  };

  const handleDownloadJson = () => {
    triggerTextDownload(
      'university-exam-accommodation-audit.json',
      buildRedactedAuditJson(draft, selectedRecord),
      'application/json;charset=utf-8',
    );
    announce('Downloaded redacted .json audit copy.');
  };

  const handleSimulateLoadError = () => {
    setLoadState('error');
    setRetryCount(0);
    announce('Simulated transient error. Use Retry to recover.');
  };

  const handleRetryLoad = () => {
    setLoadState('loading');
    setRetryCount((prev) => prev + 1);
    setTimeout(() => {
      setLoadState('ready');
      announce('Compliance index recovered and loaded.');
    }, 60);
  };

  const completedChecklistCount = CHECKLIST_ITEMS.filter(
    (item) => draft.checkedChecklistIds?.[item.id],
  ).length;
  const progressPercent = Math.round(((draft.step + 1) / 5) * 100);

  return (
    <main className="pudat-page" id="main-content">
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText="Guidance Only"
        badgeType="warning"
        align="left"
        maxWidth="920px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'University Disability Accommodation Tracker' },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
      />

      {!isOnline && (
        <div className="pudat-banner pudat-banner--warning" role="alert">
          <h2>{copy.offlineTitle}</h2>
          <p>{copy.offlineBody}</p>
        </div>
      )}

      <section className="pudat-banner" aria-labelledby="pudat-info-banner-title">
        <h2 id="pudat-info-banner-title">{copy.infoBannerTitle}</h2>
        <p>{copy.infoBannerBody}</p>
      </section>

      <section className="pudat-banner pudat-banner--warning" aria-label="Privacy reminder">
        <p><strong>Privacy:</strong> {copy.privacyNote}</p>
      </section>

      {showRecoveredBanner && (
        <div className="pudat-banner pudat-banner--success" role="status">
          <h2>{copy.recoveredTitle}</h2>
          <p>
            Resumed at step {draft.step + 1} of 5 from your opt-in local browser storage. Nothing
            was uploaded.
          </p>
          <div className="pudat-actions pudat-no-print">
            <button type="button" className="pudat-btn" onClick={handleQuickClear}>
              {copy.recoveredAction}
            </button>
          </div>
        </div>
      )}

      <div className="pudat-toolbar pudat-no-print">
        <div className="pudat-toolbar-group">
          <div className="pudat-field">
            <label htmlFor="pudat-language">{copy.languageLabel}</label>
            <select
              id="pudat-language"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                announce(e.target.value === 'hi' ? 'भाषा हिन्दी पर सेट की गई।' : 'Language set to English.');
              }}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
        </div>

        <div className="pudat-toolbar-group">
          <button
            type="button"
            className="pudat-btn"
            onClick={handlePrint}
          >
            {copy.printBtn}
          </button>
          <button
            type="button"
            className="pudat-btn pudat-btn--danger"
            onClick={handleQuickClear}
          >
            {copy.quickClear}
          </button>
        </div>
      </div>

      {statusMessage && (
        <p role="status" aria-live="polite" style={{ fontSize: '0.88rem', marginBottom: '0.75rem' }}>
          {statusMessage}
        </p>
      )}

      <div
        className="pudat-tablist pudat-no-print"
        role="tablist"
        aria-label="Tracker sections"
      >
        {copy.tabs.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => { tabRefs.current[idx] = el; }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="pudat-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id={`panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
      >
        {activeTab === 'directory' && (
          <ComplianceDirectoryPanel
            language={language}
            filters={filters}
            options={jurisdictionOptions}
            queryResult={queryResult}
            loadState={loadState}
            retryCount={retryCount}
            onSimulateLoadError={handleSimulateLoadError}
            onRetryLoad={handleRetryLoad}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
            onSelectForWorkflow={handleSelectForWorkflow}
            onInspectProvenance={handleInspectProvenance}
          />
        )}

        {activeTab === 'workflow' && (
          <section aria-labelledby="pudat-workflow-heading">
            <div className="pudat-card">
              <h2 id="pudat-workflow-heading">
                5-Step Accessible Examination Accommodation Preparation
              </h2>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Step {draft.step + 1} of 5 · Progress: {progressPercent}% · Checklist:{' '}
                {completedChecklistCount}/{CHECKLIST_ITEMS.length}
              </p>

              <ol className="pudat-stepper" aria-label="Workflow steps">
                {copy.steps.map((label, idx) => (
                  <li key={label}>
                    <button
                      type="button"
                      className="pudat-step-btn"
                      aria-current={draft.step === idx ? 'step' : undefined}
                      onClick={() => {
                        setStepErrors([]);
                        setDraft((prev) => ({ ...prev, step: idx }));
                      }}
                    >
                      {idx + 1}. {label}
                    </button>
                  </li>
                ))}
              </ol>

              <div className="pudat-card" style={{ marginBottom: '1rem' }}>
                <label className="pudat-checkbox-row">
                  <input
                    type="checkbox"
                    checked={draft.consentGiven}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setDraft((prev) => ({
                        ...prev,
                        consentGiven: checked,
                        privacyMode: checked ? 'local_opt_in' : 'session_only',
                      }));
                      if (!checked) purgeSavedDraft();
                    }}
                  />
                  <span>{copy.saveConsentLabel}</span>
                </label>
                <div className="pudat-actions pudat-no-print">
                  <button
                    type="button"
                    className="pudat-btn"
                    onClick={handleSaveDraft}
                    disabled={!draft.consentGiven}
                  >
                    {copy.saveDraftBtn}
                  </button>
                  {draft.updatedAt && (
                    <span style={{ fontSize: '0.82rem', alignSelf: 'center' }}>
                      Last saved locally: {draft.updatedAt.slice(0, 19).replace('T', ' ')} UTC
                    </span>
                  )}
                </div>
              </div>

              {stepErrors.length > 0 && (
                <div className="pudat-banner pudat-banner--danger" role="alert">
                  <h2>Complete Required Items Before Continuing</h2>
                  <ul>
                    {stepErrors.map((err, i) => <li key={i}>{err}</li>)}
                  </ul>
                </div>
              )}

              {draft.step === 0 && (
                <div>
                  <h3>Step 1: Select University &amp; Authority Boundary</h3>
                  <p style={{ fontSize: '0.9rem' }}>
                    Choose one university record so your checklist applies only to that governing
                    authority — never mixing Central, State, Technical, or Open university rules.
                  </p>
                  <div className="pudat-field" style={{ maxWidth: 540 }}>
                    <label htmlFor="wf-record-select">University Record</label>
                    <select
                      id="wf-record-select"
                      value={draft.selectedRecordId}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, selectedRecordId: e.target.value }))
                      }
                    >
                      <option value="">-- Select a university record --</option>
                      {COMPLIANCE_RECORDS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.universityName} ({r.location.state})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {draft.step === 1 && (
                <div>
                  <h3>Step 2: Select Accommodation Topics (Non-Medical)</h3>
                  <p style={{ fontSize: '0.9rem' }}>
                    Pick the exam support topics you want to verify. Do not enter a diagnosis,
                    UDID number, roll number, phone, or email below.
                  </p>
                  <div className="pudat-grid">
                    {ACCOMMODATION_CATEGORIES.map((id) => (
                      <label key={id} className="pudat-checkbox-row">
                        <input
                          type="checkbox"
                          checked={draft.neededAccommodations.includes(id)}
                          onChange={() => handleToggleAccommodation(id)}
                        />
                        <span>{ACCOMMODATION_LABELS[id]}</span>
                      </label>
                    ))}
                  </div>
                  <div className="pudat-field" style={{ marginTop: '0.9rem' }}>
                    <label htmlFor="wf-note">Optional non-sensitive note (exam cycle / question)</label>
                    <textarea
                      id="wf-note"
                      value={draft.examCycleNote}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, examCycleNote: e.target.value }))
                      }
                      placeholder="Example: Confirm deadline for December semester practical exam."
                    />
                  </div>
                  {notePrivacyScan.hasSensitiveData && (
                    <div className="pudat-banner pudat-banner--danger" role="alert" style={{ marginTop: '0.75rem' }}>
                      <h2>Sensitive Content Blocked for Your Privacy</h2>
                      <p>
                        Remove personal, medical, or credential details before continuing:
                        {' '}
                        {notePrivacyScan.issues.map((i) => i.label).join('; ')}.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {draft.step === 2 && (
                <div>
                  <h3>Step 3: Review Responsible Office, Freshness &amp; Warnings</h3>
                  {!selectedRecord ? (
                    <p>Go back to Step 1 and pick a university record.</p>
                  ) : (
                    <>
                      <dl className="pudat-meta-list">
                        <div>
                          <dt>University</dt>
                          <dd>{selectedRecord.universityName}</dd>
                        </div>
                        <div>
                          <dt>Authority</dt>
                          <dd>{selectedRecord.authorityLabel}</dd>
                        </div>
                        <div>
                          <dt>Freshness</dt>
                          <dd>
                            {selectedRecord.freshness.status}
                            {selectedRecord.freshness.ageDays !== null
                              ? ` (${selectedRecord.freshness.ageDays}d)`
                              : ''}
                          </dd>
                        </div>
                        <div>
                          <dt>Compensatory Time</dt>
                          <dd>
                            {selectedRecord.compensatoryMinutesPerHour !== null
                              ? `${selectedRecord.compensatoryMinutesPerHour} min/hr`
                              : 'Unavailable (DEPwD baseline: 20 min/hr)'}
                          </dd>
                        </div>
                      </dl>
                      {stepValidation.warnings.length > 0 && (
                        <div className="pudat-banner pudat-banner--warning" role="status">
                          <h2>Transparency Warnings</h2>
                          <ul>
                            {stepValidation.warnings.map((w) => <li key={w}>{w}</li>)}
                          </ul>
                        </div>
                      )}
                      {selectedRecord.unavailableFields?.length > 0 && (
                        <p style={{ fontSize: '0.88rem' }}>
                          <strong>Fields unpublished by source:</strong>{' '}
                          {selectedRecord.unavailableFields.join('; ')}
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}

              {draft.step === 3 && (
                <div>
                  <h3>Step 4: Non-Sensitive Readiness Checklist</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {CHECKLIST_ITEMS.map((item) => (
                      <label key={item.id} className="pudat-checkbox-row">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.checkedChecklistIds?.[item.id])}
                          onChange={() => handleToggleChecklist(item.id)}
                        />
                        <span>
                          {item.label} {item.required ? '(Required)' : '(Optional)'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {draft.step === 4 && (
                <div>
                  <h3>Step 5: Review, Download &amp; Print-Friendly Summary</h3>
                  <p style={{ fontSize: '0.9rem' }}>
                    Below is your redacted, non-identifying preparation summary. Submit official
                    applications and confidential disability certificates directly through your
                    university&apos;s authorized portal or Equal Opportunity Cell.
                  </p>
                  <pre className="pudat-summary-pre" aria-label="Redacted preparation summary preview">
                    {redactedBrief}
                  </pre>
                  <div className="pudat-actions pudat-no-print">
                    <button
                      type="button"
                      className="pudat-btn pudat-btn--primary"
                      onClick={handleDownloadTxt}
                    >
                      {copy.downloadTxtBtn}
                    </button>
                    <button
                      type="button"
                      className="pudat-btn"
                      onClick={handleDownloadJson}
                    >
                      {copy.downloadJsonBtn}
                    </button>
                    <button type="button" className="pudat-btn" onClick={handlePrint}>
                      {copy.printBtn}
                    </button>
                  </div>
                </div>
              )}

              <div className="pudat-actions pudat-no-print" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="pudat-btn"
                  disabled={draft.step === 0}
                  onClick={handleStepBack}
                >
                  Previous Step
                </button>
                {draft.step < 4 && (
                  <button
                    type="button"
                    className="pudat-btn pudat-btn--primary"
                    onClick={handleStepAdvance}
                  >
                    Validate &amp; Next Step
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'provenance' && (
          <ProvenanceAuditPanel
            records={COMPLIANCE_RECORDS}
            selectedRecordId={provenanceRecordId}
            onSelectRecord={setProvenanceRecordId}
            extraAuditEvents={extraAuditEvents}
          />
        )}

        {activeTab === 'summary' && (
          <VisualSummaryPanel
            records={COMPLIANCE_RECORDS}
            onPrint={handlePrint}
            onDownloadTxt={handleDownloadTxt}
          />
        )}

        {activeTab === 'review' && (
          <AdminReviewQueuePanel
            records={COMPLIANCE_RECORDS}
            queue={queue}
            onQueueChange={setQueue}
            onAppendAuditEvent={(evt) => setExtraAuditEvents((prev) => [evt, ...prev])}
            onAnnounce={announce}
          />
        )}

        {activeTab === 'glossary' && <GlossaryAndHelpPanel language={language} />}
      </div>

      <footer
        className="pudat-card"
        style={{ marginTop: '1.5rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}
      >
        <strong>Data Owner:</strong> {TRACKER_META.dataOwner} ·{' '}
        <strong>Dataset:</strong> {TRACKER_META.datasetVersion} (ref: {TRACKER_META.referenceDate}) ·{' '}
        <strong>Cadence:</strong> {TRACKER_META.updateCadence}
      </footer>
    </main>
  );
}
