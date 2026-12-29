/**
 * @file SocialSecurityPensionWorkflow.jsx
 * @description Reusable, responsive, accessible, jurisdiction-aware workflow
 * for Social Security Pension Duplicate Beneficiary Reporting, Data Correction,
 * and Hold Resolution (#7295).
 *
 * Includes both Citizen Workflow and local Administrator Data Maintenance
 * Console. Independent informational platform only — no government affiliation,
 * no live portal integration, no outcome guarantee, and zero unnecessary
 * personal data collection.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import AdminPanel from './AdminPanel.jsx';
import {
  DUPLICATE_SCENARIOS,
  HOLD_REASONS,
  ISSUE_TRACKS,
  JURISDICTIONS,
  SCHEMES,
  WORKFLOW_META,
} from './catalog.js';
import {
  ChecklistPanel,
  DuplicateReportPanel,
  FollowUpPanel,
  GlossaryPanel,
  RoutingPanel,
  SafetyPanel,
  SourcesPanel,
} from './CitizenPanels.jsx';
import {
  buildExportJson,
  buildExportText,
  resolvePensionWorkflow,
} from './engine.js';
import { redactWorkflowText } from './privacy.js';
import {
  clearAdminState,
  clearCitizenDraft,
  createEmptyAdminState,
  loadAdminState,
  loadCitizenDraft,
  saveAdminState,
  saveCitizenDraft,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'checklist',
  'followup',
  'duplicate',
  'safety',
  'sources',
  'glossary',
];

const CHANNEL_OPTIONS = [
  { id: 'official_online_portal', label: 'Official online portal' },
  { id: 'gram_panchayat_or_ulb', label: 'Gram Panchayat / Municipal / VAO Office' },
  { id: 'bdo_or_district_social_welfare', label: 'BDO / Tehsildar / District Social Welfare Office' },
  { id: 'home_bank_branch', label: 'Home bank branch (NPCI seeding desk)' },
  { id: 'epfo_office_or_epfigms', label: 'EPFO Regional Office / EPFiGMS' },
  { id: 'csc_or_state_seva_kendra', label: 'Authorised CSC / State Seva Kendra' },
];

const CONDITION_OPTIONS = [
  { id: 'conflicting', label: 'Conflicting values across records' },
  { id: 'missing', label: 'Missing document or record' },
  { id: 'expired', label: 'Expired fee window or certificate' },
  { id: 'unavailable', label: 'State rule / live status unavailable' },
  { id: 'verified_ready', label: 'Documents ready for submission' },
];

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function SocialSecurityPensionWorkflow({
  initialViewState = 'ready',
  initialMode = 'citizen',
  asOfDate = WORKFLOW_META.lastReviewed,
}) {
  const savedDraft = useMemo(() => loadCitizenDraft(), []);
  const [adminState, setAdminState] = useState(() => loadAdminState());

  const [lang, setLang] = useState('en');
  const [mode, setMode] = useState(initialMode);
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [jurisdictionId, setJurisdictionId] = useState(
    savedDraft?.jurisdictionId || 'central_nsap'
  );
  const [schemeId, setSchemeId] = useState(savedDraft?.schemeId || 'ignoaps_old_age');
  const [issueTrack, setIssueTrack] = useState(savedDraft?.issueTrack || 'duplicate_record');
  const [holdReasonId, setHoldReasonId] = useState(savedDraft?.holdReasonId || 'duplicate_flag');
  const [duplicateScenarioId, setDuplicateScenarioId] = useState(
    savedDraft?.duplicateScenarioId || 'self_duplicate_entry'
  );
  const [dataCondition, setDataCondition] = useState(savedDraft?.dataCondition || 'conflicting');
  const [channelId, setChannelId] = useState(savedDraft?.channelId || 'official_online_portal');
  const [submissionDate, setSubmissionDate] = useState(savedDraft?.submissionDate || '');
  const [monthsOnHold, setMonthsOnHold] = useState(savedDraft?.monthsOnHold ?? '');

  const [checkedDocIds, setCheckedDocIds] = useState(savedDraft?.checkedDocIds || []);
  const [checkedStepIds, setCheckedStepIds] = useState(savedDraft?.checkedStepIds || []);
  const [consentGiven, setConsentGiven] = useState(savedDraft?.consentGiven === true);
  const [notes, setNotes] = useState(savedDraft?.notes || '');
  const [duplicateNotes, setDuplicateNotes] = useState(savedDraft?.duplicateNotes || '');
  const [statusMessage, setStatusMessage] = useState('');
  const [statusKind, setStatusKind] = useState('info');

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

  const plan = useMemo(
    () =>
      resolvePensionWorkflow(
        {
          jurisdictionId,
          schemeId,
          issueTrack,
          holdReasonId,
          duplicateScenarioId,
          dataCondition,
          channelId,
          submissionDate,
          monthsOnHold,
        },
        { overrides: adminState.overrides, asOfDate }
      ),
    [
      jurisdictionId,
      schemeId,
      issueTrack,
      holdReasonId,
      duplicateScenarioId,
      dataCondition,
      channelId,
      submissionDate,
      monthsOnHold,
      adminState.overrides,
      asOfDate,
    ]
  );

  function pushAdminUpdate(updater) {
    setAdminState((prev) => {
      const next = updater(prev);
      saveAdminState(next);
      return next;
    });
  }

  function handleApplyOverride(ov) {
    const timestamp = new Date().toISOString().slice(0, 10);
    pushAdminUpdate((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [ov.sourceId]: {
          tag: ov.tag,
          lastVerified: ov.lastVerified,
          validUntil: ov.validUntil || '',
          url: ov.url,
          reviewerNote: redactWorkflowText(ov.reviewerNote || ''),
        },
      },
      auditLog: [
        {
          timestamp,
          action: 'override_applied',
          target: ov.sourceId,
          detail: `tag=${ov.tag}; verified=${ov.lastVerified}; note=${redactWorkflowText(ov.reviewerNote || '')}`,
        },
        ...prev.auditLog,
      ],
    }));
  }

  function handleRevertOverride(targetId) {
    const timestamp = new Date().toISOString().slice(0, 10);
    pushAdminUpdate((prev) => {
      const nextOverrides = { ...prev.overrides };
      delete nextOverrides[targetId];
      return {
        ...prev,
        overrides: nextOverrides,
        auditLog: [
          {
            timestamp,
            action: 'override_reverted',
            target: targetId,
            detail: 'Restored baseline catalog metadata.',
          },
          ...prev.auditLog,
        ],
      };
    });
  }

  function handleResetAllOverrides() {
    clearAdminState();
    setAdminState(createEmptyAdminState());
  }

  function handleSubmitGapReport(report) {
    const timestamp = new Date().toISOString().slice(0, 10);
    const id = `GAP-${String(adminState.gapReports.length + 1).padStart(3, '0')}`;
    const safeSummary = redactWorkflowText(report.summary);
    pushAdminUpdate((prev) => ({
      ...prev,
      gapReports: [
        {
          id,
          sourceId: report.sourceId,
          issueKind: report.issueKind,
          summary: safeSummary,
          status: 'open',
          createdAt: timestamp,
        },
        ...prev.gapReports,
      ],
      auditLog: [
        {
          timestamp,
          action: 'gap_reported',
          target: report.sourceId,
          detail: `${id} (${report.issueKind}): ${safeSummary}`,
        },
        ...prev.auditLog,
      ],
    }));
  }

  function handleUpdateGapStatus(reportId, status) {
    const timestamp = new Date().toISOString().slice(0, 10);
    pushAdminUpdate((prev) => ({
      ...prev,
      gapReports: prev.gapReports.map((r) => (r.id === reportId ? { ...r, status } : r)),
      auditLog: [
        {
          timestamp,
          action: 'gap_status_updated',
          target: reportId,
          detail: `Status changed to ${status}`,
        },
        ...prev.auditLog,
      ],
    }));
  }

  function handleTabKeyDown(event, index) {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  }

  function handleToggleDoc(docId) {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  }

  function handleToggleStep(stepId) {
    setCheckedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  }

  function handleSaveDraft() {
    const result = saveCitizenDraft(
      {
        jurisdictionId,
        schemeId,
        issueTrack,
        holdReasonId,
        duplicateScenarioId,
        dataCondition,
        channelId,
        submissionDate,
        monthsOnHold,
        checkedDocIds,
        checkedStepIds,
        notes,
        duplicateNotes,
      },
      { consentGiven }
    );
    if (!result.saved) {
      setStatusKind('warning');
      setStatusMessage(
        'Consent is required before saving any draft locally. Check the consent box first.'
      );
      return;
    }
    const redactedNotice = result.redactedFields.length
      ? ` Redacted fields: ${result.redactedFields.join(', ')}.`
      : '';
    setStatusKind('success');
    setStatusMessage(`Draft saved locally (${result.storageMode}).${redactedNotice}`);
  }

  function handleClearDraft() {
    clearCitizenDraft();
    setConsentGiven(false);
    setCheckedDocIds([]);
    setCheckedStepIds([]);
    setNotes('');
    setDuplicateNotes('');
    setSubmissionDate('');
    setMonthsOnHold('');
    setStatusKind('info');
    setStatusMessage('Local draft cleared from browser storage.');
  }

  function handleResetInputs() {
    setJurisdictionId('central_nsap');
    setSchemeId('ignoaps_old_age');
    setIssueTrack('duplicate_record');
    setHoldReasonId('duplicate_flag');
    setDuplicateScenarioId('self_duplicate_entry');
    setDataCondition('conflicting');
    setChannelId('official_online_portal');
    setSubmissionDate('');
    setMonthsOnHold('');
    setViewState('ready');
    setStatusKind('info');
    setStatusMessage('Workflow reset to default Central NSAP baseline.');
  }

  function handleExportText() {
    if (!plan.ok) {
      setStatusKind('warning');
      setStatusMessage('Fix invalid input fields before exporting a summary.');
      return;
    }
    const text = buildExportText(plan, { notes, duplicateNotes, checkedDocIds, checkedStepIds });
    downloadTextFile('pension-workflow-summary-redacted.txt', text, 'text/plain;charset=utf-8');
    setStatusKind('success');
    setStatusMessage('Redacted text summary prepared.');
  }

  function handleExportJson() {
    if (!plan.ok) {
      setStatusKind('warning');
      setStatusMessage('Fix invalid input fields before exporting JSON.');
      return;
    }
    const json = buildExportJson(plan, { notes, duplicateNotes, checkedDocIds, checkedStepIds });
    downloadTextFile(
      'pension-workflow-summary-redacted.json',
      json,
      'application/json;charset=utf-8'
    );
    setStatusKind('success');
    setStatusMessage('Redacted JSON summary prepared.');
  }

  const fieldErrors = plan.validation?.fieldErrors || {};

  return (
    <div className="ssp-shell">
      <a href="#ssp-main-content" className="ssp-skip-link">
        {copy.skipLink}
      </a>
      <div className="ssp-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText="No Live Integration"
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="ssp-top-controls">
            <div className="ssp-mode-switch" role="group" aria-label="Workspace mode">
              <button
                type="button"
                className={`ssp-mode-btn${mode === 'citizen' ? ' ssp-mode-btn--active' : ''}`}
                aria-pressed={mode === 'citizen'}
                onClick={() => setMode('citizen')}
              >
                {copy.modeCitizen}
              </button>
              <button
                type="button"
                className={`ssp-mode-btn${mode === 'admin' ? ' ssp-mode-btn--active' : ''}`}
                aria-pressed={mode === 'admin'}
                onClick={() => setMode('admin')}
              >
                {copy.modeAdmin}
              </button>
            </div>
            <label htmlFor="ssp-language" className="ssp-inline-label">
              {copy.languageLabel}:
            </label>
            <select
              id="ssp-language"
              className="ssp-select ssp-select--compact"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </StandardPageHeader>

        <main id="ssp-main-content">
          <div className="ssp-banner ssp-banner--disclaimer" role="note">
            <strong>{copy.disclaimerTitle}</strong> {copy.disclaimerBody}
          </div>

          <div className="ssp-banner ssp-banner--otp" role="alert">
            <strong>{copy.otpWarningTitle}</strong> {copy.otpWarningBody}
          </div>

          {!isOnline && (
            <div className="ssp-banner ssp-banner--info" role="status">
              {copy.offlineNotice}
            </div>
          )}

          {statusMessage && (
            <div
              className={`ssp-banner ssp-banner--${statusKind === 'warning' ? 'warning' : statusKind === 'success' ? 'success' : 'info'}`}
              role="status"
              aria-live="polite"
            >
              {statusMessage}
            </div>
          )}

          {viewState === 'loading' && (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          )}

          {viewState === 'empty' && (
            <EmptyState
              title={copy.emptyTitle}
              message={copy.emptyMessage}
              actionLabel="Reset workflow"
              onAction={handleResetInputs}
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              onRetry={handleResetInputs}
              retryLabel="Reset and retry"
            />
          )}

          {viewState === 'ready' && mode === 'admin' && (
            <AdminPanel
              adminState={adminState}
              evaluatedSources={plan.evaluatedSources || []}
              onApplyOverride={handleApplyOverride}
              onRevertOverride={handleRevertOverride}
              onResetAllOverrides={handleResetAllOverrides}
              onUpdateGapStatus={handleUpdateGapStatus}
              copy={copy}
            />
          )}

          {viewState === 'ready' && mode === 'citizen' && (
            <>
              <section className="ssp-card" aria-label="Pension workflow selectors">
                <h2>Configure Your Guidance Pathway</h2>
                <div className="ssp-form-grid">
                  <div className="ssp-field">
                    <label htmlFor="ssp-jurisdiction">State / Jurisdiction</label>
                    <select
                      id="ssp-jurisdiction"
                      className="ssp-select"
                      value={jurisdictionId}
                      aria-invalid={Boolean(fieldErrors.jurisdictionId)}
                      onChange={(e) => setJurisdictionId(e.target.value)}
                    >
                      {JURISDICTIONS.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.name}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.jurisdictionId && (
                      <span className="ssp-field-error">{fieldErrors.jurisdictionId}</span>
                    )}
                  </div>

                  <div className="ssp-field">
                    <label htmlFor="ssp-scheme">Pension Scheme</label>
                    <select
                      id="ssp-scheme"
                      className="ssp-select"
                      value={schemeId}
                      aria-invalid={Boolean(fieldErrors.schemeId)}
                      onChange={(e) => setSchemeId(e.target.value)}
                    >
                      {SCHEMES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.shortName}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.schemeId && (
                      <span className="ssp-field-error">{fieldErrors.schemeId}</span>
                    )}
                  </div>

                  <div className="ssp-field">
                    <label htmlFor="ssp-track">Issue Type</label>
                    <select
                      id="ssp-track"
                      className="ssp-select"
                      value={issueTrack}
                      aria-invalid={Boolean(fieldErrors.issueTrack)}
                      onChange={(e) => setIssueTrack(e.target.value)}
                    >
                      {ISSUE_TRACKS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.issueTrack && (
                      <span className="ssp-field-error">{fieldErrors.issueTrack}</span>
                    )}
                  </div>

                  <div className="ssp-field">
                    <label htmlFor="ssp-hold-reason">Hold / Mismatch Reason</label>
                    <select
                      id="ssp-hold-reason"
                      className="ssp-select"
                      value={holdReasonId}
                      onChange={(e) => setHoldReasonId(e.target.value)}
                    >
                      {HOLD_REASONS.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ssp-field">
                    <label htmlFor="ssp-dup-scenario">Duplicate Scenario</label>
                    <select
                      id="ssp-dup-scenario"
                      className="ssp-select"
                      value={duplicateScenarioId}
                      onChange={(e) => setDuplicateScenarioId(e.target.value)}
                    >
                      {DUPLICATE_SCENARIOS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ssp-field">
                    <label htmlFor="ssp-channel">Preferred Submission Channel</label>
                    <select
                      id="ssp-channel"
                      className="ssp-select"
                      value={channelId}
                      onChange={(e) => setChannelId(e.target.value)}
                    >
                      {CHANNEL_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ssp-field">
                    <label htmlFor="ssp-condition">Record Data Condition</label>
                    <select
                      id="ssp-condition"
                      className="ssp-select"
                      value={dataCondition}
                      onChange={(e) => setDataCondition(e.target.value)}
                    >
                      {CONDITION_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ssp-field">
                    <label htmlFor="ssp-submission-date">
                      Submission Date (optional, YYYY-MM-DD)
                    </label>
                    <input
                      id="ssp-submission-date"
                      type="text"
                      className="ssp-input"
                      value={submissionDate}
                      aria-invalid={Boolean(fieldErrors.submissionDate)}
                      aria-describedby={
                        fieldErrors.submissionDate ? 'ssp-submission-date-err' : undefined
                      }
                      onChange={(e) => setSubmissionDate(e.target.value)}
                      placeholder="YYYY-MM-DD"
                    />
                    {fieldErrors.submissionDate && (
                      <span id="ssp-submission-date-err" className="ssp-field-error" role="alert">
                        {fieldErrors.submissionDate}
                      </span>
                    )}
                  </div>

                  <div className="ssp-field">
                    <label htmlFor="ssp-months-hold">Months on Hold (optional, 0–120)</label>
                    <input
                      id="ssp-months-hold"
                      type="number"
                      min="0"
                      max="120"
                      className="ssp-input"
                      value={monthsOnHold}
                      aria-invalid={Boolean(fieldErrors.monthsOnHold)}
                      aria-describedby={
                        fieldErrors.monthsOnHold ? 'ssp-months-hold-err' : undefined
                      }
                      onChange={(e) => setMonthsOnHold(e.target.value)}
                      placeholder="e.g. 2"
                    />
                    {fieldErrors.monthsOnHold && (
                      <span id="ssp-months-hold-err" className="ssp-field-error" role="alert">
                        {fieldErrors.monthsOnHold}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              <div className="ssp-tablist" role="tablist" aria-label="Pension workflow sections">
                {TAB_KEYS.map((key, idx) => (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`ssp-tab-${key}`}
                    aria-selected={activeTab === key}
                    aria-controls={`ssp-panel-${key}`}
                    tabIndex={activeTab === key ? 0 : -1}
                    className={`ssp-tab${activeTab === key ? ' ssp-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {copy.tabs[key]}
                  </button>
                ))}
              </div>

              {!plan.ok ? (
                <div className="ssp-banner ssp-banner--otp" role="alert">
                  <strong>Please fix the highlighted input errors:</strong>{' '}
                  {Object.values(fieldErrors).join(' ')}
                </div>
              ) : (
                <div
                  role="tabpanel"
                  id={`ssp-panel-${activeTab}`}
                  aria-labelledby={`ssp-tab-${activeTab}`}
                >
                  {activeTab === 'route' && <RoutingPanel plan={plan} />}
                  {activeTab === 'checklist' && (
                    <ChecklistPanel
                      plan={plan}
                      checkedDocIds={checkedDocIds}
                      onToggleDoc={handleToggleDoc}
                    />
                  )}
                  {activeTab === 'followup' && (
                    <FollowUpPanel
                      plan={plan}
                      checkedStepIds={checkedStepIds}
                      onToggleStep={handleToggleStep}
                      notes={notes}
                      onNotesChange={setNotes}
                      consentGiven={consentGiven}
                      onConsentChange={setConsentGiven}
                      onSaveDraft={handleSaveDraft}
                      onClearDraft={handleClearDraft}
                      onExportText={handleExportText}
                      onExportJson={handleExportJson}
                      copy={copy}
                    />
                  )}
                  {activeTab === 'duplicate' && (
                    <DuplicateReportPanel
                      plan={plan}
                      duplicateNotes={duplicateNotes}
                      onDuplicateNotesChange={setDuplicateNotes}
                    />
                  )}
                  {activeTab === 'safety' && <SafetyPanel plan={plan} />}
                  {activeTab === 'sources' && (
                    <SourcesPanel
                      plan={plan}
                      onSubmitGapReport={handleSubmitGapReport}
                      copy={copy}
                    />
                  )}
                  {activeTab === 'glossary' && <GlossaryPanel />}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
