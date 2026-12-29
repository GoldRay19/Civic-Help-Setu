/**
 * @file MunicipalStreetlightSlaTracker.jsx
 * @description Responsive, accessible, location-based workflow for the
 * Municipal Streetlight Asset Failure, Repair SLA and Repeat-Outage Tracker (#6445).
 *
 * Independent civic guide — never submits applications, never syncs live
 * municipal ticket status, and never exposes reporter details.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  GUIDE_META,
  OFFICIAL_SOURCES,
  SAMPLE_ASSET_RECORDS,
} from './catalog.js';
import {
  analyzeRepeatOutages,
  buildPublicSafeExport,
  buildTrackerSummary,
  resolveWorkflowPlan,
} from './engine.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import {
  AuthorityAndStepsPanel,
  ContextSelectorsCard,
  DisclaimerBanner,
  EscalationAndGlossaryPanel,
  ProvenanceBar,
  RepeatOutagePanel,
  ReportBuilderPanel,
  SlaTrackerPanel,
  SourcesPanel,
  StatusBadge,
  UrgentHazardBanner,
} from './TrackerPanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'authority', label: '1. Authority & Steps' },
  { id: 'prepare', label: '2. Prepare Report' },
  { id: 'tracker', label: '3. SLA & Closure Tracker' },
  { id: 'repeats', label: '4. Repeat Outages' },
  { id: 'sources', label: '5. Official Sources' },
  { id: 'escalation', label: '6. Escalation & Glossary' },
]);

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function MunicipalStreetlightSlaTracker({
  initialViewState = 'ready',
  referenceDate = GUIDE_META.defaultReferenceDate,
  sources = OFFICIAL_SOURCES,
}) {
  const initialSaved = useMemo(() => loadTrackerState(), []);
  const tabRefs = useRef([]);

  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState('authority');
  const [consentAccepted, setConsentAccepted] = useState(
    Boolean(initialSaved?.consentAccepted)
  );
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [announcement, setAnnouncement] = useState('');

  const [context, setContext] = useState({
    jurisdictionId: initialSaved?.jurisdictionId || 'national_central',
    districtLabel: initialSaved?.districtLabel || '',
    localityTierId: initialSaved?.localityTierId || 'metro_corporation',
    departmentTrackId: initialSaved?.departmentTrackId || 'municipal_ulb',
    serviceVariationId: initialSaved?.serviceVariationId || 'new_outage_report',
    failureTypeId: 'single_pole_dark',
    priorityContextId: 'pedestrian_crossing',
  });

  const [records, setRecords] = useState(() => [
    ...SAMPLE_ASSET_RECORDS,
    ...(initialSaved?.localDrafts || []),
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!consentAccepted) return;
    saveTrackerState({
      consentAccepted: true,
      jurisdictionId: context.jurisdictionId,
      districtLabel: context.districtLabel,
      localityTierId: context.localityTierId,
      departmentTrackId: context.departmentTrackId,
      serviceVariationId: context.serviceVariationId,
      localDrafts: records.filter((r) => r.dataKind === 'local_draft'),
    });
  }, [consentAccepted, context, records]);

  const plan = useMemo(
    () =>
      resolveWorkflowPlan({
        ...context,
        referenceDate,
      }),
    [context, referenceDate]
  );

  const summary = useMemo(
    () => buildTrackerSummary(records, referenceDate),
    [records, referenceDate]
  );

  const repeatClusters = useMemo(
    () => analyzeRepeatOutages(records),
    [records]
  );

  const updateContext = (patch) => {
    setContext((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleConsent = (checked) => {
    if (checked) {
      setConsentAccepted(true);
      setAnnouncement('Local device saving enabled for privacy-scrubbed drafts only.');
    } else {
      setConsentAccepted(false);
      clearTrackerState();
      setAnnouncement('Local device saving turned off and saved data cleared.');
    }
  };

  const handleClearLocalData = () => {
    clearTrackerState();
    setConsentAccepted(false);
    setRecords([...SAMPLE_ASSET_RECORDS]);
    setAnnouncement('Local drafts cleared and synthetic sample records restored.');
  };

  const handleAddRecord = (newRecord) => {
    setRecords((prev) => [newRecord, ...prev]);
    setAnnouncement(`Added local draft for ${newRecord.wardLabel}.`);
  };

  const handleUpdateRecord = (updated) => {
    setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setAnnouncement(`Updated closure status for ${updated.wardLabel}.`);
  };

  const handleDeleteRecord = (recordId) => {
    setRecords((prev) => prev.filter((r) => r.id !== recordId));
    setAnnouncement('Deleted local draft.');
  };

  const handleReloadSamples = () => {
    setRecords((prev) => {
      const localDrafts = prev.filter((r) => r.dataKind === 'local_draft');
      return [...SAMPLE_ASSET_RECORDS, ...localDrafts];
    });
    setAnnouncement('Synthetic sample records reloaded.');
  };

  const handleExport = (format) => {
    const bundle = buildPublicSafeExport(records, plan, referenceDate);
    if (format === 'json') {
      triggerDownload(
        'streetlight-sla-tracker-redacted.json',
        bundle.json,
        'application/json'
      );
    } else if (format === 'csv') {
      triggerDownload(
        'streetlight-sla-tracker-redacted.csv',
        bundle.csv,
        'text/csv;charset=utf-8'
      );
    } else {
      triggerDownload(
        'streetlight-sla-tracker-redacted.txt',
        bundle.text,
        'text/plain;charset=utf-8'
      );
    }
    setAnnouncement(`Prepared privacy-scrubbed ${format.toUpperCase()} export.`);
  };

  const handleTabKeyDown = (event, index) => {
    let targetIndex = null;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft')
      targetIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = TABS.length - 1;

    if (targetIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[targetIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetIndex]?.focus();
    }
  };

  return (
    <main className="msl-shell" id="main-content">
      <a className="msl-skip-link" href="#msl-workspace-body">
        Skip to streetlight tracker workspace
      </a>

      <div className="msl-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow="Civic Service Guide · Issue #6445"
        badgeText="NO LIVE STATUS"
        badgeType="warning"
        align="left"
        title="Municipal Streetlight Asset Failure, Repair SLA and Repeat-Outage Tracker"
        subtitle="Identify the right authority, prepare privacy-safe streetlight and dark-stretch reports with public pole codes, track masked acknowledgements and official-receipt deadlines, spot repeat outages, and check closure evidence using visibly dated government sources."
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Streetlight SLA & Repeat-Outage Tracker' },
        ]}
      />

      <DisclaimerBanner />

      {!isOnline && (
        <section className="msl-banner msl-banner--warning" role="status">
          <p className="msl-banner__title">
            <StatusBadge variant="unavailable" text="[OFFLINE]" /> You appear to be offline
          </p>
          <p>
            External government links cannot load right now. You can continue reviewing
            saved local guidance, checklists, and synthetic examples; call 112 / 1912 for
            urgent electrical hazards.
          </p>
        </section>
      )}

      {plan.isEmergencyHazard && (
        <UrgentHazardBanner helpline={plan.jurisdiction.helpline} />
      )}

      <div className="msl-toolbar msl-no-print" aria-label="Storage and export controls">
        <label className="msl-consent-label">
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => handleToggleConsent(e.target.checked)}
          />
          Save privacy-scrubbed drafts locally on this device (opt-in)
        </label>

        <div className="msl-toolbar__group">
          <button
            type="button"
            className="msl-btn msl-btn--small"
            onClick={() => handleExport('txt')}
          >
            Export TXT
          </button>
          <button
            type="button"
            className="msl-btn msl-btn--small"
            onClick={() => handleExport('csv')}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="msl-btn msl-btn--small"
            onClick={() => handleExport('json')}
          >
            Export JSON
          </button>
          <button
            type="button"
            className="msl-btn msl-btn--small msl-btn--danger"
            onClick={handleClearLocalData}
          >
            Clear Saved Data
          </button>
        </div>
      </div>

      <ProvenanceBar plan={plan} referenceDate={referenceDate} />

      <div id="msl-workspace-body">
        {viewState === 'loading' && (
          <LoadingState
            title="Loading streetlight SLA tracker"
            message="Checking dated local catalog entries..."
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No streetlight records loaded"
            message="Load the synthetic sample dataset or prepare a privacy-safe local draft."
            actionLabel="Load Sample Workspace"
            onAction={() => setViewState('ready')}
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to display tracker data"
            message="Local workspace state could not be rendered. Retry to return to the safe offline catalog."
            onRetry={() => setViewState('ready')}
          />
        )}

        {viewState === 'ready' && (
          <>
            <ContextSelectorsCard context={context} onChange={updateContext} />

            <div
              className="msl-tablist"
              role="tablist"
              aria-label="Streetlight SLA tracker workflow sections"
            >
              {TABS.map((tab, index) => (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`msl-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`msl-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  className="msl-tab"
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              id="msl-panel-authority"
              role="tabpanel"
              aria-labelledby="msl-tab-authority"
              hidden={activeTab !== 'authority'}
            >
              {activeTab === 'authority' && <AuthorityAndStepsPanel plan={plan} />}
            </div>

            <div
              id="msl-panel-prepare"
              role="tabpanel"
              aria-labelledby="msl-tab-prepare"
              hidden={activeTab !== 'prepare'}
            >
              {activeTab === 'prepare' && (
                <ReportBuilderPanel
                  context={context}
                  referenceDate={referenceDate}
                  onAddRecord={handleAddRecord}
                />
              )}
            </div>

            <div
              id="msl-panel-tracker"
              role="tabpanel"
              aria-labelledby="msl-tab-tracker"
              hidden={activeTab !== 'tracker'}
            >
              {activeTab === 'tracker' && (
                <SlaTrackerPanel
                  records={records}
                  summary={summary}
                  referenceDate={referenceDate}
                  onUpdateRecord={handleUpdateRecord}
                  onDeleteRecord={handleDeleteRecord}
                  onLoadSamples={handleReloadSamples}
                />
              )}
            </div>

            <div
              id="msl-panel-repeats"
              role="tabpanel"
              aria-labelledby="msl-tab-repeats"
              hidden={activeTab !== 'repeats'}
            >
              {activeTab === 'repeats' && (
                <RepeatOutagePanel clusters={repeatClusters} />
              )}
            </div>

            <div
              id="msl-panel-sources"
              role="tabpanel"
              aria-labelledby="msl-tab-sources"
              hidden={activeTab !== 'sources'}
            >
              {activeTab === 'sources' && (
                <SourcesPanel
                  sources={sources}
                  jurisdictionId={context.jurisdictionId}
                  referenceDate={referenceDate}
                />
              )}
            </div>

            <div
              id="msl-panel-escalation"
              role="tabpanel"
              aria-labelledby="msl-tab-escalation"
              hidden={activeTab !== 'escalation'}
            >
              {activeTab === 'escalation' && (
                <EscalationAndGlossaryPanel plan={plan} />
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
