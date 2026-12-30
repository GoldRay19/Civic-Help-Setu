/**
 * @file MunicipalBuildingSafetyReferralWorkflow.jsx
 * @description Accessible, responsive, jurisdiction-aware civic workflow for
 * Municipal Building Safety Complaint and Structural Risk Referral (#6927).
 */

import { useEffect, useMemo, useState } from 'react';
import { buildJurisdictionPlan } from './engine.js';
import { sanitizeTrackerEntry } from './privacy.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { getUiCopy } from './translations.js';
import {
  DocumentsChecklistPanel,
  GuidedReferralPanel,
  OfficialSourcesPanel,
  StagesAndStatusesPanel,
  TrackerAndFeedbackPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_ORDER = ['planner', 'documents', 'stages', 'sources', 'tracker'];

const FIELD_LABELS = Object.freeze({
  riskScenario: 'Observed Risk / Issue Type',
  stateCode: 'State / UT',
  localBodyType: 'Local Body / Planning Area',
  buildingType: 'Building / Occupancy Type',
  buildingAge: 'Approximate Building Age',
  complainantRole: 'Role / Privacy Sensitivity',
  noticeStatus: 'Notice / Structural Report Status',
});

export default function MunicipalBuildingSafetyReferralWorkflow({
  initialLanguage = 'en',
  initialTab = 'planner',
  initialStateCode = 'MH',
  simulateLoading = false,
  simulateLoadError = false,
  simulateOffline = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [activeTab, setActiveTab] = useState(
    TAB_ORDER.includes(initialTab) ? initialTab : 'planner',
  );
  const [compactView, setCompactView] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(simulateLoading));
  const [hasError, setHasError] = useState(Boolean(simulateLoadError));
  const [browserOffline, setBrowserOffline] = useState(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [answers, setAnswers] = useState({
    riskScenario: 'severe_distress',
    stateCode: initialStateCode,
    localBodyType: 'municipal_corporation',
    buildingType: 'residential_society',
    buildingAge: 'years_15_to_30',
    complainantRole: 'resident_tenant',
    noticeStatus: 'none_filed',
  });

  const [workspaceInit] = useState(() => loadWorkspaceState());
  const [workspaceState, setWorkspaceState] = useState(workspaceInit.state);
  const [storageMode, setStorageMode] = useState(workspaceInit.mode);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const copy = getUiCopy(language);
  const isOffline = Boolean(simulateOffline || browserOffline);

  const plan = useMemo(
    () => buildJurisdictionPlan(answers, referenceDate),
    [answers, referenceDate],
  );

  function persistNextState(next) {
    const saved = saveWorkspaceState(next);
    setWorkspaceState(saved.state);
    setStorageMode(saved.mode);
    return saved;
  }

  function handleAnswerChange(field, value) {
    setAnswers((prev) => ({ ...prev, [field]: value }));
    const fieldLabel = FIELD_LABELS[field] || field;
    setAnnouncement(`Updated ${fieldLabel}. Jurisdiction guidance refreshed.`);
  }

  function handleToggleDoc(docId) {
    const exists = workspaceState.checkedDocs.includes(docId);
    const nextDocs = exists
      ? workspaceState.checkedDocs.filter((id) => id !== docId)
      : [...workspaceState.checkedDocs, docId];
    persistNextState({ ...workspaceState, checkedDocs: nextDocs });
    setAnnouncement(exists ? 'Checklist item unchecked.' : 'Checklist item marked ready.');
  }

  function handleResetDocs() {
    persistNextState({ ...workspaceState, checkedDocs: [] });
    setAnnouncement('Checklist ticks reset.');
  }

  function handleAddTrackerEntry(rawEntry) {
    const result = sanitizeTrackerEntry(rawEntry);
    if (!result.entry) {
      return result;
    }
    const nextEntries = [result.entry, ...workspaceState.trackerEntries].slice(0, 30);
    const saved = persistNextState({ ...workspaceState, trackerEntries: nextEntries });
    setAnnouncement(
      saved.mode === 'memory'
        ? 'Tracker note saved for this session only (memory fallback). Nothing was uploaded.'
        : 'Local tracker note saved. Nothing was uploaded.',
    );
    return { ...result, storageMode: saved.mode };
  }

  function handleRemoveTrackerEntry(id) {
    const nextEntries = workspaceState.trackerEntries.filter((item) => item.id !== id);
    persistNextState({ ...workspaceState, trackerEntries: nextEntries });
    setAnnouncement('Local tracker note removed.');
  }

  function handleClearAllData() {
    const cleared = clearWorkspaceState();
    setWorkspaceState(cleared.state);
    setStorageMode(cleared.mode);
    setAnnouncement(copy.clearDataDone);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TAB_ORDER[nextIndex];
      setActiveTab(targetTab);
      const nextBtn = document.getElementById(`mbsr-tab-${targetTab}`);
      if (nextBtn) nextBtn.focus();
    }
  }

  function handleRetry() {
    setIsLoading(false);
    setHasError(false);
    setAnnouncement('Reloaded local building safety ruleset.');
  }

  return (
    <div
      className={`mbsr-workspace${compactView ? ' mbsr-compact' : ''}`}
      lang={language}
    >
      <a href="#mbsr-main-content" className="mbsr-skip-link">
        {copy.skipLink}
      </a>

      <header className="mbsr-header">
        <div>
          <h1>{copy.title}</h1>
          <p className="mbsr-subtitle">{copy.subtitle}</p>
        </div>

        <div className="mbsr-toolbar">
          <label htmlFor="mbsr-lang-select" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
            {copy.langLabel}:
          </label>
          <select
            id="mbsr-lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value === 'hi' ? 'hi' : 'en')}
            className="mbsr-btn"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>

          <button
            type="button"
            className="mbsr-btn"
            aria-pressed={compactView}
            onClick={() => setCompactView((prev) => !prev)}
          >
            {copy.compactToggle}
          </button>

          <span className="mbsr-badge">
            {storageMode === 'localStorage' ? copy.storageLabelLocal : copy.storageLabelMemory}
          </span>
        </div>
      </header>

      <div className="mbsr-banner" role="note">
        <strong>Scope Boundary:</strong> {copy.nonGovBanner}
      </div>

      <div className="mbsr-banner mbsr-banner-critical" role="note">
        <strong>Emergency Notice (112):</strong> {copy.emergencyNote}
      </div>

      {isOffline && (
        <div className="mbsr-banner mbsr-banner-warning" role="status">
          <strong>Offline:</strong> {copy.offlineBanner}
        </div>
      )}

      <div className="mbsr-muted" aria-live="polite" style={{ minHeight: '1.25rem' }}>
        {announcement}
      </div>

      <main id="mbsr-main-content" tabIndex={-1}>
        {isLoading ? (
          <section className="mbsr-card" aria-busy="true" role="status">
            <h2>{copy.loadingTitle}</h2>
            <p className="mbsr-muted">{copy.loadingBody}</p>
          </section>
        ) : hasError ? (
          <section className="mbsr-card" role="alert">
            <h2>{copy.errorTitle}</h2>
            <p>{copy.errorBody}</p>
            <button type="button" className="mbsr-btn mbsr-btn-primary" onClick={handleRetry}>
              {copy.retryButton}
            </button>
          </section>
        ) : (
          <>
            <div role="tablist" aria-label="Building safety workflow sections" className="mbsr-tablist">
              {TAB_ORDER.map((tabId, idx) => {
                const selected = activeTab === tabId;
                return (
                  <button
                    key={tabId}
                    id={`mbsr-tab-${tabId}`}
                    type="button"
                    role="tab"
                    className="mbsr-tab"
                    aria-selected={selected}
                    aria-controls={`mbsr-tabpanel-${tabId}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveTab(tabId)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {copy.tabs[tabId]}
                  </button>
                );
              })}
            </div>

            <div
              id={`mbsr-tabpanel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`mbsr-tab-${activeTab}`}
            >
              {activeTab === 'planner' && (
                <GuidedReferralPanel
                  plan={plan}
                  answers={answers}
                  onAnswerChange={handleAnswerChange}
                  onJumpToTab={setActiveTab}
                />
              )}
              {activeTab === 'documents' && (
                <DocumentsChecklistPanel
                  plan={plan}
                  checkedDocs={workspaceState.checkedDocs}
                  onToggleDoc={handleToggleDoc}
                  onResetDocs={handleResetDocs}
                />
              )}
              {activeTab === 'stages' && <StagesAndStatusesPanel plan={plan} />}
              {activeTab === 'sources' && <OfficialSourcesPanel plan={plan} />}
              {activeTab === 'tracker' && (
                <TrackerAndFeedbackPanel
                  plan={plan}
                  workspaceState={workspaceState}
                  onAddTrackerEntry={handleAddTrackerEntry}
                  onRemoveTrackerEntry={handleRemoveTrackerEntry}
                  onClearAllData={handleClearAllData}
                  storageMode={storageMode}
                />
              )}
            </div>
          </>
        )}
      </main>

      <footer className="mbsr-footer">
        <p style={{ margin: 0 }}>{copy.footerScope}</p>
      </footer>
    </div>
  );
}
