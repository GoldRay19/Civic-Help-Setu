/**
 * @file CanalRotationTailEndMonitor.jsx
 * @description Transparent, accessible, multi-state information hub for published
 * canal rotation schedules, outlet-level notices with revision history,
 * maintenance closures, privacy-safe tail-end complaint preparation, and
 * irrigation authority escalation routes (#6447).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  COMMAND_AREAS,
  MAINTENANCE_CLOSURES,
  MONITOR_META,
  OFFICIAL_SOURCES,
  OUTLET_NOTICES,
  ROTATION_SCHEDULES,
  SAMPLE_COMPLAINTS,
  STATE_OPTIONS,
} from './catalog.js';
import {
  advanceComplaintStage,
  computeMonitorSummary,
  createComplaintDraft,
  exportComplaintChecklistMarkdown,
  exportComplaintsAsCsv,
  exportComplaintsAsJson,
  filterMaintenanceClosures,
  filterOutletNotices,
  filterRotationSchedules,
  resolveAuthorityAndEscalation,
} from './engine.js';
import {
  EscalationAndAuthorityPanel,
  NoticesAndClosuresPanel,
  RotationSchedulesPanel,
  SourcesAndGlossaryPanel,
  TailEndComplaintPanel,
} from './MonitorPanels.jsx';
import {
  DEFAULT_REFERENCE_DATE,
  DEPARTMENTS,
  ILLUSTRATIVE_DATA_NOTICE,
  NON_SUBMISSION_NOTICE,
  SEASONS,
} from './schema.js';
import { clearMonitorState, loadMonitorState, saveMonitorState } from './storage.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'schedules', label: '1. Rotation Schedules' },
  { id: 'notices', label: '2. Notices & Closures' },
  { id: 'complaints', label: '3. Tail-End Complaints' },
  { id: 'escalation', label: '4. Escalation Routes' },
  { id: 'sources', label: '5. Sources & Glossary' },
]);

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 100);
}

export default function CanalRotationTailEndMonitor({
  initialViewState = 'ready',
  initialTab = 'schedules',
  referenceDate = DEFAULT_REFERENCE_DATE,
  sources = OFFICIAL_SOURCES,
  commandAreas = COMMAND_AREAS,
  schedules = ROTATION_SCHEDULES,
  notices = OUTLET_NOTICES,
  closures = MAINTENANCE_CLOSURES,
}) {
  const [loaded] = useState(() => loadMonitorState());
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'schedules'
  );
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [filters, setFilters] = useState({
    stateCode: loaded.state.selectedState || 'ALL',
    district: 'ALL',
    department: loaded.state.selectedDepartment || 'all',
    season: loaded.state.selectedSeason || 'all',
    commandAreaId: 'ALL',
    reach: 'all',
    closureStatus: 'all',
    includeHistory: true,
    hideUnverified: false,
    sortBy: 'verified_desc',
    query: '',
  });

  const [completedStepIds, setCompletedStepIds] = useState(loaded.state.completedStepIds || []);
  const [complaints, setComplaints] = useState(loaded.state.complaints || []);
  const [storageMode, setStorageMode] = useState(loaded.storageMode);
  const [statusMessage, setStatusMessage] = useState(
    loaded.recoveredFromCorrupt
      ? 'Recovered cleanly after finding invalid saved browser data.'
      : ''
  );

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const persistState = useCallback(
    (overrides = {}) => {
      const next = {
        selectedState: overrides.selectedState ?? filters.stateCode,
        selectedSeason: overrides.selectedSeason ?? filters.season,
        selectedDepartment: overrides.selectedDepartment ?? filters.department,
        completedStepIds: overrides.completedStepIds ?? completedStepIds,
        complaints: overrides.complaints ?? complaints,
      };
      const result = saveMonitorState(next);
      setStorageMode(result.storageMode);
    },
    [filters.stateCode, filters.season, filters.department, completedStepIds, complaints]
  );

  const updateFilters = useCallback(
    (patch) => {
      setFilters((prev) => {
        const next = { ...prev, ...patch };
        if (patch.stateCode !== undefined && patch.stateCode !== prev.stateCode) {
          next.district = 'ALL';
          next.commandAreaId = 'ALL';
        }
        persistState({
          selectedState: next.stateCode,
          selectedSeason: next.season,
          selectedDepartment: next.department,
        });
        return next;
      });
    },
    [persistState]
  );

  const resetFilters = useCallback(() => {
    const clean = {
      stateCode: 'ALL',
      district: 'ALL',
      department: 'all',
      season: 'all',
      commandAreaId: 'ALL',
      reach: 'all',
      closureStatus: 'all',
      includeHistory: true,
      hideUnverified: false,
      sortBy: 'verified_desc',
      query: '',
    };
    setFilters(clean);
    persistState({ selectedState: 'ALL', selectedSeason: 'all', selectedDepartment: 'all' });
    setStatusMessage('All filters reset to default.');
  }, [persistState]);

  const handleToggleStep = useCallback(
    (stepId) => {
      setCompletedStepIds((prev) => {
        const next = prev.includes(stepId)
          ? prev.filter((id) => id !== stepId)
          : [...prev, stepId];
        persistState({ completedStepIds: next });
        return next;
      });
    },
    [persistState]
  );

  const handleAddComplaint = useCallback(
    (rawInput) => {
      const result = createComplaintDraft(rawInput, complaints, referenceDate);
      if (!result.ok) return result;
      const next = [result.entry, ...complaints];
      setComplaints(next);
      persistState({ complaints: next });
      return result;
    },
    [complaints, persistState, referenceDate]
  );

  const handleAdvanceStage = useCallback(
    (entryId, nextStageId) => {
      setComplaints((prev) => {
        const next = prev.map((c) =>
          c.id === entryId ? advanceComplaintStage(c, nextStageId, referenceDate) : c
        );
        persistState({ complaints: next });
        return next;
      });
      setStatusMessage('Updated local complaint progress stage.');
    },
    [persistState, referenceDate]
  );

  const handleDeleteComplaint = useCallback(
    (entryId) => {
      setComplaints((prev) => {
        const next = prev.filter((c) => c.id !== entryId);
        persistState({ complaints: next });
        return next;
      });
      setStatusMessage('Removed entry from local browser storage.');
    },
    [persistState]
  );

  const handleLoadSamples = useCallback(() => {
    setComplaints((prev) => {
      const existingIds = new Set(prev.map((item) => item.id));
      const additions = SAMPLE_COMPLAINTS.filter((s) => !existingIds.has(s.id));
      const next = [...prev, ...additions];
      persistState({ complaints: next });
      return next;
    });
    setStatusMessage('Loaded synthetic non-PII sample complaint logs.');
  }, [persistState]);

  const handleClearLocalData = useCallback(() => {
    const res = clearMonitorState();
    setComplaints([]);
    setCompletedStepIds([]);
    setStorageMode(res.storageMode);
    setStatusMessage('Cleared all locally saved drafts and checklist progress from this browser.');
  }, []);

  const handleExportJson = useCallback(() => {
    const json = exportComplaintsAsJson(complaints, sources, referenceDate);
    triggerDownload('canal-tail-end-logs-masked.json', json, 'application/json');
    setStatusMessage('Prepared masked JSON export.');
  }, [complaints, sources, referenceDate]);

  const handleExportCsv = useCallback(() => {
    const csv = exportComplaintsAsCsv(complaints, referenceDate);
    triggerDownload('canal-tail-end-logs-masked.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage('Prepared formula-safe masked CSV export.');
  }, [complaints, referenceDate]);

  const handleExportMarkdown = useCallback(
    (entry) => {
      const resolved = resolveAuthorityAndEscalation(
        {
          stateCode: entry.stateCode,
          district: entry.district,
          department: entry.department,
          categoryId: entry.categoryId,
        },
        { sources, referenceDate }
      );
      const md = exportComplaintChecklistMarkdown(entry, resolved, referenceDate);
      triggerDownload(`tail-end-prep-${entry.id}.md`, md, 'text/markdown;charset=utf-8');
      setStatusMessage('Prepared Markdown preparation sheet with official source URLs.');
    },
    [sources, referenceDate]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const availableDistricts = useMemo(() => {
    if (filters.stateCode === 'ALL') return [];
    return STATE_OPTIONS.find((s) => s.code === filters.stateCode)?.districts || [];
  }, [filters.stateCode]);

  const availableCommandAreas = useMemo(() => {
    return commandAreas.filter(
      (area) => filters.stateCode === 'ALL' || area.stateCode === filters.stateCode
    );
  }, [commandAreas, filters.stateCode]);

  const filteredSchedules = useMemo(
    () => filterRotationSchedules(schedules, filters, { sources, commandAreas, referenceDate }),
    [schedules, filters, sources, commandAreas, referenceDate]
  );

  const filteredNotices = useMemo(
    () => filterOutletNotices(notices, filters, { sources, commandAreas, referenceDate }),
    [notices, filters, sources, commandAreas, referenceDate]
  );

  const filteredClosures = useMemo(
    () => filterMaintenanceClosures(closures, filters, { sources, commandAreas, referenceDate }),
    [closures, filters, sources, commandAreas, referenceDate]
  );

  const summary = useMemo(
    () =>
      computeMonitorSummary({
        schedules,
        notices,
        closures,
        sources,
        referenceDate,
      }),
    [schedules, notices, closures, sources, referenceDate]
  );

  return (
    <div className="crm-root">
      <a href="#crm-main" className="crm-skip-link">
        Skip to canal monitor workspace
      </a>

      <StandardPageHeader
        eyebrow={`Public Irrigation Hub · #${MONITOR_META.issueNumber}`}
        badgeText={`Verified ref: ${referenceDate}`}
        badgeType="accent"
        align="left"
        maxWidth="840px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Canal Rotation & Tail-End Monitor' },
        ]}
        title={MONITOR_META.title}
        subtitle={MONITOR_META.subtitle}
      />

      <div className="crm-callout crm-callout--warning" role="note">
        <strong>Independent Information Hub:</strong> {NON_SUBMISSION_NOTICE}
      </div>
      <p className="crm-small crm-muted crm-data-note">{ILLUSTRATIVE_DATA_NOTICE}</p>

      {isOffline && (
        <div className="crm-callout crm-callout--critical" role="alert">
          <strong>Offline mode detected:</strong> Cached reference data remains readable, and local
          drafts stay inside this browser ({storageMode}). Official portal links require internet
          access.
        </div>
      )}

      {statusMessage && (
        <div className="crm-status-bar" role="status" aria-live="polite">
          {statusMessage}
        </div>
      )}

      <main id="crm-main">
        {viewState === 'loading' && (
          <LoadingState
            title="Loading canal rotation records"
            message="Checking verified official portals, seasonal schedules, and source freshness..."
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to load canal monitor feed"
            errorCode="SOURCE_READ_ERROR"
            message="The local catalog could not be initialized. You can retry or review the fallback escalation guidance."
            retryCount={retryCount}
            maxRetries={3}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setViewState('ready');
              setStatusMessage('Reloaded reference canal rotation catalog.');
            }}
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No irrigation schedule records loaded"
            message="Load the illustrative multi-state catalog or check the Sources tab for official department portals."
            actionLabel="Load Reference Catalog"
            onAction={() => {
              setViewState('ready');
              setStatusMessage('Loaded illustrative multi-state canal rotation catalog.');
            }}
          />
        )}

        {viewState === 'ready' && (
          <>
            <section aria-label="Derived data health summary" className="crm-kpi-grid">
              <div className="crm-kpi">
                <span className="crm-kpi__label">Official Sources Audited</span>
                <strong className="crm-kpi__value">{summary.totalSources}</strong>
                <span className="crm-small crm-muted">
                  {summary.healthCounts.fresh} fresh · {summary.healthCounts.stale} stale ·{' '}
                  {summary.healthCounts.unavailable} unavailable
                </span>
              </div>
              <div className="crm-kpi">
                <span className="crm-kpi__label">Sample Schedules</span>
                <strong className="crm-kpi__value">{summary.totalSchedules}</strong>
                <span className="crm-small crm-muted">
                  {summary.withheldSchedulesCount} withheld (conflict / unavailable)
                </span>
              </div>
              <div className="crm-kpi">
                <span className="crm-kpi__label">Outlet Notices</span>
                <strong className="crm-kpi__value">{summary.activeNoticesCount}</strong>
                <span className="crm-small crm-muted">
                  active · {summary.historicalNoticesCount} in history
                </span>
              </div>
              <div className="crm-kpi">
                <span className="crm-kpi__label">Active / Planned Closures</span>
                <strong className="crm-kpi__value">{summary.activeOrScheduledClosuresCount}</strong>
                <span className="crm-small crm-muted">Derived summary (non-official)</span>
              </div>
            </section>

            <section aria-label="Global jurisdiction and season filters" className="crm-filter-bar">
              <div className="crm-form-grid">
                <label className="crm-field">
                  <span>State / UT</span>
                  <select
                    value={filters.stateCode}
                    onChange={(e) => updateFilters({ stateCode: e.target.value })}
                  >
                    {STATE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="crm-field">
                  <span>District</span>
                  <select
                    value={filters.district}
                    onChange={(e) => updateFilters({ district: e.target.value })}
                    disabled={availableDistricts.length === 0}
                  >
                    <option value="ALL">All Districts</option>
                    {availableDistricts.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="crm-field">
                  <span>Season</span>
                  <select
                    value={filters.season}
                    onChange={(e) => updateFilters({ season: e.target.value })}
                  >
                    {SEASONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="crm-field">
                  <span>Command Area</span>
                  <select
                    value={filters.commandAreaId}
                    onChange={(e) => updateFilters({ commandAreaId: e.target.value })}
                  >
                    <option value="ALL">All Command Areas</option>
                    {availableCommandAreas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="crm-field">
                  <span>Department</span>
                  <select
                    value={filters.department}
                    onChange={(e) => updateFilters({ department: e.target.value })}
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="crm-field">
                  <span>Search Schedules & Notices</span>
                  <input
                    type="search"
                    value={filters.query}
                    onChange={(e) => updateFilters({ query: e.target.value })}
                    placeholder="e.g. Kukadi, outlet 33, desilting..."
                  />
                </label>
              </div>

              <div className="crm-button-row crm-filter-bar__actions">
                <button type="button" className="crm-btn crm-btn--secondary" onClick={resetFilters}>
                  Reset Filters
                </button>
                <button
                  type="button"
                  className="crm-btn crm-btn--danger"
                  onClick={handleClearLocalData}
                >
                  Clear Local Data ({complaints.length})
                </button>
                <span className="crm-small crm-muted">
                  Local storage mode: <strong>{storageMode}</strong> (nothing leaves this browser)
                </span>
              </div>
            </section>

            <div className="crm-tablist" role="tablist" aria-label="Canal monitor sections">
              {TABS.map((tab, index) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`crm-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`crm-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className={`crm-tab${selected ? ' crm-tab--active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              id={`crm-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`crm-tab-${activeTab}`}
            >
              {activeTab === 'schedules' && (
                <RotationSchedulesPanel
                  schedules={filteredSchedules}
                  filters={filters}
                  onFilterChange={updateFilters}
                  onResetFilters={resetFilters}
                />
              )}

              {activeTab === 'notices' && (
                <NoticesAndClosuresPanel
                  notices={filteredNotices}
                  allNoticesForHistory={notices}
                  closures={filteredClosures}
                  filters={filters}
                  onFilterChange={updateFilters}
                  onResetFilters={resetFilters}
                />
              )}

              {activeTab === 'complaints' && (
                <TailEndComplaintPanel
                  complaints={complaints}
                  completedStepIds={completedStepIds}
                  onToggleStep={handleToggleStep}
                  onAddComplaint={handleAddComplaint}
                  onAdvanceStage={handleAdvanceStage}
                  onDeleteComplaint={handleDeleteComplaint}
                  onLoadSamples={handleLoadSamples}
                  onExportJson={handleExportJson}
                  onExportCsv={handleExportCsv}
                  onExportMarkdown={handleExportMarkdown}
                  referenceDate={referenceDate}
                />
              )}

              {activeTab === 'escalation' && (
                <EscalationAndAuthorityPanel
                  key={filters.stateCode}
                  sources={sources}
                  referenceDate={referenceDate}
                  defaultStateCode={filters.stateCode}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesAndGlossaryPanel sources={sources} referenceDate={referenceDate} />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
