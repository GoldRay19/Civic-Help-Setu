import { useMemo, useState } from 'react';
import {
  REPORT_TYPE_LABELS,
  REVIEW_STATE_META,
} from './catalog.js';
import {
  buildLocalReportPacket,
  detectReportConflicts,
} from './engine.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  safeOfficialUrl,
} from './privacy.js';
import { ALLOWED_REPORT_TYPES, validateReportDraft } from './schema.js';
import {
  deleteLocalReport,
  saveLocalReport,
  updateLocalReportReviewState,
} from './storage.js';

const INITIAL_DRAFT = (pointId = '') => ({
  pointId,
  reportType: 'closed',
  reporterRole: 'Community member',
  observedDate: '2026-12-30',
  observedWindow: '',
  referenceId: '',
  summary: '',
  evidenceUrl: '',
  privacyConfirmed: false,
});

export default function ReviewQueuePanel({
  points = [],
  reports = [],
  localReportIds = new Set(),
  preselectedPointId = '',
  onReportsChange,
}) {
  const [draft, setDraft] = useState(() => INITIAL_DRAFT(preselectedPointId || points[0]?.id || ''));
  const [lastPreselected, setLastPreselected] = useState(preselectedPointId);
  const [fieldErrors, setFieldErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // all | conflicts | pending_review | needs_official_check

  if (preselectedPointId && preselectedPointId !== lastPreselected) {
    setLastPreselected(preselectedPointId);
    setDraft((prev) => ({ ...prev, pointId: preselectedPointId }));
  }

  const pointMap = useMemo(() => new Map(points.map((p) => [p.id, p])), [points]);
  const conflictAnalysis = useMemo(
    () => detectReportConflicts(reports, points),
    [reports, points],
  );

  const summaryRedaction = useMemo(
    () => detectSensitiveRedactions(draft.summary, { max: 900, multiline: true }),
    [draft.summary],
  );
  const maskedRefPreview = useMemo(
    () => maskReferenceId(draft.referenceId),
    [draft.referenceId],
  );

  const visibleReports = useMemo(() => {
    return reports.filter((r) => {
      if (filterMode === 'conflicts') {
        return Boolean(conflictAnalysis.byPoint.get(r.pointId)?.isConflicting);
      }
      if (filterMode === 'pending_review') return r.reviewState === 'pending_review';
      if (filterMode === 'needs_official_check') return r.reviewState === 'needs_official_check';
      return true;
    });
  }, [reports, filterMode, conflictAnalysis]);

  function updateField(name, value) {
    setDraft((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const validation = validateReportDraft(draft);
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setStatusMessage('Fix the highlighted fields before adding to the local review queue.');
      return;
    }
    const targetPoint = pointMap.get(draft.pointId) || null;
    const packet = buildLocalReportPacket(draft, targetPoint);
    const result = saveLocalReport(packet);
    setFieldErrors({});
    setStatusMessage(
      result.persistedToDisk
        ? 'Added redacted report to your local review queue (NOT submitted to government servers and NOT shown as confirmed availability).'
        : 'Added redacted report in memory for this session (local storage unavailable; NOT shown as confirmed availability).',
    );
    setDraft((prev) => ({
      ...INITIAL_DRAFT(prev.pointId),
    }));
    if (onReportsChange) onReportsChange(result.reports);
  }

  function handleTriage(id, nextState) {
    const updated = updateLocalReportReviewState(
      id,
      nextState,
      `Local triage updated to ${REVIEW_STATE_META[nextState]?.label || nextState}. Official notice still required to change availability.`,
    );
    if (onReportsChange) onReportsChange(updated);
    setStatusMessage('Updated local triage status. Confirmed availability remains unchanged.');
  }

  function handleDelete(id) {
    const updated = deleteLocalReport(id);
    if (onReportsChange) onReportsChange(updated);
    setStatusMessage('Removed local report from your browser review queue.');
  }

  return (
    <div className="efwd-panel">
      <h2 className="efwd-section-title">Unverified Closure &amp; Inaccessibility Review Queue</h2>
      <p className="efwd-lead">
        Reports listed here are strictly segregated from confirmed directory availability.
        Civic Help Setu never promotes an unverified report to confirmed status without an
        official agency notice.
      </p>

      <div className="efwd-callout efwd-callout--warning" role="note">
        <strong>Local-only review workflow:</strong> Submissions stay in your browser
        (<code>NOT_SUBMITTED_LOCAL_ONLY</code>). Do not include names, phone numbers, Aadhaar,
        ration card IDs, or medical information. Automatic redaction masks sensitive strings
        before saving locally.
      </div>

      {conflictAnalysis.conflictingPointCount > 0 && (
        <div className="efwd-callout efwd-callout--danger" role="status" aria-live="polite">
          <strong>
            {conflictAnalysis.conflictingPointCount} distribution point
            {conflictAnalysis.conflictingPointCount === 1 ? '' : 's'} with conflicting signals:
          </strong>
          <ul>
            {[...conflictAnalysis.byPoint.values()]
              .filter((g) => g.isConflicting)
              .map((g) => (
                <li key={g.pointId}>
                  <strong>{pointMap.get(g.pointId)?.name || g.pointId}:</strong>{' '}
                  {g.reasons.join(' ')}
                </li>
              ))}
          </ul>
        </div>
      )}

      <div className="efwd-box-alt">
        <div className="efwd-toolbar-row">
          <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
            Queued Unverified Reports ({visibleReports.length} of {reports.length})
          </h3>
          <div className="efwd-field" style={{ maxWidth: 260 }}>
            <label htmlFor="efwd-queue-filter">Filter queue</label>
            <select
              id="efwd-queue-filter"
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value)}
            >
              <option value="all">All reports ({reports.length})</option>
              <option value="conflicts">Conflicting points only</option>
              <option value="pending_review">Pending authority review</option>
              <option value="needs_official_check">Flagged for official check</option>
            </select>
          </div>
        </div>

        {visibleReports.length === 0 ? (
          <p className="efwd-small">No review-queue reports match the current filter.</p>
        ) : (
          <div className="efwd-card-list" style={{ marginTop: '0.75rem' }}>
            {visibleReports.map((report) => {
              const conflict = conflictAnalysis.byPoint.get(report.pointId);
              const isLocal = localReportIds.has(report.id);
              const reviewMeta = REVIEW_STATE_META[report.reviewState] || REVIEW_STATE_META.pending_review;
              const safeEvidence = safeOfficialUrl(report.evidenceUrl);
              return (
                <article
                  key={report.id}
                  className={`efwd-card efwd-card--${conflict?.isConflicting ? 'danger' : 'warning'}`}
                  aria-label={`Unverified report for ${report.pointName}`}
                >
                  <div className="efwd-badge-row">
                    <span className="efwd-badge efwd-badge--warning">
                      UNVERIFIED — NOT CONFIRMED AVAILABILITY
                    </span>
                    <span className={`efwd-badge efwd-badge--${reviewMeta.tone}`}>
                      {reviewMeta.label}
                    </span>
                    <span className="efwd-badge efwd-badge--info">
                      {REPORT_TYPE_LABELS[report.reportType] || report.reportType}
                    </span>
                    {conflict?.isConflicting && (
                      <span className="efwd-badge efwd-badge--danger">Conflicting reports</span>
                    )}
                    {isLocal && (
                      <span className="efwd-badge efwd-badge--muted">Local browser draft</span>
                    )}
                  </div>

                  <h4 className="efwd-card-title">{report.pointName}</h4>
                  <p className="efwd-meta">
                    Role: {report.reporterRole} · Observed: {report.observedAt}
                    {report.referenceIdMasked ? ` · Ref: ${report.referenceIdMasked}` : ''}
                  </p>
                  {report.observedWindow && (
                    <p className="efwd-small">
                      <strong>Reported window:</strong> {report.observedWindow} (unverified — official window remains separate)
                    </p>
                  )}
                  <p className="efwd-small">{report.summary}</p>
                  {report.reviewerNote && (
                    <p className="efwd-meta">
                      <strong>Triage note:</strong> {report.reviewerNote}
                    </p>
                  )}
                  {safeEvidence && (
                    <p className="efwd-small">
                      Evidence link:{' '}
                      <a href={safeEvidence} target="_blank" rel="noopener noreferrer">
                        {safeEvidence}
                      </a>
                    </p>
                  )}
                  {isLocal && (
                    <div className="efwd-actions">
                      <button
                        type="button"
                        className="efwd-btn efwd-btn--secondary"
                        onClick={() => handleTriage(report.id, 'needs_official_check')}
                      >
                        Flag for official check
                      </button>
                      <button
                        type="button"
                        className="efwd-btn efwd-btn--secondary"
                        onClick={() => handleTriage(report.id, 'archived_local')}
                      >
                        Archive local note
                      </button>
                      <button
                        type="button"
                        className="efwd-btn efwd-btn--ghost"
                        onClick={() => handleDelete(report.id)}
                      >
                        Delete report
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <h3 style={{ marginTop: '1.25rem', fontSize: '1.12rem' }}>
        Submit a Report to the Local Review Queue
      </h3>
      <form className="efwd-form" onSubmit={handleSubmit} noValidate>
        <div className="efwd-form-grid">
          <div className="efwd-field">
            <label htmlFor="efwd-report-point">Distribution point</label>
            <select
              id="efwd-report-point"
              value={draft.pointId}
              aria-invalid={Boolean(fieldErrors.pointId)}
              aria-describedby={fieldErrors.pointId ? 'efwd-err-point' : undefined}
              onChange={(e) => updateField('pointId', e.target.value)}
            >
              <option value="">Select a point...</option>
              {points.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.jurisdiction})
                </option>
              ))}
            </select>
            {fieldErrors.pointId && (
              <p id="efwd-err-point" className="efwd-field-error">
                {fieldErrors.pointId}
              </p>
            )}
          </div>

          <div className="efwd-field">
            <label htmlFor="efwd-report-type">Issue observed</label>
            <select
              id="efwd-report-type"
              value={draft.reportType}
              aria-invalid={Boolean(fieldErrors.reportType)}
              aria-describedby={fieldErrors.reportType ? 'efwd-err-type' : undefined}
              onChange={(e) => updateField('reportType', e.target.value)}
            >
              {ALLOWED_REPORT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {REPORT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
            {fieldErrors.reportType && (
              <p id="efwd-err-type" className="efwd-field-error">
                {fieldErrors.reportType}
              </p>
            )}
          </div>

          <div className="efwd-field">
            <label htmlFor="efwd-report-role">Your role</label>
            <select
              id="efwd-report-role"
              value={draft.reporterRole}
              aria-invalid={Boolean(fieldErrors.reporterRole)}
              aria-describedby={fieldErrors.reporterRole ? 'efwd-err-role' : undefined}
              onChange={(e) => updateField('reporterRole', e.target.value)}
            >
              <option value="Community member">Community member</option>
              <option value="Local volunteer coordinator">Local volunteer coordinator</option>
              <option value="Municipal / block staff">Municipal / block staff</option>
            </select>
            {fieldErrors.reporterRole && (
              <p id="efwd-err-role" className="efwd-field-error">
                {fieldErrors.reporterRole}
              </p>
            )}
          </div>

          <div className="efwd-field">
            <label htmlFor="efwd-report-date">Observation date (YYYY-MM-DD)</label>
            <input
              id="efwd-report-date"
              type="text"
              value={draft.observedDate}
              placeholder="2026-12-30"
              aria-invalid={Boolean(fieldErrors.observedDate)}
              aria-describedby={fieldErrors.observedDate ? 'efwd-err-date' : undefined}
              onChange={(e) => updateField('observedDate', e.target.value)}
            />
            {fieldErrors.observedDate && (
              <p id="efwd-err-date" className="efwd-field-error">
                {fieldErrors.observedDate}
              </p>
            )}
          </div>
        </div>

        <div className="efwd-form-grid">
          <div className="efwd-field">
            <label htmlFor="efwd-report-window">
              Observed service window {draft.reportType === 'timing_changed' ? '(required)' : '(optional)'}
            </label>
            <input
              id="efwd-report-window"
              type="text"
              value={draft.observedWindow}
              placeholder="e.g., 08:00–11:00"
              aria-invalid={Boolean(fieldErrors.observedWindow)}
              aria-describedby={fieldErrors.observedWindow ? 'efwd-err-window' : undefined}
              onChange={(e) => updateField('observedWindow', e.target.value)}
            />
            {fieldErrors.observedWindow && (
              <p id="efwd-err-window" className="efwd-field-error">
                {fieldErrors.observedWindow}
              </p>
            )}
          </div>

          <div className="efwd-field">
            <label htmlFor="efwd-report-ref">Local notice / memo reference (optional, masked)</label>
            <input
              id="efwd-report-ref"
              type="text"
              value={draft.referenceId}
              placeholder="e.g., DDMA-2026-1234"
              onChange={(e) => updateField('referenceId', e.target.value)}
            />
            {maskedRefPreview && (
              <p className="efwd-hint">Stored preview: {maskedRefPreview}</p>
            )}
          </div>

          <div className="efwd-field">
            <label htmlFor="efwd-report-url">Official notice URL (optional)</label>
            <input
              id="efwd-report-url"
              type="url"
              value={draft.evidenceUrl}
              placeholder="https://..."
              aria-invalid={Boolean(fieldErrors.evidenceUrl)}
              aria-describedby={fieldErrors.evidenceUrl ? 'efwd-err-url' : undefined}
              onChange={(e) => updateField('evidenceUrl', e.target.value)}
            />
            {fieldErrors.evidenceUrl && (
              <p id="efwd-err-url" className="efwd-field-error">
                {fieldErrors.evidenceUrl}
              </p>
            )}
          </div>
        </div>

        <div className="efwd-field">
          <label htmlFor="efwd-report-summary">
            What did you observe? (No names, phones, Aadhaar, or ration card numbers)
          </label>
          <textarea
            id="efwd-report-summary"
            rows={3}
            value={draft.summary}
            aria-invalid={Boolean(fieldErrors.summary)}
            aria-describedby={fieldErrors.summary ? 'efwd-err-summary' : undefined}
            onChange={(e) => updateField('summary', e.target.value)}
          />
          {fieldErrors.summary && (
            <p id="efwd-err-summary" className="efwd-field-error">
              {fieldErrors.summary}
            </p>
          )}
          {summaryRedaction.changed && (
            <p className="efwd-hint" role="status" aria-live="polite">
              <strong>Privacy redaction active:</strong> {summaryRedaction.redacted}
            </p>
          )}
        </div>

        <label className="efwd-checkbox-row" htmlFor="efwd-report-privacy">
          <input
            id="efwd-report-privacy"
            type="checkbox"
            checked={draft.privacyConfirmed}
            aria-invalid={Boolean(fieldErrors.privacyConfirmed)}
            aria-describedby={fieldErrors.privacyConfirmed ? 'efwd-err-privacy' : undefined}
            onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
          />
          <span>
            I confirm this report contains no personal names, phone numbers, Aadhaar, ration card
            IDs, or medical identities.
          </span>
        </label>
        {fieldErrors.privacyConfirmed && (
          <p id="efwd-err-privacy" className="efwd-field-error">
            {fieldErrors.privacyConfirmed}
          </p>
        )}

        <div className="efwd-actions">
          <button type="submit" className="efwd-btn efwd-btn--primary">
            Add redacted report to review queue
          </button>
        </div>

        {statusMessage && (
          <p className="efwd-feedback" role="status" aria-live="polite">
            {statusMessage}
          </p>
        )}
      </form>
    </div>
  );
}
