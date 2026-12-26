import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createDefaultCatalogPayload } from './catalog.js';
import './explorer.css';
import {
  buildAllPermitFlags,
  buildDashboardSummary,
  buildFacetOptions,
  buildOfficialNoticeTimeline,
  computeBoundaryDiff,
  exportPermitsToCsv,
  exportPermitsToRedactedJson,
  filterPermits,
  formatAccessibleBoundaryText,
  formatPrintableCitation,
} from './permitEngine.js';
import { validateCitizenObservation } from './privacy.js';
import {
  DEFAULT_STALE_AFTER_DAYS,
  MINERAL_LABELS,
  STATUS_LABELS,
  validateOfficialUrl,
} from './schemas.js';
import { loadLocalState, resetLocalState, saveLocalState } from './storage.js';

const TABS = [
  { id: 'directory', label: 'Permits Directory' },
  { id: 'boundary', label: 'Boundary & Notices' },
  { id: 'flags', label: 'Review Flags' },
  { id: 'glossary', label: 'Transport Pass Glossary' },
  { id: 'checklist', label: 'Complaint Checklist' },
  { id: 'observations', label: 'Citizen Observations' },
  { id: 'citation', label: 'Printable Citation' },
];

const INITIAL_FILTERS = {
  query: '',
  district: '',
  jurisdiction: '',
  mineralType: '',
  authority: '',
  status: '',
  flagCode: '',
  onlyNeedsReview: false,
};

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function SafeOfficialLink({ url, label, className = 'rsme-link' }) {
  const check = validateOfficialUrl(url);
  if (!check.valid) {
    return <span>Official URL unavailable ({check.reason})</span>;
  }
  return (
    <a
      href={check.normalizedUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {label}
    </a>
  );
}

function AccessibleBoundarySchematic({ permit }) {
  const pillars = permit.boundary?.pillars || [];
  const hasGeometry = pillars.length >= 2;
  const descId = `rsme-map-desc-${permit.id}`;
  const titleId = `rsme-map-title-${permit.id}`;
  const accessibleText = formatAccessibleBoundaryText(permit);

  if (!hasGeometry) {
    return (
      <div className="rsme-banner rsme-banner--warn" role="note">
        <strong>Boundary map coordinates unavailable.</strong> Text reference:{' '}
        {accessibleText}
      </div>
    );
  }

  const lats = pillars.map((p) => p.lat);
  const lngs = pillars.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = maxLat - minLat || 0.001;
  const lngSpan = maxLng - minLng || 0.001;

  const points = pillars.map((p) => {
    const x = 48 + ((p.lng - minLng) / lngSpan) * 424;
    const y = 188 - ((p.lat - minLat) / latSpan) * 144;
    return { ...p, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const polygonPoints = points.map((pt) => `${pt.x},${pt.y}`).join(' ');

  return (
    <div className="rsme-map-box">
      <p style={{ margin: 0, fontSize: '0.86rem' }}>
        <strong>Schematic Boundary Preview</strong> (not a survey-grade GIS map; verify against the original government PDF).
      </p>
      <svg
        className="rsme-map-svg"
        viewBox="0 0 520 225"
        role="img"
        aria-labelledby={titleId}
        aria-describedby={descId}
      >
        <title id={titleId}>{`Schematic boundary preview for ${permit.id}`}</title>
        <desc id={descId}>{accessibleText}</desc>
        <rect x="8" y="8" width="504" height="209" rx="10" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
        <text x="20" y="28" fill="#94a3b8" fontSize="11">N ↑ (schematic orientation)</text>
        {pillars.length >= 3 ? (
          <polygon
            points={polygonPoints}
            fill="rgba(56, 189, 248, 0.22)"
            stroke="#38bdf8"
            strokeWidth="2.5"
          />
        ) : (
          <polyline
            points={polygonPoints}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        )}
        {points.map((pt) => (
          <g key={pt.label}>
            <circle cx={pt.x} cy={pt.y} r="5.5" fill="#facc15" stroke="#0f172a" strokeWidth="1.5" />
            <text x={pt.x + 8} y={pt.y - 6} fill="#f8fafc" fontSize="11" fontWeight="700">
              {pt.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function RiverSandMiningPermitExplorer({
  dataLoader = null,
  referenceDate = null,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
}) {
  const defaultPayload = useMemo(() => createDefaultCatalogPayload(), []);
  const [loadState, setLoadState] = useState(dataLoader ? 'loading' : 'ready');
  const [loadError, setLoadError] = useState('');
  const [payload, setPayload] = useState(dataLoader ? null : defaultPayload);

  const [localState, setLocalState] = useState(() => loadLocalState());
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [selectedPermitId, setSelectedPermitId] = useState(
    defaultPayload.permits[0]?.id || ''
  );
  const [flagSeverityFilter, setFlagSeverityFilter] = useState('');
  const [textOnlyMap, setTextOnlyMap] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  // Citizen observation form state
  const [obsPermitId, setObsPermitId] = useState(defaultPayload.permits[0]?.id || '');
  const [obsDate, setObsDate] = useState(defaultPayload.meta.referenceDate);
  const [obsLandmark, setObsLandmark] = useState('');
  const [obsSummary, setObsSummary] = useState('');
  const [obsFeedback, setObsFeedback] = useState(null);

  const [reviewDraftNote, setReviewDraftNote] = useState('');
  const [copyMessage, setCopyMessage] = useState('');

  const tabRefs = useRef({});

  const fetchCatalog = async (loaderFn) => {
    setLoadState('loading');
    setLoadError('');
    try {
      const result = await loaderFn();
      if (!result || !Array.isArray(result.permits)) {
        throw new Error('Source returned an invalid or empty permit catalog payload.');
      }
      setPayload(result);
      setSelectedPermitId(result.permits[0]?.id || '');
      setObsPermitId(result.permits[0]?.id || '');
      setLoadState('ready');
      setAnnouncement(`Loaded ${result.permits.length} official disclosure records.`);
    } catch (err) {
      setLoadState('error');
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to retrieve the official minor mineral disclosure source.'
      );
      setAnnouncement('Failed to load disclosure catalog. Recovery options are available.');
    }
  };

  useEffect(() => {
    if (!dataLoader) return undefined;
    let active = true;
    (async () => {
      setLoadState('loading');
      setLoadError('');
      try {
        const result = await dataLoader();
        if (!active) return;
        if (!result || !Array.isArray(result.permits)) {
          throw new Error('Source returned an invalid or empty permit catalog payload.');
        }
        setPayload(result);
        setSelectedPermitId(result.permits[0]?.id || '');
        setObsPermitId(result.permits[0]?.id || '');
        setLoadState('ready');
      } catch (err) {
        if (!active) return;
        setLoadState('error');
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to retrieve the official minor mineral disclosure source.'
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [dataLoader]);

  const activePayload = payload || defaultPayload;
  const effectiveReferenceDate =
    referenceDate || activePayload.meta?.referenceDate || '2026-12-26';

  const permits = useMemo(() => activePayload.permits || [], [activePayload.permits]);
  const glossary = activePayload.glossary || [];
  const checklist = activePayload.checklist || [];
  const seedObservations = useMemo(
    () => activePayload.seedObservations || [],
    [activePayload.seedObservations]
  );
  const allObservations = useMemo(
    () => [...(localState.observations || []), ...seedObservations],
    [localState.observations, seedObservations]
  );

  const { byPermitId: flagsByPermitId, queue: flagQueue, overlaps } = useMemo(
    () => buildAllPermitFlags(permits, effectiveReferenceDate, staleAfterDays),
    [permits, effectiveReferenceDate, staleAfterDays]
  );

  const facets = useMemo(() => buildFacetOptions(permits), [permits]);
  const filteredPermits = useMemo(
    () => filterPermits(permits, filters, flagsByPermitId),
    [permits, filters, flagsByPermitId]
  );
  const summary = useMemo(
    () => buildDashboardSummary(permits, flagQueue, allObservations, overlaps),
    [permits, flagQueue, allObservations, overlaps]
  );

  const selectedPermit =
    permits.find((p) => p.id === selectedPermitId) || permits[0] || null;
  const selectedPermitFlags = useMemo(
    () => (selectedPermit ? flagsByPermitId[selectedPermit.id] || [] : []),
    [selectedPermit, flagsByPermitId]
  );
  const selectedTimeline = useMemo(
    () => (selectedPermit ? buildOfficialNoticeTimeline(selectedPermit) : []),
    [selectedPermit]
  );
  const selectedDiff = useMemo(
    () => (selectedPermit ? computeBoundaryDiff(selectedPermit) : { hasChanges: false, changes: [] }),
    [selectedPermit]
  );
  const selectedObservations = useMemo(
    () => allObservations.filter((obs) => obs.permitId === selectedPermit?.id),
    [allObservations, selectedPermit]
  );
  const printableCitationText = useMemo(
    () =>
      selectedPermit
        ? formatPrintableCitation(selectedPermit, selectedPermitFlags, effectiveReferenceDate)
        : '',
    [selectedPermit, selectedPermitFlags, effectiveReferenceDate]
  );

  const visibleFlags = useMemo(
    () =>
      flagSeverityFilter
        ? flagQueue.filter((f) => f.severity === flagSeverityFilter)
        : flagQueue,
    [flagQueue, flagSeverityFilter]
  );

  const checklistCompletedCount = checklist.filter(
    (item) => Boolean(localState.checklistState?.[item.id])
  ).length;
  const checklistPct =
    checklist.length > 0
      ? Math.round((checklistCompletedCount / checklist.length) * 100)
      : 0;

  const updateLocal = (next) => {
    setLocalState(next);
    saveLocalState(next);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    setAnnouncement(`Switched to ${nextTab.label} tab.`);
    tabRefs.current[nextTab.id]?.focus();
  };

  const selectPermitAndOpenTab = (permitId, targetTab) => {
    setSelectedPermitId(permitId);
    setObsPermitId(permitId);
    setActiveTab(targetTab);
    setAnnouncement(`Selected permit ${permitId} in ${targetTab} view.`);
  };

  const handleObservationSubmit = (event) => {
    event.preventDefault();
    const validation = validateCitizenObservation({
      permitId: obsPermitId,
      observedDate: obsDate,
      landmarkRef: obsLandmark,
      summary: obsSummary,
    });
    if (!validation.valid) {
      setObsFeedback({ type: 'error', messages: validation.errors });
      setAnnouncement('Observation not saved. Review the privacy and validation guidance.');
      return;
    }

    const next = {
      ...localState,
      observations: [validation.record, ...(localState.observations || [])],
    };
    updateLocal(next);
    setObsLandmark('');
    setObsSummary('');
    setObsFeedback({
      type: 'success',
      messages: [
        'Saved locally as an unverified citizen observation. Official permit records were not modified.',
        ...(validation.redactions.length > 0
          ? [
              `Automatically redacted sensitive patterns: ${validation.redactions
                .map((r) => `${r.type} (${r.count})`)
                .join(', ')}.`,
            ]
          : []),
      ],
    });
    setAnnouncement('Saved unverified citizen observation locally.');
  };

  const handleDeleteLocalObservation = (obsId) => {
    const next = {
      ...localState,
      observations: (localState.observations || []).filter((item) => item.id !== obsId),
    };
    updateLocal(next);
    setAnnouncement('Removed local observation.');
  };

  const handleToggleChecklistItem = (itemId) => {
    const next = {
      ...localState,
      checklistState: {
        ...(localState.checklistState || {}),
        [itemId]: !localState.checklistState?.[itemId],
      },
    };
    updateLocal(next);
  };

  const handleSaveReviewNote = (permitId) => {
    if (!reviewDraftNote.trim()) return;
    const next = {
      ...localState,
      reviewNotes: {
        ...(localState.reviewNotes || {}),
        [permitId]: {
          note: reviewDraftNote.trim(),
          savedAtRefDate: effectiveReferenceDate,
        },
      },
    };
    updateLocal(next);
    setReviewDraftNote('');
    setAnnouncement(`Saved local human-review note for ${permitId}.`);
  };

  const handleCopyCitation = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(printableCitationText);
        setCopyMessage('Citation copied to clipboard.');
      } else {
        setCopyMessage('Clipboard unavailable in this browser. Select the citation text below to copy.');
      }
    } catch {
      setCopyMessage('Could not copy automatically. Select the citation text below to copy.');
    }
  };

  if (loadState === 'loading') {
    return (
      <main className="rsme-root">
        <div className="rsme-banner" role="status" aria-live="polite">
          <h1>River Sand Mining Permit Boundary &amp; Transport Pass Disclosure Explorer</h1>
          <p>Loading officially disclosed minor mineral permits and checking boundary provenance…</p>
        </div>
      </main>
    );
  }

  if (loadState === 'error') {
    return (
      <main className="rsme-root">
        <header className="rsme-header">
          <p className="rsme-kicker">Issue #6223 · Source Retrieval Issue</p>
          <h1>River Sand Mining Permit Boundary &amp; Transport Pass Disclosure Explorer</h1>
        </header>
        <section className="rsme-banner rsme-banner--error" role="alert">
          <h2>Official disclosure source could not be retrieved</h2>
          <p>{loadError}</p>
          <p>
            <strong>Recovery options:</strong> Retry loading from the configured source, or switch to the bundled illustrative reference snapshot to review the navigation workflows and complaint checklist.
          </p>
          <div className="rsme-toolbar">
            {dataLoader && (
              <button
                type="button"
                className="rsme-btn rsme-btn--primary"
                onClick={() => fetchCatalog(dataLoader)}
              >
                Retry source retrieval
              </button>
            )}
            <button
              type="button"
              className="rsme-btn"
              onClick={() => {
                setPayload(defaultPayload);
                setSelectedPermitId(defaultPayload.permits[0]?.id || '');
                setLoadState('ready');
                setAnnouncement('Loaded bundled illustrative reference snapshot.');
              }}
            >
              Load bundled illustrative snapshot
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="rsme-root">
      <div className="rsme-top-row rsme-no-print">
        <Link to="/learn" className="rsme-back">
          ← Back to civic learning tools
        </Link>
        <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary, #cbd5e1)' }}>
          Ref. date: <strong>{effectiveReferenceDate}</strong> · Last checked:{' '}
          <strong>{activePayload.meta?.lastCheckedDate || 'Not recorded'}</strong>
        </span>
      </div>

      <header className="rsme-header">
        <p className="rsme-kicker">Minor Mineral Public Disclosure Navigator · #6223</p>
        <h1>River Sand Mining Permit Boundary &amp; Transport Pass Disclosure Explorer</h1>
        <p className="rsme-lead">
          Navigate published river sand and minor mineral lease boundaries, verbatim permitted periods and areas, official notice timelines, transport pass terminology, and complaint preparation checklists — while keeping unverified citizen observations and sensitive enforcement details strictly separate.
        </p>

        <div className="rsme-banner rsme-banner--warn" role="note">
          <strong>Illustrative Reference Notice:</strong>{' '}
          {activePayload.meta?.editorialDisclaimer}
        </div>
        <div className="rsme-banner rsme-banner--privacy" role="note">
          <strong>Privacy &amp; Safety Guard:</strong> Never publish personal vehicle registration numbers, driver identities, phone numbers, patrol timings, checkpost shifts, or informant details. Citizen observations remain local and unverified.
        </div>
      </header>

      <section aria-label="Disclosure summary counts" className="rsme-kpi-grid rsme-no-print">
        <div className="rsme-kpi">
          <span className="rsme-kpi-label">Official Records</span>
          <span className="rsme-kpi-value">{summary.totalPermits}</span>
        </div>
        <div className="rsme-kpi">
          <span className="rsme-kpi-label">Active / Renewed / Amended</span>
          <span className="rsme-kpi-value">{summary.activeCount}</span>
        </div>
        <div className="rsme-kpi">
          <span className="rsme-kpi-label">Critical Review Flags</span>
          <span className="rsme-kpi-value">{summary.criticalFlags}</span>
        </div>
        <div className="rsme-kpi">
          <span className="rsme-kpi-label">Overlapping Lease Pairs</span>
          <span className="rsme-kpi-value">{summary.overlapPairs}</span>
        </div>
        <div className="rsme-kpi">
          <span className="rsme-kpi-label">Unverified Citizen Notes</span>
          <span className="rsme-kpi-value">{summary.unverifiedObservations}</span>
        </div>
      </section>

      <div role="status" aria-live="polite" className="rsme-sr-live rsme-no-print">
        {announcement}
      </div>

      <div role="tablist" aria-label="Explorer sections" className="rsme-tablist rsme-no-print">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            type="button"
            role="tab"
            className="rsme-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => {
              setActiveTab(tab.id);
              setAnnouncement(`Opened ${tab.label}.`);
            }}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PERMITS DIRECTORY */}
      {activeTab === 'directory' && (
        <section id="panel-directory" role="tabpanel" aria-labelledby="tab-directory">
          <h2>Official Minor Mineral Permits Index</h2>
          <p>
            Permitted periods and area figures are shown <strong>verbatim as published</strong>. Derived review flags highlight missing maps, unit discrepancies, stale verification, unavailable links, or overlapping leases without changing official text.
          </p>

          <form
            className="rsme-filters"
            aria-label="Filter permits"
            onSubmit={(e) => e.preventDefault()}
          >
            <div className="rsme-field">
              <label htmlFor="rsme-search">Search ID, river, survey, or village</label>
              <input
                id="rsme-search"
                type="search"
                className="rsme-input"
                value={filters.query}
                onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                placeholder="e.g. Godavari, Gata-72, Nashik"
              />
            </div>

            <div className="rsme-field">
              <label htmlFor="rsme-district-filter">District</label>
              <select
                id="rsme-district-filter"
                className="rsme-select"
                value={filters.district}
                onChange={(e) => setFilters({ ...filters, district: e.target.value })}
              >
                <option value="">All districts</option>
                {facets.districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="rsme-field">
              <label htmlFor="rsme-mineral-filter">Mineral Type</label>
              <select
                id="rsme-mineral-filter"
                className="rsme-select"
                value={filters.mineralType}
                onChange={(e) => setFilters({ ...filters, mineralType: e.target.value })}
              >
                <option value="">All mineral types</option>
                {facets.mineralTypes.map((m) => (
                  <option key={m} value={m}>{MINERAL_LABELS[m] || m}</option>
                ))}
              </select>
            </div>

            <div className="rsme-field">
              <label htmlFor="rsme-authority-filter">Issuing Authority</label>
              <select
                id="rsme-authority-filter"
                className="rsme-select"
                value={filters.authority}
                onChange={(e) => setFilters({ ...filters, authority: e.target.value })}
              >
                <option value="">All authorities</option>
                {facets.authorities.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>

            <div className="rsme-field">
              <label htmlFor="rsme-status-filter">Status</label>
              <select
                id="rsme-status-filter"
                className="rsme-select"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <option value="">All statuses</option>
                {facets.statuses.map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s] || s}</option>
                ))}
              </select>
            </div>

            <div className="rsme-field">
              <label htmlFor="rsme-flag-filter">Review Flag</label>
              <select
                id="rsme-flag-filter"
                className="rsme-select"
                value={filters.flagCode}
                onChange={(e) => setFilters({ ...filters, flagCode: e.target.value })}
              >
                <option value="">All records</option>
                <option value="OVERLAPPING_LEASE">Overlapping lease</option>
                <option value="CHANGED_BOUNDARY">Changed boundary</option>
                <option value="INCONSISTENT_AREA_UNIT">Inconsistent area unit</option>
                <option value="MISSING_MAP">Missing map</option>
                <option value="UNAVAILABLE_SOURCE">Unavailable source</option>
                <option value="STALE_VERIFICATION">Stale verification</option>
                <option value="CANCELLED_PERMIT">Cancelled permit</option>
              </select>
            </div>

            <div className="rsme-checkbox-row">
              <input
                id="rsme-needs-review"
                type="checkbox"
                className="rsme-checkbox"
                checked={filters.onlyNeedsReview}
                onChange={(e) =>
                  setFilters({ ...filters, onlyNeedsReview: e.target.checked })
                }
              />
              <label htmlFor="rsme-needs-review">Only records needing human review</label>
            </div>
          </form>

          <div className="rsme-toolbar">
            <span>
              Showing <strong>{filteredPermits.length}</strong> of {permits.length} official permit records.
            </span>
            <button
              type="button"
              className="rsme-btn"
              onClick={() => {
                setFilters(INITIAL_FILTERS);
                setAnnouncement('Filters reset.');
              }}
            >
              Reset filters
            </button>
            <button
              type="button"
              className="rsme-btn"
              onClick={() => {
                triggerDownload(
                  'river-sand-permits-redacted.csv',
                  exportPermitsToCsv(filteredPermits, flagsByPermitId),
                  'text/csv;charset=utf-8'
                );
                setAnnouncement('Exported formula-safe CSV of filtered official permits.');
              }}
            >
              Export CSV (redacted)
            </button>
            <button
              type="button"
              className="rsme-btn"
              onClick={() => {
                triggerDownload(
                  'river-sand-permits-redacted.json',
                  exportPermitsToRedactedJson(
                    filteredPermits,
                    flagsByPermitId,
                    effectiveReferenceDate
                  ),
                  'application/json;charset=utf-8'
                );
                setAnnouncement('Exported redacted JSON of filtered official permits.');
              }}
            >
              Export JSON (redacted)
            </button>
          </div>

          {filteredPermits.length === 0 ? (
            <div className="rsme-empty">
              <h3>No permits match your current filters</h3>
              <p>Try clearing a district, mineral type, or review flag filter to view available records.</p>
              <button
                type="button"
                className="rsme-btn rsme-btn--primary"
                onClick={() => setFilters(INITIAL_FILTERS)}
              >
                Show all permits
              </button>
            </div>
          ) : (
            <div className="rsme-card-grid">
              {filteredPermits.map((permit) => {
                const pFlags = flagsByPermitId[permit.id] || [];
                const isSelected = permit.id === selectedPermit?.id;
                return (
                  <article
                    key={permit.id}
                    className={`rsme-card ${isSelected ? 'rsme-card--selected' : ''}`}
                    aria-label={`${permit.id} ${permit.leaseName}`}
                  >
                    <div className="rsme-card-header">
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-main, #38bdf8)' }}>
                          {permit.id} · Official Record
                        </div>
                        <h3>{permit.leaseName}</h3>
                      </div>
                      <span className={`rsme-badge rsme-badge--${permit.status}`}>
                        {STATUS_LABELS[permit.status] || permit.status}
                      </span>
                    </div>

                    <dl className="rsme-meta-list">
                      <dt>Jurisdiction</dt>
                      <dd>{permit.jurisdiction}</dd>
                      <dt>District</dt>
                      <dd>{permit.district}</dd>
                      <dt>Mineral Type</dt>
                      <dd>{MINERAL_LABELS[permit.mineralType] || permit.mineralType}</dd>
                      <dt>Issuing Authority</dt>
                      <dd>{permit.issuingAuthority}</dd>
                      <dt>Period (verbatim)</dt>
                      <dd>{permit.publishedPeriodText}</dd>
                      <dt>Area (verbatim)</dt>
                      <dd>{permit.publishedAreaText}</dd>
                      <dt>Publication Date</dt>
                      <dd>{permit.publicationDate || 'Not published'}</dd>
                      <dt>Effective Date</dt>
                      <dd>{permit.effectiveDate || permit.effectiveStart || 'Not published'}</dd>
                      <dt>Last Verified</dt>
                      <dd>
                        {permit.lastVerifiedDate || 'Not recorded'}{' '}
                        {permit.sourceStatus !== 'verified' && (
                          <span className={`rsme-badge rsme-badge--${permit.sourceStatus}`}>
                            {permit.sourceStatus}
                          </span>
                        )}
                      </dd>
                      <dt>Official Source</dt>
                      <dd>
                        <SafeOfficialLink url={permit.sourceUrl} label={permit.sourceDocumentRef || 'Official disclosure link'} />
                      </dd>
                    </dl>

                    {pFlags.length > 0 && (
                      <div className="rsme-badges" aria-label="Automated review flags">
                        {pFlags.map((flag) => (
                          <span
                            key={flag.id}
                            className={`rsme-badge rsme-badge--${flag.severity}`}
                          >
                            {flag.code.replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="rsme-toolbar" style={{ margin: '0.25rem 0 0' }}>
                      <button
                        type="button"
                        className="rsme-btn rsme-btn--primary"
                        onClick={() => selectPermitAndOpenTab(permit.id, 'boundary')}
                      >
                        Boundary &amp; notices
                      </button>
                      <button
                        type="button"
                        className="rsme-btn"
                        onClick={() => selectPermitAndOpenTab(permit.id, 'citation')}
                      >
                        Print citation
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: BOUNDARY & NOTICES */}
      {activeTab === 'boundary' && selectedPermit && (
        <section id="panel-boundary" role="tabpanel" aria-labelledby="tab-boundary">
          <div className="rsme-toolbar">
            <label htmlFor="rsme-permit-selector" style={{ fontWeight: 700 }}>
              Inspect permit:
            </label>
            <select
              id="rsme-permit-selector"
              className="rsme-select"
              value={selectedPermit.id}
              onChange={(e) => {
                setSelectedPermitId(e.target.value);
                setObsPermitId(e.target.value);
              }}
            >
              {permits.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.leaseName}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="rsme-btn"
              onClick={() => setTextOnlyMap((v) => !v)}
            >
              {textOnlyMap ? 'Show schematic preview' : 'Text-only boundary mode'}
            </button>
          </div>

          <h2>
            {selectedPermit.id}: {selectedPermit.leaseName}
          </h2>
          <p>
            <strong>River / Stretch:</strong> {selectedPermit.boundary?.riverName || 'Not specified'} ({selectedPermit.boundary?.bank || 'Bank not specified'}) — {selectedPermit.boundary?.reachDescription}
          </p>

          {selectedPermitFlags.length > 0 && (
            <div className="rsme-banner rsme-banner--warn">
              <strong>Active review flags for this permit:</strong>
              <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.25rem' }}>
                {selectedPermitFlags.map((flag) => (
                  <li key={flag.id}>
                    <strong>{flag.title}:</strong> {flag.description}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!textOnlyMap && <AccessibleBoundarySchematic permit={selectedPermit} />}

          <div className="rsme-card" style={{ marginBottom: '1rem' }}>
            <h3>Accessible Text Boundary Description</h3>
            <p style={{ margin: 0 }}>{formatAccessibleBoundaryText(selectedPermit)}</p>
          </div>

          <div className="rsme-table-wrap" style={{ marginBottom: '1rem' }}>
            <table className="rsme-table">
              <caption>Published Pillar Coordinates &amp; Boundary References</caption>
              <thead>
                <tr>
                  <th scope="col">Pillar</th>
                  <th scope="col">Latitude</th>
                  <th scope="col">Longitude</th>
                  <th scope="col">Published Note</th>
                </tr>
              </thead>
              <tbody>
                {(selectedPermit.boundary?.pillars || []).length === 0 ? (
                  <tr>
                    <td colSpan={4}>No pillar coordinates published in this extract. Flagged for human review.</td>
                  </tr>
                ) : (
                  selectedPermit.boundary.pillars.map((p) => (
                    <tr key={p.label}>
                      <th scope="row">{p.label}</th>
                      <td>{p.lat}</td>
                      <td>{p.lng}</td>
                      <td>{p.note || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="rsme-table-wrap" style={{ marginBottom: '1rem' }}>
            <table className="rsme-table">
              <caption>Original Government Map Sheets &amp; Boundary Documents</caption>
              <thead>
                <tr>
                  <th scope="col">Document</th>
                  <th scope="col">Ref. No.</th>
                  <th scope="col">Published Date</th>
                  <th scope="col">Availability</th>
                  <th scope="col">Source Link</th>
                </tr>
              </thead>
              <tbody>
                {(selectedPermit.documents || []).map((doc) => (
                  <tr key={doc.id}>
                    <th scope="row">{doc.title}</th>
                    <td>{doc.referenceNumber || '—'}</td>
                    <td>{doc.publishedDate || 'Not published'}</td>
                    <td>
                      <span className={`rsme-badge rsme-badge--${doc.availability}`}>
                        {doc.availability}
                      </span>
                    </td>
                    <td>
                      {doc.availability === 'missing' ? (
                        'Missing from official disclosure'
                      ) : (
                        <SafeOfficialLink url={doc.url} label="Open government document" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selectedDiff.hasChanges && (
            <section className="rsme-card" style={{ marginBottom: '1rem' }}>
              <h3>Amended / Changed Boundary Comparison</h3>
              <p style={{ margin: 0 }}>
                Comparing <strong>{selectedDiff.originalReference}</strong> ({selectedDiff.originalEffectiveDate}) against latest revision <strong>{selectedDiff.latestReference}</strong> ({selectedDiff.latestEffectiveDate}).
              </p>
              <div className="rsme-table-wrap">
                <table className="rsme-table">
                  <caption>Changes between original grant and latest boundary revision</caption>
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Before (Superseded)</th>
                      <th scope="col">After (Current)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDiff.changes.map((ch) => (
                      <tr key={ch.field}>
                        <th scope="row">{ch.field}</th>
                        <td>{ch.before}</td>
                        <td>{ch.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <h3>Official Notice Timeline (Facts Only)</h3>
          <p style={{ fontSize: '0.88rem' }}>
            Contains strictly official government notices. Unverified citizen observations are excluded from this timeline.
          </p>
          <ol className="rsme-timeline">
            {selectedTimeline.map((notice) => (
              <li
                key={notice.id}
                className={`rsme-timeline-item ${notice.isSuperseded ? 'rsme-timeline-item--superseded' : ''}`}
              >
                <div className="rsme-card-header">
                  <strong>{notice.title}</strong>
                  <div className="rsme-badges">
                    <span className="rsme-badge rsme-badge--info">{notice.noticeTypeLabel}</span>
                    {notice.isSuperseded && (
                      <span className="rsme-badge rsme-badge--superseded">Superseded</span>
                    )}
                  </div>
                </div>
                <p style={{ margin: '0.35rem 0' }}>{notice.summary}</p>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary, #cbd5e1)' }}>
                  Ref: <strong>{notice.referenceNumber}</strong> · Published: {notice.publicationDate || 'N/A'} · Effective: {notice.effectiveDate || 'N/A'} ·{' '}
                  <SafeOfficialLink url={notice.sourceUrl} label="Original notice" />
                </div>
              </li>
            ))}
          </ol>

          <div className="rsme-banner" role="note">
            <strong>Separate Layer — Unverified Citizen Notes ({selectedObservations.length}):</strong>{' '}
            {selectedObservations.length === 0
              ? 'No local citizen observations recorded for this permit.'
              : 'View them in the Citizen Observations tab. They do not change the official status or timeline above.'}
          </div>
        </section>
      )}

      {/* TAB 3: HUMAN REVIEW FLAGS */}
      {activeTab === 'flags' && (
        <section id="panel-flags" role="tabpanel" aria-labelledby="tab-flags">
          <h2>Human Review Queue (Derived Checks)</h2>
          <p>
            Flags are generated deterministically from official records to surface missing maps, inconsistent area units, overlapping leases, changed boundaries, cancelled/suspended permits, unavailable sources, and stale verification dates.
          </p>
          <div className="rsme-toolbar">
            <label htmlFor="rsme-severity-filter">Filter by severity:</label>
            <select
              id="rsme-severity-filter"
              className="rsme-select"
              value={flagSeverityFilter}
              onChange={(e) => setFlagSeverityFilter(e.target.value)}
            >
              <option value="">All severities ({flagQueue.length})</option>
              <option value="critical">Critical</option>
              <option value="warning">Warning</option>
              <option value="info">Info</option>
            </select>
          </div>

          <div className="rsme-card-grid">
            {visibleFlags.map((flag) => (
              <article key={flag.id} className="rsme-card">
                <div className="rsme-card-header">
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{flag.permitId} · {flag.district}</div>
                    <h3>{flag.title}</h3>
                  </div>
                  <span className={`rsme-badge rsme-badge--${flag.severity}`}>
                    {flag.severity}
                  </span>
                </div>
                <p style={{ margin: 0 }}>{flag.description}</p>
                <p style={{ margin: 0, fontSize: '0.86rem' }}>
                  <strong>Recommended review action:</strong> {flag.recommendedAction}
                </p>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary, #cbd5e1)' }}>
                  Ref: {flag.documentRef}
                </p>
                <button
                  type="button"
                  className="rsme-btn"
                  onClick={() => selectPermitAndOpenTab(flag.permitId, 'boundary')}
                >
                  Open permit record
                </button>
              </article>
            ))}
          </div>

          {selectedPermit && (
            <div className="rsme-card" style={{ marginTop: '1rem' }}>
              <h3>Local Reviewer Note for {selectedPermit.id}</h3>
              <p style={{ margin: 0, fontSize: '0.86rem' }}>
                Stored only in this browser for review tracking; does not resolve official portal discrepancies.
              </p>
              {localState.reviewNotes?.[selectedPermit.id] && (
                <p style={{ margin: 0 }}>
                  <strong>Saved note ({localState.reviewNotes[selectedPermit.id].savedAtRefDate}):</strong>{' '}
                  {localState.reviewNotes[selectedPermit.id].note}
                </p>
              )}
              <div className="rsme-field">
                <label htmlFor="rsme-review-note">Add or update local review note</label>
                <textarea
                  id="rsme-review-note"
                  className="rsme-textarea"
                  value={reviewDraftNote}
                  onChange={(e) => setReviewDraftNote(e.target.value)}
                  placeholder="Example: Requested signed PDF map from District Office public counter."
                />
              </div>
              <div>
                <button
                  type="button"
                  className="rsme-btn rsme-btn--primary"
                  onClick={() => handleSaveReviewNote(selectedPermit.id)}
                >
                  Save local note
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: TRANSPORT PASS GLOSSARY */}
      {activeTab === 'glossary' && (
        <section id="panel-glossary" role="tabpanel" aria-labelledby="tab-glossary">
          <h2>Transport Pass &amp; Royalty Terminology (Plain Language)</h2>
          <p>
            No rupee rates, validity hours, or state-specific fee percentages are invented here. Always confirm active statutory rules on the official portal linked on each permit.
          </p>
          <div className="rsme-card-grid">
            {glossary.map((item) => (
              <article key={item.id} className="rsme-card">
                <h3>{item.term}</h3>
                <p style={{ margin: 0 }}>{item.plainMeaning}</p>
                <p style={{ margin: 0, fontSize: '0.86rem' }}>
                  <strong>Jurisdiction note:</strong> {item.jurisdictionNote}
                </p>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--accent-main, #38bdf8)' }}>
                  <strong>How to verify:</strong> {item.officialCheck}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB 5: COMPLAINT CHECKLIST */}
      {activeTab === 'checklist' && (
        <section id="panel-checklist" role="tabpanel" aria-labelledby="tab-checklist">
          <h2>Official-Channel Complaint Preparation Checklist</h2>
          <p>
            Progress is saved locally in your browser. This tool intentionally omits unverified phone numbers, emails, or helpline claims — use the official government link attached to the selected permit.
          </p>
          {selectedPermit && (
            <div className="rsme-banner">
              <strong>Selected Permit:</strong> {selectedPermit.id} — {selectedPermit.leaseName} ({selectedPermit.issuingAuthority}).{' '}
              <SafeOfficialLink url={selectedPermit.sourceUrl} label="Verify official portal link" />
            </div>
          )}

          <div>
            <strong>
              Checklist progress: {checklistCompletedCount} of {checklist.length} steps ({checklistPct}%)
            </strong>
            <div className="rsme-progress" role="progressbar" aria-valuenow={checklistPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="rsme-progress-fill" style={{ width: `${checklistPct}%` }} />
            </div>
          </div>

          <ul className="rsme-checklist">
            {checklist.map((item) => {
              const checked = Boolean(localState.checklistState?.[item.id]);
              return (
                <li key={item.id} className="rsme-check-item">
                  <input
                    id={`chk-${item.id}`}
                    type="checkbox"
                    className="rsme-checkbox"
                    checked={checked}
                    onChange={() => handleToggleChecklistItem(item.id)}
                  />
                  <div>
                    <label htmlFor={`chk-${item.id}`} style={{ fontWeight: 700, cursor: 'pointer' }}>
                      {item.label}
                    </label>
                    <div style={{ fontSize: '0.82rem', color: 'var(--accent-main, #38bdf8)' }}>
                      {item.category}
                    </div>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.86rem' }}>{item.guidance}</p>
                  </div>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            className="rsme-btn"
            onClick={() => {
              updateLocal({ ...localState, checklistState: {} });
              setAnnouncement('Checklist reset.');
            }}
          >
            Reset checklist
          </button>
        </section>
      )}

      {/* TAB 6: CITIZEN OBSERVATIONS (SEPARATED LAYER) */}
      {activeTab === 'observations' && (
        <section id="panel-observations" role="tabpanel" aria-labelledby="tab-observations">
          <h2>Unverified Citizen Observations (Local Only)</h2>
          <div className="rsme-banner rsme-banner--warn" role="note">
            <strong>Strict Separation:</strong> Entries here are <em>unverified</em>, stored only in this browser, and <strong>never modify official permit status, boundaries, or timelines</strong>. Vehicle registration plates, phones, emails, Aadhaar, PAN, and high-precision personal GPS coordinates are automatically redacted; raid schedules, checkpost shifts, informant names, and accusatory legal claims are blocked.
          </div>

          <form className="rsme-card" onSubmit={handleObservationSubmit} style={{ marginBottom: '1rem' }}>
            <h3>Log a Privacy-Safe Local Observation</h3>
            <div className="rsme-filters" style={{ border: 0, padding: 0, margin: 0, background: 'transparent' }}>
              <div className="rsme-field">
                <label htmlFor="rsme-obs-permit">Permit ID</label>
                <select
                  id="rsme-obs-permit"
                  className="rsme-select"
                  value={obsPermitId}
                  onChange={(e) => setObsPermitId(e.target.value)}
                >
                  {permits.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} — {p.district}
                    </option>
                  ))}
                </select>
              </div>
              <div className="rsme-field">
                <label htmlFor="rsme-obs-date">Observation Date (YYYY-MM-DD)</label>
                <input
                  id="rsme-obs-date"
                  type="date"
                  className="rsme-input"
                  value={obsDate}
                  onChange={(e) => setObsDate(e.target.value)}
                />
              </div>
              <div className="rsme-field">
                <label htmlFor="rsme-obs-landmark">Public Landmark Reference</label>
                <input
                  id="rsme-obs-landmark"
                  type="text"
                  className="rsme-input"
                  value={obsLandmark}
                  onChange={(e) => setObsLandmark(e.target.value)}
                  placeholder="e.g. Footbridge east approach (no home address)"
                />
              </div>
            </div>

            <div className="rsme-field">
              <label htmlFor="rsme-obs-summary">Factual Observation Summary</label>
              <textarea
                id="rsme-obs-summary"
                className="rsme-textarea"
                value={obsSummary}
                onChange={(e) => setObsSummary(e.target.value)}
                placeholder="Describe visible public conditions factually (e.g. boundary marker stone unreadable from public road)."
              />
            </div>

            {obsFeedback && (
              <div
                className={`rsme-banner ${obsFeedback.type === 'error' ? 'rsme-banner--error' : 'rsme-banner--privacy'}`}
                role={obsFeedback.type === 'error' ? 'alert' : 'status'}
              >
                <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                  {obsFeedback.messages.map((msg) => (
                    <li key={msg}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rsme-toolbar" style={{ margin: 0 }}>
              <button type="submit" className="rsme-btn rsme-btn--primary">
                Save local unverified observation
              </button>
              <button
                type="button"
                className="rsme-btn rsme-btn--danger"
                onClick={() => {
                  resetLocalState();
                  setLocalState({ observations: [], checklistState: {}, reviewNotes: {} });
                  setAnnouncement('Cleared all local browser observations, notes, and checklist state.');
                }}
              >
                Clear all local data
              </button>
            </div>
          </form>

          <div className="rsme-card-grid">
            {allObservations.map((obs) => {
              const isSeed = seedObservations.some((s) => s.id === obs.id);
              return (
                <article key={obs.id} className="rsme-card rsme-card--citizen">
                  <div className="rsme-card-header">
                    <strong>{obs.permitId} · {obs.observedDate}</strong>
                    <span className="rsme-badge rsme-badge--unverified">Unverified Citizen Note</span>
                  </div>
                  <p style={{ margin: 0 }}>{obs.summary}</p>
                  <p style={{ margin: 0, fontSize: '0.84rem' }}>
                    <strong>Landmark:</strong> {obs.landmarkRef}
                  </p>
                  {obs.redactionsApplied && (
                    <span className="rsme-badge rsme-badge--info">Sensitive patterns redacted</span>
                  )}
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary, #cbd5e1)' }}>
                    {obs.note}
                  </p>
                  {!isSeed && (
                    <button
                      type="button"
                      className="rsme-btn"
                      onClick={() => handleDeleteLocalObservation(obs.id)}
                    >
                      Remove local note
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 7: PRINTABLE CITATION */}
      {activeTab === 'citation' && selectedPermit && (
        <section id="panel-citation" role="tabpanel" aria-labelledby="tab-citation">
          <div className="rsme-toolbar rsme-no-print">
            <label htmlFor="rsme-citation-permit" style={{ fontWeight: 700 }}>
              Citation for:
            </label>
            <select
              id="rsme-citation-permit"
              className="rsme-select"
              value={selectedPermit.id}
              onChange={(e) => setSelectedPermitId(e.target.value)}
            >
              {permits.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.leaseName}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="rsme-btn rsme-btn--primary"
              onClick={() => {
                if (typeof window !== 'undefined' && typeof window.print === 'function') {
                  window.print();
                }
              }}
            >
              Print citation
            </button>
            <button type="button" className="rsme-btn" onClick={handleCopyCitation}>
              Copy citation text
            </button>
            {copyMessage && <span role="status">{copyMessage}</span>}
          </div>

          <h2>Printable Permit Summary Citation</h2>
          <pre className="rsme-pre" aria-label="Printable permit summary citation">
            {printableCitationText}
          </pre>
        </section>
      )}
    </main>
  );
}
