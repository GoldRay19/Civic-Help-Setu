/**
 * @file EscalationPanels.jsx
 * @description Modular, accessible panels for the Municipal Streetlight Outage
 * and Electrical Hazard Escalation System (#7332).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  GLOSSARY_ITEMS,
  LOCAL_STATUS_OPTIONS,
  STATUS_MEANINGS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  filterSources,
  getEscalationLadderWithSources,
  getStatusBadge,
  summarizeLocalStatusTracker,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { validateAssetRef } from './schema.js';

export function StatusBadge({ state = 'incomplete', label = '' }) {
  const safeState = String(state || 'incomplete').toLowerCase();
  const text = label || getStatusBadge(safeState);
  return <span className={`sh-badge sh-badge--${safeState}`}>{text}</span>;
}

export function HazardSafetyBanner({ visible }) {
  if (!visible) return null;
  return (
    <div className="sh-safety-banner" role="alert" aria-live="assertive">
      <div className="sh-safety-banner__head">
        <StatusBadge state="urgent" label="[URGENT_SAFETY]" />
        <strong>Life-Safety Electrical Hazard Guidance</strong>
      </div>
      <p>
        Stay well clear of exposed wires, open feeder boxes, leaning poles, or standing water
        near metal poles. Do not touch, photograph up close, or attempt repairs. Call{' '}
        <strong>112</strong> (emergency) and your local power fault helpline (often{' '}
        <strong>1912</strong> — verify locally) immediately. Civic Help Setu cannot dispatch
        crews.
      </p>
    </div>
  );
}

export function ProvenanceBox({ heading = 'Point-of-Use Provenance', provenance }) {
  if (!provenance) return null;
  const href = safeHttpUrl(provenance.sourceUrl);
  return (
    <aside className="sh-provenance" aria-label={heading}>
      <div className="sh-provenance__head">
        <h3>{heading}</h3>
        <div className="sh-badge-group">
          <StatusBadge state={provenance.freshnessState} label={provenance.badge} />
          {provenance.dataKind === 'illustrative_demo' && (
            <StatusBadge state="demo" label="[DEMO]" />
          )}
        </div>
      </div>
      <dl className="sh-dl">
        <div>
          <dt>Authority</dt>
          <dd>{provenance.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{provenance.geography}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {provenance.lastVerifiedAt}
            {typeof provenance.ageDays === 'number' ? ` (${provenance.ageDays} days ago)` : ''}
          </dd>
        </div>
        <div>
          <dt>Rule / reference</dt>
          <dd>{provenance.ruleVersion}</dd>
        </div>
        <div>
          <dt>Freshness note</dt>
          <dd>{provenance.reason}</dd>
        </div>
        <div>
          <dt>Official source</dt>
          <dd>
            {href ? (
              <a
                className="sh-link"
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {provenance.title} (opens official external site)
              </a>
            ) : (
              <span>Unavailable</span>
            )}
          </dd>
        </div>
      </dl>
    </aside>
  );
}

export function AssetAndDuplicatePanel({
  assetRef,
  onAssetRefChange,
  ward,
  onWardChange,
  corridor,
  onCorridorChange,
  duplicateResult,
  controls,
}) {
  const assetValidation = validateAssetRef(assetRef);

  return (
    <section className="sh-panel" aria-labelledby="sh-assets-heading">
      <div className="sh-panel__header">
        <h2 id="sh-assets-heading">Asset Reference &amp; Local Duplicate Grouping</h2>
        <StatusBadge state="demo" label="[DEMO] + [LOCAL_DRAFT]" />
      </div>
      <p className="sh-muted">{duplicateResult.groupingNote}</p>

      <div className="sh-grid">
        <div className="sh-field">
          <label htmlFor="sh-asset-ref">{controls.assetRefLabel}</label>
          <input
            id="sh-asset-ref"
            type="text"
            value={assetRef}
            onChange={(e) => onAssetRefChange(e.target.value)}
            placeholder="e.g., DEMO-POLE-12-04 or W12-P04"
            aria-invalid={!assetValidation.valid}
            aria-describedby="sh-asset-ref-hint sh-asset-ref-err"
          />
          <small id="sh-asset-ref-hint" className="sh-hint">
            {controls.assetRefHint}
          </small>
          {!assetValidation.valid && (
            <p id="sh-asset-ref-err" className="sh-error-text" role="alert">
              {assetValidation.errors[0]}
            </p>
          )}
          {assetValidation.valid && assetValidation.normalized && (
            <p className="sh-success-text" role="status">
              Normalized public asset ID: <strong>{assetValidation.normalized}</strong>
            </p>
          )}
        </div>

        <div className="sh-field">
          <label htmlFor="sh-ward">{controls.wardLabel}</label>
          <input
            id="sh-ward"
            type="text"
            value={ward}
            onChange={(e) => onWardChange(e.target.value)}
            placeholder="e.g., ward-12"
          />
        </div>
      </div>

      <div className="sh-field sh-field--spacer">
        <label htmlFor="sh-corridor">{controls.corridorLabel}</label>
        <input
          id="sh-corridor"
          type="text"
          value={corridor}
          onChange={(e) => onCorridorChange(e.target.value)}
          placeholder={controls.corridorPlaceholder}
        />
      </div>

      <div className="sh-subsection">
        <h3>
          Potential Duplicate Group Matches ({duplicateResult.matches.length} of{' '}
          {duplicateResult.totalScanned} scanned in selected jurisdiction)
        </h3>
        {duplicateResult.matches.length === 0 ? (
          <EmptyState
            compact
            title="No matching duplicate entries found locally"
            message="Try testing with DEMO-POLE-12-04 (Chennai) or enter a ward and corridor description. Absence of a local match does not mean no official complaint exists."
          />
        ) : (
          <ul className="sh-list">
            {duplicateResult.matches.map((match) => (
              <li key={match.report.id} className="sh-card">
                <div className="sh-card__head">
                  <strong>
                    {match.report.assetRef || 'No asset code'} — {match.report.corridor}
                  </strong>
                  <div className="sh-badge-group">
                    <StatusBadge
                      state={match.confidence === 'high' ? 'verified' : 'incomplete'}
                      label={`[${match.confidence.toUpperCase()}_MATCH]`}
                    />
                    <StatusBadge
                      state={match.report.dataKind === 'illustrative_demo' ? 'demo' : 'local'}
                      label={match.report.dataKind === 'illustrative_demo' ? '[DEMO]' : '[LOCAL_DRAFT]'}
                    />
                  </div>
                </div>
                <p>{match.reason}</p>
                <p className="sh-muted">
                  Ward: {match.report.ward || 'unspecified'} · Date: {match.report.reportedDate} ·{' '}
                  {match.report.note || match.report.notes || ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function EvidenceChecklistPanel({ items, checkedIds, onToggle, emergencyHazard }) {
  const completedCount = items.filter((item) => checkedIds.includes(item.id)).length;
  return (
    <section className="sh-panel" aria-labelledby="sh-evidence-heading">
      <div className="sh-panel__header">
        <h2 id="sh-evidence-heading">Adaptive Evidence &amp; Safety Checklist</h2>
        <span className="sh-progress-pill" role="status" aria-live="polite">
          {completedCount} of {items.length} ready
        </span>
      </div>
      {emergencyHazard && (
        <p className="sh-warning-box" role="alert">
          <strong>Safety first:</strong> Do not delay an emergency call (112 / 1912) to gather
          photos or extra details. Capture information only from a safe distance.
        </p>
      )}
      <p className="sh-muted">
        Do not upload photos or IDs here. This checklist simply helps you prepare factual,
        privacy-safe details before visiting the official portal.
      </p>
      <ul className="sh-checklist">
        {items.map((item) => {
          const checked = checkedIds.includes(item.id);
          return (
            <li key={item.id} className="sh-checklist__item">
              <label className="sh-check-label">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>{' '}
                  <span className="sh-tag">
                    {item.priority === 'essential' ? 'Essential' : 'Recommended'}
                  </span>
                  <span className="sh-check-detail">{item.detail}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function StatusTrackerPanel({
  entries,
  onAddEntry,
  onUpdateStatus,
  onRemoveEntry,
  observedDate,
  onObservedDateChange,
  milestones,
  addFeedback,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftStatusId, setDraftStatusId] = useState('draft_prepared');

  const summary = useMemo(() => summarizeLocalStatusTracker(entries), [entries]);
  const visibleEntries = useMemo(
    () =>
      statusFilter === 'all'
        ? entries
        : entries.filter((item) => item.statusId === statusFilter),
    [entries, statusFilter]
  );

  function handleAdd(e) {
    e.preventDefault();
    const ok = onAddEntry({ statusId: draftStatusId, notes: draftNotes });
    if (ok) setDraftNotes('');
  }

  return (
    <section className="sh-panel" aria-labelledby="sh-tracker-heading">
      <div className="sh-panel__header">
        <h2 id="sh-tracker-heading">Local Follow-Up &amp; Status Tracker</h2>
        <StatusBadge state="local" label="[LOCAL_DRAFT] NOT LIVE" />
      </div>
      <p className="sh-muted">
        Tracks only your self-reported reminders in this browser. Civic Help Setu has no live API
        connection to municipal, DISCOM, or NHAI complaint systems.
      </p>

      <div className="sh-stats-row" aria-label="Local tracker summary">
        <div className="sh-stat">
          <strong>{summary.total}</strong>
          <span>Total local entries</span>
        </div>
        <div className="sh-stat">
          <strong>{summary.hazardCount}</strong>
          <span>Electrical hazards</span>
        </div>
        <div className="sh-stat">
          <strong>{summary.repeatedCount}</strong>
          <span>Repeated outages</span>
        </div>
      </div>

      <form className="sh-form-block" onSubmit={handleAdd} noValidate>
        <h3>Add current draft to local tracker</h3>
        <div className="sh-grid">
          <div className="sh-field">
            <label htmlFor="sh-track-status">Initial local status</label>
            <select
              id="sh-track-status"
              value={draftStatusId}
              onChange={(e) => setDraftStatusId(e.target.value)}
            >
              {LOCAL_STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sh-field">
            <label htmlFor="sh-observed-date">Date observed (optional, YYYY-MM-DD)</label>
            <input
              id="sh-observed-date"
              type="date"
              value={observedDate}
              onChange={(e) => onObservedDateChange(e.target.value)}
            />
          </div>
        </div>
        <div className="sh-field sh-field--spacer">
          <label htmlFor="sh-track-notes">Short public note (no phone, ID, or house number)</label>
          <textarea
            id="sh-track-notes"
            rows={2}
            value={draftNotes}
            onChange={(e) => setDraftNotes(e.target.value)}
            placeholder="e.g., Dark stretch near school crossing; checked pole stencil from footpath."
          />
        </div>
        <button type="submit" className="sh-btn sh-btn--primary">
          Add to local tracker
        </button>
        {addFeedback?.type === 'error' && (
          <div className="sh-error-box" role="alert">
            <ul>
              {addFeedback.messages.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          </div>
        )}
        {addFeedback?.type === 'success' && (
          <p className="sh-success-text" role="status" aria-live="polite">
            {addFeedback.message}
          </p>
        )}
      </form>

      <div className="sh-subsection">
        <h3>Non-Binding Follow-Up Prompts</h3>
        <p className="sh-muted">{milestones.note}</p>
        {milestones.valid && (
          <ul className="sh-list">
            {milestones.milestones.map((ms) => (
              <li key={ms.id} className="sh-card">
                <strong>
                  {ms.suggestedDate} — {ms.label}
                </strong>
                <p className="sh-muted">{ms.note}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="sh-subsection">
        <div className="sh-panel__header">
          <h3>Saved Local Entries ({visibleEntries.length})</h3>
          <div className="sh-inline-field">
            <label htmlFor="sh-track-filter">Filter status</label>
            <select
              id="sh-track-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {LOCAL_STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {visibleEntries.length === 0 ? (
          <EmptyState
            compact
            title="No local tracking entries yet"
            message="Use the form above to add a redacted local reminder. Nothing is transmitted to any government portal."
          />
        ) : (
          <ul className="sh-list">
            {visibleEntries.map((item) => (
              <li key={item.id} className="sh-card">
                <div className="sh-card__head">
                  <strong>
                    {item.assetRef || 'No asset ID'} — {item.corridor || item.ward || 'Unnamed stretch'}
                  </strong>
                  <StatusBadge state="local" label="[LOCAL_DRAFT]" />
                </div>
                <p className="sh-muted">
                  Observed: {item.reportedDate} · Category: {item.issueCategoryId.replace(/_/g, ' ')}{' '}
                  · Prior failures: {item.priorFailures}
                </p>
                {item.notes && <p>{item.notes}</p>}
                <div className="sh-card__actions">
                  <label className="sh-sr-only" htmlFor={`sh-entry-status-${item.id}`}>
                    Update local status for {item.assetRef || item.id}
                  </label>
                  <select
                    id={`sh-entry-status-${item.id}`}
                    value={item.statusId}
                    onChange={(e) => onUpdateStatus(item.id, e.target.value)}
                  >
                    {LOCAL_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="sh-btn sh-btn--secondary"
                    onClick={() => onRemoveEntry(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function EscalationLadderPanel() {
  const ladder = useMemo(() => getEscalationLadderWithSources(), []);
  return (
    <section className="sh-panel" aria-labelledby="sh-escalation-heading">
      <h2 id="sh-escalation-heading">Escalation Ladder &amp; Status Meanings</h2>
      <p className="sh-muted">
        Always prioritize immediate safety isolation before administrative escalation when exposed
        wiring, sparks, leaning poles, or waterlogged poles are involved.
      </p>
      <ol className="sh-ladder">
        {ladder.map((item) => {
          const href = safeHttpUrl(item.source?.sourceUrl);
          return (
            <li key={item.step} className="sh-card">
              <div className="sh-card__head">
                <strong>
                  Step {item.step}: {item.level}
                </strong>
                <StatusBadge state={item.status.effectiveState} label={item.status.badge} />
              </div>
              <p>
                <strong>Channel:</strong> {item.channel}
              </p>
              <p>
                <strong>When to use:</strong> {item.whenToUse}
              </p>
              <p className="sh-muted">{item.note}</p>
              {href && (
                <a className="sh-link" href={href} target="_blank" rel="noopener noreferrer">
                  Reference: {item.source.title} (verified {item.source.lastVerifiedAt})
                </a>
              )}
            </li>
          );
        })}
      </ol>

      <div className="sh-subsection">
        <h3>Plain-Language Status Decoder</h3>
        <div className="sh-table-wrap">
          <table className="sh-table">
            <thead>
              <tr>
                <th scope="col">Status Label</th>
                <th scope="col">What it means</th>
                <th scope="col">Suggested next action</th>
              </tr>
            </thead>
            <tbody>
              {STATUS_MEANINGS.map((row) => (
                <tr key={row.status}>
                  <td>
                    <strong>{row.status}</strong>
                  </td>
                  <td>{row.meaning}</td>
                  <td>{row.nextAction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function SourcesPanel() {
  const [stateFilter, setStateFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [query, setQuery] = useState('');

  const health = useMemo(() => summarizeSourceHealth(), []);
  const filtered = useMemo(
    () => filterSources({ state: stateFilter, dataKind: kindFilter, query }),
    [stateFilter, kindFilter, query]
  );

  return (
    <section className="sh-panel" aria-labelledby="sh-sources-heading">
      <div className="sh-panel__header">
        <h2 id="sh-sources-heading">Official Source Catalog &amp; Freshness Audit</h2>
        <span className="sh-progress-pill">
          {health.officialCount} official · {health.demoCount} illustrative demo
        </span>
      </div>

      <div className="sh-stats-row" aria-label="Source health summary">
        <div className="sh-stat">
          <strong>{health.verified}</strong>
          <span>[VERIFIED]</span>
        </div>
        <div className="sh-stat">
          <strong>{health.incomplete}</strong>
          <span>[INCOMPLETE]</span>
        </div>
        <div className="sh-stat">
          <strong>{health.conflicting}</strong>
          <span>[CONFLICT]</span>
        </div>
        <div className="sh-stat">
          <strong>{health.outdated}</strong>
          <span>[OUTDATED]</span>
        </div>
        <div className="sh-stat">
          <strong>{health.unavailable}</strong>
          <span>[UNAVAILABLE]</span>
        </div>
      </div>

      <div className="sh-grid sh-grid--3">
        <div className="sh-field">
          <label htmlFor="sh-src-state">Filter by freshness</label>
          <select
            id="sh-src-state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="all">All states</option>
            <option value="verified">[VERIFIED]</option>
            <option value="incomplete">[INCOMPLETE]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="outdated">[OUTDATED]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
          </select>
        </div>
        <div className="sh-field">
          <label htmlFor="sh-src-kind">Record type</label>
          <select
            id="sh-src-kind"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
          >
            <option value="all">All records</option>
            <option value="official_reference">Official references only</option>
            <option value="illustrative_demo">Illustrative edge cases only</option>
          </select>
        </div>
        <div className="sh-field">
          <label htmlFor="sh-src-query">Search authority or city</label>
          <input
            id="sh-src-query"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Chennai, NHAI, UP, Power"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title="No matching source records"
          message="Adjust your search or filters to view official sources and illustrative edge cases."
          actionLabel="Clear filters"
          onAction={() => {
            setStateFilter('all');
            setKindFilter('all');
            setQuery('');
          }}
        />
      ) : (
        <ul className="sh-list">
          {filtered.map((src) => {
            const href = safeHttpUrl(src.sourceUrl);
            return (
              <li key={src.id} className="sh-card">
                <div className="sh-card__head">
                  <strong>{src.title}</strong>
                  <div className="sh-badge-group">
                    <StatusBadge state={src.status.effectiveState} label={src.status.badge} />
                    {src.dataKind === 'illustrative_demo' && (
                      <StatusBadge state="demo" label="[DEMO]" />
                    )}
                  </div>
                </div>
                <p>{src.summary}</p>
                <p className="sh-muted">
                  Authority: {src.authority} · Geography: {src.geography} · Verified:{' '}
                  {src.lastVerifiedAt}
                </p>
                <p className="sh-muted">
                  Fee: {src.feeDisclosure} · Deadline: {src.deadlineDisclosure}
                </p>
                {href && (
                  <a className="sh-link" href={href} target="_blank" rel="noopener noreferrer">
                    Open {src.sourceUrl}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState('outdated_url');
  const [geography, setGeography] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  function handleSubmit(e) {
    e.preventDefault();
    const built = buildCorrectionReportDraft({ issueType, geography, sourceUrl, summary });
    setResult(built);
  }

  return (
    <section className="sh-panel" aria-labelledby="sh-correction-heading">
      <h2 id="sh-correction-heading">Report Outdated or Conflicting Information</h2>
      <p className="sh-muted">
        Generates a <strong>local, unsent JSON draft</strong>. Nothing leaves your browser. Do not
        include personal details, phone numbers, Aadhaar, or live complaint receipts.
      </p>

      <form onSubmit={handleSubmit} noValidate className="sh-form-block">
        <div className="sh-grid">
          <div className="sh-field">
            <label htmlFor="sh-corr-type">Issue type</label>
            <select
              id="sh-corr-type"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sh-field">
            <label htmlFor="sh-corr-geo">Affected city, municipality, state, or UT</label>
            <input
              id="sh-corr-geo"
              type="text"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., Chennai, Tamil Nadu"
            />
          </div>
        </div>

        <div className="sh-field sh-field--spacer">
          <label htmlFor="sh-corr-url">Official HTTPS .gov.in / .nic.in reference URL (optional)</label>
          <input
            id="sh-corr-url"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://example.gov.in/"
          />
        </div>

        <div className="sh-field sh-field--spacer">
          <label htmlFor="sh-corr-summary">Summary of correction (minimum 15 characters)</label>
          <textarea
            id="sh-corr-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what changed and cite the official notice or department page..."
          />
        </div>

        <button type="submit" className="sh-btn sh-btn--primary">
          Generate local correction draft
        </button>
      </form>

      {result && !result.ok && (
        <div className="sh-error-box" role="alert" aria-live="assertive">
          <strong>Please fix the following before generating a draft:</strong>
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div className="sh-success-box" role="status" aria-live="polite">
          <strong>Local correction draft ready (not sent automatically).</strong>
          <pre className="sh-pre">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="sh-panel" aria-labelledby="sh-glossary-heading">
      <h2 id="sh-glossary-heading">Plain-Language Glossary</h2>
      <dl className="sh-glossary">
        {GLOSSARY_ITEMS.map((item) => (
          <div key={item.term} className="sh-card">
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
