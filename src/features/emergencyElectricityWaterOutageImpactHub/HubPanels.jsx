/**
 * @file HubPanels.jsx
 * @description Accessible, plain-language UI panels for the Emergency
 * Electricity & Water Outage Impact Reporting Hub (#8041).
 */

import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DISRUPTION_CATEGORIES,
  GLOSSARY_ITEMS,
  IMPACT_SCOPES,
  JURISDICTIONS,
  NOTICE_TYPES,
  SAFETY_GUIDANCE,
  UTILITY_FILTERS,
} from './catalog.js';
import { buildOfflineSummaryText } from './engine.js';
import { detectSensitiveContent, redactSensitiveText, safeExternalUrl, validateImpactReport } from './privacy.js';

function formatShortTime(iso) {
  if (!iso) return 'Not available';
  const ts = new Date(iso);
  if (!Number.isFinite(ts.getTime())) return 'Invalid timestamp';
  return `${ts.toISOString().replace('T', ' ').slice(0, 16)} UTC`;
}

function NoticeCard({ notice, lowBandwidthMode = false }) {
  const isConfirmed = notice.verificationStatus === 'confirmed';
  const safeUrl = safeExternalUrl(notice.safeSourceUrl || notice.sourceUrl);
  const typeLabel =
    NOTICE_TYPES.find((item) => item.id === notice.noticeType)?.label || notice.noticeType;

  return (
    <article
      className={`ewoh-card ${isConfirmed ? 'ewoh-card--confirmed' : 'ewoh-card--unverified'}${notice.isDuplicate ? ' ewoh-card--duplicate' : ''}`}
      data-notice-id={notice.id}
    >
      <div className="ewoh-badge-row">
        <span className={`ewoh-badge ${notice.utility === 'electricity' ? 'ewoh-badge--elec' : 'ewoh-badge--water'}`}>
          {notice.utility === 'electricity' ? 'Electricity' : 'Water Supply'}
        </span>
        <span className={`ewoh-badge ${isConfirmed ? 'ewoh-badge--confirmed' : 'ewoh-badge--warning'}`}>
          {isConfirmed ? 'Confirmed estimate' : 'Unverified observation'}
        </span>
        <span className="ewoh-badge ewoh-badge--neutral">{typeLabel}</span>
        {notice.freshness?.isStale && (
          <span className="ewoh-badge ewoh-badge--danger">Stale snapshot</span>
        )}
        {notice.hasEtaConflict && (
          <span className="ewoh-badge ewoh-badge--danger">Conflicting ETA</span>
        )}
        {notice.isDuplicate && (
          <span className="ewoh-badge ewoh-badge--muted">Possible duplicate</span>
        )}
      </div>

      <h4 className="ewoh-card-title">{notice.title}</h4>
      <p className="ewoh-meta">
        <strong>{notice.locality}</strong> · {notice.jurisdiction}
        {notice.referenceCode ? ` · Ref: ${notice.referenceCode}` : ''}
      </p>

      {!lowBandwidthMode && <p className="ewoh-body">{notice.summary}</p>}

      <dl className="ewoh-fact-grid">
        <div>
          <dt>Issued / observed</dt>
          <dd>{formatShortTime(notice.issuedAt)}</dd>
        </div>
        <div>
          <dt>Last updated</dt>
          <dd>{formatShortTime(notice.updatedAt)}</dd>
        </div>
        <div>
          <dt>Estimated restoration</dt>
          <dd>{notice.etaLabel || 'No confirmed ETA published'}</dd>
        </div>
        <div>
          <dt>Source verification</dt>
          <dd>
            {safeUrl ? (
              <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="ewoh-link">
                {safeUrl}
              </a>
            ) : (
              'Unavailable'
            )}{' '}
            (verified {notice.lastVerifiedDate || 'unknown'})
          </dd>
        </div>
      </dl>

      {notice.isDuplicate && (
        <p className="ewoh-inline-note">
          Grouped with record <strong>{notice.duplicateOfId}</strong>: {notice.duplicateReason}.
        </p>
      )}
    </article>
  );
}

export function OutageUpdatesPanel({
  asyncStatus,
  asyncError,
  retryCount,
  onRetry,
  filters,
  onFilterChange,
  onResetFilters,
  localityOptions,
  hubView,
  lowBandwidthMode,
  showDuplicates,
  onToggleDuplicates,
}) {
  const confirmedList = showDuplicates
    ? hubView.confirmedNotices
    : hubView.confirmedNotices.filter((item) => !item.isDuplicate);
  const unverifiedList = showDuplicates
    ? hubView.unverifiedObservations
    : hubView.unverifiedObservations.filter((item) => !item.isDuplicate);

  return (
    <section
      id="ewoh-panel-notices"
      role="tabpanel"
      aria-labelledby="ewoh-tab-notices"
      className="ewoh-panel"
    >
      <h2 className="ewoh-section-title">Outage Notices &amp; Restoration Updates</h2>
      <p className="ewoh-lead">
        Filter by jurisdiction, locality, utility, or notice type. Confirmed official estimates are
        always separated from unverified resident observations.
      </p>

      <div className="ewoh-filters" role="search" aria-label="Filter outage notices">
        <div className="ewoh-filter-grid">
          <div className="ewoh-field">
            <label htmlFor="ewoh-jurisdiction">Jurisdiction</label>
            <select
              id="ewoh-jurisdiction"
              value={filters.jurisdictionId}
              onChange={(event) => onFilterChange('jurisdictionId', event.target.value)}
            >
              <option value="ALL">All indexed jurisdictions</option>
              {JURISDICTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ewoh-field">
            <label htmlFor="ewoh-locality">Locality / ward</label>
            <select
              id="ewoh-locality"
              value={filters.locality}
              onChange={(event) => onFilterChange('locality', event.target.value)}
            >
              <option value="ALL">All localities</option>
              {localityOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="ewoh-field">
            <label htmlFor="ewoh-utility">Utility</label>
            <select
              id="ewoh-utility"
              value={filters.utility}
              onChange={(event) => onFilterChange('utility', event.target.value)}
            >
              {UTILITY_FILTERS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ewoh-field">
            <label htmlFor="ewoh-notice-type">Notice type</label>
            <select
              id="ewoh-notice-type"
              value={filters.noticeType}
              onChange={(event) => onFilterChange('noticeType', event.target.value)}
            >
              {NOTICE_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ewoh-field ewoh-field--wide">
            <label htmlFor="ewoh-search">Keyword or reference code</label>
            <input
              id="ewoh-search"
              type="search"
              value={filters.search}
              placeholder="Example: tanker, Rohini, DL-PWR-2026-410"
              onChange={(event) => onFilterChange('search', event.target.value)}
            />
          </div>
        </div>

        <div className="ewoh-toolbar-row">
          <label className="ewoh-check-label">
            <input
              type="checkbox"
              checked={showDuplicates}
              onChange={(event) => onToggleDuplicates(event.target.checked)}
            />
            Show grouped duplicate records ({hubView.duplicateGroups.length} group
            {hubView.duplicateGroups.length === 1 ? '' : 's'})
          </label>
          <button type="button" className="ewoh-btn ewoh-btn--secondary" onClick={onResetFilters}>
            Reset filters
          </button>
        </div>
      </div>

      {hubView.feedHealth.hasMissingOrUnavailableFeeds && (
        <div className="ewoh-callout ewoh-callout--danger" role="status">
          <strong>Unavailable or missing data feed:</strong>{' '}
          {hubView.feedHealth.unavailableFeeds.map((f) => f.label).join(', ')}. Do not assume
          normal supply or invented restoration times — check the official source URL in the
          Channels tab or call 112 for hazards.
        </div>
      )}

      {(hubView.hasStaleNotices || hubView.feedHealth.hasStaleData) && (
        <div className="ewoh-callout ewoh-callout--warning" role="status">
          <strong>Stale data warning:</strong> One or more notices or source verification dates
          are older than the freshness threshold. Confirm restoration status directly with the
          responsible utility.
        </div>
      )}

      {hubView.etaConflicts.length > 0 && (
        <div className="ewoh-callout ewoh-callout--danger" role="alert">
          <strong>Conflicting restoration ETAs detected ({hubView.etaConflicts.length}):</strong>
          <ul className="ewoh-compact-list">
            {hubView.etaConflicts.map((conflict) => (
              <li key={conflict.conflictKey}>
                {conflict.summary} Reported values: <strong>{conflict.etaValues.join(' vs ')}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {asyncStatus === 'loading' && (
        <LoadingState
          title="Loading outage notices"
          message="Checking indexed electricity and water notices for your selected locality."
        />
      )}

      {asyncStatus === 'error' && (
        <ErrorState
          title="Unable to load live outage feed"
          message={
            asyncError ||
            'The notice source could not be reached. Use the verified utility helplines or offline summary below.'
          }
          errorCode="FEED_UNAVAILABLE"
          retryCount={retryCount}
          onRetry={onRetry}
        />
      )}

      {asyncStatus === 'empty' && (
        <EmptyState
          title="No outage notices available"
          message="No electricity or water notices are currently indexed for this feed."
          actionLabel="Reset filters"
          onAction={onResetFilters}
        />
      )}

      {asyncStatus === 'ready' && (
        <>
          {hubView.totalMatched === 0 ? (
            <EmptyState
              title="No matching outage notices"
              message="No sample notices match your current filters. A missing entry does not guarantee normal supply — verify directly with your utility or check Channels & Supply."
              actionLabel="Reset filters"
              onAction={onResetFilters}
            />
          ) : (
            <div className="ewoh-split-sections">
              <section aria-labelledby="ewoh-confirmed-heading" className="ewoh-subsection">
                <h3 id="ewoh-confirmed-heading" className="ewoh-subsection-title">
                  Confirmed Estimates &amp; Official Announcements ({confirmedList.length})
                </h3>
                <p className="ewoh-hint">
                  Linked to an official source record. Estimates remain subject to change during
                  field repair work.
                </p>
                {confirmedList.length === 0 ? (
                  <p className="ewoh-empty-inline">
                    No confirmed notices match the current filter.
                  </p>
                ) : (
                  <div className="ewoh-card-list">
                    {confirmedList.map((notice) => (
                      <NoticeCard
                        key={notice.id}
                        notice={notice}
                        lowBandwidthMode={lowBandwidthMode}
                      />
                    ))}
                  </div>
                )}
              </section>

              <section aria-labelledby="ewoh-unverified-heading" className="ewoh-subsection">
                <h3 id="ewoh-unverified-heading" className="ewoh-subsection-title">
                  Unverified Observations ({unverifiedList.length})
                </h3>
                <p className="ewoh-hint">
                  Informal or resident notes that have not been confirmed by the utility. Never
                  rely on unverified ETAs.
                </p>
                {unverifiedList.length === 0 ? (
                  <p className="ewoh-empty-inline">
                    No unverified observations match the current filter.
                  </p>
                ) : (
                  <div className="ewoh-card-list">
                    {unverifiedList.map((notice) => (
                      <NoticeCard
                        key={notice.id}
                        notice={notice}
                        lowBandwidthMode={lowBandwidthMode}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function ChannelsAndSupplyPanel({ hubView }) {
  return (
    <section
      id="ewoh-panel-channels"
      role="tabpanel"
      aria-labelledby="ewoh-tab-channels"
      className="ewoh-panel"
    >
      <h2 className="ewoh-section-title">Official Complaint Channels &amp; Feed Status</h2>
      <p className="ewoh-lead">
        Verified helplines and portals reused from repository service registries. Civic Help Setu
        does not dispatch crews or invent local contact numbers.
      </p>

      <div className="ewoh-two-col">
        <div className="ewoh-info-box">
          <h3>Electricity Safety ({SAFETY_GUIDANCE.electricity.emergencyNumber})</h3>
          <ul className="ewoh-compact-list">
            {SAFETY_GUIDANCE.electricity.safetyNotices.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <div className="ewoh-info-box">
          <h3>Water Supply Safety ({SAFETY_GUIDANCE.water.emergencyNumber})</h3>
          <ul className="ewoh-compact-list">
            {SAFETY_GUIDANCE.water.safetyNotices.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>

      <h3 className="ewoh-subsection-title">Utility Complaint &amp; Emergency Supply Channels</h3>
      <div className="ewoh-table-wrap">
        <table className="ewoh-table">
          <thead>
            <tr>
              <th>Utility &amp; Provider</th>
              <th>Jurisdiction</th>
              <th>Verified Helpline</th>
              <th>Official Source &amp; Portal</th>
              <th>Last Verified</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {hubView.relevantSources.map((src) => (
              <tr key={src.id}>
                <td>
                  <strong>{src.providerName}</strong>
                  <div className="ewoh-meta">{src.utility}</div>
                </td>
                <td>{src.jurisdiction}</td>
                <td>{src.helpline}</td>
                <td>
                  {src.safeSourceUrl ? (
                    <a
                      href={src.safeSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ewoh-link"
                    >
                      {src.safeSourceUrl}
                    </a>
                  ) : (
                    'Unavailable'
                  )}
                </td>
                <td>{src.lastVerifiedDate}</td>
                <td>
                  <span
                    className={`ewoh-badge ${
                      src.freshness?.isStale
                        ? 'ewoh-badge--danger'
                        : src.feedStatus === 'unavailable'
                          ? 'ewoh-badge--warning'
                          : 'ewoh-badge--confirmed'
                    }`}
                  >
                    {src.freshness?.isStale
                      ? 'Stale (>90d)'
                      : src.feedStatus === 'unavailable'
                        ? 'Feed unavailable'
                        : 'Verified'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="ewoh-subsection-title">Data Feed Availability</h3>
      <div className="ewoh-card-list">
        {hubView.relevantFeeds.length === 0 ? (
          <EmptyState
            title="No feeds configured for this filter"
            message="No structured feed is indexed for this jurisdiction and utility. Use the official utility portal or call 112 for hazards."
            compact
          />
        ) : (
          hubView.relevantFeeds.map((feed) => (
            <article key={feed.feedId} className="ewoh-info-box">
              <div className="ewoh-badge-row">
                <span
                  className={`ewoh-badge ${
                    feed.status === 'available'
                      ? 'ewoh-badge--confirmed'
                      : feed.status === 'stale'
                        ? 'ewoh-badge--warning'
                        : 'ewoh-badge--danger'
                  }`}
                >
                  {feed.status.replace('_', ' ')}
                </span>
                <span className="ewoh-meta">{feed.jurisdiction}</span>
              </div>
              <h4>{feed.label}</h4>
              <p className="ewoh-body">{feed.message}</p>
              <p className="ewoh-meta">
                Last fetched: {formatShortTime(feed.lastFetchedAt)} · Source verified:{' '}
                {feed.lastVerifiedDate} ·{' '}
                {safeExternalUrl(feed.sourceUrl) ? (
                  <a
                    href={safeExternalUrl(feed.sourceUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ewoh-link"
                  >
                    {safeExternalUrl(feed.sourceUrl)}
                  </a>
                ) : (
                  'Unavailable'
                )}
              </p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

const EMPTY_REPORT_DRAFT = {
  utility: 'electricity',
  jurisdictionId: 'IN-DL',
  locality: '',
  category: 'power_cut',
  impactScope: 'multiple_blocks',
  observedAt: '',
  summary: '',
};

export function ImpactReportPanel({ localReports, onAddReport, onDeleteReport }) {
  const [draft, setDraft] = useState(EMPTY_REPORT_DRAFT);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  const categories = DISRUPTION_CATEGORIES[draft.utility] || DISRUPTION_CATEGORIES.electricity;
  const liveSensitiveCheck = detectSensitiveContent(`${draft.locality}\n${draft.summary}`);

  const handleUtilityChange = (nextUtility) => {
    const nextCategories = DISRUPTION_CATEGORIES[nextUtility] || DISRUPTION_CATEGORIES.electricity;
    setDraft((prev) => ({
      ...prev,
      utility: nextUtility,
      category: nextCategories[0].id,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setFeedback('');
    const result = validateImpactReport(draft);
    if (!result.valid) {
      setErrors(result.errors);
      setFeedback('Fix the highlighted items before creating a local impact summary.');
      return;
    }
    setErrors({});
    onAddReport({
      id: `local-${Date.now()}`,
      utility: draft.utility,
      jurisdictionId: draft.jurisdictionId,
      locality: draft.locality.trim(),
      category: draft.category,
      impactScope: draft.impactScope,
      observedAt: draft.observedAt.trim(),
      summary: draft.summary.trim(),
      createdAt: new Date().toISOString(),
      verificationStatus: 'unverified',
      storageStatus: 'local_draft_only',
    });
    setDraft({
      ...EMPTY_REPORT_DRAFT,
      utility: draft.utility,
      jurisdictionId: draft.jurisdictionId,
      category: draft.category,
    });
    setFeedback(
      'Local unverified impact draft saved in this browser session (never transmitted to a server).'
    );
  };

  return (
    <section
      id="ewoh-panel-report"
      role="tabpanel"
      aria-labelledby="ewoh-tab-report"
      className="ewoh-panel"
    >
      <h2 className="ewoh-section-title">Structured Local Impact Report (Privacy-Safe)</h2>
      <div className="ewoh-callout ewoh-callout--warning">
        <strong>Do not enter personal, health, or household vulnerability details.</strong> Leave
        out medical conditions, oxygen/ventilator needs, disability status, pregnancy, infants,
        elderly living alone, income, caste, phone numbers, Aadhaar, PAN, email, UPI, meter IDs,
        and exact house/flat numbers. For urgent medical or safety emergencies, call{' '}
        <strong>112</strong> directly.
      </div>

      <form className="ewoh-form" onSubmit={handleSubmit} noValidate>
        <div className="ewoh-filter-grid">
          <div className="ewoh-field">
            <label htmlFor="ewoh-report-utility">Affected utility</label>
            <select
              id="ewoh-report-utility"
              value={draft.utility}
              onChange={(event) => handleUtilityChange(event.target.value)}
            >
              <option value="electricity">Electricity</option>
              <option value="water">Water Supply</option>
            </select>
          </div>

          <div className="ewoh-field">
            <label htmlFor="ewoh-report-jurisdiction">Jurisdiction</label>
            <select
              id="ewoh-report-jurisdiction"
              value={draft.jurisdictionId}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, jurisdictionId: event.target.value }))
              }
            >
              {JURISDICTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ewoh-field">
            <label htmlFor="ewoh-report-category">Disruption category</label>
            <select
              id="ewoh-report-category"
              value={draft.category}
              onChange={(event) => setDraft((prev) => ({ ...prev, category: event.target.value }))}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ewoh-field">
            <label htmlFor="ewoh-report-scope">Broad area affected</label>
            <select
              id="ewoh-report-scope"
              value={draft.impactScope}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, impactScope: event.target.value }))
              }
            >
              {IMPACT_SCOPES.map((scope) => (
                <option key={scope.id} value={scope.id}>
                  {scope.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ewoh-field">
            <label htmlFor="ewoh-report-locality">Broad ward / sector / corridor</label>
            <input
              id="ewoh-report-locality"
              type="text"
              value={draft.locality}
              aria-invalid={errors.locality ? 'true' : undefined}
              aria-describedby={errors.locality ? 'ewoh-report-locality-err' : undefined}
              placeholder="Example: Rohini Sector 7 main road"
              onChange={(event) => setDraft((prev) => ({ ...prev, locality: event.target.value }))}
            />
            {errors.locality && (
              <p id="ewoh-report-locality-err" className="ewoh-field-error" role="alert">
                {errors.locality}
              </p>
            )}
          </div>

          <div className="ewoh-field">
            <label htmlFor="ewoh-report-observed">Observed since (optional ISO / date)</label>
            <input
              id="ewoh-report-observed"
              type="text"
              value={draft.observedAt}
              aria-invalid={errors.observedAt ? 'true' : undefined}
              aria-describedby={errors.observedAt ? 'ewoh-report-observed-err' : undefined}
              placeholder="Example: 2026-12-30T08:30"
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, observedAt: event.target.value }))
              }
            />
            {errors.observedAt && (
              <p id="ewoh-report-observed-err" className="ewoh-field-error" role="alert">
                {errors.observedAt}
              </p>
            )}
          </div>
        </div>

        <div className="ewoh-field">
          <label htmlFor="ewoh-report-summary">Service symptom summary (no personal details)</label>
          <textarea
            id="ewoh-report-summary"
            rows={3}
            value={draft.summary}
            aria-invalid={errors.summary ? 'true' : undefined}
            aria-describedby={errors.summary ? 'ewoh-report-summary-err' : undefined}
            placeholder="Describe public service impact only, e.g. streetlights and feeder supply off across three blocks."
            onChange={(event) => setDraft((prev) => ({ ...prev, summary: event.target.value }))}
          />
          {errors.summary && (
            <p id="ewoh-report-summary-err" className="ewoh-field-error" role="alert">
              {errors.summary}
            </p>
          )}
        </div>

        {liveSensitiveCheck.hasSensitive && (
          <div className="ewoh-callout ewoh-callout--danger" role="alert">
            <strong>Sensitive content blocked:</strong> Detected{' '}
            {liveSensitiveCheck.allFindings.join(', ')}. Redacted preview:{' '}
            <code>{redactSensitiveText(draft.summary || draft.locality)}</code>
          </div>
        )}

        <div className="ewoh-actions">
          <button type="submit" className="ewoh-btn ewoh-btn--primary">
            Create local impact draft
          </button>
          <button
            type="button"
            className="ewoh-btn ewoh-btn--ghost"
            onClick={() => {
              setDraft(EMPTY_REPORT_DRAFT);
              setErrors({});
              setFeedback('');
            }}
          >
            Clear form
          </button>
        </div>

        {feedback && (
          <p className="ewoh-feedback" role="status" aria-live="polite">
            {feedback}
          </p>
        )}
      </form>

      <div className="ewoh-subsection">
        <h3 className="ewoh-subsection-title">Local Unverified Drafts ({localReports.length})</h3>
        <p className="ewoh-hint">
          Drafts remain strictly on this device and are never submitted to a utility or shared
          publicly.
        </p>
        {localReports.length === 0 ? (
          <p className="ewoh-empty-inline">No local impact drafts saved in this session.</p>
        ) : (
          <ul className="ewoh-draft-list">
            {localReports.map((item) => (
              <li key={item.id} className="ewoh-draft-item">
                <div className="ewoh-badge-row">
                  <span className="ewoh-badge ewoh-badge--warning">Local unverified draft</span>
                  <span className="ewoh-badge ewoh-badge--neutral">{item.utility}</span>
                </div>
                <p className="ewoh-body">
                  <strong>{item.locality}</strong> — {item.summary}
                </p>
                <div className="ewoh-actions">
                  <span className="ewoh-meta">Scope: {item.impactScope}</span>
                  <button
                    type="button"
                    className="ewoh-btn ewoh-btn--secondary"
                    onClick={() => onDeleteReport(item.id)}
                  >
                    Remove draft
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function OfflineSummaryPanel({
  jurisdictionLabel,
  utilityLabel,
  localityLabel,
  hubView,
  localReports,
}) {
  const [copyStatus, setCopyStatus] = useState('');
  const summaryText = buildOfflineSummaryText({
    jurisdictionLabel,
    utilityLabel,
    localityLabel,
    hubView,
    localReports,
  });

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setCopyStatus('Plain-text offline summary copied.');
      } else {
        setCopyStatus('Clipboard unavailable. Select and copy the text box below.');
      }
    } catch {
      setCopyStatus('Could not access clipboard. Select and copy manually.');
    }
  };

  const handleDownload = () => {
    if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'civic-outage-offline-summary.txt';
    link.click();
    URL.revokeObjectURL(url);
    setCopyStatus('Offline text summary downloaded.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <section
      id="ewoh-panel-offline"
      role="tabpanel"
      aria-labelledby="ewoh-tab-offline"
      className="ewoh-panel"
    >
      <h2 className="ewoh-section-title">Low-Bandwidth Offline Summary</h2>
      <p className="ewoh-lead">
        Save or print a lightweight plain-text snapshot containing confirmed estimates, conflicting
        ETAs, unavailable feeds, and verified complaint helplines for use during poor connectivity.
      </p>

      <div className="ewoh-actions">
        <button type="button" className="ewoh-btn ewoh-btn--primary" onClick={handleCopy}>
          Copy text summary
        </button>
        <button type="button" className="ewoh-btn ewoh-btn--secondary" onClick={handleDownload}>
          Download .txt summary
        </button>
        <button type="button" className="ewoh-btn ewoh-btn--secondary" onClick={handlePrint}>
          Print view
        </button>
      </div>

      {copyStatus && (
        <p className="ewoh-feedback" role="status" aria-live="polite">
          {copyStatus}
        </p>
      )}

      <pre className="ewoh-code-block" aria-label="Plain-text offline outage summary">
        {summaryText}
      </pre>
    </section>
  );
}

export function SourcesAndGlossaryPanel({ hubView }) {
  return (
    <section
      id="ewoh-panel-sources"
      role="tabpanel"
      aria-labelledby="ewoh-tab-sources"
      className="ewoh-panel"
    >
      <h2 className="ewoh-section-title">Source Ownership, Verification &amp; Glossary</h2>
      <p className="ewoh-lead">
        Authoritative links and ownership metadata used in this hub. Records older than 90 days
        are automatically flagged as stale.
      </p>

      <ul className="ewoh-source-list">
        {hubView.relevantSources.map((src) => (
          <li key={src.id} className="ewoh-info-box">
            <strong>{src.providerName}</strong> ({src.jurisdiction})
            <p className="ewoh-meta">
              Owner: {src.owner} · Last verified: {src.lastVerifiedDate} ·{' '}
              {src.freshness?.isStale ? 'Needs re-verification' : 'Within 90-day window'}
            </p>
            <p className="ewoh-body">{src.notes}</p>
            {src.safeSourceUrl && (
              <p className="ewoh-meta">
                Official URL:{' '}
                <a
                  href={src.safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ewoh-link"
                >
                  {src.safeSourceUrl}
                </a>
              </p>
            )}
          </li>
        ))}
      </ul>

      <h3 className="ewoh-subsection-title">Plain-Language Glossary</h3>
      <dl className="ewoh-glossary-grid">
        {GLOSSARY_ITEMS.map((item) => (
          <div key={item.term} className="ewoh-info-box">
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
