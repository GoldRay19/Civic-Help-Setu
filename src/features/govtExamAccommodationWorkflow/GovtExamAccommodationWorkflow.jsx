/**
 * @file GovtExamAccommodationWorkflow.jsx
 * @description Main accessible, responsive workspace for Government Recruitment Exam
 * Accessibility Accommodation Workflow (Issue #7499).
 */

import { useEffect, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  applyStageTransition,
  buildSafeCsvExport,
  buildSafeExportPayload,
  createAccommodationCase,
  createRollbackDraft,
  flagAmbiguity,
  resolveAmbiguity,
} from './engine.js';
import { DEFAULT_REFERENCE_DATE, USER_ROLES } from './schema.js';
import {
  clearWorkflowState,
  loadWorkflowState,
  saveWorkflowState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  IntakeDraftPanel,
  ProvenanceAndConfigPanel,
  ReviewAndAmbiguityPanel,
  VersionHistoryAndAuthorityPanel,
  WorkflowQueuePanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['queue', 'review', 'provenance', 'history', 'intake'];

function triggerBrowserDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}

export default function GovtExamAccommodationWorkflow({
  initialTab = 'queue',
  initialLanguage = 'en',
  initialRole = 'policy_source_verifier',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'queue',
  );
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [actorRole, setActorRole] = useState(
    USER_ROLES.some((r) => r.id === initialRole) ? initialRole : 'policy_source_verifier',
  );
  const [compactPrint, setCompactPrint] = useState(false);

  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState = simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [persisted, setPersisted] = useState(() => loadWorkflowState());
  const [selectedCaseId, setSelectedCaseId] = useState(
    () => loadWorkflowState().cases[0]?.id || '',
  );
  const [storageMode, setStorageMode] = useState(() =>
    typeof window !== 'undefined' && window.localStorage ? 'localStorage' : 'memory',
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const persistNext = (nextState, announcement = '') => {
    const res = saveWorkflowState(nextState);
    setPersisted(res.state);
    setStorageMode(res.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const selectedCase =
    persisted.cases.find((item) => item.id === selectedCaseId) ||
    persisted.cases[0] ||
    null;

  const handleTransition = (caseId, targetStageId, note) => {
    const current = persisted.cases.find((c) => c.id === caseId);
    const result = applyStageTransition(
      current,
      targetStageId,
      actorRole,
      note,
      referenceDate,
      persisted.configOverrides,
    );
    if (!result.ok) return result;
    const nextCases = persisted.cases.map((c) => (c.id === caseId ? result.record : c));
    persistNext(
      { ...persisted, cases: nextCases },
      `Updated ${result.record.maskedCaseRef} stage to ${targetStageId}.`,
    );
    return result;
  };

  const handleFlagAmbiguity = (caseId, payload) => {
    const current = persisted.cases.find((c) => c.id === caseId);
    const result = flagAmbiguity(current, payload, actorRole, referenceDate);
    if (!result.ok) return result;
    const nextCases = persisted.cases.map((c) => (c.id === caseId ? result.record : c));
    persistNext(
      { ...persisted, cases: nextCases },
      `Flagged ambiguity on ${result.record.maskedCaseRef}.`,
    );
    return result;
  };

  const handleResolveAmbiguity = (caseId, ambiguityId, payload) => {
    const current = persisted.cases.find((c) => c.id === caseId);
    const result = resolveAmbiguity(current, ambiguityId, payload, actorRole, referenceDate);
    if (!result.ok) return result;
    const nextCases = persisted.cases.map((c) => (c.id === caseId ? result.record : c));
    persistNext(
      { ...persisted, cases: nextCases },
      `Updated ambiguity status on ${result.record.maskedCaseRef}.`,
    );
    return result;
  };

  const handleRollbackDraft = (caseId, targetVersion) => {
    const current = persisted.cases.find((c) => c.id === caseId);
    const result = createRollbackDraft(current, targetVersion, actorRole, referenceDate);
    if (!result.ok) return result;
    const nextCases = persisted.cases.map((c) => (c.id === caseId ? result.record : c));
    persistNext(
      { ...persisted, cases: nextCases },
      `Created rollback draft from v${targetVersion} for ${result.record.maskedCaseRef}.`,
    );
    return result;
  };

  const handleCreateDraft = (input) => {
    const result = createAccommodationCase(input, actorRole, referenceDate);
    if (!result.ok) return result;
    persistNext(
      { ...persisted, cases: [result.record, ...persisted.cases] },
      `Saved new local draft ${result.record.maskedCaseRef}.`,
    );
    setSelectedCaseId(result.record.id);
    return result;
  };

  const handleSaveOverride = (jurisdictionId, payload) => {
    persistNext(
      {
        ...persisted,
        configOverrides: {
          ...persisted.configOverrides,
          [jurisdictionId]: payload,
        },
      },
      `Saved local configuration override for ${jurisdictionId}.`,
    );
  };

  const handleResetOverride = (jurisdictionId) => {
    const nextOverrides = { ...persisted.configOverrides };
    delete nextOverrides[jurisdictionId];
    persistNext(
      { ...persisted, configOverrides: nextOverrides },
      `Reset configuration override for ${jurisdictionId}.`,
    );
  };

  const handleExportJson = () => {
    const payload = buildSafeExportPayload(
      persisted.cases,
      persisted.configOverrides,
      referenceDate,
    );
    triggerBrowserDownload(
      'exam-accommodation-workflow-safe.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    setLiveAnnouncement('Exported privacy-safe JSON preparation pack.');
  };

  const handleExportCsv = () => {
    const csv = buildSafeCsvExport(
      persisted.cases,
      referenceDate,
      persisted.configOverrides,
    );
    triggerBrowserDownload(
      'exam-accommodation-workflow-safe.csv',
      csv,
      'text/csv;charset=utf-8',
    );
    setLiveAnnouncement('Exported formula-safe CSV preparation register.');
  };

  const handleResetAll = () => {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (!window.confirm(copy.resetConfirm)) return;
    }
    const fresh = clearWorkflowState();
    setPersisted(fresh);
    setSelectedCaseId(fresh.cases[0]?.id || '');
    setLiveAnnouncement('Restored illustrative sample cases and cleared local overrides.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  return (
    <div
      className={`gea-workspace${compactPrint ? ' gea-workspace--compact-print' : ''}`}
      data-testid="govt-exam-accommodation-workflow"
    >
      <a href="#gea-main-content" className="gea-skip-link">
        {copy.skipLink}
      </a>

      <div className="gea-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Exam Accommodation Workflow' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="gea-toolbar" role="region" aria-label="Workspace controls">
            <div className="gea-lang-switch" role="group" aria-label="Language">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`gea-chip${language === lang.code ? ' gea-chip--active' : ''}`}
                  aria-pressed={language === lang.code}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <label className="gea-role-picker" htmlFor="gea-role-select">
              <span>{copy.roleLabel}</span>
              <select
                id="gea-role-select"
                value={actorRole}
                onChange={(e) => {
                  setActorRole(e.target.value);
                  setLiveAnnouncement(`Switched simulated perspective to ${e.target.value}.`);
                }}
              >
                {USER_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={`gea-chip${compactPrint ? ' gea-chip--active' : ''}`}
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {copy.compactPrint}
            </button>
            <button type="button" className="gea-chip" onClick={handleExportJson}>
              {copy.exportJson}
            </button>
            <button type="button" className="gea-chip" onClick={handleExportCsv}>
              {copy.exportCsv}
            </button>
            <button type="button" className="gea-chip" onClick={handleResetAll}>
              {copy.resetLocal}
            </button>
          </div>
        </StandardPageHeader>

        <div className="gea-notice-grid">
          <div className="gea-alert gea-alert--warn" role="note">
            <strong>{copy.informationalBannerTitle}</strong>
            <p>{copy.informationalBannerBody}</p>
          </div>
          <div className="gea-alert gea-alert--info" role="note">
            <strong>{copy.privacyBannerTitle}</strong>
            <p>
              {copy.privacyBannerBody} (Storage mode: <strong>{storageMode}</strong>)
            </p>
          </div>
        </div>

        {isOffline && (
          <div className="gea-alert gea-alert--danger" role="status">
            {copy.offlineBanner}
          </div>
        )}

        <div className="gea-visually-hidden" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        {effectiveLoadState === 'loading' && (
          <LoadingState
            title="Loading workflow workspace"
            message="Preparing jurisdiction rule packs and official source dates..."
          />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title="Unable to initialize workflow data"
            message="A simulated load failure occurred. Retry to load the local workspace."
            retryCount={retryCount}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setLoadState('ready');
            }}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <main id="gea-main-content">
            <div className="gea-tablist" role="tablist" aria-label="Workflow sections">
              {TAB_KEYS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`gea-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  aria-controls={`gea-tabpanel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  className={`gea-tab${activeTab === key ? ' gea-tab--active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              id="gea-tabpanel-queue"
              role="tabpanel"
              aria-labelledby="gea-tab-queue"
              hidden={activeTab !== 'queue'}
            >
              {activeTab === 'queue' && (
                <WorkflowQueuePanel
                  cases={persisted.cases}
                  selectedCaseId={selectedCase?.id || ''}
                  onSelectCase={setSelectedCaseId}
                  onOpenReview={() => setActiveTab('review')}
                  referenceDate={referenceDate}
                  configOverrides={persisted.configOverrides}
                />
              )}
            </div>

            <div
              id="gea-tabpanel-review"
              role="tabpanel"
              aria-labelledby="gea-tab-review"
              hidden={activeTab !== 'review'}
            >
              {activeTab === 'review' && (
                <ReviewAndAmbiguityPanel
                  selectedCase={selectedCase}
                  actorRole={actorRole}
                  referenceDate={referenceDate}
                  configOverrides={persisted.configOverrides}
                  onTransition={handleTransition}
                  onFlagAmbiguity={handleFlagAmbiguity}
                  onResolveAmbiguity={handleResolveAmbiguity}
                />
              )}
            </div>

            <div
              id="gea-tabpanel-provenance"
              role="tabpanel"
              aria-labelledby="gea-tab-provenance"
              hidden={activeTab !== 'provenance'}
            >
              {activeTab === 'provenance' && (
                <ProvenanceAndConfigPanel
                  actorRole={actorRole}
                  referenceDate={referenceDate}
                  configOverrides={persisted.configOverrides}
                  onSaveOverride={handleSaveOverride}
                  onResetOverride={handleResetOverride}
                />
              )}
            </div>

            <div
              id="gea-tabpanel-history"
              role="tabpanel"
              aria-labelledby="gea-tab-history"
              hidden={activeTab !== 'history'}
            >
              {activeTab === 'history' && (
                <VersionHistoryAndAuthorityPanel
                  selectedCase={selectedCase}
                  onRollbackDraft={handleRollbackDraft}
                />
              )}
            </div>

            <div
              id="gea-tabpanel-intake"
              role="tabpanel"
              aria-labelledby="gea-tab-intake"
              hidden={activeTab !== 'intake'}
            >
              {activeTab === 'intake' && (
                <IntakeDraftPanel
                  actorRole={actorRole}
                  onCreateDraft={handleCreateDraft}
                />
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
