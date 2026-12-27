import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITY_QUESTIONS,
  COMMON_SCENARIOS,
  INITIAL_SOURCE_RECORDS,
  UI_COPY,
  WORKSPACE_FIELDS,
} from '../data/animalBiteReferralData.js';
import {
  buildEnquiryDraft,
  buildPrintableSummary,
  calculateChecklistProgress,
  createAnimalBiteReferralGovernanceEngine,
  createChronologyEntry,
  validateCitizenForm,
} from '../services/animalBiteReferralService.js';
import {
  clearWorkspaceDraft,
  createEmptyWorkspaceState,
  loadWorkspaceDraft,
  saveWorkspaceDraft,
} from '../services/animalBiteReferralStorage.js';
import { can } from '../services/accessControl.js';
import FirstResponseBanner from '../components/animalBite/FirstResponseBanner.jsx';
import OfficialSourcePanel from '../components/animalBite/OfficialSourcePanel.jsx';
import IncidentChronologyPanel from '../components/animalBite/IncidentChronologyPanel.jsx';
import ReviewControlsPanel from '../components/animalBite/ReviewControlsPanel.jsx';
import GlossaryPanel from '../components/animalBite/GlossaryPanel.jsx';
import './AnimalBiteCareLocatorWorkspace.css';

const TAB_ORDER = ['overview', 'sources', 'chronology', 'followup', 'glossary', 'review'];

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export default function AnimalBiteCareLocatorWorkspace() {
  const [workspaceState, setWorkspaceState] = useState(() => createEmptyWorkspaceState());
  const [activeTab, setActiveTab] = useState('overview');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);
  const [storageConsent, setStorageConsent] = useState(true);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false
  );
  const [statusMessage, setStatusMessage] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const engineRef = useRef(null);
  const [records, setRecords] = useState(() => [...INITIAL_SOURCE_RECORDS]);
  const [flags, setFlags] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const tabRefs = useRef({});

  const lang = workspaceState.language === 'hi' ? 'hi' : 'en';
  const copy = UI_COPY[lang];

  function hydrateFromDraft() {
    setIsLoading(true);
    setLoadError('');
    const result = loadWorkspaceDraft({ consentGranted: storageConsent });
    if (!result.ok) {
      setLoadError(result.error || copy.errorLabel);
    }
    setWorkspaceState(result.state);
    setDraftRestored(Boolean(result.restored));

    const overlay = result.state.reviewOverlay;
    engineRef.current = createAnimalBiteReferralGovernanceEngine({
      initialRecords: overlay?.records?.length ? overlay.records : INITIAL_SOURCE_RECORDS,
      initialFlags: overlay?.flags || [],
      initialAuditLog: overlay?.auditLog || [],
      enforceClientPermission: true,
    });
    setRecords(engineRef.current.getRecords());
    setFlags(engineRef.current.getFlags());
    setAuditLog(can('animalBiteReferral.audit') ? engineRef.current.getAuditLog() : []);
    setIsLoading(false);
  }

  useEffect(() => {
    hydrateFromDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  function persistState(nextState, overlayOverride = null) {
    const payload = overlayOverride
      ? { ...nextState, reviewOverlay: overlayOverride }
      : nextState;
    setWorkspaceState(payload);
    if (storageConsent) {
      saveWorkspaceDraft(payload, { consentGranted: true });
    }
  }

  const formValidation = useMemo(
    () => validateCitizenForm(workspaceState.form),
    [workspaceState.form]
  );
  const progress = useMemo(
    () => calculateChecklistProgress(workspaceState.checked),
    [workspaceState.checked]
  );
  const populatedCount = useMemo(
    () =>
      WORKSPACE_FIELDS.filter((field) => String(workspaceState.form[field.key] || '').trim()).length,
    [workspaceState.form]
  );
  const enquiryDraft = useMemo(
    () => buildEnquiryDraft(workspaceState.form),
    [workspaceState.form]
  );
  const summaryText = useMemo(
    () =>
      buildPrintableSummary({
        form: workspaceState.form,
        checked: workspaceState.checked,
        notes: workspaceState.notes,
        chronology: workspaceState.chronology,
        sources: records,
      }),
    [workspaceState.form, workspaceState.checked, workspaceState.notes, workspaceState.chronology, records]
  );

  function updateField(key, value) {
    const next = {
      ...workspaceState,
      form: { ...workspaceState.form, [key]: value },
    };
    persistState(next);
    setStatusMessage('');
  }

  function handleToggleCheck(itemId, index) {
    const currentValue = Boolean(workspaceState.checked[itemId] ?? workspaceState.checked[index]);
    const next = {
      ...workspaceState,
      checked: {
        ...workspaceState.checked,
        [itemId]: !currentValue,
      },
    };
    persistState(next);
  }

  function handleAddChronologyEntry({ text, date, category }) {
    const entry = createChronologyEntry({ text, date, category });
    const next = {
      ...workspaceState,
      chronology: [entry, ...workspaceState.chronology],
    };
    persistState(next);
    return entry;
  }

  function handleRemoveChronologyEntry(id) {
    const next = {
      ...workspaceState,
      chronology: workspaceState.chronology.filter((item) => item.id !== id),
    };
    persistState(next);
    setStatusMessage('Chronology entry removed.');
  }

  function handleNotesChange(value) {
    persistState({ ...workspaceState, notes: value });
  }

  function handleLanguageChange(nextLang) {
    persistState({ ...workspaceState, language: nextLang });
  }

  function syncEngineToState() {
    if (!engineRef.current) return;
    const nextRecords = engineRef.current.getRecords();
    const nextFlags = engineRef.current.getFlags();
    const nextAudit = can('animalBiteReferral.audit') ? engineRef.current.getAuditLog() : auditLog;
    setRecords(nextRecords);
    setFlags(nextFlags);
    setAuditLog(nextAudit);
    persistState(workspaceState, {
      records: nextRecords,
      flags: nextFlags,
      auditLog: nextAudit,
    });
  }

  function handleFlagSubmit(payload) {
    if (!engineRef.current) return { ok: false, error: 'Review engine unavailable.' };
    const result = engineRef.current.submitFlag(payload);
    if (result.ok) syncEngineToState();
    return result;
  }

  function handleAddRecord(candidate, note) {
    if (!engineRef.current) return { ok: false, error: 'Review engine unavailable.' };
    try {
      const result = engineRef.current.addRecord(candidate, note);
      if (result.ok) syncEngineToState();
      return result;
    } catch (error) {
      return { ok: false, error: error.message || 'Not allowed.' };
    }
  }

  function handleReviewRecord(payload) {
    if (!engineRef.current) return { ok: false, error: 'Review engine unavailable.' };
    try {
      const result = engineRef.current.reviewRecord(payload);
      if (result.ok) syncEngineToState();
      return result;
    } catch (error) {
      return { ok: false, error: error.message || 'Not allowed.' };
    }
  }

  function handleResetWorkspace() {
    clearWorkspaceDraft();
    const empty = createEmptyWorkspaceState();
    empty.language = lang;
    setWorkspaceState(empty);
    setDraftRestored(false);
    setShowErrors(false);
    setStatusMessage('Workspace cleared from this device.');
  }

  function handleConsentToggle(checked) {
    setStorageConsent(checked);
    if (!checked) {
      clearWorkspaceDraft();
      setStatusMessage('Local draft storage turned off and saved draft removed.');
    } else {
      saveWorkspaceDraft(workspaceState, { consentGranted: true });
      setStatusMessage('Local draft saving enabled on this device.');
    }
  }

  function copyText(value, successMsg) {
    if (!navigator.clipboard?.writeText) {
      setStatusMessage('Clipboard access is unavailable. Use the download or print option.');
      return;
    }
    navigator.clipboard
      .writeText(value)
      .then(() => setStatusMessage(successMsg))
      .catch(() => setStatusMessage('Copy failed. Use the download option instead.'));
  }

  function handlePrepareDraft() {
    setShowErrors(true);
    if (!formValidation.valid) {
      setStatusMessage('Review the highlighted fields before preparing the draft.');
      return;
    }
    copyText(enquiryDraft, 'Redacted enquiry draft copied. Review it before sending.');
  }

  function handleDownload() {
    downloadTextFile('animal-bite-first-response-and-care-locator-notes.txt', summaryText);
    setStatusMessage('A privacy-safe local summary file has been downloaded.');
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_ORDER.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TAB_ORDER[nextIndex];
      setActiveTab(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  }

  return (
    <main className="abr-workspace">
      <div className="abr-top-bar abr-no-print">
        <Link to="/services" className="abr-link">← Return to services</Link>
        <div className="abr-lang-toggle" role="group" aria-label="Language selector">
          <button
            type="button"
            className={lang === 'en' ? 'abr-btn small' : 'abr-btn secondary small'}
            aria-pressed={lang === 'en'}
            onClick={() => handleLanguageChange('en')}
          >
            English
          </button>
          <button
            type="button"
            className={lang === 'hi' ? 'abr-btn small' : 'abr-btn secondary small'}
            aria-pressed={lang === 'hi'}
            onClick={() => handleLanguageChange('hi')}
          >
            हिन्दी
          </button>
        </div>
      </div>

      <header className="abr-hero">
        <span className="abr-eyebrow">{copy.eyebrow}</span>
        <h1>{copy.title}</h1>
        <p>{copy.subtitle}</p>
        {draftRestored ? (
          <p className="abr-muted-note" role="status">
            Saved local draft restored from this device.
          </p>
        ) : null}
      </header>

      <aside className="abr-notice" role="note">
        <strong>{copy.disclaimerTitle}</strong>
        <p>{copy.disclaimerBody}</p>
        <p><strong>Privacy reminder:</strong> {copy.privacyNotice}</p>
      </aside>

      {isOffline ? (
        <div className="abr-offline-banner" role="alert">
          <span>{copy.offlineBanner}</span>
          <button
            type="button"
            className="abr-btn secondary small"
            onClick={() =>
              setIsOffline(typeof navigator !== 'undefined' && navigator.onLine === false)
            }
          >
            {copy.retryLabel}
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <section className="abr-panel" role="status" aria-live="polite">
          {copy.loadingLabel}
        </section>
      ) : null}

      {loadError ? (
        <div className="abr-offline-banner" role="alert">
          <span>{copy.errorLabel}</span>
          <button type="button" className="abr-btn secondary small" onClick={hydrateFromDraft}>
            Retry loading draft
          </button>
        </div>
      ) : null}

      <nav className="abr-tabs abr-no-print" role="tablist" aria-label="Workspace sections">
        {TAB_ORDER.map((tabId, index) => (
          <button
            key={tabId}
            ref={(el) => {
              tabRefs.current[tabId] = el;
            }}
            id={`abr-tab-${tabId}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tabId}
            aria-controls={`abr-panel-${tabId}`}
            tabIndex={activeTab === tabId ? 0 : -1}
            className={activeTab === tabId ? 'abr-btn' : 'abr-btn secondary'}
            onClick={() => {
              setActiveTab(tabId);
              setStatusMessage('');
            }}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {copy.tabs[tabId]}
          </button>
        ))}
      </nav>

      <section className="abr-panel" aria-label="Preparation progress">
        <div className="abr-progress-wrap">
          <div className="abr-progress-copy">
            <span>Checklist completion</span>
            <strong>{progress.percent}%</strong>
          </div>
          <div
            className="abr-progress-track"
            role="progressbar"
            aria-label="Checklist completion"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={progress.percent}
          >
            <span style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
        <div className="abr-summary-grid">
          <div><strong>{progress.completedCount}</strong><span>Checklist items complete</span></div>
          <div><strong>{progress.requiredCompleted}/{progress.requiredTotal}</strong><span>Required items done</span></div>
          <div><strong>{populatedCount}</strong><span>Non-sensitive details entered</span></div>
        </div>
      </section>

      <div id={`abr-panel-${activeTab}`} role="tabpanel" aria-labelledby={`abr-tab-${activeTab}`}>
        {activeTab === 'overview' && (
          <>
            <FirstResponseBanner
              copy={copy}
              lang={lang}
              onOpenSources={() => setActiveTab('sources')}
            />

            <section className="abr-panel" aria-labelledby="abr-details-heading">
              <div className="abr-section-head">
                <span className="abr-eyebrow">Step one · Minimum necessary data</span>
                <h2 id="abr-details-heading">Record non-sensitive location &amp; referral details</h2>
                <p>Only enter jurisdiction and facility details needed to prepare an enquiry.</p>
              </div>

              <div className="abr-grid">
                {WORKSPACE_FIELDS.map((fieldDef) => (
                  <label key={fieldDef.key} className="abr-field" htmlFor={`abr-field-${fieldDef.key}`}>
                    <span>
                      {fieldDef.label}{' '}
                      <span className={fieldDef.required ? 'abr-badge is-required' : 'abr-badge is-optional'}>
                        {fieldDef.required ? 'Required' : 'Optional'}
                      </span>
                    </span>
                    <input
                      id={`abr-field-${fieldDef.key}`}
                      type={fieldDef.type}
                      value={workspaceState.form[fieldDef.key]}
                      maxLength={fieldDef.maxLength}
                      onChange={(e) => updateField(fieldDef.key, e.target.value)}
                      placeholder={`Enter ${fieldDef.label.toLowerCase()}`}
                    />
                    <small>{fieldDef.help}</small>
                    {showErrors && formValidation.errors[fieldDef.key] ? (
                      <span className="abr-error" role="alert">{formValidation.errors[fieldDef.key]}</span>
                    ) : null}
                    {formValidation.privacyWarnings[fieldDef.key] ? (
                      <span className="abr-error" role="alert">{formValidation.privacyWarnings[fieldDef.key]}</span>
                    ) : null}
                  </label>
                ))}
              </div>

              <div className="abr-actions abr-no-print">
                <button type="button" className="abr-btn" onClick={handlePrepareDraft}>
                  Prepare redacted enquiry draft
                </button>
                <button
                  type="button"
                  className="abr-btn secondary"
                  onClick={() => setActiveTab('chronology')}
                >
                  Open checklist &amp; chronology
                </button>
              </div>
            </section>

            <section className="abr-panel">
              <div className="abr-section-head">
                <span className="abr-eyebrow">Common situations</span>
                <h2>Choose the situation closest to yours</h2>
                <p>Prompts help you prepare a specific question; they are not official decisions.</p>
              </div>
              <div className="abr-scenario-grid">
                {COMMON_SCENARIOS.map((scenario) => (
                  <article className="abr-scenario" key={scenario.id}>
                    <h3>{scenario.title}</h3>
                    <p>{scenario.advice}</p>
                    <button
                      type="button"
                      className="abr-btn secondary small abr-no-print"
                      onClick={() =>
                        copyText(
                          `${scenario.title}\n${scenario.advice}`,
                          'Suggested question prompt copied.'
                        )
                      }
                    >
                      Copy prompt
                    </button>
                  </article>
                ))}
              </div>
            </section>

            <IncidentChronologyPanel
              checked={workspaceState.checked}
              onToggleCheck={handleToggleCheck}
              chronology={workspaceState.chronology}
              onAddEntry={handleAddChronologyEntry}
              onRemoveEntry={handleRemoveChronologyEntry}
              copy={copy}
              lang={lang}
            />
          </>
        )}

        {activeTab === 'sources' && (
          <OfficialSourcePanel
            records={records}
            lang={lang}
            onFlagSubmit={handleFlagSubmit}
            isOffline={isOffline}
          />
        )}

        {activeTab === 'chronology' && (
          <IncidentChronologyPanel
            checked={workspaceState.checked}
            onToggleCheck={handleToggleCheck}
            chronology={workspaceState.chronology}
            onAddEntry={handleAddChronologyEntry}
            onRemoveEntry={handleRemoveChronologyEntry}
            copy={copy}
            lang={lang}
          />
        )}

        {activeTab === 'followup' && (
          <>
            <section className="abr-panel">
              <div className="abr-section-head">
                <span className="abr-eyebrow">Message preparation</span>
                <h2>Neutral, redacted enquiry draft</h2>
                <p>Sensitive patterns are automatically redacted before export or copy.</p>
              </div>
              <pre className="abr-message-preview">{enquiryDraft}</pre>
              <div className="abr-actions abr-no-print">
                <button
                  type="button"
                  className="abr-btn"
                  onClick={() => copyText(enquiryDraft, 'Enquiry draft copied.')}
                >
                  Copy enquiry draft
                </button>
                <button type="button" className="abr-btn secondary" onClick={handleDownload}>
                  Download printable summary
                </button>
                <button type="button" className="abr-btn secondary" onClick={() => window.print()}>
                  Print summary
                </button>
              </div>
            </section>

            <section className="abr-panel">
              <div className="abr-section-head">
                <span className="abr-eyebrow">Before you submit</span>
                <h2>Questions to confirm with the authority</h2>
              </div>
              <ol className="abr-question-list">
                {AUTHORITY_QUESTIONS.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ol>
            </section>
          </>
        )}

        {activeTab === 'glossary' && <GlossaryPanel lang={lang} copy={copy} />}

        {activeTab === 'review' && (
          <ReviewControlsPanel
            records={records}
            flags={flags}
            auditLog={auditLog}
            onAddRecord={handleAddRecord}
            onReviewRecord={handleReviewRecord}
          />
        )}
      </div>

      <section className="abr-panel">
        <div className="abr-section-head">
          <span className="abr-eyebrow">Finish &amp; local storage control</span>
          <h2>Export, print, or clear your session</h2>
          <p>Nothing on this page is submitted to a government server or stored without your control.</p>
        </div>

        <label className="abr-checkbox-inline abr-no-print" htmlFor="abr-storage-consent">
          <input
            id="abr-storage-consent"
            type="checkbox"
            checked={storageConsent}
            onChange={(e) => handleConsentToggle(e.target.checked)}
          />
          <span>Save draft locally on this device for recovery (redacted before save)</span>
        </label>

        <label className="abr-field" htmlFor="abr-private-notes">
          <span>Private notes (non-sensitive only — NOT official status)</span>
          <textarea
            id="abr-private-notes"
            rows={3}
            maxLength={1000}
            value={workspaceState.notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Record follow-up reminders or non-sensitive questions."
          />
        </label>

        <div className="abr-actions abr-no-print">
          <button type="button" className="abr-btn" onClick={handleDownload}>
            Download privacy-safe summary
          </button>
          <button type="button" className="abr-btn secondary" onClick={() => window.print()}>
            Print
          </button>
          <button type="button" className="abr-btn secondary" onClick={handleResetWorkspace}>
            Clear this workspace
          </button>
        </div>
        <p className="abr-status-line" role="status" aria-live="polite">{statusMessage}</p>
      </section>
    </main>
  );
}
