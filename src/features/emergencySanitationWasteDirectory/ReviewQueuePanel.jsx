import { useMemo, useRef, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DIRECTORY_META,
  REVIEW_REASON_META,
  REVIEW_STATUS_META,
} from './catalog.js';
import {
  buildReviewQueueEntry,
  checkForUnsafeHandlingInstructions,
  detectChangedServiceHours,
  detectDuplicateLocations,
  getReviewReasonLabel,
  transitionReviewQueueStatus,
} from './engine.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  safeOfficialUrl,
} from './privacy.js';
import {
  ALLOWED_REVIEW_STATUSES,
  validateReviewSubmission,
} from './schema.js';
import {
  clearLocalReviewItems,
  deleteLocalReviewItem,
  loadLocalReviewItems,
  persistLocalReviewItems,
  saveLocalReviewItem,
} from './storage.js';

const DEFAULT_FORM = {
  recordId: '',
  reason: 'changed_service_hours',
  reporterRole: '',
  duplicateTargetId: '',
  proposedWindow: '',
  observedDate: DIRECTORY_META.referenceDate,
  evidenceUrl: '',
  referenceId: '',
  summary: '',
  privacyConfirmed: false,
};

export default function ReviewQueuePanel({
  records = [],
  initialQueue = [],
  selectedRecordId = '',
  onSelectRecord,
}) {
  const [seededQueue, setSeededQueue] = useState(initialQueue);
  const [localDrafts, setLocalDrafts] = useState(() => loadLocalReviewItems());
  const [statusFilter, setStatusFilter] = useState('all');
  const [reasonFilter, setReasonFilter] = useState('all');
  const [formOverride, setFormOverride] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState('');
  const [latestEntry, setLatestEntry] = useState(null);
  const formHeadingRef = useRef(null);

  const form = useMemo(
    () => ({
      ...DEFAULT_FORM,
      recordId: formOverride.recordId ?? (selectedRecordId || records[0]?.id || ''),
      ...formOverride,
    }),
    [formOverride, selectedRecordId, records],
  );

  const recordMap = useMemo(
    () => new Map(records.map((r) => [r.id, r])),
    [records],
  );

  const duplicateInfo = useMemo(() => detectDuplicateLocations(records), [records]);
  const changedHours = useMemo(() => detectChangedServiceHours(records), [records]);

  const combinedQueue = useMemo(() => {
    const seededIds = new Set(seededQueue.map((item) => item.id));
    const uniqueLocal = localDrafts.filter((item) => !seededIds.has(item.id));
    return [...uniqueLocal, ...seededQueue];
  }, [localDrafts, seededQueue]);

  const filteredQueue = useMemo(
    () =>
      combinedQueue.filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;
        if (reasonFilter !== 'all' && item.reason !== reasonFilter) return false;
        return true;
      }),
    [combinedQueue, statusFilter, reasonFilter],
  );

  const summaryRedaction = useMemo(
    () => detectSensitiveRedactions(form.summary, { max: 1200, multiline: true }),
    [form.summary],
  );

  const unsafeCheck = useMemo(
    () => checkForUnsafeHandlingInstructions(form.summary),
    [form.summary],
  );

  const maskedRefPreview = useMemo(
    () => maskReferenceId(form.referenceId),
    [form.referenceId],
  );

  const updateField = (name, value) => {
    setFormOverride((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const prefillForRecord = (recordId, reason) => {
    setFormOverride((prev) => ({
      ...prev,
      recordId,
      reason,
      duplicateTargetId:
        reason === 'duplicate_location'
          ? duplicateInfo.matchesById[recordId]?.[0] || ''
          : '',
    }));
    if (typeof onSelectRecord === 'function') onSelectRecord(recordId);
    if (formHeadingRef.current) {
      formHeadingRef.current.focus();
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateReviewSubmission(form);
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setFeedback('Fix the highlighted fields before saving your local review item.');
      return;
    }

    const unsafe = checkForUnsafeHandlingInstructions(form.summary);
    if (!unsafe.safe) {
      setFieldErrors({
        summary:
          'Remove unsafe DIY handling instructions (for example touching hazards or entering sewers). Describe only the listing inaccuracy.',
      });
      setFeedback('Submission paused because the note contains unsafe handling wording.');
      return;
    }

    const entry = buildReviewQueueEntry(form, records);
    const result = saveLocalReviewItem(entry);
    setLocalDrafts(result.items);
    setLatestEntry(entry);
    setFieldErrors({});
    setFormOverride((prev) => ({
      ...DEFAULT_FORM,
      recordId: prev.recordId ?? form.recordId,
      reason: prev.reason ?? 'changed_service_hours',
      reporterRole: prev.reporterRole ?? form.reporterRole,
      observedDate: DIRECTORY_META.referenceDate,
      privacyConfirmed: false,
    }));
    setFeedback(
      result.persistedToDisk
        ? 'Saved redacted review item in your browser queue (NOT SUBMITTED to any government server).'
        : 'Saved redacted review item in session memory (NOT SUBMITTED to any government server).',
    );
  };

  const handleStatusChange = (itemId, nextStatus) => {
    const isSeeded = seededQueue.some((i) => i.id === itemId);
    if (isSeeded) {
      setSeededQueue((prev) => transitionReviewQueueStatus(prev, itemId, nextStatus));
    } else {
      setLocalDrafts((prev) => {
        const next = transitionReviewQueueStatus(prev, itemId, nextStatus);
        persistLocalReviewItems(next);
        return next;
      });
    }
    setFeedback(`Updated local review status to "${REVIEW_STATUS_META[nextStatus]?.label || nextStatus}".`);
  };

  const handleDeleteLocal = (itemId) => {
    const next = deleteLocalReviewItem(itemId);
    setLocalDrafts(next);
    if (latestEntry?.id === itemId) setLatestEntry(null);
    setFeedback('Removed local review item from this browser.');
  };

  const handleClearLocal = () => {
    clearLocalReviewItems();
    setLocalDrafts([]);
    setLatestEntry(null);
    setFeedback('Cleared all user-saved local review items from this browser.');
  };

  return (
    <div className="eswd-stack">
      <div className="eswd-callout eswd-callout--warning" role="note">
        <strong>Local-only review queue (NOT SUBMITTED):</strong> Entries created here are redacted
        for personal data and stored only in this browser. Civic Help Setu does not transmit review
        flags to municipal or disaster authorities, verify reporter identities, or automatically
        overwrite published records.
      </div>

      <section aria-labelledby="eswd-dup-heading" className="eswd-subpanel">
        <h3 id="eswd-dup-heading" className="eswd-subsection-title">
          Detected duplicate locations ({duplicateInfo.clusters.length})
        </h3>
        <p className="eswd-small">
          Automatic normalization compares state, district, ward, and location wording plus explicit
          duplicate links so the same physical site is not displayed with conflicting hours.
        </p>
        {duplicateInfo.clusters.length === 0 ? (
          <p className="eswd-meta">No duplicate location clusters detected in the current dataset.</p>
        ) : (
          <ul className="eswd-list-clean">
            {duplicateInfo.clusters.map((cluster) => (
              <li key={cluster.clusterKey} className="eswd-alert-card">
                <div className="eswd-badge-row">
                  <span className="eswd-badge eswd-badge--warning">≈ Duplicate cluster</span>
                  {cluster.hasHoursMismatch && (
                    <span className="eswd-badge eswd-badge--danger">Hours mismatch</span>
                  )}
                </div>
                <p className="eswd-small">
                  <strong>{cluster.wardLabel}</strong> — {cluster.locationText}
                </p>
                <p className="eswd-meta">
                  Linked listings: {cluster.recordIds.join(' · ')}
                </p>
                <ul className="eswd-compact-list">
                  {cluster.records.map((rec) => (
                    <li key={rec.id}>
                      <strong>{rec.name}</strong> ({rec.id}) —{' '}
                      {rec.serviceWindow?.published
                        ? rec.serviceWindow.windowText
                        : 'Service hours not published'}
                    </li>
                  ))}
                </ul>
                <div className="eswd-actions">
                  <button
                    type="button"
                    className="eswd-btn eswd-btn--secondary"
                    onClick={() => prefillForRecord(cluster.recordIds[0], 'duplicate_location')}
                  >
                    Flag cluster for reconciliation
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="eswd-hours-heading" className="eswd-subpanel">
        <h3 id="eswd-hours-heading" className="eswd-subsection-title">
          Changed service hours log ({changedHours.length})
        </h3>
        <p className="eswd-small">
          Highlights listings whose published hours differ from an earlier notice so readers do not
          rely on outdated opening windows.
        </p>
        {changedHours.length === 0 ? (
          <p className="eswd-meta">No changed service-hour notices recorded.</p>
        ) : (
          <div className="eswd-table-wrap">
            <table className="eswd-table">
              <thead>
                <tr>
                  <th scope="col">Listing</th>
                  <th scope="col">Previous window</th>
                  <th scope="col">Updated window</th>
                  <th scope="col">Change date</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {changedHours.map(({ record, change }) => (
                  <tr key={record.id}>
                    <td>
                      <strong>{record.name}</strong>
                      <div className="eswd-meta">{record.id} · {record.wardLabel}</div>
                    </td>
                    <td>{change.previousWindow || 'Not published'}</td>
                    <td>{change.currentWindow || 'Not published'}</td>
                    <td>{change.changedAt || 'Date unavailable'}</td>
                    <td>
                      <button
                        type="button"
                        className="eswd-link-btn"
                        onClick={() => prefillForRecord(record.id, 'changed_service_hours')}
                      >
                        Report hours update
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="eswd-queue-list-heading" className="eswd-subpanel">
        <div className="eswd-toolbar-row">
          <div>
            <h3 id="eswd-queue-list-heading" className="eswd-subsection-title">
              Review queue ({filteredQueue.length} shown · {localDrafts.length} saved locally)
            </h3>
            <p className="eswd-meta">
              Includes illustrative seeded items plus any redacted flags saved in this browser.
            </p>
          </div>
          {localDrafts.length > 0 && (
            <button
              type="button"
              className="eswd-btn eswd-btn--ghost"
              onClick={handleClearLocal}
            >
              Clear local items
            </button>
          )}
        </div>

        <div className="eswd-filter-grid">
          <div className="eswd-field">
            <label htmlFor="eswd-q-status">Filter by review status</label>
            <select
              id="eswd-q-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {ALLOWED_REVIEW_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {REVIEW_STATUS_META[status]?.label || status}
                </option>
              ))}
            </select>
          </div>
          <div className="eswd-field">
            <label htmlFor="eswd-q-reason">Filter by reason</label>
            <select
              id="eswd-q-reason"
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value)}
            >
              <option value="all">All reasons</option>
              {Object.entries(REVIEW_REASON_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredQueue.length === 0 ? (
          <EmptyState
            compact
            title="No review items match these filters"
            message="Adjust the status or reason filter, or add a new local flag using the form below."
            actionLabel="Reset queue filters"
            onAction={() => {
              setStatusFilter('all');
              setReasonFilter('all');
            }}
          />
        ) : (
          <ul className="eswd-draft-list">
            {filteredQueue.map((item) => {
              const target = recordMap.get(item.recordId);
              const dupTarget = item.duplicateTargetId
                ? recordMap.get(item.duplicateTargetId)
                : null;
              const statusMeta = REVIEW_STATUS_META[item.status] || {
                label: item.status,
                tone: 'neutral',
              };
              const isLocal = localDrafts.some((d) => d.id === item.id);
              const safeUrl = safeOfficialUrl(item.evidenceUrl);

              return (
                <li key={item.id} className="eswd-draft-item">
                  <div className="eswd-badge-row">
                    <span className={`eswd-badge eswd-badge--${statusMeta.tone}`}>
                      {statusMeta.label}
                    </span>
                    <span className="eswd-badge eswd-badge--neutral">
                      {getReviewReasonLabel(item.reason)}
                    </span>
                    <span className="eswd-badge eswd-badge--muted">
                      {isLocal ? 'Local browser draft (NOT SUBMITTED)' : 'Illustrative seeded item'}
                    </span>
                  </div>

                  <p className="eswd-small">
                    <strong>Listing:</strong> {target?.name || item.recordId} ({item.recordId})
                    {dupTarget ? ` ↔ Duplicate of ${dupTarget.name} (${dupTarget.id})` : ''}
                  </p>
                  <p className="eswd-small">{item.summary}</p>
                  {(item.previousWindow || item.proposedWindow) && (
                    <p className="eswd-meta">
                      Service window: {item.previousWindow || 'Not published'} →{' '}
                      {item.proposedWindow || 'Confirm against official notice'}
                    </p>
                  )}
                  <p className="eswd-meta">
                    Role: {item.reporterRole || 'Unspecified'} · Flagged: {item.flaggedAt || 'Date unavailable'}
                    {item.observedDate ? ` · Observed: ${item.observedDate}` : ''}
                    {item.referenceIdMasked ? ` · Ref: ${item.referenceIdMasked}` : ''}
                    {item.checksum ? ` · Checksum: ${item.checksum}` : ''}
                  </p>
                  {safeUrl && (
                    <p className="eswd-meta">
                      Official source URL:{' '}
                      <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                        {safeUrl}
                      </a>
                    </p>
                  )}

                  <div className="eswd-actions">
                    <label className="eswd-inline-label" htmlFor={`eswd-st-${item.id}`}>
                      Local status:
                    </label>
                    <select
                      id={`eswd-st-${item.id}`}
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.id, e.target.value)}
                    >
                      {ALLOWED_REVIEW_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {REVIEW_STATUS_META[st]?.label || st}
                        </option>
                      ))}
                    </select>
                    {isLocal && (
                      <button
                        type="button"
                        className="eswd-btn eswd-btn--ghost"
                        onClick={() => handleDeleteLocal(item.id)}
                      >
                        Delete item
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="eswd-flag-form-heading" className="eswd-subpanel">
        <h3
          id="eswd-flag-form-heading"
          ref={formHeadingRef}
          tabIndex={-1}
          className="eswd-subsection-title"
        >
          Flag an inaccurate listing (local-only review draft)
        </h3>
        <p className="eswd-small">
          Personal details such as phone numbers, emails, Aadhaar/PAN, card IDs, and memo references
          are automatically redacted before saving locally.
        </p>

        <form className="eswd-form" onSubmit={handleSubmit} noValidate>
          <div className="eswd-form-grid">
            <div className="eswd-field">
              <label htmlFor="eswd-f-record">Listing to review</label>
              <select
                id="eswd-f-record"
                value={form.recordId}
                onChange={(e) => updateField('recordId', e.target.value)}
                aria-invalid={Boolean(fieldErrors.recordId)}
                aria-describedby={fieldErrors.recordId ? 'eswd-err-record' : undefined}
              >
                <option value="">Select a listing</option>
                {records.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.name} ({rec.id})
                  </option>
                ))}
              </select>
              {fieldErrors.recordId && (
                <p id="eswd-err-record" className="eswd-field-error">
                  {fieldErrors.recordId}
                </p>
              )}
            </div>

            <div className="eswd-field">
              <label htmlFor="eswd-f-reason">Review reason</label>
              <select
                id="eswd-f-reason"
                value={form.reason}
                onChange={(e) => updateField('reason', e.target.value)}
                aria-invalid={Boolean(fieldErrors.reason)}
                aria-describedby={fieldErrors.reason ? 'eswd-err-reason' : undefined}
              >
                {Object.entries(REVIEW_REASON_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
              {fieldErrors.reason && (
                <p id="eswd-err-reason" className="eswd-field-error">
                  {fieldErrors.reason}
                </p>
              )}
            </div>

            <div className="eswd-field">
              <label htmlFor="eswd-f-role">Your role</label>
              <select
                id="eswd-f-role"
                value={form.reporterRole}
                onChange={(e) => updateField('reporterRole', e.target.value)}
                aria-invalid={Boolean(fieldErrors.reporterRole)}
                aria-describedby={fieldErrors.reporterRole ? 'eswd-err-role' : undefined}
              >
                <option value="">Choose role</option>
                <option value="Official focal point">Official authority focal point</option>
                <option value="Field volunteer">Field volunteer / coordinator</option>
                <option value="Resident">Resident / community member</option>
              </select>
              {fieldErrors.reporterRole && (
                <p id="eswd-err-role" className="eswd-field-error">
                  {fieldErrors.reporterRole}
                </p>
              )}
            </div>

            <div className="eswd-field">
              <label htmlFor="eswd-f-date">Observation / notice date (YYYY-MM-DD)</label>
              <input
                id="eswd-f-date"
                type="text"
                inputMode="numeric"
                placeholder="2026-12-30"
                value={form.observedDate}
                onChange={(e) => updateField('observedDate', e.target.value)}
                aria-invalid={Boolean(fieldErrors.observedDate)}
                aria-describedby={fieldErrors.observedDate ? 'eswd-err-date' : undefined}
              />
              {fieldErrors.observedDate && (
                <p id="eswd-err-date" className="eswd-field-error">
                  {fieldErrors.observedDate}
                </p>
              )}
            </div>
          </div>

          {form.reason === 'duplicate_location' && (
            <div className="eswd-field">
              <label htmlFor="eswd-f-dup">Matching duplicate listing</label>
              <select
                id="eswd-f-dup"
                value={form.duplicateTargetId}
                onChange={(e) => updateField('duplicateTargetId', e.target.value)}
                aria-invalid={Boolean(fieldErrors.duplicateTargetId)}
                aria-describedby={fieldErrors.duplicateTargetId ? 'eswd-err-dup' : undefined}
              >
                <option value="">Select the matching listing</option>
                {records
                  .filter((rec) => rec.id !== form.recordId)
                  .map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.name} ({rec.id} · {rec.wardLabel})
                    </option>
                  ))}
              </select>
              {fieldErrors.duplicateTargetId && (
                <p id="eswd-err-dup" className="eswd-field-error">
                  {fieldErrors.duplicateTargetId}
                </p>
              )}
            </div>
          )}

          {form.reason === 'changed_service_hours' && (
            <div className="eswd-field">
              <label htmlFor="eswd-f-window">Newly announced service hours</label>
              <input
                id="eswd-f-window"
                type="text"
                placeholder="e.g. 07:00–19:00 IST or Hours withdrawn"
                value={form.proposedWindow}
                onChange={(e) => updateField('proposedWindow', e.target.value)}
                aria-invalid={Boolean(fieldErrors.proposedWindow)}
                aria-describedby={fieldErrors.proposedWindow ? 'eswd-err-window' : undefined}
              />
              {fieldErrors.proposedWindow && (
                <p id="eswd-err-window" className="eswd-field-error">
                  {fieldErrors.proposedWindow}
                </p>
              )}
            </div>
          )}

          <div className="eswd-form-grid">
            <div className="eswd-field">
              <label htmlFor="eswd-f-ref">Optional notice / memo reference (masked automatically)</label>
              <input
                id="eswd-f-ref"
                type="text"
                placeholder="e.g. ULB-2026-4410"
                value={form.referenceId}
                onChange={(e) => updateField('referenceId', e.target.value)}
              />
              {maskedRefPreview && (
                <p className="eswd-hint">Stored preview: {maskedRefPreview}</p>
              )}
            </div>

            <div className="eswd-field">
              <label htmlFor="eswd-f-url">Optional official notice URL (http/https)</label>
              <input
                id="eswd-f-url"
                type="url"
                placeholder="https://www.osdma.org/emergency-contacts/"
                value={form.evidenceUrl}
                onChange={(e) => updateField('evidenceUrl', e.target.value)}
                aria-invalid={Boolean(fieldErrors.evidenceUrl)}
                aria-describedby={fieldErrors.evidenceUrl ? 'eswd-err-url' : undefined}
              />
              {fieldErrors.evidenceUrl && (
                <p id="eswd-err-url" className="eswd-field-error">
                  {fieldErrors.evidenceUrl}
                </p>
              )}
            </div>
          </div>

          <div className="eswd-field">
            <label htmlFor="eswd-f-summary">What is inaccurate, duplicated, or changed?</label>
            <textarea
              id="eswd-f-summary"
              rows={3}
              value={form.summary}
              onChange={(e) => updateField('summary', e.target.value)}
              aria-invalid={Boolean(fieldErrors.summary)}
              aria-describedby={fieldErrors.summary ? 'eswd-err-summary' : 'eswd-hint-summary'}
              placeholder="Describe the published notice discrepancy, ward/landmark, or updated hours without personal details."
            />
            <p id="eswd-hint-summary" className="eswd-hint">
              Never add DIY handling instructions for chemicals, sharps, or sewage.
            </p>
            {fieldErrors.summary && (
              <p id="eswd-err-summary" className="eswd-field-error">
                {fieldErrors.summary}
              </p>
            )}
            {summaryRedaction.changed && (
              <p className="eswd-redaction-preview eswd-callout eswd-callout--info" role="status">
                <strong>Privacy redaction active:</strong> Personal data or reference codes will be
                saved as: <span>{summaryRedaction.redacted}</span>
              </p>
            )}
            {!unsafeCheck.safe && (
              <p className="eswd-redaction-preview eswd-callout eswd-callout--danger" role="alert">
                <strong>Safety check:</strong> Remove unsafe handling text (
                {unsafeCheck.violations.map((v) => v.label).join('; ')}). Report hazards to the
                responsible authority instead.
              </p>
            )}
          </div>

          <label className="eswd-checkbox-row" htmlFor="eswd-f-privacy">
            <input
              id="eswd-f-privacy"
              type="checkbox"
              checked={Boolean(form.privacyConfirmed)}
              onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
              aria-invalid={Boolean(fieldErrors.privacyConfirmed)}
              aria-describedby={fieldErrors.privacyConfirmed ? 'eswd-err-privacy' : undefined}
            />
            <span>
              I confirm this draft contains no personal names, phone numbers, Aadhaar/PAN, medical
              details, or private household addresses.
            </span>
          </label>
          {fieldErrors.privacyConfirmed && (
            <p id="eswd-err-privacy" className="eswd-field-error">
              {fieldErrors.privacyConfirmed}
            </p>
          )}

          <div className="eswd-actions">
            <button type="submit" className="eswd-btn eswd-btn--primary">
              Add to local review queue
            </button>
          </div>

          {feedback && (
            <p className="eswd-feedback" role="status" aria-live="polite">
              {feedback}
            </p>
          )}
        </form>

        {latestEntry && (
          <div className="eswd-packet-card" role="status" aria-live="polite">
            <h4>Latest review draft saved (NOT SUBMITTED)</h4>
            <p className="eswd-meta">
              Entry ID: {latestEntry.id} · Checksum: {latestEntry.checksum} · State:{' '}
              {latestEntry.submissionState}
            </p>
            <p className="eswd-small">{latestEntry.summary}</p>
          </div>
        )}
      </section>
    </div>
  );
}
