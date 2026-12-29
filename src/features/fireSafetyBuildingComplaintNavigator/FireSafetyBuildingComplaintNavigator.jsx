/**
 * Fire Safety Certificate Verification and Building Complaint Navigator (#7324)
 *
 * Auto-discovered route:
 *   /learn/fire-safety-certificate-verification-building-complaint-navigator
 *
 * Reuses StandardPageHeader and AsyncStatePanel. Operates completely locally
 * with zero backend/API requests, zero file uploads, consent-gated storage,
 * and emergency-first guidance.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Download, Trash2, WifiOff, ShieldCheck } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_REFERENCE_DATE, EMERGENCY_SYMPTOMS } from './catalog.js';
import {
  buildEvidenceChecklist,
  buildExportSummary,
  evaluateEmergencyTriage,
  resolveApplicabilityAndPathway,
} from './engine.js';
import {
  ApplicabilityAndRoutingPanel,
  EmergencyBanner,
  EvidenceChecklistPanel,
  GlossaryPanel,
  HazardReportPanel,
  RenewalInspectionPanel,
  SourcesRegistryPanel,
  SourceUpdatePanel,
} from './NavigatorPanels.jsx';
import { loadDraft, purgeDraft, saveDraft } from './storage.js';
import { getTranslations } from './translations.js';
import './workspace.css';

const TAB_IDS = ['navigate', 'renewal', 'checklist', 'report', 'sources', 'update', 'glossary'];

const DEFAULT_WORKFLOW_STATE = {
  jurisdictionId: 'delhi_nct',
  goalId: 'verify_certificate',
  occupancyId: 'residential',
  heightBandId: 'high_rise',
  roleId: 'resident_tenant',
  recordStatusId: 'not_checked',
  checkedIds: [],
  observationForm: {
    buildingLabel: '',
    hazardCategoryId: 'blocked_exits',
    observedDate: '',
    observationText: '',
  },
};

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function FireSafetyBuildingComplaintNavigator({
  initialState = null,
  referenceDate = CATALOG_REFERENCE_DATE,
  storageAdapter,
}) {
  const [lang, setLang] = useState('en');
  const t = getTranslations(lang);

  const [activeTab, setActiveTab] = useState('navigate');
  const [viewMode, setViewMode] = useState('ready'); // ready | loading | empty | error
  const [retryCount, setRetryCount] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [emergencySymptoms, setEmergencySymptoms] = useState([]);

  const [consentGiven, setConsentGiven] = useState(false);
  const [savedObservation, setSavedObservation] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const [workflow, setWorkflow] = useState(() => {
    const stored = loadDraft({ storageAdapter });
    if (initialState) return { ...DEFAULT_WORKFLOW_STATE, ...initialState };
    if (stored) {
      return {
        ...DEFAULT_WORKFLOW_STATE,
        ...stored,
        observationForm: {
          ...DEFAULT_WORKFLOW_STATE.observationForm,
          ...(stored.observationForm || {}),
        },
      };
    }
    return DEFAULT_WORKFLOW_STATE;
  });

  const tabRefs = useRef([]);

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

  useEffect(() => {
    if (!consentGiven) return;
    saveDraft(workflow, { consentGiven: true, storageAdapter });
  }, [workflow, consentGiven, storageAdapter]);

  const triage = useMemo(
    () => evaluateEmergencyTriage(emergencySymptoms),
    [emergencySymptoms],
  );

  const resolution = useMemo(
    () => resolveApplicabilityAndPathway(workflow, referenceDate),
    [workflow, referenceDate],
  );

  const checklist = useMemo(
    () =>
      buildEvidenceChecklist({
        goalId: workflow.goalId,
        checkedIds: workflow.checkedIds,
      }),
    [workflow.goalId, workflow.checkedIds],
  );

  const announce = useCallback((msg) => {
    setAnnouncement('');
    setTimeout(() => setAnnouncement(msg), 20);
  }, []);

  const handleWorkflowChange = (field, value) => {
    setWorkflow((prev) => ({ ...prev, [field]: value }));
    if (field === 'jurisdictionId') {
      announce('Jurisdiction updated. Guidance and source provenance refreshed.');
    }
  };

  const handleToggleChecklist = (itemId) => {
    setWorkflow((prev) => {
      const exists = prev.checkedIds.includes(itemId);
      const next = exists
        ? prev.checkedIds.filter((id) => id !== itemId)
        : [...prev.checkedIds, itemId];
      return { ...prev, checkedIds: next };
    });
  };

  const handleUpdateObservationForm = (field, value) => {
    setWorkflow((prev) => ({
      ...prev,
      observationForm: { ...prev.observationForm, [field]: value },
    }));
  };

  const handleToggleEmergencySymptom = (id) => {
    setEmergencySymptoms((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleConsentToggle = (checked) => {
    setConsentGiven(checked);
    if (checked) {
      const saved = saveDraft(workflow, { consentGiven: true, storageAdapter });
      setStatusMessage(
        saved.usedPersistentStorage
          ? 'Draft saving enabled locally (auto-redacted).'
          : 'Storage unavailable; using temporary in-memory draft only.',
      );
      announce('Local draft saving enabled.');
    } else {
      purgeDraft({ storageAdapter });
      setStatusMessage('Consent withdrawn. Any locally saved draft has been removed.');
      announce('Consent withdrawn and local draft purged.');
    }
  };

  const handlePurge = () => {
    setConsentGiven(false);
    purgeDraft({ storageAdapter });
    setSavedObservation(null);
    setWorkflow(DEFAULT_WORKFLOW_STATE);
    setStatusMessage('Saved draft cleared and form reset.');
    announce('Saved draft cleared.');
  };

  const handleExport = (format) => {
    const content = buildExportSummary(
      { resolution, checklist, observationDraft: savedObservation },
      format,
    );
    const mime = format === 'json' ? 'application/json' : 'text/plain;charset=utf-8';
    downloadTextFile(`fire-safety-navigator-summary.${format}`, content, mime);
    setStatusMessage(`Exported redacted summary (.${format}).`);
    announce(`Redacted summary exported as ${format.toUpperCase()}.`);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetId = TAB_IDS[nextIndex];
      setActiveTab(targetId);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setViewMode('ready');
    setStatusMessage('Returned to ready navigator state.');
  };

  return (
    <div className="fsbn-shell">
      <a href="#fsbn-main" className="fsbn-skip-link">
        {t.skipLink}
      </a>

      <div className="fsbn-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={t.eyebrow}
        eyebrowIcon={<Flame size={16} />}
        badgeText={t.badge}
        badgeType="warning"
        title={t.title}
        subtitle={t.subtitle}
        align="left"
        maxWidth="840px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Fire Safety Navigator' },
        ]}
      >
        <div className="fsbn-toolbar" role="group" aria-label="Language and display controls">
          <button
            type="button"
            className={`fsbn-btn fsbn-btn--chip ${lang === 'en' ? 'is-active' : ''}`}
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
          >
            English
          </button>
          <button
            type="button"
            className={`fsbn-btn fsbn-btn--chip ${lang === 'hi' ? 'is-active' : ''}`}
            onClick={() => setLang('hi')}
            aria-pressed={lang === 'hi'}
          >
            हिन्दी
          </button>

          <label className="fsbn-state-select">
            <span>{t.previewStatesLabel}:</span>
            <select
              aria-label={t.previewStatesLabel}
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value)}
            >
              <option value="ready">Ready</option>
              <option value="loading">Loading</option>
              <option value="empty">Empty</option>
              <option value="error">Error</option>
            </select>
          </label>
        </div>
      </StandardPageHeader>

      {isOffline && (
        <div className="fsbn-alert fsbn-alert--warning" role="status">
          <WifiOff size={18} aria-hidden="true" />
          <span>{t.offlineNotice}</span>
        </div>
      )}

      <div className="fsbn-scope-banner" role="note">
        <ShieldCheck size={18} aria-hidden="true" />
        <span>{t.independentNotice}</span>
      </div>

      <EmergencyBanner
        triage={triage}
        symptoms={EMERGENCY_SYMPTOMS}
        selectedSymptoms={emergencySymptoms}
        onToggleSymptom={handleToggleEmergencySymptom}
        onClearEmergency={() => setEmergencySymptoms([])}
        t={t}
      />

      <main id="fsbn-main" tabIndex={-1} className="fsbn-main">
        {viewMode === 'loading' && (
          <LoadingState
            title="Loading fire safety reference catalog"
            message="Preparing local jurisdiction rules, source provenance, and checklists..."
          />
        )}

        {viewMode === 'empty' && (
          <EmptyState
            title="No matching guidance selected"
            message="Reset to the default navigator workspace to check certificate applicability, renewal pathways, and complaint steps."
            actionLabel="Return to navigator"
            onAction={() => setViewMode('ready')}
            provenanceNote="Reference catalog runs offline with zero live government integration."
          />
        )}

        {viewMode === 'error' && (
          <ErrorState
            title="Unable to display reference view"
            errorCode="NAV_PREVIEW_ERR"
            message="This simulated error demonstrates accessible recovery. Local guidance remains intact."
            onRetry={handleRetry}
            retryCount={retryCount}
            maxRetries={3}
          />
        )}

        {viewMode === 'ready' && (
          <>
            <div className="fsbn-tablist" role="tablist" aria-label="Fire safety navigator sections">
              {TAB_IDS.map((id, idx) => {
                const selected = activeTab === id;
                return (
                  <button
                    key={id}
                    ref={(el) => { tabRefs.current[idx] = el; }}
                    id={`fsbn-tab-${id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`fsbn-panel-${id}`}
                    tabIndex={selected ? 0 : -1}
                    className={`fsbn-tab ${selected ? 'is-active' : ''}`}
                    onClick={() => setActiveTab(id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {t.tabs[id]}
                  </button>
                );
              })}
            </div>

            <div
              id={`fsbn-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`fsbn-tab-${activeTab}`}
              className="fsbn-tabpanel"
            >
              {activeTab === 'navigate' && (
                <ApplicabilityAndRoutingPanel
                  state={workflow}
                  onChange={handleWorkflowChange}
                  resolution={resolution}
                />
              )}
              {activeTab === 'renewal' && (
                <RenewalInspectionPanel resolution={resolution} />
              )}
              {activeTab === 'checklist' && (
                <EvidenceChecklistPanel
                  checklist={checklist}
                  onToggleItem={handleToggleChecklist}
                  noUploadsNotice={t.noUploadsNotice}
                />
              )}
              {activeTab === 'report' && (
                <HazardReportPanel
                  draftState={workflow.observationForm}
                  onUpdateDraft={handleUpdateObservationForm}
                  onSaveObservation={(memo) => {
                    setSavedObservation(memo);
                    announce('Observation memo validated and ready locally.');
                  }}
                  savedObservation={savedObservation}
                  resolution={resolution}
                  noUploadsNotice={t.noUploadsNotice}
                />
              )}
              {activeTab === 'sources' && (
                <SourcesRegistryPanel referenceDate={referenceDate} />
              )}
              {activeTab === 'update' && <SourceUpdatePanel />}
              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>

            <section className="fsbn-card fsbn-privacy-bar" aria-labelledby="fsbn-privacy-heading">
              <h2 id="fsbn-privacy-heading">Privacy controls & local export</h2>
              <label className="fsbn-check-item">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => handleConsentToggle(e.target.checked)}
                />
                <span>{t.consentLabel}</span>
              </label>

              <div className="fsbn-actions-row">
                <button
                  type="button"
                  className="fsbn-btn fsbn-btn--secondary"
                  onClick={() => handleExport('txt')}
                >
                  <Download size={16} aria-hidden="true" />
                  <span>{t.exportTxtBtn}</span>
                </button>
                <button
                  type="button"
                  className="fsbn-btn fsbn-btn--secondary"
                  onClick={() => handleExport('json')}
                >
                  <Download size={16} aria-hidden="true" />
                  <span>{t.exportJsonBtn}</span>
                </button>
                <button
                  type="button"
                  className="fsbn-btn fsbn-btn--danger-outline"
                  onClick={handlePurge}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  <span>{t.purgeBtn}</span>
                </button>
              </div>

              {statusMessage && (
                <p className="fsbn-muted" role="status">{statusMessage}</p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
