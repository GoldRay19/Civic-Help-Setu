/**
 * @file DrainageCatchmentAuditWorkspace.jsx
 * @description Public information workspace for drainage catchment boundaries,
 * desilting maintenance contracts, measurement records, monsoon notices,
 * identity-free blocked drain reports, and editorial audit trails (#6231).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  NON_ACCUSATORY_BANNER,
  PROVENANCE_DISCLAIMER,
} from '../data/drainageCatchmentAuditData.js';
import {
  DEFAULT_REFERENCE_DATE,
  PACKAGE_STATUS,
  WORKSPACE_STATES,
  createAnonymousBlockedDrainReport,
  evaluateRecordFreshness,
  exportChecklistMarkdown,
  filterMaintenancePackages,
  formatQuantityWithUnit,
  groupBlockedDrainReports,
  loadDrainageWorkspaceData,
  summarizeCatchmentPackages,
  validateOfficialSourceUrl,
  verifyAuditChain,
} from '../services/drainageCatchmentAuditService.js';
import {
  clearDrainageAuditState,
  loadDrainageAuditState,
  saveDrainageAuditState,
} from '../services/drainageCatchmentAuditStorage.js';
import { safeHttpUrl } from '../utils/safeContent.js';
import './DrainageCatchmentAuditWorkspace.css';

const TABS = Object.freeze([
  { id: 'catchments', label: 'Catchments & Packages' },
  { id: 'notices', label: 'Monsoon Notices' },
  { id: 'checklist', label: 'Measurement Checklist' },
  { id: 'reports', label: 'Blocked Drain Reports' },
  { id: 'sources', label: 'Sources & Audit Trail' },
]);

const STATUS_LABELS = Object.freeze({
  [PACKAGE_STATUS.PLANNED]: 'Planned',
  [PACKAGE_STATUS.IN_PROGRESS]: 'In progress',
  [PACKAGE_STATUS.EXTENDED]: 'Work period extended',
  [PACKAGE_STATUS.COMPLETED_UNVERIFIED]: 'Completed (awaiting certificate)',
  [PACKAGE_STATUS.CERTIFIED]: 'Certified complete',
  [PACKAGE_STATUS.SUPERSEDED]: 'Superseded',
});

const BLOCKAGE_LABELS = Object.freeze({
  silt_buildup: 'Silt buildup',
  solid_waste: 'Solid waste / debris',
  waterlogging: 'Waterlogging around inlet',
  collapsed_cover: 'Damaged or shifted cover',
  other: 'Other obstruction',
});

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(href);
}

function renderSafeExternalLink(url, label) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span>Unavailable link</span>;
  const validation = validateOfficialSourceUrl(safe);
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="chs-drain-link"
    >
      {label}
      {validation.valid ? '' : ' (non-official domain)'}
    </a>
  );
}

function CatchmentSchematicMap({ catchments, selectedCatchmentId, onSelect }) {
  return (
    <figure className="chs-drain-map-card">
      <figcaption className="chs-drain-map-caption">
        <strong>Schematic catchment index (not to survey scale)</strong> — Select a catchment polygon
        or use the filter below. Always verify exact boundaries on official municipal GIS portals.
      </figcaption>
      <svg
        viewBox="0 0 100 60"
        className="chs-drain-svg-map"
        role="img"
        aria-label="Schematic drainage catchment map with selectable municipal catchment areas"
      >
        <title>Schematic drainage catchment areas</title>
        <desc>
          Simplified non-survey diagram showing indexed catchments, primary drains, and outfall markers.
          Text-based location descriptions appear beside and below each catchment card.
        </desc>
        <rect x="0" y="0" width="100" height="60" className="chs-drain-map-bg" />
        {catchments.map((catchment) => {
          const isSelected = catchment.id === selectedCatchmentId;
          const geom = catchment.mapGeometry;
          if (!geom) return null;
          return (
            <g
              key={catchment.id}
              className={`chs-drain-map-group ${isSelected ? 'is-selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={`Select catchment ${catchment.name} in ${catchment.ward}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(isSelected ? '' : catchment.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(isSelected ? '' : catchment.id);
                }
              }}
            >
              <polygon points={geom.polygon} className="chs-drain-map-poly" />
              {catchment.drains.map((drain) => (
                <path
                  key={drain.id}
                  d={drain.segmentPath}
                  className="chs-drain-map-line"
                  fill="none"
                />
              ))}
              {geom.outfallPoint && (
                <circle
                  cx={geom.outfallPoint.x}
                  cy={geom.outfallPoint.y}
                  r="1.8"
                  className="chs-drain-map-outfall"
                />
              )}
              {geom.labelPoint && (
                <text
                  x={geom.labelPoint.x}
                  y={geom.labelPoint.y}
                  textAnchor="middle"
                  className="chs-drain-map-label"
                >
                  {catchment.code.replace('-CAT-', ' ')}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

export default function DrainageCatchmentAuditWorkspace({
  sourceFetcher = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [activeTab, setActiveTab] = useState('catchments');
  const [workspaceState, setWorkspaceState] = useState(WORKSPACE_STATES.LOADING);
  const [workspaceData, setWorkspaceData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [recoveryGuidance, setRecoveryGuidance] = useState('');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Filters
  const [jurisdictionId, setJurisdictionId] = useState('');
  const [catchmentId, setCatchmentId] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [onlyRevised, setOnlyRevised] = useState(false);
  const [onlyExtended, setOnlyExtended] = useState(false);

  // Persisted consent-gated state (checklist + local anonymized reports)
  const [persisted, setPersisted] = useState(() => loadDrainageAuditState());
  const [storageFeedback, setStorageFeedback] = useState('');

  // Anonymous blocked drain report form state (no reporter-identity fields!)
  const [reportDraft, setReportDraft] = useState({
    jurisdictionId: 'MH-BMC',
    ward: 'Ward K-West',
    catchmentId: 'cat-bmc-k-west',
    drainId: 'drn-bmc-kw-02',
    drainSegmentLabel: 'Lateral Roadside Drain Segment B (Sample)',
    observedDate: referenceDate,
    blockageType: 'silt_buildup',
    severity: 'moderate',
    textLocationDescription: '',
    observationSummary: '',
  });
  const [reportErrors, setReportErrors] = useState([]);
  const [reportSuccess, setReportSuccess] = useState('');

  const tabRefs = useRef([]);

  const fetchData = useCallback(
    async (useBundledFallback = false) => {
      setWorkspaceState(WORKSPACE_STATES.LOADING);
      setLoadError('');
      setLiveAnnouncement('Loading drainage catchment and desilting records.');
      const result = await loadDrainageWorkspaceData({
        fetcher: useBundledFallback ? null : sourceFetcher,
        referenceDate,
      });
      setWorkspaceState(result.state);
      setWorkspaceData(result.data);
      setLoadError(result.error || '');
      setRecoveryGuidance(result.recoveryGuidance || '');
      if (result.state === WORKSPACE_STATES.ERROR) {
        setLiveAnnouncement('Failed to retrieve drainage records. Retry or load bundled snapshot.');
      } else if (result.state === WORKSPACE_STATES.EMPTY) {
        setLiveAnnouncement('No drainage catchment or package records are available.');
      } else if (result.state === WORKSPACE_STATES.UNAVAILABLE) {
        setLiveAnnouncement('Loaded with unavailable source annexure notice.');
      } else if (result.state === WORKSPACE_STATES.STALE) {
        setLiveAnnouncement('Loaded with stale source verification warning.');
      } else {
        setLiveAnnouncement('Drainage catchment and desilting records loaded.');
      }
    },
    [sourceFetcher, referenceDate]
  );

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  const handleTabKeyDown = (event, index) => {
    const lastIndex = TABS.length - 1;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = index === lastIndex ? 0 : index + 1;
    if (event.key === 'ArrowLeft') nextIndex = index === 0 ? lastIndex : index - 1;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = lastIndex;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const resetFilters = () => {
    setJurisdictionId('');
    setCatchmentId('');
    setWardFilter('');
    setStatusFilter('');
    setQuery('');
    setOnlyFlagged(false);
    setOnlyRevised(false);
    setOnlyExtended(false);
    setLiveAnnouncement('All catchment and package filters cleared.');
  };

  const filteredPackages = useMemo(() => {
    if (!workspaceData) return [];
    return filterMaintenancePackages({
      packages: workspaceData.packages,
      catchments: workspaceData.catchments,
      sources: workspaceData.sources,
      filters: {
        jurisdictionId,
        ward: wardFilter,
        catchmentId,
        status: statusFilter,
        query,
        onlyFlagged,
        onlyRevised,
        onlyExtended,
      },
      referenceDate,
    });
  }, [workspaceData, jurisdictionId, wardFilter, catchmentId, statusFilter, query, onlyFlagged, onlyRevised, onlyExtended, referenceDate]);

  const catchmentSummaries = useMemo(() => {
    if (!workspaceData) return [];
    return workspaceData.catchments
      .filter((c) => (!jurisdictionId || c.jurisdictionId === jurisdictionId))
      .map((catchment) => ({
        catchment,
        summary: summarizeCatchmentPackages(catchment.id, workspaceData.packages),
      }));
  }, [workspaceData, jurisdictionId]);

  const combinedReports = useMemo(() => {
    const seeded = workspaceData?.reports || [];
    const local = persisted.localReports || [];
    return [...local, ...seeded];
  }, [workspaceData, persisted.localReports]);

  const groupedReports = useMemo(() => groupBlockedDrainReports(combinedReports), [combinedReports]);

  const auditChainStatus = useMemo(() => {
    if (!workspaceData?.auditLog) return { valid: true, brokenAtIndex: -1, reason: '' };
    return verifyAuditChain(workspaceData.auditLog);
  }, [workspaceData]);

  const toggleConsent = (granted) => {
    if (!granted) {
      clearDrainageAuditState();
      setPersisted((prev) => ({ ...prev, consentGranted: false, updatedAt: null }));
      setStorageFeedback('Local browser storage consent withdrawn and saved data cleared.');
      setLiveAnnouncement('Local storage consent withdrawn and cleared.');
      return;
    }
    const next = { ...persisted, consentGranted: true };
    const res = saveDrainageAuditState(next);
    if (res.ok) {
      setPersisted(res.state);
      setStorageFeedback('Device-local storage enabled for non-identifying checklist progress and drafts.');
    } else {
      setPersisted(next);
      setStorageFeedback('Consent enabled for this session, but browser storage could not save.');
    }
  };

  const toggleChecklistItem = (itemId) => {
    const exists = persisted.checkedChecklistIds.includes(itemId);
    const nextIds = exists
      ? persisted.checkedChecklistIds.filter((id) => id !== itemId)
      : [...persisted.checkedChecklistIds, itemId];
    const next = { ...persisted, checkedChecklistIds: nextIds };
    setPersisted(next);
    if (next.consentGranted) {
      saveDrainageAuditState(next);
    }
  };

  const handleExportChecklistMd = () => {
    const md = exportChecklistMarkdown({
      checklist: workspaceData?.checklist || [],
      checkedIds: persisted.checkedChecklistIds,
      referenceDate,
    });
    downloadTextFile('desilting-measurement-checklist.md', md, 'text/markdown;charset=utf-8');
    setLiveAnnouncement('Checklist exported as Markdown.');
  };

  const handleExportChecklistJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      referenceDate,
      checkedChecklistIds: persisted.checkedChecklistIds,
      disclaimer: NON_ACCUSATORY_BANNER,
    };
    downloadTextFile('desilting-measurement-checklist.json', JSON.stringify(payload, null, 2), 'application/json');
    setLiveAnnouncement('Checklist exported as JSON.');
  };

  const handleSubmitReport = (event) => {
    event.preventDefault();
    setReportErrors([]);
    setReportSuccess('');
    const result = createAnonymousBlockedDrainReport(reportDraft, {
      existingCount: (persisted.localReports || []).length,
    });
    if (!result.ok) {
      setReportErrors(result.errors);
      setLiveAnnouncement(`Blocked drain report could not be saved: ${result.errors[0]}`);
      return;
    }
    const nextReports = [result.report, ...(persisted.localReports || [])];
    const next = { ...persisted, localReports: nextReports };
    setPersisted(next);
    if (next.consentGranted) {
      saveDrainageAuditState(next);
    }
    setReportDraft((prev) => ({
      ...prev,
      textLocationDescription: '',
      observationSummary: '',
    }));
    setReportSuccess(
      'Anonymous blocked-drain observation added and grouped by drain segment and date. No reporter identity was recorded.'
    );
    setLiveAnnouncement('Anonymous blocked drain report added and grouped.');
  };

  const checkedCount = (workspaceData?.checklist || []).filter((item) =>
    persisted.checkedChecklistIds.includes(item.id)
  ).length;
  const totalChecklist = workspaceData?.checklist?.length || 0;
  const checklistPct = totalChecklist > 0 ? Math.round((checkedCount / totalChecklist) * 100) : 0;

  return (
    <div className="chs-drain-workspace">
      <a href="#drainage-main" className="chs-drain-skip-link">
        Skip to drainage workspace content
      </a>

      <div className="chs-drain-sr-only" aria-live="polite" role="status">
        {liveAnnouncement}
      </div>

      <header className="chs-drain-hero">
        <p className="chs-drain-kicker">Civic Infrastructure &amp; Public Records</p>
        <h1>Drainage Catchment Maintenance Contract &amp; Desilting Measurement Audit</h1>
        <p>
          Explore municipal drainage catchments, link maintenance packages to tenders and work orders,
          compare planned vs certified completed quantities, review monsoon notices and work extensions,
          and submit identity-free blocked drain observations.
        </p>
        <div className="chs-drain-meta-strip">
          <span>Reference date: <strong>{referenceDate}</strong></span>
          <span>Scope: Municipal stormwater drains &amp; desilting packages</span>
          <span>Privacy: Zero reporter identity stored or displayed</span>
        </div>
      </header>

      <div className="chs-drain-banner chs-drain-banner-neutral" role="note">
        <strong>Editorial review standard:</strong> {NON_ACCUSATORY_BANNER}
      </div>
      <div className="chs-drain-banner chs-drain-banner-info" role="note">
        <strong>Data provenance:</strong> {PROVENANCE_DISCLAIMER}
      </div>

      {workspaceState === WORKSPACE_STATES.LOADING && (
        <section className="chs-drain-state-card" aria-busy="true">
          <h2>Loading drainage catchment records…</h2>
          <p>Checking official source registry metadata, freshness dates, and package records.</p>
        </section>
      )}

      {workspaceState === WORKSPACE_STATES.ERROR && (
        <section className="chs-drain-state-card chs-drain-state-error" role="alert">
          <h2>Unable to retrieve drainage catchment records</h2>
          <p>{loadError || 'The source endpoint did not respond.'}</p>
          <p>{recoveryGuidance}</p>
          <div className="chs-drain-actions">
            <button type="button" className="chs-drain-btn chs-drain-btn-primary" onClick={() => fetchData(false)}>
              Retry source retrieval
            </button>
            <button type="button" className="chs-drain-btn" onClick={() => fetchData(true)}>
              Load bundled illustrative snapshot
            </button>
          </div>
        </section>
      )}

      {workspaceState === WORKSPACE_STATES.STALE && (
        <div className="chs-drain-banner chs-drain-banner-warn" role="alert">
          <div>
            <strong>Stale data warning:</strong> {recoveryGuidance}
          </div>
          <button type="button" className="chs-drain-btn" onClick={() => fetchData(false)}>
            Re-check sources
          </button>
        </div>
      )}

      {workspaceState === WORKSPACE_STATES.UNAVAILABLE && (
        <div className="chs-drain-banner chs-drain-banner-warn" role="alert">
          <div>
            <strong>Unavailable source annexure:</strong> {recoveryGuidance}
          </div>
          <button type="button" className="chs-drain-btn" onClick={() => fetchData(false)}>
            Retry source check
          </button>
        </div>
      )}

      {workspaceState !== WORKSPACE_STATES.LOADING && workspaceState !== WORKSPACE_STATES.ERROR && workspaceData && (
        <main id="drainage-main">
          {workspaceState === WORKSPACE_STATES.EMPTY && (
            <section className="chs-drain-state-card" role="status">
              <h2>No catchment or package records published yet</h2>
              <p>{recoveryGuidance}</p>
              <button type="button" className="chs-drain-btn" onClick={() => fetchData(true)}>
                Load bundled illustrative snapshot
              </button>
            </section>
          )}

          <div className="chs-drain-tablist" role="tablist" aria-label="Drainage audit workspace sections">
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`drain-tab-${tab.id}`}
                  aria-selected={selected}
                  aria-controls={`drain-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  className={`chs-drain-tab ${selected ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, idx)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'catchments' && (
            <section
              id="drain-panel-catchments"
              role="tabpanel"
              aria-labelledby="drain-tab-catchments"
              className="chs-drain-panel"
            >
              <h2>Catchment index &amp; maintenance packages</h2>

              <CatchmentSchematicMap
                catchments={workspaceData.catchments}
                selectedCatchmentId={catchmentId}
                onSelect={setCatchmentId}
              />

              <form className="chs-drain-filters" onSubmit={(e) => e.preventDefault()} aria-label="Filter catchments and packages">
                <div className="chs-drain-field">
                  <label htmlFor="filter-jurisdiction">Municipal jurisdiction</label>
                  <select
                    id="filter-jurisdiction"
                    value={jurisdictionId}
                    onChange={(e) => {
                      setJurisdictionId(e.target.value);
                      setCatchmentId('');
                    }}
                  >
                    <option value="">All jurisdictions</option>
                    {workspaceData.jurisdictions.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="chs-drain-field">
                  <label htmlFor="filter-catchment">Catchment</label>
                  <select
                    id="filter-catchment"
                    value={catchmentId}
                    onChange={(e) => setCatchmentId(e.target.value)}
                  >
                    <option value="">All catchments</option>
                    {workspaceData.catchments
                      .filter((c) => !jurisdictionId || c.jurisdictionId === jurisdictionId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="chs-drain-field">
                  <label htmlFor="filter-ward">Ward</label>
                  <input
                    id="filter-ward"
                    type="text"
                    value={wardFilter}
                    placeholder="e.g. K-West, Ward 84"
                    onChange={(e) => setWardFilter(e.target.value)}
                  />
                </div>

                <div className="chs-drain-field">
                  <label htmlFor="filter-status">Work status</label>
                  <select
                    id="filter-status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    {Object.entries(STATUS_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>

                <div className="chs-drain-field chs-drain-field-wide">
                  <label htmlFor="filter-query">Search package, tender, work order, or drain location</label>
                  <input
                    id="filter-query"
                    type="search"
                    value={query}
                    placeholder="Search tender ID, work order, catchment code, or landmark"
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>

                <div className="chs-drain-checkbox-row">
                  <label className="chs-drain-check">
                    <input
                      type="checkbox"
                      checked={onlyFlagged}
                      onChange={(e) => setOnlyFlagged(e.target.checked)}
                    />
                    <span>Flagged for editorial review</span>
                  </label>
                  <label className="chs-drain-check">
                    <input
                      type="checkbox"
                      checked={onlyRevised}
                      onChange={(e) => setOnlyRevised(e.target.checked)}
                    />
                    <span>Revised quantities</span>
                  </label>
                  <label className="chs-drain-check">
                    <input
                      type="checkbox"
                      checked={onlyExtended}
                      onChange={(e) => setOnlyExtended(e.target.checked)}
                    />
                    <span>Extended work periods</span>
                  </label>
                  <button type="button" className="chs-drain-btn" onClick={resetFilters}>
                    Reset filters
                  </button>
                </div>
              </form>

              <h3>Multi-package catchment rollups</h3>
              <p className="chs-drain-muted">
                Planned and certified completed totals are separated strictly by measurement unit so
                cubic metres (m³), metric tonnes (MT), and linear metres (m) are never silently mixed.
              </p>
              <div className="chs-drain-grid">
                {catchmentSummaries.map(({ catchment, summary }) => (
                  <article key={catchment.id} className="chs-drain-card">
                    <div className="chs-drain-card-head">
                      <h4>{catchment.name}</h4>
                      <span className="chs-drain-badge">
                        {summary.isMultiPackage
                          ? `Multi-package (${summary.packageCount})`
                          : `${summary.packageCount} package`}
                      </span>
                    </div>
                    <p className="chs-drain-meta-line">
                      <strong>{catchment.code}</strong> · {catchment.jurisdictionName} · {catchment.ward}
                    </p>
                    <p className="chs-drain-text">{catchment.textLocationDescription}</p>
                    <ul className="chs-drain-unit-list">
                      {summary.unitTotals.map((total) => (
                        <li key={total.unit}>
                          <strong>{total.label}:</strong> Planned {formatQuantityWithUnit(total.plannedTotal, total.unit)}
                          {' · '}Certified completed {formatQuantityWithUnit(total.certifiedTotal, total.unit)}
                          {total.uncertifiedPackageCount > 0
                            ? ` (${total.uncertifiedPackageCount} package awaiting certification)`
                            : ''}
                        </li>
                      ))}
                    </ul>
                    <p className="chs-drain-meta-line">
                      Revised packages: {summary.revisedPackageCount} · Extended: {summary.extendedPackageCount}
                      {' · '}Editorial flags: {summary.flaggedPackageCount}
                    </p>
                    <p className="chs-drain-meta-line">
                      Published: {catchment.publicationDate} · Effective: {catchment.effectiveDate}
                      {' · '}Last verified: {catchment.lastVerifiedDate} ·{' '}
                      {renderSafeExternalLink(catchment.officialSourceUrl, 'Official portal')}
                    </p>
                  </article>
                ))}
              </div>

              <h3>Maintenance packages ({filteredPackages.length})</h3>
              {filteredPackages.length === 0 ? (
                <div className="chs-drain-state-card" role="status">
                  <h4>No packages match the selected filters</h4>
                  <p>Try widening your jurisdiction, ward, status, or search text.</p>
                  <button type="button" className="chs-drain-btn" onClick={resetFilters}>
                    Reset all filters
                  </button>
                </div>
              ) : (
                <div className="chs-drain-stack">
                  {filteredPackages.map((pkg) => {
                    const m = pkg.measurementsAudit;
                    return (
                      <article key={pkg.id} className="chs-drain-card chs-drain-package-card">
                        <div className="chs-drain-card-head">
                          <div>
                            <span className="chs-drain-code">{pkg.packageCode}</span>
                            <h4>{pkg.title}</h4>
                          </div>
                          <div className="chs-drain-badges">
                            <span className="chs-drain-badge chs-drain-badge-status">
                              {STATUS_LABELS[pkg.status] || pkg.status}
                            </span>
                            <span className="chs-drain-badge chs-drain-badge-template">
                              Illustrative sample template
                            </span>
                            {pkg.freshness.isStale && (
                              <span className="chs-drain-badge chs-drain-badge-stale">Stale verification</span>
                            )}
                            {pkg.freshness.isUnavailable && (
                              <span className="chs-drain-badge chs-drain-badge-warn">Source unavailable</span>
                            )}
                            {m.isRevised && (
                              <span className="chs-drain-badge chs-drain-badge-amended">
                                Quantity revised ({m.revisionDelta > 0 ? `+${m.revisionDelta}` : m.revisionDelta} {m.unitSymbol})
                              </span>
                            )}
                          </div>
                        </div>

                        <dl className="chs-drain-dl">
                          <div>
                            <dt>Jurisdiction &amp; Ward</dt>
                            <dd>{pkg.jurisdictionId} · {pkg.ward}</dd>
                          </div>
                          <div>
                            <dt>Catchment</dt>
                            <dd>{pkg.catchment ? `${pkg.catchment.code} (${pkg.catchment.name})` : pkg.catchmentId}</dd>
                          </div>
                          <div>
                            <dt>Tender reference</dt>
                            <dd>
                              {pkg.tender?.tenderNumber} ({pkg.tender?.publishedDate}) ·{' '}
                              {renderSafeExternalLink(pkg.tender?.officialSourceUrl, 'Portal')}
                            </dd>
                          </div>
                          <div>
                            <dt>Work order</dt>
                            <dd>
                              {pkg.workOrder?.workOrderNumber} ({pkg.workOrder?.issuedDate}) ·{' '}
                              {renderSafeExternalLink(pkg.workOrder?.officialSourceUrl, 'Portal')}
                            </dd>
                          </div>
                          <div>
                            <dt>Responsible contractor</dt>
                            <dd>{pkg.contractorName}</dd>
                          </div>
                          <div>
                            <dt>Scheduled work period</dt>
                            <dd>
                              {pkg.scheduledPeriod?.startDate} to {pkg.scheduledPeriod?.endDate}
                              {pkg.scheduledPeriod?.extendedEndDate
                                ? ` (Extended to ${pkg.scheduledPeriod.extendedEndDate})`
                                : ''}
                            </dd>
                          </div>
                          <div>
                            <dt>Pre / Post measurement unit</dt>
                            <dd>
                              Pre: {m.preWorkUnit} · Post: {m.postWorkUnit}
                              {m.hasUnitMismatch ? ' (MISMATCH — review required)' : ' (consistent)'}
                            </dd>
                          </div>
                          <div>
                            <dt>Planned quantity</dt>
                            <dd>
                              <strong>{m.plannedDisplay}</strong>
                              {m.isRevised ? ` (original baseline: ${m.originalPlannedDisplay})` : ''}
                            </dd>
                          </div>
                          <div>
                            <dt>Certified completed quantity</dt>
                            <dd>
                              <strong>{m.certifiedDisplay}</strong>
                              {m.completionRatio !== null ? ` (${m.completionRatio}% of revised planned)` : ''}
                            </dd>
                          </div>
                          <div>
                            <dt>Record provenance dates</dt>
                            <dd>
                              Published: {pkg.publicationDate} · Effective: {pkg.effectiveDate} · Last verified: {pkg.lastVerifiedDate}
                            </dd>
                          </div>
                        </dl>

                        {pkg.revisionHistory?.length > 1 && (
                          <div className="chs-drain-subbox">
                            <h5>Quantity revision history</h5>
                            <ul>
                              {pkg.revisionHistory.map((rev) => (
                                <li key={`${pkg.id}-${rev.version}`}>
                                  <strong>{rev.version}</strong> ({rev.effectiveDate}):{' '}
                                  {formatQuantityWithUnit(rev.plannedQuantity, rev.unit)} — {rev.note}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="chs-drain-subbox">
                          <h5>Official inspection &amp; completion evidence</h5>
                          {pkg.inspectionEvidence?.length > 0 ? (
                            <ul>
                              {pkg.inspectionEvidence.map((ev) => (
                                <li key={ev.id}>
                                  <strong>{ev.type}</strong> ({ev.publishedDate}) — {ev.summary}{' '}
                                  {renderSafeExternalLink(ev.officialSourceUrl, 'Source')}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="chs-drain-muted">
                              No inspection or completion evidence linked yet. Missing online evidence is
                              flagged for editorial review only, not as proof of incomplete work.
                            </p>
                          )}
                        </div>

                        {pkg.documentationFlags.needsEditorialReview && (
                          <div className="chs-drain-flag-box" role="note">
                            <h5>Flagged for editorial review ({pkg.documentationFlags.flagCount})</h5>
                            <ul>
                              {pkg.documentationFlags.flags.map((flag) => (
                                <li key={flag.code}>{flag.message}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === 'notices' && (
            <section
              id="drain-panel-notices"
              role="tabpanel"
              aria-labelledby="drain-tab-notices"
              className="chs-drain-panel"
            >
              <h2>Monsoon preparedness notices &amp; work extensions</h2>
              <p className="chs-drain-muted">
                Superseded notices remain visible for audit continuity and are clearly marked so older
                deadlines are not mistaken for active timelines.
              </p>
              <div className="chs-drain-stack">
                {workspaceData.notices.map((notice) => {
                  const freshness = evaluateRecordFreshness(notice, referenceDate);
                  return (
                    <article key={notice.id} className="chs-drain-card">
                      <div className="chs-drain-card-head">
                        <h3>{notice.title}</h3>
                        <div className="chs-drain-badges">
                          <span className={`chs-drain-badge ${freshness.isSuperseded ? 'chs-drain-badge-stale' : 'chs-drain-badge-amended'}`}>
                            {notice.status}
                          </span>
                          <span className="chs-drain-badge">{notice.type.replace('_', ' ')}</span>
                        </div>
                      </div>
                      <p className="chs-drain-text">{notice.reason}</p>
                      <p className="chs-drain-meta-line">
                        Jurisdiction: {notice.jurisdictionId} · Catchment: {notice.catchmentId}
                        {' · '}Packages: {notice.relatedPackageIds.join(', ')}
                      </p>
                      <p className="chs-drain-meta-line">
                        Original end date: {notice.originalEndDate}
                        {notice.extendedEndDate ? ` · Extended to: ${notice.extendedEndDate}` : ''}
                        {notice.supersededById ? ` · Superseded by: ${notice.supersededById}` : ''}
                      </p>
                      <p className="chs-drain-meta-line">
                        Published: {notice.publicationDate} · Effective: {notice.effectiveDate}
                        {' · '}Last verified: {notice.lastVerifiedDate} ·{' '}
                        {renderSafeExternalLink(notice.officialSourceUrl, 'Official portal')}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'checklist' && (
            <section
              id="drain-panel-checklist"
              role="tabpanel"
              aria-labelledby="drain-tab-checklist"
              className="chs-drain-panel"
            >
              <h2>Public checklist: measurement books &amp; completion certificates</h2>
              <p className="chs-drain-muted">
                Use this plain-language checklist to read published desilting records consistently.
                Checklist state is stored locally only when you enable consent below.
              </p>

              <div className="chs-drain-subbox chs-drain-consent-row">
                <label className="chs-drain-check">
                  <input
                    type="checkbox"
                    checked={persisted.consentGranted}
                    onChange={(e) => toggleConsent(e.target.checked)}
                  />
                  <span>Save non-identifying checklist progress and drafts on this device only</span>
                </label>
                {storageFeedback && <p className="chs-drain-muted">{storageFeedback}</p>}
              </div>

              <div className="chs-drain-progress-wrap">
                <div className="chs-drain-progress-label">
                  <span>Progress: {checkedCount} of {totalChecklist} items reviewed ({checklistPct}%)</span>
                  <div className="chs-drain-actions">
                    <button type="button" className="chs-drain-btn" onClick={handleExportChecklistMd}>
                      Export Markdown
                    </button>
                    <button type="button" className="chs-drain-btn" onClick={handleExportChecklistJson}>
                      Export JSON
                    </button>
                  </div>
                </div>
                <div className="chs-drain-progress-bar" role="progressbar" aria-valuenow={checklistPct} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${checklistPct}%` }} />
                </div>
              </div>

              <ul className="chs-drain-checklist">
                {workspaceData.checklist.map((item) => {
                  const checked = persisted.checkedChecklistIds.includes(item.id);
                  return (
                    <li key={item.id} className="chs-drain-card">
                      <label className="chs-drain-check chs-drain-check-block">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleChecklistItem(item.id)}
                        />
                        <span>
                          <strong>{item.title}</strong>{' '}
                          <span className="chs-drain-badge">{item.category}</span>
                          <span className="chs-drain-check-detail">{item.detail}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {activeTab === 'reports' && (
            <section
              id="drain-panel-reports"
              role="tabpanel"
              aria-labelledby="drain-tab-reports"
              className="chs-drain-panel"
            >
              <h2>Identity-free blocked drain reports &amp; duplicate groups</h2>
              <p className="chs-drain-muted">
                This form deliberately excludes name, phone, email, and ID fields. Personal identifiers
                pasted into free text are rejected before saving. Duplicate observations are grouped
                automatically by drain segment and observed date.
              </p>

              <form className="chs-drain-card chs-drain-report-form" onSubmit={handleSubmitReport} aria-label="Submit anonymous blocked drain observation">
                <h3>Log a blocked drain observation (anonymous)</h3>

                {reportErrors.length > 0 && (
                  <div className="chs-drain-banner chs-drain-banner-error" role="alert">
                    <ul>
                      {reportErrors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {reportSuccess && (
                  <div className="chs-drain-banner chs-drain-banner-success" role="status">
                    {reportSuccess}
                  </div>
                )}

                <div className="chs-drain-grid">
                  <div className="chs-drain-field">
                    <label htmlFor="report-jurisdiction">Municipal jurisdiction</label>
                    <select
                      id="report-jurisdiction"
                      value={reportDraft.jurisdictionId}
                      onChange={(e) => setReportDraft((prev) => ({ ...prev, jurisdictionId: e.target.value }))}
                    >
                      {workspaceData.jurisdictions.map((j) => (
                        <option key={j.id} value={j.id}>{j.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="chs-drain-field">
                    <label htmlFor="report-ward">Ward</label>
                    <input
                      id="report-ward"
                      type="text"
                      value={reportDraft.ward}
                      onChange={(e) => setReportDraft((prev) => ({ ...prev, ward: e.target.value }))}
                    />
                  </div>

                  <div className="chs-drain-field">
                    <label htmlFor="report-segment">Drain segment label</label>
                    <input
                      id="report-segment"
                      type="text"
                      value={reportDraft.drainSegmentLabel}
                      onChange={(e) => setReportDraft((prev) => ({ ...prev, drainSegmentLabel: e.target.value, drainId: '' }))}
                    />
                  </div>

                  <div className="chs-drain-field">
                    <label htmlFor="report-date">Observed date</label>
                    <input
                      id="report-date"
                      type="date"
                      value={reportDraft.observedDate}
                      onChange={(e) => setReportDraft((prev) => ({ ...prev, observedDate: e.target.value }))}
                    />
                  </div>

                  <div className="chs-drain-field">
                    <label htmlFor="report-type">Blockage type</label>
                    <select
                      id="report-type"
                      value={reportDraft.blockageType}
                      onChange={(e) => setReportDraft((prev) => ({ ...prev, blockageType: e.target.value }))}
                    >
                      {Object.entries(BLOCKAGE_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>{label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="chs-drain-field">
                    <label htmlFor="report-severity">Observed severity</label>
                    <select
                      id="report-severity"
                      value={reportDraft.severity}
                      onChange={(e) => setReportDraft((prev) => ({ ...prev, severity: e.target.value }))}
                    >
                      <option value="low">Low</option>
                      <option value="moderate">Moderate</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                </div>

                <div className="chs-drain-field">
                  <label htmlFor="report-location">Public landmark / text location description</label>
                  <input
                    id="report-location"
                    type="text"
                    placeholder="e.g. East service road culvert near market footbridge"
                    value={reportDraft.textLocationDescription}
                    onChange={(e) => setReportDraft((prev) => ({ ...prev, textLocationDescription: e.target.value }))}
                  />
                </div>

                <div className="chs-drain-field">
                  <label htmlFor="report-summary">Neutral observation summary (no names, phones, or IDs)</label>
                  <textarea
                    id="report-summary"
                    rows={3}
                    placeholder="Describe visible silt, waste, or standing water without personal details."
                    value={reportDraft.observationSummary}
                    onChange={(e) => setReportDraft((prev) => ({ ...prev, observationSummary: e.target.value }))}
                  />
                </div>

                <button type="submit" className="chs-drain-btn chs-drain-btn-primary">
                  Save anonymous observation
                </button>
              </form>

              <h3>Grouped observations by drain segment &amp; date ({groupedReports.length} groups)</h3>
              <div className="chs-drain-stack">
                {groupedReports.map((group) => (
                  <article key={group.groupKey} className="chs-drain-card">
                    <div className="chs-drain-card-head">
                      <h4>{group.drainSegmentLabel} — {group.observedDate}</h4>
                      <div className="chs-drain-badges">
                        <span className={`chs-drain-badge ${group.isDuplicateGroup ? 'chs-drain-badge-amended' : ''}`}>
                          {group.isDuplicateGroup
                            ? `Grouped duplicates (${group.reportCount} reports)`
                            : '1 report'}
                        </span>
                        <span className="chs-drain-badge">{group.jurisdictionId}</span>
                      </div>
                    </div>
                    <p className="chs-drain-meta-line">
                      Ward: {group.ward} · Blockage types: {group.blockageTypes.map((t) => BLOCKAGE_LABELS[t] || t).join(', ')}
                    </p>
                    <ul className="chs-drain-report-list">
                      {group.reports.map((rpt) => (
                        <li key={rpt.id}>
                          <strong>{rpt.severity}</strong> · {rpt.textLocationDescription} — {rpt.observationSummary}
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'sources' && (
            <section
              id="drain-panel-sources"
              role="tabpanel"
              aria-labelledby="drain-tab-sources"
              className="chs-drain-panel"
            >
              <h2>Authoritative source registry</h2>
              <div className="chs-drain-stack">
                {workspaceData.sources.map((src) => {
                  const freshness = evaluateRecordFreshness(src, referenceDate);
                  return (
                    <article key={src.id} className="chs-drain-card">
                      <div className="chs-drain-card-head">
                        <h3>{src.title}</h3>
                        <div className="chs-drain-badges">
                          <span className="chs-drain-badge">{src.version}</span>
                          <span className={`chs-drain-badge chs-drain-badge-${freshness.status}`}>
                            {freshness.label}
                          </span>
                        </div>
                      </div>
                      <p className="chs-drain-text">{src.notes}</p>
                      <p className="chs-drain-meta-line">
                        Jurisdiction: {src.jurisdictionName} · Scope: {src.wardScope}
                      </p>
                      <p className="chs-drain-meta-line">
                        Published: {src.publicationDate} · Effective: {src.effectiveDate}
                        {' · '}Last verified: {src.lastVerifiedDate} ·{' '}
                        {renderSafeExternalLink(src.officialSourceUrl, 'Visit official source')}
                      </p>
                      {src.supersededById && (
                        <p className="chs-drain-meta-line">
                          <strong>Superseded by:</strong> {src.supersededById}
                        </p>
                      )}
                      {src.supersedesId && (
                        <p className="chs-drain-meta-line">
                          <strong>Amends / supersedes:</strong> {src.supersedesId}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>

              <h2>Corrections &amp; source update audit trail</h2>
              <p className="chs-drain-meta-line">
                Chain integrity:{' '}
                <strong>{auditChainStatus.valid ? 'Verified intact' : `Broken (${auditChainStatus.reason})`}</strong>
              </p>
              <div className="chs-drain-table-wrap">
                <table className="chs-drain-table">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Action</th>
                      <th scope="col">Entity</th>
                      <th scope="col">Previous → Updated</th>
                      <th scope="col">Reason</th>
                      <th scope="col">Hash</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workspaceData.auditLog.map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.effectiveDate || entry.recordedAt.slice(0, 10)}</td>
                        <td>{entry.action}</td>
                        <td>{entry.entityId}</td>
                        <td>{entry.previousValue} → {entry.newValue}</td>
                        <td>{entry.reason}</td>
                        <td><code>{entry.entryHash?.slice(0, 10)}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      )}
    </div>
  );
}
