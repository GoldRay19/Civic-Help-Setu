/**
 * Employment Exchange Registration Renewal & Profile Correction Casebook (#6100).
 *
 * Modular, accessible, responsive, multilingual-ready civic workspace that
 * extends the existing /employment-exchange-registration-renewal page
 * without duplicating routes or modifying shared registries.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { isFormDirty } from '../../utils/formDraft.js';
import {
  CATALOG_VERSION,
  COMMON_SCENARIOS,
  DEFAULT_CHECKLIST_ITEMS,
  GLOSSARY_TERMS,
  GUIDED_STEPS,
  JURISDICTION_LEVELS,
  SAMPLE_SCENARIOS,
  SOURCE_RECORDS,
  VERIFICATION_STATUSES,
  WORKSPACE_FIELDS,
  getCasebookLabel,
} from './catalog.js';
import {
  ROLE_PERMISSIONS,
  applyRecordAmendment,
  buildCasebookExportCsv,
  buildCasebookExportJson,
  buildCasebookExportText,
  buildEvidenceChronology,
  buildFollowUpDraft,
  canPerformAction,
  computeChecklistProgress,
  createAuditEntry,
  createLocalDate,
  detectDuplicateEvidence,
  detectDuplicateRecords,
  evaluateSourceFreshness,
  filterRecordsByJurisdiction,
  validateCaseForm,
  validateEvidenceEntry,
  validatePublicRecord,
} from './casebookEngine.js';
import {
  PRIVACY_NOTICE,
  detectSensitiveData,
  maskReference,
  redactCasebookText,
  sanitizePlainText,
} from './privacy.js';
import {
  clearDraft,
  hasRecoverableDraft,
  loadAuditLog,
  loadDraft,
  saveAuditLog,
  saveDraft,
} from './storage.js';
import './casebook.css';

const EMPTY_FORM = Object.freeze(
  Object.fromEntries(WORKSPACE_FIELDS.map((field) => [field.key, ''])),
);

const TABS = Object.freeze([
  { id: 'overview', label: 'Overview & Journey' },
  { id: 'details', label: 'Case Details' },
  { id: 'checklist', label: 'Checklist & Evidence' },
  { id: 'sources', label: 'Rules & Sources' },
  { id: 'review', label: 'Review & Audit Log' },
]);

function useSafeOnlineStatus(override) {
  const [online, setOnline] = useState(() => {
    if (typeof override === 'boolean') return override;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  });

  useEffect(() => {
    if (typeof override === 'boolean' || typeof window === 'undefined') return undefined;
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [override]);

  return typeof override === 'boolean' ? override : online;
}

function triggerDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

function statusBadgeClass(status) {
  if (status === 'verified') return 'eec-badge eec-badge--verified';
  if (status === 'conflicting' || status === 'unavailable') return 'eec-badge eec-badge--conflicting';
  if (status === 'superseded') return 'eec-badge eec-badge--superseded';
  return 'eec-badge eec-badge--stale';
}

function jurisdictionLabel(levelId) {
  const found = JURISDICTION_LEVELS.find((lvl) => lvl.id === levelId);
  return found ? found.label : levelId;
}

export default function EmploymentExchangeCasebook({
  initialTab = 'overview',
  initialLanguage = 'en',
  initialRole = 'citizen',
  initialViewState = 'ready',
  initialForm = null,
  initialEvidence = null,
  initialChecked = null,
  initialNotes = '',
  referenceDate,
  isOnlineOverride,
}) {
  const today = createLocalDate(referenceDate);
  const isOnline = useSafeOnlineStatus(isOnlineOverride);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [language, setLanguage] = useState(initialLanguage);
  const [showPlainGlossary, setShowPlainGlossary] = useState(false);
  const [viewState, setViewState] = useState(initialViewState);
  const [actorRole, setActorRole] = useState(initialRole);

  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, ...(initialForm || {}) }));
  const [checked, setChecked] = useState(() => ({ ...(initialChecked || {}) }));
  const [evidence, setEvidence] = useState(() => (Array.isArray(initialEvidence) ? initialEvidence : []));
  const [notes, setNotes] = useState(initialNotes || '');
  const [records, setRecords] = useState(() => SOURCE_RECORDS.map((r) => ({ ...r })));
  const [auditLog, setAuditLog] = useState(() => loadAuditLog());

  const [showErrors, setShowErrors] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');

  const [draftAvailable, setDraftAvailable] = useState(() => {
    if (initialForm || initialEvidence || initialChecked || initialNotes) return false;
    return hasRecoverableDraft();
  });

  // Evidence entry form state
  const [evDate, setEvDate] = useState(today);
  const [evType, setEvType] = useState('');
  const [evRequirement, setEvRequirement] = useState('required');
  const [evJurisdiction, setEvJurisdiction] = useState('state');
  const [evMaskedRef, setEvMaskedRef] = useState('');
  const [evSummary, setEvSummary] = useState('');
  const [evError, setEvError] = useState('');

  // Reviewer amendment form state
  const [selectedRecordId, setSelectedRecordId] = useState(SOURCE_RECORDS[0].id);
  const [reviewNewStatus, setReviewNewStatus] = useState('verified');
  const [reviewNewVersion, setReviewNewVersion] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewError, setReviewError] = useState('');

  // Tab keyboard navigation refs
  const tabRefs = useRef([]);

  const t = (key) => getCasebookLabel(language, key);

  const caseValidation = useMemo(() => validateCaseForm(form), [form]);
  const checklistProgress = useMemo(() => computeChecklistProgress(checked), [checked]);
  const chronology = useMemo(() => buildEvidenceChronology(evidence), [evidence]);
  const filteredRecords = useMemo(
    () => filterRecordsByJurisdiction(records, jurisdictionFilter),
    [records, jurisdictionFilter],
  );
  const duplicateRecordsInfo = useMemo(() => {
    const flagged = [];
    for (const rec of records) {
      const check = detectDuplicateRecords(records, rec);
      if (check.isDuplicate) flagged.push(rec.id);
    }
    return [...new Set(flagged)];
  }, [records]);

  const dirty = useMemo(
    () => isFormDirty(form, EMPTY_FORM) || evidence.length > 0 || checklistProgress.completedTotal > 0 || Boolean(notes.trim()),
    [form, evidence.length, checklistProgress.completedTotal, notes],
  );

  const followUpDraft = useMemo(() => buildFollowUpDraft(form), [form]);
  const exportPayload = useMemo(
    () => ({
      form,
      checked,
      evidence,
      notes,
      records,
      auditLog,
      referenceDate: today,
    }),
    [form, checked, evidence, notes, records, auditLog, today],
  );
  const exportTextPreview = useMemo(() => buildCasebookExportText(exportPayload), [exportPayload]);

  const notesSensitiveWarnings = useMemo(() => detectSensitiveData(notes), [notes]);

  const sourceStats = useMemo(() => {
    let needsReview = 0;
    let staleCount = 0;
    let conflictingCount = 0;
    let supersededCount = 0;
    for (const rec of records) {
      const info = evaluateSourceFreshness(rec, today);
      if (info.needsReview) needsReview += 1;
      if (info.flags.includes('stale')) staleCount += 1;
      if (info.flags.includes('conflicting')) conflictingCount += 1;
      if (info.flags.includes('superseded')) supersededCount += 1;
    }
    return { needsReview, staleCount, conflictingCount, supersededCount };
  }, [records, today]);

  // Auto-save redacted local draft whenever dirty
  useEffect(() => {
    if (!dirty || draftAvailable) return;
    saveDraft({ form, checked, evidence, notes });
  }, [dirty, draftAvailable, form, checked, evidence, notes]);

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    const btn = tabRefs.current[nextIndex];
    if (btn && typeof btn.focus === 'function') btn.focus();
  }

  function handleFieldChange(fieldKey, value) {
    setForm((prev) => ({ ...prev, [fieldKey]: value }));
    setStatusMessage('');
  }

  function handleToggleChecklist(index) {
    setChecked((prev) => ({ ...prev, [index]: !prev[index] }));
  }

  function handleRestoreDraft() {
    const saved = loadDraft();
    if (!saved) {
      setDraftAvailable(false);
      return;
    }
    setForm({ ...EMPTY_FORM, ...(saved.form || {}) });
    setChecked(saved.checked || {});
    setEvidence(Array.isArray(saved.evidence) ? saved.evidence : []);
    setNotes(saved.notes || '');
    setDraftAvailable(false);
    setStatusMessage('Recovered redacted draft from this browser.');
  }

  function handleDiscardDraft() {
    clearDraft();
    setDraftAvailable(false);
    setStatusMessage('Saved draft discarded.');
  }

  function handleLoadSample() {
    const sample = SAMPLE_SCENARIOS[0];
    setForm({ ...EMPTY_FORM, ...sample.form });
    setChecked({ ...sample.checked });
    setEvidence(sample.evidence.map((e) => ({ ...e })));
    setNotes(sample.notes);
    setDraftAvailable(false);
    setStatusMessage('Loaded synthetic example scenario. Replace placeholders with non-sensitive details.');
  }

  function handleResetWorkspace() {
    setForm({ ...EMPTY_FORM });
    setChecked({});
    setEvidence([]);
    setNotes('');
    setShowErrors(false);
    setEvError('');
    setReviewError('');
    clearDraft();
    setDraftAvailable(false);
    setStatusMessage('Workspace and local draft cleared.');
  }

  function handleAddEvidence(event) {
    if (event) event.preventDefault();
    setEvError('');
    const candidate = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: evDate,
      documentType: sanitizePlainText(evType, 120),
      requirement: evRequirement,
      jurisdictionLevel: evJurisdiction,
      maskedRef: maskReference(evMaskedRef),
      summary: sanitizePlainText(evSummary, 240),
      sourceOrigin: 'user_entered',
    };

    const validation = validateEvidenceEntry(candidate);
    if (!validation.valid) {
      setEvError(Object.values(validation.errors)[0]);
      return;
    }

    const dupCheck = detectDuplicateEvidence(evidence, candidate);
    if (dupCheck.isDuplicate) {
      setEvError('Duplicate entry detected: a matching evidence note already exists for this date and summary/reference.');
      return;
    }

    const safeEntry = {
      ...candidate,
      summary: redactCasebookText(candidate.summary),
    };
    setEvidence((prev) => [safeEntry, ...prev]);
    setEvType('');
    setEvMaskedRef('');
    setEvSummary('');
    setStatusMessage(
      validation.sensitiveWarnings.length > 0
        ? 'Evidence note added with automatic sensitive-data redaction (User-entered, not official status).'
        : 'Evidence note added to chronology (User-entered, not official status).',
    );
  }

  function handleRemoveEvidence(id) {
    setEvidence((prev) => prev.filter((item) => item.id !== id));
    setStatusMessage('Evidence entry removed from local session.');
  }

  function handleApplyReview(event) {
    if (event) event.preventDefault();
    setReviewError('');
    const target = records.find((rec) => rec.id === selectedRecordId);
    if (!target) {
      setReviewError('Select a public source record first.');
      return;
    }

    const result = applyRecordAmendment({
      record: target,
      actorRole,
      reviewerNote: reviewNote,
      newStatus: reviewNewStatus,
      newVersion: reviewNewVersion || target.sourceVersion,
      amendmentSummary: reviewNote,
      verifiedDate: today,
      existingRecords: records,
    });

    if (!result.ok) {
      setReviewError(result.error);
      return;
    }

    setRecords((prev) =>
      prev.map((rec) => (rec.id === target.id ? result.updatedRecord : rec)),
    );
    const nextAudit = [result.auditEntry, ...auditLog];
    setAuditLog(nextAudit);
    saveAuditLog(nextAudit);
    setReviewNote('');
    setReviewNewVersion('');
    setStatusMessage('Simulated local review recorded in audit history (does not change live government data).');
  }

  function handleCheckPublicValidation() {
    const target = records.find((rec) => rec.id === selectedRecordId);
    if (!target) return;
    const res = validatePublicRecord(target);
    const entry = createAuditEntry({
      actorRole,
      action: 'validation_check',
      recordId: target.id,
      reviewerNote: res.valid ? 'Passed local schema & provenance validation.' : 'Validation issues found.',
      fieldChanges: res.errors,
    });
    const nextAudit = [entry, ...auditLog];
    setAuditLog(nextAudit);
    saveAuditLog(nextAudit);
    setStatusMessage(res.valid ? 'Selected record passed schema validation.' : 'Selected record has validation issues.');
  }

  function handleCopy(text, okMsg) {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setStatusMessage('Clipboard unavailable. Use the download or print options.');
      return;
    }
    navigator.clipboard.writeText(text)
      .then(() => setStatusMessage(okMsg))
      .catch(() => setStatusMessage('Copy failed. Use the download option instead.'));
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  function handleExportTxt() {
    const ok = triggerDownload('employment-exchange-casebook-notes.txt', exportTextPreview);
    setStatusMessage(ok ? 'Redacted .txt notes download prepared.' : 'Download unavailable in this environment.');
  }

  function handleExportJson() {
    const json = buildCasebookExportJson(exportPayload);
    const ok = triggerDownload(
      'employment-exchange-casebook-bundle.json',
      json,
      'application/json;charset=utf-8',
    );
    setStatusMessage(ok ? 'Redacted .json bundle download prepared.' : 'Download unavailable in this environment.');
  }

  function handleExportCsv() {
    const csv = buildCasebookExportCsv(evidence);
    const ok = triggerDownload(
      'employment-exchange-evidence-chronology.csv',
      csv,
      'text/csv;charset=utf-8',
    );
    setStatusMessage(ok ? 'Formula-safe redacted .csv chronology download prepared.' : 'Download unavailable in this environment.');
  }

  const canReview = canPerformAction(actorRole, 'canAmendPublicRecord');

  return (
    <main className="eec-workspace" aria-labelledby="eec-page-heading">
      <div className="eec-top-bar eec-no-print">
        <div className="eec-back-link">
          <Link to="/services">← Return to services</Link>
        </div>
        <div className="eec-utility-controls">
          <label htmlFor="eec-lang-select" className="eec-eyebrow" style={{ textTransform: 'none', letterSpacing: 0 }}>
            Language:{' '}
          </label>
          <select
            id="eec-lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Select interface language"
            className="eec-btn eec-btn--secondary eec-btn--sm"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Ready)</option>
          </select>
          <button
            type="button"
            className="eec-btn eec-btn--secondary eec-btn--sm"
            aria-pressed={showPlainGlossary}
            onClick={() => setShowPlainGlossary((v) => !v)}
          >
            {showPlainGlossary ? 'Hide plain-language terms' : 'Explain official terms'}
          </button>
        </div>
      </div>

      <header className="eec-hero">
        <span className="eec-eyebrow">{t('eyebrow')}</span>
        <h1 id="eec-page-heading">{t('heading')}</h1>
        <p>{t('subtitle')}</p>
        <div className="eec-meta-strip">
          <span className="eec-badge eec-badge--neutral">Catalog {CATALOG_VERSION}</span>
          <span className="eec-badge eec-badge--user">{t('userEnteredBadge')}</span>
          <span className="eec-badge eec-badge--stale">
            {sourceStats.needsReview} of {records.length} sources flagged for review
          </span>
        </div>
      </header>

      <aside className="eec-banner" role="note" aria-label="Independent platform and privacy notice">
        <strong>{t('nonOfficialBannerTitle')}</strong>
        <p>{t('nonOfficialBannerBody')}</p>
        <p><strong>Privacy reminder:</strong> {PRIVACY_NOTICE}</p>
      </aside>

      {!isOnline && (
        <div className="eec-banner eec-banner--offline" role="status" aria-live="polite">
          <strong>Offline mode active</strong>
          <p>{t('offlineBanner')}</p>
        </div>
      )}

      {draftAvailable && (
        <div className="eec-banner eec-banner--recovery eec-no-print" role="region" aria-label="Saved draft recovery">
          <div>
            <strong>{t('draftRecoveryTitle')}</strong>
            <p>{t('draftRecoveryBody')}</p>
          </div>
          <div className="eec-actions" style={{ marginTop: 0 }}>
            <button type="button" className="eec-btn eec-btn--sm" onClick={handleRestoreDraft}>
              {t('restoreDraftBtn')}
            </button>
            <button type="button" className="eec-btn eec-btn--secondary eec-btn--sm" onClick={handleDiscardDraft}>
              {t('discardDraftBtn')}
            </button>
          </div>
        </div>
      )}

      {viewState === 'loading' && (
        <LoadingState
          title="Loading employment exchange guidance"
          message="Preparing jurisdiction-separated records and local checklist..."
        />
      )}

      {viewState === 'error' && (
        <ErrorState
          title="Unable to display live source catalog"
          message="External verification could not be completed. You can retry or continue with cached local guidance."
          onRetry={() => setViewState('ready')}
          retryLabel="Retry loading casebook"
        />
      )}

      {viewState === 'empty' && (
        <EmptyState
          title="No casebook records loaded"
          message="Start a fresh renewal preparation checklist or load the synthetic example scenario."
          actionLabel="Load synthetic example"
          onAction={() => {
            setViewState('ready');
            handleLoadSample();
          }}
        />
      )}

      {viewState === 'ready' && (
        <>
          <div className="eec-tabs eec-no-print" role="tablist" aria-label="Casebook sections">
            {TABS.map((tab, index) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`eec-tab-${tab.id}`}
                  ref={(el) => { tabRefs.current[index] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`eec-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  className={isSelected ? 'eec-tab-btn' : 'eec-tab-btn eec-tab-btn--inactive'}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setStatusMessage('');
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <section className="eec-panel" aria-label="Preparation progress summary">
            <div className="eec-section-head">
              <span className="eec-eyebrow">Your progress (local only)</span>
              <h2>Preparation status</h2>
              <p>Progress tracks checklist items you mark complete in this browser. It is never an official application status.</p>
            </div>
            <div className="eec-progress-wrap">
              <div className="eec-progress-copy">
                <span>Checklist completion</span>
                <strong>{checklistProgress.percent}%</strong>
              </div>
              <div
                className="eec-progress-track"
                role="progressbar"
                aria-label="Checklist completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={checklistProgress.percent}
              >
                <span style={{ width: `${checklistProgress.percent}%` }} />
              </div>
            </div>
            <div className="eec-summary-grid">
              <div className="eec-stat-card">
                <strong>{checklistProgress.completedRequired}/{checklistProgress.requiredTotal}</strong>
                <span>Required items checked</span>
              </div>
              <div className="eec-stat-card">
                <strong>{checklistProgress.completedOptional}/{checklistProgress.optionalTotal}</strong>
                <span>Optional items checked</span>
              </div>
              <div className="eec-stat-card">
                <strong>{chronology.length}</strong>
                <span>User-entered evidence notes</span>
              </div>
              <div className="eec-stat-card">
                <strong>{sourceStats.staleCount + sourceStats.conflictingCount}</strong>
                <span>Stale / conflicting sources</span>
              </div>
            </div>
          </section>

          {showPlainGlossary && (
            <section className="eec-panel" aria-label="Plain-language terminology glossary">
              <div className="eec-section-head">
                <span className="eec-eyebrow">Plain-language helper</span>
                <h2>Official terms explained</h2>
                <p>Quick definitions to help residents read employment exchange notices without specialist jargon.</p>
              </div>
              <div className="eec-grid-2">
                {GLOSSARY_TERMS.map((item) => (
                  <div className="eec-glossary-box" key={item.id}>
                    <strong>{item.term}</strong>
                    <p style={{ margin: '3px 0 0' }}>{item.plainDefinition}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 1: OVERVIEW & JOURNEY */}
          {activeTab === 'overview' && (
            <div id="eec-panel-overview" role="tabpanel" aria-labelledby="eec-tab-overview">
              <section className="eec-panel">
                <div className="eec-section-head">
                  <span className="eec-eyebrow">Guided journey</span>
                  <h2>Five plain-language steps</h2>
                  <p>Follow the current instructions published by the authority holding your registration.</p>
                </div>
                <ol className="eec-step-list">
                  {GUIDED_STEPS.map((step) => (
                    <li className="eec-step-card" key={step.stepNumber}>
                      <span className="eec-step-num" aria-hidden="true">{step.stepNumber}</span>
                      <div>
                        <h3>{step.title}</h3>
                        <p>{step.plainSummary}</p>
                        <p><strong>Important:</strong> {step.officialNote}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="eec-actions eec-no-print">
                  <button type="button" className="eec-btn" onClick={() => setActiveTab('details')}>
                    Start case details
                  </button>
                  <button type="button" className="eec-btn eec-btn--secondary" onClick={handleLoadSample}>
                    Load synthetic example
                  </button>
                </div>
              </section>

              <section className="eec-panel">
                <div className="eec-section-head">
                  <span className="eec-eyebrow">Common situations</span>
                  <h2>Choose the question closest to yours</h2>
                  <p>These prompts help you ask the issuing office directly. They are not eligibility determinations.</p>
                </div>
                <div className="eec-grid-2">
                  {COMMON_SCENARIOS.map((scenario) => (
                    <article className="eec-card" key={scenario.id}>
                      <h3>{scenario.title}</h3>
                      <p>{scenario.summary}</p>
                      <p><em>Ask:</em> {scenario.promptQuestion}</p>
                      <div className="eec-actions eec-no-print">
                        <button
                          type="button"
                          className="eec-btn eec-btn--secondary eec-btn--sm"
                          onClick={() => handleCopy(scenario.promptQuestion, 'Question prompt copied.')}
                        >
                          Copy question
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: CASE DETAILS */}
          {activeTab === 'details' && (
            <div id="eec-panel-details" role="tabpanel" aria-labelledby="eec-tab-details">
              <section className="eec-panel">
                <div className="eec-section-head">
                  <span className="eec-eyebrow">Step one</span>
                  <h2>Record non-sensitive case details</h2>
                  <p>Saved locally in your browser with automatic sensitive-data redaction. Never enter passwords, OTPs, Aadhaar, or bank details.</p>
                </div>
                <div className="eec-grid-2">
                  {WORKSPACE_FIELDS.map((fieldDef) => {
                    const inputId = `eec-field-${fieldDef.key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                    const error = showErrors ? caseValidation.errors[fieldDef.key] : '';
                    const sensitiveWarn = caseValidation.sensitiveWarnings[fieldDef.key];
                    return (
                      <label className="eec-field" htmlFor={inputId} key={fieldDef.key}>
                        <span>
                          {fieldDef.label}
                          {fieldDef.required ? ' *' : ' (optional)'}
                        </span>
                        {fieldDef.type === 'textarea' ? (
                          <textarea
                            id={inputId}
                            value={form[fieldDef.key]}
                            maxLength={fieldDef.maxLength}
                            placeholder={fieldDef.placeholder}
                            aria-invalid={Boolean(error)}
                            onChange={(e) => handleFieldChange(fieldDef.key, e.target.value)}
                          />
                        ) : (
                          <input
                            id={inputId}
                            type={fieldDef.type}
                            value={form[fieldDef.key]}
                            maxLength={fieldDef.maxLength}
                            placeholder={fieldDef.placeholder}
                            aria-invalid={Boolean(error)}
                            onChange={(e) => handleFieldChange(fieldDef.key, e.target.value)}
                          />
                        )}
                        <small>{fieldDef.helper}</small>
                        {error && <span className="eec-error" role="alert">{error}</span>}
                        {sensitiveWarn && <span className="eec-field-warn" role="status">{sensitiveWarn}</span>}
                      </label>
                    );
                  })}
                </div>
                <div className="eec-actions eec-no-print">
                  <button
                    type="button"
                    className="eec-btn"
                    onClick={() => {
                      setShowErrors(true);
                      if (!caseValidation.valid) {
                        setStatusMessage('Please fix the highlighted validation issues.');
                        return;
                      }
                      handleCopy(followUpDraft, 'Redacted follow-up enquiry draft copied.');
                    }}
                  >
                    Validate & copy enquiry draft
                  </button>
                  <button
                    type="button"
                    className="eec-btn eec-btn--secondary"
                    onClick={() => setActiveTab('checklist')}
                  >
                    Continue to checklist
                  </button>
                </div>
              </section>

              <section className="eec-panel">
                <div className="eec-section-head">
                  <span className="eec-eyebrow">Enquiry preparation</span>
                  <h2>Neutral follow-up message preview</h2>
                  <p>Automatically redacts detected personal identifiers before preview or copy.</p>
                </div>
                <pre className="eec-pre" data-testid="followup-draft-preview">{followUpDraft}</pre>
              </section>
            </div>
          )}

          {/* TAB 3: CHECKLIST & EVIDENCE */}
          {activeTab === 'checklist' && (
            <div id="eec-panel-checklist" role="tabpanel" aria-labelledby="eec-tab-checklist">
              <section className="eec-panel">
                <div className="eec-section-head">
                  <span className="eec-eyebrow">Step two · Required vs optional</span>
                  <h2>Action & evidence checklist</h2>
                  <p>Mark an item only after verifying the published rule for your State/UT or district exchange.</p>
                </div>
                <div className="eec-check-list">
                  {DEFAULT_CHECKLIST_ITEMS.map((item, idx) => {
                    const isChecked = Boolean(checked[idx]);
                    return (
                      <label
                        key={item.id}
                        className={isChecked ? 'eec-check-item is-complete' : 'eec-check-item'}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleChecklist(idx)}
                        />
                        <div className="eec-check-body">
                          <div className="eec-check-title-row">
                            <strong>{item.label}</strong>
                            <span className={item.requirement === 'required' ? 'eec-badge eec-badge--incomplete' : 'eec-badge eec-badge--neutral'}>
                              {item.requirement === 'required' ? 'Required check' : 'Optional'}
                            </span>
                          </div>
                          <small>{item.guidance}</small>
                          <small><em>Suggested evidence:</em> {item.evidenceType}</small>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>

              <section className="eec-panel">
                <div className="eec-section-head">
                  <span className="eec-eyebrow">User-entered chronology</span>
                  <h2>Evidence & follow-up log</h2>
                  <p>
                    Every entry here is permanently labelled <strong>{t('userEnteredBadge')}</strong> so personal notes are never confused with official portal status.
                  </p>
                </div>
                <form onSubmit={handleAddEvidence} className="eec-no-print">
                  <div className="eec-grid-2">
                    <label className="eec-field" htmlFor="eec-ev-date">
                      <span>Date *</span>
                      <input id="eec-ev-date" type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} />
                    </label>
                    <label className="eec-field" htmlFor="eec-ev-type">
                      <span>Document / update type *</span>
                      <input
                        id="eec-ev-type"
                        type="text"
                        maxLength={120}
                        value={evType}
                        onChange={(e) => setEvType(e.target.value)}
                        placeholder="Example: Portal check, office visit note, masked slip"
                      />
                    </label>
                    <label className="eec-field" htmlFor="eec-ev-req">
                      <span>Evidence requirement</span>
                      <select id="eec-ev-req" value={evRequirement} onChange={(e) => setEvRequirement(e.target.value)}>
                        <option value="required">Required evidence</option>
                        <option value="optional">Optional supporting record</option>
                      </select>
                    </label>
                    <label className="eec-field" htmlFor="eec-ev-jur">
                      <span>Jurisdiction level</span>
                      <select id="eec-ev-jur" value={evJurisdiction} onChange={(e) => setEvJurisdiction(e.target.value)}>
                        <option value="national">National</option>
                        <option value="state">State / UT</option>
                        <option value="district">District Exchange</option>
                        <option value="municipal">Municipal Facilitation</option>
                        <option value="agency">Agency-Specific</option>
                      </select>
                    </label>
                    <label className="eec-field" htmlFor="eec-ev-ref">
                      <span>Reference (automatically masked)</span>
                      <input
                        id="eec-ev-ref"
                        type="text"
                        maxLength={40}
                        value={evMaskedRef}
                        onChange={(e) => setEvMaskedRef(e.target.value)}
                        placeholder="Last 4 chars only (e.g., 0042)"
                      />
                    </label>
                    <label className="eec-field" htmlFor="eec-ev-summary">
                      <span>Non-sensitive summary *</span>
                      <textarea
                        id="eec-ev-summary"
                        maxLength={240}
                        value={evSummary}
                        onChange={(e) => setEvSummary(e.target.value)}
                        placeholder="Short factual note of what you checked or heard."
                      />
                    </label>
                  </div>
                  {evError && <p className="eec-error" role="alert" style={{ marginTop: '10px' }}>{evError}</p>}
                  <div className="eec-actions">
                    <button type="submit" className="eec-btn">Add user-entered evidence</button>
                  </div>
                </form>

                <div style={{ marginTop: '16px' }}>
                  {chronology.length === 0 ? (
                    <EmptyState
                      compact
                      title="No user-entered evidence entries yet"
                      message="Log dated portal checks, office visits, or masked acknowledgement notes above."
                    />
                  ) : (
                    <ul className="eec-timeline" aria-live="polite">
                      {chronology.map((entry) => (
                        <li className="eec-timeline-item" key={entry.id}>
                          <div>
                            <div className="eec-source-meta">
                              <span className="eec-badge eec-badge--user">{entry.officialStatusLabel}</span>
                              <span className="eec-badge eec-badge--neutral">{jurisdictionLabel(entry.jurisdictionLevel)}</span>
                              <span className="eec-badge eec-badge--neutral">{entry.requirement}</span>
                            </div>
                            <p><strong>{entry.date} — {entry.documentType}</strong>{entry.maskedRef ? ` (Ref: ${entry.maskedRef})` : ''}</p>
                            <p>{entry.summary}</p>
                          </div>
                          <button
                            type="button"
                            className="eec-btn eec-btn--danger eec-btn--sm eec-no-print"
                            onClick={() => handleRemoveEvidence(entry.id)}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* TAB 4: RULES & SOURCES */}
          {activeTab === 'sources' && (
            <div id="eec-panel-sources" role="tabpanel" aria-labelledby="eec-tab-sources">
              <section className="eec-panel">
                <div className="eec-section-head">
                  <span className="eec-eyebrow">Provenance & jurisdiction boundaries</span>
                  <h2>Separated authority rules & source versions</h2>
                  <p>
                    National, State/UT, District, Municipal, and Agency records are kept strictly separate. Stale, conflicting, incomplete, unavailable, and superseded records are always surfaced instead of hidden.
                  </p>
                </div>

                <div className="eec-tabs eec-no-print" role="group" aria-label="Filter sources by jurisdiction level">
                  {JURISDICTION_LEVELS.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      className={jurisdictionFilter === lvl.id ? 'eec-btn eec-btn--sm' : 'eec-btn eec-btn--secondary eec-btn--sm'}
                      aria-pressed={jurisdictionFilter === lvl.id}
                      onClick={() => setJurisdictionFilter(lvl.id)}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>

                {duplicateRecordsInfo.length > 0 && (
                  <div className="eec-banner eec-banner--warning" role="alert">
                    <strong>Duplicate public record warning</strong>
                    <p>Possible duplicates detected for record IDs: {duplicateRecordsInfo.join(', ')}</p>
                  </div>
                )}

                {filteredRecords.length === 0 ? (
                  <EmptyState
                    compact
                    title="No records for this jurisdiction filter"
                    message="Choose All Jurisdictions or another level to inspect published sources."
                  />
                ) : (
                  <ul className="eec-source-list">
                    {filteredRecords.map((rec) => {
                      const freshness = evaluateSourceFreshness(rec, today);
                      const statusMeta = VERIFICATION_STATUSES[freshness.effectiveStatus] || VERIFICATION_STATUSES.unverified;
                      return (
                        <li className="eec-card eec-source-card" key={rec.id}>
                          <div className="eec-source-meta">
                            <span className="eec-badge eec-badge--neutral">{jurisdictionLabel(rec.jurisdictionLevel)}: {rec.jurisdictionName}</span>
                            <span className={statusBadgeClass(freshness.effectiveStatus)}>{statusMeta.label}</span>
                            <span className="eec-badge eec-badge--neutral">Version {rec.sourceVersion}</span>
                            {freshness.flags.filter((f) => f !== freshness.effectiveStatus).map((flag) => (
                              <span key={flag} className={statusBadgeClass(flag)}>
                                {VERIFICATION_STATUSES[flag]?.label || flag}
                              </span>
                            ))}
                          </div>
                          <h3>{rec.title}</h3>
                          <p><strong>Issuing authority:</strong> {rec.issuingAuthority}</p>
                          <p>{rec.summary}</p>
                          <p><strong>Renewal / scope rule:</strong> {rec.renewalRule}</p>
                          <p><strong>Fees guidance:</strong> {rec.feesNote}</p>
                          <div className="eec-source-dates">
                            <span><strong>Published:</strong> {rec.publicationDate || 'Not listed'}</span>
                            <span><strong>Effective:</strong> {rec.effectiveDate || 'Not listed'}</span>
                            <span><strong>Last verified:</strong> {rec.lastVerifiedAt || 'Never verified'}</span>
                          </div>
                          <p>
                            <strong>Authoritative source:</strong>{' '}
                            <a href={rec.sourceUrl} target="_blank" rel="noreferrer noopener">
                              {rec.sourceUrl}
                            </a>
                          </p>
                          {freshness.reasons.length > 0 && (
                            <div className="eec-banner eec-banner--warning">
                              <strong>Review notes</strong>
                              <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
                                {freshness.reasons.map((reason) => (
                                  <li key={reason}>{reason}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {Array.isArray(rec.missingDetails) && rec.missingDetails.length > 0 && (
                            <p><strong>Missing / pending local details:</strong> {rec.missingDetails.join('; ')}</p>
                          )}
                          <details className="eec-details">
                            <summary>Amendment & version history ({(rec.amendmentHistory || []).length})</summary>
                            <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
                              {(rec.amendmentHistory || []).map((hist, i) => (
                                <li key={`${rec.id}-${hist.version}-${i}`}>
                                  <strong>{hist.version}</strong> ({hist.date}): {hist.note}
                                </li>
                              ))}
                            </ul>
                          </details>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* TAB 5: REVIEW & AUDIT LOG */}
          {activeTab === 'review' && (
            <div id="eec-panel-review" role="tabpanel" aria-labelledby="eec-tab-review">
              <section className="eec-panel">
                <div className="eec-section-head">
                  <span className="eec-eyebrow">Permissions, reviewer notes & auditability</span>
                  <h2>Local review & change history</h2>
                  <p>
                    Demonstrates permission boundaries: citizens have read-only access to public records. Simulated reviewer changes stay local to this browser and never alter official government records.
                  </p>
                </div>

                <div className="eec-grid-2 eec-no-print">
                  <label className="eec-field" htmlFor="eec-role-select">
                    <span>Active view role</span>
                    <select
                      id="eec-role-select"
                      value={actorRole}
                      onChange={(e) => {
                        setActorRole(e.target.value);
                        setReviewError('');
                      }}
                    >
                      {Object.entries(ROLE_PERMISSIONS).map(([roleKey, info]) => (
                        <option key={roleKey} value={roleKey}>{info.label}</option>
                      ))}
                    </select>
                    <small>
                      {canReview
                        ? 'Reviewer simulation enabled locally. All changes append an immutable audit log entry.'
                        : 'Read-only: citizens cannot verify or amend public records.'}
                    </small>
                  </label>
                  <label className="eec-field" htmlFor="eec-record-select">
                    <span>Select public source record</span>
                    <select
                      id="eec-record-select"
                      value={selectedRecordId}
                      onChange={(e) => setSelectedRecordId(e.target.value)}
                    >
                      {records.map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          [{rec.jurisdictionLevel}] {rec.title} ({rec.sourceVersion})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <form onSubmit={handleApplyReview} className="eec-no-print" style={{ marginTop: '12px' }}>
                  <div className="eec-grid-2">
                    <label className="eec-field" htmlFor="eec-review-status">
                      <span>Proposed verification status</span>
                      <select
                        id="eec-review-status"
                        value={reviewNewStatus}
                        disabled={!canReview}
                        onChange={(e) => setReviewNewStatus(e.target.value)}
                      >
                        {Object.entries(VERIFICATION_STATUSES).map(([key, meta]) => (
                          <option key={key} value={key}>{meta.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="eec-field" htmlFor="eec-review-version">
                      <span>New source version (optional)</span>
                      <input
                        id="eec-review-version"
                        type="text"
                        maxLength={32}
                        disabled={!canReview}
                        value={reviewNewVersion}
                        onChange={(e) => setReviewNewVersion(e.target.value)}
                        placeholder="Example: v2.2"
                      />
                    </label>
                  </div>
                  <label className="eec-field" htmlFor="eec-review-note" style={{ marginTop: '12px' }}>
                    <span>Reviewer note (min 10 chars, non-sensitive)</span>
                    <textarea
                      id="eec-review-note"
                      maxLength={320}
                      disabled={!canReview}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Explain which published source date or amendment was checked."
                    />
                  </label>
                  {reviewError && <p className="eec-error" role="alert" style={{ marginTop: '8px' }}>{reviewError}</p>}
                  <div className="eec-actions">
                    <button type="submit" className="eec-btn" disabled={!canReview}>
                      Append simulated review & audit log
                    </button>
                    <button type="button" className="eec-btn eec-btn--secondary" onClick={handleCheckPublicValidation}>
                      Run schema validation check
                    </button>
                  </div>
                </form>

                <div style={{ marginTop: '18px' }}>
                  <h3>Auditable change history ({auditLog.length})</h3>
                  {auditLog.length === 0 ? (
                    <EmptyState
                      compact
                      title="No audit events recorded yet"
                      message="Run a schema validation check or switch to Reviewer mode to record a simulated local review."
                    />
                  ) : (
                    <ul className="eec-audit-list">
                      {auditLog.map((entry) => (
                        <li className="eec-card" key={entry.id}>
                          <div className="eec-source-meta">
                            <span className="eec-badge eec-badge--neutral">{entry.actorRole}</span>
                            <span className="eec-badge eec-badge--info">{entry.action}</span>
                            <span className="eec-badge eec-badge--neutral">{entry.recordId}</span>
                          </div>
                          <p><strong>{entry.timestamp}</strong></p>
                          <p>{entry.reviewerNote}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              <section className="eec-panel">
                <div className="eec-section-head">
                  <span className="eec-eyebrow">Export preview (redacted)</span>
                  <h2>Redacted summary bundle</h2>
                  <p>All sensitive personal data patterns are stripped before download or print.</p>
                </div>
                <pre className="eec-pre" data-testid="export-preview">{exportTextPreview}</pre>
              </section>
            </div>
          )}

          {/* Notes, Export, Print & Clear */}
          <section className="eec-panel">
            <div className="eec-section-head">
              <span className="eec-eyebrow">Finish & export</span>
              <h2>Private notes, printable summary & cleanup</h2>
              <p>This tool never sends your entries to a server. Exports automatically redact sensitive values.</p>
            </div>
            <label className="eec-field" htmlFor="eec-private-notes">
              <span>Private notes (user-entered, non-sensitive only)</span>
              <textarea
                id="eec-private-notes"
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keep questions, office timings, or personal reminders here."
              />
            </label>
            {notesSensitiveWarnings.length > 0 && (
              <p className="eec-field-warn" role="status" style={{ marginTop: '8px' }}>
                Detected possible sensitive data ({notesSensitiveWarnings.map((w) => w.label).join(', ')}). It will be redacted in saved drafts and exports.
              </p>
            )}
            <div className="eec-actions eec-no-print">
              <button type="button" className="eec-btn" onClick={handlePrint}>
                {t('printBtn')}
              </button>
              <button type="button" className="eec-btn eec-btn--secondary" onClick={handleExportTxt}>
                {t('exportTxtBtn')}
              </button>
              <button type="button" className="eec-btn eec-btn--secondary" onClick={handleExportJson}>
                {t('exportJsonBtn')}
              </button>
              <button type="button" className="eec-btn eec-btn--secondary" onClick={handleExportCsv}>
                {t('exportCsvBtn')}
              </button>
              <button type="button" className="eec-btn eec-btn--danger" onClick={handleResetWorkspace}>
                Clear workspace & draft
              </button>
            </div>
            <p className="eec-status-msg" role="status" aria-live="polite">{statusMessage}</p>
          </section>

          <section className="eec-print-only" aria-label="Printable summary">
            <h2>Printable Preparation Summary (Not Official Status)</h2>
            <pre className="eec-pre">{exportTextPreview}</pre>
          </section>
        </>
      )}
    </main>
  );
}
