import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CORRECTION_ISSUE_TYPES,
  DOCUMENT_DEPENDENCIES,
  EMERGENCY_GUIDANCE,
  HUB_REFERENCE_DATE,
  NON_DETERMINATION_BANNER,
  OBSERVATION_CATEGORIES,
  OFFICIAL_COVERAGE_RECORDS,
  PREPARATION_CHECKLIST_ITEMS,
  PRIVACY_BANNER,
  SOURCE_LAYER_DEFINITIONS,
} from './catalog.js';
import {
  buildChecklistExportText,
  buildFilterFacets,
  buildWorkspaceJsonExport,
  computeMilestoneProgress,
  createAcknowledgementEntry,
  createCommunityObservation,
  createCorrectionDraft,
  evaluateSourceFreshness,
  filterCoverageRecords,
  getCategoryLabel,
  getLayerDefinition,
  getStatusLabel,
  resolveDocumentDependencies,
} from './hubEngine.js';
import { maskReferenceCode, sanitizeUserNote, scanSensitiveInput } from './privacy.js';
import { clearHubState, loadHubState, saveHubState } from './storage.js';
import './DistrictVeterinaryCoverageHub.css';

const TABS = [
  { id: 'records', label: 'Official Records & Notices' },
  { id: 'process', label: 'Process Stages & Checklist' },
  { id: 'private', label: 'Private Notes & Acknowledgements' },
  { id: 'community', label: 'Community Observations (Unverified)' },
  { id: 'corrections', label: 'Corrections & Reporting' },
];

const SOURCE_VIEW_STATES = {
  ready: 'Showing verified local snapshot of published public records.',
  loading: 'Checking official source status. Wait before relying on camp dates or notice availability.',
  error: 'The official source check returned an error. Retry or verify directly on the department website.',
  unavailable:
    'Live source feeds are not connected to Civic Help Setu. Open the official portal links below to confirm current local notices.',
};

const ACK_STATUS_OPTIONS = [
  { id: 'draft_prepared', label: 'Draft prepared (not submitted)' },
  { id: 'submitted_awaiting_reply', label: 'Submitted via official channel — awaiting reply' },
  { id: 'response_received', label: 'Official response received' },
  { id: 'follow_up_needed', label: 'Follow-up needed' },
  { id: 'closed', label: 'Closed' },
];

const DEFAULT_FILTERS = {
  query: '',
  jurisdiction: '',
  authority: '',
  category: '',
  status: '',
  layer: '',
  staleOnly: false,
  sortBy: 'date_desc',
};

function layerBadgeClass(layerId) {
  if (layerId === 'broadcaster_report') return 'dvh-badge dvh-badge--broadcaster';
  if (layerId === 'archived_official') return 'dvh-badge dvh-badge--archived';
  if (layerId === 'community_observation') return 'dvh-badge dvh-badge--community';
  if (layerId === 'private_note') return 'dvh-badge dvh-badge--private';
  return 'dvh-badge dvh-badge--official';
}

function downloadTextFile(filename, content, mimeType) {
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

export default function DistrictVeterinaryCoverageHub({
  initialRecords = OFFICIAL_COVERAGE_RECORDS,
  initialSourceState = 'ready',
  referenceDate = HUB_REFERENCE_DATE,
  workspaceKey = 'default',
}) {
  const [activeTab, setActiveTab] = useState('records');
  const [sourceViewState, setSourceViewState] = useState(initialSourceState);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedRecordId, setSelectedRecordId] = useState(initialRecords[0]?.id || '');

  const [hydrated, setHydrated] = useState(false);
  const [storageMode, setStorageMode] = useState('memory');
  const [completedChecklistIds, setCompletedChecklistIds] = useState([]);
  const [privateNote, setPrivateNote] = useState('');
  const [acknowledgements, setAcknowledgements] = useState([]);
  const [observations, setObservations] = useState([]);
  const [corrections, setCorrections] = useState([]);

  const [announcement, setAnnouncement] = useState('');

  // Acknowledgement form state
  const [ackRefInput, setAckRefInput] = useState('');
  const [ackOfficeInput, setAckOfficeInput] = useState('');
  const [ackChannelInput, setAckChannelInput] = useState('');
  const [ackDateInput, setAckDateInput] = useState(referenceDate);
  const [ackStatusInput, setAckStatusInput] = useState('draft_prepared');
  const [ackNextActionInput, setAckNextActionInput] = useState('');
  const [ackWarning, setAckWarning] = useState('');

  // Community observation form state
  const [obsAreaInput, setObsAreaInput] = useState('');
  const [obsCategoryInput, setObsCategoryInput] = useState('access_gap');
  const [obsDateInput, setObsDateInput] = useState(referenceDate);
  const [obsSummaryInput, setObsSummaryInput] = useState('');
  const [obsWarning, setObsWarning] = useState('');

  // Correction draft form state
  const [corRecordId, setCorRecordId] = useState(initialRecords[0]?.id || '');
  const [corIssueType, setCorIssueType] = useState('outdated_schedule');
  const [corDetails, setCorDetails] = useState('');
  const [corRefNote, setCorRefNote] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    const loaded = loadHubState(workspaceKey);
    setStorageMode(loaded.storageMode);
    if (loaded.state) {
      if (Array.isArray(loaded.state.completedChecklistIds)) {
        setCompletedChecklistIds(loaded.state.completedChecklistIds);
      }
      if (typeof loaded.state.privateNote === 'string') {
        setPrivateNote(loaded.state.privateNote);
      }
      if (Array.isArray(loaded.state.acknowledgements)) {
        setAcknowledgements(loaded.state.acknowledgements);
      }
      if (Array.isArray(loaded.state.observations)) {
        setObservations(loaded.state.observations);
      }
      if (Array.isArray(loaded.state.corrections)) {
        setCorrections(loaded.state.corrections);
      }
      if (typeof loaded.state.selectedRecordId === 'string') {
        setSelectedRecordId(loaded.state.selectedRecordId);
      }
    }
    setHydrated(true);
  }, [workspaceKey]);

  useEffect(() => {
    if (!hydrated) return;
    const result = saveHubState(workspaceKey, {
      selectedRecordId,
      completedChecklistIds,
      privateNote,
      acknowledgements,
      observations,
      corrections,
    });
    setStorageMode(result.storageMode);
  }, [
    hydrated,
    workspaceKey,
    selectedRecordId,
    completedChecklistIds,
    privateNote,
    acknowledgements,
    observations,
    corrections,
  ]);

  const facets = useMemo(() => buildFilterFacets(initialRecords), [initialRecords]);

  const filteredRecords = useMemo(
    () => filterCoverageRecords(initialRecords, filters, referenceDate),
    [initialRecords, filters, referenceDate],
  );

  const selectedRecord = useMemo(
    () => initialRecords.find((r) => r.id === selectedRecordId) || initialRecords[0] || null,
    [initialRecords, selectedRecordId],
  );

  const freshnessStats = useMemo(() => {
    let staleCount = 0;
    let unavailableCount = 0;
    for (const record of initialRecords) {
      const f = evaluateSourceFreshness(record, referenceDate);
      if (f.isUnavailable) unavailableCount += 1;
      if (f.isStale) staleCount += 1;
    }
    return { total: initialRecords.length, staleCount, unavailableCount };
  }, [initialRecords, referenceDate]);

  const progress = useMemo(
    () => computeMilestoneProgress(completedChecklistIds),
    [completedChecklistIds],
  );

  const privateNoteScan = useMemo(() => scanSensitiveInput(privateNote), [privateNote]);

  const announce = (msg) => {
    setAnnouncement(msg);
  };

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
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    announce('Filters reset. Showing all published records.');
  };

  const toggleChecklistItem = (id) => {
    setCompletedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectRecordForPrep = (record) => {
    setSelectedRecordId(record.id);
    setCorRecordId(record.id);
    if (!ackOfficeInput) {
      setAckOfficeInput(record.responsibleAuthority);
    }
    announce(`Selected "${record.title}" for checklist and enquiry preparation.`);
  };

  const handleAddAcknowledgement = (event) => {
    event.preventDefault();
    const scanCombined = scanSensitiveInput(
      [ackRefInput, ackOfficeInput, ackChannelInput, ackNextActionInput].join(' '),
    );
    const entry = createAcknowledgementEntry({
      linkedRecordId: selectedRecord?.id || '',
      referenceCode: ackRefInput,
      office: ackOfficeInput,
      channel: ackChannelInput,
      submittedDate: ackDateInput,
      status: ackStatusInput,
      nextAction: ackNextActionInput,
    });
    setAcknowledgements((prev) => [entry, ...prev]);
    setAckRefInput('');
    setAckNextActionInput('');
    if (scanCombined.blocked || entry.redactionCount > 0) {
      setAckWarning(
        `Sensitive pattern detected (${scanCombined.categories.join(', ') || 'redacted'}) and masked before saving locally. Never store passwords, OTPs, or full ID numbers.`,
      );
    } else {
      setAckWarning('');
    }
    announce(`Added masked acknowledgement reference ${entry.referenceMasked} to private notes.`);
  };

  const handleUpdateAckStatus = (id, newStatus) => {
    setAcknowledgements((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          status: newStatus,
          history: [
            ...(item.history || []),
            {
              date: referenceDate,
              status: newStatus,
              note: 'Status updated locally by user.',
            },
          ],
        };
      }),
    );
    announce('Updated acknowledgement follow-up status locally.');
  };

  const handleRemoveAck = (id) => {
    setAcknowledgements((prev) => prev.filter((item) => item.id !== id));
    announce('Removed local acknowledgement entry.');
  };

  const handleAddObservation = (event) => {
    event.preventDefault();
    if (!obsSummaryInput.trim()) return;
    const scan = scanSensitiveInput(`${obsAreaInput} ${obsSummaryInput}`);
    const entry = createCommunityObservation({
      jurisdiction: obsAreaInput,
      category: obsCategoryInput,
      dateObserved: obsDateInput,
      summary: obsSummaryInput,
    });
    setObservations((prev) => [entry, ...prev]);
    setObsSummaryInput('');
    if (scan.blocked || entry.caution.flagged) {
      const parts = [];
      if (scan.blocked) {
        parts.push(`Sensitive details (${scan.categories.join(', ')}) were redacted locally.`);
      }
      if (entry.caution.flagged) {
        parts.push(entry.caution.guidance);
      }
      setObsWarning(parts.join(' '));
    } else {
      setObsWarning('');
    }
    announce('Saved unverified community observation draft locally. It is NOT an official finding.');
  };

  const handleRemoveObservation = (id) => {
    setObservations((prev) => prev.filter((item) => item.id !== id));
    announce('Removed unverified observation draft.');
  };

  const handleAddCorrection = (event) => {
    event.preventDefault();
    if (!corDetails.trim()) return;
    const target = initialRecords.find((r) => r.id === corRecordId);
    const draft = createCorrectionDraft({
      recordId: corRecordId,
      recordTitle: target?.title || 'Unspecified record',
      issueType: corIssueType,
      details: corDetails,
      officialReferenceNote: corRefNote,
    });
    setCorrections((prev) => [draft, ...prev]);
    setCorDetails('');
    setCorRefNote('');
    announce('Prepared source correction draft locally. Nothing was submitted externally.');
  };

  const handleExportMarkdown = () => {
    const text = buildChecklistExportText({
      selectedRecord,
      completedChecklistIds,
      acknowledgements,
      privateNote,
      observations,
      corrections,
      referenceDate,
    });
    downloadTextFile('veterinary-service-checklist.md', text, 'text/markdown;charset=utf-8');
    announce('Downloaded printable Markdown checklist.');
  };

  const handleExportJson = () => {
    const json = buildWorkspaceJsonExport({
      completedChecklistIds,
      privateNote,
      acknowledgements,
      observations,
      corrections,
    });
    downloadTextFile('veterinary-hub-workspace.json', json, 'application/json;charset=utf-8');
    announce('Downloaded segregated JSON workspace snapshot.');
  };

  const handleCopyExport = async () => {
    const text = buildChecklistExportText({
      selectedRecord,
      completedChecklistIds,
      acknowledgements,
      privateNote,
      observations,
      corrections,
      referenceDate,
    });
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        announce('Checklist summary copied to clipboard.');
      } else {
        announce('Clipboard API unavailable in this browser. Use the download button instead.');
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

  const handleClearLocalData = () => {
    clearHubState(workspaceKey);
    setCompletedChecklistIds([]);
    setPrivateNote('');
    setAcknowledgements([]);
    setObservations([]);
    setCorrections([]);
    setAckWarning('');
    setObsWarning('');
    announce('Cleared all locally saved private notes, checklists, and drafts.');
  };

  const handleOpenCorrectionForRecord = (record) => {
    setCorRecordId(record.id);
    setActiveTab('corrections');
    announce(`Opened correction draft form for "${record.title}".`);
  };

  return (
    <main className="dvh-hub" aria-labelledby="dvh-page-title">
      <div className="container">
        <nav className="dvh-nav-links" aria-label="Related civic navigation">
          <Link to="/learn">← Back to Learn Hub</Link>
          <Link to="/veterinary-services">Public Veterinary Services Directory</Link>
          <Link to="/public-veterinary-hospital-vaccination-camp-guide">
            Vaccination Camp Enquiry Guide
          </Link>
        </nav>

        <header className="dvh-header">
          <p className="dvh-kicker">Animal Husbandry · Civic Transparency &amp; Process Guidance</p>
          <h1 id="dvh-page-title">
            District Public Veterinary Service Coverage &amp; Mobile Camp Notice Coordination Hub
          </h1>
          <p className="dvh-lead">
            Review authoritative public veterinary service records and mobile camp notices with
            source provenance and freshness warnings, follow process stages, prepare an enquiry
            checklist, and track masked acknowledgement references — keeping official records,
            unverified community observations, and private notes strictly separate.
          </p>
        </header>

        <div className="dvh-callout dvh-callout--guidance" role="note">
          <strong>{NON_DETERMINATION_BANNER}</strong>
        </div>

        <div className="dvh-callout dvh-callout--privacy" role="note">
          <strong>{PRIVACY_BANNER}</strong>
          <p>
            Storage mode: <strong>{storageMode === 'localStorage' ? 'Browser localStorage (local only)' : 'In-memory session fallback'}</strong>
            {' · '}Reference date: <time dateTime={referenceDate}>{referenceDate}</time>
          </p>
        </div>

        <aside className="dvh-callout dvh-callout--warn" aria-labelledby="dvh-emergency-title">
          <strong id="dvh-emergency-title">{EMERGENCY_GUIDANCE.title}</strong>
          <p>{EMERGENCY_GUIDANCE.body}</p>
          <p>
            Source:{' '}
            <a
              className="dvh-source-link"
              href={EMERGENCY_GUIDANCE.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {EMERGENCY_GUIDANCE.sourceTitle} ↗
            </a>{' '}
            · Jurisdiction: {EMERGENCY_GUIDANCE.jurisdiction} · Last verified:{' '}
            <time dateTime={EMERGENCY_GUIDANCE.lastVerifiedDate}>
              {EMERGENCY_GUIDANCE.lastVerifiedDate}
            </time>
          </p>
        </aside>

        <section className="dvh-summary-strip" aria-label="Coverage and workspace summary">
          <div className="dvh-stat-card">
            <p className="dvh-stat-label">Published records tracked</p>
            <p className="dvh-stat-value">{freshnessStats.total}</p>
          </div>
          <div className="dvh-stat-card">
            <p className="dvh-stat-label">Stale or archived warnings</p>
            <p className="dvh-stat-value">{freshnessStats.staleCount}</p>
          </div>
          <div className="dvh-stat-card">
            <p className="dvh-stat-label">Unavailable source links</p>
            <p className="dvh-stat-value">{freshnessStats.unavailableCount}</p>
          </div>
          <div className="dvh-stat-card">
            <p className="dvh-stat-label">Checklist progress</p>
            <p className="dvh-stat-value">
              {progress.completed}/{progress.total} ({progress.percent}%)
            </p>
          </div>
        </section>

        <section aria-labelledby="dvh-layers-title" className="dvh-callout" style={{ background: 'var(--bg-surface, #fff)' }}>
          <h2 id="dvh-layers-title" style={{ margin: '0 0 0.45rem', fontSize: '1rem' }}>
            How this hub separates information layers
          </h2>
          <div className="dvh-badges">
            {SOURCE_LAYER_DEFINITIONS.map((layer) => (
              <span key={layer.id} className={layerBadgeClass(layer.id)} title={layer.description}>
                {layer.label}
              </span>
            ))}
          </div>
          <p style={{ margin: '0.3rem 0 0', fontSize: '0.85rem' }}>
            Official public records, public broadcaster reports, archived notices, unverified
            community observations, and private user notes are never merged together.
          </p>
        </section>

        <div className="dvh-sr-only" aria-live="polite" role="status">
          {announcement}
        </div>

        <div className="dvh-tablist" role="tablist" aria-label="Veterinary hub sections">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`dvh-tab-${tab.id}`}
                type="button"
                role="tab"
                className="dvh-tab"
                aria-selected={selected}
                aria-controls={`dvh-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OFFICIAL RECORDS & NOTICES */}
        <section
          id="dvh-panel-records"
          role="tabpanel"
          aria-labelledby="dvh-tab-records"
          hidden={activeTab !== 'records'}
          className="dvh-panel"
        >
          <h2>Official Public Records &amp; Notices</h2>

          <div className="dvh-source-toolbar">
            <div className="dvh-field">
              <label htmlFor="dvh-source-view-state">Official source connection state</label>
              <select
                id="dvh-source-view-state"
                value={sourceViewState}
                onChange={(event) => {
                  setSourceViewState(event.target.value);
                  announce(SOURCE_VIEW_STATES[event.target.value]);
                }}
              >
                <option value="ready">Snapshot ready (verified local catalog)</option>
                <option value="loading">Simulate loading state</option>
                <option value="error">Simulate portal error state</option>
                <option value="unavailable">Live source unavailable</option>
              </select>
            </div>
            <p
              role={sourceViewState === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              style={{ margin: 0, fontSize: '0.88rem', flex: '1 1 18rem' }}
            >
              {SOURCE_VIEW_STATES[sourceViewState]}
            </p>
          </div>

          {sourceViewState === 'loading' && (
            <div className="dvh-state-box" role="status" aria-busy="true">
              <h3>Loading official veterinary coverage records…</h3>
              <p>Waiting for official source verification. Do not rely on unconfirmed dates.</p>
            </div>
          )}

          {sourceViewState === 'error' && (
            <div className="dvh-state-box dvh-callout--error" role="alert">
              <h3>Unable to reach official source status</h3>
              <p>
                The directory check encountered an error. Retry loading the local snapshot or open
                your state Animal Husbandry Department portal directly.
              </p>
              <button
                type="button"
                className="dvh-btn dvh-btn--primary"
                onClick={() => {
                  setSourceViewState('ready');
                  announce('Retried and restored verified local snapshot.');
                }}
              >
                Retry source snapshot
              </button>
            </div>
          )}

          {sourceViewState === 'unavailable' && (
            <div className="dvh-callout dvh-callout--warn" role="status">
              <strong>Live source unavailable:</strong> Civic Help Setu does not pull live mobile
              camp schedules or hospital queues. Confirm current notices directly through official
              URLs below.
            </div>
          )}

          {(sourceViewState === 'ready' || sourceViewState === 'unavailable') && (
            <>
              <div className="dvh-filter-grid" role="search" aria-label="Filter veterinary records">
                <div className="dvh-field">
                  <label htmlFor="dvh-filter-query">Search records</label>
                  <input
                    id="dvh-filter-query"
                    type="search"
                    value={filters.query}
                    onChange={(event) => updateFilter('query', event.target.value)}
                    placeholder="District, notice code, camp, authority…"
                  />
                </div>
                <div className="dvh-field">
                  <label htmlFor="dvh-filter-jurisdiction">Jurisdiction</label>
                  <select
                    id="dvh-filter-jurisdiction"
                    value={filters.jurisdiction}
                    onChange={(event) => updateFilter('jurisdiction', event.target.value)}
                  >
                    <option value="">All jurisdictions</option>
                    {facets.jurisdictions.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="dvh-field">
                  <label htmlFor="dvh-filter-authority">Responsible authority</label>
                  <select
                    id="dvh-filter-authority"
                    value={filters.authority}
                    onChange={(event) => updateFilter('authority', event.target.value)}
                  >
                    <option value="">All authorities</option>
                    {facets.authorities.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="dvh-field">
                  <label htmlFor="dvh-filter-category">Category</label>
                  <select
                    id="dvh-filter-category"
                    value={filters.category}
                    onChange={(event) => updateFilter('category', event.target.value)}
                  >
                    <option value="">All categories</option>
                    {facets.categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="dvh-field">
                  <label htmlFor="dvh-filter-status">Published status</label>
                  <select
                    id="dvh-filter-status"
                    value={filters.status}
                    onChange={(event) => updateFilter('status', event.target.value)}
                  >
                    <option value="">All statuses</option>
                    {facets.statuses.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="dvh-field">
                  <label htmlFor="dvh-filter-layer">Source layer</label>
                  <select
                    id="dvh-filter-layer"
                    value={filters.layer}
                    onChange={(event) => updateFilter('layer', event.target.value)}
                  >
                    <option value="">All public layers</option>
                    {facets.layers.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="dvh-field">
                  <label htmlFor="dvh-filter-sort">Sort by</label>
                  <select
                    id="dvh-filter-sort"
                    value={filters.sortBy}
                    onChange={(event) => updateFilter('sortBy', event.target.value)}
                  >
                    <option value="date_desc">Publication date (newest first)</option>
                    <option value="date_asc">Publication date (oldest first)</option>
                    <option value="verified_desc">Last verified (newest first)</option>
                    <option value="title_asc">Title (A–Z)</option>
                  </select>
                </div>
              </div>

              <div className="dvh-toolbar-actions">
                <label className="dvh-checkbox-inline">
                  <input
                    type="checkbox"
                    checked={filters.staleOnly}
                    onChange={(event) => updateFilter('staleOnly', event.target.checked)}
                  />
                  Show stale, archived, or unavailable sources only
                </label>
                <button type="button" className="dvh-btn" onClick={resetFilters}>
                  Reset filters
                </button>
                <span style={{ fontSize: '0.88rem', marginLeft: 'auto' }} aria-live="polite">
                  Showing {filteredRecords.length} of {initialRecords.length} records
                </span>
              </div>

              {filteredRecords.length === 0 ? (
                <div className="dvh-state-box" role="status">
                  <h3>No matching public records found</h3>
                  <p>
                    Try clearing one or more filters, or check the National Portal of India
                    directory to find your state Animal Husbandry Department website.
                  </p>
                  <button type="button" className="dvh-btn dvh-btn--primary" onClick={resetFilters}>
                    Clear all filters
                  </button>
                </div>
              ) : (
                <ul className="dvh-record-list">
                  {filteredRecords.map((record) => {
                    const freshness = evaluateSourceFreshness(record, referenceDate);
                    const layerDef = getLayerDefinition(record.layer);
                    const docDeps = resolveDocumentDependencies(record);
                    const isSelected = selectedRecord?.id === record.id;

                    return (
                      <li
                        key={record.id}
                        className={`dvh-record-card${isSelected ? ' dvh-record-card--selected' : ''}`}
                      >
                        <div className="dvh-badges">
                          <span className={layerBadgeClass(record.layer)}>{layerDef.label}</span>
                          <span className="dvh-badge">{getCategoryLabel(record.category)}</span>
                          <span className="dvh-badge">{getStatusLabel(record.publishedStatus)}</span>
                          {freshness.isUnavailable && (
                            <span className="dvh-badge dvh-badge--danger">
                              Unavailable source link
                            </span>
                          )}
                          {freshness.isStale && !freshness.isUnavailable && (
                            <span className="dvh-badge dvh-badge--warn">
                              Stale / review overdue
                            </span>
                          )}
                        </div>

                        <h3 style={{ marginTop: '0.2rem' }}>{record.title}</h3>
                        <p style={{ margin: '0.35rem 0' }}>{record.summary}</p>

                        {freshness.warnings.length > 0 && (
                          <div className="dvh-callout dvh-callout--warn" role="note">
                            <strong>Source warning:</strong> {freshness.warnings.join(' ')}
                          </div>
                        )}

                        <dl className="dvh-meta-grid">
                          <div>
                            <dt>Jurisdiction</dt>
                            <dd>{record.jurisdiction}</dd>
                          </div>
                          <div>
                            <dt>Responsible authority</dt>
                            <dd>{record.responsibleAuthority}</dd>
                          </div>
                          <div>
                            <dt>Notice / record ID</dt>
                            <dd>{record.noticeCode}</dd>
                          </div>
                          <div>
                            <dt>Publication / effective date</dt>
                            <dd>
                              <time dateTime={record.publicationDate}>{record.publicationDate}</time>
                              {' / '}
                              <time dateTime={record.effectiveDate}>{record.effectiveDate}</time>
                            </dd>
                          </div>
                          <div>
                            <dt>Last verified</dt>
                            <dd>
                              <time dateTime={record.lastVerifiedDate}>
                                {record.lastVerifiedDate}
                              </time>
                              {freshness.ageDays !== null
                                ? ` (${freshness.ageDays}d ago; cadence ${freshness.reviewCadenceDays}d)`
                                : ''}
                            </dd>
                          </div>
                          <div>
                            <dt>Hours / fees / eligibility</dt>
                            <dd>{record.hoursNote}</dd>
                          </div>
                        </dl>

                        <p style={{ fontSize: '0.9rem', margin: '0.45rem 0' }}>
                          <strong>Official source:</strong>{' '}
                          <a
                            className="dvh-source-link"
                            href={record.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {record.sourceTitle} ↗
                          </a>
                        </p>

                        <div className="dvh-toolbar-actions dvh-no-print" style={{ marginTop: '0.65rem', marginBottom: 0 }}>
                          <button
                            type="button"
                            className={`dvh-btn${isSelected ? ' dvh-btn--primary' : ''}`}
                            onClick={() => handleSelectRecordForPrep(record)}
                            aria-pressed={isSelected}
                          >
                            {isSelected ? 'Selected for checklist' : 'Select for checklist'}
                          </button>
                          <button
                            type="button"
                            className="dvh-btn"
                            onClick={() => handleOpenCorrectionForRecord(record)}
                          >
                            Flag correction / stale notice
                          </button>
                        </div>

                        <details className="dvh-details">
                          <summary>
                            Document dependencies ({docDeps.length}) &amp; status history (
                            {record.statusHistory?.length || 0})
                          </summary>
                          <div style={{ marginTop: '0.45rem' }}>
                            <strong>Document dependencies (confirm locally):</strong>
                            <ul className="dvh-history-list">
                              {docDeps.map((doc) => (
                                <li key={doc.id}>
                                  <strong>{doc.title}</strong> — {doc.status}. {doc.note}
                                </li>
                              ))}
                            </ul>
                            <strong style={{ display: 'block', marginTop: '0.55rem' }}>
                              Status history:
                            </strong>
                            <ul className="dvh-history-list">
                              {(record.statusHistory || []).map((entry, idx) => (
                                <li key={`${record.id}-hist-${idx}`}>
                                  <time dateTime={entry.date}>{entry.date}</time> —{' '}
                                  <strong>{getStatusLabel(entry.status)}:</strong> {entry.note}
                                </li>
                              ))}
                            </ul>
                            <p style={{ fontSize: '0.84rem', margin: '0.45rem 0 0' }}>
                              <strong>Referral &amp; fees note:</strong> {record.feesAndEligibilityNote}{' '}
                              {record.referralNote}
                            </p>
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </section>

        {/* TAB 2: PROCESS STAGES & CHECKLIST */}
        <section
          id="dvh-panel-process"
          role="tabpanel"
          aria-labelledby="dvh-tab-process"
          hidden={activeTab !== 'process'}
          className="dvh-panel"
        >
          <h2>Process Stages, Document Dependencies &amp; Preparation Checklist</h2>
          {selectedRecord && (
            <p className="dvh-callout dvh-callout--private">
              <strong>Attached public record:</strong> {selectedRecord.title} (
              {selectedRecord.jurisdiction} · {selectedRecord.noticeCode}). Confirm current status
              directly with {selectedRecord.responsibleAuthority}.
            </p>
          )}

          <h3>Six-stage enquiry &amp; coordination workflow</h3>
          <ol className="dvh-milestone-grid">
            {progress.byMilestone.map((stage) => (
              <li key={stage.id} className="dvh-milestone-card">
                <div className="dvh-badges">
                  <span className="dvh-badge">Stage {stage.order}</span>
                  <span className="dvh-badge">
                    {stage.status === 'completed'
                      ? 'Completed'
                      : stage.status === 'in_progress'
                        ? 'In progress'
                        : 'Pending'}
                  </span>
                </div>
                <p>
                  <strong>{stage.title}</strong>
                </p>
                <p>{stage.summary}</p>
                {stage.dependsOnDocs.length > 0 && (
                  <p className="dvh-hint">
                    Related documents:{' '}
                    {stage.dependsOnDocs
                      .map((docId) => DOCUMENT_DEPENDENCIES.find((d) => d.id === docId)?.title || docId)
                      .join('; ')}
                  </p>
                )}
              </li>
            ))}
          </ol>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <h3 style={{ margin: 0 }}>Printable &amp; exportable preparation checklist</h3>
            <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }} aria-live="polite">
              {progress.completed} of {progress.total} complete ({progress.percent}%)
            </span>
          </div>
          <progress
            className="dvh-progress"
            value={progress.completed}
            max={progress.total}
            aria-label="Preparation checklist completion"
          />

          <ul className="dvh-checklist">
            {PREPARATION_CHECKLIST_ITEMS.map((item) => {
              const checked = completedChecklistIds.includes(item.id);
              return (
                <li key={item.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <span>
                      <span className={checked ? 'dvh-checklist-done' : undefined}>
                        {item.label}
                      </span>
                      <span className="dvh-hint">{item.hint}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          <div className="dvh-toolbar-actions dvh-no-print">
            <button type="button" className="dvh-btn dvh-btn--primary" onClick={handlePrint}>
              Print checklist
            </button>
            <button type="button" className="dvh-btn" onClick={handleExportMarkdown}>
              Export Markdown (.md)
            </button>
            <button type="button" className="dvh-btn" onClick={handleExportJson}>
              Export JSON snapshot
            </button>
            <button type="button" className="dvh-btn" onClick={handleCopyExport}>
              Copy checklist summary
            </button>
          </div>
        </section>

        {/* TAB 3: PRIVATE USER NOTES & ACKNOWLEDGEMENTS */}
        <section
          id="dvh-panel-private"
          role="tabpanel"
          aria-labelledby="dvh-tab-private"
          hidden={activeTab !== 'private'}
          className="dvh-panel"
        >
          <div className="dvh-badges">
            <span className="dvh-badge dvh-badge--private">Private User Note Layer</span>
          </div>
          <h2>Private Notes &amp; Acknowledgement Reference Tracker</h2>
          <p className="dvh-callout dvh-callout--private">
            Everything entered here stays strictly in your browser ({storageMode}). It is{' '}
            <strong>never</strong> merged with official records or submitted to any department.
            Reference numbers are automatically masked before saving.
          </p>

          <h3>Log an enquiry / acknowledgement reference</h3>
          <form onSubmit={handleAddAcknowledgement}>
            <div className="dvh-form-grid">
              <div className="dvh-field">
                <label htmlFor="dvh-ack-ref">Official acknowledgement reference (will be masked)</label>
                <input
                  id="dvh-ack-ref"
                  type="text"
                  value={ackRefInput}
                  onChange={(event) => setAckRefInput(event.target.value)}
                  placeholder="Example: AHD/CAMP/2026/0142"
                />
                {ackRefInput.trim() && (
                  <span className="dvh-hint">
                    Saved preview: <strong>{maskReferenceCode(ackRefInput)}</strong>
                  </span>
                )}
              </div>
              <div className="dvh-field">
                <label htmlFor="dvh-ack-office">Responsible office / facility</label>
                <input
                  id="dvh-ack-office"
                  type="text"
                  value={ackOfficeInput}
                  onChange={(event) => setAckOfficeInput(event.target.value)}
                  placeholder="Example: District Veterinary Centre"
                />
              </div>
              <div className="dvh-field">
                <label htmlFor="dvh-ack-channel">Official channel used</label>
                <input
                  id="dvh-ack-channel"
                  type="text"
                  value={ackChannelInput}
                  onChange={(event) => setAckChannelInput(event.target.value)}
                  placeholder="Example: Hospital desk / State portal"
                />
              </div>
              <div className="dvh-field">
                <label htmlFor="dvh-ack-date">Submission / enquiry date</label>
                <input
                  id="dvh-ack-date"
                  type="date"
                  value={ackDateInput}
                  onChange={(event) => setAckDateInput(event.target.value)}
                />
              </div>
              <div className="dvh-field">
                <label htmlFor="dvh-ack-status">Current status</label>
                <select
                  id="dvh-ack-status"
                  value={ackStatusInput}
                  onChange={(event) => setAckStatusInput(event.target.value)}
                >
                  {ACK_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dvh-field">
                <label htmlFor="dvh-ack-next">Next follow-up action</label>
                <input
                  id="dvh-ack-next"
                  type="text"
                  value={ackNextActionInput}
                  onChange={(event) => setAckNextActionInput(event.target.value)}
                  placeholder="Example: Confirm revised camp date"
                />
              </div>
            </div>
            <button type="submit" className="dvh-btn dvh-btn--primary">
              Add masked reference
            </button>
          </form>

          {ackWarning && (
            <p className="dvh-callout dvh-callout--warn" role="alert">
              {ackWarning}
            </p>
          )}

          {acknowledgements.length === 0 ? (
            <p className="dvh-hint" style={{ marginTop: '0.75rem' }}>
              No acknowledgement references saved locally yet.
            </p>
          ) : (
            <ul className="dvh-entry-list">
              {acknowledgements.map((ack) => (
                <li key={ack.id} className="dvh-entry-card">
                  <div className="dvh-badges">
                    <span className="dvh-badge dvh-badge--private">Private</span>
                    <span className="dvh-badge">{ack.referenceMasked}</span>
                  </div>
                  <p style={{ margin: '0.25rem 0' }}>
                    <strong>{ack.office}</strong> · {ack.channel} ·{' '}
                    <time dateTime={ack.submittedDate}>{ack.submittedDate}</time>
                  </p>
                  {ack.nextAction && (
                    <p style={{ margin: '0.25rem 0', fontSize: '0.9rem' }}>
                      <strong>Next action:</strong> {ack.nextAction}
                    </p>
                  )}
                  <div className="dvh-toolbar-actions dvh-no-print" style={{ margin: '0.45rem 0 0' }}>
                    <label className="dvh-sr-only" htmlFor={`dvh-ack-status-${ack.id}`}>
                      Update status for {ack.referenceMasked}
                    </label>
                    <select
                      id={`dvh-ack-status-${ack.id}`}
                      value={ack.status}
                      onChange={(event) => handleUpdateAckStatus(ack.id, event.target.value)}
                    >
                      {ACK_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="dvh-btn dvh-btn--danger"
                      onClick={() => handleRemoveAck(ack.id)}
                    >
                      Remove
                    </button>
                  </div>
                  <details className="dvh-details">
                    <summary>Status history ({ack.history?.length || 0})</summary>
                    <ul className="dvh-history-list">
                      {(ack.history || []).map((h, i) => (
                        <li key={`${ack.id}-h-${i}`}>
                          <time dateTime={h.date}>{h.date}</time> — <strong>{h.status}</strong>:{' '}
                          {h.note}
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          )}

          <h3>Private preparation note</h3>
          <div className="dvh-field">
            <label htmlFor="dvh-private-note">Personal note (redacted automatically on export)</label>
            <textarea
              id="dvh-private-note"
              rows={4}
              maxLength={800}
              value={privateNote}
              onChange={(event) => setPrivateNote(event.target.value)}
              placeholder="Write questions to ask the veterinary officer or local travel notes. Do not include passwords, OTPs, or ID numbers."
            />
            <span className="dvh-hint">{privateNote.length}/800 characters.</span>
          </div>
          {privateNoteScan.blocked && (
            <p className="dvh-callout dvh-callout--warn" role="alert">
              Sensitive data detected ({privateNoteScan.categories.join(', ')}). Remove it before
              saving or exporting — exports automatically redact these patterns.
            </p>
          )}
          {privateNote.trim() && privateNoteScan.blocked && (
            <p className="dvh-hint">
              Redacted preview: <code>{sanitizeUserNote(privateNote, 800).text}</code>
            </p>
          )}

          <div className="dvh-toolbar-actions dvh-no-print" style={{ marginTop: '1rem' }}>
            <button type="button" className="dvh-btn dvh-btn--danger" onClick={handleClearLocalData}>
              Clear all local workspace data
            </button>
          </div>
        </section>

        {/* TAB 4: COMMUNITY OBSERVATIONS (UNVERIFIED) */}
        <section
          id="dvh-panel-community"
          role="tabpanel"
          aria-labelledby="dvh-tab-community"
          hidden={activeTab !== 'community'}
          className="dvh-panel"
        >
          <div className="dvh-badges">
            <span className="dvh-badge dvh-badge--community">
              Community Observation Layer (Unverified)
            </span>
          </div>
          <h2>Unverified Community Observations</h2>
          <div className="dvh-callout dvh-callout--community" role="note">
            <strong>Not an official finding or alert:</strong> Community observations drafted here
            remain strictly local inside this hub and are <strong>never</strong> presented as
            official government orders, confirmed outbreaks, or allegations. To send an anonymous
            observation for private moderator review on the existing server queue, use the{' '}
            <Link to="/veterinary-services">Public Veterinary Services Directory</Link>.
          </div>

          <form onSubmit={handleAddObservation}>
            <div className="dvh-form-grid">
              <div className="dvh-field">
                <label htmlFor="dvh-obs-area">Locality / district</label>
                <input
                  id="dvh-obs-area"
                  type="text"
                  required
                  value={obsAreaInput}
                  onChange={(event) => setObsAreaInput(event.target.value)}
                  placeholder="Example: Kollam · Block area"
                />
              </div>
              <div className="dvh-field">
                <label htmlFor="dvh-obs-category">Observation type</label>
                <select
                  id="dvh-obs-category"
                  value={obsCategoryInput}
                  onChange={(event) => setObsCategoryInput(event.target.value)}
                >
                  {OBSERVATION_CATEGORIES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dvh-field">
                <label htmlFor="dvh-obs-date">Date observed</label>
                <input
                  id="dvh-obs-date"
                  type="date"
                  value={obsDateInput}
                  onChange={(event) => setObsDateInput(event.target.value)}
                />
              </div>
            </div>
            <div className="dvh-field" style={{ marginBottom: '0.75rem' }}>
              <label htmlFor="dvh-obs-summary">
                Factual observation summary (no allegations, names, or ID numbers)
              </label>
              <textarea
                id="dvh-obs-summary"
                required
                rows={3}
                maxLength={400}
                value={obsSummaryInput}
                onChange={(event) => setObsSummaryInput(event.target.value)}
                placeholder="Example: Notice board showed an older camp date; office closed when visited."
              />
            </div>
            <button type="submit" className="dvh-btn dvh-btn--primary">
              Save unverified observation draft
            </button>
          </form>

          {obsWarning && (
            <p className="dvh-callout dvh-callout--warn" role="alert">
              {obsWarning}
            </p>
          )}

          {observations.length === 0 ? (
            <p className="dvh-hint" style={{ marginTop: '0.75rem' }}>
              No unverified community observations drafted locally.
            </p>
          ) : (
            <ul className="dvh-entry-list">
              {observations.map((obs) => (
                <li key={obs.id} className="dvh-entry-card">
                  <div className="dvh-badges">
                    <span className="dvh-badge dvh-badge--community">Unverified</span>
                    <span className="dvh-badge">{obs.jurisdiction}</span>
                    <span className="dvh-badge">{obs.dateObserved}</span>
                  </div>
                  <p style={{ margin: '0.3rem 0' }}>{obs.summary}</p>
                  <p className="dvh-hint">{obs.statusLabel}</p>
                  {obs.caution?.flagged && (
                    <p className="dvh-hint" style={{ color: '#92400e' }}>
                      Caution: {obs.caution.guidance}
                    </p>
                  )}
                  <button
                    type="button"
                    className="dvh-btn dvh-btn--danger dvh-no-print"
                    style={{ marginTop: '0.45rem' }}
                    onClick={() => handleRemoveObservation(obs.id)}
                  >
                    Remove draft
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* TAB 5: CORRECTIONS & REPORTING */}
        <section
          id="dvh-panel-corrections"
          role="tabpanel"
          aria-labelledby="dvh-tab-corrections"
          hidden={activeTab !== 'corrections'}
          className="dvh-panel"
        >
          <h2>Source Correction &amp; Reporting Routes</h2>
          <p className="dvh-callout dvh-callout--guidance">
            Found an outdated camp date, broken official link, missing corrigendum, or incorrect
            jurisdiction? Draft a factual correction note below and share it with the responsible
            authority or through the{' '}
            <Link to="/veterinary-services">existing veterinary observation review route</Link>.
            Drafts created here are saved locally and are <strong>not</strong> submitted
            automatically.
          </p>

          <form onSubmit={handleAddCorrection}>
            <div className="dvh-form-grid">
              <div className="dvh-field">
                <label htmlFor="dvh-cor-record">Record to correct</label>
                <select
                  id="dvh-cor-record"
                  value={corRecordId}
                  onChange={(event) => setCorRecordId(event.target.value)}
                >
                  {initialRecords.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dvh-field">
                <label htmlFor="dvh-cor-issue">Issue type</label>
                <select
                  id="dvh-cor-issue"
                  value={corIssueType}
                  onChange={(event) => setCorIssueType(event.target.value)}
                >
                  {CORRECTION_ISSUE_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="dvh-field" style={{ marginBottom: '0.75rem' }}>
              <label htmlFor="dvh-cor-details">What needs correction?</label>
              <textarea
                id="dvh-cor-details"
                required
                rows={3}
                maxLength={400}
                value={corDetails}
                onChange={(event) => setCorDetails(event.target.value)}
                placeholder="Describe the outdated date, broken URL, or missing corrigendum clearly without personal details."
              />
            </div>
            <div className="dvh-field" style={{ marginBottom: '0.75rem' }}>
              <label htmlFor="dvh-cor-ref">Optional official circular/URL reference</label>
              <input
                id="dvh-cor-ref"
                type="text"
                maxLength={200}
                value={corRefNote}
                onChange={(event) => setCorRefNote(event.target.value)}
                placeholder="Official department notice title or HTTPS URL"
              />
            </div>
            <button type="submit" className="dvh-btn dvh-btn--primary">
              Create correction draft
            </button>
          </form>

          {corrections.length === 0 ? (
            <p className="dvh-hint" style={{ marginTop: '0.75rem' }}>
              No source correction drafts prepared yet.
            </p>
          ) : (
            <ul className="dvh-entry-list">
              {corrections.map((cor) => (
                <li key={cor.id} className="dvh-entry-card">
                  <div className="dvh-badges">
                    <span className="dvh-badge dvh-badge--warn">Correction Draft</span>
                    <span className="dvh-badge">{cor.issueType}</span>
                    <span className="dvh-badge">{cor.createdDate}</span>
                  </div>
                  <p style={{ margin: '0.25rem 0' }}>
                    <strong>{cor.recordTitle}</strong>
                  </p>
                  <p style={{ margin: '0.25rem 0' }}>{cor.details}</p>
                  {cor.officialReferenceNote && (
                    <p className="dvh-hint">Reference: {cor.officialReferenceNote}</p>
                  )}
                  <p className="dvh-hint">{cor.statusLabel}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="dvh-footer">
          <p style={{ margin: 0 }}>
            Civic Help Setu provides civic transparency and preparation guidance only. Always confirm
            schedules, fees, eligibility, and official orders directly with the responsible
            government veterinary authority. Do not disclose passwords, OTPs, or full identity
            numbers.
          </p>
        </footer>
      </div>
    </main>
  );
}
