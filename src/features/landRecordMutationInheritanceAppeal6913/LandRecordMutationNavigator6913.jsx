/**
 * @file LandRecordMutationNavigator6913.jsx
 * @description Standalone, accessible, responsive, jurisdiction-aware workflow
 * navigator for Issue #6913: Land Record Mutation, Inheritance and Appeal.
 *
 * Route: /learn/land-record-mutation-inheritance-appeal-navigator-6913
 * Scope: Information and navigation aid only — NOT a government service, legal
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
} from './NavigatorPanels.jsx';
import { sanitizePrivateNote } from './privacy.js';
import {
  CATALOG_VERSION,
  DEFAULT_CORRECTION_DRAFT,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_WORKFLOW_INPUT,
  FEATURE_ISSUE,
  MAX_CORRECTION_DRAFTS,
  MAX_NOTES_COUNT,
  STORAGE_KEY,
  createInitialPersistedState,
} from './schema.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';
import { getUiCopy } from './translations.js';
import './navigator.css';

const TAB_KEYS = [
  'navigator',
  'documents',
  'authorities',
  'sources',
  'correction',
  'privacy',
];

class NavigatorErrorBoundary extends Component {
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
        <main className="lrm6913-root" role="alert">
          <div className="lrm6913-container">
            <section className="lrm6913-banner lrm6913-banner--danger">
              <h1 className="lrm6913-title" style={{ marginBottom: '0.4rem' }}>
                {copy.errorBoundaryTitle}
              </h1>
              <p style={{ margin: '0 0 0.85rem' }}>{copy.errorBoundaryBody}</p>
              <button
                type="button"
                className="lrm6913-btn lrm6913-btn--primary"
                onClick={this.handleReset}
              >
                {copy.errorBoundaryReset}
              </button>
            </section>
          </div>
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

function NavigatorInner({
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

  useEffect(
    () => () => {
      if (refreshTimerRef.current !== null) {
        clearTimeout(refreshTimerRef.current);
      }
    },
    [],
  );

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
    setLiveMessage('Reset jurisdiction and workflow selections.');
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
    }, 100);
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
    setLiveMessage('Cleared document checklist ticks.');
  }

  function handleToggleConsent(enabled) {
    if (!enabled) {
      clearLocalState(storageOverride);
      setPersisted((prev) => ({ ...prev, consentToStoreLocally: false }));
      setStorageNotice(
        `Local storage disabled and key ${STORAGE_KEY} removed. Continuing in page memory only.`,
      );
    } else {
      commitPersisted(
        (prev) => ({ ...prev, consentToStoreLocally: true }),
        `Local browser storage enabled. Redacted drafts will persist under ${STORAGE_KEY}.`,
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
    setLiveMessage('Added private local reminder.');
    return warnings;
  }

  function handleDeleteNote(id) {
    commitPersisted((prev) => ({
      ...prev,
      privateNotes: prev.privateNotes.filter((n) => n.id !== id),
    }));
    setLiveMessage('Deleted local reminder.');
  }

  function handleClearAllLocal() {
    clearLocalState(storageOverride);
    setPersisted(createInitialPersistedState());
    setCorrectionDraft({ ...DEFAULT_CORRECTION_DRAFT });
    setStorageNotice('Cleared all local data and reverted to default in-memory mode.');
    setLiveMessage('Cleared all local data.');
  }

  function handleReportSource(sourceId) {
    setCorrectionDraft((prev) => ({ ...prev, sourceId }));
    setActiveTab('correction');
    setLiveMessage('Opened Report Correction tab pre-filled with the selected source.');
  }

  function handleSaveCorrectionDraft(sanitizedDraft) {
    commitPersisted((prev) => ({
      ...prev,
      correctionDrafts: [sanitizedDraft, ...prev.correctionDrafts].slice(0, MAX_CORRECTION_DRAFTS),
    }));
  }

  const showLoading = isLoading || isRefreshing;

  return (
    <div className="lrm6913-root">
      <a href="#lrm6913-main" className="lrm6913-skip">
        {copy.skipLink}
      </a>
      <div className="lrm6913-container">
        <header className="lrm6913-header">
          <div>
            <span className="lrm6913-eyebrow">{copy.issueBadge}</span>
            <h1 className="lrm6913-title">{copy.title}</h1>
            <p className="lrm6913-muted" style={{ margin: '0.35rem 0 0' }}>
              Catalog {CATALOG_VERSION} · Reference date {referenceDate} · {copy.notVerifiedBadge}
            </p>
          </div>
          <div className="lrm6913-header-controls">
            <label htmlFor="lrm6913-lang" className="lrm6913-sr-only">
              {copy.langLabel}
            </label>
            <select
              id="lrm6913-lang"
              className="lrm6913-select"
              style={{ width: 'auto' }}
              value={persisted.language}
              onChange={(e) => commitPersisted((prev) => ({ ...prev, language: e.target.value }))}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
            <button type="button" className="lrm6913-btn" onClick={handleRefreshGuidance}>
              {copy.refreshBtn}
            </button>
          </div>
        </header>

        <section className="lrm6913-banner lrm6913-banner--warn" role="note">
          <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
        </section>

        {!isOnline && (
          <div className="lrm6913-banner lrm6913-banner--danger" role="alert">
            {copy.offlineBanner}
          </div>
        )}
        {isOnline && connectivityNotice && (
          <div className="lrm6913-banner lrm6913-banner--ok" role="status">
            {connectivityNotice}
          </div>
        )}
        {storageNotice && (
          <div className="lrm6913-banner lrm6913-banner--info" role="status">
            {storageNotice}
          </div>
        )}

        <div className="lrm6913-sr-only" aria-live="polite" aria-atomic="true">
          {liveMessage}
        </div>

        <nav aria-label="Workflow sections">
          <div className="lrm6913-tablist" role="tablist" aria-label="Land record mutation navigator tabs">
            {TAB_KEYS.map((key, idx) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`lrm6913-tab-${key}`}
                  type="button"
                  role="tab"
                  className="lrm6913-tab"
                  aria-selected={selected}
                  aria-controls={`lrm6913-panel-${key}`}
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

        <main id="lrm6913-main" tabIndex={-1}>
          {showLoading ? (
            <div className="lrm6913-panel" role="status" aria-busy="true">
              <p style={{ margin: 0, fontWeight: 600 }}>{copy.loadingText}</p>
            </div>
          ) : (
            <div
              id={`lrm6913-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`lrm6913-tab-${activeTab}`}
              className="lrm6913-panel"
            >
              {activeTab === 'navigator' && (
                <NavigatorPanel
                  input={persisted.workflowInput}
                  guidance={guidance}
                  isOnline={isOnline}
                  onChange={handleInputChange}
                  onReset={handleResetInput}
                  onReportSource={handleReportSource}
                />
              )}
              {activeTab === 'documents' && (
                <DocumentsPanel
                  guidance={guidance}
                  checkedDocIds={persisted.checkedDocIds}
                  onToggleDoc={handleToggleDoc}
                  onClearChecks={handleClearChecks}
                />
              )}
              {activeTab === 'authorities' && (
                <AuthoritiesPanel
                  guidance={guidance}
                  isOnline={isOnline}
                  onReportSource={handleReportSource}
                />
              )}
              {activeTab === 'sources' && (
                <SourcesPanel
                  sources={guidance.allSources}
                  isOnline={isOnline}
                  onReportSource={handleReportSource}
                />
              )}
              {activeTab === 'correction' && (
                <CorrectionReportPanel
                  sources={guidance.allSources}
                  draft={correctionDraft}
                  savedDrafts={persisted.correctionDrafts}
                  onChangeDraft={(field, value) =>
                    setCorrectionDraft((prev) => ({ ...prev, [field]: value }))
                  }
                  onSaveDraft={handleSaveCorrectionDraft}
                />
              )}
              {activeTab === 'privacy' && (
                <PrivacyAndNotesPanel
                  consent={persisted.consentToStoreLocally}
                  storageNotice={storageNotice}
                  notes={persisted.privateNotes}
                  onToggleConsent={handleToggleConsent}
                  onAddNote={handleAddNote}
                  onDeleteNote={handleDeleteNote}
                  onClearAll={handleClearAllLocal}
                />
              )}
            </div>
          )}
        </main>

        <footer className="lrm6913-footer">
          <p style={{ margin: 0 }}>
            {copy.footerNotice} (Issue #{FEATURE_ISSUE})
          </p>
        </footer>
      </div>
    </div>
  );
}

export default function LandRecordMutationNavigator6913(props) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <NavigatorErrorBoundary onReset={() => setResetKey((k) => k + 1)}>
      <NavigatorInner key={resetKey} {...props} />
    </NavigatorErrorBoundary>
  );
}
