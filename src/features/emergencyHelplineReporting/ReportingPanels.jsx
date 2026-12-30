/**
 * @file ReportingPanels.jsx
 * @description Plain-language, keyboard-accessible UI panels for Issue #8100:
 * Urgent Fallback Banner, Public Directory, Report Form, Reviewer Queue,
 * Audit History, and Source Ownership / Limitations.
 *
 * Strictly prevents automatic calling (no tel: auto-dial links or scripts)
 * and never displays personal staff details or unverified report text in the
 * public directory view.
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  BASELINE_HELPLINES,
  SOURCE_OWNERSHIP_METADATA,
  URGENT_FALLBACK_GUIDANCE,
} from './catalog.js';
import { PRIVACY_NOTICE, detectMaliciousContent, detectPersonalOrStaffData } from './privacy.js';
import {
  ALLOWED_TRANSITIONS,
  FIELD_LIMITS,
  ISSUE_TYPES,
  REJECTION_REASONS,
  REPORT_STATUSES,
  REPORT_STATUS_LABELS,
  ROLES,
  SOURCE_STATUSES,
  SOURCE_STATUS_LABELS,
  STALE_AFTER_DAYS,
} from './schema.js';

function statusBadgeClass(sourceStatus, freshness) {
  if (sourceStatus === SOURCE_STATUSES.CONFLICTING) return 'ehr-badge ehr-badge--danger';
  if (sourceStatus === SOURCE_STATUSES.UNAVAILABLE) return 'ehr-badge ehr-badge--warn';
  if (freshness === 'stale' || sourceStatus === SOURCE_STATUSES.STALE) return 'ehr-badge ehr-badge--warn';
  if (sourceStatus === SOURCE_STATUSES.VERIFIED && freshness === 'fresh') return 'ehr-badge ehr-badge--ok';
  return 'ehr-badge';
}

function reportBadgeClass(status) {
  if (status === REPORT_STATUSES.VERIFIED_CORRECTION_STAGED) return 'ehr-badge ehr-badge--ok';
  if (status === REPORT_STATUSES.REJECTED) return 'ehr-badge ehr-badge--danger';
  if (status === REPORT_STATUSES.NEEDS_MORE_EVIDENCE || status === REPORT_STATUSES.DUPLICATE_OF) {
    return 'ehr-badge ehr-badge--warn';
  }
  return 'ehr-badge';
}

function issueLabel(id) {
  return ISSUE_TYPES.find((t) => t.id === id)?.label || id;
}

export function UrgentFallbackBanner({
  isOnline,
  staleCount,
  unavailableCount,
  onCopyNumber,
  copiedId,
  copyErrorId,
}) {
  return (
    <div className="ehr-banner-stack">
      <section className="ehr-banner ehr-banner--urgent" aria-labelledby="ehr-urgent-heading">
        <h2 id="ehr-urgent-heading">Immediate emergency? Do not wait for this reporting form</h2>
        <p>
          Reporting a wrong or failed number does not dispatch help. Civic Help Setu never dials
          numbers automatically — copy a number or dial it manually on your phone.
        </p>
        <div className="ehr-fallback-grid">
          {URGENT_FALLBACK_GUIDANCE.map((item) => (
            <div key={item.id} className="ehr-fallback-item">
              <strong>{item.label}</strong>
              {item.number && (
                <div className="ehr-fallback-number" aria-label={`Manual number ${item.number}`}>
                  {item.number}
                </div>
              )}
              <p>{item.note}</p>
              <div className="ehr-fallback-meta">
                <span>Jurisdiction: {item.jurisdiction}</span>
                {item.sourceUrl ? (
                  <>
                    {' · '}
                    <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {item.sourceLabel} (opens in new tab)
                    </a>
                  </>
                ) : (
                  <span> · {item.sourceLabel}</span>
                )}
                {item.lastVerifiedDate && <span> · Checked: {item.lastVerifiedDate}</span>}
              </div>
              {item.number && (
                <>
                  <button
                    type="button"
                    className="ehr-btn"
                    style={{ marginTop: '0.45rem' }}
                    onClick={() => onCopyNumber(item.id, item.number)}
                  >
                    {copiedId === item.id ? `Copied ${item.number}` : `Copy ${item.number}`}
                  </button>
                  {copyErrorId === item.id && (
                    <p className="ehr-error-text" role="alert" style={{ marginTop: '0.25rem' }}>
                      Clipboard unavailable. Dial or copy {item.number} manually.
                    </p>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      </section>

      {!isOnline && (
        <div className="ehr-banner ehr-banner--warn" role="status" aria-live="polite">
          <h2>Offline or low-connectivity mode</h2>
          <p>
            You can browse the loaded helpline list and draft a report in memory. Official website
            links require an internet connection to open.
          </p>
        </div>
      )}

      {(staleCount > 0 || unavailableCount > 0) && (
        <div className="ehr-banner ehr-banner--info" role="note">
          <h2>Data freshness &amp; source limits</h2>
          <p>
            {staleCount} listing{staleCount === 1 ? '' : 's'} need re-verification (stale or
            missing check date &gt;{STALE_AFTER_DAYS} days) and {unavailableCount} listing
            {unavailableCount === 1 ? '' : 's'} have no single national official source URL. Check
            the official portal listed on each card before relying on a number.
          </p>
        </div>
      )}
    </div>
  );
}

export function PublicDirectoryPanel({
  listings,
  categories,
  queueSummary,
  query,
  category,
  statusFilter,
  onQueryChange,
  onCategoryChange,
  onStatusFilterChange,
  onResetFilters,
  onStartReport,
  onCopyNumber,
  copiedId,
  copyErrorId,
}) {
  return (
    <section className="ehr-panel" aria-labelledby="ehr-dir-heading">
      <h2 id="ehr-dir-heading">Public Emergency Helpline Directory</h2>
      <p className="ehr-muted">
        Listings stay unchanged until a reviewer verifies a report against an official{' '}
        <code>.gov.in</code> or <code>.nic.in</code> source. Pending reports show as counts only —
        unverified numbers and notes are never published here.
      </p>

      <div className="ehr-summary-row" aria-label="Queue summary">
        <div className="ehr-stat">
          <strong>{queueSummary.openTotal}</strong>
          <span>reports awaiting review</span>
        </div>
        <div className="ehr-stat">
          <strong>{queueSummary.stagedCorrectionsCount}</strong>
          <span>reviewer-verified corrections staged</span>
        </div>
        <div className="ehr-stat">
          <strong>{queueSummary.byStatus[REPORT_STATUSES.DUPLICATE_OF] || 0}</strong>
          <span>linked duplicate reports</span>
        </div>
      </div>

      <div className="ehr-controls">
        <div className="ehr-field">
          <label htmlFor="ehr-search">Search helpline, number, or jurisdiction</label>
          <input
            id="ehr-search"
            type="search"
            className="ehr-input"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="e.g. 112, cyber, NDMA, women"
          />
        </div>
        <div className="ehr-field">
          <label htmlFor="ehr-category">Category</label>
          <select
            id="ehr-category"
            className="ehr-select"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div className="ehr-field">
          <label htmlFor="ehr-status-filter">Source status</label>
          <select
            id="ehr-status-filter"
            className="ehr-select"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
          >
            <option value="all">All listings</option>
            <option value="verified">Source verified online</option>
            <option value="conflicting">Conflicting / needs check</option>
            <option value="stale">Stale — re-check needed</option>
            <option value="unavailable">Source unavailable</option>
          </select>
        </div>
      </div>

      {listings.length === 0 ? (
        <EmptyState
          title="No matching helplines"
          message="No listings matched your current search or filter."
          actionLabel="Clear filters"
          onAction={onResetFilters}
        />
      ) : (
        <ul className="ehr-list">
          {listings.map((item) => (
            <li key={item.id} className="ehr-card" data-testid={`ehr-listing-${item.id}`}>
              <div className="ehr-card-head">
                <div>
                  <div className="ehr-badges">
                    <span className={statusBadgeClass(item.sourceStatus, item.freshness)}>
                      {SOURCE_STATUS_LABELS[item.sourceStatus] || item.sourceStatus}
                    </span>
                    <span className="ehr-badge">{item.category}</span>
                    {item.freshness === 'stale' && item.sourceStatus !== SOURCE_STATUSES.STALE && (
                      <span className="ehr-badge ehr-badge--warn">Stale (&gt;{STALE_AFTER_DAYS}d)</span>
                    )}
                    {item.hasVerifiedCorrection && (
                      <span className="ehr-badge ehr-badge--ok">Verified correction staged</span>
                    )}
                    {item.openReportCount > 0 && (
                      <span className="ehr-badge ehr-badge--warn">
                        {item.openReportCount} pending review
                      </span>
                    )}
                  </div>
                  <h3>{item.name}</h3>
                  <div className="ehr-number" aria-label={`Listed number ${item.number}`}>
                    {item.number}
                  </div>
                </div>

                <div className="ehr-btn-row">
                  <button
                    type="button"
                    className="ehr-btn"
                    onClick={() => onCopyNumber(item.id, item.number)}
                    aria-label={
                      copiedId === item.id
                        ? `Copied ${item.name} number`
                        : `Copy ${item.name} number ${item.number}`
                    }
                  >
                    {copiedId === item.id ? 'Copied' : 'Copy number'}
                  </button>
                  <button
                    type="button"
                    className="ehr-btn ehr-btn--primary"
                    onClick={() => onStartReport(item.id)}
                  >
                    Report issue
                  </button>
                </div>
              </div>

              {copyErrorId === item.id && (
                <p className="ehr-error-text" role="alert">
                  Clipboard unavailable. Select and copy {item.number} manually.
                </p>
              )}

              <p style={{ margin: '0.5rem 0 0' }}>{item.description}</p>

              <div className="ehr-meta-grid">
                <div>
                  <strong>Jurisdiction:</strong> {item.jurisdictionScope}
                </div>
                <div>
                  <strong>Published timing:</strong> {item.timing} (confirm locally — not live call-tested)
                </div>
                <div>
                  <strong>Source:</strong>{' '}
                  {item.sourceUrl ? (
                    <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {item.sourceLabel} (opens in new tab)
                    </a>
                  ) : (
                    <span>{item.sourceLabel}</span>
                  )}
                </div>
                <div>
                  <strong>Last verified:</strong>{' '}
                  {item.lastVerifiedDate || 'Not verified / source unavailable'}
                  {' · '}
                  <strong>Freshness:</strong> {item.freshness}
                </div>
                <div>
                  <strong>Source owner:</strong> {item.sourceOwner}
                </div>
                {item.uncertaintyNote && (
                  <div>
                    <strong>Uncertainty &amp; limits:</strong> {item.uncertaintyNote}
                  </div>
                )}
                {!item.sourceUrl && item.generalFallbackUrl && (
                  <div>
                    <strong>General directory fallback:</strong>{' '}
                    <a href={item.generalFallbackUrl} target="_blank" rel="noopener noreferrer">
                      {item.generalFallbackUrl} (general portal, does not verify this specific number)
                    </a>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ReportIssuePanel({
  selectedListingId,
  onSelectedListingChange,
  onSubmitReport,
  referenceDate,
}) {
  const [unlistedServiceName, setUnlistedServiceName] = useState('');
  const [issueType, setIssueType] = useState('disconnected');
  const [duplicateListingId, setDuplicateListingId] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [attemptedDate, setAttemptedDate] = useState('');
  const [attemptedTimeWindow, setAttemptedTimeWindow] = useState('');
  const [description, setDescription] = useState('');
  const [suggestedNumber, setSuggestedNumber] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [duplicatePrompt, setDuplicatePrompt] = useState(null);

  const livePiiWarnings = [
    ...new Set([
      ...detectPersonalOrStaffData(description).warnings,
      ...detectPersonalOrStaffData(evidenceNote).warnings,
      ...detectPersonalOrStaffData(jurisdiction).warnings,
    ]),
  ];
  const liveMalicious = detectMaliciousContent(description).isMalicious
    || detectMaliciousContent(evidenceNote).isMalicious
    || detectMaliciousContent(evidenceUrl).isMalicious;

  function currentPayload() {
    return {
      listingId: selectedListingId,
      unlistedServiceName,
      issueType,
      duplicateListingId,
      jurisdiction,
      attemptedDate,
      attemptedTimeWindow,
      description,
      suggestedNumber,
      evidenceUrl,
      evidenceNote,
    };
  }

  function handleResult(result) {
    if (result.ok) {
      setFieldErrors({});
      setDuplicatePrompt(null);
      setFeedback({
        tone: 'ok',
        text: result.linkedAsDuplicate
          ? `Report recorded (${result.report.id}) and linked as a duplicate of ${result.report.duplicateOfReportId}. The public listing remains unchanged.`
          : `Report submitted for reviewer verification (Reference: ${result.report.id}). The public listing remains unchanged until verified against an official source.`,
      });
      setDescription('');
      setEvidenceNote('');
      setEvidenceUrl('');
      setSuggestedNumber('');
      setAttemptedTimeWindow('');
      return;
    }

    if (result.errorCode === 'duplicate_detected') {
      setDuplicatePrompt({
        duplicateOfId: result.duplicateOfId,
        message: result.message,
      });
      setFeedback({ tone: 'warn', text: result.message });
      return;
    }

    setDuplicatePrompt(null);
    setFieldErrors(result.errors || {});
    setFeedback({ tone: 'error', text: result.message });
  }

  function handleSubmit(event) {
    event.preventDefault();
    handleResult(onSubmitReport(currentPayload(), false));
  }

  function handleLinkDuplicate() {
    handleResult(onSubmitReport(currentPayload(), true));
  }

  return (
    <section className="ehr-panel" aria-labelledby="ehr-report-heading">
      <h2 id="ehr-report-heading">Report a Wrong, Disconnected, Duplicate, or Misrouted Helpline</h2>
      <div className="ehr-alert ehr-alert--warn" role="note">
        <strong>Privacy &amp; safety notice:</strong> {PRIVACY_NOTICE}
      </div>

      {liveMalicious && (
        <div className="ehr-alert ehr-alert--error" role="alert">
          Unsafe HTML, script markup, URL scheme, or hidden control characters detected. Remove
          them before submitting.
        </div>
      )}

      {livePiiWarnings.length > 0 && (
        <div className="ehr-alert ehr-alert--error" role="alert">
          <strong>Remove personal or staff details:</strong>
          <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
            {livePiiWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {feedback && (
        <div
          className={`ehr-alert ehr-alert--${feedback.tone}`}
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          aria-live={feedback.tone === 'error' ? 'assertive' : 'polite'}
        >
          {feedback.text}
        </div>
      )}

      {duplicatePrompt && (
        <div className="ehr-alert ehr-alert--warn" role="region" aria-label="Duplicate report options">
          <p style={{ margin: '0 0 0.5rem' }}>
            Want to confirm that you experienced the same issue as{' '}
            <strong>{duplicatePrompt.duplicateOfId}</strong>?
          </p>
          <div className="ehr-btn-row">
            <button type="button" className="ehr-btn ehr-btn--primary" onClick={handleLinkDuplicate}>
              Link as corroborating duplicate
            </button>
            <button
              type="button"
              className="ehr-btn"
              onClick={() => setDuplicatePrompt(null)}
            >
              Edit report details
            </button>
          </div>
        </div>
      )}

      <form className="ehr-form" onSubmit={handleSubmit} noValidate>
        <div className="ehr-field">
          <label htmlFor="ehr-listing-select">Which helpline has an issue? (required)</label>
          <select
            id="ehr-listing-select"
            className="ehr-select"
            value={selectedListingId}
            onChange={(e) => onSelectedListingChange(e.target.value)}
            aria-invalid={fieldErrors.listingId ? 'true' : undefined}
            aria-describedby={fieldErrors.listingId ? 'ehr-err-listing' : undefined}
          >
            {BASELINE_HELPLINES.map((h) => (
              <option key={h.id} value={h.id}>
                {h.number} — {h.name}
              </option>
            ))}
            <option value="unlisted">Other unlisted public-service helpline</option>
          </select>
          {fieldErrors.listingId && (
            <p id="ehr-err-listing" className="ehr-error-text" role="alert">
              {fieldErrors.listingId}
            </p>
          )}
        </div>

        {selectedListingId === 'unlisted' && (
          <div className="ehr-field">
            <label htmlFor="ehr-unlisted-name">Service or department name (required)</label>
            <input
              id="ehr-unlisted-name"
              type="text"
              className="ehr-input"
              maxLength={FIELD_LIMITS.unlistedServiceName}
              value={unlistedServiceName}
              onChange={(e) => setUnlistedServiceName(e.target.value)}
              aria-invalid={fieldErrors.unlistedServiceName ? 'true' : undefined}
              aria-describedby={fieldErrors.unlistedServiceName ? 'ehr-err-unlisted' : undefined}
              placeholder="e.g. State Disaster Helpline"
            />
            {fieldErrors.unlistedServiceName && (
              <p id="ehr-err-unlisted" className="ehr-error-text" role="alert">
                {fieldErrors.unlistedServiceName}
              </p>
            )}
          </div>
        )}

        <div className="ehr-field">
          <label htmlFor="ehr-issue-type">What went wrong? (required)</label>
          <select
            id="ehr-issue-type"
            className="ehr-select"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
            aria-invalid={fieldErrors.issueType ? 'true' : undefined}
            aria-describedby="ehr-issue-hint"
          >
            {ISSUE_TYPES.map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </select>
          <span id="ehr-issue-hint" className="ehr-hint">
            {ISSUE_TYPES.find((t) => t.id === issueType)?.description}
          </span>
        </div>

        {issueType === 'duplicated' && (
          <div className="ehr-field">
            <label htmlFor="ehr-dup-listing">Which other listing duplicates it? (required)</label>
            <select
              id="ehr-dup-listing"
              className="ehr-select"
              value={duplicateListingId}
              onChange={(e) => setDuplicateListingId(e.target.value)}
              aria-invalid={fieldErrors.duplicateListingId ? 'true' : undefined}
              aria-describedby={fieldErrors.duplicateListingId ? 'ehr-err-dup' : undefined}
            >
              <option value="">Select another helpline</option>
              {BASELINE_HELPLINES.filter((h) => h.id !== selectedListingId).map((h) => (
                <option key={h.id} value={h.id}>
                  {h.number} — {h.name}
                </option>
              ))}
            </select>
            {fieldErrors.duplicateListingId && (
              <p id="ehr-err-dup" className="ehr-error-text" role="alert">
                {fieldErrors.duplicateListingId}
              </p>
            )}
          </div>
        )}

        <div className="ehr-field">
          <label htmlFor="ehr-jurisdiction">State/UT, district, or area observed (required)</label>
          <input
            id="ehr-jurisdiction"
            type="text"
            className="ehr-input"
            maxLength={FIELD_LIMITS.jurisdiction}
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value)}
            aria-invalid={fieldErrors.jurisdiction ? 'true' : undefined}
            aria-describedby={fieldErrors.jurisdiction ? 'ehr-err-jur' : 'ehr-jur-hint'}
            placeholder="e.g. Maharashtra, Pune, or National"
          />
          <span id="ehr-jur-hint" className="ehr-hint">
            Do not enter street addresses or GPS coordinates.
          </span>
          {fieldErrors.jurisdiction && (
            <p id="ehr-err-jur" className="ehr-error-text" role="alert">
              {fieldErrors.jurisdiction}
            </p>
          )}
        </div>

        <div className="ehr-controls" style={{ marginBottom: 0 }}>
          <div className="ehr-field">
            <label htmlFor="ehr-attempt-date">Date you tried (optional)</label>
            <input
              id="ehr-attempt-date"
              type="date"
              max={referenceDate}
              className="ehr-input"
              value={attemptedDate}
              onChange={(e) => setAttemptedDate(e.target.value)}
              aria-invalid={fieldErrors.attemptedDate ? 'true' : undefined}
              aria-describedby={fieldErrors.attemptedDate ? 'ehr-err-date' : undefined}
            />
            {fieldErrors.attemptedDate && (
              <p id="ehr-err-date" className="ehr-error-text" role="alert">
                {fieldErrors.attemptedDate}
              </p>
            )}
          </div>

          <div className="ehr-field">
            <label htmlFor="ehr-attempt-window">Approximate time window (optional)</label>
            <input
              id="ehr-attempt-window"
              type="text"
              className="ehr-input"
              maxLength={FIELD_LIMITS.attemptedTimeWindow}
              value={attemptedTimeWindow}
              onChange={(e) => setAttemptedTimeWindow(e.target.value)}
              placeholder="e.g. Morning around 10 AM"
            />
          </div>
        </div>

        <div className="ehr-field">
          <label htmlFor="ehr-description">What happened? (required, plain language)</label>
          <textarea
            id="ehr-description"
            className="ehr-textarea"
            maxLength={FIELD_LIMITS.description}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={fieldErrors.description ? 'true' : undefined}
            aria-describedby={fieldErrors.description ? 'ehr-err-desc' : 'ehr-desc-hint'}
            placeholder="Describe the issue without names, phone numbers, or personal case details."
          />
          <span id="ehr-desc-hint" className="ehr-hint">
            {description.length}/{FIELD_LIMITS.description} characters.
          </span>
          {fieldErrors.description && (
            <p id="ehr-err-desc" className="ehr-error-text" role="alert">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <fieldset className="ehr-fieldset">
          <legend>Optional evidence and official source</legend>
          <div className="ehr-field">
            <label htmlFor="ehr-suggested-number">Suggested public helpline number (optional)</label>
            <input
              id="ehr-suggested-number"
              type="text"
              className="ehr-input"
              maxLength={FIELD_LIMITS.suggestedNumber}
              value={suggestedNumber}
              onChange={(e) => setSuggestedNumber(e.target.value)}
              aria-invalid={fieldErrors.suggestedNumber ? 'true' : undefined}
              aria-describedby={fieldErrors.suggestedNumber ? 'ehr-err-num' : 'ehr-num-hint'}
              placeholder="e.g. 1078 or 1800-11-4000"
            />
            <span id="ehr-num-hint" className="ehr-hint">
              Never published until a reviewer verifies it on an official .gov.in or .nic.in page.
              Never dialed automatically.
            </span>
            {fieldErrors.suggestedNumber && (
              <p id="ehr-err-num" className="ehr-error-text" role="alert">
                {fieldErrors.suggestedNumber}
              </p>
            )}
          </div>

          <div className="ehr-field">
            <label htmlFor="ehr-evidence-url">Official source URL (optional)</label>
            <input
              id="ehr-evidence-url"
              type="url"
              className="ehr-input"
              maxLength={FIELD_LIMITS.url}
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              aria-invalid={fieldErrors.evidenceUrl ? 'true' : undefined}
              aria-describedby={fieldErrors.evidenceUrl ? 'ehr-err-url' : 'ehr-url-hint'}
              placeholder="https://example.gov.in/helpline"
            />
            <span id="ehr-url-hint" className="ehr-hint">
              Query strings are stripped before saving to protect privacy.
            </span>
            {fieldErrors.evidenceUrl && (
              <p id="ehr-err-url" className="ehr-error-text" role="alert">
                {fieldErrors.evidenceUrl}
              </p>
            )}
          </div>

          <div className="ehr-field">
            <label htmlFor="ehr-evidence-note">Evidence note (optional)</label>
            <textarea
              id="ehr-evidence-note"
              className="ehr-textarea"
              maxLength={FIELD_LIMITS.evidenceNote}
              value={evidenceNote}
              onChange={(e) => setEvidenceNote(e.target.value)}
              placeholder="Notice title, circular date, or page heading where the correction appears."
            />
          </div>
        </fieldset>

        <div className="ehr-btn-row">
          <button type="submit" className="ehr-btn ehr-btn--primary">
            Submit report for review
          </button>
        </div>
      </form>
    </section>
  );
}

function ReviewerActionControls({ report, allReports, actorRole, referenceDate, onTransition }) {
  const [note, setNote] = useState('');
  const [dupTarget, setDupTarget] = useState('');
  const [rejectionReason, setRejectionReason] = useState('unverifiable');
  const [sourceUrl, setSourceUrl] = useState(report.evidenceUrlIsOfficial ? report.evidenceUrl || '' : '');
  const [sourceLabel, setSourceLabel] = useState('');
  const [verifiedDate, setVerifiedDate] = useState(referenceDate);
  const [correctedNumber, setCorrectedNumber] = useState(report.suggestedNumber || '');
  const [correctedJurisdiction, setCorrectedJurisdiction] = useState('');
  const [correctedTiming, setCorrectedTiming] = useState('');
  const [correctedStatus, setCorrectedStatus] = useState(SOURCE_STATUSES.VERIFIED);
  const [actionMessage, setActionMessage] = useState(null);

  const allowed = ALLOWED_TRANSITIONS[report.status] || [];
  if (actorRole !== ROLES.REVIEWER || allowed.length === 0) return null;

  const otherReports = allReports.filter((r) => r.id !== report.id);

  function run(payload) {
    const res = onTransition({ reportId: report.id, ...payload });
    setActionMessage({
      tone: res.ok ? 'ok' : 'error',
      text: res.ok ? `Updated ${report.id} to ${REPORT_STATUS_LABELS[res.report.status]}.` : res.message,
    });
  }

  return (
    <div style={{ marginTop: '0.75rem', borderTop: '1px solid var(--ehr-border)', paddingTop: '0.75rem' }}>
      {actionMessage && (
        <div
          className={`ehr-alert ehr-alert--${actionMessage.tone}`}
          role={actionMessage.tone === 'error' ? 'alert' : 'status'}
        >
          {actionMessage.text}
        </div>
      )}

      <div className="ehr-field" style={{ marginBottom: '0.65rem' }}>
        <label htmlFor={`ehr-rnote-${report.id}`}>Reviewer note (no personal or staff details)</label>
        <textarea
          id={`ehr-rnote-${report.id}`}
          className="ehr-textarea"
          style={{ minHeight: '72px' }}
          maxLength={FIELD_LIMITS.reviewerNote}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Document what you checked on the official source or why this report is rejected."
        />
      </div>

      <div className="ehr-btn-row" style={{ marginBottom: '0.65rem' }}>
        {allowed.includes(REPORT_STATUSES.UNDER_REVIEW) && (
          <button
            type="button"
            className="ehr-btn ehr-btn--primary"
            onClick={() => run({ toStatus: REPORT_STATUSES.UNDER_REVIEW, reviewerNote: note })}
          >
            Start review
          </button>
        )}
        {allowed.includes(REPORT_STATUSES.NEEDS_MORE_EVIDENCE) && (
          <button
            type="button"
            className="ehr-btn"
            onClick={() => run({ toStatus: REPORT_STATUSES.NEEDS_MORE_EVIDENCE, reviewerNote: note })}
          >
            Request more evidence
          </button>
        )}
      </div>

      {allowed.includes(REPORT_STATUSES.DUPLICATE_OF) && otherReports.length > 0 && (
        <div className="ehr-btn-row" style={{ marginBottom: '0.65rem' }}>
          <label htmlFor={`ehr-dup-${report.id}`} className="ehr-hint">
            Duplicate of:
          </label>
          <select
            id={`ehr-dup-${report.id}`}
            className="ehr-select"
            style={{ width: 'auto', minWidth: '180px' }}
            value={dupTarget}
            onChange={(e) => setDupTarget(e.target.value)}
          >
            <option value="">Choose report ID</option>
            {otherReports.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} ({r.listingId})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ehr-btn"
            onClick={() =>
              run({
                toStatus: REPORT_STATUSES.DUPLICATE_OF,
                duplicateOfReportId: dupTarget,
                reviewerNote: note,
              })
            }
          >
            Mark duplicate
          </button>
        </div>
      )}

      {allowed.includes(REPORT_STATUSES.REJECTED) && (
        <div className="ehr-btn-row" style={{ marginBottom: '0.65rem' }}>
          <label htmlFor={`ehr-rej-${report.id}`} className="ehr-hint">
            Rejection reason:
          </label>
          <select
            id={`ehr-rej-${report.id}`}
            className="ehr-select"
            style={{ width: 'auto', minWidth: '220px' }}
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
          >
            {REJECTION_REASONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ehr-btn ehr-btn--danger"
            onClick={() =>
              run({
                toStatus: REPORT_STATUSES.REJECTED,
                rejectionReason,
                reviewerNote: note,
              })
            }
          >
            Reject report
          </button>
        </div>
      )}

      {allowed.includes(REPORT_STATUSES.VERIFIED_CORRECTION_STAGED) && report.listingId !== 'unlisted' && (
        <fieldset className="ehr-fieldset">
          <legend>Verify against official source &amp; stage listing correction</legend>
          <div className="ehr-controls" style={{ marginBottom: 0 }}>
            <div className="ehr-field">
              <label htmlFor={`ehr-auth-url-${report.id}`}>Official HTTPS source URL (required)</label>
              <input
                id={`ehr-auth-url-${report.id}`}
                type="url"
                className="ehr-input"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://112.gov.in/"
              />
            </div>
            <div className="ehr-field">
              <label htmlFor={`ehr-vdate-${report.id}`}>Verified date (required)</label>
              <input
                id={`ehr-vdate-${report.id}`}
                type="date"
                max={referenceDate}
                className="ehr-input"
                value={verifiedDate}
                onChange={(e) => setVerifiedDate(e.target.value)}
              />
            </div>
            <div className="ehr-field">
              <label htmlFor={`ehr-slabel-${report.id}`}>Source label (optional)</label>
              <input
                id={`ehr-slabel-${report.id}`}
                type="text"
                className="ehr-input"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="Official department portal"
              />
            </div>
            <div className="ehr-field">
              <label htmlFor={`ehr-cnum-${report.id}`}>Corrected number (optional)</label>
              <input
                id={`ehr-cnum-${report.id}`}
                type="text"
                className="ehr-input"
                value={correctedNumber}
                onChange={(e) => setCorrectedNumber(e.target.value)}
              />
            </div>
            <div className="ehr-field">
              <label htmlFor={`ehr-cjur-${report.id}`}>Corrected jurisdiction (optional)</label>
              <input
                id={`ehr-cjur-${report.id}`}
                type="text"
                className="ehr-input"
                value={correctedJurisdiction}
                onChange={(e) => setCorrectedJurisdiction(e.target.value)}
              />
            </div>
            <div className="ehr-field">
              <label htmlFor={`ehr-ctim-${report.id}`}>Corrected hours (optional)</label>
              <input
                id={`ehr-ctim-${report.id}`}
                type="text"
                className="ehr-input"
                value={correctedTiming}
                onChange={(e) => setCorrectedTiming(e.target.value)}
              />
            </div>
            <div className="ehr-field">
              <label htmlFor={`ehr-cstat-${report.id}`}>Updated source status</label>
              <select
                id={`ehr-cstat-${report.id}`}
                className="ehr-select"
                value={correctedStatus}
                onChange={(e) => setCorrectedStatus(e.target.value)}
              >
                <option value={SOURCE_STATUSES.VERIFIED}>Source verified online</option>
                <option value={SOURCE_STATUSES.PARTIAL}>State/UT variation</option>
                <option value={SOURCE_STATUSES.CONFLICTING}>Conflicting / needs check</option>
                <option value={SOURCE_STATUSES.UNAVAILABLE}>Source unavailable</option>
              </select>
            </div>
          </div>
          <div className="ehr-btn-row">
            <button
              type="button"
              className="ehr-btn ehr-btn--primary"
              onClick={() =>
                run({
                  toStatus: REPORT_STATUSES.VERIFIED_CORRECTION_STAGED,
                  authoritativeSourceUrl: sourceUrl,
                  sourceLabel,
                  lastVerifiedDate: verifiedDate,
                  correctedNumber,
                  correctedJurisdiction,
                  correctedTiming,
                  correctedStatus,
                  reviewerNote: note,
                })
              }
            >
              Verify &amp; stage correction
            </button>
          </div>
        </fieldset>
      )}
    </div>
  );
}

export function ReviewQueuePanel({
  reports,
  actorRole,
  onRoleChange,
  referenceDate,
  onTransition,
  onJumpToReport,
}) {
  return (
    <section className="ehr-panel" aria-labelledby="ehr-queue-heading">
      <h2 id="ehr-queue-heading">Review Queue (Separated From Public Listings)</h2>
      <div className="ehr-alert ehr-alert--info" role="note">
        <strong>Role preview notice:</strong> Switching roles below demonstrates least-privilege
        review controls in this browser. Real production deployments must enforce reviewer
        permissions on a backend server.
      </div>

      <div className="ehr-btn-row" style={{ marginBottom: '1rem' }}>
        <label htmlFor="ehr-role-select" style={{ fontWeight: 600 }}>
          Active view role:
        </label>
        <select
          id="ehr-role-select"
          className="ehr-select"
          style={{ width: 'auto', minWidth: '220px' }}
          value={actorRole}
          onChange={(e) => onRoleChange(e.target.value)}
        >
          <option value={ROLES.RESIDENT}>Resident (read summary only)</option>
          <option value={ROLES.REVIEWER}>Reviewer (local workflow preview)</option>
        </select>
      </div>

      {actorRole !== ROLES.REVIEWER ? (
        <div className="ehr-alert ehr-alert--warn" role="status">
          Unverified resident reports, suggested numbers, and free-text notes are hidden in
          Resident view to protect privacy and prevent misinformation. Total reports in this
          session: <strong>{reports.length}</strong>. Switch to{' '}
          <strong>Reviewer (local workflow preview)</strong> to test triage and verification.
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          title="Review queue is empty"
          message="No helpline reports have been submitted in this session yet."
          actionLabel="Submit a report"
          onAction={onJumpToReport}
        />
      ) : (
        <ul className="ehr-list">
          {reports.map((report) => (
            <li key={report.id} className="ehr-card" data-testid={`ehr-report-${report.id}`}>
              <div className="ehr-badges">
                <span className={reportBadgeClass(report.status)}>
                  {REPORT_STATUS_LABELS[report.status] || report.status}
                </span>
                <span className="ehr-badge">{issueLabel(report.issueType)}</span>
                {report.hasRelatedOpenReports && (
                  <span className="ehr-badge ehr-badge--warn">Related open report exists</span>
                )}
              </div>
              <h3>
                {report.id} — {report.listingLabel}
              </h3>
              <p style={{ margin: '0.35rem 0' }}>{report.description}</p>
              <div className="ehr-meta-grid">
                <div>
                  <strong>Jurisdiction:</strong> {report.jurisdiction}
                  {report.attemptedDate && ` · Tried: ${report.attemptedDate}`}
                  {report.attemptedTimeWindow && ` (${report.attemptedTimeWindow})`}
                </div>
                {report.suggestedNumber && (
                  <div>
                    <strong>Unverified suggested number:</strong> {report.suggestedNumber} (not
                    published)
                  </div>
                )}
                {report.duplicateListingId && (
                  <div>
                    <strong>Duplicate listing referenced:</strong> {report.duplicateListingId}
                  </div>
                )}
                {report.duplicateOfReportId && (
                  <div>
                    <strong>Linked duplicate of report:</strong> {report.duplicateOfReportId}
                  </div>
                )}
                {report.evidenceUrl && (
                  <div>
                    <strong>Submitted source URL:</strong>{' '}
                    <a href={report.evidenceUrl} target="_blank" rel="noopener noreferrer">
                      {report.evidenceUrl}
                    </a>{' '}
                    ({report.evidenceUrlIsOfficial ? 'official .gov.in/.nic.in' : 'non-official domain'})
                  </div>
                )}
                {report.evidenceNote && (
                  <div>
                    <strong>Evidence note:</strong> {report.evidenceNote}
                  </div>
                )}
                {report.reviewerNote && (
                  <div>
                    <strong>Reviewer note:</strong> {report.reviewerNote}
                  </div>
                )}
              </div>

              <ReviewerActionControls
                report={report}
                allReports={reports}
                actorRole={actorRole}
                referenceDate={referenceDate}
                onTransition={onTransition}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AuditHistoryPanel({ auditLog, onExportCsv }) {
  return (
    <section className="ehr-panel" aria-labelledby="ehr-audit-heading">
      <div className="ehr-card-head" style={{ marginBottom: '0.75rem' }}>
        <div>
          <h2 id="ehr-audit-heading">Audit History (Append-Only, Role-Only Labels)</h2>
          <p className="ehr-muted" style={{ margin: 0 }}>
            Every submission, blocked malicious attempt, duplicate link, rejection, and verified
            correction is recorded without personal staff details.
          </p>
        </div>
        {auditLog.length > 0 && (
          <button type="button" className="ehr-btn" onClick={onExportCsv}>
            Export CSV (formula-safe)
          </button>
        )}
      </div>

      {auditLog.length === 0 ? (
        <EmptyState
          title="No audit events yet"
          message="Actions taken during reporting and review will appear here."
        />
      ) : (
        <ul className="ehr-list">
          {auditLog.map((entry) => (
            <li key={entry.id} className="ehr-card">
              <div className="ehr-badges">
                <span className="ehr-badge">{entry.action}</span>
                <span className="ehr-badge">{entry.actorLabel}</span>
                {entry.reportId && <span className="ehr-badge">{entry.reportId}</span>}
              </div>
              <p style={{ margin: '0.3rem 0' }}>{entry.reason}</p>
              <div className="ehr-meta-grid">
                <div>
                  <strong>Time (UTC):</strong> {entry.timestamp}
                  {entry.fromStatus && entry.toStatus && ` · ${entry.fromStatus} -> ${entry.toStatus}`}
                </div>
                {entry.sourceUrl && (
                  <div>
                    <strong>Verified source:</strong>{' '}
                    <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {entry.sourceUrl}
                    </a>
                  </div>
                )}
              </div>
              {entry.beforeSnapshot && entry.afterSnapshot && (
                <div className="ehr-diff-grid">
                  <div className="ehr-diff-box">
                    <strong>Before correction</strong>
                    <div>Number: {entry.beforeSnapshot.number}</div>
                    <div>Jurisdiction: {entry.beforeSnapshot.jurisdictionScope}</div>
                    <div>Hours: {entry.beforeSnapshot.timing}</div>
                    <div>Verified: {entry.beforeSnapshot.lastVerifiedDate}</div>
                  </div>
                  <div className="ehr-diff-box">
                    <strong>After verified correction</strong>
                    <div>Number: {entry.afterSnapshot.number}</div>
                    <div>Jurisdiction: {entry.afterSnapshot.jurisdictionScope}</div>
                    <div>Hours: {entry.afterSnapshot.timing}</div>
                    <div>Verified: {entry.afterSnapshot.lastVerifiedDate}</div>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SourcesAndOwnershipPanel({ listings }) {
  return (
    <section className="ehr-panel" aria-labelledby="ehr-sources-heading">
      <h2 id="ehr-sources-heading">Source Ownership, Update Process &amp; Limitations</h2>
      <p className="ehr-muted">
        Catalog version: <strong>{SOURCE_OWNERSHIP_METADATA.catalogVersion}</strong> · Maintainer:{' '}
        {SOURCE_OWNERSHIP_METADATA.maintainerRole}
      </p>
      <p>{SOURCE_OWNERSHIP_METADATA.updateCadence}</p>

      <h3>Review &amp; update steps</h3>
      <ol>
        {SOURCE_OWNERSHIP_METADATA.reviewProcess.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <h3>Known limitations</h3>
      <ul>
        {SOURCE_OWNERSHIP_METADATA.limitations.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h3>Official source coverage table</h3>
      <div className="ehr-table-wrap">
        <table className="ehr-table">
          <thead>
            <tr>
              <th>Helpline</th>
              <th>Jurisdiction</th>
              <th>Source URL</th>
              <th>Last verified</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {listings.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.number}</strong> — {item.name}
                </td>
                <td>{item.jurisdictionScope}</td>
                <td>
                  {item.sourceUrl ? (
                    <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {item.sourceLabel}
                    </a>
                  ) : (
                    'Unavailable (no single national source)'
                  )}
                </td>
                <td>{item.lastVerifiedDate || 'Not verified'}</td>
                <td>{SOURCE_STATUS_LABELS[item.sourceStatus] || item.sourceStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
