import { useMemo, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CHANNEL_LABELS,
  CITIZEN_STEPS,
  DATA_KIND_LABELS,
  DESKS,
  DIRECTORY_META,
  INTERPRETATION_STATUS_META,
  JURISDICTIONS,
  LANGUAGE_CATALOG,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  RECORD_STATUS_META,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildPrintableDeskBrief,
  detectConflictingContacts,
  evaluateFreshness,
  filterDesks,
  getDeskFreshness,
  getTextAlternativeSummary,
  sortDesks,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import CorrectionWorkflow from './CorrectionWorkflow.jsx';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Language Directory' },
  { id: 'guide', label: 'How to Use & Steps' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'correction', label: 'Correction Workflow' },
  { id: 'glossary', label: 'Glossary' },
];

const QUICK_LANGUAGES = ['hi', 'bn', 'ta', 'or', 'ml', 'ins', 'en'];

const DEFAULT_FILTERS = {
  query: '',
  languageCode: 'all',
  stateId: 'all',
  channelType: 'all',
  interpretationStatus: 'all',
  status: 'all',
  freshness: 'all',
  requireTextAlternative: false,
  confirmedOnly: false,
  officialOnly: false,
};

export default function EmergencyInterpretationDirectory({
  initialDesks = DESKS,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('status_priority');
  const [feedMode, setFeedMode] = useState('ready'); // ready | loading | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [correctionDeskId, setCorrectionDeskId] = useState(initialDesks[0]?.id || '');
  const [copiedDeskId, setCopiedDeskId] = useState('');

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );
  const languageMap = useMemo(
    () => new Map(LANGUAGE_CATALOG.map((l) => [l.code, l])),
    [],
  );

  const audit = useMemo(
    () => buildDatasetAudit(initialDesks, initialSources, referenceDate),
    [initialDesks, initialSources, referenceDate],
  );

  const filteredDesks = useMemo(() => {
    const matched = filterDesks(initialDesks, filters, {
      sources: initialSources,
      languages: LANGUAGE_CATALOG,
      referenceDate,
    });
    return sortDesks(matched, sortBy, {
      sources: initialSources,
      referenceDate,
    });
  }, [initialDesks, filters, initialSources, referenceDate, sortBy]);

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function toggleQuickLanguage(code) {
    setFilters((prev) => ({
      ...prev,
      languageCode: prev.languageCode === code ? 'all' : code,
    }));
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
    setSortBy('status_priority');
    setFeedMode('ready');
  }

  function handleTabKeyDown(e, index) {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      e.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      const btn = document.getElementById(`eid-tab-${TABS[nextIndex].id}`);
      btn?.focus();
    }
  }

  function openCorrectionFor(deskId) {
    setCorrectionDeskId(deskId);
    setActiveTab('correction');
  }

  function handleCopyBrief(desk) {
    const text = buildPrintableDeskBrief(desk, initialSources, referenceDate);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => setCopiedDeskId(desk.id))
        .catch(() => setCopiedDeskId(''));
    } else {
      setCopiedDeskId(desk.id);
    }
  }

  function handleRetryFeed() {
    setRetryCount((c) => c + 1);
    setFeedMode('ready');
  }

  return (
    <div className="eid-root">
      <div className="eid-container">
        <StandardPageHeader
          eyebrow="Emergency Access & Multilingual Communication"
          badgeText="No Invented Coverage"
          badgeType="warning"
          align="left"
          maxWidth="880px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Interpretation Directory' },
          ]}
          title="Emergency Help Desk Multilingual Interpretation Access Directory"
          subtitle="Language-first directory of government emergency control rooms and public help desks. Check supported languages, text alternatives for voice channels, unconfirmed interpretation flags, conflicting contact alerts, and official source freshness dates."
        />

        <div
          className="eid-callout eid-callout--warning"
          role="region"
          aria-label="Important safety and verification notice"
        >
          <p>
            <strong>In immediate danger:</strong> Call <strong>112</strong> or use the{' '}
            <strong>112 India app SOS</strong>. {DIRECTORY_META.disclaimer}
          </p>
          <p className="eid-meta">
            Reference date: <strong>{referenceDate}</strong> · Record freshness window:{' '}
            <strong>{DIRECTORY_META.deskStaleAfterDays} days</strong> · Policy source window:{' '}
            <strong>{DIRECTORY_META.policyStaleAfterDays} days</strong> · Built for low-bandwidth
            devices (text-first, zero tracking, zero external images).
          </p>
        </div>

        <section className="eid-summary-strip" aria-label="Directory verification summary">
          <div className="eid-stat-card">
            <span className="eid-stat-value">{audit.officialSources}</span>
            <span className="eid-stat-label">Official source links</span>
          </div>
          <div className="eid-stat-card">
            <span className="eid-stat-value">{audit.unconfirmedCount}</span>
            <span className="eid-stat-label">? Unconfirmed interpretation</span>
          </div>
          <div className="eid-stat-card">
            <span className="eid-stat-value">{audit.conflictingContactCount}</span>
            <span className="eid-stat-label">! Conflicting contact alerts</span>
          </div>
          <div className="eid-stat-card">
            <span className="eid-stat-value">{audit.statusCounts.stale + audit.staleSourceCount}</span>
            <span className="eid-stat-label">⏱ Stale records / sources</span>
          </div>
        </section>

        <div className="eid-tablist" role="tablist" aria-label="Directory sections">
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`eid-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`eid-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`eid-tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'directory' && (
          <section
            id="eid-panel-directory"
            role="tabpanel"
            aria-labelledby="eid-tab-directory"
            className="eid-panel"
          >
            <div className="eid-filters" aria-label="Language-first search and filters">
              <div className="eid-field eid-field--hero">
                <label htmlFor="eid-search">
                  Search by language first (native script, English, or transliteration)
                </label>
                <input
                  id="eid-search"
                  type="search"
                  placeholder="e.g. हिन्दी, বাংলা, oriya, bangla, tamizh, ISL, 112, SMS"
                  value={filters.query}
                  onChange={(e) => updateFilter('query', e.target.value)}
                />
              </div>

              <div className="eid-quick-langs" role="group" aria-label="Quick language filters">
                <span className="eid-meta">Quick pick:</span>
                {QUICK_LANGUAGES.map((code) => {
                  const lang = languageMap.get(code);
                  const active = filters.languageCode === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      className={`eid-chip${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => toggleQuickLanguage(code)}
                    >
                      {lang?.name === 'Indian Sign Language (ISL)'
                        ? 'ISL / Sign'
                        : `${lang?.name} (${lang?.nativeName})`}
                    </button>
                  );
                })}
              </div>

              <div className="eid-filter-grid">
                <div className="eid-field">
                  <label htmlFor="eid-language">Language</label>
                  <select
                    id="eid-language"
                    value={filters.languageCode}
                    onChange={(e) => updateFilter('languageCode', e.target.value)}
                  >
                    <option value="all">All languages</option>
                    {LANGUAGE_CATALOG.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name} — {l.nativeName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="eid-field">
                  <label htmlFor="eid-jurisdiction">Jurisdiction</label>
                  <select
                    id="eid-jurisdiction"
                    value={filters.stateId}
                    onChange={(e) => updateFilter('stateId', e.target.value)}
                  >
                    {JURISDICTIONS.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="eid-field">
                  <label htmlFor="eid-channel">Channel type</label>
                  <select
                    id="eid-channel"
                    value={filters.channelType}
                    onChange={(e) => updateFilter('channelType', e.target.value)}
                  >
                    <option value="all">All channels</option>
                    {Object.entries(CHANNEL_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="eid-field">
                  <label htmlFor="eid-interp-status">Interpretation status</label>
                  <select
                    id="eid-interp-status"
                    value={filters.interpretationStatus}
                    onChange={(e) => updateFilter('interpretationStatus', e.target.value)}
                  >
                    <option value="all">All interpretation states</option>
                    {Object.entries(INTERPRETATION_STATUS_META).map(([k, meta]) => (
                      <option key={k} value={k}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="eid-field">
                  <label htmlFor="eid-status">Record status</label>
                  <select
                    id="eid-status"
                    value={filters.status}
                    onChange={(e) => updateFilter('status', e.target.value)}
                  >
                    <option value="all">All record statuses</option>
                    {Object.entries(RECORD_STATUS_META).map(([k, meta]) => (
                      <option key={k} value={k}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="eid-field">
                  <label htmlFor="eid-freshness">Freshness</label>
                  <select
                    id="eid-freshness"
                    value={filters.freshness}
                    onChange={(e) => updateFilter('freshness', e.target.value)}
                  >
                    <option value="all">All dates</option>
                    <option value="fresh">Fresh only</option>
                    <option value="stale">Stale / unknown only</option>
                    <option value="needs_attention">Needs attention</option>
                  </select>
                </div>

                <div className="eid-field">
                  <label htmlFor="eid-sort">Sort by</label>
                  <select
                    id="eid-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="status_priority">Verification priority</option>
                    <option value="confirmed_first">Confirmed interpretation first</option>
                    <option value="freshness">Most recently verified</option>
                    <option value="name">Desk name (A–Z)</option>
                  </select>
                </div>
              </div>

              <div className="eid-toggle-row">
                <label className="eid-checkbox-label" htmlFor="eid-text-alt-only">
                  <input
                    id="eid-text-alt-only"
                    type="checkbox"
                    checked={filters.requireTextAlternative}
                    onChange={(e) => updateFilter('requireTextAlternative', e.target.checked)}
                  />
                  <span>Has direct text / app / email / video alternative</span>
                </label>
                <label className="eid-checkbox-label" htmlFor="eid-confirmed-only">
                  <input
                    id="eid-confirmed-only"
                    type="checkbox"
                    checked={filters.confirmedOnly}
                    onChange={(e) => updateFilter('confirmedOnly', e.target.checked)}
                  />
                  <span>Confirmed language support only</span>
                </label>
                <label className="eid-checkbox-label" htmlFor="eid-official-only">
                  <input
                    id="eid-official-only"
                    type="checkbox"
                    checked={filters.officialOnly}
                    onChange={(e) => updateFilter('officialOnly', e.target.checked)}
                  />
                  <span>Official reference entries only</span>
                </label>
              </div>

              <div className="eid-toolbar">
                <span className="eid-meta" aria-live="polite">
                  Showing <strong>{filteredDesks.length}</strong> of{' '}
                  <strong>{initialDesks.length}</strong> records
                </span>
                <div className="eid-actions-row">
                  <button type="button" className="eid-link-btn" onClick={resetFilters}>
                    Reset filters
                  </button>
                  <button
                    type="button"
                    className="eid-link-btn"
                    onClick={() => setFeedMode('loading')}
                  >
                    Preview loading
                  </button>
                  <button
                    type="button"
                    className="eid-link-btn"
                    onClick={() => setFeedMode('error')}
                  >
                    Preview error
                  </button>
                  <button
                    type="button"
                    className="eid-link-btn"
                    onClick={() => setFeedMode('unavailable')}
                  >
                    Preview unavailable source
                  </button>
                </div>
              </div>
            </div>

            {feedMode === 'loading' && (
              <LoadingState
                title="Loading multilingual help desk directory"
                message="Checking official portal links, verification dates, and text alternatives..."
              />
            )}

            {feedMode === 'error' && (
              <ErrorState
                title="Directory feed error"
                errorCode="EID-FEED-ERR"
                message="Could not refresh the directory index. Do not wait during an emergency — call 112 or visit official portals directly."
                retryCount={retryCount}
                onRetry={handleRetryFeed}
                fallbackContent={
                  <ul className="eid-fallback-links">
                    <li>
                      <a href={safeOfficialUrl('https://112.gov.in/')} target="_blank" rel="noopener noreferrer">
                        ERSS 112 (112.gov.in)
                      </a>
                    </li>
                    <li>
                      <a href={safeOfficialUrl('https://sachet.ndma.gov.in/')} target="_blank" rel="noopener noreferrer">
                        SACHET Alerts (sachet.ndma.gov.in)
                      </a>
                    </li>
                  </ul>
                }
              />
            )}

            {feedMode === 'unavailable' && (
              <div className="eid-callout eid-callout--danger" role="alert">
                <h3>Official source temporarily unavailable</h3>
                <p>
                  The upstream directory source could not be reached. Cached verification
                  dates may be stale, and live interpreter staffing is <strong>unknown</strong>.
                  Use ERSS 112 or your state disaster portal directly.
                </p>
                <button type="button" className="eid-btn" onClick={handleRetryFeed}>
                  Return to cached directory
                </button>
              </div>
            )}

            {feedMode === 'ready' && filteredDesks.length === 0 && (
              <EmptyState
                title="No matching help desks found"
                message="Try a broader language spelling (for example, 'odia' or 'bengali'), clear channel toggles, or switch jurisdiction to All."
                actionLabel="Reset filters"
                onAction={resetFilters}
                provenanceNote="No results never implies that an emergency desk does not exist locally — check 112.gov.in or your State EOC."
              />
            )}

            {feedMode === 'ready' && filteredDesks.length > 0 && (
              <div className="eid-card-list">
                {filteredDesks.map((desk) => {
                  const statusMeta = RECORD_STATUS_META[desk.status] || RECORD_STATUS_META.incomplete;
                  const interpMeta =
                    INTERPRETATION_STATUS_META[desk.interpretationStatus] ||
                    INTERPRETATION_STATUS_META.not_published;
                  const freshness = getDeskFreshness(desk, {
                    sources: initialSources,
                    referenceDate,
                  });
                  const conflict = detectConflictingContacts(desk);
                  const textAlt = getTextAlternativeSummary(desk);
                  const linkedSources = (desk.sourceIds || [])
                    .map((id) => sourceMap.get(id))
                    .filter(Boolean);

                  return (
                    <article
                      key={desk.id}
                      id={`eid-desk-${desk.id}`}
                      tabIndex={-1}
                      className={`eid-desk-card eid-desk-card--${statusMeta.tone}`}
                    >
                      <div className="eid-card-header">
                        <div>
                          <h3 className="eid-card-title">{desk.name}</h3>
                          <p className="eid-meta">
                            {desk.agency} · <strong>{desk.jurisdiction}</strong> ·{' '}
                            {DATA_KIND_LABELS[desk.dataKind]}
                          </p>
                        </div>
                        <div className="eid-badges">
                          <span className={`eid-badge eid-badge--${statusMeta.tone}`}>
                            {statusMeta.symbol} {statusMeta.label}
                          </span>
                          <span className={`eid-badge eid-badge--${interpMeta.tone}`}>
                            {interpMeta.symbol} {interpMeta.label}
                          </span>
                        </div>
                      </div>

                      <p className="eid-body">{desk.operatingConditions}</p>

                      {conflict.hasConflict && (
                        <div className="eid-callout eid-callout--danger" role="note">
                          <strong>Conflicting contact details detected:</strong> {conflict.summary}
                          <ul className="eid-variant-list">
                            {conflict.variants.map((v, idx) => (
                              <li key={`${desk.id}-var-${idx}`}>
                                <strong>{v.sourceLabel}:</strong> {v.contact} ({v.hours}){' '}
                                {safeOfficialUrl(v.sourceUrl) && (
                                  <a
                                    href={safeOfficialUrl(v.sourceUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    Source
                                  </a>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {textAlt.warning && (
                        <div className="eid-callout eid-callout--warning" role="note">
                          <strong>No direct text alternative confirmed:</strong> {textAlt.warning}
                        </div>
                      )}

                      <div className="eid-detail-grid">
                        <div>
                          <h4>Channels & text alternatives</h4>
                          <ul className="eid-compact-list">
                            {desk.channels.map((ch, idx) => (
                              <li key={`${desk.id}-ch-${idx}`}>
                                <strong>{CHANNEL_LABELS[ch.type] || ch.type}:</strong> {ch.value}
                                {ch.accessibilityNote && (
                                  <span className="eid-muted"> — {ch.accessibilityNote}</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <h4>Languages & confirmation status</h4>
                          <ul className="eid-compact-list">
                            {desk.languages.map((l) => {
                              const lm = languageMap.get(l.code);
                              const im = INTERPRETATION_STATUS_META[l.confirmation];
                              return (
                                <li key={`${desk.id}-lang-${l.code}`}>
                                  <strong>
                                    {lm?.name || l.code} ({lm?.nativeName || l.code})
                                  </strong>{' '}
                                  — <span className={`eid-inline-tone eid-inline-tone--${im?.tone || 'neutral'}`}>
                                    {im?.symbol} {im?.label || l.confirmation}
                                  </span>
                                  {l.note && <span className="eid-muted"> · {l.note}</span>}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>

                      <div className="eid-card-footer">
                        <div className="eid-meta">
                          <span>
                            Last verified: <strong>{desk.lastVerifiedAt || 'Unknown'}</strong> ({freshness.label})
                          </span>
                          {freshness.staleSourceCount > 0 && (
                            <span className="eid-inline-tone eid-inline-tone--warning">
                              {' '}· ⏱ Linked stale source: {freshness.staleSourceTitles.join(', ')}
                            </span>
                          )}
                          <div>
                            Sources:{' '}
                            {linkedSources.map((src, idx) => (
                              <span key={src.id}>
                                {idx > 0 ? ', ' : ''}
                                <a
                                  href={safeOfficialUrl(src.url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {src.title}
                                </a>{' '}
                                ({src.jurisdiction}, {src.lastVerifiedAt})
                              </span>
                            ))}
                          </div>
                          <div>Limitations: {desk.limitations}</div>
                        </div>

                        <div className="eid-actions-row">
                          <button
                            type="button"
                            className="eid-btn"
                            onClick={() => openCorrectionFor(desk.id)}
                          >
                            Flag outdated / conflict
                          </button>
                          <button
                            type="button"
                            className="eid-link-btn"
                            onClick={() => handleCopyBrief(desk)}
                          >
                            {copiedDeskId === desk.id ? 'Brief copied' : 'Copy plain-text brief'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'guide' && (
          <section
            id="eid-panel-guide"
            role="tabpanel"
            aria-labelledby="eid-tab-guide"
            className="eid-panel"
          >
            <h2 className="eid-section-title">How to use this directory safely</h2>
            <p className="eid-lead">
              Built for people seeking emergency help in another language, Deaf or
              hard-of-hearing callers needing text alternatives, and volunteers verifying
              help-desk coverage before sharing numbers.
            </p>
            <ol className="eid-steps">
              {CITIZEN_STEPS.map((item) => (
                <li key={item.step} className="eid-step-item">
                  <strong>{item.title}:</strong> {item.detail}
                </li>
              ))}
            </ol>
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="eid-panel-sources"
            role="tabpanel"
            aria-labelledby="eid-tab-sources"
            className="eid-panel"
          >
            <h2 className="eid-section-title">Official sources & freshness log</h2>
            <p className="eid-lead">
              Every guidance link records its owning agency, jurisdiction, URL, and
              last-verified date. Entries past their freshness window are visibly flagged.
            </p>
            <div className="eid-table-wrap">
              <table className="eid-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Owner & Jurisdiction</th>
                    <th>Last Verified</th>
                    <th>Freshness</th>
                    <th>Kind</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const f = evaluateFreshness(src.lastVerifiedAt, {
                      referenceDate,
                      agingAfterDays: Math.floor((src.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays) / 2),
                      staleAfterDays: src.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays,
                    });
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
                          <div className="eid-muted">{src.summary}</div>
                        </td>
                        <td>
                          <div>{src.owner || 'Public authority'}</div>
                          <div className="eid-muted">{src.jurisdiction}</div>
                        </td>
                        <td>{src.lastVerifiedAt}</td>
                        <td>
                          <span className={`eid-inline-tone eid-inline-tone--${f.state === 'stale' ? 'warning' : 'success'}`}>
                            {f.label}
                          </span>
                        </td>
                        <td>{DATA_KIND_LABELS[src.dataKind]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'correction' && (
          <section
            id="eid-panel-correction"
            role="tabpanel"
            aria-labelledby="eid-tab-correction"
          >
            <CorrectionWorkflow
              desks={initialDesks}
              prefillDeskId={correctionDeskId}
              onSelectDesk={setCorrectionDeskId}
            />
          </section>
        )}

        {activeTab === 'glossary' && (
          <section
            id="eid-panel-glossary"
            role="tabpanel"
            aria-labelledby="eid-tab-glossary"
            className="eid-panel"
          >
            <h2 className="eid-section-title">Plain-language glossary</h2>
            <dl className="eid-glossary">
              {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                <div key={item.term} className="eid-glossary-item">
                  <dt>{item.term}</dt>
                  <dd>{item.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
