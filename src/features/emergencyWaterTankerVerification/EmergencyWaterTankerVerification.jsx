/**
 * @file EmergencyWaterTankerVerification.jsx
 * @description Main accessible, responsive page component for the Emergency
 * Domestic Water Tanker Quality, Schedule and Grievance Verification System
 * (#8101).
 */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  AUTHORIZED_SUPPLY_POINTS,
  COMPLAINT_AND_TESTING_CONTACTS,
  COMPLAINT_GUIDANCE_STEPS,
  GUIDE_META,
  JURISDICTIONS,
  OFFICIAL_TANKER_SCHEDULES,
  SAMPLE_RESIDENT_REPORTS,
  WATER_QUALITY_ADVISORIES,
} from './catalog.js';
import {
  AdvisoriesAndContactsPanel,
  AuthorizedSupplyPointsPanel,
  ContactsTable,
  DirectoryFilterBar,
  GuidanceAndExportsPanel,
  OfficialSchedulesPanel,
  ReportsAndTrackingPanel,
  SafetyDisclaimerBanner,
  SummaryMetricsStrip,
} from './DirectoryPanels.jsx';
import {
  buildCsvExport,
  buildDuplicateClusters,
  buildJsonExport,
  buildPrintableSummary,
  createResidentReport,
  enrichAdvisories,
  enrichSchedules,
  enrichSupplyPoints,
  filterDirectoryItems,
  findDuplicateCandidates,
  linkReportAsDuplicate,
  transitionReportStatus,
  unlinkDuplicateReport,
} from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearSavedState,
  loadSavedState,
  saveStateIfConsented,
} from './storage.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'schedules', label: '1. Schedules & Supply Points' },
  { id: 'advisories', label: '2. Advisories & Contacts' },
  { id: 'reports', label: '3. Reports, Duplicates & Tracking' },
  { id: 'guidance', label: '4. Guidance & Exports' },
]);

function subscribeOnlineStatus(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function EmergencyWaterTankerVerification({
  initialViewState = 'ready',
  referenceDate = DEFAULT_REFERENCE_DATE,
  schedules = OFFICIAL_TANKER_SCHEDULES,
  supplyPoints = AUTHORIZED_SUPPLY_POINTS,
  advisories = WATER_QUALITY_ADVISORIES,
  contacts = COMPLAINT_AND_TESTING_CONTACTS,
  sampleReports = SAMPLE_RESIDENT_REPORTS,
}) {
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState('schedules');
  const [stateCode, setStateCode] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchText, setSearchText] = useState('');

  const [initialSaved] = useState(() => loadSavedState());
  const [consentGiven, setConsentGiven] = useState(() => initialSaved.consentGiven);
  const [localReports, setLocalReports] = useState(() => initialSaved.localReports);
  const [actionMessage, setActionMessage] = useState('');
  const [includeReportsInExport, setIncludeReportsInExport] = useState(false);
  const [showPrintable, setShowPrintable] = useState(false);

  const [draft, setDraft] = useState({
    stateCode: 'DL',
    serviceZone: 'Central Zone · Ward 78 - Karol Bagh',
    targetId: 'sch-dl-central-w78',
    category: 'odour_discolouration_observation',
    observedDate: referenceDate,
    complaintRef: '',
    summary: '',
  });
  const [draftErrors, setDraftErrors] = useState({});

  const tabRefs = useRef([]);
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    () => true,
  );

  useEffect(() => {
    if (consentGiven) {
      saveStateIfConsented({ consentGiven, localReports });
    }
  }, [consentGiven, localReports]);

  const enrichedSchedules = useMemo(
    () => enrichSchedules(schedules, referenceDate),
    [schedules, referenceDate],
  );
  const enrichedSupplyPoints = useMemo(
    () => enrichSupplyPoints(supplyPoints, referenceDate),
    [supplyPoints, referenceDate],
  );
  const enrichedAdvisories = useMemo(
    () => enrichAdvisories(advisories, referenceDate),
    [advisories, referenceDate],
  );

  const filteredSchedules = useMemo(
    () => filterDirectoryItems(enrichedSchedules, { stateCode, statusFilter, searchText }),
    [enrichedSchedules, stateCode, statusFilter, searchText],
  );
  const filteredSupplyPoints = useMemo(
    () => filterDirectoryItems(enrichedSupplyPoints, { stateCode, statusFilter, searchText }),
    [enrichedSupplyPoints, stateCode, statusFilter, searchText],
  );
  const filteredAdvisories = useMemo(
    () => filterDirectoryItems(enrichedAdvisories, { stateCode, statusFilter: 'ALL', searchText }),
    [enrichedAdvisories, stateCode, searchText],
  );
  const filteredContacts = useMemo(() => {
    if (stateCode === 'ALL') return contacts;
    return contacts.filter((c) => c.stateCode === 'ALL' || c.stateCode === stateCode);
  }, [contacts, stateCode]);

  const quickContacts = useMemo(() => {
    const complaint = filteredContacts.find((c) => c.contactType === 'complaint');
    const testing = filteredContacts.find((c) => c.contactType === 'testing');
    return [complaint, testing].filter(Boolean);
  }, [filteredContacts]);

  // Deduplicate local overrides of sample IDs cleanly across all derived views.
  const effectiveReports = useMemo(() => {
    const localIds = new Set(localReports.map((r) => r.id));
    return [...localReports, ...sampleReports.filter((s) => !localIds.has(s.id))];
  }, [localReports, sampleReports]);

  const effectiveClusters = useMemo(
    () => buildDuplicateClusters(effectiveReports),
    [effectiveReports],
  );

  const duplicatePreview = useMemo(() => {
    if (!draft.serviceZone || !draft.observedDate) return [];
    return findDuplicateCandidates(draft, effectiveReports);
  }, [draft, effectiveReports]);

  const needsReverificationCount = useMemo(
    () =>
      [...filteredSchedules, ...filteredSupplyPoints].filter(
        (item) => item.verification?.status !== 'verified',
      ).length,
    [filteredSchedules, filteredSupplyPoints],
  );

  const selectedJurisdiction = useMemo(
    () => JURISDICTIONS.find((j) => j.code === stateCode) || null,
    [stateCode],
  );

  const printableText = useMemo(
    () =>
      buildPrintableSummary({
        schedules: filteredSchedules,
        supplyPoints: filteredSupplyPoints,
        reports: effectiveReports,
        includeReports: includeReportsInExport,
        referenceDate,
      }),
    [filteredSchedules, filteredSupplyPoints, effectiveReports, includeReportsInExport, referenceDate],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleDraftChange(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setDraftErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  }

  function handleReportIssueForTarget(schedule) {
    setDraft((prev) => ({
      ...prev,
      stateCode: schedule.stateCode === 'ALL' ? 'DL' : schedule.stateCode,
      serviceZone: schedule.serviceZone,
      targetId: schedule.id,
      observedDate: referenceDate,
    }));
    setActiveTab('reports');
    setActionMessage(
      `Prepared unverified local observation draft for ${schedule.serviceZone}. This is NOT a lab result.`,
    );
  }

  function handleSubmitReport(linkToDuplicateId) {
    const result = createResidentReport(draft, effectiveReports, {
      referenceDate,
      linkToDuplicateId,
    });
    if (!result.ok) {
      setDraftErrors(result.errors);
      setActionMessage('Fix the highlighted fields before logging your observation.');
      return;
    }

    setLocalReports((prev) => [result.report, ...prev]);
    setDraftErrors({});
    setDraft((prev) => ({ ...prev, complaintRef: '', summary: '' }));

    const redactionNote =
      result.redactions.length > 0
        ? ` Redacted sensitive data: ${result.redactions.join(', ')}.`
        : '';
    const dupNote = result.report.duplicateOfId
      ? ` Linked as duplicate of ${result.report.duplicateOfId}.`
      : '';
    setActionMessage(
      `Logged ${result.report.id} locally (UNVERIFIED — NOT a laboratory result).${dupNote}${redactionNote}`,
    );
  }

  function handleTransitionStatus(reportId, nextStatus, note, complaintRef) {
    const targetLocal = localReports.find((r) => r.id === reportId);
    const targetSample = sampleReports.find((r) => r.id === reportId);
    const target = targetLocal || targetSample;
    if (!target) return;

    const result = transitionReportStatus(target, nextStatus, {
      note,
      complaintRef,
      changedAt: `${referenceDate}T13:00:00+05:30`,
    });
    if (!result.ok) {
      setActionMessage(result.error);
      return;
    }

    if (targetLocal) {
      setLocalReports((prev) =>
        prev.map((r) => (r.id === reportId ? result.report : r)),
      );
    } else {
      // Fork illustrative sample into localReports so catalog fixtures stay immutable.
      setLocalReports((prev) => [result.report, ...prev.filter((r) => r.id !== reportId)]);
    }
    setActionMessage(
      `Updated local tracking status for ${reportId} to "${nextStatus}" (resident-tracked only, not lab-certified).`,
    );
  }

  function handleLinkDuplicate(sourceReportId, targetReportId) {
    const result = linkReportAsDuplicate(effectiveReports, sourceReportId, targetReportId, {
      changedAt: `${referenceDate}T13:10:00+05:30`,
    });
    if (!result.ok) {
      setActionMessage(result.error);
      return;
    }
    const updatedSource = result.reports.find((r) => r.id === sourceReportId);
    setLocalReports((prev) => [
      updatedSource,
      ...prev.filter((r) => r.id !== sourceReportId),
    ]);
    setActionMessage(
      `Linked ${sourceReportId} as duplicate of ${result.canonicalId}.`,
    );
  }

  function handleUnlinkDuplicate(sourceReportId) {
    const result = unlinkDuplicateReport(effectiveReports, sourceReportId, {
      changedAt: `${referenceDate}T13:15:00+05:30`,
    });
    if (!result.ok) {
      setActionMessage(result.error);
      return;
    }
    const updatedSource = result.reports.find((r) => r.id === sourceReportId);
    setLocalReports((prev) => [
      updatedSource,
      ...prev.filter((r) => r.id !== sourceReportId),
    ]);
    setActionMessage(`Unlinked ${sourceReportId} for independent local tracking.`);
  }

  function handleToggleConsent(checked) {
    setConsentGiven(checked);
    if (!checked) {
      clearSavedState();
      setActionMessage('Browser persistence turned off and saved local copy removed.');
    } else {
      saveStateIfConsented({ consentGiven: true, localReports });
      setActionMessage('Opt-in browser storage enabled for scrubbed local reports.');
    }
  }

  function handleClearSavedData() {
    clearSavedState();
    setConsentGiven(false);
    setLocalReports([]);
    setActionMessage('All locally saved reports and browser storage were cleared.');
  }

  function handleDownloadJson() {
    const content = buildJsonExport({
      schedules: filteredSchedules,
      supplyPoints: filteredSupplyPoints,
      reports: effectiveReports,
      includeReports: includeReportsInExport,
      referenceDate,
    });
    downloadTextFile(
      'emergency-water-tanker-verification.json',
      content,
      'application/json',
    );
    setActionMessage('Prepared JSON export with mandatory non-certification and non-lab warnings.');
  }

  function handleDownloadCsv() {
    const content = buildCsvExport({
      schedules: filteredSchedules,
      reports: effectiveReports,
      includeReports: includeReportsInExport,
    });
    downloadTextFile(
      'emergency-water-tanker-verification.csv',
      content,
      'text/csv;charset=utf-8',
    );
    setActionMessage('Prepared formula-safe CSV export with mandatory warning header.');
  }

  if (viewState === 'loading') {
    return (
      <div className="ewtv-page">
        <LoadingState
          title="Loading Emergency Water Tanker Directory"
          message="Checking official schedules, authorized supply points, and verification dates..."
        />
      </div>
    );
  }

  if (viewState === 'error') {
    return (
      <div className="ewtv-page">
        <ErrorState
          title="Unable to load tanker directory"
          message="Local directory preview encountered an error. You can retry without losing official source contacts."
          onRetry={() => setViewState('ready')}
          retryLabel="Reload Directory"
        />
      </div>
    );
  }

  if (viewState === 'empty') {
    return (
      <div className="ewtv-page">
        <EmptyState
          title="No tanker schedules loaded"
          message="Absence of a schedule NEVER means piped supply is normal or water is safe to drink."
          actionLabel="Restore Reference Directory"
          onAction={() => setViewState('ready')}
        />
      </div>
    );
  }

  return (
    <div className="ewtv-page">
      <a href="#ewtv-main-content" className="ewtv-skip-link">
        Skip to tanker verification directory content
      </a>

      <StandardPageHeader
        eyebrow={GUIDE_META.eyebrow}
        badgeText={GUIDE_META.badgeText}
        badgeType="warning"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: GUIDE_META.title },
        ]}
        title={GUIDE_META.title}
        subtitle="Check official emergency tanker schedules, authorized supply points, water-quality advisory links, complaint and testing authorities, duplicate-report clusters, and local grievance tracking. User reports are never laboratory results."
      />

      {!isOnline && (
        <div className="ewtv-offline-banner" role="status" aria-live="polite">
          You appear to be offline. Cached directory entries stay visible, but verify active tanker dispatch and water-quality advisories once reconnected.
        </div>
      )}

      <SafetyDisclaimerBanner meta={GUIDE_META} />

      <div role="status" aria-live="polite">
        {actionMessage && <div className="ewtv-status-toast">{actionMessage}</div>}
      </div>

      <main id="ewtv-main-content">
        <SummaryMetricsStrip
          schedulesCount={filteredSchedules.length}
          supplyPointsCount={filteredSupplyPoints.length}
          needsReverificationCount={needsReverificationCount}
          reportsCount={effectiveReports.length}
          duplicateClustersCount={effectiveClusters.length}
        />

        <DirectoryFilterBar
          jurisdictions={JURISDICTIONS}
          stateCode={stateCode}
          onStateChange={setStateCode}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          searchText={searchText}
          onSearchChange={setSearchText}
        />

        {selectedJurisdiction && (
          <div className="ewtv-jurisdiction-note">
            <strong>{selectedJurisdiction.authorityName}:</strong>{' '}
            {selectedJurisdiction.serviceAreaNote}
          </div>
        )}

        <div className="ewtv-tablist" role="tablist" aria-label="Tanker verification sections">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`ewtv-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`ewtv-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="ewtv-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          id={`ewtv-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`ewtv-tab-${activeTab}`}
        >
          {activeTab === 'schedules' && (
            <>
              <OfficialSchedulesPanel
                schedules={filteredSchedules}
                onReportIssueForTarget={handleReportIssueForTarget}
              />
              <AuthorizedSupplyPointsPanel supplyPoints={filteredSupplyPoints} />
            </>
          )}

          {activeTab === 'advisories' && (
            <AdvisoriesAndContactsPanel
              advisories={filteredAdvisories}
              contacts={filteredContacts}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsAndTrackingPanel
              jurisdictions={JURISDICTIONS}
              schedules={enrichedSchedules}
              draft={draft}
              draftErrors={draftErrors}
              duplicatePreview={duplicatePreview}
              onDraftChange={handleDraftChange}
              onSubmitReport={handleSubmitReport}
              reports={effectiveReports}
              clusters={effectiveClusters}
              onTransitionStatus={handleTransitionStatus}
              onLinkDuplicate={handleLinkDuplicate}
              onUnlinkDuplicate={handleUnlinkDuplicate}
            />
          )}

          {activeTab === 'guidance' && (
            <GuidanceAndExportsPanel
              steps={COMPLAINT_GUIDANCE_STEPS}
              consentGiven={consentGiven}
              onToggleConsent={handleToggleConsent}
              onClearSavedData={handleClearSavedData}
              includeReportsInExport={includeReportsInExport}
              onToggleIncludeReports={setIncludeReportsInExport}
              onDownloadJson={handleDownloadJson}
              onDownloadCsv={handleDownloadCsv}
              showPrintable={showPrintable}
              onTogglePrintable={() => setShowPrintable((prev) => !prev)}
              printableText={printableText}
            />
          )}
        </div>

        {quickContacts.length > 0 && activeTab !== 'advisories' && (
          <section className="ewtv-quick-contacts" aria-labelledby="ewtv-quick-contacts-heading">
            <h2 id="ewtv-quick-contacts-heading" className="ewtv-section-heading">
              Official Complaint &amp; Testing Authority Quick Contacts
            </h2>
            <ContactsTable
              caption="Quick reference for official complaint and water-testing authority contacts"
              contacts={quickContacts}
            />
          </section>
        )}
      </main>
    </div>
  );
}
