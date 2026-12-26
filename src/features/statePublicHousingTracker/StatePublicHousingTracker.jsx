import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITATIVE_SOURCES,
  CORRECTION_ISSUE_TYPES,
  NON_DETERMINATION_NOTICE,
  PRIVACY_NOTICE,
  PROCESS_STAGES,
  PUBLISHED_STATUS_OPTIONS,
  RECORD_CATEGORIES,
  RECORD_ORIGINS,
  SYNTHETIC_RECORDS_NOTICE,
  TRACKER_REFERENCE_DATE,
} from './catalog.js';
import { safeExternalHref, scanSensitiveInput } from './privacy.js';
import { clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';
import {
  appendStatusHistoryEntry,
  buildCorrectionReport,
  buildEnquiryDraft,
  createInitialTrackerState,
  createSafeEntryRecord,
  enrichRecordWithSource,
  exportChecklistMarkdown,
  exportRecordsCsv,
  filterTrackerRecords,
  getFilterFacets,
  normalizePersistedState,
  summarizeTrackerState,
  validateSourceMetadata,
} from './trackerEngine.js';
import './workspace.css';

const TABS = [
  { id: 'records', label: 'Tracker & Records' },
  { id: 'sources', label: 'Sources & Freshness' },
  { id: 'process', label: 'Process & Checklists' },
  { id: 'enquiry', label: 'Enquiry & Notes' },
  { id: 'correction', label: 'Correction / Reporting' },
];

const DEFAULT_FILTERS = {
  query: '',
  jurisdiction: 'all',
  authority: 'all',
  category: 'all',
  origin: 'all',
  status: 'all',
  dateFrom: '',
  dateTo: '',
  onlyAttention: false,
};

function originBadgeClass(origin) {
  if (origin === 'official') return 'sph-badge sph-badge--official';
  if (origin === 'community') return 'sph-badge sph-badge--community';
  return 'sph-badge sph-badge--private';
}

function originShortLabel(origin) {
  return RECORD_ORIGINS.find((o) => o.id === origin)?.shortLabel || origin;
}

function statusLabel(statusId) {
  return PUBLISHED_STATUS_OPTIONS.find((s) => s.id === statusId)?.label || statusId;
}

function categoryLabel(categoryId) {
  return RECORD_CATEGORIES.find((c) => c.id === categoryId)?.label || categoryId;
}

function freshnessBadge(validation) {
  if (!validation) return { cls: 'sph-badge sph-badge--unavailable', text: 'Unverified' };
  if (validation.isUnavailable) {
    return { cls: 'sph-badge sph-badge--unavailable', text: 'Source unavailable' };
  }
  if (!validation.isValid) {
    return { cls: 'sph-badge sph-badge--unavailable', text: 'Metadata invalid' };
  }
  if (validation.isStale) {
    return {
      cls: 'sph-badge sph-badge--stale',
      text: `Stale (${validation.daysSinceVerified}d old)`,
    };
  }
  return { cls: 'sph-badge sph-badge--fresh', text: 'Verified fresh' };
}

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function StatePublicHousingTracker({
  initialState = null,
  initialSources = AUTHORITATIVE_SOURCES,
  initialViewState = 'ready',
  initialErrorMessage = '',
  referenceDate = TRACKER_REFERENCE_DATE,
  storageKey = 'default',
  onRetry = null,
}) {
  const uid = useId();
  const tabRefs = useRef({});

  const [viewState, setViewState] = useState(initialViewState);
  const [errorMessage, setErrorMessage] = useState(initialErrorMessage);
  const [activeTab, setActiveTab] = useState('records');
  const [storageMode, setStorageMode] = useState('memory');
  const [liveMessage, setLiveMessage] = useState('');

  const [trackerState, setTrackerState] = useState(() => {
    if (initialState) return normalizePersistedState(initialState);
    if (typeof window !== 'undefined') {
      const loaded = loadTrackerState(storageKey);
      if (loaded.state) return normalizePersistedState(loaded.state);
    }
    return createInitialTrackerState();
  });

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [expandedRecordId, setExpandedRecordId] = useState('rec-mh-official-01');
  const [statusUpdateDrafts, setStatusUpdateDrafts] = useState({});

  const [entryForm, setEntryForm] = useState({
    origin: 'private_note',
    title: '',
    jurisdiction: 'Maharashtra',
    authority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    category: 'grievance_process',
    sourceId: 'src-mhada-portal',
    acknowledgementRef: '',
    followUpAction: '',
    summary: '',
  });
  const [entryFeedback, setEntryFeedback] = useState('');

  const [enquiryForm, setEnquiryForm] = useState({
    jurisdiction: 'Maharashtra',
    authority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    officialUrl: 'https://housing.mhada.gov.in/',
    noticeRef: '',
    acknowledgementRef: '',
    summary: '',
  });

  const [correctionForm, setCorrectionForm] = useState({
    sourceId: initialSources[0]?.id || '',
    issueType: 'stale_date',
    suggestedUrl: '',
    details: '',
  });
  const [correctionFeedback, setCorrectionFeedback] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined' || initialState) return;
    const loaded = loadTrackerState(storageKey);
    setStorageMode(loaded.storageMode);
  }, [initialState, storageKey]);

  useEffect(() => {
    if (typeof window === 'undefined' || initialState) return;
    const saved = saveTrackerState(storageKey, trackerState);
    setStorageMode(saved.storageMode);
  }, [trackerState, initialState, storageKey]);

  const enrichedRecords = useMemo(
    () =>
      trackerState.records.map((rec) =>
        enrichRecordWithSource(rec, initialSources, { referenceDate }),
      ),
    [trackerState.records, initialSources, referenceDate],
  );

  const facets = useMemo(
    () => getFilterFacets(trackerState.records, initialSources),
    [trackerState.records, initialSources],
  );

  const filteredRecords = useMemo(
    () => filterTrackerRecords(enrichedRecords, filters),
    [enrichedRecords, filters],
  );

  const summary = useMemo(
    () =>
      summarizeTrackerState(enrichedRecords, initialSources, trackerState.checklist, {
        referenceDate,
      }),
    [enrichedRecords, initialSources, trackerState.checklist, referenceDate],
  );

  const sourceRows = useMemo(
    () =>
      initialSources.map((src) => ({
        source: src,
        validation: validateSourceMetadata(src, { referenceDate }),
      })),
    [initialSources, referenceDate],
  );

  const entrySensitiveScan = useMemo(
    () =>
      scanSensitiveInput(
        [
          entryForm.title,
          entryForm.summary,
          entryForm.acknowledgementRef,
          entryForm.followUpAction,
        ].join(' '),
      ),
    [entryForm],
  );

  const enquiryPreview = useMemo(
    () => buildEnquiryDraft({ ...enquiryForm, date: referenceDate }),
    [enquiryForm, referenceDate],
  );

  const markdownChecklist = useMemo(
    () => exportChecklistMarkdown(trackerState.checklist, enrichedRecords, initialSources),
    [trackerState.checklist, enrichedRecords, initialSources],
  );

  const announce = (msg) => setLiveMessage(msg);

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
    tabRefs.current[nextTab.id]?.focus();
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    announce('All search and filter controls reset.');
  };

  const handleToggleChecklistItem = (itemId) => {
    setTrackerState((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) =>
        item.id === itemId ? { ...item, checked: !item.checked } : item,
      ),
    }));
    announce('Checklist progress updated.');
  };

  const handleToggleDependency = (recordId, depId) => {
    setTrackerState((prev) => ({
      ...prev,
      records: prev.records.map((rec) =>
        rec.id !== recordId
          ? rec
          : {
              ...rec,
              documentDependencies: (rec.documentDependencies || []).map((dep) =>
                dep.id === depId
                  ? { ...dep, status: dep.status === 'ready' ? 'pending' : 'ready' }
                  : dep,
              ),
            },
      ),
    }));
    announce('Document dependency status updated locally.');
  };

  const handleToggleFollowUp = (recordId, actionId) => {
    setTrackerState((prev) => ({
      ...prev,
      records: prev.records.map((rec) =>
        rec.id !== recordId
          ? rec
          : {
              ...rec,
              followUpActions: (rec.followUpActions || []).map((act) =>
                act.id === actionId ? { ...act, completed: !act.completed } : act,
              ),
            },
      ),
    }));
    announce('Follow-up action status updated locally.');
  };

  const handleAddStatusUpdate = (recordId) => {
    const draft = statusUpdateDrafts[recordId] || {};
    const nextStatus = draft.status || 'open_for_review';
    const note = draft.note || '';
    setTrackerState((prev) => ({
      ...prev,
      records: prev.records.map((rec) =>
        rec.id === recordId
          ? appendStatusHistoryEntry(rec, nextStatus, note, referenceDate)
          : rec,
      ),
    }));
    setStatusUpdateDrafts((prev) => ({ ...prev, [recordId]: { status: nextStatus, note: '' } }));
    announce('Status history entry appended locally.');
  };

  const handleCreateEntry = (event) => {
    event.preventDefault();
    const res = createSafeEntryRecord(entryForm, { today: referenceDate });
    if (!res.ok) {
      setEntryFeedback(res.error);
      announce(res.error);
      return;
    }
    setTrackerState((prev) => ({
      ...prev,
      records: [res.record, ...prev.records],
    }));
    setExpandedRecordId(res.record.id);
    setEntryForm((prev) => ({
      ...prev,
      title: '',
      acknowledgementRef: '',
      followUpAction: '',
      summary: '',
    }));
    const msg = res.wasRedacted
      ? `Saved locally with automatic redaction (${res.detectedCategories.join(', ')} removed).`
      : `Saved locally under ${originShortLabel(res.record.origin)}.`;
    setEntryFeedback(msg);
    announce(msg);
  };

  const handleSubmitCorrection = (event) => {
    event.preventDefault();
    const selectedSource = initialSources.find((s) => s.id === correctionForm.sourceId);
    const res = buildCorrectionReport({
      ...correctionForm,
      sourceTitle: selectedSource?.title || 'Unspecified source',
    });
    if (!res.ok) {
      setCorrectionFeedback(res.error);
      announce(res.error);
      return;
    }
    setTrackerState((prev) => ({
      ...prev,
      correctionReports: [res.report, ...(prev.correctionReports || [])],
    }));
    setCorrectionForm((prev) => ({ ...prev, suggestedUrl: '', details: '' }));
    const msg = res.report.redactedSensitiveData
      ? `Correction report ${res.report.reportId} saved locally (sensitive text automatically redacted).`
      : `Correction report ${res.report.reportId} saved locally for export or issue submission.`;
    setCorrectionFeedback(msg);
    announce(msg);
  };

  const handleFlagSourceForCorrection = (sourceId) => {
    setCorrectionForm((prev) => ({
      ...prev,
      sourceId,
      issueType: 'stale_date',
    }));
    setActiveTab('correction');
    announce('Opened Correction / Reporting tab for the selected source.');
  };

  const handleResetDemoData = () => {
    clearTrackerState(storageKey);
    const fresh = createInitialTrackerState();
    setTrackerState(fresh);
    setFilters(DEFAULT_FILTERS);
    setViewState('ready');
    setErrorMessage('');
    announce('Workspace reset to default illustrative practice records.');
  };

  const handleRetry = () => {
    if (typeof onRetry === 'function') {
      onRetry();
    } else {
      setViewState('ready');
      setErrorMessage('');
      announce('Tracker view reloaded.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div className="section sph-workspace">
      <div className="container">
        <div className="sph-sr-only" role="status" aria-live="polite" aria-atomic="true">
          {liveMessage}
        </div>

        <Link to="/learn" className="sph-back-link sph-no-print">
          ← Back to civic learning &amp; transparency tools
        </Link>

        <header className="sph-header">
          <p className="sph-kicker">
            Modular Civic Transparency Tracker · Issue #5458 · Reference date: {referenceDate}
          </p>
          <h1>State Public Housing Allotment Waiting List &amp; Grievance Process Transparency Tracker</h1>
          <p className="sph-lead">
            Organize authoritative state housing portal sources, understand waiting-list and
            grievance process stages, separate official records from unverified observations and
            private notes, prepare factual enquiries, and export printable checklists.
          </p>
        </header>

        <div className="sph-callout sph-callout--info" role="note">
          <strong>Non-determination notice:</strong> {NON_DETERMINATION_NOTICE}
        </div>
        <div className="sph-callout sph-callout--privacy" role="note">
          <strong>Privacy guardrail:</strong> {PRIVACY_NOTICE} Local storage mode:{' '}
          <code>{storageMode}</code>.
        </div>
        <div className="sph-callout sph-callout--warn" role="note">
          <strong>Practice data disclosure:</strong> {SYNTHETIC_RECORDS_NOTICE}
        </div>

        {viewState === 'loading' && (
          <section className="sph-state-panel" role="status" aria-busy="true">
            <h2>Loading public housing tracker…</h2>
            <p>Preparing source registry, freshness checks, and saved local notes.</p>
          </section>
        )}

        {viewState === 'error' && (
          <section className="sph-state-panel sph-callout--error" role="alert">
            <h2>Unable to load tracker records</h2>
            <p>
              {errorMessage ||
                'An unexpected error prevented reading the local tracker snapshot. Your saved data has not been sent anywhere.'}
            </p>
            <div className="sph-btn-row" style={{ justifyContent: 'center' }}>
              <button type="button" className="sph-btn sph-btn--primary" onClick={handleRetry}>
                Retry loading
              </button>
              <button type="button" className="sph-btn" onClick={handleResetDemoData}>
                Reset to illustrative records
              </button>
            </div>
          </section>
        )}

        {viewState === 'ready' && (
          <>
            <section aria-label="Tracker summary metrics" className="sph-summary-grid">
              <div className="sph-stat-card">
                <p className="sph-stat-label">Official Records</p>
                <p className="sph-stat-value">{summary.officialCount}</p>
              </div>
              <div className="sph-stat-card">
                <p className="sph-stat-label">Community (Unverified)</p>
                <p className="sph-stat-value">{summary.communityCount}</p>
              </div>
              <div className="sph-stat-card">
                <p className="sph-stat-label">Private Notes (Local)</p>
                <p className="sph-stat-value">{summary.privateNoteCount}</p>
              </div>
              <div className="sph-stat-card">
                <p className="sph-stat-label">Stale Sources</p>
                <p className="sph-stat-value">{summary.staleSourceCount}</p>
              </div>
              <div className="sph-stat-card">
                <p className="sph-stat-label">Unavailable / Invalid Sources</p>
                <p className="sph-stat-value">{summary.unavailableSourceCount}</p>
              </div>
              <div className="sph-stat-card">
                <p className="sph-stat-label">Checklist Reviewed</p>
                <p className="sph-stat-value">
                  {summary.checklistDone}/{summary.checklistTotal}
                </p>
              </div>
            </section>

            <div
              className="sph-tabs sph-no-print"
              role="tablist"
              aria-label="Public housing tracker sections"
            >
              {TABS.map((tab, idx) => (
                <button
                  key={tab.id}
                  id={`sph-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  className="sph-tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`sph-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'records' && (
              <section
                id="sph-panel-records"
                role="tabpanel"
                aria-labelledby="sph-tab-records"
              >
                <h2>Allotment Waiting-List &amp; Grievance Records</h2>
                <p>
                  Records are grouped and labelled by origin so{' '}
                  <strong>Public Official Records</strong> are never confused with{' '}
                  <strong>Community Observations (Unverified)</strong> or{' '}
                  <strong>Private User Notes (Local Only)</strong>.
                </p>

                <form
                  className="sph-filters sph-no-print"
                  aria-label="Filter tracker records"
                  onSubmit={(e) => e.preventDefault()}
                >
                  <div className="sph-field">
                    <label htmlFor={`${uid}-query`}>Search records</label>
                    <input
                      id={`${uid}-query`}
                      type="search"
                      placeholder="Notice ref, authority, URL, keyword…"
                      value={filters.query}
                      onChange={(e) => handleFilterChange('query', e.target.value)}
                    />
                  </div>
                  <div className="sph-field">
                    <label htmlFor={`${uid}-jurisdiction`}>Jurisdiction</label>
                    <select
                      id={`${uid}-jurisdiction`}
                      value={filters.jurisdiction}
                      onChange={(e) => handleFilterChange('jurisdiction', e.target.value)}
                    >
                      <option value="all">All jurisdictions</option>
                      {facets.jurisdictions.map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sph-field">
                    <label htmlFor={`${uid}-authority`}>Responsible authority</label>
                    <select
                      id={`${uid}-authority`}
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
                  <div className="sph-field">
                    <label htmlFor={`${uid}-category`}>Category</label>
                    <select
                      id={`${uid}-category`}
                      value={filters.category}
                      onChange={(e) => handleFilterChange('category', e.target.value)}
                    >
                      <option value="all">All categories</option>
                      {facets.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sph-field">
                    <label htmlFor={`${uid}-origin`}>Record origin</label>
                    <select
                      id={`${uid}-origin`}
                      value={filters.origin}
                      onChange={(e) => handleFilterChange('origin', e.target.value)}
                    >
                      <option value="all">All origins</option>
                      {facets.origins.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sph-field">
                    <label htmlFor={`${uid}-status`}>Published status</label>
                    <select
                      id={`${uid}-status`}
                      value={filters.status}
                      onChange={(e) => handleFilterChange('status', e.target.value)}
                    >
                      <option value="all">All statuses</option>
                      {facets.statuses.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sph-field">
                    <label htmlFor={`${uid}-from`}>Published from</label>
                    <input
                      id={`${uid}-from`}
                      type="date"
                      value={filters.dateFrom}
                      onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
                    />
                  </div>
                  <div className="sph-field">
                    <label htmlFor={`${uid}-to`}>Published to</label>
                    <input
                      id={`${uid}-to`}
                      type="date"
                      value={filters.dateTo}
                      onChange={(e) => handleFilterChange('dateTo', e.target.value)}
                    />
                  </div>
                  <div className="sph-filter-actions">
                    <label className="sph-checkbox-inline">
                      <input
                        type="checkbox"
                        checked={filters.onlyAttention}
                        onChange={(e) => handleFilterChange('onlyAttention', e.target.checked)}
                      />
                      Stale / unavailable sources only
                    </label>
                    <button type="button" className="sph-btn" onClick={handleResetFilters}>
                      Reset filters
                    </button>
                  </div>
                </form>

                <p>
                  Showing <strong>{filteredRecords.length}</strong> of{' '}
                  <strong>{enrichedRecords.length}</strong> records.
                </p>

                {filteredRecords.length === 0 ? (
                  <div className="sph-state-panel" role="status">
                    <h3>No matching records</h3>
                    <p>
                      No records matched the current search or filter criteria. Clear filters to
                      inspect all official, community, and private records.
                    </p>
                    <button type="button" className="sph-btn sph-btn--primary" onClick={handleResetFilters}>
                      Show all records
                    </button>
                  </div>
                ) : (
                  <div className="sph-card-list">
                    {filteredRecords.map((rec) => {
                      const isExpanded = expandedRecordId === rec.id;
                      const badge = freshnessBadge(rec.sourceValidation);
                      const safeHref = safeExternalHref(rec.source?.officialUrl);
                      const statusDraft = statusUpdateDrafts[rec.id] || {
                        status: rec.currentStatus,
                        note: '',
                      };

                      return (
                        <article key={rec.id} className="sph-card">
                          <div className="sph-badge-row">
                            <span className={originBadgeClass(rec.origin)}>
                              {originShortLabel(rec.origin)}
                            </span>
                            <span className={badge.cls}>{badge.text}</span>
                            {rec.isSynthetic && (
                              <span className="sph-badge sph-badge--synthetic">
                                Illustrative practice entry
                              </span>
                            )}
                          </div>

                          <h3>{rec.title}</h3>
                          <p>{rec.summary}</p>

                          <div className="sph-meta-grid">
                            <div>
                              <strong>Jurisdiction:</strong> {rec.jurisdiction}
                            </div>
                            <div>
                              <strong>Authority:</strong> {rec.authority}
                            </div>
                            <div>
                              <strong>Category:</strong> {categoryLabel(rec.category)}
                            </div>
                            <div>
                              <strong>Published / Effective:</strong>{' '}
                              {rec.publishedDate || 'Unspecified'}
                            </div>
                            <div>
                              <strong>Current Status:</strong> {statusLabel(rec.currentStatus)}
                            </div>
                            <div>
                              <strong>Last Verified:</strong>{' '}
                              {rec.source?.lastVerifiedDate || 'Unverified'}
                            </div>
                          </div>

                          {rec.sourceValidation?.isUnavailable && (
                            <div className="sph-callout sph-callout--error" role="alert">
                              <strong>Unavailable source warning:</strong>{' '}
                              {rec.source?.availabilityReason ||
                                'Upstream notice snapshot is unavailable. Do not assume approval, rejection, or refund status.'}{' '}
                              {safeHref && (
                                <a href={safeHref} target="_blank" rel="noopener noreferrer">
                                  Check live official portal
                                </a>
                              )}
                            </div>
                          )}

                          {!rec.sourceValidation?.isUnavailable &&
                            rec.sourceValidation?.isStale && (
                              <div className="sph-callout sph-callout--warn" role="note">
                                <strong>Stale source warning:</strong> Last verified{' '}
                                {rec.sourceValidation.daysSinceVerified} days ago. Confirm current
                                circulars directly on the official portal.
                              </div>
                            )}

                          {rec.origin === 'community' && (
                            <div className="sph-callout sph-callout--warn" role="note">
                              <strong>Unverified observation:</strong> Community notes are NOT
                              official findings, policy decisions, or authority determinations.
                            </div>
                          )}

                          <div className="sph-btn-row sph-no-print">
                            <button
                              type="button"
                              className="sph-btn"
                              aria-expanded={isExpanded}
                              aria-controls={`sph-details-${rec.id}`}
                              onClick={() =>
                                setExpandedRecordId(isExpanded ? '' : rec.id)
                              }
                            >
                              {isExpanded ? 'Hide record details' : 'Inspect notices, dependencies & history'}
                            </button>
                            {rec.source?.id && (
                              <button
                                type="button"
                                className="sph-btn"
                                onClick={() => handleFlagSourceForCorrection(rec.source.id)}
                              >
                                Report outdated / incorrect source
                              </button>
                            )}
                          </div>

                          {isExpanded && (
                            <div id={`sph-details-${rec.id}`} className="sph-details-panel">
                              <div>
                                <h4>Source Provenance</h4>
                                <p>
                                  <strong>{rec.source?.title || 'Missing source citation'}</strong>
                                  <br />
                                  Official URL:{' '}
                                  {safeHref ? (
                                    <a href={safeHref} target="_blank" rel="noopener noreferrer">
                                      {rec.source.officialUrl}
                                    </a>
                                  ) : (
                                    <span>Unavailable or invalid URL</span>
                                  )}
                                  <br />
                                  Publication: {rec.source?.publicationDate || 'Unspecified'} ·
                                  Effective: {rec.source?.effectiveDate || 'Unspecified'} ·
                                  Last verified: {rec.source?.lastVerifiedDate || 'Unverified'}
                                </p>
                              </div>

                              <div>
                                <h4>Notices</h4>
                                {(rec.notices || []).length === 0 ? (
                                  <p>No official circular references attached to this entry.</p>
                                ) : (
                                  <ul className="sph-sublist">
                                    {rec.notices.map((n) => (
                                      <li key={n.id}>
                                        <strong>{n.noticeRef}</strong> — {n.title} ({n.issuedDate}):{' '}
                                        {n.note}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>

                              <div>
                                <h4>Document Dependencies (Local Tracking Only)</h4>
                                <ul className="sph-sublist">
                                  {(rec.documentDependencies || []).map((dep) => (
                                    <li key={dep.id}>
                                      <label className="sph-checkbox-inline">
                                        <input
                                          type="checkbox"
                                          checked={dep.status === 'ready'}
                                          onChange={() =>
                                            handleToggleDependency(rec.id, dep.id)
                                          }
                                        />
                                        <span>
                                          <strong>{dep.name}</strong> ({dep.status}) —{' '}
                                          {dep.sourceNote}
                                        </span>
                                      </label>
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              <div>
                                <h4>Milestones &amp; Acknowledgement References</h4>
                                <ul className="sph-sublist">
                                  {(rec.milestones || []).map((ms) => (
                                    <li key={ms.id}>
                                      <strong>{ms.label}</strong> — {ms.state}
                                      {ms.date ? ` (${ms.date})` : ''}
                                    </li>
                                  ))}
                                </ul>
                                {(rec.acknowledgementRefs || []).length > 0 ? (
                                  <ul className="sph-sublist">
                                    {rec.acknowledgementRefs.map((ack) => (
                                      <li key={ack.id}>
                                        Masked ref: <code>{ack.maskedRef}</code> · {ack.channel} (
                                        {ack.loggedDate})
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p>No masked acknowledgement references recorded yet.</p>
                                )}
                              </div>

                              <div>
                                <h4>Follow-Up Actions</h4>
                                {(rec.followUpActions || []).length === 0 ? (
                                  <p>No follow-up actions recorded.</p>
                                ) : (
                                  <ul className="sph-sublist">
                                    {rec.followUpActions.map((act) => (
                                      <li key={act.id}>
                                        <label className="sph-checkbox-inline">
                                          <input
                                            type="checkbox"
                                            checked={Boolean(act.completed)}
                                            onChange={() =>
                                              handleToggleFollowUp(rec.id, act.id)
                                            }
                                          />
                                          <span>
                                            {act.action} — <em>{act.owner}</em> ({act.dueLabel})
                                          </span>
                                        </label>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>

                              <div>
                                <h4>Status History</h4>
                                <ol className="sph-sublist">
                                  {(rec.statusHistory || []).map((entry, idx) => (
                                    <li key={`${rec.id}-hist-${idx}`}>
                                      <strong>{entry.date}</strong> · {statusLabel(entry.status)} (
                                      {entry.sourceLabel}): {entry.note}
                                    </li>
                                  ))}
                                </ol>

                                <div className="sph-filters sph-no-print" style={{ marginTop: '0.75rem' }}>
                                  <div className="sph-field">
                                    <label htmlFor={`${uid}-st-${rec.id}`}>Update local status</label>
                                    <select
                                      id={`${uid}-st-${rec.id}`}
                                      value={statusDraft.status}
                                      onChange={(e) =>
                                        setStatusUpdateDrafts((prev) => ({
                                          ...prev,
                                          [rec.id]: { ...statusDraft, status: e.target.value },
                                        }))
                                      }
                                    >
                                      {PUBLISHED_STATUS_OPTIONS.map((opt) => (
                                        <option key={opt.id} value={opt.id}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="sph-field">
                                    <label htmlFor={`${uid}-stnote-${rec.id}`}>
                                      Factual status note (auto-redacted)
                                    </label>
                                    <input
                                      id={`${uid}-stnote-${rec.id}`}
                                      type="text"
                                      placeholder="e.g., Checked official portal notice page"
                                      value={statusDraft.note}
                                      onChange={(e) =>
                                        setStatusUpdateDrafts((prev) => ({
                                          ...prev,
                                          [rec.id]: { ...statusDraft, note: e.target.value },
                                        }))
                                      }
                                    />
                                  </div>
                                  <div className="sph-filter-actions">
                                    <button
                                      type="button"
                                      className="sph-btn sph-btn--primary"
                                      onClick={() => handleAddStatusUpdate(rec.id)}
                                    >
                                      Append history entry
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'sources' && (
              <section
                id="sph-panel-sources"
                role="tabpanel"
                aria-labelledby="sph-tab-sources"
              >
                <h2>Authoritative Source Registry &amp; Freshness Checks</h2>
                <p>
                  Every official source lists its title, HTTPS official URL, jurisdiction,
                  publication/effective date, and last-verified date. Entries older than 90 days
                  surface a <strong>Stale</strong> warning; unreachable snapshots surface an{' '}
                  <strong>Unavailable</strong> warning instead of inventing data.
                </p>

                <div className="sph-table-wrap">
                  <table className="sph-table">
                    <thead>
                      <tr>
                        <th scope="col">Source Title &amp; Scope</th>
                        <th scope="col">Jurisdiction &amp; Authority</th>
                        <th scope="col">Dates (Published / Effective / Last Verified)</th>
                        <th scope="col">Freshness &amp; Validation</th>
                        <th scope="col" className="sph-no-print">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sourceRows.map(({ source, validation }) => {
                        const badge = freshnessBadge(validation);
                        const href = safeExternalHref(source.officialUrl);
                        return (
                          <tr key={source.id}>
                            <td>
                              <strong>{source.title}</strong>
                              <br />
                              {href ? (
                                <a href={href} target="_blank" rel="noopener noreferrer">
                                  {source.officialUrl}
                                </a>
                              ) : (
                                <span>Invalid or missing URL</span>
                              )}
                              <br />
                              <small>{source.scopeNote}</small>
                            </td>
                            <td>
                              <strong>{source.jurisdiction}</strong>
                              <br />
                              {source.authority}
                            </td>
                            <td>
                              Published: {source.publicationDate || 'Missing'}
                              <br />
                              Effective: {source.effectiveDate || 'Missing'}
                              <br />
                              Last verified: {source.lastVerifiedDate || 'Missing'}
                            </td>
                            <td>
                              <span className={badge.cls}>{badge.text}</span>
                              {source.isSyntheticSnapshot && (
                                <div style={{ marginTop: '0.25rem' }}>
                                  <span className="sph-badge sph-badge--synthetic">
                                    Practice snapshot
                                  </span>
                                </div>
                              )}
                              {validation.errors.map((err) => (
                                <p key={err} style={{ margin: '0.35rem 0 0', color: '#991b1b' }}>
                                  {err}
                                </p>
                              ))}
                              {validation.warnings.map((warn) => (
                                <p key={warn} style={{ margin: '0.35rem 0 0', color: '#92400e' }}>
                                  {warn}
                                </p>
                              ))}
                            </td>
                            <td className="sph-no-print">
                              <button
                                type="button"
                                className="sph-btn"
                                onClick={() => handleFlagSourceForCorrection(source.id)}
                              >
                                Report update
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === 'process' && (
              <section
                id="sph-panel-process"
                role="tabpanel"
                aria-labelledby="sph-tab-process"
              >
                <h2>Process Stages &amp; Printable / Exportable Checklist</h2>
                <p>
                  Deterministic guidance outlining standard public housing waiting-list and
                  grievance process stages. This tool does not hardcode fees, eligibility rules,
                  contacts, or statutory deadlines — verify active scheme brochures directly.
                </p>

                <div className="sph-btn-row sph-no-print" style={{ marginBottom: '1rem' }}>
                  <button type="button" className="sph-btn sph-btn--primary" onClick={handlePrint}>
                    Print checklist &amp; dossier
                  </button>
                  <button
                    type="button"
                    className="sph-btn"
                    onClick={() => {
                      const ok = downloadTextFile(
                        'state-public-housing-checklist.md',
                        markdownChecklist,
                        'text/markdown;charset=utf-8',
                      );
                      announce(ok ? 'Markdown checklist downloaded.' : 'Use copy preview below.');
                    }}
                  >
                    Export Markdown (.md)
                  </button>
                  <button
                    type="button"
                    className="sph-btn"
                    onClick={() => {
                      const csv = exportRecordsCsv(enrichedRecords);
                      const ok = downloadTextFile(
                        'state-public-housing-records.csv',
                        csv,
                        'text/csv;charset=utf-8',
                      );
                      announce(ok ? 'CSV records exported.' : 'CSV export unavailable.');
                    }}
                  >
                    Export CSV (.csv)
                  </button>
                  <button
                    type="button"
                    className="sph-btn"
                    onClick={() => {
                      const json = JSON.stringify(
                        {
                          exportedAt: referenceDate,
                          disclaimer: NON_DETERMINATION_NOTICE,
                          checklist: trackerState.checklist,
                          records: trackerState.records,
                          sources: initialSources,
                        },
                        null,
                        2,
                      );
                      const ok = downloadTextFile(
                        'state-public-housing-tracker.json',
                        json,
                        'application/json;charset=utf-8',
                      );
                      announce(ok ? 'JSON snapshot exported.' : 'JSON export unavailable.');
                    }}
                  >
                    Export JSON (.json)
                  </button>
                </div>

                {PROCESS_STAGES.map((stage) => {
                  const stageItems = trackerState.checklist.filter(
                    (item) => item.stageId === stage.id,
                  );
                  return (
                    <div key={stage.id} className="sph-checklist-group">
                      <h3>
                        Stage {stage.order}: {stage.title}
                      </h3>
                      <p>{stage.summary}</p>
                      <p>
                        <strong>Document dependencies to verify offline:</strong>
                      </p>
                      <ul className="sph-sublist">
                        {stage.documentDependencies.map((doc) => (
                          <li key={doc}>{doc}</li>
                        ))}
                      </ul>
                      <p style={{ marginTop: '0.65rem' }}>
                        <strong>Verification checklist:</strong>
                      </p>
                      {stageItems.map((item) => (
                        <div key={item.id} className="sph-checklist-item">
                          <input
                            id={`${uid}-${item.id}`}
                            type="checkbox"
                            checked={item.checked}
                            onChange={() => handleToggleChecklistItem(item.id)}
                          />
                          <label htmlFor={`${uid}-${item.id}`}>
                            <strong>{item.title}</strong>
                            {item.required ? ' (Required check)' : ' (Optional)'}
                            <br />
                            <small>{item.note}</small>
                          </label>
                        </div>
                      ))}
                    </div>
                  );
                })}

                <div className="sph-field">
                  <label htmlFor={`${uid}-export-preview`}>Exportable Markdown preview</label>
                  <textarea
                    id={`${uid}-export-preview`}
                    className="sph-preview"
                    readOnly
                    value={markdownChecklist}
                  />
                </div>
              </section>
            )}

            {activeTab === 'enquiry' && (
              <section
                id="sph-panel-enquiry"
                role="tabpanel"
                aria-labelledby="sph-tab-enquiry"
              >
                <h2>Enquiry Preparation, Private Notes &amp; Community Observations</h2>
                <p>
                  Log local reminders or clearly labelled unverified community observations, and
                  prepare a neutral, factual enquiry draft. Sensitive personal identifiers,
                  passwords, OTPs, and full ID numbers are detected and automatically redacted.
                </p>

                <div className="sph-two-col">
                  <form className="sph-card" onSubmit={handleCreateEntry}>
                    <h3>Add Private Note or Community Observation</h3>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-entry-origin`}>Record classification</label>
                      <select
                        id={`${uid}-entry-origin`}
                        value={entryForm.origin}
                        onChange={(e) =>
                          setEntryForm((prev) => ({ ...prev, origin: e.target.value }))
                        }
                      >
                        <option value="private_note">Private User Note (Local Only)</option>
                        <option value="community">Community Observation (Unverified)</option>
                      </select>
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-entry-title`}>Short factual title</label>
                      <input
                        id={`${uid}-entry-title`}
                        type="text"
                        required
                        placeholder="e.g., Check revised waiting-list circular"
                        value={entryForm.title}
                        onChange={(e) =>
                          setEntryForm((prev) => ({ ...prev, title: e.target.value }))
                        }
                      />
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-entry-jurisdiction`}>Jurisdiction</label>
                      <select
                        id={`${uid}-entry-jurisdiction`}
                        value={entryForm.jurisdiction}
                        onChange={(e) =>
                          setEntryForm((prev) => ({ ...prev, jurisdiction: e.target.value }))
                        }
                      >
                        {facets.jurisdictions.map((j) => (
                          <option key={j} value={j}>
                            {j}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-entry-source`}>Linked official source</label>
                      <select
                        id={`${uid}-entry-source`}
                        value={entryForm.sourceId}
                        onChange={(e) => {
                          const src = initialSources.find((s) => s.id === e.target.value);
                          setEntryForm((prev) => ({
                            ...prev,
                            sourceId: e.target.value,
                            authority: src?.authority || prev.authority,
                            jurisdiction: src?.jurisdiction || prev.jurisdiction,
                          }));
                        }}
                      >
                        {initialSources.map((src) => (
                          <option key={src.id} value={src.id}>
                            {src.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-entry-ack`}>
                        Acknowledgement reference (masked automatically)
                      </label>
                      <input
                        id={`${uid}-entry-ack`}
                        type="text"
                        placeholder="Optional — e.g., ACK-2026-8842"
                        value={entryForm.acknowledgementRef}
                        onChange={(e) =>
                          setEntryForm((prev) => ({
                            ...prev,
                            acknowledgementRef: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-entry-action`}>Follow-up action</label>
                      <input
                        id={`${uid}-entry-action`}
                        type="text"
                        placeholder="e.g., Recheck official notice page next week"
                        value={entryForm.followUpAction}
                        onChange={(e) =>
                          setEntryForm((prev) => ({ ...prev, followUpAction: e.target.value }))
                        }
                      />
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-entry-summary`}>Notes (no OTPs/passwords/full IDs)</label>
                      <textarea
                        id={`${uid}-entry-summary`}
                        rows={3}
                        placeholder="Keep descriptions factual and neutral."
                        value={entryForm.summary}
                        onChange={(e) =>
                          setEntryForm((prev) => ({ ...prev, summary: e.target.value }))
                        }
                      />
                    </div>

                    {entrySensitiveScan.blocked && (
                      <div className="sph-callout sph-callout--error" role="alert">
                        <strong>Sensitive data detected:</strong>{' '}
                        {entrySensitiveScan.labels.join(', ')}. Sensitive values will be
                        automatically redacted before saving locally.
                      </div>
                    )}

                    <div className="sph-btn-row" style={{ marginTop: '0.75rem' }}>
                      <button type="submit" className="sph-btn sph-btn--primary">
                        Save entry locally
                      </button>
                    </div>
                    {entryFeedback && (
                      <p role="status" style={{ marginTop: '0.5rem' }}>
                        {entryFeedback}
                      </p>
                    )}
                  </form>

                  <div className="sph-card">
                    <h3>Factual Enquiry Draft Builder</h3>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-enq-jurisdiction`}>Jurisdiction</label>
                      <input
                        id={`${uid}-enq-jurisdiction`}
                        type="text"
                        value={enquiryForm.jurisdiction}
                        onChange={(e) =>
                          setEnquiryForm((prev) => ({ ...prev, jurisdiction: e.target.value }))
                        }
                      />
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-enq-authority`}>Responsible authority</label>
                      <input
                        id={`${uid}-enq-authority`}
                        type="text"
                        value={enquiryForm.authority}
                        onChange={(e) =>
                          setEnquiryForm((prev) => ({ ...prev, authority: e.target.value }))
                        }
                      />
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-enq-url`}>Official portal checked</label>
                      <input
                        id={`${uid}-enq-url`}
                        type="url"
                        value={enquiryForm.officialUrl}
                        onChange={(e) =>
                          setEnquiryForm((prev) => ({ ...prev, officialUrl: e.target.value }))
                        }
                      />
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-enq-notice`}>Notice / circular reference</label>
                      <input
                        id={`${uid}-enq-notice`}
                        type="text"
                        placeholder="e.g., Official circular ref/date"
                        value={enquiryForm.noticeRef}
                        onChange={(e) =>
                          setEnquiryForm((prev) => ({ ...prev, noticeRef: e.target.value }))
                        }
                      />
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-enq-ack`}>
                        Acknowledgement reference (auto-masked)
                      </label>
                      <input
                        id={`${uid}-enq-ack`}
                        type="text"
                        placeholder="e.g., MHD-2026-4412"
                        value={enquiryForm.acknowledgementRef}
                        onChange={(e) =>
                          setEnquiryForm((prev) => ({
                            ...prev,
                            acknowledgementRef: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-enq-summary`}>Factual question</label>
                      <textarea
                        id={`${uid}-enq-summary`}
                        rows={3}
                        placeholder="Describe what official status clarification is needed."
                        value={enquiryForm.summary}
                        onChange={(e) =>
                          setEnquiryForm((prev) => ({ ...prev, summary: e.target.value }))
                        }
                      />
                    </div>

                    {enquiryPreview.wasRedacted && (
                      <div className="sph-callout sph-callout--warn" role="note">
                        Sensitive patterns redacted automatically in the preview (
                        {enquiryPreview.detectedCategories.join(', ')}).
                      </div>
                    )}

                    <div className="sph-field" style={{ marginTop: '0.75rem' }}>
                      <label htmlFor={`${uid}-enq-preview`}>Redacted enquiry draft preview</label>
                      <textarea
                        id={`${uid}-enq-preview`}
                        className="sph-preview"
                        readOnly
                        value={enquiryPreview.text}
                      />
                    </div>
                    <div className="sph-btn-row sph-no-print" style={{ marginTop: '0.5rem' }}>
                      <button
                        type="button"
                        className="sph-btn"
                        onClick={() => {
                          downloadTextFile('housing-enquiry-draft.txt', enquiryPreview.text);
                          announce('Enquiry draft downloaded.');
                        }}
                      >
                        Download draft (.txt)
                      </button>
                      <button type="button" className="sph-btn" onClick={handlePrint}>
                        Print draft
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'correction' && (
              <section
                id="sph-panel-correction"
                role="tabpanel"
                aria-labelledby="sph-tab-correction"
              >
                <h2>Correction &amp; Source-Issue Reporting Route</h2>
                <p>
                  Found a stale verification date, broken official link, wrong authority mapping,
                  or wording that blurs unverified observations with official findings? Prepare a
                  privacy-redacted correction report below. Submitted reports remain local until
                  you export or submit them to the project maintainers.
                </p>

                <div className="sph-two-col">
                  <form className="sph-card" onSubmit={handleSubmitCorrection}>
                    <h3>Log a Source Correction Report</h3>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-corr-src`}>Affected source</label>
                      <select
                        id={`${uid}-corr-src`}
                        value={correctionForm.sourceId}
                        onChange={(e) =>
                          setCorrectionForm((prev) => ({ ...prev, sourceId: e.target.value }))
                        }
                      >
                        {initialSources.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title} ({s.jurisdiction})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-corr-type`}>Issue type</label>
                      <select
                        id={`${uid}-corr-type`}
                        value={correctionForm.issueType}
                        onChange={(e) =>
                          setCorrectionForm((prev) => ({ ...prev, issueType: e.target.value }))
                        }
                      >
                        {CORRECTION_ISSUE_TYPES.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-corr-url`}>
                        Suggested official HTTPS URL (optional)
                      </label>
                      <input
                        id={`${uid}-corr-url`}
                        type="url"
                        placeholder="https://..."
                        value={correctionForm.suggestedUrl}
                        onChange={(e) =>
                          setCorrectionForm((prev) => ({ ...prev, suggestedUrl: e.target.value }))
                        }
                      />
                    </div>
                    <div className="sph-field">
                      <label htmlFor={`${uid}-corr-details`}>
                        What needs correcting? (No personal IDs or credentials)
                      </label>
                      <textarea
                        id={`${uid}-corr-details`}
                        rows={4}
                        required
                        placeholder="Explain the outdated date, broken URL, or factual mismatch."
                        value={correctionForm.details}
                        onChange={(e) =>
                          setCorrectionForm((prev) => ({ ...prev, details: e.target.value }))
                        }
                      />
                    </div>
                    <div className="sph-btn-row" style={{ marginTop: '0.75rem' }}>
                      <button type="submit" className="sph-btn sph-btn--primary">
                        Create redacted correction report
                      </button>
                    </div>
                    {correctionFeedback && (
                      <p role="status" style={{ marginTop: '0.5rem' }}>
                        {correctionFeedback}
                      </p>
                    )}
                  </form>

                  <div className="sph-card">
                    <h3>Official Grievance &amp; Maintainer Escalation Routes</h3>
                    <ul className="sph-sublist">
                      <li>
                        <strong>Project data corrections:</strong> Export your redacted report
                        and open an issue on{' '}
                        <a
                          href="https://github.com/GoldRay19/Civic-Help-Setu/issues"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Civic-Help-Setu GitHub Issues
                        </a>
                        .
                      </li>
                      <li>
                        <strong>Central public grievance portal:</strong>{' '}
                        <a
                          href="https://pgportal.gov.in/"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          CPGRAMS (pgportal.gov.in)
                        </a>
                      </li>
                      <li>
                        <strong>State portals:</strong> Aaple Sarkar (Maharashtra), PGMS
                        (Delhi), Mudhalvarin Mugavari (Tamil Nadu), and Janaspandana (Karnataka)
                        are listed under <em>Sources &amp; Freshness</em>.
                      </li>
                    </ul>

                    <h4 style={{ marginTop: '1rem' }}>Saved Correction Reports (Local Queue)</h4>
                    {(trackerState.correctionReports || []).length === 0 ? (
                      <p>No correction reports logged yet in this browser.</p>
                    ) : (
                      <ul className="sph-sublist">
                        {trackerState.correctionReports.map((rep) => (
                          <li key={rep.reportId}>
                            <strong>{rep.issueLabel}</strong> — {rep.sourceTitle} (
                            <code>{rep.reportId}</code>)
                            <br />
                            <small>{rep.details}</small>
                          </li>
                        ))}
                      </ul>
                    )}

                    {(trackerState.correctionReports || []).length > 0 && (
                      <div className="sph-btn-row sph-no-print" style={{ marginTop: '0.75rem' }}>
                        <button
                          type="button"
                          className="sph-btn"
                          onClick={() => {
                            downloadTextFile(
                              'housing-tracker-correction-reports.json',
                              JSON.stringify(trackerState.correctionReports, null, 2),
                              'application/json;charset=utf-8',
                            );
                            announce('Correction reports exported as JSON.');
                          }}
                        >
                          Export reports (.json)
                        </button>
                      </div>
                    )}

                    <div className="sph-btn-row sph-no-print" style={{ marginTop: '1rem' }}>
                      <button type="button" className="sph-btn" onClick={handleResetDemoData}>
                        Reset local workspace data
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
