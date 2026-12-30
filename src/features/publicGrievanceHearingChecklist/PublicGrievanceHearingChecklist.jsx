/**
 * @file PublicGrievanceHearingChecklist.jsx
 * @description Reusable, accessible, mobile-first preparation checklist for
 * residents attending government office public grievance hearings (#7897).
 * Covers chronology, masked reference numbers, supporting records, questions
 * to ask, authoritative sources with last-verified dates, and printable output.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GUIDE_META,
  HEARING_FORMATS,
  JURISDICTION_PROFILES,
  PLAIN_LANGUAGE_STEPS,
  PRESET_QUESTIONS,
  PRESET_RECORDS,
} from './catalog.js';
import {
  ALLOWED_REFERENCE_TYPES,
  buildPrintableText,
  computeReadiness,
  detectSensitiveData,
  resolveJurisdictionProfile,
  scanAllSensitiveFields,
  sortChronology,
  validateChronologyEntry,
  validateOfficialUrl,
  validateQuestionItem,
  validateRecordItem,
  validateReferenceEntry,
} from './engine.js';
import { clearChecklist, loadSavedChecklist, saveChecklist } from './storage.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'setup', label: '1. Setup & Sources' },
  { id: 'chronology', label: '2. Chronology' },
  { id: 'references', label: '3. References' },
  { id: 'records', label: '4. Supporting Records' },
  { id: 'questions', label: '5. Questions' },
  { id: 'print', label: '6. Review & Print' },
]);

let localSeq = 0;
function makeId(prefix) {
  localSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${localSeq}`;
}

function clonePresetRecords() {
  return PRESET_RECORDS.map((item) => ({ ...item }));
}

function clonePresetQuestions() {
  return PRESET_QUESTIONS.map((item) => ({ ...item }));
}

function getInitialChecklistState() {
  const defaults = {
    jurisdictionId: 'central',
    officeLabel: '',
    hearingFormat: 'in_person',
    hearingDate: '',
    hearingVenue: '',
    customPortalUrl: '',
    chronology: [],
    references: [],
    records: clonePresetRecords(),
    questions: clonePresetQuestions(),
    saveConsent: false,
    initialNotice: '',
  };

  const loaded = loadSavedChecklist();
  if (!loaded.ok) {
    if (loaded.reason === 'corrupt' || loaded.reason === 'error') {
      return {
        ...defaults,
        initialNotice:
          'A previously saved local draft could not be read and was skipped. You can start fresh below.',
      };
    }
    return defaults;
  }

  if (loaded.reason === 'loaded' && loaded.data) {
    const saved = loaded.data;
    return {
      jurisdictionId: saved.jurisdictionId || 'central',
      officeLabel: typeof saved.officeLabel === 'string' ? saved.officeLabel : '',
      hearingFormat: saved.hearingFormat || 'in_person',
      hearingDate: typeof saved.hearingDate === 'string' ? saved.hearingDate : '',
      hearingVenue: typeof saved.hearingVenue === 'string' ? saved.hearingVenue : '',
      customPortalUrl: typeof saved.customPortalUrl === 'string' ? saved.customPortalUrl : '',
      chronology: Array.isArray(saved.chronology) ? saved.chronology : [],
      references: Array.isArray(saved.references) ? saved.references : [],
      records:
        Array.isArray(saved.records) && saved.records.length > 0
          ? saved.records
          : clonePresetRecords(),
      questions:
        Array.isArray(saved.questions) && saved.questions.length > 0
          ? saved.questions
          : clonePresetQuestions(),
      saveConsent: Boolean(saved.saveConsent),
      initialNotice: 'Loaded your saved draft from this browser.',
    };
  }

  return defaults;
}

function downloadTextFile(filename, content) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

function SourceBadge({ state, label }) {
  return <span className={`pghc-badge pghc-badge--${state}`}>{label}</span>;
}

export default function PublicGrievanceHearingChecklist({
  initialTab = 'setup',
  initialOffline = false,
  asOfDate = GUIDE_META.catalogLastReviewed,
} = {}) {
  const initialState = useMemo(() => getInitialChecklistState(), []);

  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'setup',
  );
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [jurisdictionId, setJurisdictionId] = useState(initialState.jurisdictionId);
  const [officeLabel, setOfficeLabel] = useState(initialState.officeLabel);
  const [hearingFormat, setHearingFormat] = useState(initialState.hearingFormat);
  const [hearingDate, setHearingDate] = useState(initialState.hearingDate);
  const [hearingVenue, setHearingVenue] = useState(initialState.hearingVenue);
  const [customPortalUrl, setCustomPortalUrl] = useState(initialState.customPortalUrl);
  const [portalError, setPortalError] = useState('');

  const [chronology, setChronology] = useState(initialState.chronology);
  const [eventDraft, setEventDraft] = useState({ date: '', summary: '', recordNote: '' });
  const [eventErrors, setEventErrors] = useState([]);

  const [references, setReferences] = useState(initialState.references);
  const [refDraft, setRefDraft] = useState({
    type: ALLOWED_REFERENCE_TYPES[0],
    value: '',
    note: '',
  });
  const [refErrors, setRefErrors] = useState([]);

  const [records, setRecords] = useState(initialState.records);
  const [recordDraft, setRecordDraft] = useState({ label: '', copyNote: '' });
  const [recordErrors, setRecordErrors] = useState([]);

  const [questions, setQuestions] = useState(initialState.questions);
  const [questionDraft, setQuestionDraft] = useState({ text: '', priority: 'normal' });
  const [questionErrors, setQuestionErrors] = useState([]);

  const [saveConsent, setSaveConsent] = useState(initialState.saveConsent);
  const [statusMessage, setStatusMessage] = useState(initialState.initialNotice);
  const [actionError, setActionError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const tabRefs = useRef([]);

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

  const resolvedJurisdiction = useMemo(
    () => resolveJurisdictionProfile(jurisdictionId, asOfDate),
    [jurisdictionId, asOfDate],
  );

  const sortedChronology = useMemo(() => sortChronology(chronology), [chronology]);

  const checklistSnapshot = useMemo(
    () => ({
      jurisdictionId,
      officeLabel,
      hearingFormat,
      hearingDate,
      hearingVenue,
      customPortalUrl,
      chronology: sortedChronology,
      references,
      records,
      questions,
      saveConsent,
    }),
    [
      jurisdictionId,
      officeLabel,
      hearingFormat,
      hearingDate,
      hearingVenue,
      customPortalUrl,
      sortedChronology,
      references,
      records,
      questions,
      saveConsent,
    ],
  );

  const readiness = useMemo(
    () =>
      computeReadiness({
        chronology: sortedChronology,
        references,
        records,
        questions,
        hearingDate,
      }),
    [sortedChronology, references, records, questions, hearingDate],
  );

  const sensitiveWarnings = useMemo(
    () => scanAllSensitiveFields(checklistSnapshot),
    [checklistSnapshot],
  );

  const setupWarnings = useMemo(
    () => [
      ...detectSensitiveData(officeLabel),
      ...detectSensitiveData(hearingVenue),
      ...detectSensitiveData(customPortalUrl),
    ],
    [officeLabel, hearingVenue, customPortalUrl],
  );

  const activeTabIndex = TABS.findIndex((tab) => tab.id === activeTab);

  const focusTabByIndex = (nextIndex) => {
    const wrapped = (nextIndex + TABS.length) % TABS.length;
    const nextTab = TABS[wrapped];
    setActiveTab(nextTab.id);
    const el = tabRefs.current[wrapped];
    if (el && typeof el.focus === 'function') {
      el.focus();
    }
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusTabByIndex(index + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusTabByIndex(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusTabByIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusTabByIndex(TABS.length - 1);
    }
  };

  const handlePortalBlur = () => {
    const check = validateOfficialUrl(customPortalUrl);
    setPortalError(check.valid ? '' : check.error);
  };

  const handleAddEvent = (event) => {
    event.preventDefault();
    const check = validateChronologyEntry(eventDraft);
    setEventErrors(check.errors);
    if (!check.valid) return;
    setChronology((prev) => [
      ...prev,
      {
        id: makeId('ev'),
        date: eventDraft.date.trim(),
        summary: eventDraft.summary.trim(),
        recordNote: eventDraft.recordNote.trim(),
      },
    ]);
    setEventDraft({ date: '', summary: '', recordNote: '' });
    setStatusMessage('Chronology event added and sorted by date.');
  };

  const handleAddReference = (event) => {
    event.preventDefault();
    const check = validateReferenceEntry(refDraft);
    setRefErrors(check.errors);
    if (!check.valid) return;
    setReferences((prev) => [
      ...prev,
      {
        id: makeId('ref'),
        type: refDraft.type,
        value: refDraft.value.trim(),
        note: refDraft.note.trim(),
      },
    ]);
    setRefDraft((prev) => ({ ...prev, value: '', note: '' }));
    setStatusMessage('Reference hint added.');
  };

  const handleAddRecord = (event) => {
    event.preventDefault();
    const check = validateRecordItem(recordDraft);
    setRecordErrors(check.errors);
    if (!check.valid) return;
    setRecords((prev) => [
      ...prev,
      {
        id: makeId('rec'),
        category: 'Custom record',
        label: recordDraft.label.trim(),
        copyNote: recordDraft.copyNote.trim(),
        checked: false,
      },
    ]);
    setRecordDraft({ label: '', copyNote: '' });
    setStatusMessage('Supporting record added to your checklist.');
  };

  const handleAddQuestion = (event) => {
    event.preventDefault();
    const check = validateQuestionItem(questionDraft);
    setQuestionErrors(check.errors);
    if (!check.valid) return;
    setQuestions((prev) => [
      ...prev,
      {
        id: makeId('q'),
        category: 'Your question',
        text: questionDraft.text.trim(),
        priority: questionDraft.priority,
        asked: false,
        answerNote: '',
      },
    ]);
    setQuestionDraft({ text: '', priority: 'normal' });
    setStatusMessage('Question added to your hearing list.');
  };

  const handleSaveLocal = () => {
    setActionError('');
    if (!saveConsent) {
      setActionError('Tick the permission box below before saving a draft to this browser.');
      return;
    }
    const urlCheck = validateOfficialUrl(customPortalUrl);
    if (!urlCheck.valid) {
      setPortalError(urlCheck.error);
      setActionError('Fix the official portal URL in Step 1 before saving.');
      return;
    }
    if (sensitiveWarnings.length > 0) {
      setActionError(
        'Remove flagged sensitive details (IDs, bank numbers, emails, OTPs, or passwords) before saving locally.',
      );
      return;
    }
    const result = saveChecklist({ ...checklistSnapshot, customPortalUrl: urlCheck.url });
    if (result.ok) {
      setStatusMessage(result.message);
    } else {
      setActionError(result.message);
    }
  };

  const handleDownloadText = () => {
    setActionError('');
    const urlCheck = validateOfficialUrl(customPortalUrl);
    if (!urlCheck.valid) {
      setPortalError(urlCheck.error);
      setActionError('Fix the official portal URL in Step 1 before downloading.');
      return;
    }
    if (sensitiveWarnings.length > 0) {
      setActionError(
        'Remove flagged sensitive details before downloading so unnecessary personal data is not exported.',
      );
      return;
    }
    const content = buildPrintableText(
      { ...checklistSnapshot, customPortalUrl: urlCheck.url },
      asOfDate,
    );
    const ok = downloadTextFile('public-grievance-hearing-checklist.txt', content);
    if (ok) {
      setStatusMessage('Downloaded plain-text hearing checklist.');
    } else {
      setActionError(
        'File download is unavailable in this browser. Use Print checklist instead.',
      );
    }
  };

  const handlePrint = () => {
    setActionError('');
    if (typeof window === 'undefined' || typeof window.print !== 'function') {
      setActionError(
        'Printing is unavailable in this browser. Download the plain-text checklist instead.',
      );
      return;
    }
    try {
      window.print();
      setStatusMessage('Opened your browser print view for the complete hearing checklist.');
    } catch {
      setActionError(
        'Could not open the print dialog. Download the plain-text checklist instead.',
      );
    }
  };

  const handleConfirmClear = () => {
    setJurisdictionId('central');
    setOfficeLabel('');
    setHearingFormat('in_person');
    setHearingDate('');
    setHearingVenue('');
    setCustomPortalUrl('');
    setPortalError('');
    setChronology([]);
    setReferences([]);
    setRecords(clonePresetRecords());
    setQuestions(clonePresetQuestions());
    setSaveConsent(false);
    setConfirmClear(false);
    setActionError('');
    clearChecklist();
    setStatusMessage('Checklist cleared and reset to starter prompts.');
  };

  const hearingFormatLabel =
    HEARING_FORMATS.find((item) => item.id === hearingFormat)?.label || 'Not confirmed yet';

  return (
    <main className="pghc-page">
      <header className="pghc-hero">
        <p className="pghc-eyebrow">Civic Help Setu · Hearing Preparation Tool</p>
        <h1 className="pghc-title">{GUIDE_META.title}</h1>
        <p className="pghc-lead">
          Organize your timeline, masked reference numbers, supporting records, and plain-language
          questions before attending a government office public grievance hearing. Works on mobile,
          keyboard, offline, and paper printouts.
        </p>
      </header>

      <section className="pghc-banner pghc-banner--notice" aria-label="Scope and outcome notice">
        <strong>No outcome is guaranteed</strong>
        <p>{GUIDE_META.disclaimerShort}</p>
      </section>

      {isOffline && (
        <section className="pghc-banner pghc-banner--offline" role="status" aria-live="polite">
          <strong>You appear to be offline</strong>
          <p>
            You can still edit, review, download, and print your checklist. External government
            portal links require an internet connection to open.
          </p>
        </section>
      )}

      <section className="pghc-banner pghc-banner--privacy pghc-no-print" aria-label="Privacy note">
        <strong>Keep sensitive data out of this checklist</strong>
        <p>
          Nothing is sent to any server. Avoid entering Aadhaar, PAN, bank or card numbers, email
          addresses, passwords, or OTPs. Use short reference hints only.
        </p>
      </section>

      <ol className="pghc-steps pghc-no-print" aria-label="Five preparation steps">
        {PLAIN_LANGUAGE_STEPS.map((item) => (
          <li key={item.step} className="pghc-step">
            <span className="pghc-step__num">Step {item.step}</span>
            <p className="pghc-step__title">{item.title}</p>
            <p className="pghc-step__detail">{item.detail}</p>
          </li>
        ))}
      </ol>

      <section className="pghc-summary-bar pghc-no-print" aria-label="Preparation summary">
        <div className="pghc-summary-bar__metrics">
          <span>
            <strong>Checklist progress:</strong> {readiness.completedCount}/{readiness.totalChecks}{' '}
            steps started
          </span>
          <span>
            <strong>Events:</strong> {sortedChronology.length}
          </span>
          <span>
            <strong>References:</strong> {references.length}
          </span>
          <span>
            <strong>Records ready:</strong> {readiness.readyRecords}/{readiness.totalRecords}
          </span>
          <span>
            <strong>Questions:</strong> {readiness.questionCount}
          </span>
        </div>
        <button type="button" className="pghc-btn pghc-btn--secondary" onClick={handlePrint}>
          Print checklist
        </button>
      </section>

      <div className="pghc-tablist pghc-no-print" role="tablist" aria-label="Preparation sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`pghc-tab-${tab.id}`}
            type="button"
            role="tab"
            className="pghc-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`pghc-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SETUP & OFFICIAL SOURCES */}
      <section
        id="pghc-panel-setup"
        role="tabpanel"
        aria-labelledby="pghc-tab-setup"
        hidden={activeTab !== 'setup'}
        className="pghc-card pghc-no-print"
      >
        <h2>Step 1: Hearing setup &amp; official sources</h2>
        <p className="pghc-muted">
          Choose your jurisdiction to view authoritative government links and verification dates.
          Where a source is outdated, conflicting, partial, or unavailable, this tool says so
          instead of inventing details.
        </p>

        <div className="pghc-grid pghc-grid--2">
          <div className="pghc-field">
            <label htmlFor="pghc-jurisdiction" className="pghc-label">
              Jurisdiction
            </label>
            <select
              id="pghc-jurisdiction"
              className="pghc-select"
              value={jurisdictionId}
              onChange={(event) => setJurisdictionId(event.target.value)}
            >
              {JURISDICTION_PROFILES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pghc-field">
            <label htmlFor="pghc-format" className="pghc-label">
              Hearing format
            </label>
            <select
              id="pghc-format"
              className="pghc-select"
              value={hearingFormat}
              onChange={(event) => setHearingFormat(event.target.value)}
            >
              {HEARING_FORMATS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pghc-field">
            <label htmlFor="pghc-office" className="pghc-label">
              Office or authority name (optional)
            </label>
            <input
              id="pghc-office"
              type="text"
              maxLength={120}
              className="pghc-input"
              value={officeLabel}
              onChange={(event) => setOfficeLabel(event.target.value)}
              placeholder="e.g. District Collectorate grievance cell"
            />
          </div>

          <div className="pghc-field">
            <label htmlFor="pghc-hearing-date" className="pghc-label">
              Hearing date (optional, from your official notice)
            </label>
            <input
              id="pghc-hearing-date"
              type="date"
              className="pghc-input"
              value={hearingDate}
              onChange={(event) => setHearingDate(event.target.value)}
            />
          </div>

          <div className="pghc-field pghc-field--wide">
            <label htmlFor="pghc-venue" className="pghc-label">
              Room, desk, or video-link reminder (optional — do not paste private meeting passcodes)
            </label>
            <input
              id="pghc-venue"
              type="text"
              maxLength={140}
              className="pghc-input"
              value={hearingVenue}
              onChange={(event) => setHearingVenue(event.target.value)}
              placeholder="e.g. Block B, Room 104 — confirm timing on the notice"
            />
          </div>

          <div className="pghc-field pghc-field--wide">
            <label htmlFor="pghc-custom-portal" className="pghc-label">
              Official portal URL from your notice (optional, https:// only)
            </label>
            <input
              id="pghc-custom-portal"
              type="url"
              className="pghc-input"
              value={customPortalUrl}
              onChange={(event) => {
                setCustomPortalUrl(event.target.value);
                if (portalError) setPortalError('');
              }}
              onBlur={handlePortalBlur}
              placeholder="https://example.gov.in"
              aria-invalid={Boolean(portalError)}
              aria-describedby={portalError ? 'pghc-portal-error' : undefined}
            />
            {portalError && (
              <p id="pghc-portal-error" className="pghc-errors" role="alert">
                {portalError}
              </p>
            )}
          </div>
        </div>

        {setupWarnings.length > 0 && (
          <ul className="pghc-errors" role="alert">
            {setupWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}

        <h3>
          Official guidance for {resolvedJurisdiction.profile.label} (
          {resolvedJurisdiction.profile.tier})
        </h3>
        <p className="pghc-muted">{resolvedJurisdiction.profile.officeHint}</p>

        {resolvedJurisdiction.hasUnavailablePrimary ? (
          <div className="pghc-unavailable-box" role="note">
            <SourceBadge state="unavailable" label="Unavailable in this catalog" />
            <p>
              No verified state- or office-specific grievance portal is listed here for this
              selection. This tool will not guess local helplines, hearing days, or deadlines. Use
              the National Portal of India below or your official notice to verify details.
            </p>
          </div>
        ) : (
          <ul className="pghc-source-list">
            {resolvedJurisdiction.primarySources.map((src) => (
              <li key={src.id} className="pghc-source-card">
                <div className="pghc-source-card__top">
                  <strong>{src.title}</strong>
                  <SourceBadge state={src.freshness.state} label={src.freshness.label} />
                </div>
                <p>
                  <strong>Authority:</strong> {src.authorityName} ·{' '}
                  <strong>Last verified:</strong> {src.lastVerifiedDate || 'Unknown'}
                  {src.publicationDate ? ` · Notice date: ${src.publicationDate}` : ''}
                </p>
                <p>
                  <strong>Source URL:</strong>{' '}
                  <a className="pghc-link" href={src.url} target="_blank" rel="noreferrer">
                    {src.url}
                  </a>
                  {src.faqUrl && (
                    <>
                      {' · '}
                      <a className="pghc-link" href={src.faqUrl} target="_blank" rel="noreferrer">
                        Official FAQ
                      </a>
                    </>
                  )}
                </p>
                <p>{src.timelineNote}</p>
                {src.freshness.warning && (
                  <p role="note">
                    <strong>Important:</strong> {src.freshness.warning}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}

        <h3>Cross-jurisdiction official references</h3>
        <ul className="pghc-source-list">
          {resolvedJurisdiction.generalSources.map((src) => (
            <li key={src.id} className="pghc-source-card">
              <div className="pghc-source-card__top">
                <strong>{src.title}</strong>
                <SourceBadge state={src.freshness.state} label={src.freshness.label} />
              </div>
              <p>
                {src.scopeNote} · <strong>Last verified:</strong>{' '}
                {src.lastVerifiedDate || 'Unknown'}
              </p>
              <p>
                <a className="pghc-link" href={src.url} target="_blank" rel="noreferrer">
                  {src.url}
                </a>
              </p>
              {src.caveat && <p>{src.caveat}</p>}
            </li>
          ))}
        </ul>
      </section>

      {/* TAB 2: CHRONOLOGY */}
      <section
        id="pghc-panel-chronology"
        role="tabpanel"
        aria-labelledby="pghc-tab-chronology"
        hidden={activeTab !== 'chronology'}
        className="pghc-card pghc-no-print"
      >
        <h2>Step 2: Event chronology (date order)</h2>
        <p className="pghc-muted">
          Add short, factual milestones. Entries sort automatically from oldest to newest so you
          can explain the history clearly in two minutes.
        </p>

        <form onSubmit={handleAddEvent} noValidate>
          <div className="pghc-grid pghc-grid--2">
            <div className="pghc-field">
              <label htmlFor="pghc-event-date" className="pghc-label">
                Event date
              </label>
              <input
                id="pghc-event-date"
                type="date"
                className="pghc-input"
                value={eventDraft.date}
                onChange={(event) => setEventDraft((prev) => ({ ...prev, date: event.target.value }))}
              />
            </div>

            <div className="pghc-field">
              <label htmlFor="pghc-event-proof" className="pghc-label">
                Supporting proof label (optional)
              </label>
              <input
                id="pghc-event-proof"
                type="text"
                maxLength={100}
                className="pghc-input"
                value={eventDraft.recordNote}
                onChange={(event) =>
                  setEventDraft((prev) => ({ ...prev, recordNote: event.target.value }))
                }
                placeholder="e.g. Receipt stamp, SMS copy, ATR PDF"
              />
            </div>

            <div className="pghc-field pghc-field--wide">
              <label htmlFor="pghc-event-summary" className="pghc-label">
                What happened on this date? (max 280 characters)
              </label>
              <textarea
                id="pghc-event-summary"
                maxLength={280}
                className="pghc-textarea"
                value={eventDraft.summary}
                onChange={(event) =>
                  setEventDraft((prev) => ({ ...prev, summary: event.target.value }))
                }
                placeholder="e.g. Submitted written complaint at counter and received inward stamp."
              />
            </div>
          </div>

          {eventErrors.length > 0 && (
            <ul className="pghc-errors" role="alert">
              {eventErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          <div className="pghc-btn-row">
            <button type="submit" className="pghc-btn">
              Add chronology event
            </button>
          </div>
        </form>

        <h3>Your sorted timeline ({sortedChronology.length})</h3>
        {sortedChronology.length === 0 ? (
          <p className="pghc-muted">
            No chronology events added yet. Start with the date you first filed or applied.
          </p>
        ) : (
          <ul className="pghc-item-list">
            {sortedChronology.map((item) => (
              <li key={item.id} className="pghc-item-card">
                <strong>{item.date}</strong> — {item.summary}
                <div className="pghc-item-card__meta">
                  <span className="pghc-muted">
                    {item.recordNote ? `Proof: ${item.recordNote}` : 'No proof label noted'}
                  </span>
                  <button
                    type="button"
                    className="pghc-btn pghc-btn--danger"
                    onClick={() =>
                      setChronology((prev) => prev.filter((entry) => entry.id !== item.id))
                    }
                  >
                    Remove event
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* TAB 3: REFERENCE NUMBERS */}
      <section
        id="pghc-panel-references"
        role="tabpanel"
        aria-labelledby="pghc-tab-references"
        hidden={activeTab !== 'references'}
        className="pghc-card pghc-no-print"
      >
        <h2>Step 3: Reference numbers (masked or hints only)</h2>
        <p className="pghc-muted">
          Record short grievance, diary, notice, or postal receipt hints so you can locate them
          quickly during the hearing. Sensitive patterns (12-digit IDs, PAN, bank numbers, emails,
          OTPs/passwords) are flagged automatically.
        </p>

        <form onSubmit={handleAddReference} noValidate>
          <div className="pghc-grid pghc-grid--2">
            <div className="pghc-field">
              <label htmlFor="pghc-ref-type" className="pghc-label">
                Reference type
              </label>
              <select
                id="pghc-ref-type"
                className="pghc-select"
                value={refDraft.type}
                onChange={(event) => setRefDraft((prev) => ({ ...prev, type: event.target.value }))}
              >
                {ALLOWED_REFERENCE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="pghc-field">
              <label htmlFor="pghc-ref-value" className="pghc-label">
                Masked number or hint (max 80 characters)
              </label>
              <input
                id="pghc-ref-value"
                type="text"
                maxLength={80}
                className="pghc-input"
                value={refDraft.value}
                onChange={(event) => setRefDraft((prev) => ({ ...prev, value: event.target.value }))}
                placeholder="e.g. Ending in 4821 / Diary No. 114/2026"
              />
            </div>

            <div className="pghc-field pghc-field--wide">
              <label htmlFor="pghc-ref-note" className="pghc-label">
                Where this number came from (optional)
              </label>
              <input
                id="pghc-ref-note"
                type="text"
                maxLength={100}
                className="pghc-input"
                value={refDraft.note}
                onChange={(event) => setRefDraft((prev) => ({ ...prev, note: event.target.value }))}
                placeholder="e.g. Blue counter receipt dated 12 Nov"
              />
            </div>
          </div>

          {refErrors.length > 0 && (
            <ul className="pghc-errors" role="alert">
              {refErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          <div className="pghc-btn-row">
            <button type="submit" className="pghc-btn">
              Add reference hint
            </button>
          </div>
        </form>

        <h3>Saved reference hints ({references.length})</h3>
        {references.length === 0 ? (
          <p className="pghc-muted">No reference hints added yet.</p>
        ) : (
          <ul className="pghc-item-list">
            {references.map((item) => (
              <li key={item.id} className="pghc-item-card">
                <strong>{item.type}:</strong> {item.value}
                <div className="pghc-item-card__meta">
                  <span className="pghc-muted">{item.note || 'No extra note'}</span>
                  <button
                    type="button"
                    className="pghc-btn pghc-btn--danger"
                    onClick={() =>
                      setReferences((prev) => prev.filter((entry) => entry.id !== item.id))
                    }
                  >
                    Remove reference
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* TAB 4: SUPPORTING RECORDS */}
      <section
        id="pghc-panel-records"
        role="tabpanel"
        aria-labelledby="pghc-tab-records"
        hidden={activeTab !== 'records'}
        className="pghc-card pghc-no-print"
      >
        <h2>Step 4: Supporting records checklist</h2>
        <p className="pghc-muted">
          Tick the copies you have ready to carry. Do not upload files or identity documents here —
          keep original records securely with you.
        </p>

        <ul className="pghc-item-list">
          {records.map((item) => (
            <li key={item.id} className="pghc-item-card">
              <label className="pghc-check-row">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() =>
                    setRecords((prev) =>
                      prev.map((entry) =>
                        entry.id === item.id ? { ...entry, checked: !entry.checked } : entry,
                      ),
                    )
                  }
                />
                <span>
                  <strong>{item.label}</strong>
                  <br />
                  <span className="pghc-muted">
                    {item.category}
                    {item.copyNote ? ` · ${item.copyNote}` : ''}
                  </span>
                </span>
              </label>
              {item.category === 'Custom record' && (
                <div className="pghc-btn-row">
                  <button
                    type="button"
                    className="pghc-btn pghc-btn--danger"
                    onClick={() =>
                      setRecords((prev) => prev.filter((entry) => entry.id !== item.id))
                    }
                  >
                    Remove record
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>

        <h3>Add another supporting record</h3>
        <form onSubmit={handleAddRecord} noValidate>
          <div className="pghc-grid pghc-grid--2">
            <div className="pghc-field">
              <label htmlFor="pghc-record-label" className="pghc-label">
                Record description
              </label>
              <input
                id="pghc-record-label"
                type="text"
                maxLength={180}
                className="pghc-input"
                value={recordDraft.label}
                onChange={(event) =>
                  setRecordDraft((prev) => ({ ...prev, label: event.target.value }))
                }
                placeholder="e.g. Copy of electricity bill showing disputed month"
              />
            </div>

            <div className="pghc-field">
              <label htmlFor="pghc-record-note" className="pghc-label">
                Copy / folder note (optional)
              </label>
              <input
                id="pghc-record-note"
                type="text"
                maxLength={100}
                className="pghc-input"
                value={recordDraft.copyNote}
                onChange={(event) =>
                  setRecordDraft((prev) => ({ ...prev, copyNote: event.target.value }))
                }
                placeholder="e.g. 2 photocopies in clear folder"
              />
            </div>
          </div>

          {recordErrors.length > 0 && (
            <ul className="pghc-errors" role="alert">
              {recordErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          <div className="pghc-btn-row">
            <button type="submit" className="pghc-btn">
              Add supporting record
            </button>
          </div>
        </form>
      </section>

      {/* TAB 5: QUESTIONS */}
      <section
        id="pghc-panel-questions"
        role="tabpanel"
        aria-labelledby="pghc-tab-questions"
        hidden={activeTab !== 'questions'}
        className="pghc-card pghc-no-print"
      >
        <h2>Step 5: Questions to ask at the hearing</h2>
        <p className="pghc-muted">
          Use plain, specific questions to clarify ownership, missing steps, written records, and
          follow-up routes. Mark priority questions so they stand out when printed.
        </p>

        <ul className="pghc-item-list">
          {questions.map((item) => (
            <li key={item.id} className="pghc-item-card">
              <label className="pghc-check-row">
                <input
                  type="checkbox"
                  checked={item.priority === 'high'}
                  onChange={() =>
                    setQuestions((prev) =>
                      prev.map((entry) =>
                        entry.id === item.id
                          ? { ...entry, priority: entry.priority === 'high' ? 'normal' : 'high' }
                          : entry,
                      ),
                    )
                  }
                />
                <span>
                  <strong>{item.text}</strong>
                  <br />
                  <span className="pghc-muted">
                    {item.category} ·{' '}
                    {item.priority === 'high' ? 'Priority question' : 'Optional question'}
                  </span>
                </span>
              </label>

              <div className="pghc-field">
                <label htmlFor={`pghc-answer-${item.id}`} className="pghc-label">
                  Reply / note (optional — can also be written on paper)
                </label>
                <input
                  id={`pghc-answer-${item.id}`}
                  type="text"
                  maxLength={220}
                  className="pghc-input"
                  value={item.answerNote}
                  onChange={(event) =>
                    setQuestions((prev) =>
                      prev.map((entry) =>
                        entry.id === item.id ? { ...entry, answerNote: event.target.value } : entry,
                      ),
                    )
                  }
                  placeholder="Leave blank to fill in during the hearing"
                />
              </div>

              {item.category === 'Your question' && (
                <div className="pghc-btn-row">
                  <button
                    type="button"
                    className="pghc-btn pghc-btn--danger"
                    onClick={() =>
                      setQuestions((prev) => prev.filter((entry) => entry.id !== item.id))
                    }
                  >
                    Remove question
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>

        <h3>Add your own question</h3>
        <form onSubmit={handleAddQuestion} noValidate>
          <div className="pghc-grid pghc-grid--2">
            <div className="pghc-field pghc-field--wide">
              <label htmlFor="pghc-question-text" className="pghc-label">
                Question text (max 260 characters)
              </label>
              <textarea
                id="pghc-question-text"
                maxLength={260}
                className="pghc-textarea"
                value={questionDraft.text}
                onChange={(event) =>
                  setQuestionDraft((prev) => ({ ...prev, text: event.target.value }))
                }
                placeholder="e.g. Will the site inspection report be shared before the next review date?"
              />
            </div>

            <div className="pghc-field">
              <label htmlFor="pghc-question-priority" className="pghc-label">
                Priority
              </label>
              <select
                id="pghc-question-priority"
                className="pghc-select"
                value={questionDraft.priority}
                onChange={(event) =>
                  setQuestionDraft((prev) => ({ ...prev, priority: event.target.value }))
                }
              >
                <option value="high">Priority (ask first)</option>
                <option value="normal">Standard</option>
              </select>
            </div>
          </div>

          {questionErrors.length > 0 && (
            <ul className="pghc-errors" role="alert">
              {questionErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          <div className="pghc-btn-row">
            <button type="submit" className="pghc-btn">
              Add question
            </button>
          </div>
        </form>
      </section>

      {/* TAB 6: REVIEW, SAVE, EXPORT & PRINT */}
      <section
        id="pghc-panel-print"
        role="tabpanel"
        aria-labelledby="pghc-tab-print"
        hidden={activeTab !== 'print'}
        className="pghc-card pghc-no-print"
      >
        <h2>Step 6: Review, print, download, or save locally</h2>
        <p className="pghc-muted">
          Check the printable preview below before printing or downloading. Saving to this browser
          is optional and off by default.
        </p>

        {sensitiveWarnings.length > 0 && (
          <ul className="pghc-errors" role="alert">
            {sensitiveWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}

        <label className="pghc-check-row">
          <input
            type="checkbox"
            checked={saveConsent}
            onChange={(event) => setSaveConsent(event.target.checked)}
          />
          <span>
            Save this draft only in this browser&apos;s local storage (do not enable on a shared
            or public computer).
          </span>
        </label>

        <div className="pghc-btn-row">
          <button type="button" className="pghc-btn" onClick={handlePrint}>
            Print full checklist
          </button>
          <button type="button" className="pghc-btn pghc-btn--secondary" onClick={handleDownloadText}>
            Download plain-text (.txt)
          </button>
          <button type="button" className="pghc-btn pghc-btn--secondary" onClick={handleSaveLocal}>
            Save draft locally
          </button>
          {!confirmClear ? (
            <button
              type="button"
              className="pghc-btn pghc-btn--danger"
              onClick={() => setConfirmClear(true)}
            >
              Clear checklist
            </button>
          ) : (
            <>
              <button
                type="button"
                className="pghc-btn pghc-btn--danger"
                onClick={handleConfirmClear}
              >
                Confirm clear all
              </button>
              <button
                type="button"
                className="pghc-btn pghc-btn--secondary"
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </section>

      {actionError && (
        <p className="pghc-errors pghc-no-print" role="alert">
          {actionError}
        </p>
      )}
      <p className="pghc-status-msg pghc-no-print" role="status" aria-live="polite">
        {statusMessage}
      </p>

      <div className="pghc-step-nav pghc-no-print" aria-label="Step navigation">
        <button
          type="button"
          className="pghc-btn pghc-btn--secondary"
          disabled={activeTabIndex <= 0}
          onClick={() => focusTabByIndex(activeTabIndex - 1)}
        >
          Previous step
        </button>
        <button
          type="button"
          className="pghc-btn"
          disabled={activeTabIndex >= TABS.length - 1}
          onClick={() => focusTabByIndex(activeTabIndex + 1)}
        >
          Next step
        </button>
      </div>

      {/* PRINTABLE HEARING PACKET (visible on Review & Print tab, and ALWAYS visible in @media print) */}
      <article
        className={`pghc-print-packet ${
          activeTab === 'print' ? '' : 'pghc-print-packet--screen-hidden'
        }`}
        aria-label="Printable hearing preparation summary"
      >
        <div className="pghc-print-section">
          <h3>Hearing Summary</h3>
          <p>
            <strong>Jurisdiction:</strong> {resolvedJurisdiction.profile.label} (
            {resolvedJurisdiction.profile.tier})
          </p>
          <p>
            <strong>Office / Authority:</strong> {officeLabel.trim() || 'Not recorded'}
          </p>
          <p>
            <strong>Hearing Date:</strong> {hearingDate || 'Not confirmed yet'} ·{' '}
            <strong>Format:</strong> {hearingFormatLabel}
          </p>
          <p>
            <strong>Location / Room / Link Note:</strong>{' '}
            {hearingVenue.trim() || 'Confirm directly with the office'}
          </p>
          <p>
            <strong>Notice:</strong> {GUIDE_META.disclaimerFull}
          </p>
        </div>

        <div className="pghc-print-section">
          <h3>1. Chronology (Date Order)</h3>
          {sortedChronology.length === 0 ? (
            <p>No events recorded yet. Write key dates in order below before attending.</p>
          ) : (
            <table className="pghc-print-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">What happened</th>
                  <th scope="col">Proof label</th>
                </tr>
              </thead>
              <tbody>
                {sortedChronology.map((item) => (
                  <tr key={item.id}>
                    <td>{item.date}</td>
                    <td>{item.summary}</td>
                    <td>{item.recordNote || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="pghc-print-section">
          <h3>2. Reference Numbers (Masked / Hints Only)</h3>
          {references.length === 0 ? (
            <p>No reference hints recorded. Keep full sensitive IDs outside this sheet.</p>
          ) : (
            <table className="pghc-print-table">
              <thead>
                <tr>
                  <th scope="col">Type</th>
                  <th scope="col">Hint / Masked Reference</th>
                  <th scope="col">Note</th>
                </tr>
              </thead>
              <tbody>
                {references.map((item) => (
                  <tr key={item.id}>
                    <td>{item.type}</td>
                    <td>{item.value}</td>
                    <td>{item.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="pghc-print-section">
          <h3>3. Supporting Records Checklist</h3>
          <table className="pghc-print-table">
            <thead>
              <tr>
                <th scope="col">Status</th>
                <th scope="col">Record to carry</th>
                <th scope="col">Copy note</th>
              </tr>
            </thead>
            <tbody>
              {records.map((item) => (
                <tr key={item.id}>
                  <td>{item.checked ? '[Ready]' : '[ ]'}</td>
                  <td>{item.label}</td>
                  <td>{item.copyNote || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pghc-print-section">
          <h3>4. Questions to Ask &amp; Space for Notes</h3>
          <table className="pghc-print-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Question</th>
                <th scope="col">Officer reply / note</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((item, idx) => (
                <tr key={item.id}>
                  <td>
                    {idx + 1}
                    {item.priority === 'high' ? ' *' : ''}
                  </td>
                  <td>{item.text}</td>
                  <td>{item.answerNote || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="pghc-muted">* Priority question</p>
        </div>

        <div className="pghc-print-section">
          <h3>5. Official Sources &amp; Last-Verified Dates</h3>
          {resolvedJurisdiction.hasUnavailablePrimary ? (
            <p>
              No verified primary portal is listed in this catalog for{' '}
              {resolvedJurisdiction.profile.label}. Confirm directly with the office or via{' '}
              https://www.india.gov.in/.
            </p>
          ) : (
            <ul>
              {resolvedJurisdiction.primarySources.map((src) => (
                <li key={src.id}>
                  <strong>{src.title}</strong> [{src.freshness.label}] —{' '}
                  <a className="pghc-link" href={src.url} target="_blank" rel="noreferrer">
                    {src.url}
                  </a>{' '}
                  (last verified: {src.lastVerifiedDate || 'unknown'})
                  {src.freshness.warning ? ` — ${src.freshness.warning}` : ''}
                </li>
              ))}
            </ul>
          )}
          {customPortalUrl.trim() && validateOfficialUrl(customPortalUrl).valid && (
            <p>
              <strong>User-entered official notice URL:</strong> {customPortalUrl.trim()}
            </p>
          )}
          <ul>
            {resolvedJurisdiction.generalSources.map((src) => (
              <li key={src.id}>
                <strong>{src.title}</strong> —{' '}
                <a className="pghc-link" href={src.url} target="_blank" rel="noreferrer">
                  {src.url}
                </a>{' '}
                (last verified: {src.lastVerifiedDate || 'unknown'})
              </li>
            ))}
          </ul>
        </div>

        <div className="pghc-print-section">
          <h3>6. Hearing Notes (Complete During or After Hearing)</h3>
          <p>Officer name &amp; designation:</p>
          <div className="pghc-write-line" />
          <p>Attendance / inward receipt noted:</p>
          <div className="pghc-write-line" />
          <p>Next written step &amp; date to check back (not a guaranteed outcome):</p>
          <div className="pghc-write-line" />
          <p>How to obtain minutes or written order copy:</p>
          <div className="pghc-write-line" />
        </div>
      </article>

      <footer className="pghc-footer-note">
        Catalog last reviewed: {GUIDE_META.catalogLastReviewed}. Rules, office hours, appeal windows,
        and hearing schedules change by jurisdiction — always verify against your official notice.
      </footer>
    </main>
  );
}
