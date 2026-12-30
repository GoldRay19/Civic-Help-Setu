/**
 * @file LandMutationInheritanceAppealGuide.jsx
 * @description Standalone, accessible, jurisdiction-aware civic workflow for
 * Land Record Mutation, Inheritance and Appeal Workflow Navigator (#6893).
 *
 * Route: /learn/land-mutation-inheritance-appeal-guide-6893
 * Scope: Information and navigation aid only — NOT a government portal, legal
 * determination, emergency dispatch system, or guarantee of outcome.
 */

import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { buildWorkflowGuidance } from './engine.js';
import {
  AuthoritiesPanel,
  CorrectionReportPanel,
  DocumentsPanel,
  NavigatorPanel,
  PrivacyAndNotesPanel,
  SourcesPanel,
} from './GuidePanels.jsx';
import { sanitizePrivateNote } from './privacy.js';
import {
  CATALOG_VERSION,
  DEFAULT_CORRECTION_DRAFT,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_WORKFLOW_INPUT,
  FEATURE_ISSUE,
  MAX_CORRECTION_DRAFTS,
  MAX_NOTES_COUNT,
} from './schema.js';
import {
  clearLocalState,
  loadLocalState,
  saveLocalState,
} from './storage.js';
import { getUiCopy } from './translations.js';
import './guide.css';

const TAB_KEYS = [
  'navigator',
  'documents',
  'authorities',
  'sources',
  'correction',
  'privacy',
];

export class GuideErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  handleReset() {
    this.setState({ hasError: false });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  }

  render() {
    if (this.state.hasError) {
      const copy = getUiCopy(this.props.language || 'en');
      return (
        <main className="lmia-shell" role="alert">
          <section className="lmia-banner lmia-banner-danger">
            <div>
              <h1 className="lmia-title" style={{ fontSize: '1.35rem', marginBottom: '0.4rem' }}>
                {copy.errorBoundaryTitle}
              </h1>
              <p style={{ margin: '0 0 0.85rem' }}>{copy.errorBoundaryBody}</p>
              <button
                type="button"
                className="lmia-btn lmia-btn-primary"
                onClick={this.handleReset}
              >
                {copy.errorBoundaryReset}
              </button>
            </div>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

function getInitialOnlineStatus() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

function GuideInner({
  isLoading = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  storageOverride,
}) {
  const initialLoad = useMemo(() => loadLocalState(storageOverride), [storageOverride]);
  const [persisted, setPersisted] = useState(initialLoad.state);
  const [storageNotice, setStorageNotice] = useState(initialLoad.notice);
  const [activeTab, setActiveTab] = useState('navigator');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOnline, setIsOnline] = useState(getInitialOnlineStatus);
  const [connectivityNotice, setConnectivityNotice] = useState('');
  const [correctionDraft, setCorrectionDraft] = useState({ ...DEFAULT_CORRECTION_DRAFT });
  const [liveMessage, setLiveMessage] = useState('');
  const tabRefs = useRef({});
  const refreshTimerRef = useRef(null);

  const copy = getUiCopy(persisted.language);

  useEffect(() => () => {
    if (refreshTimerRef.current !== null) {
      clearTimeout(refreshTimerRef.current);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    const handleOnline = () => {
      setIsOnline(true);
      setConnectivityNotice(copy.onlineRestored);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setConnectivityNotice(copy.offlineBanner);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [copy.offlineBanner, copy.onlineRestored]);

  function commitPersisted(updater, customNotice) {
    const next = typeof updater === 'function' ? updater(persisted) : updater;
    setPersisted(next);
    const result = saveLocalState(next, storageOverride);
    if (customNotice !== undefined) {
      setStorageNotice(customNotice);
    } else if (result.notice) {
      setStorageNotice(result.notice);
    }
  }

  const guidance = useMemo(
    () => buildWorkflowGuidance(persisted.workflowInput, referenceDate),
    [persisted.workflowInput, referenceDate],
  );

  function handleTabKeyDown(event, index) {
    let targetIndex = null;
    if (event.key === 'ArrowRight') {
      targetIndex = (index + 1) % TAB_KEYS.length;
    } else if (event.key === 'ArrowLeft') {
      targetIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    } else if (event.key === 'Home') {
      targetIndex = 0;
    } else if (event.key === 'End') {
      targetIndex = TAB_KEYS.length - 1;
    }
    if (targetIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[targetIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  }

  function handleInputChange(field, value) {
    commitPersisted((prev) => ({
      ...prev,
      workflowInput: { ...prev.workflowInput, [field]: value },
    }));
  }

  function handleResetInput() {
    commitPersisted((prev) => ({
      ...prev,
      workflowInput: { ...DEFAULT_WORKFLOW_INPUT },
    }));
    setLiveMessage('Reset jurisdiction and workflow selections to default values.');
  }

  function handleRefreshGuidance() {
    if (refreshTimerRef.current !== null) {
      clearTimeout(refreshTimerRef.current);
    }
    setIsRefreshing(true);
    setLiveMessage(copy.loadingText);
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      setIsRefreshing(false);
      setLiveMessage(
        `Updated workflow guidance for ${guidance.jurisdiction.name} (${guidance.matter.shortLabel}).`,
      );
    }, 120);
  }

  function handleToggleDoc(docId) {
    commitPersisted((prev) => {
      const exists = prev.checkedDocIds.includes(docId);
      const nextChecked = exists
        ? prev.checkedDocIds.filter((id) => id !== docId)
        : [...prev.checkedDocIds, docId];
      return { ...prev, checkedDocIds: nextChecked };
    });
  }

  function handleClearChecks() {
    commitPersisted((prev) => ({ ...prev, checkedDocIds: [] }));
    setLiveMessage('Cleared all checklist ticks.');
  }

  function handleToggleConsent(enabled) {
    if (!enabled) {
      clearLocalState(storageOverride);
      setPersisted((prev) => ({ ...prev, consentToStoreLocally: false }));
      setStorageNotice(
        'Local storage disabled and saved browser key removed. Continuing in page memory only.',
      );
    } else {
      commitPersisted(
        (prev) => ({ ...prev, consentToStoreLocally: true }),
        'Local browser storage enabled. Redacted drafts will persist under chs_lmia_6893_v1.',
      );
    }
  }

  function handleAddNote(rawNote) {
    const { note, warnings } = sanitizePrivateNote({
      ...rawNote,
      id: `note-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
    });
    commitPersisted((prev) => ({
      ...prev,
      privateNotes: [note, ...prev.privateNotes].slice(0, MAX_NOTES_COUNT),
    }));
    setLiveMessage('Added private local note.');
    return { note, warnings };
  }

  function handleDeleteNote(noteId) {
    commitPersisted((prev) => ({
      ...prev,
      privateNotes: prev.privateNotes.filter((n) => n.id !== noteId),
    }));
    setLiveMessage('Deleted private local note.');
  }

  function handleClearAllLocalData() {
    const cleared = clearLocalState(storageOverride);
    setPersisted(cleared.state);
    setCorrectionDraft({ ...DEFAULT_CORRECTION_DRAFT });
    setStorageNotice(cleared.notice);
    setLiveMessage(cleared.notice);
  }

  function handleReportIssue(sourceId) {
    setCorrectionDraft((prev) => ({ ...prev, sourceId }));
    setActiveTab('correction');
    setLiveMessage(`Opened local correction draft for ${sourceId}.`);
    tabRefs.current.correction?.focus();
  }

  function handleCorrectionDraftChange(field, value) {
    setCorrectionDraft((prev) => ({ ...prev, [field]: value }));
  }

  function handleSaveCorrectionDraft(sanitizedDraft) {
    commitPersisted((prev) => ({
      ...prev,
      correctionDrafts: [sanitizedDraft, ...prev.correctionDrafts].slice(0, MAX_CORRECTION_DRAFTS),
    }));
  }

  function handleDeleteCorrectionDraft(index) {
    commitPersisted((prev) => ({
      ...prev,
      correctionDrafts: prev.correctionDrafts.filter((_, i) => i !== index),
    }));
    setLiveMessage('Deleted local correction draft.');
  }

  function handleLanguageChange(nextLang) {
    commitPersisted((prev) => ({ ...prev, language: nextLang === 'hi' ? 'hi' : 'en' }));
    setLiveMessage(nextLang === 'hi' ? 'भाषा हिंदी चुनी गई।' : 'Language switched to English.');
  }

  const busy = isLoading || isRefreshing;

  return (
    <div className="lmia-shell">
      <a className="lmia-skip-link" href="#lmia-main-content">
        {copy.skipLink}
      </a>

      <div className="lmia-sr-only" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>

      <header className="lmia-hero">
        <div className="lmia-hero-top">
          <span className="lmia-eyebrow">{copy.badgeIndependent}</span>
          <div className="lmia-hero-controls">
            <label htmlFor="lmia-lang" className="lmia-sr-only">
              {copy.languageToggleLabel}
            </label>
            <select
              id="lmia-lang"
              className="lmia-select"
              style={{ minHeight: 38, fontSize: '0.84rem' }}
              value={persisted.language}
              onChange={(e) => handleLanguageChange(e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
        </div>

        <h1 className="lmia-title">{copy.title}</h1>
        <p className="lmia-subtitle">{copy.subtitle}</p>
        <div className="lmia-meta-row">
          <span>Issue: <code>#{FEATURE_ISSUE}</code></span>
          <span>Catalog: <code>{CATALOG_VERSION}</code></span>
          <span>Reference date: <code>{referenceDate}</code></span>
          <span>Mode: <strong>{persisted.consentToStoreLocally ? 'Opted-in local browser storage' : 'Memory-only (default)'}</strong></span>
        </div>
      </header>

      <div className="lmia-banner lmia-banner-scope" role="note">
        <span className="lmia-banner-title">{copy.disclaimerLead}</span>
        <span>{copy.disclaimerBody}</span>
      </div>

      {!isOnline && (
        <div className="lmia-banner lmia-banner-offline" role="status" aria-live="polite">
          <span className="lmia-banner-title">Offline mode:</span>
          <span>{copy.offlineBanner}</span>
        </div>
      )}

      {isOnline && connectivityNotice && (
        <div className="lmia-banner lmia-banner-success" role="status" aria-live="polite">
          <span>{connectivityNotice}</span>
        </div>
      )}

      <nav aria-label="Workflow sections">
        <div className="lmia-tablist" role="tablist" aria-label="Land mutation guide sections">
          {TAB_KEYS.map((key, idx) => {
            const selected = activeTab === key;
            return (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[key] = el;
                }}
                id={`lmia-tab-${key}`}
                type="button"
                role="tab"
                className="lmia-tab"
                aria-selected={selected}
                aria-controls={`lmia-tabpanel-${key}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[key]}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="lmia-main-content" tabIndex={-1} aria-busy={busy}>
        {busy ? (
          <section className="lmia-card" role="status" aria-live="polite">
            <p style={{ margin: '0 0 0.85rem', fontWeight: 600 }}>{copy.loadingText}</p>
            <div className="lmia-skeleton" style={{ width: '70%' }} />
            <div className="lmia-skeleton" style={{ width: '92%' }} />
            <div className="lmia-skeleton" style={{ width: '58%' }} />
          </section>
        ) : (
          TAB_KEYS.map((key) => {
            if (activeTab !== key) return null;
            return (
              <div
                key={key}
                id={`lmia-tabpanel-${key}`}
                role="tabpanel"
                aria-labelledby={`lmia-tab-${key}`}
                tabIndex={0}
              >
                {key === 'navigator' && (
                  <NavigatorPanel
                    input={persisted.workflowInput}
                    guidance={guidance}
                    onInputChange={handleInputChange}
                    onResetInput={handleResetInput}
                    onRefreshGuidance={handleRefreshGuidance}
                    onReportIssue={handleReportIssue}
                    isOffline={!isOnline}
                  />
                )}
                {key === 'documents' && (
                  <DocumentsPanel
                    guidance={guidance}
                    checkedDocIds={persisted.checkedDocIds}
                    onToggleDoc={handleToggleDoc}
                    onClearChecks={handleClearChecks}
                  />
                )}
                {key === 'authorities' && <AuthoritiesPanel />}
                {key === 'sources' && (
                  <SourcesPanel
                    selectedStateCode={persisted.workflowInput.stateCode}
                    onReportIssue={handleReportIssue}
                    isOffline={!isOnline}
                  />
                )}
                {key === 'correction' && (
                  <CorrectionReportPanel
                    draft={correctionDraft}
                    savedDrafts={persisted.correctionDrafts}
                    onDraftChange={handleCorrectionDraftChange}
                    onSaveLocalDraft={handleSaveCorrectionDraft}
                    onDeleteDraft={handleDeleteCorrectionDraft}
                  />
                )}
                {key === 'privacy' && (
                  <PrivacyAndNotesPanel
                    consentToStoreLocally={persisted.consentToStoreLocally}
                    storageNotice={storageNotice}
                    privateNotes={persisted.privateNotes}
                    onToggleConsent={handleToggleConsent}
                    onAddNote={handleAddNote}
                    onDeleteNote={handleDeleteNote}
                    onClearAllLocalData={handleClearAllLocalData}
                  />
                )}
              </div>
            );
          })
        )}
      </main>
    </div>
  );
}

export default function LandMutationInheritanceAppealGuide(props = {}) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <GuideErrorBoundary onReset={() => setResetKey((k) => k + 1)}>
      <GuideInner key={resetKey} {...props} />
    </GuideErrorBoundary>
  );
}
