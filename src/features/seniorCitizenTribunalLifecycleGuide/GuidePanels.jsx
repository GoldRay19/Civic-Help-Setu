/**
 * @file GuidePanels.jsx
 * @description Accessible sub-panels for the Senior Citizen Maintenance
 * Tribunal Case Lifecycle Guide (#7292): source badge/card, lifecycle & appeal
 * stages, accessible forms & representative support, checklist & privacy-safe
 * export, statutory deadline calculator & local diary, and official sources
 * directory.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ACCESSIBLE_FILING_TIPS,
  GLOSSARY_TERMS,
  LIFECYCLE_STAGES,
  OFFICIAL_SOURCES,
  SUPPORT_CHANNELS,
} from './catalog.js';
import {
  buildPreparationExport,
  calculateStatutoryWindow,
  computeChecklistProgress,
  evaluateSourceFreshness,
} from './engine.js';
import { sanitizeFollowUpEntry, sanitizeOfficialUrl } from './privacy.js';
import { validateFollowUpEntry } from './schema.js';

export function StatusBadge({ status, label }) {
  return (
    <span className={`sct-badge sct-badge--${status}`}>
      <span aria-hidden="true" className="sct-badge__dot" />
      <span>{label}</span>
    </span>
  );
}

export function SourceCard({ source, referenceDate }) {
  const audit = source.audit || evaluateSourceFreshness(source, referenceDate);
  const safeHref = sanitizeOfficialUrl(audit.safeUrl || source.url);

  return (
    <article className="sct-card sct-source-card">
      <div className="sct-card__header">
        <h4 className="sct-card__title">{source.title}</h4>
        <StatusBadge status={audit.effectiveStatus} label={audit.badgeLabel} />
      </div>
      <p className="sct-meta">
        <strong>Authority:</strong> {source.authority} · <strong>Jurisdiction:</strong>{' '}
        {source.jurisdiction} · <strong>Last verified:</strong>{' '}
        {source.lastVerifiedDate || 'Not recorded'}
        {source.dataKind === 'illustrative_edge_case' && (
          <span className="sct-tag">Illustrative Caveat Note</span>
        )}
      </p>
      <p className="sct-card__body">{source.coverage}</p>
      {source.notes && <p className="sct-note">{source.notes}</p>}
      {audit.warnings.length > 0 && (
        <ul className="sct-warning-list">
          {audit.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {safeHref ? (
        <a
          className="sct-link"
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open official portal ({safeHref})
        </a>
      ) : (
        <p className="sct-unavailable-link">
          Official URL unavailable or unverified — confirm directly with the District / SDM office or
          Elderline 14567.
        </p>
      )}
    </article>
  );
}

export function LifecycleStagesPanel({ recommendedStageId, referenceDate }) {
  return (
    <section className="sct-panel" aria-labelledby="sct-lifecycle-heading">
      <h2 id="sct-lifecycle-heading">Six-Stage Tribunal Case Lifecycle &amp; Appeals</h2>
      <p className="sct-lead">
        Plain-language summary of the statutory pathway under the Maintenance and Welfare of Parents
        and Senior Citizens Act, 2007 (Act 56 of 2007). Your recommended starting stage is
        highlighted below.
      </p>
      <ol className="sct-stage-list">
        {LIFECYCLE_STAGES.map((stage) => {
          const isRecommended = stage.id === recommendedStageId;
          return (
            <li
              key={stage.id}
              className={`sct-card sct-stage ${isRecommended ? 'sct-stage--active' : ''}`}
            >
              <div className="sct-card__header">
                <h3>
                  Stage {stage.number}: {stage.title}
                </h3>
                {isRecommended && (
                  <StatusBadge status="verified" label="Recommended Starting Stage" />
                )}
              </div>
              <p className="sct-meta">
                <strong>Statutory Reference:</strong> {stage.statutoryRef}
              </p>
              <p>{stage.plainSummary}</p>
              <p className="sct-callout">
                <strong>Timeline / Deadline:</strong> {stage.deadlineNote}
              </p>
              <ul className="sct-bullets">
                {stage.whatToWatch.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>

      <div className="sct-glossary-box">
        <h3>Key Legal Terms in Plain Language</h3>
        <dl className="sct-glossary">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term} className="sct-glossary__item">
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="sct-meta">
        Reference review date for statutory notes: <strong>{referenceDate}</strong>.
      </p>
    </section>
  );
}

export function FormsAndSupportPanel({ route }) {
  return (
    <section className="sct-panel" aria-labelledby="sct-support-heading">
      <h2 id="sct-support-heading">Accessible Forms, Representative Support &amp; Authorities</h2>
      <div className="sct-grid sct-grid--two">
        <article className="sct-card">
          <h3>{route.profile.name}: Authority Contacts &amp; Filing Desk</h3>
          <dl className="sct-dl">
            <div>
              <dt>Applicable Rules</dt>
              <dd>{route.profile.stateRulesTitle}</dd>
            </div>
            <div>
              <dt>Primary Maintenance Tribunal</dt>
              <dd>{route.profile.primaryTribunal}</dd>
            </div>
            <div>
              <dt>Appellate Tribunal</dt>
              <dd>{route.profile.appellateTribunal}</dd>
            </div>
            <div>
              <dt>Maintenance Officer</dt>
              <dd>{route.profile.maintenanceOfficer}</dd>
            </div>
            <div>
              <dt>Prescribed Form Guidance</dt>
              <dd>{route.profile.prescribedFormNote}</dd>
            </div>
            <div>
              <dt>Filing Fee Transparency</dt>
              <dd>{route.profile.filingFee}</dd>
            </div>
          </dl>
        </article>

        <article className="sct-card">
          <h3>Accessible Filing Tips (No Smartphone Required)</h3>
          <ul className="sct-bullets">
            {ACCESSIBLE_FILING_TIPS.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </article>
      </div>

      <h3>Official Helplines, Free Legal Aid &amp; Support Channels</h3>
      <div className="sct-grid sct-grid--two">
        {SUPPORT_CHANNELS.map((ch) => {
          const safeHref = sanitizeOfficialUrl(ch.url);
          return (
            <article key={ch.id} className="sct-card">
              <div className="sct-card__header">
                <h4>{ch.name}</h4>
                <span className="sct-tag">{ch.type}</span>
              </div>
              <p className="sct-meta">
                <strong>Contact:</strong> {ch.contact}
              </p>
              <p>{ch.details}</p>
              {safeHref && (
                <a
                  className="sct-link"
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Official info: {safeHref}
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function ChecklistAndExportPanel({
  route,
  checkedIds,
  onToggleChecklist,
  followUpEntries,
}) {
  const [exportStatus, setExportStatus] = useState('');
  const progress = computeChecklistProgress(route.relevantChecklist, checkedIds);

  const exportPayload = useMemo(
    () =>
      buildPreparationExport({
        route,
        checkedIds,
        followUpEntries,
      }),
    [route, checkedIds, followUpEntries]
  );

  const handleDownloadJson = () => {
    try {
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `senior-tribunal-prep-${route.profile.id}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportStatus('Privacy-safe preparation JSON downloaded to your device.');
    } catch {
      setExportStatus('Download is unavailable in this browser context. Use Print instead.');
    }
  };

  return (
    <section className="sct-panel" aria-labelledby="sct-checklist-heading">
      <div className="sct-card__header">
        <h2 id="sct-checklist-heading">Document &amp; Evidence Checklist</h2>
        <span className="sct-tag" aria-live="polite">
          {progress.completed} of {progress.total} ready ({progress.percent}%)
        </span>
      </div>
      <div
        className="sct-progress"
        role="progressbar"
        aria-valuenow={progress.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Document checklist completion"
      >
        <div className="sct-progress__bar" style={{ width: `${progress.percent}%` }} />
      </div>

      {route.relevantChecklist.length === 0 ? (
        <EmptyState
          title="No checklist items matched"
          message="Select a different stage or relief type to view tailored document guidance."
          compact
        />
      ) : (
        <ul className="sct-checklist">
          {route.relevantChecklist.map((item) => {
            const checked = checkedIds.includes(item.id);
            return (
              <li key={item.id} className="sct-checklist__item">
                <label className="sct-check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleChecklist(item.id)}
                  />
                  <span>
                    <span className="sct-check-cat">{item.category}</span>
                    <strong>{item.label}</strong>
                    <span className="sct-check-guidance">{item.guidance}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <div className="sct-actions">
        <button type="button" className="sct-btn sct-btn--primary" onClick={handleDownloadJson}>
          Download Privacy-Safe Prep Sheet (JSON)
        </button>
        <button type="button" className="sct-btn" onClick={() => window.print()}>
          Print This Checklist
        </button>
      </div>
      {exportStatus && (
        <p className="sct-feedback sct-feedback--success" role="status" aria-live="polite">
          {exportStatus}
        </p>
      )}
    </section>
  );
}

export function TimelineAndDiaryPanel({
  referenceDate,
  followUpEntries,
  onAddEntry,
  onDeleteEntry,
}) {
  const [eventType, setEventType] = useState('notice_served');
  const [eventDate, setEventDate] = useState('');
  const [calcResult, setCalcResult] = useState(null);

  const [title, setTitle] = useState('');
  const [stageId, setStageId] = useState('stage-1-prepare');
  const [date, setDate] = useState(referenceDate);
  const [nextActionDate, setNextActionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [diaryFeedback, setDiaryFeedback] = useState('');

  const handleCalculate = (e) => {
    e.preventDefault();
    setCalcResult(calculateStatutoryWindow({ eventType, eventDate, referenceDate }));
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    setDiaryFeedback('');
    const candidate = { title, stageId, date, nextActionDate, notes };
    const validation = validateFollowUpEntry(candidate);
    if (!validation.ok) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors({});
    const { sanitized, redactedKinds } = sanitizeFollowUpEntry(candidate);
    onAddEntry(sanitized);
    setTitle('');
    setNextActionDate('');
    setNotes('');
    setDiaryFeedback(
      redactedKinds.length > 0
        ? `Milestone saved locally with sensitive data redacted (${redactedKinds.join(', ')}).`
        : 'Milestone saved locally in this browser. Nothing was sent to any server.'
    );
  };

  return (
    <section className="sct-panel" aria-labelledby="sct-timeline-heading">
      <h2 id="sct-timeline-heading">Statutory Timeline Calculator &amp; Local Follow-Up Diary</h2>

      <form className="sct-card sct-form" onSubmit={handleCalculate} noValidate>
        <h3>Indicative Statutory Window Calculator</h3>
        <div className="sct-grid sct-grid--two">
          <div className="sct-field">
            <label htmlFor="sct-calc-type">Event Type</label>
            <select
              id="sct-calc-type"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
            >
              <option value="notice_served">Date notice/summons was served (Sec. 5(4): 90+30 days)</option>
              <option value="order_passed">Date of Tribunal order (Sec. 16(1): 60-day appeal)</option>
            </select>
          </div>
          <div className="sct-field">
            <label htmlFor="sct-calc-date">Event Date (YYYY-MM-DD)</label>
            <input
              id="sct-calc-date"
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
            />
          </div>
        </div>
        <div className="sct-actions">
          <button type="submit" className="sct-btn sct-btn--primary">
            Calculate Indicative Date
          </button>
        </div>
        {calcResult && !calcResult.ok && (
          <p className="sct-feedback sct-feedback--error" role="alert">
            {calcResult.error}
          </p>
        )}
        {calcResult && calcResult.ok && (
          <div className="sct-feedback sct-feedback--success" role="status" aria-live="polite">
            <p>
              <strong>{calcResult.targetLabel}:</strong> {calcResult.targetDate} (
              {calcResult.statutoryBasis})
            </p>
            {calcResult.extendedDate && (
              <p>
                <strong>Max extended target (+30 days for recorded reasons):</strong>{' '}
                {calcResult.extendedDate}
              </p>
            )}
            <p>
              <strong>Relative to {referenceDate}:</strong>{' '}
              {calcResult.daysRemaining < 0
                ? `${Math.abs(calcResult.daysRemaining)} days past indicative window`
                : `${calcResult.daysRemaining} days remaining`}
            </p>
            <p className="sct-note">{calcResult.caveat}</p>
          </div>
        )}
      </form>

      <form className="sct-card sct-form" onSubmit={handleAddNote} noValidate>
        <h3>Add Local Case-Preparation Milestone</h3>
        <p className="sct-note">
          Stored only in your browser. Sensitive values (Aadhaar, PAN, phone, email, bank account) are
          automatically masked before saving.
        </p>
        <div className="sct-grid sct-grid--two">
          <div className="sct-field">
            <label htmlFor="sct-note-title">Milestone Title</label>
            <input
              id="sct-note-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Submitted application copy & got diary stamp"
              aria-invalid={Boolean(formErrors.title)}
            />
            {formErrors.title && <span className="sct-field-error">{formErrors.title}</span>}
          </div>
          <div className="sct-field">
            <label htmlFor="sct-note-stage">Lifecycle Stage</label>
            <select
              id="sct-note-stage"
              value={stageId}
              onChange={(e) => setStageId(e.target.value)}
            >
              {LIFECYCLE_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  Stage {stage.number}: {stage.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sct-field">
            <label htmlFor="sct-note-date">Entry Date</label>
            <input
              id="sct-note-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            {formErrors.date && <span className="sct-field-error">{formErrors.date}</span>}
          </div>
          <div className="sct-field">
            <label htmlFor="sct-note-next">Next Follow-Up Date (Optional)</label>
            <input
              id="sct-note-next"
              type="date"
              value={nextActionDate}
              onChange={(e) => setNextActionDate(e.target.value)}
            />
            {formErrors.nextActionDate && (
              <span className="sct-field-error">{formErrors.nextActionDate}</span>
            )}
          </div>
        </div>
        <div className="sct-field">
          <label htmlFor="sct-note-body">Factual Notes (No Aadhaar / Bank Numbers)</label>
          <textarea
            id="sct-note-body"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record hearing date, document requested, or registry desk note..."
          />
          {formErrors.notes && <span className="sct-field-error">{formErrors.notes}</span>}
        </div>
        <div className="sct-actions">
          <button type="submit" className="sct-btn sct-btn--primary">
            Save Milestone Locally
          </button>
        </div>
        {diaryFeedback && (
          <p className="sct-feedback sct-feedback--success" role="status" aria-live="polite">
            {diaryFeedback}
          </p>
        )}
      </form>

      <h3>Saved Local Milestones ({followUpEntries.length})</h3>
      {followUpEntries.length === 0 ? (
        <EmptyState
          title="No follow-up milestones saved yet"
          message="Add dated preparation milestones above to track your filing, notice service, hearing, and appeal reminders privately on this device."
          compact
        />
      ) : (
        <ul className="sct-diary-list">
          {followUpEntries.map((entry) => (
            <li key={entry.id} className="sct-card sct-diary-item">
              <div className="sct-card__header">
                <h4>{entry.title}</h4>
                <button
                  type="button"
                  className="sct-btn sct-btn--small"
                  onClick={() => onDeleteEntry(entry.id)}
                  aria-label={`Remove milestone ${entry.title}`}
                >
                  Remove
                </button>
              </div>
              <p className="sct-meta">
                Stage: {entry.stageId} · Date: {entry.date || 'Unset'}
                {entry.nextActionDate ? ` · Follow-up: ${entry.nextActionDate}` : ''}
              </p>
              {entry.notes && <p>{entry.notes}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SourcesDirectoryPanel({ referenceDate }) {
  const [statusFilter, setStatusFilter] = useState('all');

  const evaluated = useMemo(
    () =>
      OFFICIAL_SOURCES.map((source) => ({
        ...source,
        audit: evaluateSourceFreshness(source, referenceDate),
      })),
    [referenceDate]
  );

  const filtered =
    statusFilter === 'all'
      ? evaluated
      : evaluated.filter((item) => item.audit.effectiveStatus === statusFilter);

  return (
    <section className="sct-panel" aria-labelledby="sct-sources-heading">
      <h2 id="sct-sources-heading">Official Sources &amp; Transparency Directory</h2>
      <p className="sct-lead">
        Every statutory rule, helpline, and authority link is listed with its jurisdiction, last
        verification date, and honest status — including stale, unavailable, and conflicting legal
        notes.
      </p>
      <div className="sct-field sct-field--inline">
        <label htmlFor="sct-source-filter">Filter by Verification Status</label>
        <select
          id="sct-source-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All sources ({evaluated.length})</option>
          <option value="verified">Verified</option>
          <option value="stale">Stale (&gt;180 days)</option>
          <option value="conflicting">Conflicting / Caveat</option>
          <option value="unavailable">Unavailable</option>
          <option value="expired">Expired</option>
          <option value="missing_metadata">Missing metadata</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No sources match this filter"
          message="Choose another status filter or reset to view all catalogued sources."
          actionLabel="Show all sources"
          onAction={() => setStatusFilter('all')}
          compact
        />
      ) : (
        <div className="sct-stack">
          {filtered.map((source) => (
            <SourceCard key={source.id} source={source} referenceDate={referenceDate} />
          ))}
        </div>
      )}
    </section>
  );
}
