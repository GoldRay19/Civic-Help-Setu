/**
 * @file LegalAidDlsaNavigator.jsx
 * @description Main accessible civic-service workflow for the Legal Aid
 * Eligibility and District Legal Services Authority (DLSA/SLSA) Navigator (#7309).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { GUIDE_META } from './catalog.js';
import { getUiCopy } from './translations.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import {
  DirectoryPanel,
  DocumentsAndFeesPanel,
  EligibilityRoutePanel,
  FollowUpAndGlossaryPanel,
  ProgressTrackerPanel,
  ReportIssuePanel,
} from './NavigatorPanels.jsx';
import { AdminMaintenancePanel } from './AdminMaintenancePanel.jsx';
import './workspace.css';

const TAB_IDS = ['route', 'directory', 'documents', 'progress', 'followup', 'admin', 'report'];

export default function LegalAidDlsaNavigator({
  initialTab = 'route',
  initialLoading = false,
  initialError = '',
} = {}) {
  const [state, setState] = useState(() => loadNavigatorState());
  const [activeTab, setActiveTab] = useState(
    TAB_IDS.includes(initialTab) ? initialTab : 'route'
  );
  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [loadError, setLoadError] = useState(initialError || '');
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' && navigator.onLine === false
  );
  const [storageNotice, setStorageNotice] = useState('');
  const tabRefs = useRef([]);

  const copy = getUiCopy(state.language);

  useEffect(() => {
    saveNavigatorState(state);
  }, [state]);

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

  const updateState = useCallback((patch) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleConsent = (checked) => {
    setState((prev) => ({ ...prev, storageConsent: checked }));
    setStorageNotice(
      checked
        ? 'Consent enabled: sanitized preferences and local notes will be stored only in this browser.'
        : 'Consent withdrawn: saved localStorage copy cleared; current session remains private.'
    );
  };

  const handleClearAllData = () => {
    const reset = clearNavigatorState();
    setState(reset);
    setStorageNotice('All locally stored preferences, checklist marks, notes, and drafts were cleared.');
  };

  const handleToggleDoc = (docId) => {
    setState((prev) => {
      const current = new Set(prev.checkedDocIds || []);
      if (current.has(docId)) current.delete(docId);
      else current.add(docId);
      return { ...prev, checkedDocIds: [...current] };
    });
  };

  const handleAddNote = (note) => {
    setState((prev) => ({
      ...prev,
      progressNotes: [note, ...(prev.progressNotes || [])].slice(0, 25),
    }));
  };

  const handleDeleteNote = (noteId) => {
    setState((prev) => ({
      ...prev,
      progressNotes: (prev.progressNotes || []).filter((n) => n.id !== noteId),
    }));
  };

  const handleClearNotes = () => {
    setState((prev) => ({ ...prev, progressNotes: [] }));
  };

  const handleSaveDraft = (draft) => {
    setState((prev) => {
      const rest = (prev.adminDrafts || []).filter((d) => d.id !== draft.id);
      return { ...prev, adminDrafts: [draft, ...rest].slice(0, 20) };
    });
  };

  const handleRemoveDraft = (draftId) => {
    setState((prev) => ({
      ...prev,
      adminDrafts: (prev.adminDrafts || []).filter((d) => d.id !== draftId),
    }));
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_IDS.length - 1;
    else return;

    event.preventDefault();
    const nextId = TAB_IDS[nextIdx];
    setActiveTab(nextId);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleRetry = () => {
    setLoadError('');
    setIsLoading(false);
  };

  return (
    <div className="lan-shell">
      <a href="#lan-main" className="lan-skip-link">
        {copy.skipToMain}
      </a>
      <div className="lan-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText="Not a Government Portal"
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: GUIDE_META.shortTitle },
          ]}
        >
          <div className="lan-header-controls">
            <div className="lan-inline-control">
              <label htmlFor="lan-lang-select">{copy.languageLabel}</label>
              <select
                id="lan-lang-select"
                value={state.language}
                onChange={(e) => updateState({ language: e.target.value })}
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>
          </div>
        </StandardPageHeader>

        <div className="lan-banner lan-banner--safeguard" role="note">
          <strong>Independent Informational Guide — Not Affiliated With Any Government Authority:</strong>{' '}
          {GUIDE_META.scopeNotice}
        </div>

        <div className="lan-banner lan-banner--emergency" role="note">
          <strong>Safety First:</strong> {GUIDE_META.emergencyNotice} {GUIDE_META.helplineReference}
        </div>

        {isOffline && (
          <div className="lan-banner lan-banner--warning" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        <div className="lan-consent-bar">
          <label htmlFor="lan-consent-checkbox">
            <input
              id="lan-consent-checkbox"
              type="checkbox"
              checked={Boolean(state.storageConsent)}
              onChange={(e) => handleToggleConsent(e.target.checked)}
            />
            <span>
              Allow local browser storage for preferences, checklist, redacted notes, and admin
              drafts (zero data leaves this device).
            </span>
          </label>
          <button
            type="button"
            className="lan-btn lan-btn--secondary"
            onClick={handleClearAllData}
          >
            Clear All Local Data
          </button>
        </div>

        {storageNotice && (
          <div className="lan-banner lan-banner--success" role="status" aria-live="polite">
            {storageNotice}
          </div>
        )}

        <main id="lan-main">
          {isLoading ? (
            <LoadingState
              title="Loading legal aid guide"
              message="Preparing official source metadata and jurisdiction rules..."
            />
          ) : loadError ? (
            <ErrorState
              title="Unable to initialize navigator"
              message={loadError}
              onRetry={handleRetry}
              retryLabel="Retry Loading"
            />
          ) : (
            <>
              <div
                className="lan-tablist"
                role="tablist"
                aria-label="Legal aid navigator workflow steps"
              >
                {copy.tabs.map((tab, idx) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`lan-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`lan-panel-${tab.id}`}
                      tabIndex={selected ? 0 : -1}
                      className={`lan-tab${selected ? ' lan-tab--active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div
                id={`lan-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`lan-tab-${activeTab}`}
              >
                {activeTab === 'route' && (
                  <EligibilityRoutePanel state={state} onUpdate={updateState} />
                )}
                {activeTab === 'directory' && <DirectoryPanel state={state} />}
                {activeTab === 'documents' && (
                  <DocumentsAndFeesPanel state={state} onToggleDoc={handleToggleDoc} />
                )}
                {activeTab === 'progress' && (
                  <ProgressTrackerPanel
                    state={state}
                    onAddNote={handleAddNote}
                    onDeleteNote={handleDeleteNote}
                    onClearNotes={handleClearNotes}
                  />
                )}
                {activeTab === 'followup' && <FollowUpAndGlossaryPanel />}
                {activeTab === 'admin' && (
                  <AdminMaintenancePanel
                    drafts={state.adminDrafts}
                    onSaveDraft={handleSaveDraft}
                    onRemoveDraft={handleRemoveDraft}
                  />
                )}
                {activeTab === 'report' && <ReportIssuePanel />}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
