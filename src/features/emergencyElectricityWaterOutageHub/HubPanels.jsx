/**
 * @file HubPanels.jsx
 * @description Focused, accessible UI panels for the Emergency Electricity &
 * Water Outage Impact Reporting Hub (#8041).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  HUB_META,
  IMPACT_CATEGORIES,
  SCOPE_OPTIONS,
  UTILITIES,
} from './catalog.js';
import {
  evaluateSourceFreshness,
  formatTimestamp,
  validateImpactReport,
} from './engine.js';
import { detectSensitiveData, redactSensitiveText, safeExternalUrl } from './privacy.js';

function NoticeCard({ notice, freshness, duplicateGroup, conflictGroup, isConfirmed }) {
  const safeUrl = safeExternalUrl(notice.sourceUrl);
  const freshnessLabel =
    freshness?.status === 'stale'
      ? `Stale (${freshness.ageHours}h old)`
      : freshness?.status === 'missing'
        ? 'Timestamp missing'
        : 'Recent';

  return (
    <article
      className={`ewo-card${isConfirmed ? '' : ' ewo-card--unverified'}`}
      data-testid={`notice-card-${notice.id}`}
    >
      <div className="ewo-badges">
        <span className={`ewo-badge${isConfirmed ? ' ewo-badge--ok' : ' ewo-badge--warn'}`}>
          {isConfirmed ? 'Confirmed Official Estimate' : 'Unverified Observation'}
        </span>
        <span className="ewo-badge">
          {notice.utility === 'electricity' ? 'Electricity' : 'Water'}
        </span>
        <span
          className={`ewo-badge${
            freshness?.status === 'stale' || freshness?.status === 'missing'
              ? ' ewo-badge--warn'
              : ''
          }`}
        >
          {freshnessLabel}
        </span>
        {duplicateGroup && (
          <span className="ewo-badge ewo-badge--warn">
            Possible duplicate ({duplicateGroup.count} notices)
          </span>
        )}
        {conflictGroup && (
          <span className="ewo-badge ewo-badge--danger">Conflicting ETA / status</span>
        )}
        {notice.isSynthetic && <span className="ewo-badge">Sample scenario</span>}
        {notice.isLocalDraft && <span className="ewo-badge">Local draft</span>}
      </div>

      <h3>{notice.title}</h3>
      <p>{notice.summary || notice.notes || 'No description provided.'}</p>

      {notice.cascadeImpact && (
        <p className="ewo-meta">
          <strong>Cross-utility impact:</strong> {notice.cascadeImpact}
        </p>
      )}

      <ul className="ewo-meta">
        <li>
          <strong>Jurisdiction:</strong> {notice.jurisdiction}
        </li>
        <li>
          <strong>Locality:</strong> {notice.locality}
        </li>
        <li>
          <strong>Status:</strong> {notice.status}
        </li>
        <li>
          <strong>Issued:</strong> {formatTimestamp(notice.issuedAt)}
        </li>
        <li>
          <strong>Last verified:</strong> {formatTimestamp(notice.lastVerifiedAt)}
        </li>
        <li>
          <strong>ETA:</strong>{' '}
          {isConfirmed && notice.etaAt
            ? `${formatTimestamp(notice.etaAt)} (official estimate — subject to change)`
            : 'No confirmed official ETA'}
        </li>
        <li>
          <strong>Source:</strong> {notice.authority}{' '}
          {safeUrl ? (
            <a
              className="ewo-link"
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              ({safeUrl})
            </a>
          ) : (
            <span>(no official source URL)</span>
          )}
        </li>
      </ul>
    </article>
  );
}

export function NoticesPanel({
  analysis,
  filters,
  jurisdictions,
  onFilterChange,
  onResetFilters,
}) {
  const {
    filteredNotices,
    confirmedOfficial,
    unverifiedObservations,
    duplicateGroups,
    conflictGroups,
    freshnessByNoticeId,
    duplicateGroupByNoticeId,
    conflictGroupByNoticeId,
    staleNotices,
    feedHealth,
  } = analysis;

  return (
    <section aria-labelledby="ewo-notices-heading">
      <div className="ewo-filters" role="search" aria-label="Filter outage notices">
        <div className="ewo-field">
          <label htmlFor="ewo-filter-search">Locality or keyword</label>
          <input
            id="ewo-filter-search"
            type="search"
            placeholder="e.g., Mayur Vihar, Okhla, feeder"
            value={filters.search}
            onChange={(e) => onFilterChange('search', e.target.value)}
          />
        </div>

        <div className="ewo-field">
          <label htmlFor="ewo-filter-jurisdiction">Jurisdiction</label>
          <select
            id="ewo-filter-jurisdiction"
            value={filters.jurisdiction}
            onChange={(e) => onFilterChange('jurisdiction', e.target.value)}
          >
            <option value="ALL">All jurisdictions</option>
            {jurisdictions.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
        </div>

        <div className="ewo-field">
          <label htmlFor="ewo-filter-utility">Utility</label>
          <select
            id="ewo-filter-utility"
            value={filters.utility}
            onChange={(e) => onFilterChange('utility', e.target.value)}
          >
            <option value="ALL">Electricity & Water</option>
            <option value="electricity">Electricity only</option>
            <option value="water">Water only</option>
          </select>
        </div>

        <div className="ewo-field">
          <label htmlFor="ewo-filter-class">Record type</label>
          <select
            id="ewo-filter-class"
            value={filters.recordClass}
            onChange={(e) => onFilterChange('recordClass', e.target.value)}
          >
            <option value="ALL">Both confirmed & unverified</option>
            <option value="confirmed_official">Confirmed official only</option>
            <option value="unverified_observation">Unverified observations only</option>
          </select>
        </div>
      </div>

      {conflictGroups.length > 0 && (
        <div className="ewo-callout ewo-callout--danger" role="alert">
          <strong>Conflicting ETAs or statuses detected ({conflictGroups.length}):</strong>{' '}
          {conflictGroups.map((g) => (
            <span key={g.groupId}>
              {g.locality} ({g.utility}): {g.reasons.join(' ')}{' '}
            </span>
          ))}
          Verify the latest update directly on the official utility portal or helpline before planning.
        </div>
      )}

      {duplicateGroups.length > 0 && (
        <div className="ewo-callout ewo-callout--warn" role="status">
          <strong>Possible duplicate incidents ({duplicateGroups.length}):</strong> Overlapping
          notices exist for{' '}
          {duplicateGroups.map((g) => `${g.locality} (${g.utility}, ${g.count} notices)`).join('; ')}.
          Records are preserved side by side so no official correction is hidden.
        </div>
      )}

      {staleNotices.length > 0 && (
        <div className="ewo-callout ewo-callout--warn" role="status">
          <strong>Stale-data warning:</strong> {staleNotices.length} notice
          {staleNotices.length === 1 ? '' : 's'} older than {HUB_META.noticeStaleAfterHours} hours
          (or missing a timestamp). Do not treat outdated ETAs as current.
        </div>
      )}

      {feedHealth.unavailableFeeds.length > 0 && (
        <div className="ewo-callout ewo-callout--danger" role="status">
          <strong>Unavailable or missing data feeds ({feedHealth.unavailableFeeds.length}):</strong>{' '}
          {feedHealth.unavailableFeeds.map((f) => `${f.label} — ${f.issue}`).join(' | ')} Check the
          Sources & Channels tab for direct official portals.
        </div>
      )}

      {filteredNotices.length === 0 ? (
        <EmptyState
          title="No outage notices match these filters"
          message="Try broadening your locality search, utility, or record type filter. No official outage records are hidden."
          actionLabel="Clear filters"
          onAction={onResetFilters}
        />
      ) : (
        <>
          <h2 id="ewo-notices-heading" className="ewo-section-heading">
            Confirmed official estimates ({confirmedOfficial.length})
          </h2>
          {confirmedOfficial.length === 0 ? (
            <p className="ewo-meta">
              No confirmed official estimates match the current filter. Do not rely on unverified
              observations as official restoration times.
            </p>
          ) : (
            <div className="ewo-grid">
              {confirmedOfficial.map((notice) => (
                <NoticeCard
                  key={notice.id}
                  notice={notice}
                  freshness={freshnessByNoticeId[notice.id]}
                  duplicateGroup={duplicateGroupByNoticeId[notice.id]}
                  conflictGroup={conflictGroupByNoticeId[notice.id]}
                  isConfirmed
                />
              ))}
            </div>
          )}

          <h2 className="ewo-section-heading">
            Unverified observations ({unverifiedObservations.length})
          </h2>
          <p className="ewo-meta" style={{ marginBottom: '0.65rem' }}>
            Community observations and local drafts are unverified. They do NOT establish official
            ETAs or confirm restoration.
          </p>
          {unverifiedObservations.length === 0 ? (
            <p className="ewo-meta">No unverified observations match the current filter.</p>
          ) : (
            <div className="ewo-grid">
              {unverifiedObservations.map((notice) => (
                <NoticeCard
                  key={notice.id}
                  notice={notice}
                  freshness={freshnessByNoticeId[notice.id]}
                  duplicateGroup={duplicateGroupByNoticeId[notice.id]}
                  conflictGroup={conflictGroupByNoticeId[notice.id]}
                  isConfirmed={false}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function ReportImpactPanel({
  jurisdictions,
  existingNotices,
  savedReports,
  consentToSave,
  storageNotice,
  onToggleConsent,
  onAddReport,
  onClearSaved,
}) {
  const [draft, setDraft] = useState({
    utility: 'electricity',
    jurisdiction: jurisdictions[0] || '',
    locality: '',
    impactCategory: 'complete_outage',
    scope: 'neighbourhood',
    observedAt: '2026-12-30T10:30',
    notes: '',
  });
  const [errors, setErrors] = useState([]);
  const [feedback, setFeedback] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState([]);

  const livePrivacy = detectSensitiveData({ locality: draft.locality, notes: draft.notes });

  const updateField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setErrors([]);
    setFeedback('');
  };

  const handleRedactDraft = () => {
    setDraft((prev) => ({
      ...prev,
      locality: redactSensitiveText(prev.locality),
      notes: redactSensitiveText(prev.notes),
    }));
    setErrors([]);
    setFeedback('Sensitive terms replaced with redaction markers. Review before saving.');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = validateImpactReport(draft, existingNotices);
    if (!result.valid) {
      setErrors(result.errors);
      setFeedback('');
      setDuplicateWarning([]);
      return;
    }
    onAddReport(result.sanitizedReport);
    setDuplicateWarning(result.possibleDuplicates);
    setErrors([]);
    setFeedback(
      'Structured impact report added under Unverified Observations (local only — not submitted to any government portal).'
    );
    setDraft((prev) => ({ ...prev, locality: '', notes: '' }));
  };

  return (
    <section aria-labelledby="ewo-report-heading">
      <h2 id="ewo-report-heading" className="ewo-section-heading">
        Draft a privacy-safe structured impact report
      </h2>

      <div className="ewo-callout ewo-callout--info">
        <strong>Privacy boundary:</strong> {HUB_META.privacyNotice} Reports stay on this device
        and are always labelled <strong>Unverified Observation</strong>.
      </div>

      <form className="ewo-form" onSubmit={handleSubmit} noValidate>
        <div className="ewo-form-row">
          <div className="ewo-field">
            <label htmlFor="ewo-rep-utility">Utility affected</label>
            <select
              id="ewo-rep-utility"
              value={draft.utility}
              onChange={(e) => updateField('utility', e.target.value)}
            >
              <option value="electricity">Electricity</option>
              <option value="water">Water supply</option>
              <option value="both">Both electricity and water</option>
            </select>
          </div>

          <div className="ewo-field">
            <label htmlFor="ewo-rep-jurisdiction">Jurisdiction</label>
            <select
              id="ewo-rep-jurisdiction"
              value={draft.jurisdiction}
              onChange={(e) => updateField('jurisdiction', e.target.value)}
            >
              <option value="">Select jurisdiction</option>
              {jurisdictions.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
              <option value="Other / unlisted">Other / unlisted</option>
            </select>
          </div>
        </div>

        <div className="ewo-form-row">
          <div className="ewo-field">
            <label htmlFor="ewo-rep-locality">General locality or ward (no house number)</label>
            <input
              id="ewo-rep-locality"
              type="text"
              placeholder="e.g., Mayur Vihar Phase 1"
              value={draft.locality}
              onChange={(e) => updateField('locality', e.target.value)}
            />
          </div>

          <div className="ewo-field">
            <label htmlFor="ewo-rep-observed">When did you observe it?</label>
            <input
              id="ewo-rep-observed"
              type="datetime-local"
              value={draft.observedAt}
              onChange={(e) => updateField('observedAt', e.target.value)}
            />
          </div>
        </div>

        <div className="ewo-form-row">
          <div className="ewo-field">
            <label htmlFor="ewo-rep-category">Disruption category</label>
            <select
              id="ewo-rep-category"
              value={draft.impactCategory}
              onChange={(e) => updateField('impactCategory', e.target.value)}
            >
              {IMPACT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ewo-field">
            <label htmlFor="ewo-rep-scope">Observed area scope</label>
            <select
              id="ewo-rep-scope"
              value={draft.scope}
              onChange={(e) => updateField('scope', e.target.value)}
            >
              {SCOPE_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ewo-field">
          <label htmlFor="ewo-rep-notes">
            Factual note (optional — no health, vulnerability, or personal ID details)
          </label>
          <textarea
            id="ewo-rep-notes"
            rows={3}
            maxLength={500}
            placeholder="Describe observable service impact only, e.g., feeder tripped and street supply off since 10:30."
            value={draft.notes}
            onChange={(e) => updateField('notes', e.target.value)}
          />
        </div>

        {livePrivacy.hasBlockedData && (
          <div className="ewo-callout ewo-callout--danger" role="alert">
            <strong>Sensitive content detected:</strong> {livePrivacy.findings.join(', ')}. Please
            remove these details before saving.
            <div className="ewo-actions">
              <button
                type="button"
                className="ewo-btn ewo-btn--secondary"
                onClick={handleRedactDraft}
              >
                Redact flagged text
              </button>
            </div>
          </div>
        )}

        {errors.length > 0 && (
          <div className="ewo-callout ewo-callout--danger" role="alert">
            <strong>Could not save report:</strong>
            <ul>
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {feedback && (
          <div className="ewo-callout ewo-callout--info" role="status">
            {feedback}
          </div>
        )}

        {duplicateWarning.length > 0 && (
          <div className="ewo-callout ewo-callout--warn" role="status">
            <strong>Possible duplicate matched:</strong> {duplicateWarning.length} existing notice
            {duplicateWarning.length === 1 ? '' : 's'} already cover this locality and utility.
          </div>
        )}

        <label className="ewo-checkbox">
          <input
            type="checkbox"
            checked={consentToSave}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            Save my local drafts in this browser (optional; off by default). Never uploaded to a
            server.
          </span>
        </label>

        {storageNotice && <p className="ewo-meta">{storageNotice}</p>}

        <div className="ewo-actions">
          <button type="submit" className="ewo-btn">
            Save local impact report
          </button>
          <button
            type="button"
            className="ewo-btn ewo-btn--secondary"
            onClick={onClearSaved}
            disabled={savedReports.length === 0 && !consentToSave}
          >
            Clear saved drafts ({savedReports.length})
          </button>
        </div>
      </form>
    </section>
  );
}

export function OfflineSummaryPanel({ summaryText }) {
  const [copyStatus, setCopyStatus] = useState('');

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setCopyStatus('Summary copied to clipboard.');
        return;
      }
      setCopyStatus('Clipboard unavailable — select and copy the text box manually.');
    } catch {
      setCopyStatus('Clipboard blocked — select and copy the text box manually.');
    }
  };

  const handleDownload = () => {
    if (typeof document === 'undefined' || typeof Blob === 'undefined' || !URL.createObjectURL) {
      return;
    }
    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'outage-offline-summary.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <section aria-labelledby="ewo-offline-heading">
      <h2 id="ewo-offline-heading" className="ewo-section-heading">
        Low-bandwidth offline summary
      </h2>
      <p className="ewo-meta">
        Plain-text summary reflecting current filters. Confirmed official estimates are listed
        separately from unverified observations, alongside duplicate, conflict, stale, and
        missing-feed warnings.
      </p>

      <div className="ewo-actions ewo-no-print">
        <button type="button" className="ewo-btn" onClick={handleCopy}>
          Copy plain-text summary
        </button>
        <button type="button" className="ewo-btn ewo-btn--secondary" onClick={handleDownload}>
          Download .txt summary
        </button>
        <button type="button" className="ewo-btn ewo-btn--secondary" onClick={handlePrint}>
          Print summary
        </button>
      </div>

      {copyStatus && (
        <p className="ewo-meta" role="status" aria-live="polite" style={{ marginTop: '0.5rem' }}>
          {copyStatus}
        </p>
      )}

      <pre className="ewo-pre" aria-label="Offline outage summary text">
        {summaryText}
      </pre>
    </section>
  );
}

export function SourcesAndChannelsPanel({ sources, evaluatedFeeds, referenceIso }) {
  return (
    <section aria-labelledby="ewo-sources-heading">
      <h2 id="ewo-sources-heading" className="ewo-section-heading">
        Immediate hazard safety
      </h2>
      <div className="ewo-grid">
        {UTILITIES.map((util) => (
          <article key={util.id} className="ewo-card">
            <h3>
              {util.label} — Emergency: {util.emergencyNumber}
            </h3>
            <ul className="ewo-meta">
              {util.safetyNotices.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <h2 className="ewo-section-heading">Official sources & complaint channels</h2>
      <div className="ewo-grid">
        {sources.map((src) => {
          const safeUrl = safeExternalUrl(src.sourceUrl);
          const freshness = evaluateSourceFreshness(src.lastVerifiedDate, referenceIso);
          const unavailable = src.availability === 'unavailable' || !safeUrl;

          return (
            <article
              key={src.id}
              className={`ewo-card${unavailable ? ' ewo-card--unavailable' : ''}`}
            >
              <div className="ewo-badges">
                <span className="ewo-badge">{src.channelType}</span>
                <span
                  className={`ewo-badge${
                    unavailable
                      ? ' ewo-badge--danger'
                      : freshness.status === 'stale'
                        ? ' ewo-badge--warn'
                        : ' ewo-badge--ok'
                  }`}
                >
                  {unavailable
                    ? 'Source unavailable'
                    : freshness.status === 'stale'
                      ? `Stale (${freshness.ageDays}d ago — re-verify)`
                      : 'Verified'}
                </span>
              </div>
              <h3>{src.authority}</h3>
              <p>{src.complaintChannel}</p>
              <ul className="ewo-meta">
                <li>
                  <strong>Jurisdiction:</strong> {src.jurisdiction}
                </li>
                <li>
                  <strong>Utilities:</strong> {src.utilityScope.join(', ')}
                </li>
                <li>
                  <strong>Helpline:</strong> {src.helpline}
                </li>
                <li>
                  <strong>Last verified:</strong> {src.lastVerifiedDate || 'Unverified'}
                </li>
                <li>
                  <strong>Source URL:</strong>{' '}
                  {safeUrl ? (
                    <a
                      className="ewo-link"
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {safeUrl}
                    </a>
                  ) : (
                    <span>Unavailable</span>
                  )}
                </li>
              </ul>
            </article>
          );
        })}
      </div>

      <h2 className="ewo-section-heading">Data feed availability</h2>
      <div className="ewo-grid">
        {evaluatedFeeds.map((feed) => (
          <article
            key={feed.id}
            className={`ewo-card${feed.health === 'unavailable' ? ' ewo-card--unavailable' : ''}`}
          >
            <div className="ewo-badges">
              <span
                className={`ewo-badge${
                  feed.health === 'unavailable'
                    ? ' ewo-badge--danger'
                    : feed.health === 'stale'
                      ? ' ewo-badge--warn'
                      : ' ewo-badge--ok'
                }`}
              >
                {feed.health === 'unavailable'
                  ? 'Unavailable / missing'
                  : feed.health === 'stale'
                    ? 'Stale feed'
                    : 'Available snapshot'}
              </span>
            </div>
            <h3>{feed.label}</h3>
            <ul className="ewo-meta">
              <li>
                <strong>Jurisdiction:</strong> {feed.jurisdiction}
              </li>
              <li>
                <strong>Utility:</strong> {feed.utility}
              </li>
              <li>
                <strong>Last fetched:</strong> {formatTimestamp(feed.lastFetchedAt)}
              </li>
              {feed.issue && (
                <li>
                  <strong>Status detail:</strong> {feed.issue}
                </li>
              )}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
