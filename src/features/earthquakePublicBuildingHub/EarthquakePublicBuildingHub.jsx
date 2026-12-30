/**
 * @file EarthquakePublicBuildingHub.jsx
 * @description Main accessible, responsive, low-bandwidth workspace for
 * Issue #8025: Earthquake-safe public building information and post-event
 * reporting hub.
 *
 * Includes:
 * - Explicit non-assessment / non-certification disclaimer
 * - Immediate pan-India emergency quick-dial strip (112, 108, 101, 1070, 1077)
 * - Loading, empty, stale-data, error (with retry), and unavailable-source states
 * - Keyboard-accessible ARIA tabs (ArrowLeft / ArrowRight / Home / End)
 * - Local-only drafts (memory-only by default; explicit opt-in persistence)
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { NON_ASSESSMENT_NOTICE, RESOURCE_RECORDS } from './catalog.js';
import {
  CATALOG_VERSION,
  DEFAULT_FILTERS,
  DEFAULT_REFERENCE_DATE,
  MAX_LOCAL_REPORTS,
  VIEW_TABS,
  normalizeReferenceDate,
} from './schema.js';
import { buildHubViewModel, filterResources } from './hubEngine.js';
import { clearHubState, loadHubState, saveHubState } from './storage.js';
import {
  DamageReportChecklistPanel,
  GuidanceAndDisclosuresPanel,
  InspectionAndRoutingPanel,
  SourcesAndPrivacyPanel,
} from './HubPanels.jsx';
import './workspace.css';

const QUICK_DIAL_ITEMS = Object.freeze([
  Object.freeze({ number: '112', label: 'ERSS: Rescue / Police / Fire / Ambulance' }),
  Object.freeze({ number: '108', label: 'Emergency Ambulance' }),
  Object.freeze({ number: '101', label: 'Fire & Rescue (integrating with 112)' }),
  Object.freeze({ number: '1070', label: 'State Disaster Control Room (SDMA)' }),
  Object.freeze({ number: '1077', label: 'District Disaster Control Room (DDMA)' }),
]);

export default function EarthquakePublicBuildingHub({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialRecords = RESOURCE_RECORDS,
  initialReports,
  initialStatus = 'ready',
  initialErrorMessage = '',
  initialTab = 'guidance',
  onLoadRecords = null,
}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const initialStored = useMemo(() => loadHubState({ referenceDate: refDate }), [refDate]);

  const [activeTab, setActiveTab] = useState(
    VIEW_TABS.some((t) => t.id === initialTab) ? initialTab : 'guidance'
  );
  const [status, setStatus] = useState(initialStatus);
  const [errorMessage, setErrorMessage] = useState(initialErrorMessage);
  const [retryCount, setRetryCount] = useState(0);
  const [records, setRecords] = useState(initialRecords);
  const [reports, setReports] = useState(
    Array.isArray(initialReports) ? initialReports : initialStored.state.reports
  );
  const [filters, setFilters] = useState(initialStored.state.filters);
  const [consentToStore, setConsentToStore] = useState(
    initialStored.state.consentToStoreLocally
  );
  const [storageNotice, setStorageNotice] = useState(initialStored.storageNotice);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef([]);

  const persistIfConsented = useCallback((nextConsent, nextFilters, nextReports) => {
    const result = saveHubState({
      consentToStoreLocally: nextConsent,
      filters: nextFilters,
      reports: nextReports,
    });
    setStorageNotice(result.storageNotice);
  }, []);

  const viewModel = useMemo(
    () => buildHubViewModel(records, { referenceDate: refDate }),
    [records, refDate]
  );

  const filteredResources = useMemo(
    () => filterResources(viewModel.records, filters),
    [viewModel.records, filters]
  );

  const handleFilterChange = (patch) => {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      persistIfConsented(consentToStore, next, reports);
      return next;
    });
  };

  const handleClearFilters = () => {
    const cleared = { ...DEFAULT_FILTERS };
    setFilters(cleared);
    persistIfConsented(consentToStore, cleared, reports);
    setLiveAnnouncement('All resource filters reset.');
  };

  const handleSaveReport = (draft) => {
    setReports((prev) => {
      const next = [draft, ...prev].slice(0, MAX_LOCAL_REPORTS);
      persistIfConsented(consentToStore, filters, next);
      return next;
    });
  };

  const handleUpdateReport = (id, updated) => {
    setReports((prev) => {
      const next = prev.map((item) => (item.id === id ? { ...updated, id } : item));
      persistIfConsented(consentToStore, filters, next);
      return next;
    });
  };

  const handleDeleteReport = (id) => {
    setReports((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistIfConsented(consentToStore, filters, next);
      return next;
    });
    setLiveAnnouncement('Local observation draft removed.');
  };

  const handleToggleConsent = (checked) => {
    setConsentToStore(checked);
    persistIfConsented(checked, filters, reports);
    setLiveAnnouncement(
      checked
        ? 'Local browser storage enabled for sanitized drafts.'
        : 'Local browser storage disabled. Switching to session memory only.'
    );
  };

  const handleClearAll = () => {
    const cleared = clearHubState();
    setConsentToStore(false);
    setFilters(cleared.state.filters);
    setReports([]);
    setStorageNotice(cleared.storageNotice);
    setLiveAnnouncement('All local drafts and preferences cleared.');
  };

  const handleRetry = async () => {
    setRetryCount((c) => c + 1);
    if (typeof onLoadRecords !== 'function') {
      setErrorMessage('');
      setStatus('ready');
      setLiveAnnouncement('Reloaded built-in official source snapshot.');
      return;
    }
    setStatus('loading');
    setErrorMessage('');
    try {
      const loaded = await onLoadRecords();
      setRecords(Array.isArray(loaded) ? loaded : RESOURCE_RECORDS);
      setStatus('ready');
      setLiveAnnouncement('Official sources reloaded.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to refresh official sources right now.'
      );
      setStatus('error');
    }
  };

  const handleTabKeyDown = (event, index) => {
    const last = VIEW_TABS.length - 1;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowLeft') nextIndex = index === 0 ? last : index - 1;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = last;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = VIEW_TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="epbh-page">
      <a href="#epbh-main-content" className="epbh-skip-link">
        Skip to earthquake building safety hub content
      </a>

      <StandardPageHeader
        eyebrow="Civic Preparedness & Building Safety"
        badgeText="Not a Structural Assessment"
        badgeType="warning"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Earthquake Building Safety Hub' },
        ]}
        title="Earthquake-Safe Public Building Information & Post-Event Reporting Hub"
        subtitle="Official earthquake preparedness guidance, public building safety disclosure pointers, ownership-based municipal inspection routing, and a privacy-safe visible-damage checklist. Snapshot verified against official portals without inventing contacts, availability, or timelines."
      />

      <div className="epbh-banner epbh-banner--danger" role="note" aria-label="Non-assessment disclaimer">
        <h2 className="epbh-banner__title">{NON_ASSESSMENT_NOTICE.title}</h2>
        <p className="epbh-banner__text">{NON_ASSESSMENT_NOTICE.body}</p>
      </div>

      <section className="epbh-quick-dial" aria-label="Emergency quick-dial helplines">
        <p className="epbh-quick-dial__title">
          Immediate hazard or active collapse? Leave the structure and call directly — Civic Help
          Setu cannot dispatch responders:
        </p>
        {QUICK_DIAL_ITEMS.map((item) => (
          <a key={item.number} href={`tel:${item.number}`} className="epbh-quick-dial__item">
            <span className="epbh-quick-dial__number">{item.number}</span>
            <span className="epbh-quick-dial__label">{item.label}</span>
          </a>
        ))}
      </section>

      <div className="epbh-summary-strip" aria-label="Source snapshot summary">
        <span>
          <strong>Snapshot:</strong> {CATALOG_VERSION}
        </span>
        <span>
          <strong>Reference date:</strong> {viewModel.referenceDate}
        </span>
        <span>
          <strong>Official sources:</strong> {viewModel.summary.total}
        </span>
        <span>
          <strong>Verified:</strong> {viewModel.summary.verifiedCount}
        </span>
        <span>
          <strong>Stale / aging:</strong>{' '}
          {viewModel.summary.staleCount + viewModel.summary.agingCount}
        </span>
        <span>
          <strong>Unavailable feeds:</strong> {viewModel.summary.unavailableCount}
        </span>
      </div>

      {viewModel.summary.hasStaleOrAging && status === 'ready' && (
        <div className="epbh-banner epbh-banner--warning" role="status">
          <h2 className="epbh-banner__title">Stale or aging source snapshots flagged</h2>
          <p className="epbh-banner__text">
            {viewModel.summary.staleCount} stale and {viewModel.summary.agingCount} aging{' '}
            {viewModel.summary.staleCount + viewModel.summary.agingCount === 1
              ? 'entry requires'
              : 'entries require'}{' '}
            re-verification directly on the linked official portal before relying on statutory or
            contact details.
          </p>
        </div>
      )}

      {viewModel.summary.hasUnavailableSources && status === 'ready' && (
        <div className="epbh-banner epbh-banner--info" role="status">
          <h2 className="epbh-banner__title">Live building-level disclosures unavailable</h2>
          <p className="epbh-banner__text">
            {viewModel.summary.unavailableCount}{' '}
            {viewModel.summary.unavailableCount === 1 ? 'source is' : 'sources are'} marked
            unavailable / not indexed live. Request building-specific seismic certificates or audit
            reports directly from the owning authority, ULB engineering desk, or RTI PIO.
          </p>
        </div>
      )}

      <div className="epbh-sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <main id="epbh-main-content" tabIndex={-1}>
        {status === 'loading' ? (
          <LoadingState
            title="Loading earthquake safety sources"
            message="Checking verified official guidance, disclosure availability, and inspection routing snapshots..."
          />
        ) : status === 'error' ? (
          <ErrorState
            title="Unable to load earthquake safety data"
            message={
              errorMessage ||
              'Official snapshot data could not be loaded right now. You can retry or dial 112 / 1070 / 1077 directly in an emergency.'
            }
            onRetry={handleRetry}
            retryCount={retryCount}
            fallbackContent={
              <p style={{ margin: '0.75rem 0 0', fontSize: '0.9rem' }}>
                Direct official portals:{' '}
                <a
                  href="https://ndma.gov.in/Natural-Hazards/Earthquakes"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="epbh-link"
                >
                  NDMA Earthquakes
                </a>
                {' · '}
                <a
                  href="https://seismo.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="epbh-link"
                >
                  NCS (seismo.gov.in)
                </a>
                {' · '}
                <a
                  href="https://igod.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="epbh-link"
                >
                  IGOD Directory
                </a>
              </p>
            }
          />
        ) : (
          <>
            <div role="tablist" aria-label="Earthquake public building hub sections" className="epbh-tabs">
              {VIEW_TABS.map((tab, index) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`epbh-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`epbh-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className="epbh-tab"
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              id={`epbh-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`epbh-tab-${activeTab}`}
            >
              {activeTab === 'guidance' && (
                <GuidanceAndDisclosuresPanel
                  filteredResources={filteredResources}
                  filters={filters}
                  onFilterChange={handleFilterChange}
                  onClearFilters={handleClearFilters}
                  summary={viewModel.summary}
                />
              )}

              {activeTab === 'report' && (
                <DamageReportChecklistPanel
                  referenceDate={viewModel.referenceDate}
                  records={viewModel.records}
                  reports={reports}
                  onSaveReport={handleSaveReport}
                  onUpdateReport={handleUpdateReport}
                  onDeleteReport={handleDeleteReport}
                  onAnnounce={setLiveAnnouncement}
                />
              )}

              {activeTab === 'channels' && (
                <InspectionAndRoutingPanel records={viewModel.records} />
              )}

              {activeTab === 'sources' && (
                <SourcesAndPrivacyPanel
                  records={viewModel.records}
                  referenceDate={viewModel.referenceDate}
                  consentToStore={consentToStore}
                  storageNotice={storageNotice}
                  onToggleConsent={handleToggleConsent}
                  onClearAll={handleClearAll}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
