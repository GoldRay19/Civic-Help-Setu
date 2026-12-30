import { useEffect, useId, useRef, useState } from 'react';
import {
  describeFreshnessMetadataIssue,
  evaluateContentFreshness
} from '../../services/contentFreshnessBadgeService';
import './ContentFreshnessBadge.css';

function formatReviewAge(ageDays) {
  if (typeof ageDays !== 'number' || !Number.isFinite(ageDays) || ageDays < 0) return null;
  if (ageDays === 0) return 'Reviewed today';
  if (ageDays === 1) return '1 day ago';
  return `${ageDays} days ago`;
}

function buildDescriptionText(evaluation, metadataNotice) {
  const parts = [evaluation.status.description];
  if (metadataNotice) parts.push(metadataNotice);
  if (evaluation.policyWarning) parts.push(evaluation.policyWarning);
  parts.push(
    `Thresholds: up to ${evaluation.policy.freshMaxDays} days recently reviewed, ` +
    `more than ${evaluation.policy.agingMaxDays} days overdue review.`
  );
  parts.push('Review dates are never updated automatically on page visits.');
  return parts.join(' ');
}

export default function ContentFreshnessBadge({ service, policy, now, onRetry }) {
  const baseId = useId();
  const explanationId = `${baseId}-explanation`;
  const panelId = `${baseId}-panel`;

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [retryAttempts, setRetryAttempts] = useState(0);

  const statusRef = useRef(null);
  const retryButtonRef = useRef(null);
  const toggleButtonRef = useRef(null);
  const pendingFocusRef = useRef(null);

  // Retry re-runs evaluation without mutating service data or storing anything.
  const evaluation = service ? evaluateContentFreshness(service, { policy, now }) : null;
  const evaluationError = Boolean(evaluation?.evaluationError);

  useEffect(() => {
    if (!service) return;
    if (pendingFocusRef.current === 'after-retry') {
      if (evaluationError) {
        retryButtonRef.current?.focus();
      } else {
        statusRef.current?.focus();
      }
      pendingFocusRef.current = null;
    }
  }, [service, evaluationError, retryAttempts]);

  useEffect(() => {
    if (!service) return;
    if (pendingFocusRef.current === 'toggle' && !detailsOpen) {
      toggleButtonRef.current?.focus();
      pendingFocusRef.current = null;
    }
  }, [service, detailsOpen]);

  if (!service || !evaluation) return null;

  const { status, lastReviewedDate, ageDays, sourceField } = evaluation;
  const metadataNotice = describeFreshnessMetadataIssue(evaluation);
  const ageLabel = formatReviewAge(ageDays);
  const hasDueSoonWindow = evaluation.policy.agingMaxDays > evaluation.policy.freshMaxDays;
  const descriptionText = buildDescriptionText(evaluation, metadataNotice);
  const attemptSuffix = evaluationError && retryAttempts > 0
    ? ` (attempt ${retryAttempts + 1})`
    : '';
  const statusAriaLabel =
    `Content freshness: ${status.label}${attemptSuffix}. ` +
    `Last reviewed: ${lastReviewedDate || 'not recorded'}.`;

  const handleRetry = () => {
    pendingFocusRef.current = 'after-retry';
    setRetryAttempts((count) => count + 1);
    if (typeof onRetry === 'function') {
      onRetry();
    }
  };

  const handleToggleKeyDown = (event) => {
    if (event.key === 'Escape' && detailsOpen) {
      event.stopPropagation();
      pendingFocusRef.current = 'toggle';
      setDetailsOpen(false);
    }
  };

  const handlePanelKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      pendingFocusRef.current = 'toggle';
      setDetailsOpen(false);
    }
  };

  return (
    <div className="content-freshness-indicator">
      <div className="content-freshness-row">
        <div
          ref={statusRef}
          role={evaluationError ? 'alert' : 'status'}
          aria-live={evaluationError ? 'assertive' : 'polite'}
          aria-atomic="true"
          tabIndex={-1}
          aria-label={statusAriaLabel}
          aria-describedby={explanationId}
          data-freshness-status={status.id}
          className="content-freshness-badge"
        >
          <span className="content-freshness-label">{status.label}</span>
          <span aria-hidden="true">·</span>
          <span>
            Last reviewed:{' '}
            <time dateTime={lastReviewedDate || undefined}>
              {lastReviewedDate || 'Not recorded'}
            </time>
          </span>
        </div>

        <span id={explanationId} className="sr-only">
          {descriptionText}
        </span>

        <div className="content-freshness-actions">
          {evaluationError && (
            <button
              ref={retryButtonRef}
              type="button"
              className="content-freshness-action"
              onClick={handleRetry}
              aria-label="Retry checking service guidance freshness"
            >
              Retry
            </button>
          )}
          <button
            ref={toggleButtonRef}
            type="button"
            className="content-freshness-action"
            aria-expanded={detailsOpen}
            aria-controls={panelId}
            aria-label={
              detailsOpen
                ? 'Hide details about freshness thresholds and review dates'
                : 'Details about freshness thresholds and review dates'
            }
            onClick={() => setDetailsOpen((open) => !open)}
            onKeyDown={handleToggleKeyDown}
          >
            {detailsOpen ? 'Hide details' : 'Details'}
          </button>
        </div>
      </div>

      {detailsOpen && (
        <div
          id={panelId}
          role="region"
          aria-label="Service guidance freshness details"
          className="content-freshness-panel"
          onKeyDown={handlePanelKeyDown}
        >
          <p className="content-freshness-panel-summary">{status.description}</p>

          <dl className="content-freshness-panel-list">
            <div>
              <dt>Recorded review date</dt>
              <dd>
                {lastReviewedDate ? (
                  <>
                    <time dateTime={lastReviewedDate}>{lastReviewedDate}</time>
                    {ageLabel ? ` (${ageLabel})` : ''}
                  </>
                ) : (
                  'Not recorded'
                )}
              </dd>
            </div>

            {sourceField && (
              <div>
                <dt>Date field used</dt>
                <dd>
                  <code>{sourceField}</code>
                </dd>
              </div>
            )}

            <div>
              <dt>Review thresholds</dt>
              <dd>
                0–{evaluation.policy.freshMaxDays} days: Recently reviewed
                {hasDueSoonWindow
                  ? `; ${evaluation.policy.freshMaxDays + 1}–${evaluation.policy.agingMaxDays} days: Review due soon`
                  : ''}
                ; over {evaluation.policy.agingMaxDays} days: Review overdue
              </dd>
            </div>
          </dl>

          {metadataNotice && (
            <p className="content-freshness-warning">{metadataNotice}</p>
          )}

          {evaluation.policyWarning && (
            <p className="content-freshness-warning">{evaluation.policyWarning}</p>
          )}

          <p className="content-freshness-note">
            Review dates are updated manually after maintainer verification and are never changed automatically by visiting this page.
            An overdue review means a scheduled re-check passed, not that the guidance is confirmed inaccurate.
          </p>
        </div>
      )}
    </div>
  );
}
