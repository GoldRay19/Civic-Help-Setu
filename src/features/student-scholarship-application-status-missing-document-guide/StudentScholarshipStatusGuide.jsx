/**
 * @file StudentScholarshipStatusGuide.jsx
 * @description Accessible, responsive React workspace for Issue #7860:
 * Student scholarship application status and missing-document guide.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  APPLICATION_STAGES,
  DOCUMENT_CATALOG,
  EMPTY_CUSTOM_SOURCE,
  GUIDE_METADATA,
  OFFICIAL_SOURCES,
  STATE_CONFIGS,
} from './catalog.js';
import {
  DOC_STATUS_OPTIONS,
  assessApplicationGuidance,
  buildClarificationDraft,
  buildPreparationSummary,
  detectSensitiveInput,
  evaluateSourceFreshness,
  filterDocuments,
  getFreshnessLabel,
  validateCustomSource,
} from './engine.js';
import {
  clearSessionDraft,
  createEmptyDraft,
  loadSessionDraft,
  saveSessionDraft,
} from './storage.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'stages', label: 'Application stages' },
  { id: 'documents', label: 'Missing documents' },
  { id: 'deadlines', label: 'Deadlines & sources' },
  { id: 'correction', label: 'Correction & grievance' },
]);

const DOCUMENT_GROUPS = Object.freeze(
  Array.from(new Set(DOCUMENT_CATALOG.map((item) => item.group)))
);

function downloadTextFile(filename, content) {
  try {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

function getDeadlineStatusLabel(status) {
  switch (status) {
    case 'stale':
      return 'Outdated (>180 days)';
    case 'unverified':
      return 'Unverified';
    case 'unavailable':
      return 'Unavailable offline';
    case 'verify_live':
      return 'Check live portal notice';
    default:
      return 'Check live portal notice';
  }
}

function SourceBadge({ freshness }) {
  return (
    <span className={`ssch-badge ssch-badge--${freshness}`}>
      {getFreshnessLabel(freshness)}
    </span>
  );
}

function OfficialSourceLink({ url }) {
  const safeUrl = safeHttpUrl(url);
  if (!safeUrl) {
    return <span>URL unavailable — confirm through the official government portal.</span>;
  }
  return (
    <a className="ssch-url" href={safeUrl} target="_blank" rel="noopener noreferrer">
      {safeUrl}
    </a>
  );
}

export default function StudentScholarshipStatusGuide({
  asOfDate = GUIDE_METADATA.defaultAsOfDate,
  initialTab = 'stages',
  initialOffline = false,
  initialError = '',
  storageOverride,
}) {
  const initialLoaded = useMemo(() => loadSessionDraft(storageOverride), [storageOverride]);
  const safeInitialTab = TABS.some((tab) => tab.id === initialTab) ? initialTab : 'stages';

  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [draft, setDraft] = useState(initialLoaded.draft);
  const draftRef = useRef(initialLoaded.draft);
  const [storageWarning, setStorageWarning] = useState(initialLoaded.warning);
  const [dismissedError, setDismissedError] = useState(false);
  const [isOffline, setIsOffline] = useState(
    initialOffline ||
      (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
        ? !navigator.onLine
        : false)
  );
  const [announcement, setAnnouncement] = useState('');
  const [showValidation, setShowValidation] = useState(false);

  const [docQuery, setDocQuery] = useState('');
  const [docGroup, setDocGroup] = useState('all');
  const [docStatusFilter, setDocStatusFilter] = useState('all');

  const [sourceFormOpen, setSourceFormOpen] = useState(false);
  const [customSourceInput, setCustomSourceInput] = useState(EMPTY_CUSTOM_SOURCE);
  const [customSourceErrors, setCustomSourceErrors] = useState([]);
  const sourceIdCounterRef = useRef(1);

  const [clarificationOffice, setClarificationOffice] = useState('');
  const [clarificationIssue, setClarificationIssue] = useState('');
  const [clarificationResult, setClarificationResult] = useState(null);

  const tabRefs = useRef({});

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  function persistDraft(nextDraft) {
    const result = saveSessionDraft(nextDraft, storageOverride);
    if (!result.saved && result.warning) {
      setStorageWarning(result.warning);
    } else if (result.saved) {
      setStorageWarning('');
    }
  }

  function updateDraft(patchOrUpdater) {
    const prev = draftRef.current;
    const next =
      typeof patchOrUpdater === 'function' ? patchOrUpdater(prev) : { ...prev, ...patchOrUpdater };
    draftRef.current = next;
    setDraft(next);
    persistDraft(next);
  }

  const assessment = useMemo(
    () => assessApplicationGuidance(draft, asOfDate),
    [draft, asOfDate]
  );

  const filteredDocuments = useMemo(
    () =>
      filterDocuments(
        DOCUMENT_CATALOG,
        { query: docQuery, group: docGroup, status: docStatusFilter },
        draft.docStatuses
      ),
    [docQuery, docGroup, docStatusFilter, draft.docStatuses]
  );

  const liveNoteWarnings = useMemo(
    () => detectSensitiveInput(draft.notes),
    [draft.notes]
  );

  const liveStatusApiRecord = useMemo(() => {
    const record = OFFICIAL_SOURCES.find((src) => src.id === 'src-live-status-feed');
    return record
      ? { ...record, freshness: evaluateSourceFreshness(record, asOfDate) }
      : null;
  }, [asOfDate]);

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;

    event.preventDefault();
    const targetTab = TABS[nextIndex];
    setActiveTab(targetTab.id);
    setAnnouncement(`Opened ${targetTab.label} section.`);
    tabRefs.current[targetTab.id]?.focus();
  }

  function handleCheckDetails(event) {
    event.preventDefault();
    setShowValidation(true);
    if (!assessment.validation.valid) {
      const errorCount = Object.keys(assessment.validation.errors).length;
      setAnnouncement(`Found ${errorCount} issue(s) to fix in your application details.`);
      return;
    }
    if (assessment.validation.isIncomplete) {
      setAnnouncement('Details checked. Some optional fields are blank, so timeline estimates remain unavailable.');
      return;
    }
    setAnnouncement('Application details validated. Showing stage guidance and state-specific sources.');
  }

  function handleDocStatusChange(docId, status) {
    updateDraft((prev) => ({
      ...prev,
      docStatuses: { ...prev.docStatuses, [docId]: status },
    }));
    const label = DOC_STATUS_OPTIONS.find((opt) => opt.id === status)?.label || status;
    setAnnouncement(`Updated document status to ${label}.`);
  }

  function handleResetDocFilters() {
    setDocQuery('');
    setDocGroup('all');
    setDocStatusFilter('all');
    setAnnouncement('Document filters reset.');
  }

  function handleAddCustomSource(event) {
    event.preventDefault();
    const result = validateCustomSource(customSourceInput, asOfDate);
    setCustomSourceErrors(result.errors);
    if (!result.valid) {
      setAnnouncement('Fix the highlighted issues before saving the official notice link.');
      return;
    }
    const newEntry = {
      id: `custom-${sourceIdCounterRef.current++}`,
      title: customSourceInput.title.trim(),
      authority: customSourceInput.authority.trim(),
      jurisdiction: customSourceInput.jurisdiction.trim(),
      url: result.normalizedUrl,
      lastVerifiedDate: customSourceInput.lastVerifiedDate.trim(),
      notes: customSourceInput.notes.trim(),
      availability: 'available',
    };
    updateDraft((prev) => ({
      ...prev,
      customSources: [...prev.customSources, newEntry],
    }));
    setCustomSourceInput(EMPTY_CUSTOM_SOURCE);
    setCustomSourceErrors([]);
    setSourceFormOpen(false);
    setAnnouncement('Saved official notice link in this browser tab session.');
  }

  function handleRemoveCustomSource(id) {
    updateDraft((prev) => ({
      ...prev,
      customSources: prev.customSources.filter((src) => src.id !== id),
    }));
    setAnnouncement('Removed custom source note from this session.');
  }

  function handleBuildDraft(event) {
    event.preventDefault();
    const result = buildClarificationDraft({
      stateConfig: assessment.stateConfig,
      stage: assessment.stage,
      maskedRef: draft.maskedRef,
      office: clarificationOffice,
      issueSummary: clarificationIssue,
      missingDocs: assessment.missingDocs,
      correctionDocs: assessment.correctionDocs,
    });
    setClarificationResult(result);
    setAnnouncement(
      result.hadRedactions
        ? 'Clarification draft created locally. Sensitive-looking details were redacted.'
        : 'Clarification draft created locally. Review before sending through an official channel.'
    );
  }

  function handleDownloadSummary() {
    const content = buildPreparationSummary({
      input: draft,
      assessment,
      customSources: draft.customSources,
      asOfDate,
    });
    const ok = downloadTextFile('scholarship-status-preparation-summary.txt', content);
    setAnnouncement(
      ok
        ? 'Downloaded preparation summary.'
        : 'Download failed in this browser. Use Print checklist instead.'
    );
  }

  function handleClearDraft() {
    clearSessionDraft(storageOverride);
    const empty = createEmptyDraft();
    draftRef.current = empty;
    setDraft(empty);
    setStorageWarning('');
    setShowValidation(false);
    setCustomSourceErrors([]);
    setClarificationOffice('');
    setClarificationIssue('');
    setClarificationResult(null);
    setAnnouncement('Cleared local session draft.');
  }

  const { stateConfig, primarySource, primaryFreshness, stage, validation, progress, deadline } =
    assessment;
  const activeTabInfo = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <main className="ssch-guide">
      <header className="ssch-hero">
        <p className="ssch-eyebrow">Civic Help Setu · Preparation Guide</p>
        <h1>{GUIDE_METADATA.title}</h1>
        <p className="ssch-lead">
          Understand common scholarship application stages, spot commonly requested supporting
          documents, check state-specific official sources and deadline notices, and locate
          official correction or grievance channels.
        </p>
        <p className="ssch-meta-line">
          Guide review reference date: <strong>{asOfDate}</strong> · Offline-friendly local
          preparation tool
        </p>
        <div className="ssch-notice-stack">
          <aside className="ssch-callout ssch-callout--warning" aria-label="Official disclaimer">
            <strong>Important:</strong> {GUIDE_METADATA.disclaimer}
          </aside>
          <aside className="ssch-callout ssch-callout--info" aria-label="Privacy notice">
            <strong>Privacy first:</strong> {GUIDE_METADATA.privacyNotice}
          </aside>
          {isOffline && (
            <div className="ssch-callout ssch-callout--warning" role="status">
              <strong>Offline mode:</strong> You can still review stages and mark your document
              checklist. Official portal links cannot be checked live until you reconnect.
            </div>
          )}
          {storageWarning && (
            <div className="ssch-callout ssch-callout--warning" role="status">
              {storageWarning}
            </div>
          )}
          {initialError && !dismissedError && (
            <div className="ssch-callout ssch-callout--error" role="alert">
              <strong>Source feed notice:</strong> {initialError}{' '}
              <button
                type="button"
                className="ssch-btn ssch-btn--secondary"
                onClick={() => {
                  setDismissedError(true);
                  setAnnouncement('Dismissed error banner. Continuing with bundled official references.');
                }}
              >
                Continue with static guide
              </button>
            </div>
          )}
        </div>
      </header>

      <section className="ssch-panel" aria-label="Jurisdiction and official source configuration">
        <div className="ssch-jurisdiction-bar">
          <div className="ssch-field">
            <label htmlFor="ssch-state-select">State / Jurisdiction source configuration</label>
            <select
              id="ssch-state-select"
              value={draft.stateCode}
              onChange={(event) => {
                updateDraft({ stateCode: event.target.value });
                setAnnouncement('Updated jurisdiction source configuration.');
              }}
            >
              {STATE_CONFIGS.map((cfg) => (
                <option key={cfg.code} value={cfg.code}>
                  {cfg.name}
                </option>
              ))}
            </select>
            <small>
              Choose your state portal, Central/NSP, or Other State / UT if yours is not listed.
            </small>
          </div>

          <div className="ssch-portal-summary">
            <div className="ssch-badge-row">
              <span className="ssch-badge">Jurisdiction: {stateConfig.jurisdictionLabel}</span>
              <SourceBadge freshness={primaryFreshness} />
            </div>
            <p className="ssch-meta-line">
              <strong>Primary portal:</strong> {stateConfig.portalName}
            </p>
            <p className="ssch-meta-line">
              <strong>Source URL:</strong> <OfficialSourceLink url={stateConfig.portalUrl} />
            </p>
            <p className="ssch-meta-line">
              <strong>Last verified:</strong> {primarySource?.lastVerifiedDate || 'Not verified'}
            </p>
            {(primaryFreshness === 'stale' ||
              primaryFreshness === 'unverified' ||
              primaryFreshness === 'unavailable' ||
              assessment.usedFallback) && (
              <p className="ssch-callout ssch-callout--warning" role="status">
                {assessment.usedFallback
                  ? 'No state-specific source configuration is bundled yet. Use NSP or myScheme to confirm your state portal and current notice.'
                  : primaryFreshness === 'stale'
                    ? 'This state source record is older than 180 days. Confirm every deadline and correction step directly on the live official portal.'
                    : 'This source does not have a current verified review date in this guide. Do not assume dates or requirements without checking the official portal.'}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="ssch-tabs" role="tablist" aria-label="Scholarship guide sections">
        {TABS.map((tab, index) => {
          const isSelected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              className="ssch-tab"
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => {
                setActiveTab(tab.id);
                setAnnouncement(`Opened ${tab.label} section.`);
              }}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <section
        id="panel-stages"
        role="tabpanel"
        aria-labelledby="tab-stages"
        hidden={activeTab !== 'stages'}
        className="ssch-panel"
        tabIndex={0}
      >
        <h2>Application stages &amp; incomplete-data check</h2>
        <p>
          Select the stage shown inside your official scholarship portal (or choose{' '}
          <strong>Unknown / Incomplete</strong> if you cannot read the status).
        </p>

        <div className="ssch-stage-list" role="group" aria-label="Scholarship application stages">
          {APPLICATION_STAGES.map((item) => {
            const selected = (draft.stageId || '') === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="ssch-stage-btn"
                aria-pressed={selected}
                onClick={() => {
                  updateDraft({ stageId: item.id });
                  setAnnouncement(`Selected stage: ${item.label}.`);
                }}
              >
                <strong>
                  {item.order}. {item.label}
                </strong>
                <small>Waiting on: {item.waitingOn}</small>
              </button>
            );
          })}
        </div>

        <article className="ssch-detail-card" aria-label="Selected stage guidance">
          <div className="ssch-badge-row">
            <span className="ssch-badge">Current focus: {stage.label}</span>
            <span className="ssch-badge">Waiting on: {stage.waitingOn}</span>
            {assessment.stageResolvedFromFallback && (
              <span className="ssch-badge ssch-badge--unverified">
                Stage not selected — showing general guidance
              </span>
            )}
          </div>
          <p>{stage.plainMeaning}</p>
          <h3>Plain-language next steps</h3>
          <ul className="ssch-path-list">
            {stage.nextActions.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
          <h3>What to watch out for</h3>
          <ul className="ssch-path-list">
            {stage.redFlags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
          <h3>Typical verification path ({stateConfig.jurisdictionLabel})</h3>
          <ol className="ssch-path-list">
            {stateConfig.verificationPath.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="ssch-meta-line">{stateConfig.jurisdictionNote}</p>
        </article>

        <h3>Optional application details check (no sensitive data)</h3>
        <form onSubmit={handleCheckDetails} noValidate>
          <div className="ssch-field-grid">
            <div className="ssch-field">
              <label htmlFor="ssch-stage-select">Application stage</label>
              <select
                id="ssch-stage-select"
                value={draft.stageId}
                onChange={(event) => updateDraft({ stageId: event.target.value })}
                aria-invalid={showValidation && Boolean(validation.errors.stageId)}
                aria-describedby={validation.errors.stageId ? 'ssch-err-stage' : undefined}
              >
                <option value="">Select a stage…</option>
                {APPLICATION_STAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.order}. {item.label}
                  </option>
                ))}
              </select>
              {showValidation && validation.errors.stageId && (
                <p id="ssch-err-stage" className="ssch-field-error" role="alert">
                  {validation.errors.stageId}
                </p>
              )}
            </div>

            <div className="ssch-field">
              <label htmlFor="ssch-submission-date">Submission date (optional, YYYY-MM-DD)</label>
              <input
                id="ssch-submission-date"
                type="text"
                inputMode="numeric"
                placeholder="YYYY-MM-DD"
                value={draft.submissionDate}
                onChange={(event) => updateDraft({ submissionDate: event.target.value })}
                aria-invalid={showValidation && Boolean(validation.errors.submissionDate)}
                aria-describedby={
                  validation.errors.submissionDate ? 'ssch-err-subdate' : undefined
                }
              />
              <small>Leave blank if you have not submitted or do not recall the date.</small>
              {showValidation && validation.errors.submissionDate && (
                <p id="ssch-err-subdate" className="ssch-field-error" role="alert">
                  {validation.errors.submissionDate}
                </p>
              )}
            </div>

            <div className="ssch-field">
              <label htmlFor="ssch-masked-ref">Masked label (optional, e.g. APP-****)</label>
              <input
                id="ssch-masked-ref"
                type="text"
                maxLength={60}
                placeholder="APP-****"
                value={draft.maskedRef}
                onChange={(event) => updateDraft({ maskedRef: event.target.value })}
                aria-invalid={Boolean(validation.errors.maskedRef)}
                aria-describedby={validation.errors.maskedRef ? 'ssch-err-ref' : undefined}
              />
              <small>Do not enter real application, Aadhaar, PAN, or bank numbers.</small>
              {validation.errors.maskedRef && (
                <p id="ssch-err-ref" className="ssch-field-error" role="alert">
                  {validation.errors.maskedRef}
                </p>
              )}
            </div>

            <div className="ssch-field">
              <label htmlFor="ssch-portal-cutoff-top">
                Official notice cutoff date (optional, YYYY-MM-DD)
              </label>
              <input
                id="ssch-portal-cutoff-top"
                type="text"
                inputMode="numeric"
                placeholder="YYYY-MM-DD"
                value={draft.portalCutoffDate}
                onChange={(event) => updateDraft({ portalCutoffDate: event.target.value })}
                aria-invalid={showValidation && Boolean(validation.errors.portalCutoffDate)}
                aria-describedby={
                  validation.errors.portalCutoffDate ? 'ssch-err-cutoff' : undefined
                }
              />
              <small>Copy only from your live official portal circular, if published.</small>
              {showValidation && validation.errors.portalCutoffDate && (
                <p id="ssch-err-cutoff" className="ssch-field-error" role="alert">
                  {validation.errors.portalCutoffDate}
                </p>
              )}
            </div>
          </div>

          <div className="ssch-field">
            <label htmlFor="ssch-notes">Private reminders (session only)</label>
            <textarea
              id="ssch-notes"
              maxLength={1500}
              placeholder="Example: Ask college nodal officer whether renewed income certificate is needed."
              value={draft.notes}
              onChange={(event) => updateDraft({ notes: event.target.value })}
            />
          </div>

          {liveNoteWarnings.length > 0 && (
            <div className="ssch-callout ssch-callout--error" role="alert">
              <strong>Sensitive data warning:</strong> {liveNoteWarnings.join('; ')}. Please remove
              it; local exports automatically redact sensitive patterns.
            </div>
          )}

          {showValidation && validation.warnings.length > 0 && (
            <div className="ssch-callout ssch-callout--warning" role="status">
              <strong>Incomplete or unconfirmed details:</strong>
              <ul className="ssch-path-list">
                {validation.warnings.map((warn) => (
                  <li key={warn}>{warn}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="ssch-actions">
            <button type="submit" className="ssch-btn">
              Check application details
            </button>
          </div>
        </form>
      </section>

      <section
        id="panel-documents"
        role="tabpanel"
        aria-labelledby="tab-documents"
        hidden={activeTab !== 'documents'}
        className="ssch-panel"
        tabIndex={0}
      >
        <h2>Commonly requested supporting documents</h2>
        <p>
          Requirements differ by scheme, academic year, category, and state. Treat this as a
          preparation checklist and confirm every mandatory document in your current official
          notice.
        </p>

        <div className="ssch-detail-card" aria-label="Checklist progress">
          <strong>
            {progress.addressed} of {progress.total} items addressed ({progress.percent}%)
          </strong>
          <div
            className="ssch-progress-track"
            role="progressbar"
            aria-label="Supporting document checklist progress"
            aria-valuenow={progress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span className="ssch-progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="ssch-meta-line">
            Ready: {progress.ready} · Missing: {progress.missing} · Needs correction:{' '}
            {progress.needs_correction} · Not applicable: {progress.not_applicable} · Not checked:{' '}
            {progress.not_checked}
          </p>
        </div>

        {(assessment.missingDocs.length > 0 || assessment.correctionDocs.length > 0) && (
          <div className="ssch-callout ssch-callout--warning" role="status">
            <strong>Items needing attention before follow-up:</strong>
            <ul className="ssch-path-list">
              {assessment.missingDocs.map((doc) => (
                <li key={doc.id}>Missing: {doc.label}</li>
              ))}
              {assessment.correctionDocs.map((doc) => (
                <li key={doc.id}>Needs correction: {doc.label}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="ssch-filter-bar">
          <div className="ssch-field">
            <label htmlFor="ssch-doc-search">Search documents</label>
            <input
              id="ssch-doc-search"
              type="search"
              placeholder="Search income, bonafide, DBT, marksheet…"
              value={docQuery}
              onChange={(event) => setDocQuery(event.target.value)}
            />
          </div>
          <div className="ssch-field">
            <label htmlFor="ssch-doc-group">Category</label>
            <select
              id="ssch-doc-group"
              value={docGroup}
              onChange={(event) => setDocGroup(event.target.value)}
            >
              <option value="all">All categories</option>
              {DOCUMENT_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </div>
          <div className="ssch-field">
            <label htmlFor="ssch-doc-status-filter">Status</label>
            <select
              id="ssch-doc-status-filter"
              value={docStatusFilter}
              onChange={(event) => setDocStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              {DOC_STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredDocuments.length === 0 ? (
          <div className="ssch-callout" role="status">
            <p>No documents match your current search or filters.</p>
            <button
              type="button"
              className="ssch-btn ssch-btn--secondary"
              onClick={handleResetDocFilters}
            >
              Reset filters
            </button>
          </div>
        ) : (
          <ul className="ssch-doc-list">
            {filteredDocuments.map((doc) => {
              const currentStatus = draft.docStatuses[doc.id] || 'not_checked';
              return (
                <li key={doc.id} className="ssch-doc-card">
                  <div>
                    <div className="ssch-badge-row">
                      <span className="ssch-badge">{doc.group}</span>
                      <span
                        className={`ssch-badge ${
                          doc.requirementType === 'commonly_requested'
                            ? 'ssch-badge--current'
                            : 'ssch-badge--unverified'
                        }`}
                      >
                        {doc.requirementType === 'commonly_requested'
                          ? 'Commonly requested'
                          : 'Conditional — verify notice'}
                      </span>
                    </div>
                    <p>
                      <strong>{doc.label}</strong>
                    </p>
                    <p className="ssch-meta-line">{doc.appliesTo}</p>
                    <p className="ssch-meta-line">
                      <strong>Tip:</strong> {doc.tip}
                    </p>
                    <p className="ssch-meta-line">
                      <strong>Common issue:</strong> {doc.commonIssue}
                    </p>
                  </div>
                  <div className="ssch-field">
                    <label htmlFor={`doc-status-${doc.id}`}>Status</label>
                    <select
                      id={`doc-status-${doc.id}`}
                      aria-label={`Status for ${doc.label}`}
                      value={currentStatus}
                      onChange={(event) => handleDocStatusChange(doc.id, event.target.value)}
                    >
                      {DOC_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        id="panel-deadlines"
        role="tabpanel"
        aria-labelledby="tab-deadlines"
        hidden={activeTab !== 'deadlines'}
        className="ssch-panel"
        tabIndex={0}
      >
        <h2>Deadline notices &amp; official source configuration</h2>
        <article className="ssch-detail-card" aria-label="Deadline notice for selected state">
          <div className="ssch-badge-row">
            <span className="ssch-badge">Jurisdiction: {stateConfig.jurisdictionLabel}</span>
            <span className={`ssch-badge ssch-badge--${deadline.officialNotice.status}`}>
              {getDeadlineStatusLabel(deadline.officialNotice.status)}
            </span>
          </div>
          <p>{deadline.officialNotice.summary}</p>
          <p className="ssch-meta-line">
            <strong>What to do:</strong> {deadline.officialNotice.action}
          </p>
          <div className="ssch-field">
            <label htmlFor="ssch-deadline-checker">
              Check a cutoff date from your live official notice (optional, YYYY-MM-DD)
            </label>
            <input
              id="ssch-deadline-checker"
              type="text"
              inputMode="numeric"
              placeholder="YYYY-MM-DD"
              value={draft.portalCutoffDate}
              onChange={(event) => updateDraft({ portalCutoffDate: event.target.value })}
            />
          </div>
          <p
            className={`ssch-callout ${
              deadline.userCutoff.status === 'expired' || deadline.userCutoff.status === 'invalid'
                ? 'ssch-callout--error'
                : deadline.userCutoff.status === 'urgent' ||
                    deadline.userCutoff.status === 'due_today'
                  ? 'ssch-callout--warning'
                  : deadline.userCutoff.status === 'upcoming'
                    ? 'ssch-callout--ok'
                    : ''
            }`}
            role="status"
          >
            {deadline.userCutoff.message}
          </p>
        </article>

        <div className="ssch-heading-row" style={{ marginTop: 18 }}>
          <h3>Official sources for {stateConfig.jurisdictionLabel}</h3>
          <button
            type="button"
            className="ssch-btn ssch-btn--secondary ssch-toggle-form-btn"
            aria-expanded={sourceFormOpen}
            onClick={() => setSourceFormOpen((open) => !open)}
          >
            {sourceFormOpen ? 'Close source form' : 'Add official notice link'}
          </button>
        </div>

        {sourceFormOpen && (
          <form
            className="ssch-detail-card ssch-custom-source-form"
            onSubmit={handleAddCustomSource}
            noValidate
          >
            <p className="ssch-meta-line">
              Record an official HTTPS notice URL you checked for this academic year (stored only
              in this browser tab session).
            </p>
            <div className="ssch-field-grid">
              <div className="ssch-field">
                <label htmlFor="src-title">Source title</label>
                <input
                  id="src-title"
                  value={customSourceInput.title}
                  onChange={(event) =>
                    setCustomSourceInput((prev) => ({ ...prev, title: event.target.value }))
                  }
                />
              </div>
              <div className="ssch-field">
                <label htmlFor="src-authority">Issuing authority</label>
                <input
                  id="src-authority"
                  value={customSourceInput.authority}
                  onChange={(event) =>
                    setCustomSourceInput((prev) => ({ ...prev, authority: event.target.value }))
                  }
                />
              </div>
              <div className="ssch-field">
                <label htmlFor="src-jurisdiction">Jurisdiction label</label>
                <input
                  id="src-jurisdiction"
                  value={customSourceInput.jurisdiction}
                  onChange={(event) =>
                    setCustomSourceInput((prev) => ({ ...prev, jurisdiction: event.target.value }))
                  }
                />
              </div>
              <div className="ssch-field">
                <label htmlFor="src-url">Official HTTPS URL</label>
                <input
                  id="src-url"
                  type="url"
                  placeholder="https://example.gov.in/"
                  value={customSourceInput.url}
                  onChange={(event) =>
                    setCustomSourceInput((prev) => ({ ...prev, url: event.target.value }))
                  }
                />
              </div>
              <div className="ssch-field">
                <label htmlFor="src-verified">Last-verified date (YYYY-MM-DD)</label>
                <input
                  id="src-verified"
                  type="text"
                  inputMode="numeric"
                  placeholder="YYYY-MM-DD"
                  value={customSourceInput.lastVerifiedDate}
                  onChange={(event) =>
                    setCustomSourceInput((prev) => ({
                      ...prev,
                      lastVerifiedDate: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="ssch-field">
                <label htmlFor="src-notes">Short non-sensitive note (optional)</label>
                <input
                  id="src-notes"
                  value={customSourceInput.notes}
                  onChange={(event) =>
                    setCustomSourceInput((prev) => ({ ...prev, notes: event.target.value }))
                  }
                />
              </div>
            </div>
            {customSourceErrors.length > 0 && (
              <ul className="ssch-callout ssch-callout--error" role="alert">
                {customSourceErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}
            <div className="ssch-actions">
              <button type="submit" className="ssch-btn">
                Save official notice link
              </button>
            </div>
          </form>
        )}

        <ul className="ssch-source-list">
          {assessment.stateSources.map((src) => (
            <li key={src.id} className="ssch-source-card">
              <div className="ssch-badge-row">
                <span className="ssch-badge">{src.jurisdiction}</span>
                <SourceBadge freshness={src.freshness} />
              </div>
              <p>
                <strong>{src.title}</strong>
              </p>
              <p className="ssch-meta-line">Authority: {src.authority}</p>
              <p className="ssch-meta-line">
                Source URL: <OfficialSourceLink url={src.url} />
              </p>
              <p className="ssch-meta-line">
                Last verified: {src.lastVerifiedDate || 'Not verified'}
              </p>
              <p className="ssch-meta-line">{src.notes}</p>
            </li>
          ))}

          {liveStatusApiRecord && (
            <li className="ssch-source-card">
              <div className="ssch-badge-row">
                <span className="ssch-badge">{liveStatusApiRecord.jurisdiction}</span>
                <SourceBadge freshness={liveStatusApiRecord.freshness} />
              </div>
              <p>
                <strong>{liveStatusApiRecord.title}</strong>
              </p>
              <p className="ssch-meta-line">Authority: {liveStatusApiRecord.authority}</p>
              <p className="ssch-meta-line">
                Source URL: <OfficialSourceLink url={liveStatusApiRecord.url} />
              </p>
              <p className="ssch-meta-line">
                Last verified: {liveStatusApiRecord.lastVerifiedDate || 'Not verified'}
              </p>
              <p className="ssch-meta-line">{liveStatusApiRecord.notes}</p>
            </li>
          )}

          {draft.customSources.map((src) => (
            <li key={src.id} className="ssch-source-card">
              <div className="ssch-badge-row">
                <span className="ssch-badge">Session note · {src.jurisdiction}</span>
                <SourceBadge freshness={evaluateSourceFreshness(src, asOfDate)} />
              </div>
              <p>
                <strong>{src.title}</strong>
              </p>
              <p className="ssch-meta-line">Authority: {src.authority}</p>
              <p className="ssch-meta-line">
                Source URL: <OfficialSourceLink url={src.url} />
              </p>
              <p className="ssch-meta-line">Last verified: {src.lastVerifiedDate}</p>
              {src.notes && <p className="ssch-meta-line">{src.notes}</p>}
              <button
                type="button"
                className="ssch-btn ssch-btn--secondary"
                onClick={() => handleRemoveCustomSource(src.id)}
              >
                Remove note
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="panel-correction"
        role="tabpanel"
        aria-labelledby="tab-correction"
        hidden={activeTab !== 'correction'}
        className="ssch-panel"
        tabIndex={0}
      >
        <h2>Official correction &amp; grievance channels</h2>
        <div className="ssch-detail-card">
          <div className="ssch-badge-row">
            <span className="ssch-badge">Jurisdiction: {stateConfig.jurisdictionLabel}</span>
          </div>
          <p>
            <strong>Correction rule:</strong> {stateConfig.correctionRule}
          </p>
          <p>
            <strong>Official grievance route:</strong> {stateConfig.grievanceChannel}
          </p>
          {stateConfig.stateSpecificNotes.length > 0 && (
            <ul className="ssch-path-list">
              {stateConfig.stateSpecificNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </div>

        <h3>Ordered escalation ladder</h3>
        <ol className="ssch-ladder-list">
          {assessment.escalationLadder.map((item) => (
            <li key={item.step} className="ssch-ladder-card">
              <div className="ssch-badge-row">
                <span className="ssch-badge">
                  Step {item.step}: {item.level}
                </span>
                {item.source && <SourceBadge freshness={item.source.freshness} />}
              </div>
              <p>
                <strong>{item.authority}</strong>
              </p>
              <p className="ssch-meta-line">
                <strong>When to use:</strong> {item.whenToUse}
              </p>
              <p className="ssch-meta-line">
                <strong>Prepare offline:</strong> {item.whatToBring}
              </p>
              {item.source && (
                <p className="ssch-meta-line">
                  <strong>Official link:</strong> <OfficialSourceLink url={item.source.url} /> · Last
                  verified: {item.source.lastVerifiedDate || 'Not verified'}
                </p>
              )}
            </li>
          ))}
        </ol>

        <h3>Prepare a local clarification draft</h3>
        <p className="ssch-meta-line">
          Civic Help Setu never submits complaints on your behalf. Sensitive-looking values are
          automatically redacted in the draft below.
        </p>
        <form onSubmit={handleBuildDraft} noValidate>
          <div className="ssch-field-grid">
            <div className="ssch-field">
              <label htmlFor="clar-office">Recipient office / desk (optional)</label>
              <input
                id="clar-office"
                placeholder="e.g. College Nodal Officer"
                value={clarificationOffice}
                onChange={(event) => setClarificationOffice(event.target.value)}
              />
            </div>
            <div className="ssch-field">
              <label htmlFor="clar-ref">Masked label from application details</label>
              <input
                id="clar-ref"
                placeholder="APP-****"
                value={draft.maskedRef}
                aria-invalid={Boolean(validation.errors.maskedRef)}
                aria-describedby={validation.errors.maskedRef ? 'clar-err-ref' : undefined}
                onChange={(event) => updateDraft({ maskedRef: event.target.value })}
              />
              {validation.errors.maskedRef && (
                <p id="clar-err-ref" className="ssch-field-error" role="alert">
                  {validation.errors.maskedRef}
                </p>
              )}
            </div>
          </div>
          <div className="ssch-field">
            <label htmlFor="clar-issue">Exact status wording or missing-document question</label>
            <textarea
              id="clar-issue"
              maxLength={800}
              placeholder="Example: Portal displays Defective — please confirm which certificate needs re-upload and the official deadline."
              value={clarificationIssue}
              onChange={(event) => setClarificationIssue(event.target.value)}
            />
          </div>
          <div className="ssch-actions">
            <button type="submit" className="ssch-btn">
              Prepare clarification draft
            </button>
          </div>
        </form>

        {clarificationResult && (
          <div aria-label="Generated clarification draft">
            {clarificationResult.hadRedactions && (
              <div className="ssch-callout ssch-callout--warning" role="alert">
                Sensitive-looking patterns were redacted from this draft:{' '}
                {clarificationResult.sensitiveWarnings.join('; ')}.
              </div>
            )}
            <pre className="ssch-draft-output">{clarificationResult.text}</pre>
          </div>
        )}
      </section>

      <section className="ssch-panel" aria-label="Save, export, and session controls">
        <h2>Export &amp; session controls</h2>
        <p className="ssch-meta-line">
          Currently viewing: <strong>{activeTabInfo.label}</strong> · All inputs stay only in this
          browser tab session.
        </p>
        <div className="ssch-actions">
          <button type="button" className="ssch-btn" onClick={handleDownloadSummary}>
            Download preparation summary
          </button>
          <button
            type="button"
            className="ssch-btn ssch-btn--secondary"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print checklist
          </button>
          <button
            type="button"
            className="ssch-btn ssch-btn--danger"
            onClick={handleClearDraft}
          >
            Clear session draft
          </button>
        </div>
        <p role="status" aria-live="polite" className="ssch-meta-line">
          {announcement}
        </p>
      </section>
    </main>
  );
}
