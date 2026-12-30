/**
 * @file IngestionAndEditorialPanels.jsx
 * @description Source ingestion pipeline panel (validation, deduplication,
 * stale-record & conflict detection), segregated user-submitted observations
 * lane, and role-aware human editorial review queue (#5621).
 */

import { useEffect, useState } from 'react';
import { getCurrentActor, roleOf, subscribeActor } from '../../services/accessControl.js';
import { AUTHORITIES, JURISDICTIONS, PROGRAMMES, SAMPLE_INGESTION_BATCH } from './catalog.js';
import {
  applyEditorialDecision,
  flagForEditorialReview,
  submitUserObservation,
} from './engine.js';
import { ingestSourceBatch } from './ingestion.js';
import {
  EDITORIAL_DECISIONS,
  EDITORIAL_FLAG_REASONS,
  OBSERVATION_CATEGORIES,
} from './schema.js';

const EMPTY_OBS = {
  jurisdictionKey: 'MH/Pune/PMPML-REF',
  programmeId: 'prog-student-pass',
  category: 'signage_mismatch',
  observedDate: '2026-12-30',
  summary: '',
  sourceNote: '',
};

const EMPTY_FLAG = {
  jurisdictionKey: 'KA/Bengaluru Urban/BMTC',
  targetId: 'doc-ka-bmtc-ac-v1a',
  reason: 'legal_ambiguity',
  summary: '',
};

export default function IngestionAndEditorialPanels({
  allDocuments,
  allRules,
  observations,
  editorialQueue,
  auditLog,
  lastIngestionReport,
  referenceDate,
  onSaveIngestionReport,
  onAddObservation,
  onAddEditorialFlag,
  onApplyEditorialDecision,
  onAnnounce,
}) {
  const [actor, setActor] = useState(() => getCurrentActor());
  const [payloadText, setPayloadText] = useState(() =>
    JSON.stringify(SAMPLE_INGESTION_BATCH, null, 2),
  );
  const [ingestError, setIngestError] = useState('');

  const [obsForm, setObsForm] = useState(EMPTY_OBS);
  const [obsErrors, setObsErrors] = useState([]);
  const [obsMessage, setObsMessage] = useState('');

  const [flagForm, setFlagForm] = useState(EMPTY_FLAG);
  const [flagMessage, setFlagMessage] = useState('');
  const [rationales, setRationales] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState('');

  useEffect(() => {
    const unsub = subscribeActor(() => setActor(getCurrentActor()));
    return unsub;
  }, []);

  const isAdmin = roleOf(actor) === 'admin';

  const handleRunIngestion = () => {
    setIngestError('');
    let parsed;
    try {
      parsed = JSON.parse(payloadText);
    } catch {
      setIngestError('Invalid JSON payload. Check syntax and try again.');
      return;
    }

    const report = ingestSourceBatch(parsed, {
      existingDocuments: allDocuments,
      existingRules: allRules,
      authorities: AUTHORITIES,
      programmes: PROGRAMMES,
      jurisdictions: JURISDICTIONS,
      existingQueue: editorialQueue,
      referenceDate,
      nowIso: `${referenceDate}T12:00:00Z`,
    });

    onSaveIngestionReport(report);
    const summaryMsg = `Ingestion processed ${report.summary.totalInput} record(s): ${report.summary.acceptedCount} accepted, ${report.summary.updateCandidateCount} update candidate(s), ${report.summary.duplicateCount} duplicate(s), ${report.summary.rejectedCount} rejected.`;
    onAnnounce?.(summaryMsg);
  };

  const handleLoadSample = () => {
    setPayloadText(JSON.stringify(SAMPLE_INGESTION_BATCH, null, 2));
    setIngestError('');
  };

  const handleObservationSubmit = (e) => {
    e.preventDefault();
    setObsMessage('');
    const result = submitUserObservation(obsForm, observations, {
      nowIso: `${referenceDate}T12:00:00Z`,
    });
    if (!result.ok) {
      setObsErrors(result.errors);
      return;
    }
    setObsErrors([]);
    onAddObservation(result.observation);
    setObsForm(EMPTY_OBS);
    const msg = [
      `Saved ${result.observation.observationId} in the separate User Observations lane (NOT merged into authority records).`,
      result.redacted ? 'Sensitive identifiers were automatically redacted.' : '',
      result.isDuplicate ? 'Warning: similar observation already recorded.' : '',
    ]
      .filter(Boolean)
      .join(' ');
    setObsMessage(msg);
    onAnnounce?.(msg);
  };

  const handleFlagSubmit = (e) => {
    e.preventDefault();
    setFlagMessage('');
    const result = flagForEditorialReview(
      {
        targetIds: [flagForm.targetId],
        jurisdictionKey: flagForm.jurisdictionKey,
        reason: flagForm.reason,
        summary: flagForm.summary,
      },
      editorialQueue,
      { nowIso: `${referenceDate}T12:00:00Z` },
    );
    if (!result.ok) {
      setFlagMessage(result.error);
      return;
    }
    onAddEditorialFlag(result.item);
    setFlagForm({ ...EMPTY_FLAG });
    const msg = `Queued ${result.item.reviewId} for human editorial review (${result.item.reason}).`;
    setFlagMessage(msg);
    onAnnounce?.(msg);
  };

  const handleDecision = (item, decision) => {
    const res = applyEditorialDecision(item, decision, {
      actor,
      rationale: rationales[item.reviewId] || '',
      nowIso: `${referenceDate}T12:00:00Z`,
    });
    if (!res.ok) {
      setReviewFeedback(res.error);
      return;
    }
    onApplyEditorialDecision(res.updatedItem, res.auditEvent);
    const msg = `Recorded "${decision}" for ${item.reviewId}. Shared catalog updates happen via reviewed PR.`;
    setReviewFeedback(msg);
    onAnnounce?.(msg);
  };

  return (
    <div className="dtcp-stack">
      <section className="dtcp-card" aria-labelledby="dtcp-ingest-heading">
        <div className="dtcp-row-between">
          <div>
            <h2 id="dtcp-ingest-heading" className="dtcp-section-title">
              Source Ingestion, Deduplication &amp; Staleness Console
            </h2>
            <p className="dtcp-muted">
              Validates HTTPS official URLs, date ordering, required provenance fields, and
              personal-data absence before classifying exact duplicates, update candidates,
              stale records (&gt;180d), and overlapping rule conflicts.
            </p>
          </div>
          <button type="button" className="dtcp-btn dtcp-btn--ghost" onClick={handleLoadSample}>
            Load sample batch
          </button>
        </div>

        <div className="dtcp-field">
          <label htmlFor="dtcp-ingest-json">Incoming Circular Batch (JSON)</label>
          <textarea
            id="dtcp-ingest-json"
            rows={8}
            className="dtcp-textarea-code"
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
          />
        </div>
        <div className="dtcp-toolbar">
          <button type="button" className="dtcp-btn dtcp-btn--primary" onClick={handleRunIngestion}>
            Run Ingestion Pipeline
          </button>
        </div>

        {ingestError && (
          <div className="dtcp-alert dtcp-alert--danger" role="alert">
            {ingestError}
          </div>
        )}

        {lastIngestionReport && (
          <div className="dtcp-subpanel" role="status">
            <h3 className="dtcp-subtitle">Latest Ingestion Report</h3>
            <p className="dtcp-text">
              Input: <strong>{lastIngestionReport.summary.totalInput}</strong> · Accepted:{' '}
              <strong>{lastIngestionReport.summary.acceptedCount}</strong> · Update candidates:{' '}
              <strong>{lastIngestionReport.summary.updateCandidateCount}</strong> · Duplicates:{' '}
              <strong>{lastIngestionReport.summary.duplicateCount}</strong> · Rejected:{' '}
              <strong>{lastIngestionReport.summary.rejectedCount}</strong> · Stale flags:{' '}
              <strong>{lastIngestionReport.summary.staleCount}</strong> · Conflicts:{' '}
              <strong>{lastIngestionReport.summary.conflictCount}</strong>
            </p>
            {lastIngestionReport.rejected.length > 0 && (
              <div className="dtcp-alert dtcp-alert--danger">
                <strong>Rejected payloads:</strong>
                <ul className="dtcp-list">
                  {lastIngestionReport.rejected.map((r) => (
                    <li key={`${r.documentId}-${r.circularNumber}`}>
                      <code>{r.documentId}</code>: {r.errors.join(' ')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {lastIngestionReport.duplicates.length > 0 && (
              <div className="dtcp-alert dtcp-alert--warn">
                <strong>Duplicates suppressed:</strong>
                <ul className="dtcp-list">
                  {lastIngestionReport.duplicates.map((d) => (
                    <li key={`${d.documentId}-${d.fingerprint}`}>
                      <code>{d.documentId}</code> ({d.classification}) — {d.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="dtcp-card dtcp-card--observation" aria-labelledby="dtcp-obs-heading">
        <div className="dtcp-row-between">
          <div>
            <h2 id="dtcp-obs-heading" className="dtcp-section-title">
              User-Submitted Observations (Segregated Lane)
            </h2>
            <p className="dtcp-muted">
              <span className="dtcp-lane-tag dtcp-lane-tag--observation">
                Unverified Observation — NOT Authority Published
              </span>{' '}
              Stored separately from official circulars and rules. Do not enter Aadhaar, PAN,
              phone numbers, emails, pass numbers, or passenger names; sensitive tokens are
              automatically redacted.
            </p>
          </div>
        </div>

        <form onSubmit={handleObservationSubmit} className="dtcp-stack-sm">
          <div className="dtcp-filter-grid">
            <div className="dtcp-field">
              <label htmlFor="dtcp-obs-jur">Jurisdiction</label>
              <select
                id="dtcp-obs-jur"
                value={obsForm.jurisdictionKey}
                onChange={(e) => setObsForm({ ...obsForm, jurisdictionKey: e.target.value })}
              >
                {JURISDICTIONS.map((j) => (
                  <option key={j.jurisdictionKey} value={j.jurisdictionKey}>
                    {j.jurisdictionKey} ({j.district})
                  </option>
                ))}
              </select>
            </div>
            <div className="dtcp-field">
              <label htmlFor="dtcp-obs-prog">Programme</label>
              <select
                id="dtcp-obs-prog"
                value={obsForm.programmeId}
                onChange={(e) => setObsForm({ ...obsForm, programmeId: e.target.value })}
              >
                {PROGRAMMES.map((p) => (
                  <option key={p.programmeId} value={p.programmeId}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="dtcp-field">
              <label htmlFor="dtcp-obs-cat">Observation Category</label>
              <select
                id="dtcp-obs-cat"
                value={obsForm.category}
                onChange={(e) => setObsForm({ ...obsForm, category: e.target.value })}
              >
                {OBSERVATION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="dtcp-field">
              <label htmlFor="dtcp-obs-date">Observed Date</label>
              <input
                id="dtcp-obs-date"
                type="date"
                value={obsForm.observedDate}
                onChange={(e) => setObsForm({ ...obsForm, observedDate: e.target.value })}
              />
            </div>
          </div>

          <div className="dtcp-field">
            <label htmlFor="dtcp-obs-summary">Factual observation (no personal data)</label>
            <textarea
              id="dtcp-obs-summary"
              rows={3}
              value={obsForm.summary}
              onChange={(e) => setObsForm({ ...obsForm, summary: e.target.value })}
              placeholder="Example: Station notice board displayed two conflicting renewal cutoff dates."
            />
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-obs-note">Public source context (optional)</label>
            <input
              id="dtcp-obs-note"
              type="text"
              value={obsForm.sourceNote}
              onChange={(e) => setObsForm({ ...obsForm, sourceNote: e.target.value })}
              placeholder="Example: Public bus depot display board"
            />
          </div>

          {obsErrors.length > 0 && (
            <div className="dtcp-alert dtcp-alert--danger" role="alert">
              <ul className="dtcp-list">
                {obsErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}
          {obsMessage && (
            <p className="dtcp-note-sm" role="status">
              {obsMessage}
            </p>
          )}
          <div>
            <button type="submit" className="dtcp-btn dtcp-btn--primary">
              Record Separate User Observation
            </button>
          </div>
        </form>

        <div className="dtcp-table-wrap">
          <table className="dtcp-table">
            <caption>User-submitted observations kept strictly separate from authority records</caption>
            <thead>
              <tr>
                <th scope="col">ID &amp; Lane</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Observed Date</th>
                <th scope="col">Category</th>
                <th scope="col">Summary</th>
              </tr>
            </thead>
            <tbody>
              {observations.map((obs) => (
                <tr key={obs.observationId}>
                  <th scope="row">
                    <div>{obs.observationId}</div>
                    <small className="dtcp-muted">Unverified</small>
                  </th>
                  <td>{obs.jurisdictionKey}</td>
                  <td>{obs.observedDate}</td>
                  <td>{obs.category.replace(/_/g, ' ')}</td>
                  <td>{obs.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dtcp-card" aria-labelledby="dtcp-review-heading">
        <div className="dtcp-row-between">
          <div>
            <h2 id="dtcp-review-heading" className="dtcp-section-title">
              Human Editorial Review Queue
            </h2>
            <p className="dtcp-muted">
              Role status:{' '}
              <strong>{isAdmin ? 'Admin Editor (decisions enabled)' : 'Citizen / Guest (read-only)'}</strong>
              {' · '}Conflicts, sensitive content, legal ambiguity, and stale records require
              human editorial review before catalog publication.
            </p>
          </div>
        </div>

        <form onSubmit={handleFlagSubmit} className="dtcp-subpanel dtcp-stack-sm">
          <h3 className="dtcp-subtitle">Flag Conflict, Sensitive Content, or Legal Ambiguity</h3>
          <div className="dtcp-filter-grid">
            <div className="dtcp-field">
              <label htmlFor="dtcp-flag-target">Circular Document ID</label>
              <select
                id="dtcp-flag-target"
                value={flagForm.targetId}
                onChange={(e) => setFlagForm({ ...flagForm, targetId: e.target.value })}
              >
                {allDocuments.map((doc) => (
                  <option key={doc.documentId} value={doc.documentId}>
                    {doc.circularNumber} ({doc.documentId})
                  </option>
                ))}
              </select>
            </div>
            <div className="dtcp-field">
              <label htmlFor="dtcp-flag-reason">Review Reason</label>
              <select
                id="dtcp-flag-reason"
                value={flagForm.reason}
                onChange={(e) => setFlagForm({ ...flagForm, reason: e.target.value })}
              >
                {EDITORIAL_FLAG_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="dtcp-field">
              <label htmlFor="dtcp-flag-jur">Jurisdiction</label>
              <select
                id="dtcp-flag-jur"
                value={flagForm.jurisdictionKey}
                onChange={(e) => setFlagForm({ ...flagForm, jurisdictionKey: e.target.value })}
              >
                {JURISDICTIONS.map((j) => (
                  <option key={j.jurisdictionKey} value={j.jurisdictionKey}>
                    {j.jurisdictionKey}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-flag-summary">Editorial concern summary</label>
            <input
              id="dtcp-flag-summary"
              type="text"
              value={flagForm.summary}
              onChange={(e) => setFlagForm({ ...flagForm, summary: e.target.value })}
              placeholder="Describe conflicting clause, sensitive term, or legal ambiguity"
            />
          </div>
          <div>
            <button type="submit" className="dtcp-btn">
              Add to Editorial Review Queue
            </button>
          </div>
          {flagMessage && (
            <p className="dtcp-note-sm" role="status">
              {flagMessage}
            </p>
          )}
        </form>

        {reviewFeedback && (
          <div className="dtcp-alert dtcp-alert--info" role="status">
            {reviewFeedback}
          </div>
        )}

        <div className="dtcp-stack-sm">
          {editorialQueue.map((item) => (
            <article key={item.reviewId} className="dtcp-subpanel">
              <div className="dtcp-row-between">
                <div>
                  <strong>{item.reviewId}</strong>{' '}
                  <span className={`dtcp-badge dtcp-badge--${item.severity === 'high' ? 'conflicting' : 'aging'}`}>
                    {item.reason.replace(/_/g, ' ')}
                  </span>{' '}
                  <span className="dtcp-muted">{item.jurisdictionKey}</span>
                </div>
                <span className="dtcp-origin-tag">{item.status}</span>
              </div>
              <p className="dtcp-text">{item.summary}</p>
              <p className="dtcp-note-sm">
                Targets: <code>{(item.targetIds || []).join(', ')}</code>
                {item.decision && (
                  <>
                    {' · '}Decision: <strong>{item.decision}</strong> by {item.reviewedBy} ({item.reviewedAt})
                    {' — '}
                    {item.rationale}
                  </>
                )}
              </p>
              {isAdmin ? (
                <div className="dtcp-stack-sm">
                  <div className="dtcp-field">
                    <label htmlFor={`dtcp-rat-${item.reviewId}`}>
                      Editorial rationale (required)
                    </label>
                    <input
                      id={`dtcp-rat-${item.reviewId}`}
                      type="text"
                      value={rationales[item.reviewId] || ''}
                      onChange={(e) =>
                        setRationales({ ...rationales, [item.reviewId]: e.target.value })
                      }
                      placeholder="Document why this item is approved, escalated, or rejected"
                    />
                  </div>
                  <div className="dtcp-toolbar">
                    {EDITORIAL_DECISIONS.map((dec) => (
                      <button
                        key={dec}
                        type="button"
                        className="dtcp-btn"
                        onClick={() => handleDecision(item, dec)}
                      >
                        {dec.replace(/_/g, ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="dtcp-note-sm">
                  Read-only for citizen/guest sessions. Admin role is required to record review decisions.
                </p>
              )}
            </article>
          ))}
        </div>

        {auditLog.length > 0 && (
          <div className="dtcp-subpanel">
            <h3 className="dtcp-subtitle">Editorial Audit Trail ({auditLog.length})</h3>
            <ul className="dtcp-list">
              {auditLog.map((ev) => (
                <li key={ev.auditId}>
                  <strong>{ev.decision}</strong> on <code>{ev.reviewId}</code> by {ev.reviewedBy} (
                  {ev.reviewedAt}): {ev.rationale}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
