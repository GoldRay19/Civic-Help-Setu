/**
 * @file PublicHostelSafetyComplaintEscalationGuide.jsx
 * @description Main accessible, responsive, offline-ready, privacy-first
 * workflow component for Public Hostel Safety, Maintenance and Student
 * Complaint Escalation (#6942).
 *
 * Independent information and navigation aid only — NOT a government service,
 * legal determination, emergency dispatch system, or guarantee of outcome.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { resolveGuidancePlan, buildRedactedExport } from './engine.js';
import { saveGuideState, loadGuideState, clearGuideState } from './storage.js';
import { getCopy } from './translations.js';
import {
  TriagePanel,
  AuthorityPanel,
  DocumentsPanel,
  ProcessStatusPanel,
  EscalationPanel,
  SourcesPanel,
  CorrectionPanel,
} from './GuidePanels.jsx';
import './workspace.css';

const TAB_IDS = [
  'triage',
  'authority',
  'documents',
  'process',
  'escalation',
  'sources',
  'correction',
];

const DEFAULT_STATE = {
  stateId: 'maharashtra',
  tierId: 'local_body',
  hostelTypeId: 'university_public_hostel',
  areaType: 'urban',
  issueCategoryId: 'building_water_sanitation',
  residentCategory: 'adult_student',
  currentStatusCode: 'not_started',
  isImmediateDanger: false,
  isRetaliationRisk: false,
  prefersAnonymousRoute: false,
  hasWrittenComplaintCopy: false,
  hasSafetyEvidenceLog: false,
  affectedMultipleResidents: false,
  incidentDate: '',
  complaintFiledDate: '',
  daysSinceComplaint: '',
  checkedDocIds: [],
  completedStageIds: [],
  notes: '',
};

function triggerDownload(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PublicHostelSafetyComplaintEscalationGuide({
  initialViewState = 'ready',
  initialError = '',
  initialOnline = undefined,
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('triage');
  const [viewState, setViewState] = useState(initialViewState);
  const [errorMsg, setErrorMsg] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);
  const [consentToStore, setConsentToStore] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [formState, setFormState] = useState(DEFAULT_STATE);
  const [isOnline, setIsOnline] = useState(() => {
    if (typeof initialOnline === 'boolean') return initialOnline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  });

  const tabRefs = useRef([]);
  const copy = getCopy(lang);

  // Listen to browser online/offline transitions
  useEffect(() => {
    if (typeof window === 'undefined' || typeof initialOnline === 'boolean') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOnline]);

  // Restore previously consented local snapshot once on mount (never writes automatically)
  useEffect(() => {
    const loaded = loadGuideState();
    if (loaded.found && loaded.data) {
      setFormState((prev) => ({ ...prev, ...loaded.data }));
      setConsentToStore(true);
      setStorageNotice(
        loaded.backend === 'localStorage'
          ? copy.storageSavedNotice
          : copy.storageMemoryNotice
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const plan = useMemo(() => resolveGuidancePlan(formState), [formState]);

  const handleStateChange = (patch) => {
    setFormState((prev) => {
      const next = { ...prev, ...patch };
      if (consentToStore) {
        const res = saveGuideState(next, { consent: true });
        setStorageNotice(
          res.backend === 'localStorage'
            ? copy.storageSavedNotice
            : copy.storageMemoryNotice
        );
      }
      return next;
    });
  };

  const handleConsentToggle = (checked) => {
    setConsentToStore(checked);
    if (checked) {
      const res = saveGuideState(formState, { consent: true });
      setStorageNotice(
        res.backend === 'localStorage'
          ? copy.storageSavedNotice
          : copy.storageMemoryNotice
      );
    } else {
      clearGuideState();
      setStorageNotice(copy.storageClearedNotice);
    }
  };

  const handleClearData = () => {
    clearGuideState();
    setConsentToStore(false);
    setFormState(DEFAULT_STATE);
    setStorageNotice(copy.storageClearedNotice);
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setErrorMsg('');
    setViewState('ready');
  };

  const handleExport = (format) => {
    const exported = buildRedactedExport(plan, format);
    triggerDownload(exported.content, exported.filename, exported.mimeType);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TAB_IDS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  const currentTabIndex = TAB_IDS.indexOf(activeTab);

  return (
    <div className="phsc-shell">
      <a href="#phsc-main-panel" className="phsc-skip-link">
        {copy.skipLink}
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badgeText}
        badgeType="accent"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Hostel Safety & Complaint Escalation' },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
      />

      <div className="phsc-banner phsc-banner--scope" role="note">
        <strong>{copy.nonGovBannerTitle}</strong>
        {copy.nonGovBannerBody}
      </div>

      <div className="phsc-banner phsc-banner--emergency" role="note">
        <strong>{copy.emergencyBannerTitle}</strong>
        {copy.emergencyBannerBody}
      </div>

      {!isOnline && (
        <div className="phsc-banner phsc-banner--offline" role="status" aria-live="polite">
          <strong>Offline Mode</strong>
          {copy.offlineNotice}
        </div>
      )}

      <div className="phsc-toolbar" aria-label="Guide controls and privacy preferences">
        <div className="phsc-toolbar-group">
          <span
            className={`phsc-status-pill ${
              isOnline ? 'phsc-status-pill--online' : 'phsc-status-pill--offline'
            }`}
            aria-live="polite"
          >
            {isOnline ? copy.onlineStatus : copy.offlineStatus}
          </span>
          <label className="phsc-consent-label">
            <input
              type="checkbox"
              checked={consentToStore}
              onChange={(e) => handleConsentToggle(e.target.checked)}
            />
            <span>{copy.consentLabel}</span>
          </label>
        </div>

        <div className="phsc-toolbar-group">
          <button
            type="button"
            className="phsc-btn phsc-btn--secondary"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {copy.langToggleLabel}
          </button>
          <button
            type="button"
            className="phsc-btn phsc-btn--secondary"
            onClick={() => handleExport('txt')}
          >
            {copy.exportTxtBtn}
          </button>
          <button
            type="button"
            className="phsc-btn phsc-btn--secondary"
            onClick={() => handleExport('json')}
          >
            {copy.exportJsonBtn}
          </button>
          <button
            type="button"
            className="phsc-btn phsc-btn--danger"
            onClick={handleClearData}
          >
            {consentToStore ? copy.withdrawConsentBtn : copy.clearDataBtn}
          </button>
        </div>
      </div>

      {storageNotice && (
        <p className="phsc-storage-notice" role="status" aria-live="polite">
          {storageNotice}
        </p>
      )}

      <AsyncStateContainer
        status={viewState}
        loadingProps={{
          title: 'Loading hostel safety guide',
          message: 'Preparing local jurisdiction pathways and verified source snapshots...',
        }}
        emptyProps={{
          title: 'No hostel guidance selected',
          message: 'Reset to default filters to explore central, state, district, and local-body pathways.',
          actionLabel: copy.emptyResetBtn,
          onAction: () => {
            setFormState(DEFAULT_STATE);
            setViewState('ready');
          },
        }}
        errorProps={{
          title: 'Unable to load guide snapshot',
          message: errorMsg || 'Local guide data could not be initialized.',
          retryLabel: copy.retryBtn,
          retryCount,
          onRetry: handleRetry,
        }}
      >
        <div
          className="phsc-tablist"
          role="tablist"
          aria-label="Hostel safety and complaint escalation sections"
        >
          {TAB_IDS.map((tabId, index) => (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`phsc-tab-${tabId}`}
              type="button"
              role="tab"
              className="phsc-tab"
              aria-selected={activeTab === tabId}
              aria-controls="phsc-main-panel"
              tabIndex={activeTab === tabId ? 0 : -1}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[tabId]}
            </button>
          ))}
        </div>

        <main
          id="phsc-main-panel"
          role="tabpanel"
          aria-labelledby={`phsc-tab-${activeTab}`}
          className="phsc-panel"
          tabIndex={-1}
        >
          {activeTab === 'triage' && (
            <TriagePanel state={formState} onChange={handleStateChange} plan={plan} />
          )}
          {activeTab === 'authority' && <AuthorityPanel plan={plan} />}
          {activeTab === 'documents' && (
            <DocumentsPanel state={formState} onChange={handleStateChange} plan={plan} />
          )}
          {activeTab === 'process' && (
            <ProcessStatusPanel state={formState} onChange={handleStateChange} plan={plan} />
          )}
          {activeTab === 'escalation' && <EscalationPanel plan={plan} />}
          {activeTab === 'sources' && <SourcesPanel plan={plan} />}
          {activeTab === 'correction' && <CorrectionPanel plan={plan} />}

          <nav className="phsc-step-nav" aria-label="Step navigation">
            <button
              type="button"
              className="phsc-btn phsc-btn--secondary"
              disabled={currentTabIndex <= 0}
              onClick={() => setActiveTab(TAB_IDS[Math.max(0, currentTabIndex - 1)])}
            >
              Previous Step
            </button>
            <button
              type="button"
              className="phsc-btn"
              disabled={currentTabIndex >= TAB_IDS.length - 1}
              onClick={() =>
                setActiveTab(TAB_IDS[Math.min(TAB_IDS.length - 1, currentTabIndex + 1)])
              }
            >
              Next Step
            </button>
          </nav>
        </main>
      </AsyncStateContainer>

      <p className="phsc-privacy-foot">{copy.privacyPromise}</p>
    </div>
  );
}
