import { useMemo, useState } from 'react';
import {
  DIRECTORY_META,
  QUEUE_STATUS_META,
  REPORT_TYPE_LABELS,
} from './catalog.js';
import { buildLocalReviewReport, validateQueueTransition } from './engine.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  safeOfficialUrl,
} from './privacy.js';
import {
  ALLOWED_QUEUE_STATUSES,
  validateReviewReportDraft,
} from './schema.js';

const EMPTY_FORM = {
  pointId: '',
  reportType: 'closed',
  observedDate: DIRECTORY_META.referenceDate,
  observedTime: '11:15',
  referenceId: '',
  summary: '',
  accessibilityImpact: '',
  evidenceUrl: '',
  privacyConfirmed: false,
};

export default function ReviewQueuePanel({
  points = [],
  reports = [],
  selectedPointId = '',
  onSubmitReport,
  onDeleteReport,
  onUpdateQueueStatus,
}) {
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    pointId: selectedPointId || points[0]?.id || '',
  });
  const [prevSelected, setPrevSelected] = useState(selectedPointId);
  const [errors, setErrors] = useState({});
  const [statusFilter, setStatusFilter] = useState('all');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [transitionError, setTransitionError] = useState('');

  if (selectedPointId && selectedPointId !== prevSelected) {
    setPrevSelected(selectedPointId);
    setForm((prev) => ({ ...prev, pointId: selectedPointId }));
  }

  const summaryRedaction = useMemo(
    () => detectSensitiveRedactions(form.summary, { max: 1000, multiline: true }),
    [form.summary],
  );
  const accessRedaction = useMemo(
    () =>
      detectSensitiveRedactions(form.accessibilityImpact, {
        max: 400,
        multiline: true,
      }),
    [form.accessibilityImpact],
  );
  const maskedRef = useMemo(
    () => maskReferenceId(form.referenceId),
    [form.referenceId],
  );

  const filteredReports = useMemo(() => {
    if (statusFilter === 'all') return reports;
    return reports.filter((r) => r.queueStatus === statusFilter);
  }, [reports, statusFilter]);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    setNoticeMessage('');
    const validation = validateReviewReportDraft(form);
    if (!validation.valid) {
      setErrors(validation.fieldErrors);
      return;
    }

    const point = points.find((p) => p.id === form.pointId) || null;
    const report = buildLocalReviewReport(form, point);
    onSubmitReport?.(report);
    setErrors({});
    setNoticeMessage(
      `Saved locally to Review Queue (${report.id}). Status: Pending review (unverified) — NOT transmitted to a government server and NOT shown as confirmed availability.`,
    );
    setForm({
      ...EMPTY_FORM,
      pointId: form.pointId,
    });
  }

  function handleTriageChange(reportId, nextStatus) {
    const check = validateQueueTransition(nextStatus);
    if (!check.allowed) {
      setTransitionError(check.reason);
      return;
    }
    setTransitionError('');
    onUpdateQueueStatus?.(reportId, nextStatus);
  }

  return (
    <div className="efwv-panel" id="efwv-tabpanel-queue" role="tabpanel" aria-labelledby="efwv-tab-queue">
      <h2 className="efwv-section-title">Unverified Report Review Queue</h2>
      <p className="efwv-lead">
        Log reports of closed points, blocked accessibility ramps, empty water tankers, or changed
        timings. Reports remain strictly separated from confirmed availability until an authorised
        agency publishes an updated official notice.
      </p>

      <div className="efwv-callout efwv-callout--danger" role="note">
        <strong>Strict publication rule:</strong> No report in this queue — including a claim that a
        site reopened — is ever displayed as confirmed availability. Saving here stores a
        privacy-redacted local draft only; Civic Help Setu does not transmit submissions to
        government servers.
      </div>

      <form className="efwv-form" onSubmit={handleSubmit} noValidate aria-label="Submit unverified distribution report">
        <h3 className="efwv-subheading">Add a local report for review (no personal data)</h3>
        <div className="efwv-form-grid">
          <div className="efwv-field">
            <label htmlFor="efwv-rep-point">Affected distribution point</label>
            <select
              id="efwv-rep-point"
              value={form.pointId}
              aria-invalid={Boolean(errors.pointId)}
              aria-describedby={errors.pointId ? 'efwv-err-point' : undefined}
              onChange={(e) => updateField('pointId', e.target.value)}
            >
              <option value="">Select a distribution point</option>
              {points.map((pt) => (
                <option key={pt.id} value={pt.id}>
                  {pt.name} ({pt.jurisdiction})
                </option>
              ))}
            </select>
            {errors.pointId && (
              <p id="efwv-err-point" className="efwv-field-error">
                {errors.pointId}
              </p>
            )}
          </div>

          <div className="efwv-field">
            <label htmlFor="efwv-rep-type">Issue observed</label>
            <select
              id="efwv-rep-type"
              value={form.reportType}
              aria-invalid={Boolean(errors.reportType)}
              aria-describedby={errors.reportType ? 'efwv-err-type' : undefined}
              onChange={(e) => updateField('reportType', e.target.value)}
            >
              {Object.entries(REPORT_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            {errors.reportType && (
              <p id="efwv-err-type" className="efwv-field-error">
                {errors.reportType}
              </p>
            )}
          </div>

          <div className="efwv-field">
            <label htmlFor="efwv-rep-date">Observed date (YYYY-MM-DD)</label>
            <input
              id="efwv-rep-date"
              type="text"
              inputMode="numeric"
              placeholder="2026-12-30"
              value={form.observedDate}
              aria-invalid={Boolean(errors.observedDate)}
              aria-describedby={errors.observedDate ? 'efwv-err-date' : undefined}
              onChange={(e) => updateField('observedDate', e.target.value)}
            />
            {errors.observedDate && (
              <p id="efwv-err-date" className="efwv-field-error">
                {errors.observedDate}
              </p>
            )}
          </div>

          <div className="efwv-field">
            <label htmlFor="efwv-rep-time">Observed time (24h HH:MM)</label>
            <input
              id="efwv-rep-time"
              type="text"
              inputMode="numeric"
              placeholder="11:15"
              value={form.observedTime}
              aria-invalid={Boolean(errors.observedTime)}
              aria-describedby={errors.observedTime ? 'efwv-err-time' : undefined}
              onChange={(e) => updateField('observedTime', e.target.value)}
            />
            {errors.observedTime && (
              <p id="efwv-err-time" className="efwv-field-error">
                {errors.observedTime}
              </p>
            )}
          </div>

          <div className="efwv-field">
            <label htmlFor="efwv-rep-ref">Local notice / memo reference (optional, auto-masked)</label>
            <input
              id="efwv-rep-ref"
              type="text"
              placeholder="e.g. DDMA-2026-4410"
              value={form.referenceId}
              onChange={(e) => updateField('referenceId', e.target.value)}
            />
            {maskedRef && (
              <p className="efwv-meta">Stored masked reference: <strong>{maskedRef}</strong></p>
            )}
          </div>

          <div className="efwv-field">
            <label htmlFor="efwv-rep-url">Public official notice URL (optional)</label>
            <input
              id="efwv-rep-url"
              type="url"
              placeholder="https://..."
              value={form.evidenceUrl}
              aria-invalid={Boolean(errors.evidenceUrl)}
              aria-describedby={errors.evidenceUrl ? 'efwv-err-url' : undefined}
              onChange={(e) => updateField('evidenceUrl', e.target.value)}
            />
            {errors.evidenceUrl && (
              <p id="efwv-err-url" className="efwv-field-error">
                {errors.evidenceUrl}
              </p>
            )}
          </div>
        </div>

        <div className="efwv-field efwv-field--spaced">
          <label htmlFor="efwv-rep-summary">What changed or appears closed / unavailable?</label>
          <textarea
            id="efwv-rep-summary"
            rows={3}
            value={form.summary}
            aria-invalid={Boolean(errors.summary)}
            aria-describedby={errors.summary ? 'efwv-err-summary' : undefined}
            onChange={(e) => updateField('summary', e.target.value)}
            placeholder="Describe general observations only (no personal names, phone numbers, or house numbers)."
          />
          {errors.summary && (
            <p id="efwv-err-summary" className="efwv-field-error">
              {errors.summary}
            </p>
          )}
          {summaryRedaction.changed && (
            <p className="efwv-callout efwv-callout--warning efwv-inline-note" role="status">
              <strong>Privacy redaction active:</strong> Stored preview:{' '}
              <code>{summaryRedaction.redacted}</code>
            </p>
          )}
        </div>

        <div className="efwv-field efwv-field--spaced">
          <label htmlFor="efwv-rep-access">Accessibility or queue barrier details (required for inaccessible reports)</label>
          <textarea
            id="efwv-rep-access"
            rows={2}
            value={form.accessibilityImpact}
            aria-invalid={Boolean(errors.accessibilityImpact)}
            aria-describedby={errors.accessibilityImpact ? 'efwv-err-access' : undefined}
            onChange={(e) => updateField('accessibilityImpact', e.target.value)}
            placeholder="e.g. Ramp blocked by cones; steps only at side entrance; no seating."
          />
          {errors.accessibilityImpact && (
            <p id="efwv-err-access" className="efwv-field-error">
              {errors.accessibilityImpact}
            </p>
          )}
          {accessRedaction.changed && (
            <p className="efwv-callout efwv-callout--warning efwv-inline-note" role="status">
              <strong>Privacy redaction active:</strong> Stored preview:{' '}
              <code>{accessRedaction.redacted}</code>
            </p>
          )}
        </div>

        <div className="efwv-checkbox-row">
          <label className="efwv-chip-check" htmlFor="efwv-rep-privacy">
            <input
              id="efwv-rep-privacy"
              type="checkbox"
              checked={form.privacyConfirmed}
              aria-invalid={Boolean(errors.privacyConfirmed)}
              aria-describedby={errors.privacyConfirmed ? 'efwv-err-privacy' : undefined}
              onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
            />
            <span>
              I confirm this report contains no resident names, phone numbers, ration/UDID/ABHA
              numbers, or private addresses.
            </span>
          </label>
          {errors.privacyConfirmed && (
            <p id="efwv-err-privacy" className="efwv-field-error">
              {errors.privacyConfirmed}
            </p>
          )}
        </div>

        <div className="efwv-actions">
          <button type="submit" className="efwv-btn efwv-btn--primary">
            Add unverified report to local queue
          </button>
        </div>

        {noticeMessage && (
          <p className="efwv-callout efwv-callout--info" role="status">
            {noticeMessage}
          </p>
        )}
      </form>

      <div className="efwv-queue-section">
        <div className="efwv-toolbar-row">
          <h3 className="efwv-subheading">
            Queued unverified reports ({filteredReports.length} of {reports.length})
          </h3>
          <div className="efwv-field efwv-field--inline">
            <label htmlFor="efwv-queue-filter">Filter queue status</label>
            <select
              id="efwv-queue-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All queue statuses</option>
              {ALLOWED_QUEUE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {QUEUE_STATUS_META[st]?.label || st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {transitionError && (
          <p className="efwv-callout efwv-callout--danger" role="alert">
            {transitionError}
          </p>
        )}

        {filteredReports.length === 0 ? (
          <p className="efwv-meta">No review-queue items match this filter.</p>
        ) : (
          <div className="efwv-card-list">
            {filteredReports.map((report) => {
              const meta = QUEUE_STATUS_META[report.queueStatus] || QUEUE_STATUS_META.pending_review;
              const isLocal = String(report.id).startsWith('rev-local-');
              const safeEvidence = safeOfficialUrl(report.evidenceUrl);
              return (
                <article key={report.id} className="efwv-queue-card" data-testid="review-queue-item">
                  <div className="efwv-card-header">
                    <div>
                      <h4 className="efwv-card-title">{report.pointName}</h4>
                      <p className="efwv-meta">
                        <strong>{REPORT_TYPE_LABELS[report.reportType] || report.reportType}</strong> ·
                        Observed: {report.observedAt} · Ref: {report.referenceIdMasked || 'none'} ·{' '}
                        {isLocal ? 'Saved locally (not submitted)' : 'Illustrative seed report'}
                      </p>
                    </div>
                    <span className={`efwv-badge efwv-badge--${meta.tone}`}>{meta.label}</span>
                  </div>

                  <p className="efwv-card-body">{report.summary}</p>
                  {report.accessibilityImpact && (
                    <p className="efwv-meta">
                      <strong>Accessibility impact:</strong> {report.accessibilityImpact}
                    </p>
                  )}
                  {safeEvidence && (
                    <p className="efwv-meta">
                      Linked reference:{' '}
                      <a href={safeEvidence} target="_blank" rel="noopener noreferrer">
                        {safeEvidence}
                      </a>
                    </p>
                  )}

                  <div className="efwv-toolbar-row efwv-queue-controls">
                    <div className="efwv-field efwv-field--inline">
                      <label htmlFor={`efwv-triage-${report.id}`}>Local review state (never verifies availability)</label>
                      <select
                        id={`efwv-triage-${report.id}`}
                        value={report.queueStatus}
                        onChange={(e) => handleTriageChange(report.id, e.target.value)}
                      >
                        {ALLOWED_QUEUE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {QUEUE_STATUS_META[st]?.label || st}
                          </option>
                        ))}
                      </select>
                    </div>

                    {isLocal && onDeleteReport && (
                      <button
                        type="button"
                        className="efwv-btn efwv-btn--ghost"
                        onClick={() => onDeleteReport(report.id)}
                      >
                        Delete local report
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
