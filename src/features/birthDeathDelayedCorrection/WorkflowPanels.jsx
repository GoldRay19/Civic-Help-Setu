/**
 * @file WorkflowPanels.jsx
 * @description Tab panels for Issue #6928: Birth and Death Registration
 * Delayed Entry and Certificate Correction.
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ESCALATION_LADDER,
  OFFICIAL_SOURCES,
  RELATED_INTERNAL_GUIDES,
  SAFETY_AND_SUPPORT_RESOURCES,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  buildSafeExport,
  createCorrectionReportDraft,
  filterSources,
} from './engine.js';
import { sanitizeTrackerEntry } from './privacy.js';
import {
  CORRECTION_ISSUE_TYPES,
  CORRECTION_TYPES,
  DATA_QUALITY_STATUSES,
  DELAY_WINDOWS,
  EVENT_TYPES,
  GOVERNANCE_TIER_LABELS,
  LOCAL_BODY_TYPES,
  OCCURRENCE_SETTINGS,
  SERVICE_PATHWAYS,
  TRACKER_STATUSES,
} from './schema.js';
import { PLAIN_LANGUAGE_GLOSSARY } from './translations.js';

function FreshnessBadge({ freshness }) {
  const tone = freshness?.tone || 'warning';
  return (
    <span className={`bddc-badge bddc-badge--${tone}`}>
      {freshness?.label || 'Unverified'}
    </span>
  );
}

function SourceProvenanceCard({ source, isOffline }) {
  return (
    <article className="bddc-source-card">
      <div className="bddc-actions-row" style={{ marginTop: 0 }}>
        <span className="bddc-tier-pill">
          {GOVERNANCE_TIER_LABELS[source.tier] || source.tier}
        </span>
        <FreshnessBadge freshness={source.freshness} />
      </div>
      <h3>{source.title}</h3>
      <dl className="bddc-source-meta">
        <div>
          <dt>Authority:</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Geography:</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Last verified:</dt>
          <dd>{source.lastVerifiedDate || 'Not yet recorded (incomplete)'}</dd>
        </div>
        <div>
          <dt>Rule version:</dt>
          <dd>{source.ruleVersion}</dd>
        </div>
      </dl>
      {source.caveat && <p>{source.caveat}</p>}
      {source.fallbackChannel && (
        <p>
          <strong>Offline / fallback channel:</strong> {source.fallbackChannel}
        </p>
      )}
      {source.safeUrl ? (
        <a
          className="bddc-official-link"
          href={source.safeUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open Official Government Link{isOffline ? ' (requires connection)' : ''}
        </a>
      ) : (
        <span className="bddc-badge bddc-badge--danger">
          Link withheld (failed HTTPS official-domain check)
        </span>
      )}
    </article>
  );
}

export function JurisdictionPlannerPanel({
  copy,
  plan,
  eventType,
  setEventType,
  servicePathway,
  setServicePathway,
  delayWindow,
  setDelayWindow,
  correctionType,
  setCorrectionType,
  occurrenceSetting,
  setOccurrenceSetting,
  stateCode,
  setStateCode,
  localBodyType,
  setLocalBodyType,
  urgentOrDisputed,
  setUrgentOrDisputed,
  isOffline,
}) {
  return (
    <div className="bddc-panel">
      <section className="bddc-card" aria-labelledby="bddc-planner-heading">
        <h2 id="bddc-planner-heading">{copy.plannerHeading}</h2>
        <div className="bddc-form-grid">
          <div className="bddc-field">
            <label htmlFor="bddc-event">{copy.eventLabel}</label>
            <select
              id="bddc-event"
              className="bddc-select"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
            >
              {EVENT_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="bddc-field">
            <label htmlFor="bddc-pathway">{copy.pathwayLabel}</label>
            <select
              id="bddc-pathway"
              className="bddc-select"
              value={servicePathway}
              onChange={(e) => setServicePathway(e.target.value)}
            >
              {SERVICE_PATHWAYS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {servicePathway === 'delayed_entry' && (
            <div className="bddc-field">
              <label htmlFor="bddc-delay">{copy.delayLabel}</label>
              <select
                id="bddc-delay"
                className="bddc-select"
                value={delayWindow}
                onChange={(e) => setDelayWindow(e.target.value)}
              >
                {DELAY_WINDOWS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {servicePathway === 'certificate_correction' && (
            <div className="bddc-field">
              <label htmlFor="bddc-correction">{copy.correctionLabel}</label>
              <select
                id="bddc-correction"
                className="bddc-select"
                value={correctionType}
                onChange={(e) => setCorrectionType(e.target.value)}
              >
                {CORRECTION_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="bddc-field">
            <label htmlFor="bddc-setting">{copy.settingLabel}</label>
            <select
              id="bddc-setting"
              className="bddc-select"
              value={occurrenceSetting}
              onChange={(e) => setOccurrenceSetting(e.target.value)}
            >
              {OCCURRENCE_SETTINGS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="bddc-field">
            <label htmlFor="bddc-state">{copy.stateLabel}</label>
            <select
              id="bddc-state"
              className="bddc-select"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bddc-field">
            <label htmlFor="bddc-local-body">{copy.localBodyLabel}</label>
            <select
              id="bddc-local-body"
              className="bddc-select"
              value={localBodyType}
              onChange={(e) => setLocalBodyType(e.target.value)}
            >
              {LOCAL_BODY_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="bddc-checkbox-row" htmlFor="bddc-urgent">
          <input
            id="bddc-urgent"
            type="checkbox"
            className="bddc-checkbox"
            checked={urgentOrDisputed}
            onChange={(e) => setUrgentOrDisputed(e.target.checked)}
          />
          <span>{copy.urgentLabel}</span>
        </label>

        <div className="bddc-summary-box" style={{ marginTop: '1.1rem' }} aria-live="polite">
          <p className="bddc-summary-basis">{plan.statutoryBasis}</p>
          <p style={{ margin: 0, lineHeight: 1.55 }}>{plan.primaryActionSummary}</p>
        </div>
      </section>

      <section className="bddc-card" aria-labelledby="bddc-authority-heading">
        <h2 id="bddc-authority-heading">{copy.authorityHeading}</h2>
        <div className="bddc-authority-grid">
          {plan.authorities.map((auth) => (
            <article key={auth.tier} className="bddc-authority-card">
              <span className="bddc-tier-pill">{auth.tierLabel}</span>
              <h3>{auth.authorityName}</h3>
              <p>{auth.roleSummary}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bddc-card" aria-labelledby="bddc-cautions-heading">
        <h2 id="bddc-cautions-heading">{copy.cautionsHeading}</h2>
        <ul className="bddc-caution-list">
          {plan.cautions.map((caution, idx) => (
            <li
              key={`${caution.title}-${idx}`}
              className={`bddc-caution-item bddc-caution-item--${caution.tone}`}
            >
              <h3>{caution.title}</h3>
              <p>{caution.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bddc-card" aria-labelledby="bddc-pou-sources-heading">
        <h2 id="bddc-pou-sources-heading">{copy.pointOfUseSources}</h2>
        <div className="bddc-source-grid">
          {plan.pointOfUseSources.map((src) => (
            <SourceProvenanceCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function DocumentsStagesPanel({ copy, plan, checkedDocs, onToggleDoc }) {
  const [docQuery, setDocQuery] = useState('');
  const checkedSet = useMemo(() => new Set(checkedDocs), [checkedDocs]);

  const filteredDocs = useMemo(() => {
    const q = docQuery.trim().toLowerCase();
    if (!q) return plan.checklist;
    return plan.checklist.filter((item) =>
      `${item.title} ${item.note} ${item.requiredLevel}`.toLowerCase().includes(q),
    );
  }, [plan.checklist, docQuery]);

  const completedCount = plan.checklist.filter((d) => checkedSet.has(d.id)).length;

  return (
    <div className="bddc-panel">
      <section className="bddc-card" aria-labelledby="bddc-docs-heading">
        <h2 id="bddc-docs-heading">{copy.docsHeading}</h2>
        <p style={{ marginTop: 0, fontSize: '0.9rem' }}>
          Progress: <strong>{completedCount}</strong> of <strong>{plan.checklist.length}</strong>{' '}
          checked locally. Do not upload scanned IDs or certificates to Civic Help Setu.
        </p>

        <div className="bddc-field" style={{ maxWidth: 360, marginBottom: '1rem' }}>
          <label htmlFor="bddc-doc-filter">Filter checklist items</label>
          <input
            id="bddc-doc-filter"
            type="search"
            className="bddc-input"
            value={docQuery}
            onChange={(e) => setDocQuery(e.target.value)}
            placeholder="e.g., NAC, JMFC, MCCD, affidavit"
          />
        </div>

        {filteredDocs.length === 0 ? (
          <EmptyState
            title="No matching documents"
            message={copy.noDocsEmpty}
            actionLabel="Clear filter"
            onAction={() => setDocQuery('')}
            compact
          />
        ) : (
          <ul className="bddc-checklist">
            {filteredDocs.map((item) => (
              <li key={item.id} className="bddc-checklist-item">
                <label htmlFor={`bddc-doc-${item.id}`}>
                  <input
                    id={`bddc-doc-${item.id}`}
                    type="checkbox"
                    className="bddc-checkbox"
                    checked={checkedSet.has(item.id)}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span>
                    <span className="bddc-doc-title">{item.title}</span>
                    <span className="bddc-badge" style={{ marginTop: '0.2rem' }}>
                      {item.requiredLevel}
                    </span>
                    <span className="bddc-doc-note">{item.note}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bddc-card" aria-labelledby="bddc-stages-heading">
        <h2 id="bddc-stages-heading">{copy.stagesHeading}</h2>
        <div className="bddc-stage-grid">
          {plan.stages.map((stage) => (
            <article key={stage.id} className="bddc-stage-card">
              <span className="bddc-tier-pill">Stage {stage.step}</span>
              <h3>{stage.title}</h3>
              <p>{stage.summary}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bddc-card" aria-labelledby="bddc-statuses-heading">
        <h2 id="bddc-statuses-heading">{copy.statusesHeading}</h2>
        <div className="bddc-table-wrap">
          <table className="bddc-table">
            <thead>
              <tr>
                <th scope="col">Status</th>
                <th scope="col">What It Means</th>
                <th scope="col">Practical Next Step</th>
              </tr>
            </thead>
            <tbody>
              {STATUS_EXPLANATIONS.map((row) => (
                <tr key={row.status}>
                  <th scope="row">{row.status}</th>
                  <td>{row.meaning}</td>
                  <td>{row.nextStep}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({ copy, referenceDate, isOffline }) {
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const results = useMemo(
    () =>
      filterSources({
        tier: tierFilter,
        status: statusFilter,
        query,
        referenceDate,
      }),
    [tierFilter, statusFilter, query, referenceDate],
  );

  const resetFilters = () => {
    setTierFilter('all');
    setStatusFilter('all');
    setQuery('');
  };

  return (
    <div className="bddc-panel">
      <section className="bddc-card" aria-labelledby="bddc-sources-heading">
        <h2 id="bddc-sources-heading">{copy.sourcesHeading}</h2>
        <div className="bddc-form-grid" style={{ marginBottom: '1rem' }}>
          <div className="bddc-field">
            <label htmlFor="bddc-source-tier">Governance tier</label>
            <select
              id="bddc-source-tier"
              className="bddc-select"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
              <option value="district">District / Courts</option>
              <option value="local_body">Local Body</option>
            </select>
          </div>

          <div className="bddc-field">
            <label htmlFor="bddc-source-status">Freshness / data quality</label>
            <select
              id="bddc-source-status"
              className="bddc-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value={DATA_QUALITY_STATUSES.VERIFIED}>Verified (&le;90d)</option>
              <option value={DATA_QUALITY_STATUSES.AGING}>Aging (91–180d)</option>
              <option value={DATA_QUALITY_STATUSES.STALE}>Stale (&gt;180d)</option>
              <option value={DATA_QUALITY_STATUSES.CONFLICTING}>Conflicting</option>
              <option value={DATA_QUALITY_STATUSES.INCOMPLETE}>Incomplete</option>
              <option value={DATA_QUALITY_STATUSES.UNAVAILABLE}>Unavailable</option>
            </select>
          </div>

          <div className="bddc-field">
            <label htmlFor="bddc-source-query">Search authority, state, or rule version</label>
            <input
              id="bddc-source-query"
              type="search"
              className="bddc-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Delhi, eJanMa, JMFC, stale"
            />
          </div>
        </div>

        <p style={{ marginTop: 0, fontSize: '0.88rem' }} aria-live="polite">
          Showing <strong>{results.length}</strong> of <strong>{OFFICIAL_SOURCES.length}</strong>{' '}
          catalogued official sources (reference date: {referenceDate}).
        </p>

        {results.length === 0 ? (
          <EmptyState
            title="No sources found"
            message={copy.noSourcesEmpty}
            actionLabel="Reset filters"
            onAction={resetFilters}
            compact
          />
        ) : (
          <div className="bddc-source-grid">
            {results.map((src) => (
              <SourceProvenanceCard key={src.id} source={src} isOffline={isOffline} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function TrackerAndCorrectionPanel({
  copy,
  plan,
  checkedDocs,
  trackerEntries,
  onAddTrackerEntry,
  onRemoveTrackerEntry,
  onLoadSamples,
  stateCode,
  referenceDate,
}) {
  const [label, setLabel] = useState('');
  const [statusId, setStatusId] = useState('checking_register');
  const [maskedRef, setMaskedRef] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');
  const [note, setNote] = useState('');
  const [trackerErrors, setTrackerErrors] = useState([]);
  const [redactionNotice, setRedactionNotice] = useState('');
  const [exportPreview, setExportPreview] = useState('');

  const [corrSourceId, setCorrSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [corrIssueType, setCorrIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [corrSummary, setCorrSummary] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrErrors, setCorrErrors] = useState([]);
  const [corrDraft, setCorrDraft] = useState(null);

  const handleTrackerSubmit = (e) => {
    e.preventDefault();
    const res = sanitizeTrackerEntry({
      label,
      stateCode,
      statusId,
      maskedRef,
      milestoneDate,
      note,
      updatedAt: referenceDate,
    });
    if (!res.entry) {
      setTrackerErrors(res.errors);
      setRedactionNotice('');
      return;
    }
    setTrackerErrors([]);
    onAddTrackerEntry(res.entry);
    setLabel('');
    setMaskedRef('');
    setMilestoneDate('');
    setNote('');
    setRedactionNotice(
      res.redactedKinds.length > 0
        ? `Saved locally with automatic privacy redaction (${res.redactedKinds.join(', ')}).`
        : 'Saved locally in this browser only.',
    );
  };

  const handleExport = (format) => {
    const output = buildSafeExport({
      plan,
      checkedDocs,
      trackerEntries,
      format,
    });
    setExportPreview(output);
    downloadTextFile(
      format === 'json'
        ? 'birth-death-workflow-summary.json'
        : 'birth-death-workflow-summary.txt',
      output,
      format === 'json' ? 'application/json' : 'text/plain;charset=utf-8',
    );
  };

  const handleCorrectionSubmit = (e) => {
    e.preventDefault();
    const res = createCorrectionReportDraft({
      sourceId: corrSourceId,
      issueType: corrIssueType,
      summary: corrSummary,
      suggestedUrl: corrUrl,
    });
    if (!res.ok) {
      setCorrErrors(res.errors);
      setCorrDraft(null);
      return;
    }
    setCorrErrors([]);
    setCorrDraft(res.draft);
  };

  const statusLabelById = useMemo(
    () => new Map(TRACKER_STATUSES.map((s) => [s.id, s.label])),
    [],
  );

  return (
    <div className="bddc-panel">
      <section className="bddc-card" aria-labelledby="bddc-tracker-heading">
        <h2 id="bddc-tracker-heading">{copy.trackerHeading}</h2>
        <p style={{ marginTop: 0, fontSize: '0.89rem' }}>
          Do <strong>not</strong> enter names, dates of birth/death, Aadhaar/PAN/passport numbers,
          phone numbers, emails, or street addresses. Sensitive patterns are auto-redacted and
          acknowledgement IDs are masked to the last 4 characters.
        </p>

        <form onSubmit={handleTrackerSubmit} noValidate>
          <div className="bddc-form-grid">
            <div className="bddc-field">
              <label htmlFor="bddc-tr-label">Short non-personal label *</label>
              <input
                id="bddc-tr-label"
                type="text"
                className="bddc-input"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Delayed birth enquiry — Ward 14"
              />
            </div>

            <div className="bddc-field">
              <label htmlFor="bddc-tr-status">Current stage / status</label>
              <select
                id="bddc-tr-status"
                className="bddc-select"
                value={statusId}
                onChange={(e) => setStatusId(e.target.value)}
              >
                {TRACKER_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="bddc-field">
              <label htmlFor="bddc-tr-ref">Optional diary / ack code (masked)</label>
              <input
                id="bddc-tr-ref"
                type="text"
                className="bddc-input"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                placeholder="Only last 4 chars kept"
              />
            </div>

            <div className="bddc-field">
              <label htmlFor="bddc-tr-date">Optional milestone date (YYYY-MM-DD)</label>
              <input
                id="bddc-tr-date"
                type="text"
                className="bddc-input"
                value={milestoneDate}
                onChange={(e) => setMilestoneDate(e.target.value)}
                placeholder="2026-12-30"
              />
            </div>
          </div>

          <div className="bddc-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="bddc-tr-note">Optional non-sensitive note</label>
            <textarea
              id="bddc-tr-note"
              rows={2}
              className="bddc-textarea"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., NAC applied at zonal counter; follow up next week."
            />
          </div>

          {trackerErrors.length > 0 && (
            <ul className="bddc-error-list" role="alert">
              {trackerErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          {redactionNotice && (
            <div className="bddc-notice-pill" role="status" aria-live="polite">
              {redactionNotice}
            </div>
          )}

          <div className="bddc-actions-row">
            <button type="submit" className="bddc-btn bddc-btn--primary">
              Save Local Note
            </button>
            <button type="button" className="bddc-btn" onClick={onLoadSamples}>
              {copy.sampleLoadBtn}
            </button>
            <button type="button" className="bddc-btn" onClick={() => handleExport('text')}>
              {copy.exportTextBtn}
            </button>
            <button type="button" className="bddc-btn" onClick={() => handleExport('json')}>
              {copy.exportJsonBtn}
            </button>
          </div>
        </form>

        {trackerEntries.length === 0 ? (
          <div style={{ marginTop: '1rem' }}>
            <EmptyState title="No local notes" message={copy.noTrackerEmpty} compact />
          </div>
        ) : (
          <ul className="bddc-tracker-list">
            {trackerEntries.map((entry) => (
              <li key={entry.id} className="bddc-tracker-item">
                <div>
                  <strong>{entry.label}</strong>
                  <p>
                    {entry.stateCode} · {statusLabelById.get(entry.statusId) || entry.statusId}
                    {entry.maskedRef ? ` · Ref: ${entry.maskedRef}` : ''}
                    {entry.milestoneDate ? ` · Date: ${entry.milestoneDate}` : ''}
                  </p>
                  {entry.note && <p>{entry.note}</p>}
                </div>
                <button
                  type="button"
                  className="bddc-btn bddc-btn--sm bddc-btn--danger"
                  onClick={() => onRemoveTrackerEntry(entry.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        {exportPreview && (
          <div className="bddc-draft-preview" aria-live="polite">
            <strong>Safe Export Preview (Local Only — Not Transmitted)</strong>
            <pre>{exportPreview}</pre>
          </div>
        )}
      </section>

      <section className="bddc-card" aria-labelledby="bddc-corr-heading">
        <h2 id="bddc-corr-heading">{copy.correctionHeading}</h2>
        <p style={{ marginTop: 0, fontSize: '0.89rem' }}>
          Spot a broken official URL, outdated pre-2026 rule wording, or missing district circular?
          Build a privacy-safe report draft locally (nothing is sent to any server).
        </p>

        <form onSubmit={handleCorrectionSubmit} noValidate>
          <div className="bddc-form-grid">
            <div className="bddc-field">
              <label htmlFor="bddc-corr-source">Official source entry</label>
              <select
                id="bddc-corr-source"
                className="bddc-select"
                value={corrSourceId}
                onChange={(e) => setCorrSourceId(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="bddc-field">
              <label htmlFor="bddc-corr-issue">Issue type</label>
              <select
                id="bddc-corr-issue"
                className="bddc-select"
                value={corrIssueType}
                onChange={(e) => setCorrIssueType(e.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bddc-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="bddc-corr-summary">Discrepancy summary (min 12 chars, no PII) *</label>
            <textarea
              id="bddc-corr-summary"
              rows={2}
              className="bddc-textarea"
              value={corrSummary}
              onChange={(e) => setCorrSummary(e.target.value)}
              placeholder="e.g., Portal FAQ still cites SDM order instead of JMFC for >2 year delays."
            />
          </div>

          <div className="bddc-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="bddc-corr-url">Optional replacement official HTTPS URL</label>
            <input
              id="bddc-corr-url"
              type="url"
              className="bddc-input"
              value={corrUrl}
              onChange={(e) => setCorrUrl(e.target.value)}
              placeholder="https://crsorgi.gov.in/"
            />
          </div>

          {corrErrors.length > 0 && (
            <ul className="bddc-error-list" role="alert">
              {corrErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          <div className="bddc-actions-row">
            <button type="submit" className="bddc-btn bddc-btn--primary">
              Generate Local Draft
            </button>
          </div>
        </form>

        {corrDraft && (
          <div className="bddc-draft-preview" role="status" aria-live="polite">
            <strong>Correction Report Draft Ready (transmitted: false)</strong>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem' }}>
              {corrDraft.disclaimer}
            </p>
            <pre>{JSON.stringify(corrDraft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function EscalationAndGlossaryPanel({ copy }) {
  return (
    <div className="bddc-panel">
      <section className="bddc-card" aria-labelledby="bddc-escalation-heading">
        <h2 id="bddc-escalation-heading">{copy.escalationHeading}</h2>
        <ol className="bddc-caution-list">
          {ESCALATION_LADDER.map((step) => (
            <li key={step.level} className="bddc-caution-item bddc-caution-item--info">
              <h3>{step.level}</h3>
              <p>{step.action}</p>
              <p style={{ marginTop: '0.25rem' }}>
                <strong>Note:</strong> {step.note}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bddc-card" aria-labelledby="bddc-safety-heading">
        <h2 id="bddc-safety-heading">Legal Aid & Emergency Contacts</h2>
        <div className="bddc-authority-grid">
          {SAFETY_AND_SUPPORT_RESOURCES.map((res) => (
            <article key={res.number} className="bddc-authority-card">
              <span className="bddc-badge bddc-badge--warning">Helpline: {res.number}</span>
              <h3>{res.name}</h3>
              <p>{res.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bddc-card" aria-labelledby="bddc-glossary-heading">
        <h2 id="bddc-glossary-heading">{copy.glossaryHeading}</h2>
        <dl className="bddc-glossary-list">
          {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
            <div key={item.term} className="bddc-glossary-item">
              <dt>{item.term}</dt>
              <dd>{item.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="bddc-card" aria-labelledby="bddc-related-heading">
        <h2 id="bddc-related-heading">Related Civic Help Setu Guides</h2>
        <div className="bddc-link-grid">
          {RELATED_INTERNAL_GUIDES.map((guide) => (
            <article key={guide.to} className="bddc-link-card">
              <h3>{guide.title}</h3>
              <p>{guide.description}</p>
              <Link className="bddc-official-link" to={guide.to}>
                Open guide
              </Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
