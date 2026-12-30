import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  BARRIER_CATEGORIES,
  FOLLOWUP_STATUS_META,
  WORKFLOW_META,
} from './catalog.js';
import { validateFollowUpUpdate } from './schema.js';
import {
  appendFollowUpUpdate,
  clearLocalReports,
  deleteLocalReport,
} from './storage.js';

const BARRIER_LABELS = new Map(BARRIER_CATEGORIES.map((b) => [b.id, b.label]));

export default function FollowUpTracker({ localReports = [], onReportsChange = null }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchRef, setSearchRef] = useState('');
  const [activeEditId, setActiveEditId] = useState('');
  const [updateForm, setUpdateForm] = useState({
    status: 'submitted_externally',
    updateDate: WORKFLOW_META.referenceDate,
    externalReference: '',
    note: '',
  });
  const [editErrors, setEditErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  const filtered = useMemo(() => {
    const q = searchRef.trim().toLowerCase();
    return localReports.filter((rep) => {
      if (statusFilter !== 'all' && rep.followupStatus !== statusFilter) return false;
      if (q) {
        const hay = `${rep.referenceCode} ${rep.shelterName} ${rep.approximateArea}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [localReports, statusFilter, searchRef]);

  function openFollowUp(report) {
    setActiveEditId(report.id);
    setUpdateForm({
      status: report.followupStatus === 'draft_local' ? 'submitted_externally' : report.followupStatus,
      updateDate: WORKFLOW_META.referenceDate,
      externalReference: '',
      note: '',
    });
    setEditErrors({});
    setFeedback('');
  }

  function submitFollowUp(e, reportId) {
    e.preventDefault();
    const validation = validateFollowUpUpdate(updateForm);
    if (!validation.valid) {
      setEditErrors(validation.fieldErrors);
      return;
    }
    const result = appendFollowUpUpdate(reportId, updateForm);
    setActiveEditId('');
    setEditErrors({});
    setFeedback('Follow-up update saved locally (external references masked to last 4 digits).');
    if (typeof onReportsChange === 'function') {
      onReportsChange(result.reports);
    }
  }

  function handleDelete(reportId) {
    const next = deleteLocalReport(reportId);
    setFeedback('Local tracking record deleted from this device.');
    if (typeof onReportsChange === 'function') {
      onReportsChange(next);
    }
  }

  function handleClearAll() {
    clearLocalReports();
    setFeedback('All local tracking records cleared from this device.');
    if (typeof onReportsChange === 'function') {
      onReportsChange([]);
    }
  }

  return (
    <section aria-labelledby="esab-tracker-heading">
      <h2 id="esab-tracker-heading" className="esab-section-title">
        Follow-up reference tracker (local only)
      </h2>
      <p className="esab-lead">
        Track the status of reports you prepared on this device. <code>LOCAL-ESAB-</code> codes
        are personal reminders only — never official government docket numbers. Official portal
        references you enter are masked so only the last 4 characters appear.
      </p>

      <div className="esab-filters">
        <div className="esab-form-grid">
          <div className="esab-field">
            <label htmlFor="esab-track-search">Search local reference or shelter</label>
            <input
              id="esab-track-search"
              type="search"
              value={searchRef}
              onChange={(e) => setSearchRef(e.target.value)}
              placeholder="e.g., LOCAL-ESAB- or Ward 4"
            />
          </div>
          <div className="esab-field">
            <label htmlFor="esab-track-status">Follow-up status</label>
            <select
              id="esab-track-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {Object.entries(FOLLOWUP_STATUS_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {localReports.length > 0 && (
          <div className="esab-actions-row">
            <span className="esab-meta-line">
              Saved local reports ({localReports.length}) · Showing {filtered.length}
            </span>
            <button type="button" className="esab-btn" onClick={handleClearAll}>
              Clear all local records
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <p className="esab-status-banner" role="status" aria-live="polite">
          {feedback}
        </p>
      )}

      {localReports.length === 0 ? (
        <EmptyState
          title="No local follow-up records yet"
          message="Create a redacted barrier report in the Document Barrier tab to generate a local tracking reference (LOCAL-ESAB-...) and log follow-up steps."
          provenanceNote="Saved records stay only in this browser and are never submitted automatically."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No saved records match this filter"
          message="Try clearing the search box or switching the follow-up status filter."
          actionLabel="Reset tracker filters"
          onAction={() => {
            setSearchRef('');
            setStatusFilter('all');
          }}
        />
      ) : (
        <ul className="esab-card-list">
          {filtered.map((rep) => {
            const statusMeta = FOLLOWUP_STATUS_META[rep.followupStatus] || FOLLOWUP_STATUS_META.draft_local;
            const isEditing = activeEditId === rep.id;
            return (
              <li key={rep.id} className="esab-card">
                <div className="esab-card-head">
                  <div>
                    <h3 className="esab-card-title">
                      <code>{rep.referenceCode}</code> — {rep.shelterName}
                    </h3>
                    <p className="esab-meta-line">
                      {BARRIER_LABELS.get(rep.barrierCategory) || rep.barrierCategory} · Observed{' '}
                      {rep.observedDate} · {rep.approximateArea}
                    </p>
                  </div>
                  <span className={`esab-badge esab-badge--${statusMeta.tone}`}>
                    {statusMeta.label}
                  </span>
                </div>

                <p className="esab-body-text">{rep.summary}</p>
                <p className="esab-meta-line">
                  Submission state: <strong>NOT SUBMITTED (local only)</strong>
                  {rep.externalReferenceMasked ? (
                    <>
                      {' '}
                      · External ref: <code>{rep.externalReferenceMasked}</code>
                    </>
                  ) : null}
                  {rep.duplicateMatchCount > 0
                    ? ` · Duplicate match (${rep.duplicateMatchCount})`
                    : ''}
                  {rep.contradictionDetected ? ' · Contradictory claim flagged' : ''}
                </p>

                {Array.isArray(rep.followupLog) && rep.followupLog.length > 0 && (
                  <div className="esab-subpanel">
                    <h4>Follow-up history ({rep.followupLog.length})</h4>
                    <ul className="esab-log-list">
                      {rep.followupLog.map((entry) => (
                        <li key={entry.id}>
                          <strong>{entry.date}</strong> —{' '}
                          {FOLLOWUP_STATUS_META[entry.status]?.label || entry.status}: {entry.note}
                          {entry.externalReferenceMasked ? (
                            <>
                              {' '}
                              (ref <code>{entry.externalReferenceMasked}</code>)
                            </>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="esab-actions-row">
                  <button
                    type="button"
                    className="esab-btn esab-btn--primary"
                    onClick={() => (isEditing ? setActiveEditId('') : openFollowUp(rep))}
                  >
                    {isEditing ? 'Close update form' : 'Log follow-up update'}
                  </button>
                  <button
                    type="button"
                    className="esab-btn"
                    onClick={() => handleDelete(rep.id)}
                  >
                    Delete record
                  </button>
                </div>

                {isEditing && (
                  <form
                    className="esab-subpanel"
                    onSubmit={(e) => submitFollowUp(e, rep.id)}
                    noValidate
                  >
                    <div className="esab-form-grid">
                      <div className="esab-field">
                        <label htmlFor={`fu-status-${rep.id}`}>New status</label>
                        <select
                          id={`fu-status-${rep.id}`}
                          value={updateForm.status}
                          onChange={(e) =>
                            setUpdateForm((p) => ({ ...p, status: e.target.value }))
                          }
                        >
                          {Object.entries(FOLLOWUP_STATUS_META).map(([key, meta]) => (
                            <option key={key} value={key}>
                              {meta.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="esab-field">
                        <label htmlFor={`fu-date-${rep.id}`}>Update date</label>
                        <input
                          id={`fu-date-${rep.id}`}
                          type="date"
                          value={updateForm.updateDate}
                          onChange={(e) =>
                            setUpdateForm((p) => ({ ...p, updateDate: e.target.value }))
                          }
                          aria-invalid={Boolean(editErrors.updateDate)}
                        />
                        {editErrors.updateDate && (
                          <p className="esab-field-error">{editErrors.updateDate}</p>
                        )}
                      </div>
                      <div className="esab-field">
                        <label htmlFor={`fu-ext-${rep.id}`}>Official portal ref (masked)</label>
                        <input
                          id={`fu-ext-${rep.id}`}
                          type="text"
                          value={updateForm.externalReference}
                          onChange={(e) =>
                            setUpdateForm((p) => ({ ...p, externalReference: e.target.value }))
                          }
                          placeholder="Stored as ••••1234"
                        />
                      </div>
                    </div>
                    <div className="esab-field">
                      <label htmlFor={`fu-note-${rep.id}`}>Redacted follow-up note *</label>
                      <textarea
                        id={`fu-note-${rep.id}`}
                        rows={2}
                        value={updateForm.note}
                        onChange={(e) =>
                          setUpdateForm((p) => ({ ...p, note: e.target.value }))
                        }
                        placeholder="Record status response or escalation step without personal info."
                        aria-invalid={Boolean(editErrors.note)}
                      />
                      {editErrors.note && <p className="esab-field-error">{editErrors.note}</p>}
                    </div>
                    <button type="submit" className="esab-btn esab-btn--primary">
                      Save follow-up update
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
