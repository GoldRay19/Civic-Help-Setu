import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_REFERENCE_TIME,
  DEFAULT_STALE_WINDOW_DAYS,
  INITIAL_NOTICES,
  OFFICIAL_SOURCES,
  PROVENANCE_DISCLAIMER,
  REFERENCE_TIME_PRESETS,
} from './catalog.js';
import {
  applyLocalUpdates,
  buildCleanupPlan,
  buildHistoryExportBrief,
  buildLocalAuditEntry,
  evaluateNoticeDataset,
  filterNotices,
  formatTimestampInZone,
} from './engine.js';
import { detectSensitiveRedactions, safeOfficialSourceUrl } from './privacy.js';
import { NOTICE_STATES, validateLocalUpdateDraft } from './schema.js';
import {
  clearCleanupState,
  loadCleanupState,
  saveCleanupState,
} from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'active', label: 'Active Alert View' },
  { id: 'cleanup', label: 'Cleanup Queue' },
  { id: 'history', label: 'Full History & Revisions' },
  { id: 'stage', label: 'Stage Local Update' },
  { id: 'sources', label: 'Official Sources & Policy' },
];

const STATE_LABELS = {
  [NOTICE_STATES.CURRENT]: 'Current',
  [NOTICE_STATES.EXPIRED]: 'Expired',
  [NOTICE_STATES.WITHDRAWN]: 'Withdrawn',
  [NOTICE_STATES.SUPERSEDED]: 'Superseded',
  [NOTICE_STATES.UNVERIFIED]: 'Unverified',
};

const FLAG_LABELS = {
  missing_expiry_data: 'Missing expiry data',
  missing_source_condition: 'No source condition',
  timezone_ambiguous: 'Timezone missing/invalid',
  review_overdue: 'Review overdue',
  stale_verification: 'Stale verification',
  source_unavailable: 'Source unavailable',
  future_effective: 'Future publication',
  supersession_cycle: 'Supersession cycle',
  missing_superseding_notice: 'Missing replacement notice',
  invalid_source_url: 'Invalid source URL',
};

function NoticeCard({
  item,
  isArchived,
  onArchive,
  onRestore,
  showCleanupAction = false,
}) {
  const safeUrl = safeOfficialSourceUrl(item.safeSourceUrl || item.sourceUrl);
  return (
    <article
      className="enec-notice-card"
      aria-labelledby={`notice-title-${item.id}`}
    >
      <div className="enec-card-head">
        <div>
          <h3 id={`notice-title-${item.id}`} className="enec-card-title">
            {item.title}
          </h3>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem' }}>{item.summary}</p>
        </div>
        <div className="enec-badges" aria-label="Notice status and flags">
          <span className={`enec-badge enec-badge--${item.state}`}>
            {STATE_LABELS[item.state] || item.state}
          </span>
          {isArchived && (
            <span className="enec-badge enec-badge--archived">
              Removed from active view (history kept)
            </span>
          )}
          {item.autoExpiryBlocked && (
            <span className="enec-badge enec-badge--flag">
              Auto-expiry blocked
            </span>
          )}
          {item.flags.map((flag) => (
            <span key={flag} className="enec-badge enec-badge--flag">
              {FLAG_LABELS[flag] || flag}
            </span>
          ))}
        </div>
      </div>

      <dl className="enec-meta-grid">
        <div>
          <dt>Authority</dt>
          <dd>{item.authority}</dd>
        </div>
        <div>
          <dt>Jurisdiction</dt>
          <dd>{item.jurisdiction}</dd>
        </div>
        <div>
          <dt>Publication time</dt>
          <dd>
            {item.publicationDisplayIst}
            <br />
            <small>{item.publicationDisplayUtc}</small>
          </dd>
        </div>
        <div>
          <dt>Expiry time</dt>
          <dd>
            {item.expiryTime ? (
              <>
                {item.expiryDisplayIst}
                <br />
                <small>{item.expiryDisplayUtc}</small>
              </>
            ) : (
              'Not published (will not auto-expire)'
            )}
          </dd>
        </div>
        <div>
          <dt>Review time</dt>
          <dd>{item.reviewDisplayIst}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {item.sourceLastVerifiedDate || 'Unknown'}
            {typeof item.ageDays === 'number' ? ` (${item.ageDays}d ago)` : ''}
          </dd>
        </div>
        <div>
          <dt>Source condition</dt>
          <dd>{item.sourceCondition || 'Missing — manual review required before expiry'}</dd>
        </div>
        <div>
          <dt>Official source link</dt>
          <dd>
            {safeUrl ? (
              <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                {safeUrl}
              </a>
            ) : (
              'Unavailable or invalid URL'
            )}
          </dd>
        </div>
      </dl>

      {item.supersedesId && (
        <p style={{ margin: 0, fontSize: '0.86rem' }}>
          <strong>Supersedes:</strong> <code>{item.supersedesId}</code>
        </p>
      )}
      {item.supersededById && (
        <p style={{ margin: 0, fontSize: '0.86rem' }}>
          <strong>Superseded by:</strong> <code>{item.supersededById}</code>
        </p>
      )}
      {item.withdrawnAt && (
        <p style={{ margin: 0, fontSize: '0.86rem' }}>
          <strong>Withdrawn at:</strong> {formatTimestampInZone(item.withdrawnAt, 'Asia/Kolkata')}
        </p>
      )}

      {item.reasons.length > 0 && (
        <ul className="enec-reasons" aria-label="Classification reasons">
          {item.reasons.map((reason, idx) => (
            <li key={`${item.id}-reason-${idx}`}>{reason}</li>
          ))}
        </ul>
      )}

      {Array.isArray(item.revisions) && item.revisions.length > 0 && (
        <details className="enec-revisions">
          <summary>
            Revision history ({item.revisions.length} {item.revisions.length === 1 ? 'entry' : 'entries'})
          </summary>
          <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
            {item.revisions.map((rev) => (
              <li key={`${item.id}-v${rev.version}`}>
                <strong>v{rev.version}</strong> — {formatTimestampInZone(rev.timestamp, 'Asia/Kolkata')}:{' '}
                {rev.note}
              </li>
            ))}
          </ul>
        </details>
      )}

      {showCleanupAction && (
        <div className="enec-actions">
          {!isArchived && item.eligibleForCleanup && (
            <button
              type="button"
              className="enec-btn enec-btn--primary"
              onClick={() => onArchive(item.id)}
            >
              Remove from active view (keep history)
            </button>
          )}
          {isArchived && (
            <button
              type="button"
              className="enec-btn"
              onClick={() => onRestore(item.id)}
            >
              Restore to evaluation view
            </button>
          )}
          {!item.eligibleForCleanup && !isArchived && (
            <span style={{ fontSize: '0.85rem', color: 'var(--enec-muted)' }}>
              Held from automatic cleanup — requires explicit official withdrawal, supersession, or source-backed expiry.
            </span>
          )}
        </div>
      )}
    </article>
  );
}

export default function EmergencyNoticeExpiryCleanup({
  initialNotices = INITIAL_NOTICES,
  sources = OFFICIAL_SOURCES,
  initialReferenceTime = DEFAULT_REFERENCE_TIME,
  initialLoading = false,
  initialError = '',
  initialOffline = undefined,
  onReload = null,
}) {
  const [activeTab, setActiveTab] = useState('active');
  const [referenceTime, setReferenceTime] = useState(initialReferenceTime);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [flagFilter, setFlagFilter] = useState('all');

  const [notices, setNotices] = useState(initialNotices);
  const [loading, setLoading] = useState(initialLoading);
  const [error, setError] = useState(initialError);
  const [isOffline, setIsOffline] = useState(
    initialOffline !== undefined
      ? initialOffline
      : typeof navigator !== 'undefined'
        ? navigator.onLine === false
        : false
  );

  const [cleanupState, setCleanupState] = useState(() => loadCleanupState());
  const [statusMessage, setStatusMessage] = useState('');
  const [briefCopied, setBriefCopied] = useState(false);

  const [draft, setDraft] = useState({
    noticeId: initialNotices[0]?.id || '',
    action: 'review_confirm',
    note: '',
    sourceCondition: '',
    sourceUrl: '',
    supersededById: '',
    expiryTime: '',
  });
  const [draftErrors, setDraftErrors] = useState({});

  const tabRefs = useRef([]);

  useEffect(() => {
    if (initialOffline !== undefined || typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [initialOffline]);

  const effectiveNotices = useMemo(
    () => applyLocalUpdates(notices, cleanupState.localUpdates),
    [notices, cleanupState.localUpdates]
  );

  const evaluation = useMemo(
    () =>
      evaluateNoticeDataset(effectiveNotices, {
        sources,
        referenceTime,
        staleAfterDays: DEFAULT_STALE_WINDOW_DAYS,
      }),
    [effectiveNotices, sources, referenceTime]
  );

  const plan = useMemo(
    () => buildCleanupPlan(evaluation.evaluated, cleanupState.archivedIds),
    [evaluation.evaluated, cleanupState.archivedIds]
  );

  const jurisdictions = useMemo(() => {
    const map = new Map();
    for (const item of evaluation.evaluated) {
      if (item.jurisdictionCode && !map.has(item.jurisdictionCode)) {
        map.set(item.jurisdictionCode, item.jurisdiction);
      }
    }
    return Array.from(map.entries());
  }, [evaluation.evaluated]);

  const filteredActive = useMemo(
    () => filterNotices(plan.activeView, { query, state: stateFilter, jurisdictionCode: jurisdictionFilter, flag: flagFilter }),
    [plan.activeView, query, stateFilter, jurisdictionFilter, flagFilter]
  );

  const filteredCleanup = useMemo(
    () => filterNotices(plan.cleanupPending, { query, state: stateFilter, jurisdictionCode: jurisdictionFilter, flag: flagFilter }),
    [plan.cleanupPending, query, stateFilter, jurisdictionFilter, flagFilter]
  );

  const filteredHold = useMemo(
    () => filterNotices(plan.holdForManualReview, { query, state: stateFilter, jurisdictionCode: jurisdictionFilter, flag: flagFilter }),
    [plan.holdForManualReview, query, stateFilter, jurisdictionFilter, flagFilter]
  );

  const filteredHistory = useMemo(
    () => filterNotices(plan.historyAll, { query, state: stateFilter, jurisdictionCode: jurisdictionFilter, flag: flagFilter }),
    [plan.historyAll, query, stateFilter, jurisdictionFilter, flagFilter]
  );

  const exportBrief = useMemo(
    () => buildHistoryExportBrief(evaluation.evaluated, cleanupState.archivedIds, referenceTime),
    [evaluation.evaluated, cleanupState.archivedIds, referenceTime]
  );

  const noteRedaction = useMemo(
    () => detectSensitiveRedactions(draft.note, { max: 1000, multiline: true }),
    [draft.note]
  );

  const clearFilters = useCallback(() => {
    setQuery('');
    setStateFilter('all');
    setJurisdictionFilter('all');
    setFlagFilter('all');
  }, []);

  const persistCleanup = useCallback((nextState, feedback) => {
    const result = saveCleanupState(nextState);
    setCleanupState(result.state);
    setStatusMessage(
      result.persistedToDisk
        ? feedback
        : `${feedback} (Saved in memory only; browser storage unavailable.)`
    );
  }, []);

  const handleArchive = useCallback(
    (noticeId) => {
      if (cleanupState.archivedIds.includes(noticeId)) return;
      const next = {
        ...cleanupState,
        archivedIds: [...cleanupState.archivedIds, noticeId],
      };
      persistCleanup(
        next,
        `Removed "${noticeId}" from active alert view. Full revision history is preserved.`
      );
    },
    [cleanupState, persistCleanup]
  );

  const handleRestore = useCallback(
    (noticeId) => {
      const next = {
        ...cleanupState,
        archivedIds: cleanupState.archivedIds.filter((id) => id !== noticeId),
      };
      persistCleanup(next, `Restored "${noticeId}" to evaluation view.`);
    },
    [cleanupState, persistCleanup]
  );

  const handleResetLocal = useCallback(() => {
    clearCleanupState();
    setCleanupState({ archivedIds: [], localUpdates: [] });
    setStatusMessage('Cleared local-only staging state. Original catalog snapshot restored.');
  }, []);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (typeof onReload === 'function') {
        const refreshed = await onReload();
        if (Array.isArray(refreshed)) {
          setNotices(refreshed);
        }
      } else {
        setNotices(initialNotices);
      }
      setStatusMessage('Notice lifecycle evaluation refreshed.');
    } catch (err) {
      setError(err?.message || 'Unable to refresh notice feed. Showing cached snapshot when available.');
    } finally {
      setLoading(false);
    }
  }, [initialNotices, onReload]);

  const handleTabKeyDown = useCallback((event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }, []);

  const handleDraftSubmit = useCallback(
    (event) => {
      event.preventDefault();
      const validation = validateLocalUpdateDraft(
        draft,
        effectiveNotices.map((n) => n.id)
      );
      setDraftErrors(validation.errors);
      if (!validation.valid) return;

      const entry = buildLocalAuditEntry({
        ...draft,
        createdAt: referenceTime,
      });
      const next = {
        ...cleanupState,
        localUpdates: [entry, ...cleanupState.localUpdates],
      };
      persistCleanup(
        next,
        `Staged local ${entry.action} update (${entry.checksum}) for "${entry.noticeId}". Not published to any government portal.`
      );
      setDraft((prev) => ({
        ...prev,
        note: '',
        sourceCondition: '',
        sourceUrl: '',
        supersededById: '',
        expiryTime: '',
      }));
    },
    [draft, effectiveNotices, referenceTime, cleanupState, persistCleanup]
  );

  const handleCopyBrief = useCallback(async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportBrief);
        setBriefCopied(true);
        setStatusMessage('Copied plain-text cleanup brief to clipboard.');
        return;
      }
    } catch {
      // Fallback status message below
    }
    setStatusMessage('Copy manually from the plain-text brief box below.');
  }, [exportBrief]);

  const archivedSet = useMemo(
    () => new Set(cleanupState.archivedIds),
    [cleanupState.archivedIds]
  );

  return (
    <main className="enec-root" aria-label="Emergency Public Notice Expiry and Superseded Alert Cleanup">
      <div className="enec-container">
        <StandardPageHeader
          eyebrow="Public Notice Lifecycle Service"
          badgeText="Local-Only Maintainer Tool"
          badgeType="warning"
          align="left"
          maxWidth="820px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Notice Expiry & Cleanup' },
          ]}
          title="Emergency Public Notice Expiry & Superseded Alert Cleanup"
          subtitle="Identify expired, withdrawn, superseded, and unverified public emergency notices using explicit official source conditions and timezone-aware timestamps — keeping full history intact."
        >
          <button
            type="button"
            className="enec-btn enec-btn--primary"
            onClick={handleRefresh}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh evaluation'}
          </button>
          <button
            type="button"
            className="enec-btn"
            onClick={() => window.print()}
          >
            Print summary
          </button>
          {(cleanupState.archivedIds.length > 0 || cleanupState.localUpdates.length > 0) && (
            <button
              type="button"
              className="enec-btn enec-btn--danger"
              onClick={handleResetLocal}
            >
              Reset local staging
            </button>
          )}
        </StandardPageHeader>

        <section className="enec-callout enec-callout--info" aria-label="Scope and provenance disclaimer">
          <strong>Important boundary:</strong> {PROVENANCE_DISCLAIMER}
        </section>

        {isOffline && (
          <div className="enec-callout enec-callout--warning" role="status" aria-live="polite">
            <strong>Offline mode:</strong> Live source checks are unavailable. Showing locally cached illustrative notice records; do not assume alerts are cleared while offline.
          </div>
        )}

        {evaluation.summary.staleCount > 0 && (
          <div className="enec-callout enec-callout--warning" role="status" aria-live="polite">
            <strong>Stale-data warning:</strong> {evaluation.summary.staleCount}{' '}
            {evaluation.summary.staleCount === 1 ? 'notice exceeds' : 'notices exceed'} the{' '}
            {DEFAULT_STALE_WINDOW_DAYS}-day verification window and must be manually re-checked against the official source portal.
          </div>
        )}

        {evaluation.summary.sourceUnavailableCount > 0 && (
          <div className="enec-callout enec-callout--danger" role="alert">
            <strong>Unavailable source warning:</strong> {evaluation.summary.sourceUnavailableCount}{' '}
            {evaluation.summary.sourceUnavailableCount === 1 ? 'notice references' : 'notices reference'} an official source currently marked unavailable. These records are held rather than auto-expired.
          </div>
        )}

        {statusMessage && (
          <div className="enec-callout enec-callout--info" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        <section className="enec-summary-strip" aria-label="Notice lifecycle counts">
          <div className="enec-stat-card">
            <span className="enec-stat-value">{plan.activeView.length}</span>
            <span className="enec-stat-label">Active view (current)</span>
          </div>
          <div className="enec-stat-card">
            <span className="enec-stat-value">{evaluation.summary.expired}</span>
            <span className="enec-stat-label">Expired (source-backed)</span>
          </div>
          <div className="enec-stat-card">
            <span className="enec-stat-value">{evaluation.summary.withdrawn}</span>
            <span className="enec-stat-label">Withdrawn</span>
          </div>
          <div className="enec-stat-card">
            <span className="enec-stat-value">{evaluation.summary.superseded}</span>
            <span className="enec-stat-label">Superseded</span>
          </div>
          <div className="enec-stat-card">
            <span className="enec-stat-value">{evaluation.summary.unverified}</span>
            <span className="enec-stat-label">Unverified (held)</span>
          </div>
          <div className="enec-stat-card">
            <span className="enec-stat-value">{cleanupState.archivedIds.length}</span>
            <span className="enec-stat-label">Archived (history kept)</span>
          </div>
        </section>

        <section className="enec-toolbar" aria-label="Filter notices and reference clock">
          <div className="enec-field">
            <label htmlFor="enec-search">Search notices</label>
            <input
              id="enec-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Title, authority, hazard, or ID"
            />
          </div>
          <div className="enec-field">
            <label htmlFor="enec-state">Lifecycle state</label>
            <select
              id="enec-state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="all">All states</option>
              {Object.entries(STATE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div className="enec-field">
            <label htmlFor="enec-jurisdiction">Jurisdiction</label>
            <select
              id="enec-jurisdiction"
              value={jurisdictionFilter}
              onChange={(e) => setJurisdictionFilter(e.target.value)}
            >
              <option value="all">All jurisdictions</option>
              {jurisdictions.map(([code, label]) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </select>
          </div>
          <div className="enec-field">
            <label htmlFor="enec-flag">Quality flag</label>
            <select
              id="enec-flag"
              value={flagFilter}
              onChange={(e) => setFlagFilter(e.target.value)}
            >
              <option value="all">All flags</option>
              {Object.entries(FLAG_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div className="enec-field">
            <label htmlFor="enec-clock">Reference clock (UTC/IST boundary test)</label>
            <select
              id="enec-clock"
              value={referenceTime}
              onChange={(e) => setReferenceTime(e.target.value)}
            >
              {REFERENCE_TIME_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.value}>{preset.label}</option>
              ))}
            </select>
          </div>
        </section>

        <div role="tablist" aria-label="Notice lifecycle views" className="enec-tablist">
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[index] = el; }}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={isSelected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`enec-tab${isSelected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <LoadingState
            title="Evaluating notice lifecycles"
            message="Checking timezone-aware expiry timestamps, withdrawal records, and supersession links..."
          />
        ) : error ? (
          <ErrorState
            title="Unable to evaluate notice feed"
            message={error}
            onRetry={handleRefresh}
            retryLabel="Retry evaluation"
            fallbackContent={
              <p style={{ marginTop: '0.75rem', fontSize: '0.9rem' }}>
                Verify alerts directly on{' '}
                <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                  NDMA SACHET (CAP Portal)
                </a>{' '}
                while this view recovers.
              </p>
            }
          />
        ) : (
          <>
            <section
              role="tabpanel"
              id="panel-active"
              aria-labelledby="tab-active"
              hidden={activeTab !== 'active'}
            >
              <h2>Active Alert View</h2>
              <p>
                Shows only <strong>current</strong> notices that have not been withdrawn, superseded, expired under a source condition, or staged for removal. Unverified notices are held separately in Cleanup Queue so uncertainty is never hidden.
              </p>
              {filteredActive.length === 0 ? (
                <EmptyState
                  title="No active notices match your filters"
                  message="Try clearing filters or check Full History & Revisions to inspect expired, withdrawn, superseded, and unverified records."
                  actionLabel="Clear filters"
                  onAction={clearFilters}
                  provenanceNote="An empty filtered view does not confirm that an area is free of live hazards."
                />
              ) : (
                <div className="enec-card-list">
                  {filteredActive.map((item) => (
                    <NoticeCard
                      key={item.id}
                      item={item}
                      isArchived={archivedSet.has(item.id)}
                      onArchive={handleArchive}
                      onRestore={handleRestore}
                    />
                  ))}
                </div>
              )}
            </section>

            <section
              role="tabpanel"
              id="panel-cleanup"
              aria-labelledby="tab-cleanup"
              hidden={activeTab !== 'cleanup'}
            >
              <h2>Maintainer Cleanup Queue</h2>
              <p>
                Notices eligible for removal from the active alert view (<strong>expired with source condition</strong>, <strong>withdrawn</strong>, or <strong>superseded</strong>). Removing a notice here only updates your local staging view and keeps complete history.
              </p>
              {filteredCleanup.length === 0 ? (
                <EmptyState
                  title="No notices pending cleanup"
                  message="All eligible expired, withdrawn, or superseded notices for the current filters have already been staged for archive — or none match."
                  actionLabel="Clear filters"
                  onAction={clearFilters}
                />
              ) : (
                <div className="enec-card-list">
                  {filteredCleanup.map((item) => (
                    <NoticeCard
                      key={item.id}
                      item={item}
                      isArchived={archivedSet.has(item.id)}
                      onArchive={handleArchive}
                      onRestore={handleRestore}
                      showCleanupAction
                    />
                  ))}
                </div>
              )}

              <h3 style={{ marginTop: '1.75rem' }}>
                Held for Manual Review (Never Auto-Expired)
              </h3>
              <p>
                These notices have missing expiry timestamps, missing source conditions, ambiguous timezones, overdue review clocks, stale verification dates, or unavailable sources.
              </p>
              {filteredHold.length === 0 ? (
                <p style={{ color: 'var(--enec-muted)' }}>No held notices match the current filters.</p>
              ) : (
                <div className="enec-card-list">
                  {filteredHold.map((item) => (
                    <NoticeCard
                      key={`hold-${item.id}`}
                      item={item}
                      isArchived={archivedSet.has(item.id)}
                      onArchive={handleArchive}
                      onRestore={handleRestore}
                      showCleanupAction
                    />
                  ))}
                </div>
              )}
            </section>

            <section
              role="tabpanel"
              id="panel-history"
              aria-labelledby="tab-history"
              hidden={activeTab !== 'history'}
            >
              <h2>Full History &amp; Revision Trail</h2>
              <p>
                Complete immutable snapshot of current, expired, withdrawn, superseded, unverified, and locally archived notices. Both IST and UTC timestamps are shown to make boundary audits transparent.
              </p>
              {filteredHistory.length === 0 ? (
                <EmptyState
                  title="No notices in history match your filters"
                  message="Adjust your search term or reset filters to see all preserved records."
                  actionLabel="Clear filters"
                  onAction={clearFilters}
                />
              ) : (
                <div className="enec-card-list">
                  {filteredHistory.map((item) => (
                    <NoticeCard
                      key={`history-${item.id}`}
                      item={item}
                      isArchived={archivedSet.has(item.id)}
                      onArchive={handleArchive}
                      onRestore={handleRestore}
                      showCleanupAction
                    />
                  ))}
                </div>
              )}
            </section>

            <section
              role="tabpanel"
              id="panel-stage"
              aria-labelledby="tab-stage"
              hidden={activeTab !== 'stage'}
            >
              <h2>Stage Local Maintainer Update</h2>
              <p>
                Record a local-only revision, withdrawal, supersession link, or manual review check. Updates stay in this browser session only and are <strong>not published</strong> to any government server. Personal data (phones, emails, Aadhaar/PAN, reference codes, OTPs) is automatically redacted before saving.
              </p>

              <form className="enec-form" onSubmit={handleDraftSubmit} noValidate>
                <div className="enec-field">
                  <label htmlFor="stage-notice-id">Notice to update</label>
                  <select
                    id="stage-notice-id"
                    value={draft.noticeId}
                    onChange={(e) => setDraft((prev) => ({ ...prev, noticeId: e.target.value }))}
                    aria-invalid={Boolean(draftErrors.noticeId)}
                    aria-describedby={draftErrors.noticeId ? 'stage-notice-id-err' : undefined}
                  >
                    {effectiveNotices.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title} ({n.id})
                      </option>
                    ))}
                  </select>
                  {draftErrors.noticeId && (
                    <p id="stage-notice-id-err" className="enec-field-error">{draftErrors.noticeId}</p>
                  )}
                </div>

                <div className="enec-field">
                  <label htmlFor="stage-action">Action</label>
                  <select
                    id="stage-action"
                    value={draft.action}
                    onChange={(e) => setDraft((prev) => ({ ...prev, action: e.target.value }))}
                  >
                    <option value="review_confirm">Confirm manual review (keep history)</option>
                    <option value="revision">Record revision / updated expiry</option>
                    <option value="withdraw">Mark withdrawn by authority</option>
                    <option value="supersede">Mark superseded by newer notice</option>
                  </select>
                </div>

                {(draft.action === 'revision' || draft.action === 'withdraw' || draft.action === 'supersede') && (
                  <div className="enec-field">
                    <label htmlFor="stage-source-condition">
                      Official source condition {draft.action === 'withdraw' ? '(required)' : '(required if setting expiry)'}
                    </label>
                    <input
                      id="stage-source-condition"
                      type="text"
                      value={draft.sourceCondition}
                      onChange={(e) => setDraft((prev) => ({ ...prev, sourceCondition: e.target.value }))}
                      placeholder="Example: Withdrawn per updated official bulletin"
                      aria-invalid={Boolean(draftErrors.sourceCondition)}
                      aria-describedby={draftErrors.sourceCondition ? 'stage-cond-err' : undefined}
                    />
                    {draftErrors.sourceCondition && (
                      <p id="stage-cond-err" className="enec-field-error">{draftErrors.sourceCondition}</p>
                    )}
                  </div>
                )}

                {draft.action === 'revision' && (
                  <div className="enec-field">
                    <label htmlFor="stage-expiry">Revised expiry time (ISO-8601 with timezone offset)</label>
                    <input
                      id="stage-expiry"
                      type="text"
                      value={draft.expiryTime}
                      onChange={(e) => setDraft((prev) => ({ ...prev, expiryTime: e.target.value }))}
                      placeholder="2026-12-31T23:59:59+05:30"
                      aria-invalid={Boolean(draftErrors.expiryTime)}
                      aria-describedby={draftErrors.expiryTime ? 'stage-expiry-err' : undefined}
                    />
                    {draftErrors.expiryTime && (
                      <p id="stage-expiry-err" className="enec-field-error">{draftErrors.expiryTime}</p>
                    )}
                  </div>
                )}

                {draft.action === 'supersede' && (
                  <div className="enec-field">
                    <label htmlFor="stage-superseded-by">Replacing notice ID (required)</label>
                    <input
                      id="stage-superseded-by"
                      type="text"
                      value={draft.supersededById}
                      onChange={(e) => setDraft((prev) => ({ ...prev, supersededById: e.target.value }))}
                      placeholder="demo-sachet-flood-2026-v2"
                      aria-invalid={Boolean(draftErrors.supersededById)}
                      aria-describedby={draftErrors.supersededById ? 'stage-sup-err' : undefined}
                    />
                    {draftErrors.supersededById && (
                      <p id="stage-sup-err" className="enec-field-error">{draftErrors.supersededById}</p>
                    )}
                  </div>
                )}

                <div className="enec-field">
                  <label htmlFor="stage-source-url">Official source URL (optional, http/https only)</label>
                  <input
                    id="stage-source-url"
                    type="url"
                    value={draft.sourceUrl}
                    onChange={(e) => setDraft((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                    placeholder="https://sachet.ndma.gov.in/"
                    aria-invalid={Boolean(draftErrors.sourceUrl)}
                    aria-describedby={draftErrors.sourceUrl ? 'stage-url-err' : undefined}
                  />
                  {draftErrors.sourceUrl && (
                    <p id="stage-url-err" className="enec-field-error">{draftErrors.sourceUrl}</p>
                  )}
                </div>

                <div className="enec-field">
                  <label htmlFor="stage-note">Plain-language verification note (required, no personal data)</label>
                  <textarea
                    id="stage-note"
                    rows={3}
                    value={draft.note}
                    onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                    placeholder="Summarize what the official bulletin states and why the status changed."
                    aria-invalid={Boolean(draftErrors.note)}
                    aria-describedby={draftErrors.note ? 'stage-note-err' : undefined}
                  />
                  {draftErrors.note && (
                    <p id="stage-note-err" className="enec-field-error">{draftErrors.note}</p>
                  )}
                  {noteRedaction.changed && (
                    <p className="enec-callout enec-callout--warning" style={{ margin: '0.35rem 0 0' }} role="status">
                      <strong>Privacy redaction preview:</strong> Sensitive details will be masked before saving: {noteRedaction.redacted}
                    </p>
                  )}
                </div>

                <div className="enec-actions">
                  <button type="submit" className="enec-btn enec-btn--primary">
                    Save local staging update
                  </button>
                </div>
              </form>

              {cleanupState.localUpdates.length > 0 && (
                <section style={{ marginTop: '1.25rem' }} aria-label="Local audit trail">
                  <h3>Local Staging Audit Trail</h3>
                  <ul>
                    {cleanupState.localUpdates.map((entry) => (
                      <li key={entry.id}>
                        <strong>{entry.action}</strong> on <code>{entry.noticeId}</code> ({entry.checksum}) —{' '}
                        {entry.note} <em>[{entry.submissionState}]</em>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </section>

            <section
              role="tabpanel"
              id="panel-sources"
              aria-labelledby="tab-sources"
              hidden={activeTab !== 'sources'}
            >
              <h2>Official Sources, Ownership &amp; Limitations</h2>
              <p>
                Official links below serve as authoritative upstream references. This workspace does not ingest live feeds automatically, does not publish alerts on behalf of any agency, and never invents emergency contact details or timelines.
              </p>

              <div className="enec-table-wrap">
                <table className="enec-table">
                  <caption>Authoritative public emergency notice sources</caption>
                  <thead>
                    <tr>
                      <th scope="col">Source</th>
                      <th scope="col">Owner</th>
                      <th scope="col">Jurisdiction</th>
                      <th scope="col">Last verified</th>
                      <th scope="col">Availability</th>
                      <th scope="col">Official URL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sources.map((src) => {
                      const safeUrl = safeOfficialSourceUrl(src.url);
                      return (
                        <tr key={src.id}>
                          <td>{src.name}</td>
                          <td>{src.owner}</td>
                          <td>{src.jurisdiction}</td>
                          <td>{src.lastVerifiedDate}</td>
                          <td>
                            <span
                              className={`enec-badge ${
                                src.availability === 'available'
                                  ? 'enec-badge--current'
                                  : 'enec-badge--unverified'
                              }`}
                            >
                              {src.availability}
                            </span>
                          </td>
                          <td>
                            {safeUrl ? (
                              <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                                {safeUrl}
                              </a>
                            ) : (
                              'Invalid URL'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <h3 style={{ marginTop: '1.5rem' }}>Low-Bandwidth Plain-Text Cleanup Brief</h3>
              <div className="enec-actions" style={{ marginBottom: '0.5rem' }}>
                <button type="button" className="enec-btn" onClick={handleCopyBrief}>
                  {briefCopied ? 'Copied brief' : 'Copy plain-text brief'}
                </button>
              </div>
              <pre className="enec-brief-pre">{exportBrief}</pre>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
