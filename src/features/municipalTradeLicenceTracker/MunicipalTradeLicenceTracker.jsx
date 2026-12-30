import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  VALID_STATE_IDS,
  buildTradeLicencePlan,
  exportPlanAsCsv,
  exportPlanAsJson,
  exportPlanAsText,
  exportRenewalAsIcs,
} from './engine.js';
import {
  clearTrackerState,
  createEmptyTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import {
  DocumentsFeesPanel,
  GrievancePanel,
  InspectionsPanel,
  OverviewPanel,
  RenewalPanel,
  SourcesGlossaryPanel,
} from './TrackerPanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'overview', label: 'Overview & Pathway' },
  { id: 'docs', label: 'Documents & Fees' },
  { id: 'inspections', label: 'Inspections & Approvals' },
  { id: 'reminders', label: 'Renewal Reminders' },
  { id: 'grievance', label: 'Grievance Path' },
  { id: 'sources', label: 'Sources & Glossary' },
]);

function triggerDownload(content, filename, mimeType) {
  if (!content || typeof window === 'undefined' || !window.URL || !window.URL.createObjectURL) {
    return false;
  }
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function MunicipalTradeLicenceTracker({
  referenceDate,
  initialTab = 'overview',
}) {
  const [hydrated, setHydrated] = useState(false);
  const [trackerState, setTrackerState] = useState(() => createEmptyTrackerState());
  const [storageMode, setStorageMode] = useState('memory');
  const [storageNotice, setStorageNotice] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [activeTab, setActiveTab] = useState(() =>
    TABS.some((t) => t.id === initialTab) ? initialTab : 'overview',
  );
  const tabRefs = useRef({});

  useEffect(() => {
    const loaded = loadTrackerState(VALID_STATE_IDS);
    setTrackerState(loaded.state);
    setStorageMode(loaded.storageMode);
    setStorageNotice(loaded.error);
    setHydrated(true);
  }, []);

  const plan = useMemo(
    () =>
      buildTradeLicencePlan(trackerState.profile, {
        referenceDate,
        checkedDocs: trackerState.checkedDocs,
        conditionStatuses: trackerState.conditionStatuses,
        deficiencies: trackerState.deficiencies,
      }),
    [trackerState, referenceDate],
  );

  function persist(nextState, announcement = '', keepLiveInputs = false) {
    const saved = saveTrackerState(nextState, VALID_STATE_IDS);
    setTrackerState(
      keepLiveInputs
        ? {
            ...saved.state,
            grievanceNotes: nextState.grievanceNotes,
            profile: {
              ...saved.state.profile,
              localNote: nextState.profile.localNote,
              maskedReferenceHint: nextState.profile.maskedReferenceHint,
            },
          }
        : saved.state,
    );
    setStorageMode(saved.storageMode);
    if (saved.error) setStorageNotice(saved.error);
    if (announcement) setStatusMessage(announcement);
  }

  function handleProfileChange(field, value) {
    const nextState = {
      ...trackerState,
      profile: {
        ...trackerState.profile,
        [field]: value,
      },
    };
    const msg =
      field === 'sessionOnlyMode'
        ? value
          ? 'Session-only privacy mode enabled; saved local browser copy cleared.'
          : 'Local browser persistence re-enabled.'
        : '';
    const keepLive = field === 'localNote' || field === 'maskedReferenceHint';
    persist(nextState, msg, keepLive);
  }

  function handleToggleDoc(docId) {
    const exists = trackerState.checkedDocs.includes(docId);
    const nextDocs = exists
      ? trackerState.checkedDocs.filter((id) => id !== docId)
      : [...trackerState.checkedDocs, docId];
    persist({ ...trackerState, checkedDocs: nextDocs });
  }

  function handleConditionStatusChange(condId, nextStatus) {
    persist({
      ...trackerState,
      conditionStatuses: {
        ...trackerState.conditionStatuses,
        [condId]: nextStatus,
      },
    });
  }

  function handleAddDeficiency(item) {
    persist(
      {
        ...trackerState,
        deficiencies: [item, ...trackerState.deficiencies],
      },
      'Deficiency item added and redacted for local tracking.',
    );
  }

  function handleUpdateDeficiencyStatus(itemId, nextStatus) {
    persist({
      ...trackerState,
      deficiencies: trackerState.deficiencies.map((d) =>
        d.id === itemId ? { ...d, status: nextStatus } : d,
      ),
    });
  }

  function handleDeleteDeficiency(itemId) {
    persist(
      {
        ...trackerState,
        deficiencies: trackerState.deficiencies.filter((d) => d.id !== itemId),
      },
      'Deficiency item removed.',
    );
  }

  function handleGrievanceNotesChange(value) {
    persist(
      {
        ...trackerState,
        grievanceNotes: value,
      },
      '',
      true,
    );
  }

  function handleLoadSample(sample) {
    persist(
      {
        ...createEmptyTrackerState(),
        profile: { ...sample.profile },
        checkedDocs: [...sample.checkedDocs],
        conditionStatuses: { ...sample.conditionStatuses },
        deficiencies: sample.deficiencies.map((d) => ({ ...d })),
      },
      `Loaded ${sample.title} (synthetic illustrative data only).`,
    );
  }

  function handleReset() {
    const empty = clearTrackerState();
    setTrackerState(empty);
    setStorageNotice('');
    setStatusMessage('Cleared all saved trade licence tracker data.');
  }

  function handleExport(format) {
    if (format === 'txt') {
      const ok = triggerDownload(exportPlanAsText(plan), 'trade-licence-summary.txt', 'text/plain;charset=utf-8');
      setStatusMessage(ok ? 'Downloaded plain-text summary.' : 'Summary ready for export (download unavailable in this browser).');
    } else if (format === 'csv') {
      const ok = triggerDownload(exportPlanAsCsv(plan), 'trade-licence-checklist.csv', 'text/csv;charset=utf-8');
      setStatusMessage(ok ? 'Downloaded formula-safe CSV checklist.' : 'CSV ready for export (download unavailable in this browser).');
    } else if (format === 'json') {
      const ok = triggerDownload(exportPlanAsJson(plan), 'trade-licence-plan.json', 'application/json;charset=utf-8');
      setStatusMessage(ok ? 'Downloaded privacy-safe JSON export.' : 'JSON ready for export (download unavailable in this browser).');
    }
  }

  function handleDownloadIcs() {
    const ics = exportRenewalAsIcs(plan);
    const ok = triggerDownload(ics, 'trade-licence-renewal-reminders.ics', 'text/calendar;charset=utf-8');
    setStatusMessage(ok ? 'Downloaded renewal reminder calendar (.ics).' : 'Calendar file unavailable without a valid expiry date.');
  }

  function handleTabKeyDown(e, index) {
    let nextIndex;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TABS.length - 1;
    else return;
    e.preventDefault();
    const targetTab = TABS[nextIndex];
    setActiveTab(targetTab.id);
    if (tabRefs.current[targetTab.id]) {
      tabRefs.current[targetTab.id].focus();
    }
  }

  return (
    <main className="mtl-root">
      <div className="mtl-container">
        <StandardPageHeader
          eyebrow="Guided Municipal Workflow"
          badgeText="Read-Only Guidance"
          badgeType="accent"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Municipal Trade Licence Tracker' },
          ]}
          title="Municipal Trade Licence Renewal, Inspection & Conditional Approval Tracker"
          subtitle="Plan applications, renewals, business-category clearances, inspections, deficiency responses, fee checks, renewal reminders, and grievance escalation using dated official government sources."
        />

        <div className="mtl-callout mtl-callout--info" role="note">
          <strong>Important boundary:</strong> Civic Help Setu does <strong>not</strong> submit trade licence applications, pay fees, file grievances, or verify legal/technical eligibility. Every official decision belongs solely to your Urban Local Body (ULB).
        </div>

        {storageNotice && (
          <ErrorState
            compact
            title="Storage Recovery Notice"
            message={storageNotice}
            onRetry={() => setStorageNotice('')}
            retryLabel="Dismiss"
          />
        )}

        {statusMessage && (
          <div className="mtl-callout mtl-callout--status" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        {plan.validation.errors.length > 0 && (
          <div className="mtl-callout mtl-callout--danger" role="alert">
            {plan.validation.errors.map((err) => <div key={err}>{err}</div>)}
          </div>
        )}

        {plan.warnings.length > 0 && (
          <section className="mtl-warnings" aria-label="Active source and compliance alerts">
            {plan.warnings.map((w) => (
              <div
                key={w.code}
                className={`mtl-callout mtl-callout--${w.level === 'danger' ? 'danger' : 'warning'}`}
                role={w.level === 'danger' ? 'alert' : 'note'}
              >
                <strong>[{w.code}]</strong> {w.text}
              </div>
            ))}
          </section>
        )}

        {!hydrated ? (
          <LoadingState
            title="Loading tracker"
            message="Preparing local trade licence checklist and source catalog..."
          />
        ) : (
          <>
            <div className="mtl-summary-strip" aria-label="Tracker snapshot">
              <div className="mtl-stat-card">
                <span className="mtl-stat-label">Jurisdiction</span>
                <span className="mtl-stat-text">{plan.jurisdiction.label}</span>
              </div>
              <div className="mtl-stat-card">
                <span className="mtl-stat-label">Mandatory Docs</span>
                <span className="mtl-stat-value">{plan.mandatoryStats.completed}/{plan.mandatoryStats.total}</span>
              </div>
              <div className="mtl-stat-card">
                <span className="mtl-stat-label">Conditions Ready</span>
                <span className="mtl-stat-value">{plan.conditionStats.cleared}/{plan.conditionStats.total}</span>
              </div>
              <div className="mtl-stat-card">
                <span className="mtl-stat-label">Deficiency Items</span>
                <span className="mtl-stat-value">{plan.deficiencySummary.total}</span>
              </div>
            </div>

            <div className="mtl-tablist" role="tablist" aria-label="Trade licence tracker sections">
              {TABS.map((tab, index) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => { tabRefs.current[tab.id] = el; }}
                    id={`mtl-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`mtl-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className={`mtl-tab ${selected ? 'mtl-tab--active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              id={`mtl-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`mtl-tab-${activeTab}`}
              className="mtl-tabpanel"
            >
              {activeTab === 'overview' && (
                <OverviewPanel
                  plan={plan}
                  onProfileChange={handleProfileChange}
                  onLoadSample={handleLoadSample}
                  onSwitchTab={setActiveTab}
                />
              )}
              {activeTab === 'docs' && (
                <DocumentsFeesPanel
                  plan={plan}
                  onToggleDoc={handleToggleDoc}
                />
              )}
              {activeTab === 'inspections' && (
                <InspectionsPanel
                  plan={plan}
                  deficiencies={trackerState.deficiencies}
                  onProfileChange={handleProfileChange}
                  onConditionStatusChange={handleConditionStatusChange}
                  onAddDeficiency={handleAddDeficiency}
                  onUpdateDeficiencyStatus={handleUpdateDeficiencyStatus}
                  onDeleteDeficiency={handleDeleteDeficiency}
                />
              )}
              {activeTab === 'reminders' && (
                <RenewalPanel
                  plan={plan}
                  onProfileChange={handleProfileChange}
                  onDownloadIcs={handleDownloadIcs}
                />
              )}
              {activeTab === 'grievance' && (
                <GrievancePanel
                  plan={plan}
                  grievanceNotes={trackerState.grievanceNotes}
                  onGrievanceNotesChange={handleGrievanceNotesChange}
                />
              )}
              {activeTab === 'sources' && (
                <SourcesGlossaryPanel
                  plan={plan}
                  storageMode={storageMode}
                  onProfileChange={handleProfileChange}
                  onExport={handleExport}
                  onReset={handleReset}
                />
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
