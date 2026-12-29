/**
 * @file ForestRightsClaimStatusNavigator.jsx
 * @description Jurisdiction-aware civic navigator for Forest Rights Claim Status
 * and Gram Sabha Documentation (#6954). Information and navigation aid only.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  NON_OFFICIAL_DISCLAIMER,
  PRIVACY_GUARDRAIL_NOTICE,
} from './catalog.js';
import {
  buildChecklistCsv,
  buildCorrectionReportDraft,
  buildGuidedOutcome,
  buildSafeFollowUpDraft,
  resolveViewStateDescriptor,
} from './engine.js';
import {
  ChecklistPanel,
  DraftsAndCorrectionsPanel,
  GuidePanel,
  SourcesLedgerPanel,
  StatusAndEscalationPanel,
} from './NavigatorPanels.jsx';
import { detectSensitiveData, maskReferenceCode } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  validateCorrectionReport,
  validateNavigatorSelection,
  VIEW_MODES,
} from './schema.js';
import {
  clearNavigatorState,
  createEmptyState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { getUiCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_IDS = ['guide', 'checklist', 'status', 'sources', 'drafts'];

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function getInitialOnlineState() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

export default function ForestRightsClaimStatusNavigator({
  initialViewMode = 'normal',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const initialLoaded = useMemo(() => loadNavigatorState(), []);
  const [state, setState] = useState(initialLoaded.state);
  const [storageStatus, setStorageStatus] = useState(initialLoaded.storageStatus);
  const [activeTab, setActiveTab] = useState('guide');
  const [viewMode, setViewMode] = useState(
    VIEW_MODES.includes(initialViewMode) ? initialViewMode : 'normal'
  );
  const [isOnline, setIsOnline] = useState(getInitialOnlineState);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const [correctionForm, setCorrectionForm] = useState({
    sourceId: '',
    category: 'outdated_rule',
    officialRefUrl: '',
    summary: '',
  });
  const [correctionErrors, setCorrectionErrors] = useState({});
  const [correctionDraft, setCorrectionDraft] = useState('');

  const tabRefs = useRef({});
  const panelBaseId = useId();
  const copy = useMemo(() => getUiCopy(state.language), [state.language]);
  const langMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === state.language) || SUPPORTED_LANGUAGES[0],
    [state.language]
  );

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setStatusAnnouncement('Connection restored.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setStatusAnnouncement('Offline mode active. Local checklist and drafts remain available.');
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
    return undefined;
  }, []);

  useEffect(() => {
    const res = saveNavigatorState(state);
    if (!res.ok) {
      setStorageStatus('too_large');
    }
  }, [state]);

  const selectionValidation = useMemo(() => validateNavigatorSelection(state), [state]);
  const outcome = useMemo(
    () => buildGuidedOutcome(state, referenceDate),
    [state, referenceDate]
  );
  const noteFindings = useMemo(
    () => detectSensitiveData(state.redactedNote || ''),
    [state.redactedNote]
  );
  const correctionFindings = useMemo(
    () => detectSensitiveData(correctionForm.summary || ''),
    [correctionForm.summary]
  );
  const followUpDraft = useMemo(
    () =>
      buildSafeFollowUpDraft({
        jurisdiction: state.jurisdiction,
        claimType: state.claimType,
        maskedRef: maskReferenceCode(state.maskedRef),
        submissionDate: state.submissionDate,
        redactedNote: state.redactedNote,
      }),
    [state.jurisdiction, state.claimType, state.maskedRef, state.submissionDate, state.redactedNote]
  );
  const viewDescriptor = useMemo(
    () => resolveViewStateDescriptor(viewMode, isOnline),
    [viewMode, isOnline]
  );

  function handleFieldChange(field, value) {
    setState((prev) => ({ ...prev, [field]: value }));
  }

  function handleToggleDoc(docId) {
    setState((prev) => {
      const exists = prev.checkedDocs.includes(docId);
      const checkedDocs = exists
        ? prev.checkedDocs.filter((id) => id !== docId)
        : [...prev.checkedDocs, docId];
      return { ...prev, checkedDocs };
    });
    setStatusAnnouncement('Checklist updated locally.');
  }

  function handleApplyDemo(demo) {
    setState((prev) => ({
      ...prev,
      jurisdiction: demo.jurisdiction,
      claimType: demo.claimType,
      claimantCategory: demo.claimantCategory,
      localBodyType: demo.localBodyType,
      claimStatus: demo.claimStatus,
    }));
    setViewMode('normal');
    setStatusAnnouncement(`Loaded illustrative demo: ${demo.title}.`);
  }

  function handleClearLocal() {
    clearNavigatorState();
    setState(createEmptyState());
    setCorrectionDraft('');
    setCorrectionErrors({});
    setViewMode('normal');
    setStatusAnnouncement('All local notes and selections cleared.');
  }

  function handleExportCsv() {
    const csv = buildChecklistCsv(state, state.checkedDocs);
    downloadTextFile('fra-gram-sabha-checklist.csv', csv, 'text/csv;charset=utf-8');
    setStatusAnnouncement('Safe checklist CSV exported.');
  }

  function handleCorrectionChange(field, value) {
    setCorrectionForm((prev) => ({ ...prev, [field]: value }));
    if (correctionErrors[field]) {
      setCorrectionErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function handleGenerateCorrection(event) {
    event.preventDefault();
    const validation = validateCorrectionReport(correctionForm);
    setCorrectionErrors(validation.fieldErrors);
    if (!validation.valid) {
      setStatusAnnouncement('Please fix the highlighted correction report fields.');
      return;
    }
    const draft = buildCorrectionReportDraft({ ...correctionForm, referenceDate });
    setCorrectionDraft(draft);
    setStatusAnnouncement('Privacy-safe correction report draft generated locally.');
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TAB_IDS[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  }

  const isBlockingState =
    viewDescriptor.mode === 'loading' ||
    viewDescriptor.mode === 'error' ||
    viewDescriptor.mode === 'empty';

  return (
    <div className="frcsn-page">
      <a href="#frcsn-main" className="frcsn-skip-link">
        {copy.skipLink}
      </a>

      <header className="frcsn-header">
        <h1>{copy.heading}</h1>
        <p className="frcsn-subtitle">{copy.subtitle}</p>
        <div className="frcsn-related-links frcsn-no-print">
          <Link to="/learn/forest-rights-hearing-workspace">
            Related: Hearing &amp; Decision Record Workspace
          </Link>
          <Link to="/forest-rights-workspace">
            Related: Forest Rights Workspace
          </Link>
        </div>
      </header>

      <div className="frcsn-banner frcsn-banner-disclaimer" role="note" aria-label="Scope disclaimer">
        <strong>Scope &amp; Disclaimer:</strong> {NON_OFFICIAL_DISCLAIMER}
      </div>

      <div className="frcsn-banner frcsn-banner-privacy" role="note" aria-label="Privacy notice">
        <strong>Privacy &amp; Safety:</strong> {PRIVACY_GUARDRAIL_NOTICE}
      </div>

      {viewDescriptor.mode === 'offline' && (
        <div className="frcsn-banner frcsn-banner-offline" role="status" aria-live="polite">
          <strong>{viewDescriptor.title}:</strong> {viewDescriptor.message}
        </div>
      )}

      {storageStatus === 'corrupt_reset' && (
        <div className="frcsn-banner frcsn-banner-warning" role="status">
          Saved local preferences could not be read and were safely reset to defaults.
        </div>
      )}

      {storageStatus === 'too_large' && (
        <div className="frcsn-banner frcsn-banner-warning" role="alert">
          Local notes exceeded the browser safety limit and were not overwritten.
        </div>
      )}

      <div className="frcsn-toolbar frcsn-no-print" aria-label="Navigator controls">
        <div className="frcsn-toolbar-group">
          <label htmlFor="frcsn-lang">Language:</label>
          <select
            id="frcsn-lang"
            value={state.language}
            onChange={(e) => handleFieldChange('language', e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <input
              type="checkbox"
              checked={state.plainLanguage}
              onChange={(e) => handleFieldChange('plainLanguage', e.target.checked)}
            />
            {copy.plainToggle}
          </label>
        </div>

        <div className="frcsn-toolbar-group">
          <label htmlFor="frcsn-view-mode">State view:</label>
          <select
            id="frcsn-view-mode"
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value)}
          >
            {VIEW_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="frcsn-btn"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            {copy.printButton}
          </button>
          <button type="button" className="frcsn-btn" onClick={handleClearLocal}>
            {copy.clearLocal}
          </button>
        </div>
      </div>

      <p className="frcsn-muted" style={{ fontSize: '0.84rem', marginTop: '-0.5rem' }}>
        {copy.reviewNote} (Translation status: <strong>{langMeta.reviewStatus}</strong>)
      </p>

      <div aria-live="polite" style={{ position: 'absolute', left: '-9999px' }}>
        {statusAnnouncement}
      </div>

      <div role="tablist" aria-label="Navigator sections" className="frcsn-tablist frcsn-no-print">
        {TAB_IDS.map((tabId, index) => (
          <button
            key={tabId}
            ref={(el) => {
              tabRefs.current[tabId] = el;
            }}
            id={`${panelBaseId}-tab-${tabId}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tabId}
            aria-controls={`${panelBaseId}-panel-${tabId}`}
            tabIndex={activeTab === tabId ? 0 : -1}
            className="frcsn-tab"
            onClick={() => setActiveTab(tabId)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {copy.tabs[tabId]}
          </button>
        ))}
      </div>

      <main id="frcsn-main" tabIndex={-1}>
        {isBlockingState ? (
          <section
            className={`frcsn-banner ${viewDescriptor.mode === 'error' ? 'frcsn-banner-error' : ''}`}
            role={viewDescriptor.mode === 'error' ? 'alert' : 'status'}
            aria-live="polite"
          >
            <h2 style={{ marginTop: 0 }}>{viewDescriptor.title}</h2>
            <p>{viewDescriptor.message}</p>
            {viewDescriptor.canRetry && (
              <button
                type="button"
                className="frcsn-btn frcsn-btn-primary"
                onClick={() => setViewMode('normal')}
              >
                Retry / return to navigator
              </button>
            )}
          </section>
        ) : (
          <div
            role="tabpanel"
            id={`${panelBaseId}-panel-${activeTab}`}
            aria-labelledby={`${panelBaseId}-tab-${activeTab}`}
          >
            {activeTab === 'guide' && (
              <GuidePanel
                state={state}
                outcome={outcome}
                fieldErrors={selectionValidation.fieldErrors}
                onChange={handleFieldChange}
                onApplyDemo={handleApplyDemo}
                referenceDate={referenceDate}
              />
            )}
            {activeTab === 'checklist' && (
              <ChecklistPanel
                state={state}
                outcome={outcome}
                onToggleDoc={handleToggleDoc}
                onExportCsv={handleExportCsv}
                referenceDate={referenceDate}
              />
            )}
            {activeTab === 'status' && (
              <StatusAndEscalationPanel
                state={state}
                outcome={outcome}
                onChange={handleFieldChange}
                referenceDate={referenceDate}
              />
            )}
            {activeTab === 'sources' && <SourcesLedgerPanel outcome={outcome} />}
            {activeTab === 'drafts' && (
              <DraftsAndCorrectionsPanel
                state={state}
                onChange={handleFieldChange}
                noteFindings={noteFindings}
                followUpDraft={followUpDraft}
                correctionForm={correctionForm}
                correctionErrors={correctionErrors}
                correctionFindings={correctionFindings}
                correctionDraft={correctionDraft}
                onCorrectionChange={handleCorrectionChange}
                onGenerateCorrection={handleGenerateCorrection}
                onDownloadDraft={downloadTextFile}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
