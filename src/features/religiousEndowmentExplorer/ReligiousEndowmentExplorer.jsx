import { useContext, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileWarning,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { LanguageContext } from '../../context/LanguageContext.jsx';
import { DATASET_METADATA, ENDOWMENT_RECORDS, GLOSSARY_TERMS } from './dataset.js';
import {
  buildSummaryStats,
  collectEditorialReviewQueue,
  collectProvenanceLog,
  compareNoticeVersions,
  deriveFacets,
  enrichRecord,
  filterGlossaryTerms,
  filterRecords,
  getDocumentedBeneficiaryFacilities,
} from './explorerEngine.js';
import { EXPLORER_LANGUAGES, getExplorerStrings } from './i18n.js';
import {
  buildQueryObjectionMemo,
  detectSensitiveContent,
  exportProvenanceCsv,
  redactSensitiveText,
} from './privacy.js';
import {
  ATTACHMENT_STATUSES,
  HUMAN_REVIEW_LABELS,
  NOTICE_STATUS_LABELS,
  formatDisclosedInr,
  formatDisplayDate,
  safeOfficialUrl,
} from './schemas.js';
import { loadLocalState, saveLocalState } from './storage.js';
import './explorer.css';

const TABS = [
  'notices',
  'services',
  'compare',
  'objections',
  'editorial',
  'glossary',
];

function triggerTextDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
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

function StatusBadge({ status }) {
  const tone =
    status === 'open'
      ? 'ok'
      : status === 'withdrawn' || status === 'unavailable_source'
        ? 'danger'
        : status === 'amended' || status === 'closing_soon'
          ? 'warn'
          : 'info';
  return (
    <span className={`ree-badge ree-badge--${tone}`}>
      {NOTICE_STATUS_LABELS[status] || status}
    </span>
  );
}

function FreshnessBadge({ freshness }) {
  const tone =
    freshness.level === 'current'
      ? 'ok'
      : freshness.level === 'aging'
        ? 'warn'
        : 'danger';
  return <span className={`ree-badge ree-badge--${tone}`}>{freshness.label}</span>;
}

function ReviewBadge({ status }) {
  const tone = status === 'human_reviewed' ? 'ok' : status === 'needs_recheck' ? 'danger' : 'warn';
  return (
    <span className={`ree-badge ree-badge--${tone}`}>
      {HUMAN_REVIEW_LABELS[status] || status}
    </span>
  );
}

function formatDiffValue(field, value) {
  if (value === null || value === undefined || value === '') return 'Not disclosed in source';
  if (field === 'reserveAnnualRentInr' || field === 'emdInr') {
    return formatDisclosedInr(value);
  }
  if (field === 'status') {
    return NOTICE_STATUS_LABELS[value] || String(value);
  }
  return String(value);
}

export default function ReligiousEndowmentExplorer({
  records: recordsProp = ENDOWMENT_RECORDS,
  referenceDate = DATASET_METADATA.referenceDate,
  initialSourceState = 'ready',
}) {
  const langCtx = useContext(LanguageContext);
  const initialLang = EXPLORER_LANGUAGES.some((l) => l.code === langCtx?.language)
    ? langCtx.language
    : 'en';

  const [activeTab, setActiveTab] = useState('notices');
  const [lang, setLang] = useState(initialLang);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [sourceState, setSourceState] = useState(initialSourceState);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [jurisdiction, setJurisdiction] = useState('all');
  const [authorityCode, setAuthorityCode] = useState('all');
  const [district, setDistrict] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [flagFilter, setFlagFilter] = useState('all');
  const [sortBy, setSortBy] = useState('deadline_asc');

  // Selection & version comparison
  const enrichedRecords = useMemo(
    () => (Array.isArray(recordsProp) ? recordsProp.map((r) => enrichRecord(r, referenceDate)) : []),
    [recordsProp, referenceDate]
  );

  const [selectedId, setSelectedId] = useState(enrichedRecords[0]?.id || '');
  const [compareRecordId, setCompareRecordId] = useState(enrichedRecords[0]?.id || '');
  const [fromVersion, setFromVersion] = useState('');
  const [toVersion, setToVersion] = useState('');

  // Glossary & provenance filters
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [provRecordFilter, setProvRecordFilter] = useState('all');
  const [provSearch, setProvSearch] = useState('');

  // Local query/objection draft & editorial check state
  const [localState, setLocalState] = useState(() => loadLocalState());
  const [submissionType, setSubmissionType] = useState('query');
  const [applicantCategory, setApplicantCategory] = useState('Member of the Public');
  const [draftTopic, setDraftTopic] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftStatusMsg, setDraftStatusMsg] = useState('');

  const tabRefs = useRef([]);
  const strings = getExplorerStrings(lang);

  const facets = useMemo(() => deriveFacets(enrichedRecords), [enrichedRecords]);
  const stats = useMemo(
    () => buildSummaryStats(enrichedRecords, referenceDate),
    [enrichedRecords, referenceDate]
  );
  const filteredRecords = useMemo(
    () =>
      filterRecords(
        enrichedRecords,
        {
          search,
          jurisdiction,
          authorityCode,
          district,
          status: statusFilter,
          flagFilter,
          sortBy,
        },
        referenceDate
      ),
    [enrichedRecords, search, jurisdiction, authorityCode, district, statusFilter, flagFilter, sortBy, referenceDate]
  );

  const selectedRecord = useMemo(
    () =>
      enrichedRecords.find((r) => r.id === selectedId) ||
      filteredRecords[0] ||
      enrichedRecords[0] ||
      null,
    [enrichedRecords, filteredRecords, selectedId]
  );

  const compareRecord = useMemo(
    () => enrichedRecords.find((r) => r.id === compareRecordId) || enrichedRecords[0] || null,
    [enrichedRecords, compareRecordId]
  );

  const versionComparison = useMemo(() => {
    if (!compareRecord) return null;
    return compareNoticeVersions(compareRecord, fromVersion, toVersion);
  }, [compareRecord, fromVersion, toVersion]);

  const editorialQueue = useMemo(
    () => collectEditorialReviewQueue(enrichedRecords, referenceDate),
    [enrichedRecords, referenceDate]
  );

  const provenanceRows = useMemo(
    () => collectProvenanceLog(enrichedRecords, { recordId: provRecordFilter, search: provSearch }),
    [enrichedRecords, provRecordFilter, provSearch]
  );

  const filteredGlossary = useMemo(
    () => filterGlossaryTerms(GLOSSARY_TERMS, glossaryQuery),
    [glossaryQuery]
  );

  const sensitiveScan = useMemo(
    () => detectSensitiveContent(`${draftTopic}\n${draftNote}`),
    [draftTopic, draftNote]
  );

  function announce(message) {
    setLiveAnnouncement(message);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextIndex]?.focus();
      announce(`Switched to ${strings.tabs[nextTab]} tab.`);
    }
  }

  function resetFilters() {
    setSearch('');
    setJurisdiction('all');
    setAuthorityCode('all');
    setDistrict('all');
    setStatusFilter('all');
    setFlagFilter('all');
    setSortBy('deadline_asc');
    announce('All filters cleared.');
  }

  function handleRetryLoad() {
    setSourceState('ready');
    announce('Source feed reloaded.');
  }

  function handleSaveDraft(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    const redactedTopic = redactSensitiveText(draftTopic).trim();
    const redactedNote = redactSensitiveText(draftNote).trim();
    if (!redactedTopic && !redactedNote) {
      setDraftStatusMsg('Enter a brief subject or factual note before saving locally.');
      return;
    }
    const nextDraft = {
      id: `draft-${Date.now()}`,
      recordId: selectedRecord.id,
      assetReference: selectedRecord.assetReference,
      authorityName: selectedRecord.authorityName,
      submissionType,
      applicantCategory,
      topic: redactedTopic,
      note: redactedNote,
      preparedDate: referenceDate,
    };
    const nextState = {
      ...localState,
      drafts: [nextDraft, ...localState.drafts].slice(0, 25),
    };
    setLocalState(nextState);
    saveLocalState(nextState);
    setDraftTopic('');
    setDraftNote('');
    setDraftStatusMsg(
      'Draft saved to this browser only (sensitive PII/security terms automatically redacted). Nothing was sent to any authority.'
    );
    announce('Local draft saved.');
  }

  function handleDeleteDraft(id) {
    const nextState = {
      ...localState,
      drafts: localState.drafts.filter((d) => d.id !== id),
    };
    setLocalState(nextState);
    saveLocalState(nextState);
    announce('Draft deleted.');
  }

  function handleDownloadMemo() {
    if (!selectedRecord) return;
    const memo = buildQueryObjectionMemo({
      record: selectedRecord,
      submissionType,
      topic: draftTopic,
      draftNote,
      applicantCategory,
      preparedDate: referenceDate,
    });
    triggerTextDownload(`${selectedRecord.id}-query-memo.txt`, memo);
    announce('Plain-text memo prepared for download.');
  }

  function handleToggleEditorialCheck(key) {
    const nextState = {
      ...localState,
      editorialChecks: {
        ...localState.editorialChecks,
        [key]: !localState.editorialChecks[key],
      },
    };
    setLocalState(nextState);
    saveLocalState(nextState);
    announce('Local editorial triage flag updated.');
  }

  function handleDownloadProvenanceCsv() {
    const csv = exportProvenanceCsv(provenanceRows);
    triggerTextDownload('endowment-provenance-log.csv', csv, 'text/csv;charset=utf-8');
    announce('Provenance CSV prepared for download.');
  }

  const activeSummary = (record) =>
    record?.summaries?.[lang] || record?.summaries?.en || { text: '', humanReviewStatus: 'needs_recheck' };

  return (
    <main className={`ree-root ${lowBandwidth ? 'ree-low-bw' : ''}`}>
      <div className="ree-top-row">
        <Link to="/learn" className="ree-back">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{strings.backLink}</span>
        </Link>

        <div className="ree-top-controls">
          <label htmlFor="ree-lang-select" className="ree-muted">
            Language:
          </label>
          <select
            id="ree-lang-select"
            className="ree-select"
            value={lang}
            onChange={(e) => {
              setLang(e.target.value);
              announce(`Summary language changed to ${e.target.value}.`);
            }}
            aria-label="Select summary and interface language"
          >
            {EXPLORER_LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.nativeLabel} ({item.code.toUpperCase()})
              </option>
            ))}
          </select>

          <button
            type="button"
            className="ree-btn ree-btn--ghost"
            onClick={() => setLowBandwidth((prev) => !prev)}
            aria-pressed={lowBandwidth}
          >
            {lowBandwidth ? strings.lowBandwidthOn : strings.lowBandwidthOff}
          </button>
        </div>
      </div>

      <header className="ree-header">
        <p className="ree-kicker">{strings.kicker}</p>
        <h1>{strings.title}</h1>
        <p className="ree-lead">{strings.lead}</p>
      </header>

      <div className="ree-banner ree-banner--warn" role="note" aria-label="Illustrative data disclaimer">
        <strong>Illustrative Reference Data Notice (Reference Date: {referenceDate})</strong>
        <p>{DATASET_METADATA.notice}</p>
      </div>

      <div className="ree-banner ree-banner--privacy" role="note" aria-label="Separation and privacy safeguard">
        <strong>
          <ShieldCheck size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginInlineEnd: 6 }} />
          {strings.separationBannerTitle}
        </strong>
        <p>
          {strings.separationBannerBody} Private beneficiary details and sensitive site-security information
          (CCTV layouts, alarm codes, key custody, guard rosters, treasury routes) are excluded by design.
        </p>
      </div>

      <div className="ree-sim-bar" role="region" aria-label="Source retrieval state controls">
        <span>
          Source retrieval state: <strong>{sourceState}</strong>
        </span>
        <div className="ree-btn-row" style={{ marginTop: 0 }}>
          {['ready', 'loading', 'error', 'unavailable_source'].map((mode) => (
            <button
              key={mode}
              type="button"
              className={`ree-btn ${sourceState === mode ? 'ree-btn--primary' : 'ree-btn--ghost'}`}
              onClick={() => {
                setSourceState(mode);
                announce(`Viewing ${mode.replaceAll('_', ' ')} state.`);
              }}
            >
              {mode === 'unavailable_source' ? 'Unavailable Source' : mode[0].toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <p className="ree-sr-live" role="status" aria-live="polite">
        {liveAnnouncement || `Showing ${filteredRecords.length} of ${enrichedRecords.length} indexed endowment notices.`}
      </p>

      {sourceState === 'loading' && (
        <section className="ree-state-box" aria-busy="true" aria-live="polite">
          <h2>Loading officially disclosed notices…</h2>
          <p className="ree-muted">
            Retrieving latest notice index, rule citations, and verification timestamps. Please wait or switch back to the cached snapshot.
          </p>
        </section>
      )}

      {sourceState === 'error' && (
        <section className="ree-state-box" role="alert">
          <AlertTriangle size={28} aria-hidden="true" />
          <h2>Unable to retrieve endowment notice records</h2>
          <p className="ree-muted">
            The source feed could not be loaded. Check your connection, try retrying, or verify active notices directly on the administering authority portal (.gov.in / .nic.in).
          </p>
          <div className="ree-btn-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="ree-btn ree-btn--primary" onClick={handleRetryLoad}>
              <RefreshCw size={16} aria-hidden="true" />
              <span>Retry retrieval</span>
            </button>
          </div>
        </section>
      )}

      {sourceState === 'unavailable_source' && (
        <section className="ree-state-box" role="alert">
          <FileWarning size={28} aria-hidden="true" />
          <h2>Official source temporarily unavailable</h2>
          <p className="ree-muted">
            One or more administering authority portals did not respond during verification. Do not rely on expired deadlines or unverified third-party mirrors — check official office notice boards or retry later.
          </p>
          <div className="ree-btn-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="ree-btn ree-btn--primary" onClick={handleRetryLoad}>
              <RefreshCw size={16} aria-hidden="true" />
              <span>Return to verified local snapshot</span>
            </button>
          </div>
        </section>
      )}

      {sourceState === 'ready' && (
        <>
          <section className="ree-kpi-grid" aria-label="Dataset summary metrics">
            <div className="ree-kpi">
              <span className="ree-kpi-label">Indexed Notices</span>
              <span className="ree-kpi-value">{stats.totalNotices}</span>
            </div>
            <div className="ree-kpi">
              <span className="ree-kpi-label">Authorities</span>
              <span className="ree-kpi-value">{stats.authoritiesCount}</span>
            </div>
            <div className="ree-kpi">
              <span className="ree-kpi-label">Revised / Amended</span>
              <span className="ree-kpi-value">{stats.amendedOrRevisedCount}</span>
            </div>
            <div className="ree-kpi">
              <span className="ree-kpi-label">Withdrawn Tenders</span>
              <span className="ree-kpi-value">{stats.withdrawnCount}</span>
            </div>
            <div className="ree-kpi">
              <span className="ree-kpi-label">Missing Attachments</span>
              <span className="ree-kpi-value">{stats.missingAttachmentNotices}</span>
            </div>
            <div className="ree-kpi">
              <span className="ree-kpi-label">Stale / Aging</span>
              <span className="ree-kpi-value">{stats.staleOrAgingCount}</span>
            </div>
          </section>

          <div className="ree-tablist" role="tablist" aria-label="Explorer sections">
            {TABS.map((tabId, index) => (
              <button
                key={tabId}
                id={`ree-tab-${tabId}`}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                className="ree-tab"
                aria-selected={activeTab === tabId}
                aria-controls={`ree-panel-${tabId}`}
                tabIndex={activeTab === tabId ? 0 : -1}
                onClick={() => {
                  setActiveTab(tabId);
                  announce(`Switched to ${strings.tabs[tabId]} tab.`);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {strings.tabs[tabId]}
              </button>
            ))}
          </div>

          {/* TAB 1: ASSET LEASE NOTICES */}
          <section
            id="ree-panel-notices"
            role="tabpanel"
            aria-labelledby="ree-tab-notices"
            hidden={activeTab !== 'notices'}
            className="ree-panel"
          >
            <h2>Asset Management — Lease Notices &amp; Tender Timelines</h2>
            <p className="ree-muted">
              Indexed by administering authority, jurisdiction, district, and publicly disclosed asset reference.
              Every rule links to a cited official order, notice, or policy.
            </p>

            <div className="ree-filters" role="search" aria-label="Filter endowment lease notices">
              <div className="ree-field">
                <label htmlFor="ree-search">Search title, ID, or asset reference</label>
                <input
                  id="ree-search"
                  type="search"
                  className="ree-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="e.g. PTR-PUN-COM-042"
                />
              </div>

              <div className="ree-field">
                <label htmlFor="ree-jurisdiction-filter">Jurisdiction</label>
                <select
                  id="ree-jurisdiction-filter"
                  className="ree-select"
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                >
                  <option value="all">All jurisdictions</option>
                  {facets.jurisdictions.map((j) => (
                    <option key={j} value={j}>{j}</option>
                  ))}
                </select>
              </div>

              <div className="ree-field">
                <label htmlFor="ree-authority-filter">Administering authority</label>
                <select
                  id="ree-authority-filter"
                  className="ree-select"
                  value={authorityCode}
                  onChange={(e) => setAuthorityCode(e.target.value)}
                >
                  <option value="all">All authorities</option>
                  {facets.authorities.map((a) => (
                    <option key={a.code} value={a.code}>{a.name}</option>
                  ))}
                </select>
              </div>

              <div className="ree-field">
                <label htmlFor="ree-district-filter">District</label>
                <select
                  id="ree-district-filter"
                  className="ree-select"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                >
                  <option value="all">All districts</option>
                  {facets.districts.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div className="ree-field">
                <label htmlFor="ree-status-filter">Notice status</label>
                <select
                  id="ree-status-filter"
                  className="ree-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {Object.entries(NOTICE_STATUS_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </div>

              <div className="ree-field">
                <label htmlFor="ree-flag-filter">Review / quality flags</label>
                <select
                  id="ree-flag-filter"
                  className="ree-select"
                  value={flagFilter}
                  onChange={(e) => setFlagFilter(e.target.value)}
                >
                  <option value="all">Any record</option>
                  <option value="revised">Revised / amended (2+ versions)</option>
                  <option value="missing_attachments">Missing / broken attachments</option>
                  <option value="stale">Stale or aging verification</option>
                  <option value="conflicts">Conflicting source dates/fields</option>
                </select>
              </div>

              <div className="ree-field">
                <label htmlFor="ree-sort-select">Sort order</label>
                <select
                  id="ree-sort-select"
                  className="ree-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="deadline_asc">Bid deadline (soonest first)</option>
                  <option value="verified_desc">Last verified (newest first)</option>
                  <option value="effective_desc">Effective date (newest first)</option>
                  <option value="title_asc">Title (A–Z)</option>
                </select>
              </div>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="ree-state-box">
                <h3>No matching notices found</h3>
                <p className="ree-muted">
                  Try clearing one or more filters or broadening your search term.
                </p>
                <button type="button" className="ree-btn ree-btn--primary" onClick={resetFilters}>
                  Reset all filters
                </button>
              </div>
            ) : (
              <div className="ree-card-grid">
                {filteredRecords.map((record) => {
                  const summary = activeSummary(record);
                  const safeUrl = safeOfficialUrl(record.officialSourceUrl);
                  const isSelected = selectedRecord?.id === record.id;
                  return (
                    <article
                      key={record.id}
                      className={`ree-card ${isSelected ? 'ree-card--selected' : ''}`}
                    >
                      <div className="ree-badge-row">
                        <StatusBadge status={record.computed.timeline.effectiveStatus} />
                        <FreshnessBadge freshness={record.computed.freshness} />
                        {record.computed.hasMissingAttachments && (
                          <span className="ree-badge ree-badge--danger">Missing Attachment Flag</span>
                        )}
                        {record.computed.hasConflicts && (
                          <span className="ree-badge ree-badge--warn">Source Conflict Flag</span>
                        )}
                      </div>

                      <h3>{record.title}</h3>

                      <ul className="ree-meta-list">
                        <li>
                          <span className="ree-meta-key">Asset Reference</span>
                          <strong>{record.assetReference}</strong>
                        </li>
                        <li>
                          <span className="ree-meta-key">Jurisdiction / District</span>
                          {record.jurisdiction} — {record.district}
                        </li>
                        <li>
                          <span className="ree-meta-key">Publication / Effective</span>
                          {formatDisplayDate(record.publicationDate)} / {formatDisplayDate(record.effectiveDate)}
                        </li>
                        <li>
                          <span className="ree-meta-key">Last Verified</span>
                          {formatDisplayDate(record.lastVerifiedDate)}
                        </li>
                        <li>
                          <span className="ree-meta-key">Bid Deadline</span>
                          {formatDisplayDate(record.assetManagement.bidDeadlineDate)} ({record.computed.timeline.label})
                        </li>
                        <li>
                          <span className="ree-meta-key">Reserve Rent (Annual)</span>
                          {formatDisclosedInr(record.assetManagement.reserveAnnualRentInr)}
                        </li>
                      </ul>

                      <div className="ree-summary-box">
                        <div className="ree-badge-row" style={{ marginBottom: '0.35rem' }}>
                          <span className="ree-badge ree-badge--info">Summary ({lang.toUpperCase()})</span>
                          <ReviewBadge status={summary.humanReviewStatus} />
                        </div>
                        <p style={{ margin: 0 }}>{summary.text}</p>
                        <p className="ree-muted" style={{ margin: '0.25rem 0 0', fontSize: '0.78rem' }}>
                          Review metadata: {summary.reviewerRole || 'Not assigned'}
                          {summary.reviewedAt ? ` · Reviewed ${summary.reviewedAt}` : ''}
                        </p>
                      </div>

                      <div className="ree-btn-row">
                        <button
                          type="button"
                          className="ree-btn ree-btn--primary"
                          onClick={() => {
                            setSelectedId(record.id);
                            announce(`Inspecting full lease notice ${record.id}.`);
                          }}
                        >
                          {isSelected ? 'Selected — Details Below' : 'Inspect Details & Rules'}
                        </button>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ree-btn ree-btn--ghost"
                          >
                            <span>Official Portal</span>
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {selectedRecord && (
              <div className="ree-detail" aria-label={`Details for ${selectedRecord.title}`}>
                <h2>Selected Asset Record: {selectedRecord.id} ({selectedRecord.currentVersion})</h2>
                <p className="ree-muted">
                  Administering Authority: <strong>{selectedRecord.authorityName}</strong> · Jurisdiction:{' '}
                  <strong>{selectedRecord.jurisdiction}</strong> · Asset Reference:{' '}
                  <strong>{selectedRecord.assetReference}</strong>
                </p>

                {selectedRecord.computed.freshness.isStale && (
                  <div className="ree-banner ree-banner--warn" role="alert">
                    <strong>Stale or Aging Verification Warning</strong>
                    <p>
                      Last verified on {selectedRecord.lastVerifiedDate}. Re-verify terms, dates, and status directly on the official portal before relying on this record.
                    </p>
                  </div>
                )}

                {selectedRecord.conflicts.length > 0 && (
                  <div className="ree-banner ree-banner--danger" role="alert">
                    <strong>Conflicting Source Information Detected</strong>
                    {selectedRecord.conflicts.map((conf) => (
                      <p key={conf.id}>
                        <strong>{conf.field}:</strong> {conf.summary} — {conf.guidance}
                      </p>
                    ))}
                  </div>
                )}

                {selectedRecord.assetManagement.withdrawalReason && (
                  <div className="ree-banner ree-banner--danger">
                    <strong>Tender Withdrawn</strong>
                    <p>{selectedRecord.assetManagement.withdrawalReason}</p>
                  </div>
                )}

                <h3>Lease Application Conditions &amp; Disclosed Terms</h3>
                <ul className="ree-meta-list">
                  <li>
                    <span className="ree-meta-key">Lease Mode</span>
                    {selectedRecord.assetManagement.leaseMode}
                  </li>
                  <li>
                    <span className="ree-meta-key">Tenure</span>
                    {selectedRecord.assetManagement.tenureYears
                      ? `${selectedRecord.assetManagement.tenureYears} years`
                      : 'Not disclosed in source'}
                  </li>
                  <li>
                    <span className="ree-meta-key">Reserve Annual Rent</span>
                    {formatDisclosedInr(selectedRecord.assetManagement.reserveAnnualRentInr)}
                  </li>
                  <li>
                    <span className="ree-meta-key">Earnest Money Deposit (EMD)</span>
                    {formatDisclosedInr(selectedRecord.assetManagement.emdInr)}
                  </li>
                  <li>
                    <span className="ree-meta-key">Pre-bid Query Cutoff</span>
                    {formatDisplayDate(selectedRecord.assetManagement.preBidQueryDeadlineDate)}
                  </li>
                  <li>
                    <span className="ree-meta-key">Bid Submission Deadline</span>
                    {formatDisplayDate(selectedRecord.assetManagement.bidDeadlineDate)}
                  </li>
                </ul>
                <ul className="ree-list">
                  {selectedRecord.assetManagement.applicationConditions.map((cond) => (
                    <li key={cond}>{cond}</li>
                  ))}
                </ul>

                <h3>Published Tender Timeline</h3>
                <ol className="ree-list">
                  {selectedRecord.assetManagement.timeline.map((step) => (
                    <li key={`${step.stage}-${step.date}`}>
                      <strong>{step.date}</strong> — {step.stage}{' '}
                      <span className="ree-badge ree-badge--info">{step.state}</span>{' '}
                      <span className="ree-muted">({step.sourceRef})</span>
                    </li>
                  ))}
                </ol>

                <h3>Source-Linked Rules &amp; Orders</h3>
                <div className="ree-table-wrap">
                  <table className="ree-table">
                    <thead>
                      <tr>
                        <th>Rule ID &amp; Category</th>
                        <th>Rule Summary</th>
                        <th>Order Reference &amp; Dates</th>
                        <th>Official Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedRecord.assetManagement.rules.map((rule) => {
                        const url = safeOfficialUrl(rule.officialSourceUrl);
                        return (
                          <tr key={rule.id}>
                            <td data-label="Rule ID">
                              <strong>{rule.id}</strong> — {rule.category} ({rule.status})
                            </td>
                            <td data-label="Rule Summary">
                              {rule.ruleText}
                              <div className="ree-muted">{rule.legalBasis}</div>
                            </td>
                            <td data-label="Order Reference">
                              {rule.orderReference}
                              <div className="ree-muted">
                                Pub: {rule.publicationDate} · Eff: {rule.effectiveDate} · Ver: {rule.lastVerifiedDate}
                              </div>
                            </td>
                            <td data-label="Official Source">
                              {url ? (
                                <a href={url} target="_blank" rel="noopener noreferrer" className="ree-link">
                                  Open official portal
                                </a>
                              ) : (
                                'Invalid or missing source URL'
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <h3>Source Attachments &amp; Missing File Flags</h3>
                <ul className="ree-list">
                  {selectedRecord.attachments.map((att) => {
                    const isFlagged = att.status !== ATTACHMENT_STATUSES.AVAILABLE || !safeOfficialUrl(att.url);
                    return (
                      <li key={att.id}>
                        <strong>{att.title}</strong>{' '}
                        <span className={`ree-badge ree-badge--${isFlagged ? 'danger' : 'ok'}`}>
                          {isFlagged ? `Flagged for editorial review: ${att.status}` : 'Available'}
                        </span>{' '}
                        <span className="ree-muted">— {att.note}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>

          {/* TAB 2: BENEFICIARY SERVICES */}
          <section
            id="ree-panel-services"
            role="tabpanel"
            aria-labelledby="ree-tab-services"
            hidden={activeTab !== 'services'}
            className="ree-panel"
          >
            <h2>Public Beneficiary Services (Separated From Lease Records)</h2>
            <p className="ree-muted">
              Only public service facilities explicitly supported by a documented source disclosure appear below.
              Where documentation is absent, an explicit gap is shown rather than inventing amenities.
            </p>

            <div className="ree-card-grid">
              {enrichedRecords.map((record) => {
                const svc = getDocumentedBeneficiaryFacilities(record);
                return (
                  <article key={record.id} className="ree-card">
                    <div className="ree-badge-row">
                      <span className={`ree-badge ree-badge--${svc.documented ? 'ok' : 'warn'}`}>
                        {svc.documented ? 'Documented Disclosure' : 'Not Documented in Source'}
                      </span>
                      <span className="ree-badge ree-badge--info">{record.jurisdiction}</span>
                    </div>
                    <h3>{record.authorityName}</h3>
                    <p className="ree-muted" style={{ margin: 0 }}>
                      District: {record.district} · Record ID: {record.id} · Last verified: {record.lastVerifiedDate}
                    </p>
                    <p style={{ margin: 0 }}>{svc.message}</p>

                    {svc.documented ? (
                      <ul className="ree-list">
                        {svc.facilities.map((fac) => {
                          const facUrl = safeOfficialUrl(fac.officialSourceUrl);
                          return (
                            <li key={fac.id}>
                              <strong>{fac.name}</strong> ({fac.serviceType})
                              <div className="ree-muted">
                                Eligibility: {fac.eligibility} · Hours: {fac.publicHours}
                              </div>
                              <div className="ree-muted">
                                Source: {fac.sourceRef} · Verified {fac.lastVerifiedDate}
                                {facUrl && (
                                  <>
                                    {' · '}
                                    <a href={facUrl} target="_blank" rel="noopener noreferrer" className="ree-link">
                                      Portal
                                    </a>
                                  </>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="ree-banner ree-banner--warn" style={{ marginBottom: 0 }}>
                        <strong>Documentation Gap</strong>
                        <p>{record.beneficiaryService.gapNote}</p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* TAB 3: VERSION COMPARATOR */}
          <section
            id="ree-panel-compare"
            role="tabpanel"
            aria-labelledby="ree-tab-compare"
            hidden={activeTab !== 'compare'}
            className="ree-panel"
          >
            <h2>Compare Notice Versions &amp; Effective Dates</h2>
            <p className="ree-muted">
              Track corrigenda, revised lease conditions, extended deadlines, and withdrawn tenders side by side.
            </p>

            <div className="ree-filters">
              <div className="ree-field">
                <label htmlFor="ree-compare-record">Select notice</label>
                <select
                  id="ree-compare-record"
                  className="ree-select"
                  value={compareRecord?.id || ''}
                  onChange={(e) => {
                    setCompareRecordId(e.target.value);
                    setFromVersion('');
                    setToVersion('');
                  }}
                >
                  {enrichedRecords.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.jurisdiction} ({r.versions.length} ver.)
                    </option>
                  ))}
                </select>
              </div>

              {compareRecord && (
                <>
                  <div className="ree-field">
                    <label htmlFor="ree-from-version">Earlier version</label>
                    <select
                      id="ree-from-version"
                      className="ree-select"
                      value={versionComparison?.fromVersion?.version || ''}
                      onChange={(e) => setFromVersion(e.target.value)}
                    >
                      {compareRecord.versions.map((v) => (
                        <option key={v.version} value={v.version}>
                          {v.version} — {v.label} ({v.effectiveDate})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ree-field">
                    <label htmlFor="ree-to-version">Newer version</label>
                    <select
                      id="ree-to-version"
                      className="ree-select"
                      value={versionComparison?.toVersion?.version || ''}
                      onChange={(e) => setToVersion(e.target.value)}
                    >
                      {compareRecord.versions.map((v) => (
                        <option key={v.version} value={v.version}>
                          {v.version} — {v.label} ({v.effectiveDate})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>

            {versionComparison?.valid && (
              <>
                <div className="ree-banner">
                  <strong>
                    Comparing {versionComparison.fromVersion.version} ({versionComparison.fromVersion.effectiveDate}) →{' '}
                    {versionComparison.toVersion.version} ({versionComparison.toVersion.effectiveDate})
                  </strong>
                  <p>
                    {versionComparison.changedCount} changed field(s). Effective-date shift:{' '}
                    {versionComparison.effectiveDateShiftDays === null
                      ? 'Not available'
                      : `${versionComparison.effectiveDateShiftDays} day(s)`}.
                    {versionComparison.sameVersion && ' (Only one version or same version selected.)'}
                  </p>
                </div>

                <div className="ree-table-wrap">
                  <table className="ree-table">
                    <thead>
                      <tr>
                        <th>Field</th>
                        <th>{versionComparison.fromVersion.version} ({versionComparison.fromVersion.orderReference})</th>
                        <th>{versionComparison.toVersion.version} ({versionComparison.toVersion.orderReference})</th>
                        <th>Changed?</th>
                      </tr>
                    </thead>
                    <tbody>
                      {versionComparison.diffs.map((row) => (
                        <tr key={row.field} className={row.changed ? 'ree-row--changed' : ''}>
                          <td data-label="Field"><strong>{row.label}</strong></td>
                          <td data-label={versionComparison.fromVersion.version}>{formatDiffValue(row.field, row.before)}</td>
                          <td data-label={versionComparison.toVersion.version}>{formatDiffValue(row.field, row.after)}</td>
                          <td data-label="Changed">
                            {row.changed ? (
                              <span className="ree-badge ree-badge--warn">Revised</span>
                            ) : (
                              <span className="ree-badge">Unchanged</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* TAB 4: QUERY & OBJECTION WORKFLOW */}
          <section
            id="ree-panel-objections"
            role="tabpanel"
            aria-labelledby="ree-tab-objections"
            hidden={activeTab !== 'objections'}
            className="ree-panel"
          >
            <h2>Official Query &amp; Objection Process (Local Preparation Worksheet)</h2>
            <p className="ree-muted">
              This tool never submits anything to a government office. It explains the documented process and helps you prepare a privacy-safe local draft referencing official order numbers.
            </p>

            <div className="ree-field" style={{ maxWidth: 460 }}>
              <label htmlFor="ree-objection-record">Select notice &amp; administering authority</label>
              <select
                id="ree-objection-record"
                className="ree-select"
                value={selectedRecord?.id || ''}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {enrichedRecords.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} — {r.authorityName} ({r.jurisdiction})
                  </option>
                ))}
              </select>
            </div>

            {selectedRecord && (
              <>
                <div className="ree-banner" style={{ marginTop: '0.85rem' }}>
                  <strong>{selectedRecord.queryProcess.authorityLabel}</strong>
                  <p>{selectedRecord.queryProcess.disclosedContactNote}</p>
                </div>

                <h3>Official Filing Steps</h3>
                <ol className="ree-list">
                  {selectedRecord.queryProcess.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>

                <h3>References Required (Avoid Private IDs)</h3>
                <ul className="ree-list">
                  {selectedRecord.queryProcess.requiredReferences.map((ref) => (
                    <li key={ref}>{ref}</li>
                  ))}
                </ul>

                <p className="ree-muted">
                  <strong>Escalation:</strong> {selectedRecord.queryProcess.escalationChannel}
                </p>

                <form onSubmit={handleSaveDraft} style={{ marginTop: '1rem' }}>
                  <h3>Prepare Local Draft (Saved Only in Your Browser)</h3>
                  <div className="ree-filters">
                    <div className="ree-field">
                      <label htmlFor="ree-draft-type">Submission type</label>
                      <select
                        id="ree-draft-type"
                        className="ree-select"
                        value={submissionType}
                        onChange={(e) => setSubmissionType(e.target.value)}
                      >
                        <option value="query">Information Query</option>
                        <option value="objection">Formal Objection</option>
                      </select>
                    </div>
                    <div className="ree-field">
                      <label htmlFor="ree-applicant-category">Applicant category</label>
                      <select
                        id="ree-applicant-category"
                        className="ree-select"
                        value={applicantCategory}
                        onChange={(e) => setApplicantCategory(e.target.value)}
                      >
                        <option>Member of the Public</option>
                        <option>Prospective Bidder</option>
                        <option>Local Community Representative</option>
                        <option>Civil Society Researcher</option>
                      </select>
                    </div>
                  </div>

                  <div className="ree-field" style={{ marginBottom: '0.7rem' }}>
                    <label htmlFor="ree-draft-topic">Subject (cite order/clause reference)</label>
                    <input
                      id="ree-draft-topic"
                      type="text"
                      className="ree-input"
                      value={draftTopic}
                      onChange={(e) => setDraftTopic(e.target.value)}
                      placeholder="e.g. Clarification on revised bid deadline clause 4"
                    />
                  </div>

                  <div className="ree-field">
                    <label htmlFor="ree-draft-note">Draft statement (no Aadhaar, PAN, phone, or security details)</label>
                    <textarea
                      id="ree-draft-note"
                      className="ree-textarea"
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="Describe the rule, date discrepancy, or missing attachment reference…"
                    />
                  </div>

                  {!sensitiveScan.clean && (
                    <div className="ree-banner ree-banner--danger" role="alert" style={{ marginTop: '0.65rem' }}>
                      <strong>Privacy / Site-Security Guard Triggered</strong>
                      <p>
                        Detected potentially sensitive patterns ({[...sensitiveScan.piiFindings, ...sensitiveScan.securityFindings].join(', ')}). They will be automatically redacted before saving or exporting.
                      </p>
                    </div>
                  )}

                  {draftStatusMsg && (
                    <p className="ree-muted" role="status" style={{ marginTop: '0.55rem' }}>
                      <CheckCircle2 size={15} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginInlineEnd: 5 }} />
                      {draftStatusMsg}
                    </p>
                  )}

                  <div className="ree-btn-row">
                    <button type="submit" className="ree-btn ree-btn--primary">
                      Save Redacted Local Draft
                    </button>
                    <button type="button" className="ree-btn" onClick={handleDownloadMemo}>
                      <Download size={15} aria-hidden="true" />
                      <span>Download Plain-Text Memo</span>
                    </button>
                  </div>
                </form>

                {localState.drafts.length > 0 && (
                  <div style={{ marginTop: '1.1rem' }}>
                    <h3>Saved Local Drafts ({localState.drafts.length})</h3>
                    <div className="ree-card-grid">
                      {localState.drafts.map((d) => (
                        <article key={d.id} className="ree-card">
                          <div className="ree-badge-row">
                            <span className="ree-badge ree-badge--info">{d.submissionType}</span>
                            <span className="ree-badge">{d.recordId}</span>
                          </div>
                          <strong>{d.topic || 'Untitled draft'}</strong>
                          <p style={{ margin: 0 }}>{d.note}</p>
                          <p className="ree-muted" style={{ margin: 0 }}>
                            Prepared {d.preparedDate} · Local browser copy only
                          </p>
                          <button
                            type="button"
                            className="ree-btn ree-btn--ghost"
                            onClick={() => handleDeleteDraft(d.id)}
                          >
                            Delete Draft
                          </button>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* TAB 5: PROVENANCE LOG & EDITORIAL REVIEW */}
          <section
            id="ree-panel-editorial"
            role="tabpanel"
            aria-labelledby="ree-tab-editorial"
            hidden={activeTab !== 'editorial'}
            className="ree-panel"
          >
            <h2>Provenance Log &amp; Editorial Review Queue</h2>
            <p className="ree-muted">
              Missing source attachments, conflicting official dates, stale records, and machine-draft summaries are flagged visibly for editorial follow-up. Toggle checkboxes below for device-local review tracking only.
            </p>

            <h3>Editorial Review Queue ({editorialQueue.length} items)</h3>
            <ul className="ree-list">
              {editorialQueue.map((item) => {
                const checked = Boolean(localState.editorialChecks[item.key]);
                return (
                  <li key={item.key}>
                    <label style={{ display: 'inline-flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleEditorialCheck(item.key)}
                        style={{ marginTop: 4 }}
                      />
                      <span>
                        <span className={`ree-badge ree-badge--${item.severity === 'high' ? 'danger' : 'warn'}`}>
                          {item.type.replaceAll('_', ' ')}
                        </span>{' '}
                        <strong>{item.recordId}</strong> — {item.label}
                        <span className="ree-muted"> ({item.detail})</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>

            <div className="ree-top-row" style={{ marginTop: '1.1rem' }}>
              <h3 style={{ margin: 0 }}>Field Provenance Log ({provenanceRows.length} entries)</h3>
              <button type="button" className="ree-btn" onClick={handleDownloadProvenanceCsv}>
                <Download size={15} aria-hidden="true" />
                <span>Export Provenance CSV</span>
              </button>
            </div>

            <div className="ree-filters">
              <div className="ree-field">
                <label htmlFor="ree-prov-record">Filter by notice</label>
                <select
                  id="ree-prov-record"
                  className="ree-select"
                  value={provRecordFilter}
                  onChange={(e) => setProvRecordFilter(e.target.value)}
                >
                  <option value="all">All notices</option>
                  {enrichedRecords.map((r) => (
                    <option key={r.id} value={r.id}>{r.id}</option>
                  ))}
                </select>
              </div>
              <div className="ree-field">
                <label htmlFor="ree-prov-search">Search field or order ref</label>
                <input
                  id="ree-prov-search"
                  type="search"
                  className="ree-input"
                  value={provSearch}
                  onChange={(e) => setProvSearch(e.target.value)}
                  placeholder="e.g. bidDeadlineDate"
                />
              </div>
            </div>

            <div className="ree-table-wrap">
              <table className="ree-table">
                <thead>
                  <tr>
                    <th>Record</th>
                    <th>Field Path</th>
                    <th>Source Reference</th>
                    <th>Extraction Method</th>
                    <th>Verified Date &amp; Role</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {provenanceRows.map((row, idx) => (
                    <tr key={`${row.recordId}-${row.fieldPath}-${idx}`}>
                      <td data-label="Record">{row.recordId}</td>
                      <td data-label="Field Path"><code>{row.fieldPath}</code></td>
                      <td data-label="Source Ref">{row.sourceRef}</td>
                      <td data-label="Method">{row.extractionMethod}</td>
                      <td data-label="Verified">{row.lastVerifiedDate} ({row.verifiedByRole})</td>
                      <td data-label="Note">{row.confidenceNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* TAB 6: PLAIN-LANGUAGE GLOSSARY */}
          <section
            id="ree-panel-glossary"
            role="tabpanel"
            aria-labelledby="ree-tab-glossary"
            hidden={activeTab !== 'glossary'}
            className="ree-panel"
          >
            <h2>Plain-Language Endowment Administration Glossary</h2>
            <p className="ree-muted">
              Everyday explanations of endowment lease, trust sanction, corrigendum, and verification terms in multiple Indian languages.
            </p>

            <div className="ree-field" style={{ maxWidth: 420, marginBottom: '0.85rem' }}>
              <label htmlFor="ree-glossary-search">Search glossary terms</label>
              <input
                id="ree-glossary-search"
                type="search"
                className="ree-input"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="e.g. EMD, corrigendum, sanction"
              />
            </div>

            <div className="ree-card-grid">
              {filteredGlossary.map((item) => (
                <article key={item.id} className="ree-card">
                  <h3>{item.term}</h3>
                  <p style={{ margin: 0 }}>{item.plainMeaning}</p>
                  <p className="ree-muted" style={{ margin: 0 }}>
                    <strong>Context:</strong> {item.context}
                  </p>
                  <ul className="ree-meta-list">
                    <li><span className="ree-meta-key">Hindi (HI)</span>{item.translations.hi}</li>
                    <li><span className="ree-meta-key">Marathi (MR)</span>{item.translations.mr}</li>
                    <li><span className="ree-meta-key">Tamil (TA)</span>{item.translations.ta}</li>
                  </ul>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
