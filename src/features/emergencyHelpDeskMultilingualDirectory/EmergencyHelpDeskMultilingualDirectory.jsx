import { useMemo, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CHANNEL_TYPE_LABELS,
  CITIZEN_STEPS,
  DATA_KIND_LABELS,
  DIRECTORY_META,
  HELP_DESKS,
  INTERPRETATION_STATUS_META,
  LANGUAGE_REGISTRY,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  RECORD_STATUS_META,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildDirectorySummary,
  buildPrintableDeskBrief,
  evaluateFreshness,
  filterHelpDesks,
  getHelpDeskFreshness,
  getLanguageMeta,
  hasTextAlternative,
  resolveAuthority,
  sortHelpDesks,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import CorrectionWorkflow from './CorrectionWorkflow.jsx';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Directory & Language Search' },
  { id: 'authority', label: 'Authority & Steps' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'correction', label: 'Correction Workflow' },
  { id: 'glossary', label: 'Plain-Language Glossary' },
];

const QUICK_LANGUAGE_CODES = ['all', 'hi', 'or', 'ml', 'as', 'bn', 'ta', 'ins'];

const DEFAULT_FILTERS = {
  query: '',
  languageCode: 'all',
  includeUnconfirmedMatches: true,
  stateId: 'all',
  channel: 'all',
  interpretationStatus: 'all',
  status: 'all',
  freshness: 'all',
  requireTextAlternative: false,
  onlyConflicts: false,
};

export default function EmergencyHelpDeskMultilingualDirectory({
  initialDesks = HELP_DESKS,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('priority');
  const [feedMode, setFeedMode] = useState('ready'); // ready | loading | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [selectedStateId, setSelectedStateId] = useState('national');
  const [correctionDeskId, setCorrectionDeskId] = useState(initialDesks[0]?.id || '');
  const [briefCopiedId, setBriefCopiedId] = useState('');

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );

  const datasetAudit = useMemo(
    () => buildDatasetAudit(initialDesks, initialSources, LANGUAGE_REGISTRY),
    [initialDesks, initialSources],
  );

  const summary = useMemo(
    () => buildDirectorySummary(initialDesks, { sources: initialSources, referenceDate }),
    [initialDesks, initialSources, referenceDate],
  );

  const filteredDesks = useMemo(() => {
    const matched = filterHelpDesks(initialDesks, filters, {
      sources: initialSources,
      languages: LANGUAGE_REGISTRY,
      referenceDate,
    });
    return sortHelpDesks(matched, sortBy, { sources: initialSources, referenceDate });
  }, [initialDesks, filters, initialSources, referenceDate, sortBy]);

  const authority = useMemo(
    () => resolveAuthority({ stateId: selectedStateId, sources: initialSources }),
    [selectedStateId, initialSources],
  );

  function updateFilter(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }));
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const target = TABS[nextIndex];
    setActiveTab(target.id);
    const btn = document.getElementById(`ehmd-tab-${target.id}`);
    if (btn) btn.focus();
  }

  function openCorrectionForDesk(deskId) {
    setCorrectionDeskId(deskId);
    setActiveTab('correction');
  }

  async function handleCopyBrief(desk) {
    const brief = buildPrintableDeskBrief(desk, initialSources, referenceDate);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(brief);
        setBriefCopiedId(desk.id);
        setTimeout(() => setBriefCopiedId(''), 2500);
      }
    } catch {
      setBriefCopiedId('');
    }
  }

  function handleRetry() {
    setRetryCount((c) => c + 1);
    setFeedMode('ready');
  }

  return (
    <div className="ehmd-root">
      <div className="ehmd-container">
        <StandardPageHeader
          eyebrow="Public Access & Emergency Communication"
          badgeText={`Reference date: ${referenceDate}`}
          badgeType="accent"
          title={DIRECTORY_META.title}
          subtitle={DIRECTORY_META.subtitle}
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Help Desk Multilingual Directory' },
          ]}
        />

        <div className="ehmd-callout ehmd-callout--danger" role="note">
          <strong>Important safety & provenance notice:</strong> Civic Help Setu is an
          informational directory — it does <strong>not</strong> dispatch emergency help, verify
          live interpreter staffing, or transmit correction drafts to government servers. For
          immediate life-safety emergencies, contact official channels via{' '}
          <a href={safeOfficialUrl('https://112.gov.in/')} target="_blank" rel="noopener noreferrer">
            ERSS 112 (112.gov.in)
          </a>{' '}
          or check alerts on{' '}
          <a
            href={safeOfficialUrl('https://sachet.ndma.gov.in/')}
            target="_blank"
            rel="noopener noreferrer"
          >
            SACHET (sachet.ndma.gov.in)
          </a>
          . District entries labelled <em>illustrative demo</em> never invent live phone numbers or
          guaranteed language coverage.
        </div>

        {summary.staleOrUnknownCount > 0 && (
          <div className="ehmd-callout ehmd-callout--warning" role="status">
            <strong>Stale-data & verification notice:</strong> {summary.staleOrUnknownCount} of{' '}
            {summary.total} records are older than {DIRECTORY_META.recordStaleAfterDays} days,
            missing a verification date, or linked to a stale source (&gt;
            {DIRECTORY_META.sourceStaleAfterDays} days). Re-check cited official portals before
            relying on interpretation availability.
          </div>
        )}

        {!datasetAudit.valid && (
          <div className="ehmd-callout ehmd-callout--danger" role="alert">
            <strong>Dataset integrity warning:</strong>{' '}
            {datasetAudit.sourceErrors.length + datasetAudit.deskErrors.length} validation issue(s)
            detected in loaded records.
          </div>
        )}

        <section className="ehmd-summary-strip" aria-label="Directory verification summary">
          <div className="ehmd-stat-card">
            <span className="ehmd-stat-value">{summary.total}</span>
            <span className="ehmd-stat-label">Listed control rooms & desks</span>
          </div>
          <div className="ehmd-stat-card">
            <span className="ehmd-stat-value">{summary.withTextAlternativeCount}</span>
            <span className="ehmd-stat-label">With text alternative</span>
          </div>
          <div className="ehmd-stat-card">
            <span className="ehmd-stat-value">{summary.unconfirmedInterpCount}</span>
            <span className="ehmd-stat-label">Unconfirmed interpretation</span>
          </div>
          <div className="ehmd-stat-card">
            <span className="ehmd-stat-value">{summary.conflictRecordCount}</span>
            <span className="ehmd-stat-label">Records with conflicts</span>
          </div>
          <div className="ehmd-stat-card">
            <span className="ehmd-stat-value">{summary.staleOrUnknownCount}</span>
            <span className="ehmd-stat-label">Stale or undated</span>
          </div>
        </section>

        <div className="ehmd-tablist" role="tablist" aria-label="Directory sections">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              id={`ehmd-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`ehmd-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`ehmd-tab${activeTab === tab.id ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <main id={`ehmd-panel-${activeTab}`} role="tabpanel" aria-labelledby={`ehmd-tab-${activeTab}`}>
          {activeTab === 'directory' && (
            <section className="ehmd-panel">
              <h2 className="ehmd-section-title">Language-first search & access directory</h2>
              <p className="ehmd-lead">
                Search in English, native script (e.g. हिन्दी, বাংলা, ଓଡ଼ିଆ, മലയാളം, অসমীয়া, தமிழ்),
                or Roman transliteration (e.g. <code>bangla</code>, <code>oriya</code>,{' '}
                <code>tamizh</code>, <code>isl</code>). Every voice desk lists verified text
                alternatives or explicitly flags the gap.
              </p>

              <div className="ehmd-filters">
                <div className="ehmd-lang-bar">
                  <span className="ehmd-lang-bar-label">Quick language selector</span>
                  <div className="ehmd-lang-chips" role="group" aria-label="Filter by language">
                    {QUICK_LANGUAGE_CODES.map((code) => {
                      const meta = code === 'all' ? null : getLanguageMeta(code);
                      const label =
                        code === 'all' ? 'All languages' : `${meta.label} (${meta.nativeLabel})`;
                      const isActive = filters.languageCode === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          aria-pressed={isActive}
                          className={`ehmd-lang-chip${isActive ? ' is-active' : ''}`}
                          onClick={() => updateFilter('languageCode', code)}
                        >
                          {code === 'all' ? 'All languages' : meta.code === 'ins' ? 'ISL (Sign)' : meta.label}
                          <span className="sr-only">{code === 'all' ? '' : ` — ${label}`}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="ehmd-filter-grid">
                  <div className="ehmd-field">
                    <label htmlFor="ehmd-search">Search language, script, or desk</label>
                    <input
                      id="ehmd-search"
                      type="search"
                      value={filters.query}
                      placeholder="Try: oriya, bangla, हिन्दी, ISL, SACHET..."
                      onChange={(e) => updateFilter('query', e.target.value)}
                    />
                  </div>

                  <div className="ehmd-field">
                    <label htmlFor="ehmd-filter-lang">Language</label>
                    <select
                      id="ehmd-filter-lang"
                      value={filters.languageCode}
                      onChange={(e) => updateFilter('languageCode', e.target.value)}
                    >
                      <option value="all">All languages</option>
                      {LANGUAGE_REGISTRY.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.label} — {lang.nativeLabel} ({lang.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ehmd-field">
                    <label htmlFor="ehmd-filter-state">Jurisdiction / State</label>
                    <select
                      id="ehmd-filter-state"
                      value={filters.stateId}
                      onChange={(e) => updateFilter('stateId', e.target.value)}
                    >
                      <option value="all">All jurisdictions</option>
                      {STATE_PROFILES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ehmd-field">
                    <label htmlFor="ehmd-filter-channel">Channel type</label>
                    <select
                      id="ehmd-filter-channel"
                      value={filters.channel}
                      onChange={(e) => updateFilter('channel', e.target.value)}
                    >
                      <option value="all">All channels</option>
                      {Object.entries(CHANNEL_TYPE_LABELS).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ehmd-field">
                    <label htmlFor="ehmd-filter-interp">Interpretation status</label>
                    <select
                      id="ehmd-filter-interp"
                      value={filters.interpretationStatus}
                      onChange={(e) => updateFilter('interpretationStatus', e.target.value)}
                    >
                      <option value="all">All interpretation statuses</option>
                      {Object.entries(INTERPRETATION_STATUS_META).map(([id, meta]) => (
                        <option key={id} value={id}>
                          {meta.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ehmd-field">
                    <label htmlFor="ehmd-filter-freshness">Verification freshness</label>
                    <select
                      id="ehmd-filter-freshness"
                      value={filters.freshness}
                      onChange={(e) => updateFilter('freshness', e.target.value)}
                    >
                      <option value="all">All dates</option>
                      <option value="fresh">Fresh (&le;{DIRECTORY_META.recordAgingAfterDays}d)</option>
                      <option value="stale">Stale / undated / stale source</option>
                    </select>
                  </div>

                  <div className="ehmd-field">
                    <label htmlFor="ehmd-sort">Sort order</label>
                    <select
                      id="ehmd-sort"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                    >
                      <option value="priority">Risk & verification priority</option>
                      <option value="conflicts_first">Conflicting details first</option>
                      <option value="text_alt_first">Text alternatives first</option>
                      <option value="verified_desc">Most recently verified</option>
                      <option value="freshness">Freshest first</option>
                      <option value="name">Name (A–Z)</option>
                    </select>
                  </div>
                </div>

                <fieldset className="ehmd-check-group">
                  <legend>Access & verification filters</legend>
                  <label className="ehmd-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.requireTextAlternative}
                      onChange={(e) => updateFilter('requireTextAlternative', e.target.checked)}
                    />
                    Has text alternative (SMS / web / app / CAP)
                  </label>
                  <label className="ehmd-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.includeUnconfirmedMatches}
                      onChange={(e) => updateFilter('includeUnconfirmedMatches', e.target.checked)}
                    />
                    Include unconfirmed language matches
                  </label>
                  <label className="ehmd-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.onlyConflicts}
                      onChange={(e) => updateFilter('onlyConflicts', e.target.checked)}
                    />
                    Only conflicting contact details
                  </label>
                </fieldset>

                <div className="ehmd-toolbar-row">
                  <p className="ehmd-meta" role="status" aria-live="polite">
                    Showing <strong>{filteredDesks.length}</strong> of {initialDesks.length} records
                  </p>
                  <div className="ehmd-actions" style={{ marginTop: 0 }}>
                    <button type="button" className="ehmd-btn ehmd-btn--secondary" onClick={resetFilters}>
                      Clear all filters
                    </button>
                    <button
                      type="button"
                      className="ehmd-btn ehmd-btn--ghost"
                      onClick={() => setFeedMode('loading')}
                    >
                      Preview loading
                    </button>
                    <button
                      type="button"
                      className="ehmd-btn ehmd-btn--ghost"
                      onClick={() => setFeedMode('unavailable')}
                    >
                      Preview unavailable source
                    </button>
                    <button
                      type="button"
                      className="ehmd-btn ehmd-btn--ghost"
                      onClick={() => setFeedMode('error')}
                    >
                      Preview feed error
                    </button>
                    {feedMode !== 'ready' && (
                      <button
                        type="button"
                        className="ehmd-btn ehmd-btn--primary"
                        onClick={handleRetry}
                      >
                        Restore directory
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {feedMode === 'loading' && (
                <LoadingState
                  title="Refreshing multilingual help desk directory"
                  message="Checking published language notes, text alternatives, and official source dates..."
                />
              )}

              {feedMode === 'error' && (
                <ErrorState
                  title="Upstream help desk status feed unavailable"
                  message="Could not retrieve live control-room verification updates. No language availability was invented."
                  errorCode="FEED_TIMEOUT"
                  retryCount={retryCount}
                  retryLabel="Retry loading directory"
                  onRetry={handleRetry}
                  fallbackContent={
                    <p className="ehmd-small">
                      Use official fallback portals:{' '}
                      <a
                        href={safeOfficialUrl('https://112.gov.in/')}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        ERSS 112
                      </a>{' '}
                      ·{' '}
                      <a
                        href={safeOfficialUrl('https://sachet.ndma.gov.in/')}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        SACHET Alerts
                      </a>{' '}
                      ·{' '}
                      <a
                        href={safeOfficialUrl('https://www.osdma.org/emergency-contacts/')}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        OSDMA Contacts
                      </a>
                    </p>
                  }
                />
              )}

              {feedMode === 'unavailable' && (
                <div className="ehmd-state-panel" role="status" aria-live="polite">
                  <h3>Source temporarily unavailable</h3>
                  <p className="ehmd-small">
                    The selected official interpretation directory source did not respond during
                    verification. Instead of displaying assumed language coverage, this state directs
                    you to official primary portals:
                  </p>
                  <ul>
                    <li>
                      <a
                        href={safeOfficialUrl('https://112.gov.in/')}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        ERSS 112 — National Emergency Portal
                      </a>
                    </li>
                    <li>
                      <a
                        href={safeOfficialUrl('https://sachet.ndma.gov.in/')}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        SACHET — Common Alerting Protocol (CAP) Text Alerts
                      </a>
                    </li>
                    <li>
                      <a
                        href={safeOfficialUrl('https://www.india.gov.in/official-website-states-and-union-territories')}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        National Portal of India — States & UTs Directory
                      </a>
                    </li>
                  </ul>
                  <div className="ehmd-actions">
                    <button type="button" className="ehmd-btn ehmd-btn--primary" onClick={handleRetry}>
                      Return to verified directory snapshot
                    </button>
                  </div>
                </div>
              )}

              {feedMode === 'ready' && filteredDesks.length === 0 && (
                <EmptyState
                  title="No help desk records match your filters"
                  message="Try clearing search text, switching to All languages, or enabling unconfirmed language matches."
                  actionLabel="Clear all filters"
                  onAction={resetFilters}
                  provenanceNote="No unverified coverage is fabricated when a search returns zero records."
                />
              )}

              {feedMode === 'ready' && filteredDesks.length > 0 && (
                <div className="ehmd-card-list">
                  {filteredDesks.map((desk) => {
                    const statusMeta = RECORD_STATUS_META[desk.status] || {
                      label: desk.status,
                      tone: 'muted',
                    };
                    const interpMeta = INTERPRETATION_STATUS_META[desk.interpretationStatus] || {
                      label: desk.interpretationStatus,
                      tone: 'muted',
                    };
                    const freshness = getHelpDeskFreshness(desk, {
                      sources: initialSources,
                      referenceDate,
                    });
                    const linkedSources = (desk.sourceIds || [])
                      .map((sid) => sourceMap.get(sid))
                      .filter(Boolean);
                    const textAltPresent = hasTextAlternative(desk);

                    return (
                      <article
                        key={desk.id}
                        className={`ehmd-desk-card ehmd-desk-card--${statusMeta.tone}`}
                        aria-labelledby={`ehmd-desk-title-${desk.id}`}
                      >
                        <div className="ehmd-card-header">
                          <div>
                            <div className="ehmd-badge-row">
                              <span className={`ehmd-badge ehmd-badge--${statusMeta.tone}`}>
                                {statusMeta.label}
                              </span>
                              <span className={`ehmd-badge ehmd-badge--${interpMeta.tone}`}>
                                {interpMeta.label}
                              </span>
                              <span className="ehmd-badge ehmd-badge--neutral">
                                {desk.dataKind === 'official_reference'
                                  ? 'Official portal reference'
                                  : 'Illustrative demo'}
                              </span>
                              {!textAltPresent && (
                                <span className="ehmd-badge ehmd-badge--danger">
                                  No verified text alternative
                                </span>
                              )}
                            </div>
                            <h3 id={`ehmd-desk-title-${desk.id}`} className="ehmd-card-title">
                              {desk.name}
                            </h3>
                            <p className="ehmd-meta">
                              <strong>Jurisdiction:</strong> {desk.jurisdiction} ·{' '}
                              <strong>Operator:</strong> {desk.operator}
                            </p>
                          </div>

                          <div className="ehmd-freshness-box">
                            <span>
                              <strong>Last verified:</strong>{' '}
                              {desk.lastVerifiedAt || 'Not available'}
                            </span>
                            <span>{freshness.label}</span>
                            {freshness.hasStaleLinkedSource && (
                              <span style={{ color: 'var(--ehmd-warning)', fontWeight: 700 }}>
                                Stale linked source: {freshness.staleSources.map((s) => s.title).join(', ')}
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="ehmd-small">
                          <strong>Contact note:</strong> {desk.contactSummary}
                        </p>
                        <p className="ehmd-small">
                          <strong>Interpretation note:</strong> {desk.interpretationNote}
                        </p>

                        <div className="ehmd-detail-grid">
                          <div className="ehmd-detail-box">
                            <h4>Supported languages (in cited source)</h4>
                            {desk.supportedLanguages.length > 0 ? (
                              <ul className="ehmd-lang-list">
                                {desk.supportedLanguages.map((code) => {
                                  const lang = getLanguageMeta(code);
                                  return (
                                    <li key={code} className="ehmd-lang-pill">
                                      {lang.label}
                                      {lang.nativeLabel && lang.nativeLabel !== lang.label
                                        ? ` · ${lang.nativeLabel}`
                                        : ''}
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <p className="ehmd-small">None confirmed in cited sources.</p>
                            )}

                            <h4>Unconfirmed / unverified languages</h4>
                            {desk.unconfirmedLanguages.length > 0 ? (
                              <ul className="ehmd-lang-list">
                                {desk.unconfirmedLanguages.map((code) => {
                                  const lang = getLanguageMeta(code);
                                  return (
                                    <li
                                      key={code}
                                      className="ehmd-lang-pill ehmd-lang-pill--unconfirmed"
                                    >
                                      {lang.label} (unconfirmed)
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <p className="ehmd-small">None listed.</p>
                            )}
                          </div>

                          <div className="ehmd-detail-box">
                            <h4>Channels & operating conditions</h4>
                            <p className="ehmd-small">
                              <strong>Primary channel:</strong>{' '}
                              {CHANNEL_TYPE_LABELS[desk.primaryChannel] || desk.primaryChannel}
                            </p>
                            <p className="ehmd-small">
                              <strong>All channels:</strong>{' '}
                              {(desk.channels || [])
                                .map((c) => CHANNEL_TYPE_LABELS[c] || c)
                                .join(', ')}
                            </p>
                            <p className="ehmd-small">
                              <strong>Operating conditions:</strong> {desk.operatingConditions}
                            </p>
                            <p className="ehmd-small">
                              <strong>Accessibility note:</strong> {desk.accessibilityNotes}
                            </p>
                          </div>

                          <div className="ehmd-detail-box ehmd-detail-box--wide">
                            <h4>Text alternatives for voice / low-bandwidth access</h4>
                            {textAltPresent ? (
                              <ul>
                                {desk.textAlternatives.map((alt, idx) => (
                                  <li key={`${desk.id}-alt-${idx}`}>
                                    <strong>{alt.label}</strong> ({CHANNEL_TYPE_LABELS[alt.channel] || alt.channel}):{' '}
                                    {alt.detail}{' '}
                                    {alt.url && safeOfficialUrl(alt.url) && (
                                      <a
                                        href={safeOfficialUrl(alt.url)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        Open official link
                                      </a>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="ehmd-small" style={{ color: 'var(--ehmd-danger)', fontWeight: 600 }}>
                                Source feed unavailable: No verified text alternative is recorded for
                                this entry. Use ERSS 112 (112.gov.in) or SACHET (sachet.ndma.gov.in).
                              </p>
                            )}
                          </div>
                        </div>

                        {Array.isArray(desk.conflicts) && desk.conflicts.length > 0 && (
                          <section className="ehmd-conflict-box" aria-label="Conflicting contact details">
                            <h4>Source conflict detected ({desk.conflicts.length})</h4>
                            {desk.conflicts.map((conflict) => (
                              <div key={conflict.id || conflict.field} className="ehmd-conflict-item">
                                <strong>{conflict.field}:</strong>
                                <div>
                                  <em>Source A ({conflict.sourceALabel}):</em> {conflict.sourceAValue}
                                </div>
                                <div>
                                  <em>Source B ({conflict.sourceBLabel}):</em> {conflict.sourceBValue}
                                </div>
                                <div>
                                  <strong>Safe action:</strong> {conflict.resolutionNote}
                                </div>
                              </div>
                            ))}
                          </section>
                        )}

                        <div className="ehmd-sources-row">
                          <strong>Cited official sources:</strong>
                          <ul>
                            {linkedSources.map((src) => (
                              <li key={src.id}>
                                <a
                                  href={safeOfficialUrl(src.url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {src.title}
                                </a>{' '}
                                — {src.jurisdiction} (verified {src.lastVerifiedAt})
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="ehmd-actions">
                          <button
                            type="button"
                            className="ehmd-btn ehmd-btn--secondary"
                            onClick={() => openCorrectionForDesk(desk.id)}
                          >
                            Report outdated or conflicting info
                          </button>
                          <button
                            type="button"
                            className="ehmd-btn ehmd-btn--ghost"
                            onClick={() => handleCopyBrief(desk)}
                          >
                            {briefCopiedId === desk.id
                              ? 'Copied plain-text brief'
                              : 'Copy plain-text brief'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === 'authority' && (
            <section className="ehmd-panel">
              <h2 className="ehmd-section-title">Authority routing & citizen steps</h2>
              <p className="ehmd-lead">
                Select a jurisdiction to find the official portal, fallback channel, update owner,
                and written correction route.
              </p>

              <div className="ehmd-filter-grid" style={{ maxWidth: '340px' }}>
                <div className="ehmd-field">
                  <label htmlFor="ehmd-auth-state">State / scope</label>
                  <select
                    id="ehmd-auth-state"
                    value={selectedStateId}
                    onChange={(e) => setSelectedStateId(e.target.value)}
                  >
                    {STATE_PROFILES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="ehmd-authority-card">
                <h3>{authority.authorityName}</h3>
                <p className="ehmd-small">
                  <strong>Update owner:</strong> {authority.updateOwner}
                </p>
                <ul>
                  {authority.primaryPortal && (
                    <li>
                      Primary portal:{' '}
                      <a
                        href={safeOfficialUrl(authority.primaryPortal.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {authority.primaryPortal.title}
                      </a>{' '}
                      (verified {authority.primaryPortal.lastVerifiedAt})
                    </li>
                  )}
                  {authority.fallbackPortal && (
                    <li>
                      Fallback / alert channel:{' '}
                      <a
                        href={safeOfficialUrl(authority.fallbackPortal.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {authority.fallbackPortal.title}
                      </a>
                    </li>
                  )}
                  {authority.grievancePortal && (
                    <li>
                      Written non-emergency grievance:{' '}
                      <a
                        href={safeOfficialUrl(authority.grievancePortal.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {authority.grievancePortal.title}
                      </a>
                    </li>
                  )}
                </ul>
              </div>

              <h3 style={{ marginTop: '1.35rem' }}>Citizen step-by-step guide</h3>
              <ol className="ehmd-steps-list">
                {CITIZEN_STEPS.map((item) => (
                  <li key={item.step} className="ehmd-step-card">
                    <h3>
                      Step {item.step}: {item.title}
                    </h3>
                    <p className="ehmd-small">{item.detail}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {activeTab === 'sources' && (
            <section className="ehmd-panel">
              <h2 className="ehmd-section-title">Official sources & verification dates</h2>
              <p className="ehmd-lead">
                Every source displays its owner, jurisdiction, direct URL, data type, and freshness
                relative to {referenceDate} (sources older than{' '}
                {DIRECTORY_META.sourceStaleAfterDays} days are flagged stale).
              </p>

              <div className="ehmd-table-wrap">
                <table className="ehmd-table">
                  <thead>
                    <tr>
                      <th scope="col">Source & owner</th>
                      <th scope="col">Jurisdiction</th>
                      <th scope="col">Data type</th>
                      <th scope="col">Last verified</th>
                      <th scope="col">Freshness</th>
                    </tr>
                  </thead>
                  <tbody>
                    {initialSources.map((src) => {
                      const fresh = evaluateFreshness(src.lastVerifiedAt, {
                        referenceDate,
                        agingAfterDays: DIRECTORY_META.sourceAgingAfterDays,
                        staleAfterDays: DIRECTORY_META.sourceStaleAfterDays,
                      });
                      const badgeTone =
                        fresh.state === 'fresh'
                          ? 'success'
                          : fresh.state === 'aging'
                            ? 'warning'
                            : 'danger';
                      return (
                        <tr key={src.id}>
                          <td>
                            <a
                              href={safeOfficialUrl(src.url)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {src.title}
                            </a>
                            <div className="ehmd-meta">{src.owner}</div>
                            <div className="ehmd-meta">{src.coverageNote}</div>
                          </td>
                          <td>{src.jurisdiction}</td>
                          <td>{DATA_KIND_LABELS[src.dataKind] || src.dataKind}</td>
                          <td>{src.lastVerifiedAt}</td>
                          <td>
                            <span className={`ehmd-badge ehmd-badge--${badgeTone}`}>
                              {fresh.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'correction' && (
            <CorrectionWorkflow
              desks={initialDesks}
              prefillDeskId={correctionDeskId}
              onSelectDesk={setCorrectionDeskId}
            />
          )}

          {activeTab === 'glossary' && (
            <section className="ehmd-panel">
              <h2 className="ehmd-section-title">Plain-language glossary</h2>
              <p className="ehmd-lead">
                Simple definitions for verification labels and accessible communication terms used
                in this directory.
              </p>
              <dl className="ehmd-glossary-grid">
                {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                  <div key={item.term} className="ehmd-detail-box">
                    <dt>
                      <strong>{item.term}</strong>
                    </dt>
                    <dd className="ehmd-small">{item.definition}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
