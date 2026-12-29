import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EMERGENCY_CHANNELS,
  FACILITY_RECORDS,
  GUIDANCE_BANNER,
  PRIVACY_BANNER,
  REFERENCE_DATE,
  SERVICE_OPTIONS,
  SOURCE_LAYERS,
  SPECIES_OPTIONS,
  VACCINATION_CALENDAR_RECORDS,
} from './catalog.js';
import {
  buildDistrictsForState,
  buildFacilityFacets,
  buildMarkdownExport,
  buildReportsCsvExport,
  buildWorkspaceJsonExport,
  computeDirectoryStats,
  createIssueReportDraft,
  createReferenceEntry,
  evaluateRecordFreshness,
  filterFacilities,
  getLayerLabel,
  getServiceLabel,
  getSpeciesLabel,
  resolveDocuments,
} from './engine.js';
import { clearCalendarState, loadCalendarState, saveCalendarState } from './storage.js';
import {
  ChecklistAndDocsPanel,
  EmergencyChannelsPanel,
  ReportInaccuracyPanel,
  SourceCitation,
  VaccinationCalendarPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'facilities', label: 'Facilities & Schedules' },
  { id: 'calendar', label: 'Vaccination Calendar' },
  { id: 'emergency', label: 'Emergency Contacts' },
  { id: 'report', label: 'Report Inaccuracy / Access Barrier' },
  { id: 'checklist', label: 'Steps, Documents & Checklist' },
];

const SOURCE_STATE_MESSAGES = {
  ready: 'Showing dated snapshot of published official government sources.',
  loading: 'Checking source status — do not rely on unconfirmed schedules while loading.',
  error:
    'Unable to load the source status snapshot. Retry below or check your State Animal Husbandry portal directly.',
  unavailable:
    'Live feeds are not connected to Civic Help Setu. Open each linked .gov.in portal to verify current hours and camp dates.',
};

const DEFAULT_FACILITY_FILTERS = {
  query: '',
  state: '',
  district: '',
  department: '',
  species: '',
  service: '',
  attentionOnly: false,
  sortBy: 'verified_desc',
};

function freshnessBadgeClass(status) {
  if (status === 'unavailable' || status === 'missing_provenance') {
    return 'svc-badge svc-badge--danger';
  }
  if (status === 'stale' || status === 'review_due_soon') {
    return 'svc-badge svc-badge--warn';
  }
  if (status === 'broadcaster') return 'svc-badge svc-badge--broadcaster';
  if (status === 'archived') return 'svc-badge svc-badge--archived';
  return 'svc-badge svc-badge--fresh';
}

function triggerFileDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

export default function StateVeterinaryCalendar({
  initialFacilities = FACILITY_RECORDS,
  initialDrives = VACCINATION_CALENDAR_RECORDS,
  initialEmergencyChannels = EMERGENCY_CHANNELS,
  initialSourceState = 'ready',
  referenceDate = REFERENCE_DATE,
  workspaceKey = 'default',
}) {
  const initialPersisted = useMemo(() => loadCalendarState(workspaceKey), [workspaceKey]);
  const [activeTab, setActiveTab] = useState('facilities');
  const [sourceState, setSourceState] = useState(initialSourceState);
  const [filters, setFilters] = useState(DEFAULT_FACILITY_FILTERS);
  const [selectedFacilityId, setSelectedFacilityId] = useState(
    initialPersisted.state?.selectedFacilityId || initialFacilities[0]?.id || '',
  );
  const [reportTargetId, setReportTargetId] = useState(initialFacilities[0]?.id || '');

  const [savedDriveIds, setSavedDriveIds] = useState(() =>
    Array.isArray(initialPersisted.state?.savedDriveIds)
      ? initialPersisted.state.savedDriveIds
      : [],
  );
  const [completedChecklistIds, setCompletedChecklistIds] = useState(() =>
    Array.isArray(initialPersisted.state?.completedChecklistIds)
      ? initialPersisted.state.completedChecklistIds
      : [],
  );
  const [reports, setReports] = useState(() =>
    Array.isArray(initialPersisted.state?.reports) ? initialPersisted.state.reports : [],
  );
  const [references, setReferences] = useState(() =>
    Array.isArray(initialPersisted.state?.references) ? initialPersisted.state.references : [],
  );
  const [storageMode, setStorageMode] = useState(initialPersisted.storageMode);
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    const saved = saveCalendarState(workspaceKey, {
      selectedFacilityId,
      savedDriveIds,
      completedChecklistIds,
      reports,
      references,
    });
    if (saved.storageMode !== storageMode) {
      // Only update on fallback change without cascading renders.
      queueMicrotask(() => setStorageMode(saved.storageMode));
    }
  }, [
    workspaceKey,
    selectedFacilityId,
    savedDriveIds,
    completedChecklistIds,
    reports,
    references,
    storageMode,
  ]);

  const facets = useMemo(() => buildFacilityFacets(initialFacilities), [initialFacilities]);
  const districtOptions = useMemo(
    () => buildDistrictsForState(initialFacilities, filters.state),
    [initialFacilities, filters.state],
  );

  const filteredFacilities = useMemo(
    () => filterFacilities(initialFacilities, filters, referenceDate),
    [initialFacilities, filters, referenceDate],
  );

  const selectedFacility = useMemo(
    () => initialFacilities.find((item) => item.id === selectedFacilityId) || initialFacilities[0] || null,
    [initialFacilities, selectedFacilityId],
  );

  const stats = useMemo(
    () =>
      computeDirectoryStats(
        initialFacilities,
        initialDrives,
        initialEmergencyChannels,
        referenceDate,
      ),
    [initialFacilities, initialDrives, initialEmergencyChannels, referenceDate],
  );

  const reportTargetOptions = useMemo(() => {
    const facTargets = initialFacilities.map((f) => ({
      id: f.id,
      group: 'Facility',
      title: f.name,
      sourceUrl: f.sourceUrl,
    }));
    const driveTargets = initialDrives.map((d) => ({
      id: d.id,
      group: 'Vaccination',
      title: d.diseaseName,
      sourceUrl: d.sourceUrl,
    }));
    const emgTargets = initialEmergencyChannels.map((c) => ({
      id: c.id,
      group: 'Emergency',
      title: c.title,
      sourceUrl: c.sourceUrl,
    }));
    return [...facTargets, ...driveTargets, ...emgTargets];
  }, [initialFacilities, initialDrives, initialEmergencyChannels]);

  const announce = (message) => setAnnouncement(message);

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const updateFilter = (field, value) => {
    setFilters((prev) => {
      if (field === 'state') {
        return { ...prev, state: value, district: '' };
      }
      return { ...prev, [field]: value };
    });
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FACILITY_FILTERS);
    announce('Facility filters reset. Showing all published listings.');
  };

  const handleToggleSaveDrive = (drive) => {
    setSavedDriveIds((prev) => {
      const exists = prev.includes(drive.id);
      announce(
        exists
          ? `Removed ${drive.diseaseName} from saved reminders.`
          : `Saved ${drive.diseaseName} reminder locally.`,
      );
      return exists ? prev.filter((id) => id !== drive.id) : [...prev, drive.id];
    });
  };

  const handleToggleChecklist = (id) => {
    setCompletedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleOpenReportForTarget = (target) => {
    setReportTargetId(target.id);
    setActiveTab('report');
    announce(`Opened local reporting draft form for "${target.title}".`);
  };

  const handleCreateReport = (input) => {
    const draft = createIssueReportDraft(input);
    setReports((prev) => [draft, ...prev]);
    announce(
      `Saved local report draft for "${draft.targetTitle}". Nothing was submitted externally.`,
    );
    return draft;
  };

  const handleDeleteReport = (id) => {
    setReports((prev) => prev.filter((item) => item.id !== id));
    announce('Deleted local report draft.');
  };

  const handleAddReference = (input) => {
    const entry = createReferenceEntry(input);
    setReferences((prev) => [entry, ...prev]);
    announce(`Saved masked reference ${entry.referenceMasked} locally.`);
    return entry;
  };

  const handleDeleteReference = (id) => {
    setReferences((prev) => prev.filter((item) => item.id !== id));
    announce('Removed local reference entry.');
  };

  const handleExportMarkdown = () => {
    const md = buildMarkdownExport({
      selectedFacility,
      savedDriveIds,
      drives: initialDrives,
      completedChecklistIds,
      reports,
      references,
      referenceDate,
    });
    triggerFileDownload('state-veterinary-checklist.md', md, 'text/markdown;charset=utf-8');
    announce('Downloaded printable Markdown checklist.');
  };

  const handleExportJson = () => {
    const json = buildWorkspaceJsonExport({
      savedDriveIds,
      completedChecklistIds,
      reports,
      references,
      referenceDate,
    });
    triggerFileDownload('state-veterinary-workspace.json', json, 'application/json;charset=utf-8');
    announce('Downloaded segregated JSON workspace snapshot.');
  };

  const handleExportReportsCsv = () => {
    const csv = buildReportsCsvExport(reports);
    triggerFileDownload('veterinary-inaccuracy-drafts.csv', csv, 'text/csv;charset=utf-8');
    announce('Downloaded formula-safe CSV of local report drafts.');
  };

  const handleCopySummary = async () => {
    const md = buildMarkdownExport({
      selectedFacility,
      savedDriveIds,
      drives: initialDrives,
      completedChecklistIds,
      reports,
      references,
      referenceDate,
    });
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(md);
        announce('Checklist summary copied to clipboard.');
      } else {
        announce('Clipboard API unavailable. Use the download button instead.');
      }
    } catch {
      announce('Could not copy to clipboard. Use the download button instead.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleClearAll = () => {
    clearCalendarState(workspaceKey);
    setSavedDriveIds([]);
    setCompletedChecklistIds([]);
    setReports([]);
    setReferences([]);
    announce('Cleared all locally stored reminders, checklists, references, and report drafts.');
  };

  return (
    <main className="svc-workspace" aria-labelledby="svc-page-title">
      <div className="svc-container">
        <nav className="svc-nav-links" aria-label="Related veterinary guides">
          <Link to="/learn">← Back to Learn Hub</Link>
          <Link to="/veterinary-services">Public Veterinary Services</Link>
          <Link to="/learn/district-veterinary-coverage-hub">District Coverage Hub</Link>
        </nav>

        <header className="svc-header">
          <p className="svc-kicker">Animal Husbandry · Facilities, Schedules &amp; Vaccination Calendar</p>
          <h1 id="svc-page-title">
            State Veterinary Hospital Service Availability &amp; Livestock Vaccination Calendar
          </h1>
          <p className="svc-lead">
            Explore government veterinary facilities, published service schedules, national and
            state livestock vaccination drives, and emergency contact channels with update
            timestamps, species/service filters, and a privacy-safe workflow to draft reports of
            inaccurate or inaccessible information.
          </p>
        </header>

        <div className="svc-callout svc-callout--guidance" role="note">
          <strong>{GUIDANCE_BANNER}</strong>
        </div>

        <div className="svc-callout svc-callout--privacy" role="note">
          <strong>{PRIVACY_BANNER}</strong>
          <p>
            Storage:{' '}
            <strong>
              {storageMode === 'localStorage'
                ? 'Browser localStorage (local only)'
                : 'In-memory session fallback'}
            </strong>
            {' · '}Reference date: <time dateTime={referenceDate}>{referenceDate}</time>
          </p>
        </div>

        <section className="svc-stats-grid" aria-label="Directory summary metrics">
          <div className="svc-stat-card">
            <p className="svc-stat-label">Facilities &amp; portals</p>
            <p className="svc-stat-value">{stats.facilityCount}</p>
          </div>
          <div className="svc-stat-card">
            <p className="svc-stat-label">Vaccination calendar entries</p>
            <p className="svc-stat-value">{stats.driveCount}</p>
          </div>
          <div className="svc-stat-card">
            <p className="svc-stat-label">Emergency &amp; notice channels</p>
            <p className="svc-stat-value">{stats.emergencyCount}</p>
          </div>
          <div className="svc-stat-card">
            <p className="svc-stat-label">States / UTs represented</p>
            <p className="svc-stat-value">{stats.statesCovered}</p>
          </div>
          <div className="svc-stat-card">
            <p className="svc-stat-label">Stale or archived warnings</p>
            <p className="svc-stat-value">{stats.staleCount}</p>
          </div>
          <div className="svc-stat-card">
            <p className="svc-stat-label">Unavailable source links</p>
            <p className="svc-stat-value">{stats.unavailableCount}</p>
          </div>
        </section>

        <section className="svc-layers-box" aria-labelledby="svc-layers-heading">
          <h2 id="svc-layers-heading">Information layers kept strictly separate</h2>
          <div className="svc-badges">
            {SOURCE_LAYERS.map((layer) => (
              <span key={layer.id} className="svc-badge" title={layer.description}>
                {layer.label}
              </span>
            ))}
          </div>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.86rem' }}>
            Official `.gov.in`/`.nic.in` sources, public broadcaster awareness items, archived
            releases, and unsubmitted local draft reports are never merged.
          </p>
        </section>

        <div className="svc-sr-only" role="status" aria-live="polite">
          {announcement}
        </div>

        <div className="svc-tablist" role="tablist" aria-label="Veterinary directory sections">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`svc-tab-${tab.id}`}
                type="button"
                role="tab"
                className="svc-tab"
                aria-selected={selected}
                aria-controls={`svc-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <section
          id="svc-panel-facilities"
          role="tabpanel"
          aria-labelledby="svc-tab-facilities"
          hidden={activeTab !== 'facilities'}
          className="svc-panel"
        >
          <h2>District Veterinary Facilities &amp; Published Schedules</h2>

          <div className="svc-source-toolbar">
            <div className="svc-field">
              <label htmlFor="svc-source-state">Source availability view</label>
              <select
                id="svc-source-state"
                value={sourceState}
                onChange={(event) => {
                  setSourceState(event.target.value);
                  announce(SOURCE_STATE_MESSAGES[event.target.value]);
                }}
              >
                <option value="ready">Snapshot ready (dated official sources)</option>
                <option value="loading">Simulate loading state</option>
                <option value="error">Simulate source error state</option>
                <option value="unavailable">Live feeds unavailable</option>
              </select>
            </div>
            <p
              role={sourceState === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              style={{ margin: 0, fontSize: '0.88rem', flex: '1 1 18rem' }}
            >
              {SOURCE_STATE_MESSAGES[sourceState]}
            </p>
          </div>

          {sourceState === 'loading' && (
            <div className="svc-state-box" role="status" aria-busy="true">
              <h3>Loading veterinary facility directory…</h3>
              <p>Waiting for official source verification. Do not rely on unconfirmed timings.</p>
            </div>
          )}

          {sourceState === 'error' && (
            <div className="svc-state-box svc-callout--error" role="alert">
              <h3>Unable to retrieve facility schedule snapshot</h3>
              <p>
                Retry loading the verified local snapshot, or open your State/UT Animal Husbandry
                portal directly via the National Portal of India.
              </p>
              <button
                type="button"
                className="svc-btn svc-btn--primary"
                onClick={() => {
                  setSourceState('ready');
                  announce('Restored dated official source snapshot.');
                }}
              >
                Retry loading snapshot
              </button>
            </div>
          )}

          {sourceState === 'unavailable' && (
            <div className="svc-callout svc-callout--warn" role="status">
              <strong>Live schedule feed unavailable:</strong> Confirm current clinic hours,
              staffing, and vaccine stock directly through the official links listed below.
            </div>
          )}

          {(sourceState === 'ready' || sourceState === 'unavailable') && (
            <>
              <div className="svc-filter-grid" role="search" aria-label="Filter veterinary facilities">
                <div className="svc-field">
                  <label htmlFor="svc-filter-query">Search facilities</label>
                  <input
                    id="svc-filter-query"
                    type="search"
                    value={filters.query}
                    onChange={(e) => updateFilter('query', e.target.value)}
                    placeholder="Hospital, district, department, code…"
                  />
                </div>
                <div className="svc-field">
                  <label htmlFor="svc-filter-state">State / UT</label>
                  <select
                    id="svc-filter-state"
                    value={filters.state}
                    onChange={(e) => updateFilter('state', e.target.value)}
                  >
                    <option value="">All states &amp; national</option>
                    {facets.states.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="svc-field">
                  <label htmlFor="svc-filter-district">District / locality</label>
                  <select
                    id="svc-filter-district"
                    value={filters.district}
                    onChange={(e) => updateFilter('district', e.target.value)}
                  >
                    <option value="">All districts</option>
                    {districtOptions.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="svc-field">
                  <label htmlFor="svc-filter-department">Department / authority</label>
                  <select
                    id="svc-filter-department"
                    value={filters.department}
                    onChange={(e) => updateFilter('department', e.target.value)}
                  >
                    <option value="">All departments</option>
                    {facets.departments.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="svc-field">
                  <label htmlFor="svc-filter-species">Species</label>
                  <select
                    id="svc-filter-species"
                    value={filters.species}
                    onChange={(e) => updateFilter('species', e.target.value)}
                  >
                    <option value="">All species</option>
                    {SPECIES_OPTIONS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="svc-field">
                  <label htmlFor="svc-filter-service">Service type</label>
                  <select
                    id="svc-filter-service"
                    value={filters.service}
                    onChange={(e) => updateFilter('service', e.target.value)}
                  >
                    <option value="">All services</option>
                    {SERVICE_OPTIONS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="svc-field">
                  <label htmlFor="svc-filter-sort">Sort by</label>
                  <select
                    id="svc-filter-sort"
                    value={filters.sortBy}
                    onChange={(e) => updateFilter('sortBy', e.target.value)}
                  >
                    <option value="verified_desc">Last verified (newest first)</option>
                    <option value="verified_asc">Last verified (oldest first)</option>
                    <option value="state_asc">State / UT (A–Z)</option>
                    <option value="name_asc">Facility name (A–Z)</option>
                  </select>
                </div>
              </div>

              <div className="svc-toolbar-actions">
                <label className="svc-checkbox-inline">
                  <input
                    type="checkbox"
                    checked={filters.attentionOnly}
                    onChange={(e) => updateFilter('attentionOnly', e.target.checked)}
                  />
                  Show stale, due-soon, or unavailable sources only
                </label>
                <button type="button" className="svc-btn" onClick={resetFilters}>
                  Reset filters
                </button>
                <span style={{ fontSize: '0.88rem', marginLeft: 'auto' }} aria-live="polite">
                  Showing {filteredFacilities.length} of {initialFacilities.length} facilities
                </span>
              </div>

              {filteredFacilities.length === 0 ? (
                <div className="svc-state-box" role="status">
                  <h3>No matching veterinary facilities found</h3>
                  <p>
                    Clear one or more filters or select National Portal of India to locate your
                    state Animal Husbandry Department directly.
                  </p>
                  <button type="button" className="svc-btn svc-btn--primary" onClick={resetFilters}>
                    Clear all filters
                  </button>
                </div>
              ) : (
                <ul className="svc-card-list">
                  {filteredFacilities.map((facility) => {
                    const freshness = evaluateRecordFreshness(facility, referenceDate);
                    const docs = resolveDocuments(facility.requiredDocuments);
                    const isSelected = selectedFacility?.id === facility.id;

                    return (
                      <li
                        key={facility.id}
                        className={`svc-card${isSelected ? ' svc-card--selected' : ''}`}
                      >
                        <div className="svc-badges">
                          <span className="svc-badge svc-badge--official">
                            {getLayerLabel(facility.layer)}
                          </span>
                          <span className={freshnessBadgeClass(freshness.status)}>
                            {freshness.label}
                          </span>
                          <span className="svc-badge">{facility.facilityType}</span>
                        </div>

                        <h3>{facility.name}</h3>

                        {freshness.warnings.length > 0 && (
                          <div className="svc-callout svc-callout--warn" role="note">
                            <strong>Source warning:</strong> {freshness.warnings.join(' ')}
                          </div>
                        )}

                        <dl className="svc-meta-grid">
                          <div>
                            <dt>Jurisdiction</dt>
                            <dd>{facility.jurisdiction}</dd>
                          </div>
                          <div>
                            <dt>Department / authority</dt>
                            <dd>{facility.department}</dd>
                          </div>
                          <div>
                            <dt>Published schedule</dt>
                            <dd>{facility.publishedSchedule}</dd>
                          </div>
                          <div>
                            <dt>Updated timestamp</dt>
                            <dd>
                              <time dateTime={facility.lastUpdatedAt}>{facility.lastUpdatedAt}</time>
                            </dd>
                          </div>
                          <div>
                            <dt>Species covered</dt>
                            <dd>{(facility.speciesSupported || []).map(getSpeciesLabel).join(', ')}</dd>
                          </div>
                          <div>
                            <dt>Services listed</dt>
                            <dd>{(facility.services || []).map(getServiceLabel).join(', ')}</dd>
                          </div>
                          <div>
                            <dt>Contact channel</dt>
                            <dd>{facility.contactChannel}</dd>
                          </div>
                          <div>
                            <dt>Fees / charges</dt>
                            <dd>{facility.feesNote}</dd>
                          </div>
                        </dl>

                        <p style={{ margin: '0.35rem 0', fontSize: '0.89rem' }}>
                          <strong>Accessibility notes:</strong> {facility.accessibilityNote}
                        </p>

                        {facility.requiredSteps?.length > 0 && (
                          <div style={{ marginTop: '0.45rem' }}>
                            <strong style={{ fontSize: '0.88rem' }}>Recommended steps:</strong>
                            <ol className="svc-steps-list">
                              {facility.requiredSteps.map((step) => (
                                <li key={step}>{step}</li>
                              ))}
                            </ol>
                          </div>
                        )}

                        {docs.length > 0 && (
                          <p style={{ margin: '0.5rem 0 0', fontSize: '0.88rem' }}>
                            <strong>Documents to check:</strong> {docs.map((d) => d.title).join(' · ')}
                          </p>
                        )}

                        <SourceCitation
                          sourceName={facility.sourceName}
                          sourceUrl={facility.sourceUrl}
                          jurisdiction={facility.jurisdiction}
                          lastVerifiedDate={facility.lastVerifiedDate}
                        />

                        <div className="svc-card-actions">
                          <button
                            type="button"
                            className={`svc-btn${isSelected ? ' svc-btn--primary' : ''}`}
                            aria-pressed={isSelected}
                            onClick={() => {
                              setSelectedFacilityId(facility.id);
                              announce(`Selected ${facility.name} for checklist export.`);
                            }}
                          >
                            {isSelected ? 'Selected for checklist ✓' : 'Use in checklist'}
                          </button>
                          <button
                            type="button"
                            className="svc-btn"
                            onClick={() =>
                              handleOpenReportForTarget({
                                id: facility.id,
                                title: facility.name,
                                sourceUrl: facility.sourceUrl,
                              })
                            }
                          >
                            Report inaccurate / inaccessible info
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </section>

        <section
          id="svc-panel-calendar"
          role="tabpanel"
          aria-labelledby="svc-tab-calendar"
          hidden={activeTab !== 'calendar'}
          className="svc-panel"
        >
          <VaccinationCalendarPanel
            drives={initialDrives}
            referenceDate={referenceDate}
            savedDriveIds={savedDriveIds}
            onToggleSaveDrive={handleToggleSaveDrive}
            onOpenReportForTarget={handleOpenReportForTarget}
            onAnnounce={announce}
          />
        </section>

        <section
          id="svc-panel-emergency"
          role="tabpanel"
          aria-labelledby="svc-tab-emergency"
          hidden={activeTab !== 'emergency'}
          className="svc-panel"
        >
          <EmergencyChannelsPanel
            channels={initialEmergencyChannels}
            referenceDate={referenceDate}
            onOpenReportForTarget={handleOpenReportForTarget}
          />
        </section>

        <section
          id="svc-panel-report"
          role="tabpanel"
          aria-labelledby="svc-tab-report"
          hidden={activeTab !== 'report'}
          className="svc-panel"
        >
          <ReportInaccuracyPanel
            targetOptions={reportTargetOptions}
            selectedTargetId={reportTargetId}
            onSelectTargetId={setReportTargetId}
            referenceDate={referenceDate}
            reports={reports}
            onCreateReport={handleCreateReport}
            onDeleteReport={handleDeleteReport}
            onExportReportsCsv={handleExportReportsCsv}
          />
        </section>

        <section
          id="svc-panel-checklist"
          role="tabpanel"
          aria-labelledby="svc-tab-checklist"
          hidden={activeTab !== 'checklist'}
          className="svc-panel"
        >
          <ChecklistAndDocsPanel
            completedChecklistIds={completedChecklistIds}
            onToggleChecklist={handleToggleChecklist}
            references={references}
            onAddReference={handleAddReference}
            onDeleteReference={handleDeleteReference}
            referenceDate={referenceDate}
            selectedFacility={selectedFacility}
            onExportMarkdown={handleExportMarkdown}
            onExportJson={handleExportJson}
            onCopySummary={handleCopySummary}
            onPrint={handlePrint}
            onClearAll={handleClearAll}
          />
        </section>
      </div>
    </main>
  );
}
