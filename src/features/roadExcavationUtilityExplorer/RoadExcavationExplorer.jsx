import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LanguageContext } from '../../context/LanguageContext';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel';
import {
  DEFAULT_AS_OF,
  GLOSSARY_TERMS,
  SAMPLE_INGESTION_BATCH,
  SEED_RECORDS,
} from './catalog.js';
import {
  ALLOWED_STATUS_TRANSITIONS,
  appendAuditEntry,
  applyReviewerAction,
  canIngestOrEditRecords,
  canReviewRecords,
  checkJurisdictionBoundaries,
  detectDuplicates,
  evaluateSourceHealth,
  filterRecords,
  findSeriesConflicts,
  ingestRecordsBatch,
  verifyAuditChain,
} from './engine.js';
import { buildSafeCsv, isSafeHttpsUrl, sanitizeForLogOrExport } from './privacy.js';
import {
  JURISDICTION_TIERS,
  JURISDICTION_TIER_META,
  UTILITY_TYPES,
  VERIFICATION_STATUSES,
} from './schema.js';
import { loadExplorerPreferences, saveExplorerPreferences } from './storage.js';
import { getCopy, SUPPORTED_LOCALES } from './translations.js';
import CitizenJourney from './CitizenJourney.jsx';
import './explorer.css';

const TAB_IDS = ['permits', 'tiers', 'journey', 'review', 'glossary'];

function downloadTextFile(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function RoadExcavationExplorer({
  initialAsOf = DEFAULT_AS_OF,
  initialRecords = SEED_RECORDS,
  initialSimulatedState = 'ready',
}) {
  const langCtx = useContext(LanguageContext);
  const initialPrefs = useMemo(
    () =>
      loadExplorerPreferences({
        lowBandwidth:
          typeof navigator !== 'undefined' && Boolean(navigator.connection?.saveData),
        locale: langCtx?.language === 'hi' ? 'hi' : 'en',
      }),
    [langCtx?.language],
  );

  const [locale, setLocale] = useState(initialPrefs.locale);
  const [lowBandwidth, setLowBandwidth] = useState(initialPrefs.lowBandwidth);
  const [activeTab, setActiveTab] = useState('permits');
  const [records, setRecords] = useState(initialRecords);
  const [auditLog, setAuditLog] = useState(() =>
    appendAuditEntry([], {
      actorRole: 'reviewer',
      action: 'catalog_loaded',
      targetId: 'seed-v1',
      summary: `Loaded ${initialRecords.length} initial coordination records (verified policy references + illustrative demo permits).`,
      timestamp: initialAsOf,
    }),
  );

  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [utilityFilter, setUtilityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [role, setRole] = useState('public_viewer');
  const [reviewNotesDraft, setReviewNotesDraft] = useState({});
  const [reviewStatusDraft, setReviewStatusDraft] = useState({});
  const [feedback, setFeedback] = useState('');
  const [ingestionReport, setIngestionReport] = useState(null);

  const [viewState, setViewState] = useState(initialSimulatedState); // 'ready' | 'loading' | 'error'
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);

  const tabRefs = useRef([]);
  const copy = getCopy(locale);

  useEffect(() => {
    saveExplorerPreferences({ lowBandwidth, locale });
  }, [lowBandwidth, locale]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const filtered = useMemo(
    () =>
      filterRecords(
        records,
        { tier: tierFilter, status: statusFilter, utility: utilityFilter, query: searchQuery },
        initialAsOf,
      ),
    [records, tierFilter, statusFilter, utilityFilter, searchQuery, initialAsOf],
  );

  const conflicts = useMemo(() => findSeriesConflicts(records), [records]);
  const duplicates = useMemo(() => detectDuplicates(records), [records]);
  const boundaryIssues = useMemo(() => checkJurisdictionBoundaries(records), [records]);
  const auditCheck = useMemo(() => verifyAuditChain(auditLog), [auditLog]);

  const flaggedForReview = useMemo(
    () =>
      records
        .map((record) => ({ record, health: evaluateSourceHealth(record, initialAsOf) }))
        .filter(({ health }) => health.needsReview),
    [records, initialAsOf],
  );

  const stats = useMemo(() => {
    const evaluated = records.map((r) => evaluateSourceHealth(r, initialAsOf));
    return {
      total: records.length,
      verified: evaluated.filter((e) => e.status === 'verified').length,
      flagged: evaluated.filter((e) => e.needsReview).length,
      superseded: evaluated.filter((e) => e.status === 'superseded').length,
      conflicts: conflicts.length,
    };
  }, [records, conflicts.length, initialAsOf]);

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TAB_IDS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleResetFilters() {
    setTierFilter('all');
    setStatusFilter('all');
    setUtilityFilter('all');
    setSearchQuery('');
    setFeedback('Filters reset.');
  }

  function handleRetry() {
    setRetryCount((c) => c + 1);
    setViewState('loading');
    setTimeout(() => {
      setViewState('ready');
      setFeedback('Local reference catalog reloaded.');
    }, 150);
  }

  function handleReviewSubmit(recordId) {
    const note = reviewNotesDraft[recordId] || '';
    const nextStatus = reviewStatusDraft[recordId] || '';
    const result = applyReviewerAction(records, auditLog, {
      role,
      recordId,
      note,
      nextStatus: nextStatus || undefined,
      timestamp: initialAsOf,
    });
    setAuditLog(result.auditLog);
    if (!result.ok) {
      setFeedback(result.error);
      return;
    }
    setRecords(result.records);
    setReviewNotesDraft((prev) => ({ ...prev, [recordId]: '' }));
    setFeedback(
      result.redacted
        ? 'Review recorded. Sensitive details were automatically redacted from the note and audit log.'
        : 'Review recorded and appended to the hash-chained audit history.',
    );
  }

  function handleRunSampleIngestion() {
    const result = ingestRecordsBatch(records, SAMPLE_INGESTION_BATCH, {
      role,
      auditLog,
      timestamp: initialAsOf,
    });
    setAuditLog(result.auditLog);
    setIngestionReport(result);
    if (!result.ok) {
      setFeedback(result.error);
      return;
    }
    setRecords(result.records);
    setFeedback(
      `Ingestion complete: ${result.stats.added} added, ${result.stats.superseded} superseded (history preserved), ${result.stats.skippedDuplicates} duplicate skipped, ${result.stats.rejected} rejected.`,
    );
  }

  function handleExportJson() {
    const payload = sanitizeForLogOrExport({
      exportedAt: initialAsOf,
      notice:
        'Public catalog export only. User-entered notes and personal data are excluded. Illustrative demo permits are not official government records.',
      records: records.filter((r) => r.dataOrigin !== 'user_entered'),
      auditChainValid: auditCheck.valid,
    });
    downloadTextFile(
      JSON.stringify(payload, null, 2),
      'road-excavation-coordination-records.json',
      'application/json',
    );
    setFeedback('Exported sanitized JSON (user-entered notes excluded).');
  }

  function handleExportCsv() {
    const headers = [
      'id',
      'seriesId',
      'version',
      'jurisdictionTier',
      'dataOrigin',
      'verificationStatus',
      'issuingAuthority',
      'utilityType',
      'publicationDate',
      'effectiveDate',
      'lastVerifiedAt',
      'sourceUrl',
    ];
    const rows = records
      .filter((r) => r.dataOrigin !== 'user_entered')
      .map((r) => [
        r.id,
        r.seriesId,
        r.version,
        r.jurisdictionTier,
        r.dataOrigin,
        r.verificationStatus,
        r.issuingAuthority,
        r.utilityType,
        r.publicationDate || 'unavailable',
        r.effectiveDate || 'unavailable',
        r.lastVerifiedAt,
        r.sourceUrl || 'unavailable',
      ]);
    downloadTextFile(
      buildSafeCsv(headers, rows),
      'road-excavation-coordination-records.csv',
      'text/csv;charset=utf-8',
    );
    setFeedback('Exported formula-safe CSV.');
  }

  return (
    <main className={`rex-explorer${lowBandwidth ? ' rex-low-bandwidth' : ''}`}>
      <div className="rex-top-links rex-no-print">
        <Link to="/learn">{copy.backToLearn}</Link>
        <span aria-hidden="true"> · </span>
        <Link to="/learn/road-excavation-tracker">{copy.relatedTracker}</Link>
        <span aria-hidden="true"> · </span>
        <Link to="/roadworks">Roadwork noticeboard (demo schedules)</Link>
      </div>

      <StandardPageHeader
        align="left"
        eyebrow={copy.eyebrow}
        badgeText={copy.demoBadge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
        maxWidth="880px"
        style={{ marginBottom: '1.25rem' }}
      >
        <div className="rex-toolbar rex-no-print">
          <label className="rex-inline-label">
            Language
            <select
              aria-label="Language"
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="rex-btn rex-btn-ghost"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((v) => !v)}
          >
            {lowBandwidth ? copy.lowBandwidthOn : copy.lowBandwidthOff}
          </button>
        </div>
      </StandardPageHeader>

      {copy.unofficialTranslationNote && (
        <div className="rex-banner rex-banner-info" role="note">
          {copy.unofficialTranslationNote}
        </div>
      )}

      {/* Independent civic-information disclaimer */}
      <section className="rex-banner rex-banner-caution" role="note" aria-label="Independent platform disclaimer">
        <strong>{copy.independentBannerTitle}</strong>
        <p>{copy.independentBannerBody}</p>
      </section>

      {isOffline && (
        <div className="rex-banner rex-banner-warning" role="alert">
          {copy.offlineBanner}
        </div>
      )}

      {/* Summary metrics (hidden in low-bandwidth mode) */}
      {!lowBandwidth && (
        <section className="rex-kpi-grid rex-no-print" aria-label="Catalog freshness summary">
          <div className="rex-kpi-card">
            <span className="rex-kpi-value">{stats.total}</span>
            <span className="rex-kpi-label">Total Records</span>
          </div>
          <div className="rex-kpi-card">
            <span className="rex-kpi-value">{stats.verified}</span>
            <span className="rex-kpi-label">Source Checked</span>
          </div>
          <div className="rex-kpi-card">
            <span className="rex-kpi-value">{stats.flagged}</span>
            <span className="rex-kpi-label">Flagged for Review</span>
          </div>
          <div className="rex-kpi-card">
            <span className="rex-kpi-value">{stats.conflicts}</span>
            <span className="rex-kpi-label">Active Conflict Series</span>
          </div>
        </section>
      )}

      {/* Accessible tablist */}
      <div className="rex-tablist rex-no-print" role="tablist" aria-label="Explorer sections">
        {TAB_IDS.map((tabId, index) => (
          <button
            key={tabId}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`rex-tab-${tabId}`}
            type="button"
            role="tab"
            className={`rex-tab${activeTab === tabId ? ' is-active' : ''}`}
            aria-selected={activeTab === tabId}
            aria-controls={`rex-panel-${tabId}`}
            tabIndex={activeTab === tabId ? 0 : -1}
            onClick={() => setActiveTab(tabId)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {copy.tabs[tabId]}
          </button>
        ))}
      </div>

      {feedback && (
        <p className="rex-status-line rex-no-print" role="status" aria-live="polite">
          {feedback}
        </p>
      )}

      {/* TAB 1: Permits & Coordination */}
      {activeTab === 'permits' && (
        <div id="rex-panel-permits" role="tabpanel" aria-labelledby="rex-tab-permits">
          <section className="rex-filter-bar rex-no-print" aria-label={copy.filtersHeading}>
            <label className="rex-field rex-field-wide">
              {copy.searchLabel}
              <input
                type="search"
                maxLength={100}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search authority, corridor, telecom, stale, BMC, GCC..."
              />
            </label>
            <label className="rex-field">
              {copy.tierLabel}
              <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
                <option value="all">{copy.allTiers}</option>
                {JURISDICTION_TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {JURISDICTION_TIER_META[tier].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="rex-field">
              {copy.statusLabel}
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">{copy.allStatuses}</option>
                <option value="needs_review">Flagged for review</option>
                {VERIFICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
            <label className="rex-field">
              {copy.utilityLabel}
              <select value={utilityFilter} onChange={(e) => setUtilityFilter(e.target.value)}>
                <option value="all">{copy.allUtilities}</option>
                {UTILITY_TYPES.map((u) => (
                  <option key={u} value={u}>
                    {u.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="rex-btn rex-btn-ghost" onClick={handleResetFilters}>
              {copy.resetFilters}
            </button>
          </section>

          <p className="rex-muted" role="status" aria-live="polite">
            Showing {filtered.length} of {records.length} records · Evaluation clock: {initialAsOf.slice(0, 10)}
          </p>

          {/* Side-by-side conflicts highlight */}
          {conflicts.length > 0 && tierFilter === 'all' && statusFilter !== 'verified' && (
            <section className="rex-conflict-box" aria-label="Conflicting disclosures comparison">
              <h2>Active Conflicting Disclosures — Side-by-Side Comparison</h2>
              {conflicts.map((conflict) => (
                <div key={conflict.seriesId} className="rex-conflict-pair">
                  <p className="rex-muted">
                    Series <strong>{conflict.seriesId}</strong>: records disagree on{' '}
                    {conflict.differences.workEndDatesDiffer ? 'work end date' : ''}
                    {conflict.differences.workEndDatesDiffer && conflict.differences.restorationDeadlinesDiffer
                      ? ' and '
                      : ''}
                    {conflict.differences.restorationDeadlinesDiffer ? 'restoration deadline' : ''}.
                    Neither claim is treated as final — verify the signed authority order.
                  </p>
                  <div className="rex-conflict-grid">
                    {conflict.records.map((rec) => (
                      <div key={rec.id} className="rex-conflict-side">
                        <span className={`rex-badge rex-tier-${rec.jurisdictionTier}`}>
                          {JURISDICTION_TIER_META[rec.jurisdictionTier].label}
                        </span>{' '}
                        <strong>{rec.title}</strong>
                        <p>
                          Work window: {rec.workPeriod?.startDate || 'unavailable'} to{' '}
                          {rec.workPeriod?.extendedEndDate || rec.workPeriod?.endDate || 'unavailable'}
                        </p>
                        <p>Restoration deadline: {rec.restorationObligation?.deadlineDate || 'unavailable'}</p>
                        <p>Issuing body: {rec.issuingAuthority}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          {viewState === 'loading' && (
            <LoadingState title="Refreshing records" message="Checking local provenance metadata..." />
          )}
          {viewState === 'error' && (
            <ErrorState
              title="Could not refresh live status"
              message="Network or portal metadata could not be reached. Showing fallback controls."
              onRetry={handleRetry}
              retryCount={retryCount}
            />
          )}
          {viewState === 'ready' && filtered.length === 0 && (
            <EmptyState
              title="No matching excavation records"
              message="Try clearing one or more filters to view all jurisdiction tiers and source states."
              actionLabel={copy.resetFilters}
              onAction={handleResetFilters}
            />
          )}

          {viewState === 'ready' && filtered.length > 0 && (
            <div className="rex-record-list">
              {filtered.map(({ record, health }) => {
                const safeSource = isSafeHttpsUrl(record.sourceUrl) ? record.sourceUrl : null;
                const safeComplaint = isSafeHttpsUrl(record.complaintChannel?.url)
                  ? record.complaintChannel.url
                  : null;
                const historyOpen = expandedHistoryId === record.id;

                return (
                  <article key={record.id} className={`rex-card rex-record-card rex-status-${health.status}`}>
                    <header className="rex-record-head">
                      <div className="rex-badge-row">
                        <span className={`rex-badge rex-tier-${record.jurisdictionTier}`}>
                          {JURISDICTION_TIER_META[record.jurisdictionTier].label}
                        </span>
                        <span className={`rex-badge rex-origin-${record.dataOrigin}`}>
                          {record.dataOrigin === 'official_published'
                            ? 'Official Published Guidance'
                            : record.dataOrigin === 'illustrative_demo'
                              ? 'Illustrative Demo Record'
                              : record.dataOrigin.replace(/_/g, ' ')}
                        </span>
                        <span className={`rex-badge rex-health-${health.status}`}>
                          {health.label}
                        </span>
                        <span className="rex-version-pill">v{record.version}</span>
                      </div>
                      <h3>{record.title}</h3>
                      <p className="rex-muted">
                        <strong>{record.issuingAuthority}</strong> · {record.jurisdictionScope?.label}
                      </p>
                    </header>

                    <p>{record.summary}</p>

                    <dl className="rex-dl">
                      <dt>Utility owner &amp; type</dt>
                      <dd>
                        {record.utilityOwner} ({record.utilityType.replace(/_/g, ' ')})
                      </dd>
                      <dt>Road corridor</dt>
                      <dd>{record.roadCorridor || 'Not specified'}</dd>
                      <dt>Work period</dt>
                      <dd>
                        {record.workPeriod?.startDate
                          ? `${record.workPeriod.startDate} to ${record.workPeriod.endDate || 'End date missing'}${
                              record.workPeriod.extendedEndDate
                                ? ` (amended end: ${record.workPeriod.extendedEndDate})`
                                : ''
                            }`
                          : 'Policy reference — no site work window'}
                      </dd>
                      <dt>Restoration obligation</dt>
                      <dd>
                        {record.restorationObligation?.standard || 'Not disclosed'} · Responsible:{' '}
                        {record.restorationObligation?.responsibleParty || 'Unconfirmed'} · Deadline:{' '}
                        <strong>{record.restorationObligation?.deadlineDate || 'Unavailable / not published'}</strong>
                      </dd>
                      <dt>Provenance &amp; dates</dt>
                      <dd>
                        Published: {record.publicationDate || 'unavailable'} · Effective:{' '}
                        {record.effectiveDate || 'unavailable'} · Last verified:{' '}
                        {record.lastVerifiedAt.slice(0, 10)}
                      </dd>
                      <dt>Series &amp; SHA-256</dt>
                      <dd>
                        {record.seriesId} · <code>{record.contentHash?.slice(0, 16)}…</code>
                      </dd>
                    </dl>

                    {health.needsReview && (
                      <div className="rex-inline-warning" role="note">
                        <strong>Flagged for review:</strong> {health.reasons.join(' ')}
                      </div>
                    )}

                    <div className="rex-link-row">
                      {safeSource ? (
                        <a href={safeSource} target="_blank" rel="noopener noreferrer">
                          Official source: {record.sourceLabel || 'Open portal'} (external)
                        </a>
                      ) : (
                        <span className="rex-muted">Official source link unavailable</span>
                      )}
                      {safeComplaint && (
                        <a href={safeComplaint} target="_blank" rel="noopener noreferrer">
                          Complaint channel: {record.complaintChannel.label} (external)
                        </a>
                      )}
                    </div>

                    {record.amendmentHistory?.length > 0 && (
                      <div className="rex-history-wrap">
                        <button
                          type="button"
                          className="rex-btn rex-btn-ghost"
                          aria-expanded={historyOpen}
                          onClick={() => setExpandedHistoryId(historyOpen ? null : record.id)}
                        >
                          {historyOpen
                            ? 'Hide amendment history'
                            : `View amendment history (${record.amendmentHistory.length})`}
                        </button>
                        {historyOpen && (
                          <ol className="rex-history-list">
                            {record.amendmentHistory.map((hist) => (
                              <li key={`${hist.id}-${hist.version}`}>
                                <strong>v{hist.version}</strong> ({hist.id}) · Archived{' '}
                                {hist.archivedAt?.slice(0, 10)} — {hist.reason}
                                {hist.snapshot?.workPeriod && (
                                  <div className="rex-muted">
                                    Prior window: {hist.snapshot.workPeriod.startDate} to{' '}
                                    {hist.snapshot.workPeriod.extendedEndDate || hist.snapshot.workPeriod.endDate}
                                  </div>
                                )}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <div className="rex-action-row rex-no-print">
            <button type="button" className="rex-btn rex-btn-ghost" onClick={handleRetry}>
              Simulate refresh
            </button>
            <button type="button" className="rex-btn rex-btn-ghost" onClick={() => setViewState('error')}>
              Preview error/retry state
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: 5 Jurisdiction Tiers */}
      {activeTab === 'tiers' && (
        <div id="rex-panel-tiers" role="tabpanel" aria-labelledby="rex-tab-tiers">
          <h2>Separate Rule Tiers — National, State, District, Municipal &amp; Agency</h2>
          <p className="rex-muted">
            Rules at different levels do not overwrite each other. A national guideline never issues
            a local street permit, and an agency notice never replaces the road owner’s approval.
          </p>
          <div className="rex-tier-grid">
            {JURISDICTION_TIERS.map((tier) => {
              const meta = JURISDICTION_TIER_META[tier];
              const tierRecords = records.filter((r) => r.jurisdictionTier === tier);
              return (
                <section key={tier} className={`rex-card rex-tier-card rex-tier-border-${tier}`}>
                  <span className={`rex-badge rex-tier-${tier}`}>{meta.label}</span>
                  <h3>{meta.shortLabel}</h3>
                  <p>{meta.description}</p>
                  <p className="rex-muted">
                    <strong>{tierRecords.length}</strong> record{tierRecords.length === 1 ? '' : 's'} in this view
                  </p>
                  {tierRecords.length > 0 && (
                    <ul>
                      {tierRecords.map((tr) => (
                        <li key={tr.id}>
                          {tr.title} <span className="rex-muted">(v{tr.version})</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>

          <section className="rex-card">
            <h3>Jurisdiction Boundary Audit</h3>
            {boundaryIssues.length === 0 ? (
              <p className="rex-muted">No cross-state or cross-tier conflicts detected.</p>
            ) : (
              <ul>
                {boundaryIssues.map((issue) => (
                  <li key={`${issue.kind}-${issue.seriesId}`}>
                    <strong>{issue.kind.replace(/_/g, ' ')}:</strong> {issue.message}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: Citizen Journey & Evidence */}
      {activeTab === 'journey' && (
        <div id="rex-panel-journey" role="tabpanel" aria-labelledby="rex-tab-journey">
          <CitizenJourney locale={locale} lowBandwidth={lowBandwidth} />
        </div>
      )}

      {/* TAB 4: Review Queue & Audit Log */}
      {activeTab === 'review' && (
        <div id="rex-panel-review" role="tabpanel" aria-labelledby="rex-tab-review">
          <div className="rex-section-header">
            <h2>Data Validation, Duplicate Detection, Review Queue &amp; Audit History</h2>
            <p className="rex-muted">
              Role preview defaults fail-closed to <strong>public_viewer</strong>. Switch role to
              test reviewer notes, status transitions, and version-preserving batch ingestion locally.
            </p>
            <div className="rex-toolbar">
              <label className="rex-inline-label">
                Role Preview
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="public_viewer">public_viewer (read-only)</option>
                  <option value="reviewer">reviewer (notes &amp; triage)</option>
                  <option value="editor">editor (ingest &amp; update)</option>
                </select>
              </label>
              <button
                type="button"
                className="rex-btn rex-btn-primary"
                onClick={handleRunSampleIngestion}
                disabled={!canIngestOrEditRecords(role)}
                title={!canIngestOrEditRecords(role) ? 'Switch to editor role to run ingestion batch' : undefined}
              >
                Run validated sample ingestion batch
              </button>
            </div>
          </div>

          {ingestionReport && (
            <section className="rex-card" role="status">
              <h3>Last Ingestion Batch Summary</h3>
              <p>
                Added: <strong>{ingestionReport.stats.added}</strong> · Superseded:{' '}
                <strong>{ingestionReport.stats.superseded}</strong> · Skipped Duplicates:{' '}
                <strong>{ingestionReport.stats.skippedDuplicates}</strong> · Rejected:{' '}
                <strong>{ingestionReport.stats.rejected}</strong>
              </p>
              <ul>
                {ingestionReport.report.map((item) => (
                  <li key={`${item.id}-${item.outcome}`}>
                    <code>{item.id}</code> — <strong>{item.outcome}</strong>: {item.reasons.join(' ')}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rex-card">
            <h3>Duplicate &amp; Overlap Findings ({duplicates.length})</h3>
            {duplicates.length === 0 ? (
              <p className="rex-muted">No exact duplicates, version collisions, or overlapping corridor notices found.</p>
            ) : (
              <ul>
                {duplicates.map((dup, idx) => (
                  <li key={`${dup.type}-${dup.seriesId}-${idx}`}>
                    <span className="rex-badge rex-health-conflicting">{dup.severity}</span>{' '}
                    <strong>{dup.type.replace(/_/g, ' ')}</strong> — {dup.message}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rex-card">
            <h3>Flagged Records Queue ({flaggedForReview.length})</h3>
            {!canReviewRecords(role) && (
              <p className="rex-note-box rex-note-user">
                You are in <strong>public_viewer</strong> (read-only) mode. Switch to{' '}
                <strong>reviewer</strong> or <strong>editor</strong> to record reviewer notes or
                transition status.
              </p>
            )}
            {flaggedForReview.map(({ record, health }) => (
              <div key={record.id} className="rex-review-item">
                <h4>
                  {record.title}{' '}
                  <span className={`rex-badge rex-health-${health.status}`}>{health.label}</span>
                </h4>
                <p className="rex-muted">{health.reasons.join(' ')}</p>
                {record.reviewerNotes?.length > 0 && (
                  <ul className="rex-notes-list">
                    {record.reviewerNotes.map((n) => (
                      <li key={n.id}>
                        <strong>{n.role}</strong> ({n.createdAt.slice(0, 10)}): {n.note}
                      </li>
                    ))}
                  </ul>
                )}
                {canReviewRecords(role) && (
                  <div className="rex-inline-form">
                    <label className="rex-field rex-field-wide">
                      Reviewer note (PII auto-redacted)
                      <input
                        type="text"
                        maxLength={240}
                        value={reviewNotesDraft[record.id] || ''}
                        onChange={(e) =>
                          setReviewNotesDraft((prev) => ({ ...prev, [record.id]: e.target.value }))
                        }
                        placeholder="Document verification check or reason for status change"
                      />
                    </label>
                    <label className="rex-field">
                      Next status
                      <select
                        value={reviewStatusDraft[record.id] || ''}
                        onChange={(e) =>
                          setReviewStatusDraft((prev) => ({ ...prev, [record.id]: e.target.value }))
                        }
                      >
                        <option value="">Keep ({record.verificationStatus})</option>
                        {(ALLOWED_STATUS_TRANSITIONS[record.verificationStatus] || []).map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="rex-btn rex-btn-primary"
                      onClick={() => handleReviewSubmit(record.id)}
                    >
                      Save review
                    </button>
                  </div>
                )}
              </div>
            ))}
          </section>

          <section className="rex-card">
            <h3>
              Auditable Change History ({auditLog.length} entries · Hash chain:{' '}
              {auditCheck.valid ? 'VALID' : 'BROKEN'})
            </h3>
            <div className="rex-table-wrap">
              <table className="rex-table">
                <thead>
                  <tr>
                    <th>Seq</th>
                    <th>Role</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Summary</th>
                    <th>Hash</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLog.map((entry) => (
                    <tr key={entry.entryHash}>
                      <td data-label="Seq">{entry.seq}</td>
                      <td data-label="Role">{entry.actorRole}</td>
                      <td data-label="Action">{entry.action}</td>
                      <td data-label="Target">{entry.targetId}</td>
                      <td data-label="Summary">{entry.summary}</td>
                      <td data-label="Hash">
                        <code>{entry.entryHash.slice(0, 10)}…</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: Glossary & Sources */}
      {activeTab === 'glossary' && (
        <div id="rex-panel-glossary" role="tabpanel" aria-labelledby="rex-tab-glossary">
          <h2>Plain-Language Glossary &amp; Export Controls</h2>
          <p className="rex-muted">
            Distinguishes general guidance terminology from verified official sources.
          </p>
          <div className="rex-action-row rex-no-print">
            <button type="button" className="rex-btn rex-btn-primary" onClick={handleExportJson}>
              {copy.exportJson}
            </button>
            <button type="button" className="rex-btn rex-btn-ghost" onClick={handleExportCsv}>
              {copy.exportCsv}
            </button>
          </div>
          <div className="rex-glossary-grid">
            {GLOSSARY_TERMS.map((item) => (
              <article key={item.term} className="rex-card">
                <span className="rex-badge rex-origin-general_guidance">{item.distinction}</span>
                <h3>{item.term}</h3>
                <p>{item.plain}</p>
              </article>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
