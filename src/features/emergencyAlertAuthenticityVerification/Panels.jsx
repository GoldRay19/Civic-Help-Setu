/**
 * @file Panels.jsx
 * @description Tab panels for the Emergency Public Alert Authenticity &
 * Misinformation Verification Centre (#8031): Alert Board, Correction &
 * Withdrawal History, Suspicious-Message Reporting, and Official Sources.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ALERT_LIFECYCLE_STATES,
  REPORT_FLAG_REASONS,
  SUBMISSION_CHANNELS,
  SOURCE_AVAILABILITY,
} from './schema.js';
import { safeOfficialSourceUrl } from './privacy.js';

const STATE_LABELS = Object.freeze({
  [ALERT_LIFECYCLE_STATES.ACTIVE]: 'Active',
  [ALERT_LIFECYCLE_STATES.EXPIRED]: 'Expired',
  [ALERT_LIFECYCLE_STATES.WITHDRAWN]: 'Withdrawn',
  [ALERT_LIFECYCLE_STATES.SUPERSEDED]: 'Superseded',
  [ALERT_LIFECYCLE_STATES.UNVERIFIED]: 'Unverified',
});

const FLAG_LABELS = Object.freeze({
  invalid_source_url: 'Invalid source URL',
  source_unavailable: 'Source unavailable',
  stale_verification: 'Stale verification',
  issue_time_ambiguous: 'Issue time missing/invalid',
  future_effective: 'Future issue time',
  missing_expiry_data: 'No expiry published',
  timezone_ambiguous: 'Missing timezone offset',
  missing_source_condition: 'No expiry condition',
  supersession_cycle: 'Supersession cycle',
  missing_superseding_notice: 'Missing replacement notice',
});

const REASON_LABELS = Object.fromEntries(
  REPORT_FLAG_REASONS.map((reason) => [reason.id, reason.label])
);

const CHANNEL_LABELS = Object.fromEntries(
  SUBMISSION_CHANNELS.map((channel) => [channel.id, channel.label])
);

function getBadgeTone(state) {
  if (state === ALERT_LIFECYCLE_STATES.ACTIVE) return 'eaa-badge--active';
  if (state === ALERT_LIFECYCLE_STATES.WITHDRAWN) return 'eaa-badge--withdrawn';
  if (state === ALERT_LIFECYCLE_STATES.EXPIRED || state === ALERT_LIFECYCLE_STATES.SUPERSEDED) {
    return 'eaa-badge--expired';
  }
  return 'eaa-badge--unverified';
}

export function AlertBoardPanel({ datasetEval }) {
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');

  const jurisdictions = useMemo(() => {
    const map = new Map();
    for (const alert of datasetEval.alerts) {
      if (alert.jurisdictionCode && !map.has(alert.jurisdictionCode)) {
        map.set(alert.jurisdictionCode, `${alert.jurisdictionCode} — ${alert.jurisdiction}`);
      }
    }
    return Array.from(map.entries());
  }, [datasetEval.alerts]);

  const filteredAlerts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return datasetEval.alerts.filter((alert) => {
      if (stateFilter !== 'all' && alert.lifecycleState !== stateFilter) return false;
      if (jurisdictionFilter !== 'all' && alert.jurisdictionCode !== jurisdictionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        alert.title.toLowerCase().includes(q) ||
        alert.summary.toLowerCase().includes(q) ||
        alert.issuingAuthority.toLowerCase().includes(q) ||
        alert.jurisdiction.toLowerCase().includes(q) ||
        alert.hazardType.toLowerCase().includes(q)
      );
    });
  }, [datasetEval.alerts, search, stateFilter, jurisdictionFilter]);

  return (
    <div>
      <h2>Official Alert Reference Board</h2>
      <p className="eaa-panel-lead">
        Compare circulating claims against records storing issuing authority, official source URL,
        timezone-qualified issue time, jurisdiction, expiry/revision state, duplicate links, and
        authority conflicts. Sample entries are labeled <strong>Illustrative demo</strong>.
      </p>

      {datasetEval.conflicts.length > 0 && (
        <div className="eaa-banner eaa-banner--warn" role="status">
          <p className="eaa-banner-title">
            Conflicting official statements detected ({datasetEval.conflicts.length})
          </p>
          {datasetEval.conflicts.map((conflict) => (
            <p key={conflict.id} className="eaa-banner-body">
              <strong>{conflict.hazardType} ({conflict.jurisdictionLabel}):</strong>{' '}
              {conflict.resolutionNote}
            </p>
          ))}
        </div>
      )}

      {datasetEval.duplicateGroups.length > 0 && (
        <div className="eaa-banner eaa-banner--info" role="status">
          <p className="eaa-banner-title">
            Duplicate alerts flagged ({datasetEval.duplicateGroups.length}{' '}
            {datasetEval.duplicateGroups.length === 1 ? 'group' : 'groups'})
          </p>
          <p className="eaa-banner-body">
            Mirrored records are kept visible with duplicate badges instead of being silently
            deleted, while genuine revision pairs remain linked as superseding versions.
          </p>
        </div>
      )}

      <div className="eaa-form-grid">
        <div className="eaa-field">
          <label htmlFor="eaa-board-search">Search alerts</label>
          <input
            id="eaa-board-search"
            type="search"
            className="eaa-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Hazard, authority, district, or keyword"
          />
        </div>

        <div className="eaa-field">
          <label htmlFor="eaa-board-state">Status filter</label>
          <select
            id="eaa-board-state"
            className="eaa-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {Object.entries(STATE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="eaa-field">
          <label htmlFor="eaa-board-jur">Jurisdiction filter</label>
          <select
            id="eaa-board-jur"
            className="eaa-select"
            value={jurisdictionFilter}
            onChange={(e) => setJurisdictionFilter(e.target.value)}
          >
            <option value="all">All jurisdictions</option>
            {jurisdictions.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredAlerts.length === 0 ? (
        <EmptyState
          title="No alerts match these filters"
          message="Try clearing your search term or selecting a different status or jurisdiction."
          actionLabel="Clear filters"
          onAction={() => {
            setSearch('');
            setStateFilter('all');
            setJurisdictionFilter('all');
          }}
        />
      ) : (
        <div className="eaa-cards">
          {filteredAlerts.map((alert) => {
            const safeUrl = safeOfficialSourceUrl(alert.safeSourceUrl || alert.sourceUrl);
            return (
              <article
                key={alert.id}
                className="eaa-card"
                aria-labelledby={`eaa-alert-${alert.id}`}
              >
                <div className="eaa-badges">
                  <span className={`eaa-badge ${getBadgeTone(alert.lifecycleState)}`}>
                    {STATE_LABELS[alert.lifecycleState] || alert.lifecycleState}
                  </span>
                  <span className="eaa-badge eaa-badge--demo">
                    {alert.dataKind === 'illustrative_demo'
                      ? 'Illustrative demo'
                      : 'Official reference'}
                  </span>
                  <span className="eaa-badge">Rev v{alert.revisionNumber}</span>
                  {alert.duplicateOfIds.length > 0 && (
                    <span className="eaa-badge eaa-badge--warn">
                      Duplicate match ({alert.duplicateOfIds.length})
                    </span>
                  )}
                  {alert.conflictIds.length > 0 && (
                    <span className="eaa-badge eaa-badge--danger">Conflicting authority</span>
                  )}
                  {alert.isStale && (
                    <span className="eaa-badge eaa-badge--warn">Stale verification</span>
                  )}
                  {alert.sourceUnavailable && (
                    <span className="eaa-badge eaa-badge--danger">Source unavailable</span>
                  )}
                </div>

                <h3 id={`eaa-alert-${alert.id}`}>{alert.title}</h3>
                <p>{alert.summary}</p>

                <dl className="eaa-meta-list">
                  <div>
                    <dt>Issuing authority</dt>
                    <dd>
                      {alert.issuingAuthority} ({alert.authorityTier})
                    </dd>
                  </div>
                  <div>
                    <dt>Jurisdiction</dt>
                    <dd>{alert.jurisdiction}</dd>
                  </div>
                  <div>
                    <dt>Issue time</dt>
                    <dd>
                      {alert.issueTimeFormatted?.valid
                        ? `${alert.issueTimeFormatted.ist} (${alert.issueTimeFormatted.utc})`
                        : alert.issueTimeFormatted?.raw || 'Not published'}
                    </dd>
                  </div>
                  <div>
                    <dt>Expiry / validity</dt>
                    <dd>
                      {alert.expiryTimeFormatted
                        ? alert.expiryTimeFormatted.valid
                          ? `${alert.expiryTimeFormatted.ist} (${alert.expiryTimeFormatted.utc})`
                          : `${alert.expiryTimeFormatted.raw} — missing timezone`
                        : 'No expiry timestamp published'}
                    </dd>
                  </div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>
                      {alert.sourceLastVerifiedDate}
                      {Number.isFinite(alert.ageDays) ? ` (${alert.ageDays}d ago)` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>Official source</dt>
                    <dd>
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          {safeUrl}
                        </a>
                      ) : (
                        'Invalid or missing source URL'
                      )}
                    </dd>
                  </div>
                </dl>

                {alert.flags.length > 0 && (
                  <p className="eaa-help" style={{ marginTop: '0.55rem' }}>
                    <strong>Safety flags:</strong>{' '}
                    {alert.flags.map((flag) => FLAG_LABELS[flag] || flag).join(' · ')}
                  </p>
                )}

                {alert.autoExpiryBlocked && (
                  <p className="eaa-help">
                    Auto-expiry blocked: alert is held as unverified pending explicit official
                    expiry clause and timezone verification.
                  </p>
                )}

                {alert.supersededById && (
                  <p className="eaa-help">
                    Replaced by revision: <code>{alert.supersededById}</code>
                  </p>
                )}

                {alert.withdrawnAt && (
                  <p className="eaa-help">
                    Withdrawn: {alert.withdrawnAtFormatted?.ist || alert.withdrawnAt} —{' '}
                    {alert.withdrawalReason}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function HistoryPanel({ datasetEval }) {
  const historyAlerts = useMemo(
    () =>
      datasetEval.alerts.filter(
        (alert) =>
          (alert.revisions && alert.revisions.length > 1) ||
          alert.lifecycleState === ALERT_LIFECYCLE_STATES.WITHDRAWN ||
          alert.lifecycleState === ALERT_LIFECYCLE_STATES.SUPERSEDED ||
          alert.lifecycleState === ALERT_LIFECYCLE_STATES.EXPIRED ||
          alert.supersedesId ||
          alert.supersededById ||
          alert.conflictIds.length > 0
      ),
    [datasetEval.alerts]
  );

  return (
    <div>
      <h2>Correction, Revision & Withdrawal History</h2>
      <p className="eaa-panel-lead">
        Withdrawn, revised, superseded, expired, and conflicting records stay visible here so old
        forwards can still be checked against their full audit trail.
      </p>

      {historyAlerts.length === 0 ? (
        <EmptyState
          title="No revision or withdrawal entries"
          message="There are no revised, superseded, withdrawn, or expired alerts at this reference time."
        />
      ) : (
        <div className="eaa-cards">
          {historyAlerts.map((alert) => {
            const safeUrl = safeOfficialSourceUrl(alert.safeSourceUrl || alert.sourceUrl);
            return (
              <article key={alert.id} className="eaa-card">
                <div className="eaa-badges">
                  <span className={`eaa-badge ${getBadgeTone(alert.lifecycleState)}`}>
                    {STATE_LABELS[alert.lifecycleState] || alert.lifecycleState}
                  </span>
                  <span className="eaa-badge eaa-badge--demo">
                    {alert.dataKind === 'illustrative_demo'
                      ? 'Illustrative demo'
                      : 'Official reference'}
                  </span>
                  <span className="eaa-badge">Current record v{alert.revisionNumber}</span>
                  {alert.supersedesId && (
                    <span className="eaa-badge">Supersedes {alert.supersedesId}</span>
                  )}
                  {alert.supersededById && (
                    <span className="eaa-badge eaa-badge--warn">
                      Replaced by {alert.supersededById}
                    </span>
                  )}
                </div>

                <h3>{alert.title}</h3>
                <p>
                  {alert.issuingAuthority} · {alert.jurisdiction} · Last verified{' '}
                  {alert.sourceLastVerifiedDate}
                </p>

                {safeUrl && (
                  <p className="eaa-help">
                    Official source:{' '}
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                      {safeUrl}
                    </a>
                  </p>
                )}

                <ol className="eaa-revision-list">
                  {(alert.revisions || []).map((rev) => (
                    <li key={`${alert.id}-v${rev.version}`}>
                      <strong>
                        v{rev.version} ({rev.type || 'update'})
                      </strong>{' '}
                      — {rev.timestamp}: {rev.note}
                    </li>
                  ))}
                </ol>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ReportPanel({
  reports,
  referenceDate,
  prefill,
  onSubmitReport,
  onResetReports,
  storageNotice,
}) {
  const [summary, setSummary] = useState(prefill?.summary || '');
  const [claimedAuthority, setClaimedAuthority] = useState(prefill?.claimedAuthority || '');
  const [jurisdiction, setJurisdiction] = useState(prefill?.jurisdiction || '');
  const [suspiciousUrl, setSuspiciousUrl] = useState(prefill?.suspiciousUrl || '');
  const [channel, setChannel] = useState(prefill?.channel || 'whatsapp_forward');
  const [observedDate, setObservedDate] = useState(referenceDate || '2026-12-30');
  const [reasons, setReasons] = useState(
    prefill?.reasons?.length ? prefill.reasons : ['forged_link']
  );
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);

  const toggleReason = (reasonId) => {
    setReasons((prev) =>
      prev.includes(reasonId) ? prev.filter((id) => id !== reasonId) : [...prev, reasonId]
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const outcome = onSubmitReport({
      summary,
      claimedAuthority,
      jurisdiction,
      suspiciousUrl,
      channel,
      observedDate,
      reasons,
    });

    if (!outcome.ok) {
      setErrors(outcome.errors || {});
      setFeedback(null);
      return;
    }

    setErrors({});
    setFeedback({
      duplicateDetected: outcome.duplicateDetected,
      duplicateOfId: outcome.duplicateOfId,
      duplicateMatchKind: outcome.duplicateMatchKind,
      redactionApplied: outcome.redactionApplied,
      redactionCount: outcome.redactionCount,
      reportId: outcome.report.id,
    });
    setSummary('');
    setSuspiciousUrl('');
  };

  return (
    <div>
      <h2>Report a Suspicious Emergency Message (Local Only)</h2>
      <p className="eaa-panel-lead">
        Log circulating rumours, lookalike links, or outdated alerts in this browser only. Reports
        are <strong>NOT published publicly</strong> and are <strong>NOT sent to government
        agencies</strong>. Phone numbers, emails, Aadhaar/PAN, OTPs, and reference IDs are
        automatically redacted before saving.
      </p>

      {storageNotice && (
        <div className="eaa-banner eaa-banner--info" role="status">
          <p className="eaa-banner-body">{storageNotice}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="eaa-field">
          <label htmlFor="eaa-rpt-summary">
            Message description (do not paste personal details) *
          </label>
          <textarea
            id="eaa-rpt-summary"
            className="eaa-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Summarize what the message claims, its wording, and any misleading dates or places."
            aria-invalid={Boolean(errors.summary)}
            aria-describedby={errors.summary ? 'eaa-rpt-summary-err' : 'eaa-rpt-summary-help'}
          />
          <small id="eaa-rpt-summary-help">
            Do not include names, phone numbers, addresses, account numbers, or private screenshots.
          </small>
          {errors.summary && (
            <p id="eaa-rpt-summary-err" className="eaa-error-text" role="alert">
              {errors.summary}
            </p>
          )}
        </div>

        <div className="eaa-form-grid">
          <div className="eaa-field">
            <label htmlFor="eaa-rpt-authority">Claimed issuing authority</label>
            <input
              id="eaa-rpt-authority"
              type="text"
              className="eaa-input"
              value={claimedAuthority}
              onChange={(e) => setClaimedAuthority(e.target.value)}
              placeholder="e.g., SACHET / NDMA, IMD, District office"
            />
          </div>

          <div className="eaa-field">
            <label htmlFor="eaa-rpt-jurisdiction">Affected jurisdiction *</label>
            <input
              id="eaa-rpt-jurisdiction"
              type="text"
              className="eaa-input"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              placeholder="e.g., Odisha, Assam — Kamrup, India"
              aria-invalid={Boolean(errors.jurisdiction)}
              aria-describedby={errors.jurisdiction ? 'eaa-rpt-jur-err' : undefined}
            />
            {errors.jurisdiction && (
              <p id="eaa-rpt-jur-err" className="eaa-error-text" role="alert">
                {errors.jurisdiction}
              </p>
            )}
          </div>

          <div className="eaa-field">
            <label htmlFor="eaa-rpt-channel">Channel received *</label>
            <select
              id="eaa-rpt-channel"
              className="eaa-select"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
            >
              {SUBMISSION_CHANNELS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eaa-field">
            <label htmlFor="eaa-rpt-date">Observed date (YYYY-MM-DD) *</label>
            <input
              id="eaa-rpt-date"
              type="text"
              className="eaa-input"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
              placeholder="2026-12-30"
              aria-invalid={Boolean(errors.observedDate)}
              aria-describedby={errors.observedDate ? 'eaa-rpt-date-err' : undefined}
            />
            {errors.observedDate && (
              <p id="eaa-rpt-date-err" className="eaa-error-text" role="alert">
                {errors.observedDate}
              </p>
            )}
          </div>
        </div>

        <div className="eaa-field">
          <label htmlFor="eaa-rpt-url">Suspicious link (stored defanged, never clickable)</label>
          <input
            id="eaa-rpt-url"
            type="text"
            className="eaa-input"
            value={suspiciousUrl}
            onChange={(e) => setSuspiciousUrl(e.target.value)}
            placeholder="Paste URL for defanged inspection only"
          />
        </div>

        <fieldset className="eaa-fieldset">
          <legend>Why does this look suspicious? *</legend>
          <div className="eaa-reasons-grid">
            {REPORT_FLAG_REASONS.map((reason) => (
              <label key={reason.id} className="eaa-checkbox-row" style={{ margin: 0 }}>
                <input
                  type="checkbox"
                  checked={reasons.includes(reason.id)}
                  onChange={() => toggleReason(reason.id)}
                />
                <span>{reason.label}</span>
              </label>
            ))}
          </div>
          {errors.reasons && (
            <p className="eaa-error-text" role="alert">
              {errors.reasons}
            </p>
          )}
        </fieldset>

        <div className="eaa-actions">
          <button type="submit" className="eaa-btn eaa-btn--primary">
            Save redacted local report
          </button>
          <button type="button" className="eaa-btn eaa-btn--danger" onClick={onResetReports}>
            Clear local reports
          </button>
        </div>
      </form>

      {feedback && (
        <div
          className={`eaa-banner ${feedback.duplicateDetected ? 'eaa-banner--warn' : 'eaa-banner--ok'}`}
          role="status"
          aria-live="polite"
          style={{ marginTop: '1rem' }}
        >
          <p className="eaa-banner-title">
            Saved locally as {feedback.reportId} (NOT_PUBLISHED_LOCAL_ONLY)
          </p>
          <p className="eaa-banner-body">
            {feedback.duplicateDetected
              ? `Duplicate detected (${feedback.duplicateMatchKind?.replace(/_/g, ' ')}) matching ${feedback.duplicateOfId}. Duplicate count incremented.`
              : 'No duplicate found in existing local reports.'}
            {feedback.redactionApplied
              ? ` Automatic privacy guard redacted ${feedback.redactionCount} sensitive pattern(s) before saving.`
              : ''}
          </p>
        </div>
      )}

      <hr className="eaa-divider" />

      <h3>Tracked Suspicious Reports ({reports.length})</h3>
      {reports.length === 0 ? (
        <EmptyState
          title="No suspicious reports logged"
          message="Local reports you add will appear here with sensitive data redacted and suspicious links defanged."
        />
      ) : (
        <div className="eaa-cards">
          {reports.map((report) => (
            <article key={report.id} className="eaa-card">
              <div className="eaa-badges">
                <span className="eaa-badge eaa-badge--demo">
                  {report.dataKind === 'illustrative_demo'
                    ? 'Illustrative demo'
                    : 'Local only (unpublished)'}
                </span>
                {report.urlRiskStatus && report.urlRiskStatus !== 'none' && (
                  <span
                    className={`eaa-badge ${
                      report.urlRiskStatus === 'forged'
                        ? 'eaa-badge--forged'
                        : report.urlRiskStatus === 'suspicious'
                          ? 'eaa-badge--warn'
                          : ''
                    }`}
                  >
                    Link: {report.urlRiskStatus}
                  </span>
                )}
                {report.duplicateOfId && (
                  <span className="eaa-badge eaa-badge--warn">
                    Duplicate of {report.duplicateOfId}
                  </span>
                )}
                {!report.duplicateOfId && report.duplicateCount > 1 && (
                  <span className="eaa-badge eaa-badge--warn">
                    Seen {report.duplicateCount} times
                  </span>
                )}
                {report.redactedCount > 0 && (
                  <span className="eaa-badge eaa-badge--ok">
                    {report.redactedCount} redacted
                  </span>
                )}
              </div>

              <p style={{ color: 'var(--text-primary)' }}>{report.summary}</p>

              {report.defangedUrl && (
                <p>
                  <span className="eaa-help">Defanged link (not clickable): </span>
                  <span className="eaa-defanged">{report.defangedUrl}</span>
                </p>
              )}

              <dl className="eaa-meta-list">
                <div>
                  <dt>Claimed authority</dt>
                  <dd>{report.claimedAuthority}</dd>
                </div>
                <div>
                  <dt>Jurisdiction</dt>
                  <dd>{report.jurisdiction}</dd>
                </div>
                <div>
                  <dt>Channel</dt>
                  <dd>{CHANNEL_LABELS[report.channel] || report.channel}</dd>
                </div>
                <div>
                  <dt>Observed date</dt>
                  <dd>{report.observedDate}</dd>
                </div>
                <div>
                  <dt>Flag reasons</dt>
                  <dd>
                    {(report.reasons || []).map((id) => REASON_LABELS[id] || id).join(', ')}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function SourcesPanel({ datasetEval }) {
  return (
    <div>
      <h2>Official Sources, Ownership & Verification Policy</h2>
      <p className="eaa-panel-lead">
        Authoritative links below are the only domains treated as registered official portals in
        this verifier. Availability and freshness are displayed explicitly — never inferred.
      </p>

      <div className="eaa-table-wrap">
        <table className="eaa-table">
          <thead>
            <tr>
              <th scope="col">Source & Owner</th>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Official URL</th>
              <th scope="col">Last Verified</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {datasetEval.sources.map((source) => (
              <tr key={source.id}>
                <td>
                  <strong>{source.name}</strong>
                  <div>{source.owner}</div>
                  <div className="eaa-help">{source.updateProcess}</div>
                </td>
                <td>{source.jurisdiction}</td>
                <td>
                  {source.safeUrl ? (
                    <a href={source.safeUrl} target="_blank" rel="noopener noreferrer">
                      {source.safeUrl}
                    </a>
                  ) : (
                    'Invalid URL'
                  )}
                </td>
                <td>
                  {source.lastVerifiedDate}
                  {Number.isFinite(source.ageDays) ? ` (${source.ageDays}d ago)` : ''}
                </td>
                <td>
                  <div className="eaa-badges">
                    <span
                      className={`eaa-badge ${
                        source.availability === SOURCE_AVAILABILITY.AVAILABLE
                          ? 'eaa-badge--ok'
                          : 'eaa-badge--danger'
                      }`}
                    >
                      {source.availability}
                    </span>
                    {source.isStale && <span className="eaa-badge eaa-badge--warn">Stale</span>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <hr className="eaa-divider" />

      <h3>Update Process & Known Limitations</h3>
      <ul className="eaa-next-steps">
        <li>
          <strong>Manual source verification:</strong> Civic Help Setu maintainers check official
          authority portals directly and update source URLs, issue times (with timezone offset),
          expiry clauses, revisions, and <code>lastVerifiedDate</code> via pull request.
        </li>
        <li>
          <strong>No live government feed polling:</strong> This tool runs locally in the browser
          and does not automatically fetch live emergency alerts or submit reports to authorities.
        </li>
        <li>
          <strong>No contacts, timelines, or availability invented:</strong> Only verified portal
          URLs are listed; do not rely on unverified forwarded phone numbers or response-time
          promises.
        </li>
        <li>
          <strong>Screenshot rule:</strong> Forwarded screenshots are never authenticated on
          their own because they can be edited, cropped, or taken from earlier emergencies.
        </li>
      </ul>
    </div>
  );
}
