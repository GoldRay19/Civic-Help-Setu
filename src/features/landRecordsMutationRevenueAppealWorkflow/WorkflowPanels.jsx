/**
 * @file WorkflowPanels.jsx
 * @description Accessible, modular stage panels for the Land Records Mutation
 * and Revenue Appeal Workflow (#7275).
 */

import { useState } from 'react';
import {
  CASE_POSTURE_PROFILES,
  CATALOG_REFERENCE_DATE,
  JURISDICTION_PROFILES,
  NATIONAL_SOURCES,
  TRIGGER_PROFILES,
} from './catalog.js';
import { detectSensitivePatterns } from './privacy.js';
import {
  CHECKPOINT_STATUSES,
  CHECKPOINT_STATUS_LABELS,
  DATA_STATUS_META,
  STATE_IDS,
  WORKFLOW_STAGES,
  validateNoteInput,
} from './schema.js';

/**
 * Text + symbol provenance badge (never relies on color alone).
 */
export function StatusBadge({ status }) {
  const meta = DATA_STATUS_META[status] || DATA_STATUS_META.missing;
  return (
    <span
      className={`lmraw-badge lmraw-badge--${meta.tone}`}
      title={meta.description}
      aria-label={`Data status: ${meta.label}`}
    >
      <span aria-hidden="true">{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}

function OfficialSourceLink({ url, label, lastVerifiedDate, jurisdiction, status }) {
  return (
    <div className="lmraw-help">
      {url ? (
        <a
          className="lmraw-link"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {label} (official HTTPS)
        </a>
      ) : (
        <span>Source URL unavailable — {label}</span>
      )}
      {jurisdiction ? ` · Jurisdiction: ${jurisdiction}` : ''}
      {lastVerifiedDate ? ` · Last verified: ${lastVerifiedDate}` : ' · Last verified: Not recorded'}
      {status ? ' ' : ''}
      {status ? <StatusBadge status={status} /> : null}
    </div>
  );
}

export function OverviewPanel({
  draft,
  plan,
  onSelectState,
  onSelectTrigger,
  onSelectPosture,
}) {
  return (
    <div>
      <h2>1. Setup &amp; Mutation Scope</h2>
      <p className="lmraw-lead">
        Choose your state/UT, transfer trigger, and current dispute posture. All guidance below adapts immediately without inventing missing state rules.
      </p>

      <div className="lmraw-grid-2">
        <div className="lmraw-field">
          <label className="lmraw-label" htmlFor="lmraw-state-select">
            State / Union Territory
          </label>
          <select
            id="lmraw-state-select"
            className="lmraw-select"
            value={draft.stateId}
            onChange={(e) => onSelectState(e.target.value)}
          >
            {STATE_IDS.map((id) => (
              <option key={id} value={id}>
                {JURISDICTION_PROFILES[id].name}
              </option>
            ))}
          </select>
          <p className="lmraw-help">
            {plan.isFallback
              ? 'Fallback mode active: no local timelines or fees are invented for unlisted states.'
              : `Governing framework: ${plan.jurisdiction.statute}`}
          </p>
        </div>

        <div className="lmraw-field">
          <label className="lmraw-label" htmlFor="lmraw-trigger-select">
            Mutation Trigger
          </label>
          <select
            id="lmraw-trigger-select"
            className="lmraw-select"
            value={draft.triggerId}
            onChange={(e) => onSelectTrigger(e.target.value)}
          >
            {Object.values(TRIGGER_PROFILES).map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <p className="lmraw-help">{plan.trigger.summary}</p>
        </div>
      </div>

      <div className="lmraw-field">
        <label className="lmraw-label" htmlFor="lmraw-posture-select">
          Current Case Posture
        </label>
        <select
          id="lmraw-posture-select"
          className="lmraw-select"
          value={draft.postureId}
          onChange={(e) => onSelectPosture(e.target.value)}
        >
          {Object.values(CASE_POSTURE_PROFILES).map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <p className="lmraw-help">{plan.posture.summary}</p>
      </div>

      {plan.isFallback && (
        <div className="lmraw-banner lmraw-banner--warn" role="note">
          <p className="lmraw-banner-title">Limited jurisdiction coverage selected</p>
          <p>
            This tool does not fabricate state-specific objection windows, fees, or terminology for states outside the verified set (UP, MH, KA, TN, MP, RJ, GJ). Use India Code and DILRMP links in Step 2 to check your state statute directly.
          </p>
        </div>
      )}

      <div
        className={`lmraw-card ${
          plan.advisory.routeLevel === 'civil_court_required' ? 'lmraw-card--civil' : ''
        }`}
        role="region"
        aria-label="Mutation versus title adjudication advisory"
      >
        <div className="lmraw-card-header">
          <strong>{plan.advisory.headline}</strong>
          <StatusBadge
            status={plan.advisory.routeLevel === 'civil_court_required' ? 'conflicting' : 'verified'}
          />
        </div>
        <p>{plan.advisory.summary}</p>
        <p className="lmraw-help">
          <strong>Suggested next step:</strong> {plan.advisory.recommendedNextStep}
        </p>
      </div>

      <div className="lmraw-card">
        <p><strong>Typical path for {plan.trigger.shortLabel}:</strong> {plan.trigger.typicalRoute}</p>
        <p className="lmraw-help"><strong>Common risk:</strong> {plan.trigger.riskNote}</p>
      </div>
    </div>
  );
}

export function RecordsAndHierarchyPanel({ plan }) {
  const { jurisdiction, portals } = plan;

  return (
    <div>
      <h2>2. Record Retrieval, Terminology &amp; Authority Hierarchy</h2>
      <p className="lmraw-lead">
        Jurisdiction: <strong>{jurisdiction.name}</strong> · Statute: <strong>{jurisdiction.statute}</strong> · Catalog reference date: <strong>{CATALOG_REFERENCE_DATE}</strong>.
      </p>

      <h3>State-Specific Terminology</h3>
      <dl className="lmraw-term-list">
        <div className="lmraw-card">
          <dt>Mutation Term</dt>
          <dd>{jurisdiction.terminology.mutationTerm}</dd>
        </div>
        <div className="lmraw-card">
          <dt>Record of Rights (RoR)</dt>
          <dd>{jurisdiction.terminology.rorTerm}</dd>
        </div>
        <div className="lmraw-card">
          <dt>Parcel Identifier</dt>
          <dd>{jurisdiction.terminology.parcelTerm}</dd>
        </div>
        <div className="lmraw-card">
          <dt>Objection Notice Term</dt>
          <dd>{jurisdiction.terminology.noticeTerm}</dd>
        </div>
      </dl>

      <h3>Official Record Retrieval Portals</h3>
      {portals.length === 0 ? (
        <div className="lmraw-empty">
          No verified official portals are listed for this jurisdiction. Check DILRMP below.
        </div>
      ) : (
        portals.map((portal) => (
          <div className="lmraw-card" key={portal.url || portal.label}>
            <div className="lmraw-card-header">
              <strong>{portal.label}</strong>
              <StatusBadge status={portal.freshness.status} />
            </div>
            <p>{portal.purpose}</p>
            <OfficialSourceLink
              url={portal.safeUrl}
              label={portal.label}
              jurisdiction={jurisdiction.name}
              lastVerifiedDate={portal.lastVerifiedDate}
            />
          </div>
        ))
      )}

      <h3>Authority Hierarchy ({jurisdiction.name})</h3>
      <div className="lmraw-table-wrap">
        <table className="lmraw-table">
          <thead>
            <tr>
              <th scope="col">Tier</th>
              <th scope="col">Authority / Office</th>
              <th scope="col">Role in Mutation / Appeal</th>
            </tr>
          </thead>
          <tbody>
            {jurisdiction.authorityHierarchy.map((row) => (
              <tr key={`${row.level}-${row.office}`}>
                <td><strong>{row.level}</strong></td>
                <td>{row.office}</td>
                <td>{row.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>National Statutory &amp; Judicial Reference Sources</h3>
      {NATIONAL_SOURCES.map((src) => (
        <div className="lmraw-card" key={src.id}>
          <div className="lmraw-card-header">
            <strong>{src.title}</strong>
            <StatusBadge status={src.catalogStatus} />
          </div>
          <p>{src.covers}</p>
          <OfficialSourceLink
            url={src.url}
            label={src.title}
            jurisdiction={src.jurisdiction}
            lastVerifiedDate={src.lastVerifiedDate}
          />
        </div>
      ))}
    </div>
  );
}

export function DocumentsPanel({ plan, onToggleDoc }) {
  const { documents, fee, jurisdiction } = plan;

  return (
    <div>
      <h2>3. Document Dependencies &amp; Fee Transparency</h2>
      <p className="lmraw-lead">
        Check documents you have already gathered (stored only in this browser). Downstream documents show when they are blocked by an unchecked prerequisite.
      </p>

      <div className="lmraw-metrics" aria-label="Document readiness summary">
        <div className="lmraw-metric-card">
          <span className="lmraw-metric-label">Required Ready</span>
          <span className="lmraw-metric-value">
            {documents.completedRequired} / {documents.requiredCount}
          </span>
        </div>
        <div className="lmraw-metric-card">
          <span className="lmraw-metric-label">Blocked by Prereq</span>
          <span className="lmraw-metric-value">{documents.blockedCount}</span>
        </div>
        <div className="lmraw-metric-card">
          <span className="lmraw-metric-label">Core Status</span>
          <span className="lmraw-metric-value">
            {documents.isCoreReady ? 'Ready to review notice' : 'Missing prerequisites'}
          </span>
        </div>
      </div>

      {documents.items.map((doc) => {
        const cardClass =
          doc.dependencyState === 'ready'
            ? 'lmraw-card lmraw-card--ready'
            : doc.dependencyState === 'blocked'
              ? 'lmraw-card lmraw-card--blocked'
              : 'lmraw-card';

        return (
          <div className={cardClass} key={doc.id}>
            <div className="lmraw-card-header">
              <label className="lmraw-check-row">
                <input
                  type="checkbox"
                  checked={doc.checked}
                  onChange={() => onToggleDoc(doc.id)}
                />
                <span>
                  <strong>{doc.label}</strong>{' '}
                  <span className="lmraw-help">
                    ({doc.required ? 'Required' : 'Situational'})
                  </span>
                </span>
              </label>
              <span className={`lmraw-badge lmraw-badge--${doc.dependencyState === 'ready' ? 'ok' : doc.dependencyState === 'blocked' ? 'warn' : 'neutral'}`}>
                <span aria-hidden="true">
                  {doc.dependencyState === 'ready' ? '✓' : doc.dependencyState === 'blocked' ? '!' : '•'}
                </span>
                <span>
                  {doc.dependencyState === 'ready'
                    ? 'Ready'
                    : doc.dependencyState === 'blocked'
                      ? 'Blocked'
                      : 'Actionable'}
                </span>
              </span>
            </div>
            <p>{doc.plainHelp}</p>
            <p className="lmraw-help">
              <strong>Where to check:</strong> {doc.sourceRule}
            </p>
            {doc.dependencyState === 'blocked' && (
              <p className="lmraw-help">
                <strong>Depends on unchecked prerequisite:</strong> {doc.missingDepLabels.join(', ')}
              </p>
            )}
          </div>
        );
      })}

      <h3>Official Fee Disclosure ({jurisdiction.name})</h3>
      <div className="lmraw-card">
        <div className="lmraw-card-header">
          <strong>Mutation &amp; Certified Copy Fees</strong>
          <StatusBadge status={fee.freshness.status} />
        </div>
        <p>{fee.summary}</p>
        <OfficialSourceLink
          url={fee.safeSourceUrl}
          label={fee.sourceLabel}
          jurisdiction={fee.jurisdiction}
          lastVerifiedDate={fee.lastVerifiedDate}
        />
      </div>
    </div>
  );
}

export function ObjectionAndTimelinePanel({
  plan,
  anchorInput,
  anchorError,
  onAnchorDateChange,
  onCheckpointStatusChange,
}) {
  const { timelines, checkpoints, completedCheckpoints } = plan;

  return (
    <div>
      <h2>4. Objection Periods, Checkpoints &amp; Illustrative Timeline</h2>
      <p className="lmraw-lead">
        Enter an optional notice or order date (YYYY-MM-DD) to estimate illustrative calendar dates <strong>only</strong> where a statutory day count is verified. Missing or unavailable windows never invent dates.
      </p>

      <div className="lmraw-field" style={{ maxWidth: 360 }}>
        <label className="lmraw-label" htmlFor="lmraw-anchor-date">
          Optional anchor date (notice, registration, or order date)
        </label>
        <input
          id="lmraw-anchor-date"
          type="text"
          className="lmraw-input"
          placeholder="YYYY-MM-DD (e.g. 2026-12-20)"
          value={anchorInput}
          onChange={(e) => onAnchorDateChange(e.target.value)}
          aria-invalid={Boolean(anchorError)}
          aria-describedby={anchorError ? 'lmraw-anchor-error' : 'lmraw-anchor-help'}
        />
        <p id="lmraw-anchor-help" className="lmraw-help">
          Used purely in this browser for illustrative calendar-day math; excludes holidays and certified-copy delays.
        </p>
        {anchorError && (
          <p id="lmraw-anchor-error" className="lmraw-error-text" role="alert">
            {anchorError}
          </p>
        )}
      </div>

      <h3>Statutory &amp; Procedural Windows ({timelines.stateName})</h3>
      {timelines.items.map((item) => (
        <div className="lmraw-card" key={item.id}>
          <div className="lmraw-card-header">
            <strong>{item.label}</strong>
            <StatusBadge status={item.freshness.status} />
          </div>
          <p>
            <strong>Rule / Provision:</strong> {item.section} — {item.displayValue}
          </p>
          <p>
            <strong>Anchor event:</strong> {item.anchorLabel}
          </p>
          <p>
            <strong>Illustrative date:</strong>{' '}
            {item.estimatedDueDate ? item.estimatedDueDate : 'Not calculated'}{' '}
            <span className="lmraw-help">({item.dateNote})</span>
          </p>
          <p className="lmraw-help"><strong>Caveat:</strong> {item.caveat}</p>
          <OfficialSourceLink
            url={item.safeSourceUrl}
            label={item.sourceLabel}
            jurisdiction={item.jurisdiction}
            lastVerifiedDate={item.lastVerifiedDate}
          />
        </div>
      ))}

      <h3>Status Checkpoints ({completedCheckpoints} / {checkpoints.length} completed externally)</h3>
      <div className="lmraw-table-wrap">
        <table className="lmraw-table">
          <thead>
            <tr>
              <th scope="col">Checkpoint</th>
              <th scope="col">Your Status (Local Only)</th>
            </tr>
          </thead>
          <tbody>
            {checkpoints.map((cp) => (
              <tr key={cp.id}>
                <td>
                  <label htmlFor={`lmraw-cp-${cp.id}`}>{cp.label}</label>
                </td>
                <td>
                  <select
                    id={`lmraw-cp-${cp.id}`}
                    className="lmraw-select"
                    value={cp.status}
                    onChange={(e) => onCheckpointStatusChange(cp.id, e.target.value)}
                  >
                    {CHECKPOINT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {CHECKPOINT_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HearingPrepPanel({ plan, onToggleHearing }) {
  const { hearing } = plan;

  return (
    <div>
      <h2>5. Hearing Preparation Checklist</h2>
      <p className="lmraw-lead">
        Tailored to <strong>{plan.trigger.shortLabel}</strong> ({plan.posture.label}). Progress: <strong>{hearing.checkedCount} / {hearing.totalCount}</strong> items ready.
      </p>

      {hearing.items.map((item) => (
        <div
          className={item.checked ? 'lmraw-card lmraw-card--ready' : 'lmraw-card'}
          key={item.id}
        >
          <label className="lmraw-check-row">
            <input
              type="checkbox"
              checked={item.checked}
              onChange={() => onToggleHearing(item.id)}
            />
            <span>{item.text}</span>
          </label>
        </div>
      ))}

      <div className="lmraw-banner lmraw-banner--disclaimer" role="note">
        <p className="lmraw-banner-title">Plain-language hearing-day tip</p>
        <p>
          Keep submissions brief, factual, and document-referenced. Do not hand over originals permanently unless required for immediate inspection — submit self-attested copies and take a dated inward receipt. Always request a speaking (reasoned) order so any appeal can address specific findings.
        </p>
      </div>
    </div>
  );
}

export function AppealsAndTitlePanel({ plan }) {
  const { jurisdiction, advisory } = plan;

  return (
    <div>
      <h2>6. Appeal Routes &amp; Title Adjudication Boundary</h2>
      <p className="lmraw-lead">
        Statutory escalation ladder for <strong>{jurisdiction.name}</strong> ({jurisdiction.statute}). Always verify the appellate forum printed on your certified order copy.
      </p>

      <div className={`lmraw-card ${advisory.routeLevel === 'civil_court_required' ? 'lmraw-card--civil' : ''}`}>
        <div className="lmraw-card-header">
          <strong>{advisory.headline}</strong>
          <StatusBadge
            status={advisory.routeLevel === 'civil_court_required' ? 'conflicting' : 'verified'}
          />
        </div>
        <p>{advisory.summary}</p>
        <p className="lmraw-help"><strong>Next step:</strong> {advisory.recommendedNextStep}</p>
      </div>

      <h3>Revenue Appeal &amp; Revision Routes ({jurisdiction.name})</h3>
      <div className="lmraw-table-wrap">
        <table className="lmraw-table">
          <thead>
            <tr>
              <th scope="col">Remedy</th>
              <th scope="col">Forum / Authority</th>
              <th scope="col">Provision</th>
              <th scope="col">Limitation</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {jurisdiction.appealRoutes.map((route) => (
              <tr key={`${route.remedy}-${route.forum}`}>
                <td><strong>{route.remedy}</strong></td>
                <td>{route.forum}</td>
                <td>{route.provision}</td>
                <td>{route.limitation}</td>
                <td>{route.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Why Revenue Mutation Does Not Adjudicate Title</h3>
      {advisory.precedents.map((p) => (
        <div className="lmraw-card" key={p.caseName}>
          <div className="lmraw-card-header">
            <strong>{p.caseName}</strong>
            <StatusBadge status={p.catalogStatus} />
          </div>
          <p>{p.holding}</p>
          <p className="lmraw-help"><strong>Citizen takeaway:</strong> {p.implication}</p>
          <OfficialSourceLink
            url={p.sourceUrl}
            label={p.sourceLabel}
            jurisdiction={p.jurisdiction}
            lastVerifiedDate={p.lastVerifiedDate}
          />
        </div>
      ))}
    </div>
  );
}

export function NotesAndExportPanel({
  notes,
  storageMode,
  storageWarning,
  exportText,
  exportJson,
  exportCsv,
  onAddNote,
  onDeleteNote,
  onClearAll,
  onDownload,
  onCopyText,
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [stageId, setStageId] = useState('records');
  const [noteDate, setNoteDate] = useState('');
  const [errors, setErrors] = useState({});
  const [previewFormat, setPreviewFormat] = useState('txt');

  const detected = detectSensitivePatterns(`${title} ${body}`);
  const previewContent =
    previewFormat === 'json' ? exportJson : previewFormat === 'csv' ? exportCsv : exportText;

  function handleSubmit(e) {
    e.preventDefault();
    const check = validateNoteInput({ title, body, stageId, noteDate });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    onAddNote({ title, body, stageId, noteDate });
    setTitle('');
    setBody('');
    setNoteDate('');
  }

  return (
    <div>
      <h2>7. Local Redacted Notes &amp; Safe Export</h2>
      <p className="lmraw-lead">
        Storage mode: <strong>{storageMode === 'localStorage' ? 'Browser localStorage (local only)' : 'Temporary session memory'}</strong>. Do not enter Aadhaar, PAN, phone numbers, deed/survey IDs, bank details, or private names.
      </p>

      {storageWarning && (
        <div className="lmraw-banner lmraw-banner--warn" role="alert">
          <p className="lmraw-banner-title">Storage notice</p>
          <p>{storageWarning}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="lmraw-grid-2">
          <div className="lmraw-field">
            <label className="lmraw-label" htmlFor="lmraw-note-title">
              Short Note Label
            </label>
            <input
              id="lmraw-note-title"
              type="text"
              className="lmraw-input"
              placeholder="e.g. Confirm proclamation return date"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? 'lmraw-note-title-err' : undefined}
            />
            {errors.title && (
              <p id="lmraw-note-title-err" className="lmraw-error-text" role="alert">
                {errors.title}
              </p>
            )}
          </div>

          <div className="lmraw-field">
            <label className="lmraw-label" htmlFor="lmraw-note-stage">
              Workflow Stage
            </label>
            <select
              id="lmraw-note-stage"
              className="lmraw-select"
              value={stageId}
              onChange={(e) => setStageId(e.target.value)}
            >
              {WORKFLOW_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lmraw-field" style={{ maxWidth: 280 }}>
          <label className="lmraw-label" htmlFor="lmraw-note-date">
            Optional Date (YYYY-MM-DD)
          </label>
          <input
            id="lmraw-note-date"
            type="text"
            className="lmraw-input"
            placeholder="YYYY-MM-DD"
            value={noteDate}
            onChange={(e) => setNoteDate(e.target.value)}
            aria-invalid={Boolean(errors.noteDate)}
            aria-describedby={errors.noteDate ? 'lmraw-note-date-err' : undefined}
          />
          {errors.noteDate && (
            <p id="lmraw-note-date-err" className="lmraw-error-text" role="alert">
              {errors.noteDate}
            </p>
          )}
        </div>

        <div className="lmraw-field">
          <label className="lmraw-label" htmlFor="lmraw-note-body">
            Factual Note (auto-redacted before save)
          </label>
          <textarea
            id="lmraw-note-body"
            rows={3}
            className="lmraw-textarea"
            placeholder="Record questions to ask the revenue office or document gaps to check..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            aria-invalid={Boolean(errors.body)}
            aria-describedby={errors.body ? 'lmraw-note-body-err' : undefined}
          />
          {errors.body && (
            <p id="lmraw-note-body-err" className="lmraw-error-text" role="alert">
              {errors.body}
            </p>
          )}
        </div>

        {detected.length > 0 && (
          <div className="lmraw-banner lmraw-banner--warn" role="alert">
            <p className="lmraw-banner-title">Privacy shield active</p>
            <p>
              Sensitive pattern(s) detected ({detected.join(', ')}). They will be redacted automatically before saving or exporting.
            </p>
          </div>
        )}

        <div className="lmraw-btn-row">
          <button type="submit" className="lmraw-btn">
            Save local redacted note
          </button>
          <button
            type="button"
            className="lmraw-btn lmraw-btn--danger"
            onClick={onClearAll}
          >
            Reset all local data
          </button>
        </div>
      </form>

      <h3>Saved Local Notes ({notes.length})</h3>
      {notes.length === 0 ? (
        <div className="lmraw-empty">
          <strong>No local notes saved yet.</strong>
          <p className="lmraw-help">
            Add a non-personal reminder above (for example, questions for the hearing or missing copy follow-ups).
          </p>
        </div>
      ) : (
        notes.map((note) => (
          <div className="lmraw-card" key={note.id}>
            <div className="lmraw-card-header">
              <strong>{note.title}</strong>
              <button
                type="button"
                className="lmraw-btn lmraw-btn--danger"
                onClick={() => onDeleteNote(note.id)}
                aria-label={`Delete note ${note.title}`}
              >
                Delete
              </button>
            </div>
            <p>{note.body}</p>
            <p className="lmraw-help">
              Stage: {note.stageId}
              {note.noteDate ? ` · Date: ${note.noteDate}` : ''}
              {note.updatedAt ? ` · Saved: ${note.updatedAt}` : ''}
            </p>
          </div>
        ))
      )}

      <h3>Safe Export Preview &amp; Download</h3>
      <div className="lmraw-btn-row" role="group" aria-label="Export format">
        {['txt', 'json', 'csv'].map((fmt) => (
          <button
            key={fmt}
            type="button"
            className={`lmraw-btn ${previewFormat === fmt ? '' : 'lmraw-btn--secondary'}`}
            aria-pressed={previewFormat === fmt}
            onClick={() => setPreviewFormat(fmt)}
          >
            Preview {fmt.toUpperCase()}
          </button>
        ))}
        <button
          type="button"
          className="lmraw-btn lmraw-btn--secondary"
          onClick={() => onDownload(previewFormat, previewContent)}
        >
          Download {previewFormat.toUpperCase()}
        </button>
        <button
          type="button"
          className="lmraw-btn lmraw-btn--secondary"
          onClick={() => onCopyText(exportText)}
        >
          Copy TXT summary
        </button>
      </div>
      <pre className="lmraw-pre" aria-label={`Safe ${previewFormat.toUpperCase()} export preview`}>
        {previewContent}
      </pre>
    </div>
  );
}
