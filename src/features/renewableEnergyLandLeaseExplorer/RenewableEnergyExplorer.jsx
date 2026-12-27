import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  COMMITMENT_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  DOCUMENT_TYPES,
  LEASE_DISCLOSURE_STATUSES,
  MILESTONE_STATUSES,
  OWNERSHIP_TYPES,
  TECHNOLOGIES,
  VERIFICATION_STATUSES,
  evaluateFreshness,
  getJurisdictionProfile,
  getLabelById,
} from './models.js';
import {
  DATASET_META,
  GLOSSARY_TERMS,
  PROJECTS as DEFAULT_PROJECTS,
} from './dataset.js';
import {
  buildComparisonCsv,
  buildComparisonMatrix,
  buildConsultationChecklist,
  buildPrintableBriefingText,
  buildRevisionDiff,
  detectDocumentAndRevisionFlags,
  filterGlossary,
  filterProjects,
  getFacetOptions,
  normalizeLeaseRateInrPerHaYear,
  summarizePhases,
} from './explorerEngine.js';
import { PRIVACY_GUIDELINES, redactSensitiveText } from './privacy.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'directory', label: 'Projects & Notices' },
  { id: 'compare', label: 'Compare Units' },
  { id: 'review', label: 'Review & Flags' },
  { id: 'consultation', label: 'Consultation Kit' },
  { id: 'glossary', label: 'Glossary' },
  { id: 'privacy', label: 'Briefing & Privacy' },
];

const DEFAULT_FILTERS = {
  query: '',
  technology: 'all',
  district: 'all',
  developer: 'all',
  authority: 'all',
  ownershipType: 'all',
  disclosureStatus: 'all',
  freshnessState: 'all',
  hasFlagsOnly: false,
  sortBy: 'name',
};

function triggerTextDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || !URL?.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 100);
  return true;
}

export default function RenewableEnergyExplorer({
  initialProjects = DEFAULT_PROJECTS,
  loadProjects = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialTab = 'directory',
}) {
  const [projects, setProjects] = useState(initialProjects);
  const [loadState, setLoadState] = useState(loadProjects ? 'loading' : 'ready');
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState(initialTab);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryCategory, setGlossaryCategory] = useState('all');
  const [announcement, setAnnouncement] = useState('');
  const [localState, setLocalState] = useState(() => loadLocalState());
  const [selectedProjectId, setSelectedProjectId] = useState(
    initialProjects[0]?.id || ''
  );

  const tabRefs = useRef({});

  const updateLocal = (updater) => {
    setLocalState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      return saveLocalState(next);
    });
  };

  const runLoader = async () => {
    if (!loadProjects) return;
    setLoadState('loading');
    setLoadError('');
    try {
      const result = await loadProjects();
      const nextList = Array.isArray(result) ? result : [];
      setProjects(nextList);
      setSelectedProjectId((curr) =>
        nextList.some((p) => p.id === curr) ? curr : nextList[0]?.id || ''
      );
      setLoadState('ready');
      setAnnouncement(`Loaded ${nextList.length} renewable energy project record(s).`);
    } catch (err) {
      setLoadState('error');
      setLoadError(
        err?.message || 'Official source data could not be retrieved right now.'
      );
      setAnnouncement('Failed to retrieve project source records.');
    }
  };

  useEffect(() => {
    if (loadProjects) {
      runLoader();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const facets = useMemo(() => getFacetOptions(projects), [projects]);

  const filteredResults = useMemo(
    () => filterProjects(projects, filters, referenceDate),
    [projects, filters, referenceDate]
  );

  const allFlags = useMemo(
    () => projects.flatMap((p) => detectDocumentAndRevisionFlags(p, referenceDate)),
    [projects, referenceDate]
  );

  const staleCount = useMemo(
    () =>
      projects.filter(
        (p) => evaluateFreshness(p.sourceRecord?.lastVerifiedDate, referenceDate).state === 'stale'
      ).length,
    [projects, referenceDate]
  );

  const unavailableCount = useMemo(
    () => allFlags.filter((f) => f.code === 'unavailable_source').length,
    [allFlags]
  );

  const totalParcels = useMemo(
    () => projects.reduce((sum, p) => sum + (p.parcels?.length || 0), 0),
    [projects]
  );

  const compareProjectList = useMemo(() => {
    const selected = projects.filter((p) => localState.compareIds.includes(p.id));
    if (selected.length > 0) return selected;
    return projects.slice(0, Math.min(3, projects.length));
  }, [projects, localState.compareIds]);

  const comparisonRows = useMemo(
    () =>
      buildComparisonMatrix(compareProjectList, {
        capacityUnit: localState.capacityUnit,
        areaUnit: localState.areaUnit,
        referenceDate,
      }),
    [compareProjectList, localState.capacityUnit, localState.areaUnit, referenceDate]
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || projects[0] || null,
    [projects, selectedProjectId]
  );

  const consultationQuestions = useMemo(
    () => buildConsultationChecklist(activeProject, referenceDate),
    [activeProject, referenceDate]
  );

  const glossaryCategories = useMemo(
    () => ['all', ...new Set(GLOSSARY_TERMS.map((t) => t.category))],
    []
  );

  const filteredGlossary = useMemo(
    () => filterGlossary(GLOSSARY_TERMS, { query: glossaryQuery, category: glossaryCategory }),
    [glossaryQuery, glossaryCategory]
  );

  const briefingText = useMemo(() => {
    if (!activeProject) return '';
    return buildPrintableBriefingText(activeProject, {
      checkedQuestionIds: localState.checkedQuestions[activeProject.id] || [],
      consultationNote: localState.consultationNotes[activeProject.id] || '',
      referenceDate,
      areaUnit: localState.areaUnit,
      capacityUnit: localState.capacityUnit,
    });
  }, [activeProject, localState, referenceDate]);

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      const target = TABS[nextIdx];
      setActiveTab(target.id);
      tabRefs.current[target.id]?.focus();
      setAnnouncement(`Switched to ${target.label} tab.`);
    }
  };

  const toggleCompareId = (projectId) => {
    updateLocal((prev) => {
      const exists = prev.compareIds.includes(projectId);
      const nextIds = exists
        ? prev.compareIds.filter((id) => id !== projectId)
        : [...prev.compareIds, projectId].slice(-4);
      setAnnouncement(
        exists
          ? 'Removed project from comparison.'
          : `Added project to comparison (${nextIds.length} selected).`
      );
      return { ...prev, compareIds: nextIds };
    });
  };

  const toggleQuestion = (projectId, questionId) => {
    updateLocal((prev) => {
      const existing = prev.checkedQuestions[projectId] || [];
      const next = existing.includes(questionId)
        ? existing.filter((id) => id !== questionId)
        : [...existing, questionId];
      return {
        ...prev,
        checkedQuestions: { ...prev.checkedQuestions, [projectId]: next },
      };
    });
  };

  const openBriefingFor = (projectId) => {
    setSelectedProjectId(projectId);
    setActiveTab('privacy');
    setAnnouncement('Opened printable meeting briefing preview.');
  };

  const openConsultationFor = (projectId) => {
    setSelectedProjectId(projectId);
    setActiveTab('consultation');
    setAnnouncement('Opened structured consultation kit for selected project.');
  };

  const handleClearAllLocal = () => {
    const cleared = clearLocalState();
    setLocalState(cleared);
    setAnnouncement('Cleared all local notes, checked questions, review triage, and comparison selections.');
  };

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setAnnouncement('Cleared all search and facet filters.');
  };

  return (
    <main
      className={`relle-root${localState.lowBandwidth ? ' relle-root--low-bw' : ''}`}
      aria-labelledby="relle-page-title"
    >
      <div className="relle-top-row relle-no-print">
        <Link to="/learn" className="relle-back">
          ← Back to Civic Learning Tools
        </Link>
        <button
          type="button"
          className="relle-btn"
          aria-pressed={localState.lowBandwidth}
          onClick={() => updateLocal((prev) => ({ ...prev, lowBandwidth: !prev.lowBandwidth }))}
        >
          {localState.lowBandwidth ? 'Low-Bandwidth Mode: On' : 'Low-Bandwidth Text Mode'}
        </button>
      </div>

      <header className="relle-header">
        <p className="relle-kicker">Public Land &amp; Energy Disclosure Explorer</p>
        <h1 id="relle-page-title">
          Renewable Energy Project Land Lease &amp; Local Benefit Disclosure Explorer
        </h1>
        <p className="relle-lead">
          Inspect official renewable-energy land notices, parcel tenure categories, disclosed-only
          lease terms, published community benefit commitments, and document revision histories
          without exposing private landowner details or asserting compliance independently.
        </p>

        <div className="relle-banner" role="note">
          <strong>Source vs. Editorial Separation &amp; Non-Compliance Notice:</strong> Source
          records and dates come from linked government notice metadata. Editorial explanations
          are displayed separately in dashed boxes. Commitment milestones record published
          documents only and never assert independent compliance.
          {DATASET_META.isIllustrativeReference && (
            <span>
              {' '}
              <em>{DATASET_META.disclaimer}</em>
            </span>
          )}
        </div>

        {staleCount > 0 && (
          <div className="relle-banner relle-banner--warn" role="alert">
            <strong>Stale-Data Warning:</strong> {staleCount} project record(s) have verification
            dates older than 180 days relative to {referenceDate}. Re-verify primary government
            notices before citing them in formal hearings.
          </div>
        )}

        {unavailableCount > 0 && (
          <div className="relle-banner relle-banner--warn" role="note">
            <strong>Unavailable Source Notice:</strong> {unavailableCount} linked source
            document(s) are currently marked unavailable. Check the Review &amp; Flags tab for
            recovery guidance and offline verification steps.
          </div>
        )}
      </header>

      {loadState === 'loading' && (
        <section className="relle-banner" role="status" aria-live="polite">
          <h2>Loading disclosure records…</h2>
          <p>Retrieving renewable energy project land notices and provenance metadata.</p>
        </section>
      )}

      {loadState === 'error' && (
        <section className="relle-banner relle-banner--error" role="alert">
          <h2>Source Retrieval Failed</h2>
          <p>{loadError}</p>
          <p>
            <strong>Recovery guidance:</strong> Retry the request, inspect official parent portals
            directly (for example{' '}
            <a
              className="relle-link"
              href="https://mnre.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
            >
              mnre.gov.in
            </a>{' '}
            or{' '}
            <a
              className="relle-link"
              href="https://parivesh.nic.in/"
              target="_blank"
              rel="noopener noreferrer"
            >
              parivesh.nic.in
            </a>
            ), or continue using the Glossary tab offline.
          </p>
          <button type="button" className="relle-btn relle-btn--primary" onClick={runLoader}>
            Retry Retrieval
          </button>
        </section>
      )}

      <div className="relle-kpi-grid" aria-label="Explorer summary metrics">
        <div className="relle-kpi">
          <span className="relle-kpi-label">Indexed Projects</span>
          <span className="relle-kpi-value">{projects.length}</span>
        </div>
        <div className="relle-kpi">
          <span className="relle-kpi-label">Tracked Parcels</span>
          <span className="relle-kpi-value">{totalParcels}</span>
        </div>
        <div className="relle-kpi">
          <span className="relle-kpi-label">Review Flags</span>
          <span className="relle-kpi-value">{allFlags.length}</span>
        </div>
        <div className="relle-kpi">
          <span className="relle-kpi-label">Stale Records</span>
          <span className="relle-kpi-value">{staleCount}</span>
        </div>
      </div>

      <p className="relle-sr-live relle-no-print" aria-live="polite" role="status">
        {announcement ||
          `Showing ${filteredResults.length} of ${projects.length} projects. Reference date: ${referenceDate}.`}
      </p>

      <div
        className="relle-tablist relle-no-print"
        role="tablist"
        aria-label="Explorer sections"
      >
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            id={`relle-tab-${tab.id}`}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            type="button"
            role="tab"
            className="relle-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`relle-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => {
              setActiveTab(tab.id);
              setAnnouncement(`Switched to ${tab.label} tab.`);
            }}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: DIRECTORY */}
      <section
        id="relle-panel-directory"
        role="tabpanel"
        aria-labelledby="relle-tab-directory"
        hidden={activeTab !== 'directory'}
      >
        <h2>Indexed Projects &amp; Official Disclosure Records</h2>

        <form
          className="relle-filters relle-no-print"
          aria-label="Filter projects"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="relle-field">
            <label htmlFor="relle-search">Search projects, notices, or parcels</label>
            <input
              id="relle-search"
              type="search"
              value={filters.query}
              placeholder="e.g. Jodhpur, EC-RJ, wind"
              onChange={(e) => handleFilterChange('query', e.target.value)}
            />
          </div>

          <div className="relle-field">
            <label htmlFor="relle-filter-tech">Technology</label>
            <select
              id="relle-filter-tech"
              value={filters.technology}
              onChange={(e) => handleFilterChange('technology', e.target.value)}
            >
              <option value="all">All technologies</option>
              {facets.technologies.map((id) => (
                <option key={id} value={id}>
                  {getLabelById(TECHNOLOGIES, id)}
                </option>
              ))}
            </select>
          </div>

          <div className="relle-field">
            <label htmlFor="relle-filter-district">District</label>
            <select
              id="relle-filter-district"
              value={filters.district}
              onChange={(e) => handleFilterChange('district', e.target.value)}
            >
              <option value="all">All districts</option>
              {facets.districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="relle-field">
            <label htmlFor="relle-filter-developer">Developer</label>
            <select
              id="relle-filter-developer"
              value={filters.developer}
              onChange={(e) => handleFilterChange('developer', e.target.value)}
            >
              <option value="all">All developers</option>
              {facets.developers.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="relle-field">
            <label htmlFor="relle-filter-authority">Approving Authority</label>
            <select
              id="relle-filter-authority"
              value={filters.authority}
              onChange={(e) => handleFilterChange('authority', e.target.value)}
            >
              <option value="all">All authorities</option>
              {facets.authorities.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="relle-field">
            <label htmlFor="relle-filter-ownership">Land Tenure Present</label>
            <select
              id="relle-filter-ownership"
              value={filters.ownershipType}
              onChange={(e) => handleFilterChange('ownershipType', e.target.value)}
            >
              <option value="all">All tenure types</option>
              {OWNERSHIP_TYPES.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="relle-field">
            <label htmlFor="relle-filter-lease">Lease Disclosure Status</label>
            <select
              id="relle-filter-lease"
              value={filters.disclosureStatus}
              onChange={(e) => handleFilterChange('disclosureStatus', e.target.value)}
            >
              <option value="all">All statuses</option>
              {LEASE_DISCLOSURE_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="relle-field">
            <label htmlFor="relle-sort">Sort by</label>
            <select
              id="relle-sort"
              value={filters.sortBy}
              onChange={(e) => handleFilterChange('sortBy', e.target.value)}
            >
              <option value="name">Project name (A–Z)</option>
              <option value="capacity_desc">Capacity (highest first)</option>
              <option value="area_desc">Known area (largest first)</option>
              <option value="flags_desc">Most review flags</option>
              <option value="verified_desc">Most recently verified</option>
            </select>
          </div>

          <div className="relle-checkbox-row">
            <input
              id="relle-filter-flags"
              type="checkbox"
              checked={filters.hasFlagsOnly}
              onChange={(e) => handleFilterChange('hasFlagsOnly', e.target.checked)}
            />
            <label htmlFor="relle-filter-flags">Flagged records only</label>
          </div>

          <div className="relle-actions" style={{ alignItems: 'flex-end', marginTop: 0 }}>
            <button type="button" className="relle-btn" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>
        </form>

        {loadState === 'ready' && filteredResults.length === 0 ? (
          <div className="relle-empty" role="status">
            <h3>No matching project records</h3>
            <p>
              {projects.length === 0
                ? 'No disclosure records are currently available from the configured source.'
                : 'Your current search or filter combination matched 0 projects.'}
            </p>
            <p>
              <strong>Next step:</strong> Clear filters to view all records, or inspect state
              energy portals listed in the Briefing &amp; Privacy tab.
            </p>
            {projects.length > 0 && (
              <button type="button" className="relle-btn relle-btn--primary" onClick={resetFilters}>
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="relle-card-list">
            {filteredResults.map(({ project, parcelSummary, flags, freshness }) => {
              const safeSourceUrl = safeHttpUrl(project.sourceRecord?.sourceUrl);
              const leaseRate = normalizeLeaseRateInrPerHaYear(project);
              const lease = project.leaseDisclosure || {};
              const leaseDisclosed =
                lease.disclosureStatus === 'disclosed' ||
                lease.disclosureStatus === 'partially_disclosed';
              const phaseSummaries = summarizePhases(project);
              const revisions = buildRevisionDiff(project);
              const jurisdiction = getJurisdictionProfile(project.sourceRecord?.jurisdiction);
              const isCompared = localState.compareIds.includes(project.id);

              return (
                <article key={project.id} className="relle-card">
                  <div className="relle-card-head">
                    <div>
                      <h3>{project.name}</h3>
                      <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem' }}>
                        {getLabelById(TECHNOLOGIES, project.technology)} · {project.district},{' '}
                        {project.state} ({jurisdiction.code})
                      </p>
                    </div>
                    <span className="relle-badge">
                      {project.capacityValue} {project.capacityUnit}
                    </span>
                  </div>

                  <div className="relle-badge-row">
                    <span
                      className={`relle-badge ${
                        freshness.state === 'stale' ? 'relle-badge--danger' : 'relle-badge--ok'
                      }`}
                    >
                      {freshness.label}
                    </span>
                    <span className="relle-badge">
                      Version {project.sourceRecord?.version || 'N/A'}
                    </span>
                    <span className="relle-badge">
                      {getLabelById(
                        VERIFICATION_STATUSES,
                        project.sourceRecord?.verificationStatus
                      )}
                    </span>
                    <span
                      className={`relle-badge ${
                        flags.length > 0 ? 'relle-badge--warn' : 'relle-badge--ok'
                      }`}
                    >
                      {flags.length} flag(s)
                    </span>
                  </div>

                  <div className="relle-source-split">
                    <div className="relle-box">
                      <h4>Source Record Metadata</h4>
                      <dl className="relle-meta-grid">
                        <div>
                          <dt>Developer</dt>
                          <dd>{project.developer}</dd>
                        </div>
                        <div>
                          <dt>Approving Authority</dt>
                          <dd>{project.approvingAuthority}</dd>
                        </div>
                        <div>
                          <dt>Jurisdiction</dt>
                          <dd>
                            {jurisdiction.name} ({jurisdiction.code})
                          </dd>
                        </div>
                        <div>
                          <dt>Publication Date</dt>
                          <dd>{project.sourceRecord?.publicationDate || 'Not stated'}</dd>
                        </div>
                        <div>
                          <dt>Effective Date</dt>
                          <dd>{project.sourceRecord?.effectiveDate || 'Not stated'}</dd>
                        </div>
                        <div>
                          <dt>Last Verified Date</dt>
                          <dd>{project.sourceRecord?.lastVerifiedDate || 'Not stated'}</dd>
                        </div>
                      </dl>
                      {safeSourceUrl ? (
                        <a
                          className="relle-link"
                          href={safeSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open official portal ({new URL(safeSourceUrl).hostname})
                        </a>
                      ) : (
                        <span>Source URL unavailable</span>
                      )}
                    </div>

                    <div className="relle-box relle-box--editorial">
                      <h4>Editorial Explanation (Separate from Source)</h4>
                      <p style={{ margin: '0 0 0.45rem', fontSize: '0.9rem' }}>
                        {project.editorialExplanation}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.82rem' }}>
                        <strong>Jurisdiction unit note:</strong> {jurisdiction.landUnitWarning}
                      </p>
                    </div>
                  </div>

                  <dl className="relle-meta-grid">
                    <div>
                      <dt>Land Tenure Breakdown (Known ha)</dt>
                      <dd>
                        Govt: {parcelSummary.totalsByOwnership.government_owned} ha · Community:{' '}
                        {parcelSummary.totalsByOwnership.community} ha · Private (agg.):{' '}
                        {parcelSummary.totalsByOwnership.private} ha · Mixed:{' '}
                        {parcelSummary.totalsByOwnership.mixed} ha
                      </dd>
                    </div>
                    <div>
                      <dt>Lease Disclosure Status</dt>
                      <dd>
                        {getLabelById(LEASE_DISCLOSURE_STATUSES, lease.disclosureStatus)}
                        {leaseDisclosed && lease.termYears
                          ? ` — ${lease.termYears} years`
                          : ' — Term not officially disclosed'}
                      </dd>
                    </div>
                    <div>
                      <dt>Disclosed Lease Payment</dt>
                      <dd>{leaseRate.label}</dd>
                    </div>
                    <div>
                      <dt>Phases / Parcels</dt>
                      <dd>
                        {parcelSummary.phaseCount} phase(s) · {parcelSummary.parcelCount} parcel(s)
                        {parcelSummary.unconvertibleParcels.length > 0 &&
                          ` · ${parcelSummary.unconvertibleParcels.length} un-converted local unit parcel(s)`}
                      </dd>
                    </div>
                  </dl>

                  {lease.redactionNote && (
                    <p style={{ margin: '0.35rem 0', fontSize: '0.84rem' }}>
                      <strong>Disclosure note:</strong> {lease.redactionNote}
                    </p>
                  )}

                  <details className="relle-details">
                    <summary>
                      Parcels ({project.parcels?.length || 0}), Phases ({phaseSummaries.length}),
                      Documents ({project.documents?.length || 0}), Revisions ({revisions.length})
                      &amp; Commitments ({project.commitments?.length || 0})
                    </summary>

                    <h4>Phases</h4>
                    <ul className="relle-list">
                      {phaseSummaries.map((ph) => (
                        <li key={ph.id}>
                          <strong>{ph.label}</strong> ({ph.statusLabel}): {ph.parcelCount} parcel(s),{' '}
                          {ph.knownHectares} known ha
                          {ph.hasUnconvertibleUnit ? ' (+ local units)' : ''}, {ph.milestoneCount}{' '}
                          milestone(s).
                        </li>
                      ))}
                    </ul>

                    <h4>Parcel References (No Private Landowner Data)</h4>
                    <div className="relle-table-wrap">
                      <table className="relle-table relle-table-stack">
                        <thead>
                          <tr>
                            <th>Notice Ref</th>
                            <th>Phase</th>
                            <th>Ownership</th>
                            <th>Source Area</th>
                            <th>Normalized (ha)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(project.parcels || []).map((p) => (
                            <tr key={p.id}>
                              <td data-label="Notice Ref">{p.publicNoticeRef}</td>
                              <td data-label="Phase">{p.phaseId}</td>
                              <td data-label="Ownership">
                                {getLabelById(OWNERSHIP_TYPES, p.ownershipType)}
                              </td>
                              <td data-label="Source Area">
                                {p.originalArea} {p.originalUnit}
                              </td>
                              <td data-label="Normalized (ha)">
                                {p.areaHectares !== null
                                  ? `${p.areaHectares} ha`
                                  : 'Manual review required'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <h4>Official Documents &amp; Version Status</h4>
                    <div className="relle-table-wrap">
                      <table className="relle-table relle-table-stack">
                        <thead>
                          <tr>
                            <th>Document</th>
                            <th>Type</th>
                            <th>Version / Status</th>
                            <th>Dates (Pub / Eff / Ver)</th>
                            <th>Source Link</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(project.documents || []).map((doc) => {
                            const docUrl = safeHttpUrl(doc.sourceUrl);
                            return (
                              <tr key={doc.id}>
                                <td data-label="Document">
                                  <strong>{doc.title}</strong> ({doc.documentNumber})
                                </td>
                                <td data-label="Type">{getLabelById(DOCUMENT_TYPES, doc.type)}</td>
                                <td data-label="Version / Status">
                                  {doc.version} — {doc.status}
                                  {doc.supersededBy ? ` (replaced by ${doc.supersededBy})` : ''}
                                </td>
                                <td data-label="Dates">
                                  {doc.publicationDate || '—'} / {doc.effectiveDate || '—'} /{' '}
                                  {doc.lastVerifiedDate || '—'}
                                </td>
                                <td data-label="Source Link">
                                  {doc.status === 'missing' ? (
                                    'Missing'
                                  ) : doc.status === 'unavailable' ? (
                                    'Unavailable'
                                  ) : docUrl ? (
                                    <a
                                      className="relle-link"
                                      href={docUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      Portal link
                                    </a>
                                  ) : (
                                    'No URL'
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {revisions.length > 0 && (
                      <>
                        <h4>Revised Approval Diff</h4>
                        <ul className="relle-list">
                          {revisions.map((rev) => (
                            <li key={rev.id}>
                              <strong>{rev.field}:</strong> {rev.previousValue} →{' '}
                              {rev.revisedValue} (effective {rev.effectiveDate}, doc{' '}
                              {rev.documentNumber}). {rev.conflictNote}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}

                    <h4>Published Community Benefit Commitments &amp; Milestones</h4>
                    <p style={{ fontSize: '0.84rem', marginTop: 0 }}>
                      Note: Milestone statuses reflect published documents only and are not
                      independent compliance determinations.
                    </p>
                    {(project.commitments || []).map((com) => (
                      <div key={com.id} className="relle-box" style={{ marginBottom: '0.5rem' }}>
                        <strong>
                          [{getLabelById(COMMITMENT_CATEGORIES, com.category)}] {com.title}
                        </strong>{' '}
                        — {com.metricValue} {com.metricUnit} (target {com.targetDate})
                        <p style={{ margin: '0.3rem 0', fontSize: '0.86rem' }}>
                          {com.description}
                        </p>
                        <ul className="relle-list">
                          {(com.milestones || []).map((ms) => (
                            <li key={ms.id}>
                              {ms.label} (due {ms.dueDate}) —{' '}
                              <strong>{getLabelById(MILESTONE_STATUSES, ms.status)}</strong>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </details>

                  <div className="relle-actions relle-no-print">
                    <button
                      type="button"
                      className={`relle-btn${isCompared ? ' relle-btn--primary' : ''}`}
                      onClick={() => toggleCompareId(project.id)}
                    >
                      {isCompared ? 'Selected for Compare' : 'Add to Compare'}
                    </button>
                    <button
                      type="button"
                      className="relle-btn"
                      onClick={() => openConsultationFor(project.id)}
                    >
                      Consultation Questions
                    </button>
                    <button
                      type="button"
                      className="relle-btn"
                      onClick={() => openBriefingFor(project.id)}
                    >
                      Printable Briefing
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* TAB 2: COMPARE */}
      <section
        id="relle-panel-compare"
        role="tabpanel"
        aria-labelledby="relle-tab-compare"
        hidden={activeTab !== 'compare'}
      >
        <h2>Compare Disclosed Project Facts in Consistent Units</h2>
        <p>
          Select up to 4 projects in the Projects &amp; Notices tab (or inspect the default set
          below). Missing or non-convertible disclosures are shown explicitly rather than estimated.
        </p>

        <div className="relle-filters relle-no-print">
          <div className="relle-field">
            <label htmlFor="relle-unit-capacity">Capacity Unit</label>
            <select
              id="relle-unit-capacity"
              value={localState.capacityUnit}
              onChange={(e) =>
                updateLocal((prev) => ({ ...prev, capacityUnit: e.target.value }))
              }
            >
              <option value="MW">Megawatts (MW)</option>
              <option value="kW">Kilowatts (kW)</option>
            </select>
          </div>
          <div className="relle-field">
            <label htmlFor="relle-unit-area">Land Area Unit</label>
            <select
              id="relle-unit-area"
              value={localState.areaUnit}
              onChange={(e) => updateLocal((prev) => ({ ...prev, areaUnit: e.target.value }))}
            >
              <option value="ha">Hectares (ha)</option>
              <option value="acres">Acres</option>
              <option value="km2">Square Kilometres (km²)</option>
            </select>
          </div>
          <div className="relle-actions" style={{ alignItems: 'flex-end', marginTop: 0 }}>
            <button
              type="button"
              className="relle-btn"
              onClick={() => {
                const csv = buildComparisonCsv(comparisonRows);
                triggerTextDownload(
                  'renewable-energy-comparison.csv',
                  csv,
                  'text/csv;charset=utf-8'
                );
                setAnnouncement('Prepared comparison CSV export.');
              }}
            >
              Download Comparison CSV
            </button>
          </div>
        </div>

        <div className="relle-table-wrap">
          <table className="relle-table relle-table-stack">
            <thead>
              <tr>
                <th>Project</th>
                <th>Capacity ({localState.capacityUnit})</th>
                <th>Known Area ({localState.areaUnit})</th>
                <th>Lease Term</th>
                <th>Normalized Rate (INR/ha/yr)</th>
                <th>Commitments</th>
                <th>Flags</th>
                <th>Version / Verified</th>
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((row) => (
                <tr key={row.id}>
                  <td data-label="Project">
                    <strong>{row.name}</strong> ({row.jurisdiction})
                  </td>
                  <td data-label={`Capacity (${localState.capacityUnit})`}>
                    {row.capacityValue !== null
                      ? `${row.capacityValue} ${row.capacityUnit}`
                      : 'Not stated'}
                  </td>
                  <td data-label={`Known Area (${localState.areaUnit})`}>
                    {row.knownAreaValue !== null
                      ? `${row.knownAreaValue} ${row.areaUnit}`
                      : 'Not stated'}
                    {row.hasUnconvertibleArea ? ' (+ local unit)' : ''}
                  </td>
                  <td data-label="Lease Term">
                    {row.leaseTermYears !== null
                      ? `${row.leaseTermYears} years`
                      : 'Not officially disclosed'}
                  </td>
                  <td data-label="Normalized Rate">{row.leaseRatePerHaYear.label}</td>
                  <td data-label="Commitments">{row.commitmentsTotal}</td>
                  <td data-label="Flags">{row.flagCount}</td>
                  <td data-label="Version / Verified">
                    {row.version} · {row.lastVerifiedDate}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* TAB 3: REVIEW & FLAGS */}
      <section
        id="relle-panel-review"
        role="tabpanel"
        aria-labelledby="relle-tab-review"
        hidden={activeTab !== 'review'}
      >
        <h2>Missing, Superseded, Stale &amp; Conflicting Document Review Queue</h2>
        <p>
          Maintainers and community reviewers can track open document gaps locally. Notes are
          scrubbed for personal identifiers and stay in your browser.
        </p>

        {allFlags.length === 0 ? (
          <div className="relle-empty">
            <p>No active review flags detected for the loaded project records.</p>
          </div>
        ) : (
          <div className="relle-card-list">
            {allFlags.map((flag) => {
              const triage = localState.reviewTriage[flag.id] || { status: 'open', note: '' };
              return (
                <article key={flag.id} className="relle-card">
                  <div className="relle-card-head">
                    <div>
                      <h3>{flag.title}</h3>
                      <p style={{ margin: '0.15rem 0 0', fontSize: '0.86rem' }}>
                        {flag.projectName}
                      </p>
                    </div>
                    <span
                      className={`relle-badge ${
                        flag.severity === 'high'
                          ? 'relle-badge--danger'
                          : flag.severity === 'medium'
                            ? 'relle-badge--warn'
                            : ''
                      }`}
                    >
                      {flag.severity.toUpperCase()}
                    </span>
                  </div>
                  <p style={{ margin: '0.35rem 0 0.7rem' }}>{flag.detail}</p>

                  <div className="relle-source-split relle-no-print">
                    <div className="relle-field">
                      <label htmlFor={`triage-status-${flag.id}`}>Local review status</label>
                      <select
                        id={`triage-status-${flag.id}`}
                        value={triage.status}
                        onChange={(e) =>
                          updateLocal((prev) => ({
                            ...prev,
                            reviewTriage: {
                              ...prev.reviewTriage,
                              [flag.id]: {
                                ...triage,
                                status: e.target.value,
                                updatedAt: referenceDate,
                              },
                            },
                          }))
                        }
                      >
                        <option value="open">Open for review</option>
                        <option value="flagged_for_hearing">Flagged for consultation hearing</option>
                        <option value="verified_externally">Checked against external notice</option>
                      </select>
                    </div>
                    <div className="relle-field">
                      <label htmlFor={`triage-note-${flag.id}`}>Local reviewer note (auto-redacted)</label>
                      <input
                        id={`triage-note-${flag.id}`}
                        type="text"
                        value={triage.note}
                        placeholder="Add offline verification note (no names/phones)"
                        onChange={(e) =>
                          updateLocal((prev) => ({
                            ...prev,
                            reviewTriage: {
                              ...prev.reviewTriage,
                              [flag.id]: {
                                ...triage,
                                note: redactSensitiveText(e.target.value, { max: 600 }),
                                updatedAt: referenceDate,
                              },
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* TAB 4: CONSULTATION KIT */}
      <section
        id="relle-panel-consultation"
        role="tabpanel"
        aria-labelledby="relle-tab-consultation"
        hidden={activeTab !== 'consultation'}
      >
        <h2>Structured Community Question List for Public Consultations</h2>
        <div className="relle-field relle-no-print" style={{ maxWidth: '32rem', marginBottom: '1rem' }}>
          <label htmlFor="relle-consult-project">Target Project</label>
          <select
            id="relle-consult-project"
            value={activeProject?.id || ''}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {activeProject && (
          <>
            <p>
              Questions include universal consultation prompts plus context-specific questions
              generated from flagged items on <strong>{activeProject.name}</strong>.
            </p>
            <div>
              {consultationQuestions.map((item) => {
                const checkedList = localState.checkedQuestions[activeProject.id] || [];
                const isChecked = checkedList.includes(item.id);
                return (
                  <div key={item.id} className="relle-question-item">
                    <div className="relle-checkbox-row">
                      <input
                        id={`cq-${item.id}`}
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleQuestion(activeProject.id, item.id)}
                      />
                      <label htmlFor={`cq-${item.id}`}>
                        <strong>[{item.category}]</strong>{' '}
                        {item.source === 'project_context' && (
                          <span className="relle-badge relle-badge--warn">Project Flag</span>
                        )}{' '}
                        {item.question}
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="relle-field" style={{ marginTop: '1rem' }}>
              <label htmlFor="relle-consult-note">
                Local Consultation Note (auto-redacted for phones, emails, Aadhaar, PAN, and names)
              </label>
              <textarea
                id="relle-consult-note"
                value={localState.consultationNotes[activeProject.id] || ''}
                placeholder="Write questions to raise at the hearing. Do not enter private landowner details."
                onChange={(e) => {
                  const scrubbed = redactSensitiveText(e.target.value, { max: 1000 });
                  updateLocal((prev) => ({
                    ...prev,
                    consultationNotes: {
                      ...prev.consultationNotes,
                      [activeProject.id]: scrubbed,
                    },
                  }));
                }}
              />
            </div>

            <div className="relle-actions relle-no-print">
              <button
                type="button"
                className="relle-btn relle-btn--primary"
                onClick={() => openBriefingFor(activeProject.id)}
              >
                Preview Printable Briefing
              </button>
              <button
                type="button"
                className="relle-btn"
                onClick={() => {
                  triggerTextDownload(
                    `${activeProject.id}-briefing.txt`,
                    briefingText,
                    'text/plain;charset=utf-8'
                  );
                  setAnnouncement('Downloaded plain-text consultation briefing.');
                }}
              >
                Download Text Briefing (.txt)
              </button>
            </div>
          </>
        )}
      </section>

      {/* TAB 5: GLOSSARY */}
      <section
        id="relle-panel-glossary"
        role="tabpanel"
        aria-labelledby="relle-tab-glossary"
        hidden={activeTab !== 'glossary'}
      >
        <h2>Land &amp; Renewable Energy Project Glossary</h2>
        <div className="relle-filters relle-no-print">
          <div className="relle-field">
            <label htmlFor="relle-glossary-search">Search glossary terms</label>
            <input
              id="relle-glossary-search"
              type="search"
              value={glossaryQuery}
              placeholder="e.g. corrigendum, lease, bigha"
              onChange={(e) => setGlossaryQuery(e.target.value)}
            />
          </div>
          <div className="relle-field">
            <label htmlFor="relle-glossary-cat">Category</label>
            <select
              id="relle-glossary-cat"
              value={glossaryCategory}
              onChange={(e) => setGlossaryCategory(e.target.value)}
            >
              {glossaryCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'all' ? 'All categories' : cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredGlossary.length === 0 ? (
          <div className="relle-empty">
            <p>No glossary entries matched your search.</p>
          </div>
        ) : (
          <div className="relle-glossary-grid">
            {filteredGlossary.map((entry) => (
              <article key={entry.id} className="relle-card">
                <span className="relle-badge">{entry.category}</span>
                <h3 style={{ marginTop: '0.45rem' }}>{entry.term}</h3>
                <p style={{ margin: '0.35rem 0' }}>{entry.definition}</p>
                <p className="relle-box relle-box--editorial" style={{ fontSize: '0.84rem', margin: 0 }}>
                  <strong>Editorial note:</strong> {entry.editorialContext}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* TAB 6: PRINTABLE BRIEFING & PRIVACY */}
      <section
        id="relle-panel-privacy"
        role="tabpanel"
        aria-labelledby="relle-tab-privacy"
        hidden={activeTab !== 'privacy'}
      >
        <h2>Printable Local-Meeting Briefing &amp; Privacy Safeguards</h2>

        <div className="relle-banner relle-banner--privacy">
          <h3>Privacy &amp; Data Provenance Safeguards</h3>
          <ul className="relle-list">
            {PRIVACY_GUIDELINES.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="relle-actions relle-no-print">
            <button
              type="button"
              className="relle-btn relle-btn--danger"
              onClick={handleClearAllLocal}
            >
              Clear All Local Data
            </button>
          </div>
        </div>

        <div className="relle-field relle-no-print" style={{ maxWidth: '32rem', marginBottom: '0.8rem' }}>
          <label htmlFor="relle-briefing-project">Project for Printable Briefing</label>
          <select
            id="relle-briefing-project"
            value={activeProject?.id || ''}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {activeProject && (
          <>
            <div className="relle-actions relle-no-print" style={{ marginBottom: '0.75rem' }}>
              <button
                type="button"
                className="relle-btn relle-btn--primary"
                onClick={() => {
                  if (typeof window !== 'undefined' && typeof window.print === 'function') {
                    window.print();
                  }
                  setAnnouncement('Opened browser print dialog for meeting briefing.');
                }}
              >
                Print Meeting Briefing
              </button>
              <button
                type="button"
                className="relle-btn"
                onClick={() => {
                  triggerTextDownload(
                    `${activeProject.id}-meeting-briefing.txt`,
                    briefingText,
                    'text/plain;charset=utf-8'
                  );
                  setAnnouncement('Downloaded meeting briefing text file.');
                }}
              >
                Download Plain-Text Handout (.txt)
              </button>
            </div>

            <pre className="relle-memo-pre" aria-label="Printable project briefing preview">
              {briefingText}
            </pre>
          </>
        )}
      </section>
    </main>
  );
}
