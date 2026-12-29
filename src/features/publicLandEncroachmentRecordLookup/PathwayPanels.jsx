/**
 * @file PathwayPanels.jsx
 * @description Modular panels for Issue #6953:
 * - SourceMetadataCard (reused in Guided Pathway & Records Directory so freshness is visible at point of use)
 * - SourcesDirectoryPanel (search/state/tier/status filters + EmptyState recovery)
 * - DocumentsAndStagesPanel (interactive checklist, 7 lawful stages, status explanations, offline summary)
 * - LocalTrackerAndCorrectionPanel (privacy-safe local notes + exports + redacted correction report draft)
 * - EscalationAndGlossaryPanel (safe escalation tiers, verified cross-links, glossary)
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CROSS_LINKS,
  ESCALATION_OPTIONS,
  ILLUSTRATIVE_SAMPLES,
  LAND_CATEGORIES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  exportLocalNotesCsv,
  exportLocalNotesJson,
  exportPathwaySummaryText,
  filterOfficialSources,
  summarizeSourceHealth,
  validateLocalNoteDraft,
} from './engine.js';
import {
  CORRECTION_ISSUE_TYPES,
  GOVERNANCE_TIER_LABELS,
  GOVERNANCE_TIERS,
} from './schema.js';
import { LAND_GLOSSARY } from './translations.js';

function freshnessBadgeClass(status) {
  if (status === 'verified') return 'plerl-badge plerl-badge--verified';
  if (status === 'unavailable' || status === 'conflicting') {
    return 'plerl-badge plerl-badge--unavailable';
  }
  return 'plerl-badge plerl-badge--stale';
}

export function SourceMetadataCard({ source }) {
  const { freshness } = source;
  return (
    <article className="plerl-source-card">
      <div className="plerl-source-header">
        <h3 style={{ margin: 0 }}>{source.title}</h3>
        <span className={freshnessBadgeClass(freshness.status)}>{freshness.label}</span>
      </div>
      <div className="plerl-meta-row">
        <span>
          <strong>Authority:</strong> {source.authority}
        </span>
        <span>
          <strong>Tier:</strong> {GOVERNANCE_TIER_LABELS[source.tier] || source.tier}
        </span>
        <span>
          <strong>Geography:</strong> {source.geography}
        </span>
        <span>
          <strong>Last verified:</strong> {source.lastVerifiedDate || 'Pending manual check'}
        </span>
        <span>
          <strong>Rule version:</strong> {source.ruleVersion}
        </span>
      </div>
      <p style={{ margin: '0.35rem 0' }}>{source.notes}</p>
      <div className="plerl-meta-row">
        {freshness.safeUrl ? (
          <a
            className="plerl-link"
            href={freshness.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Official URL: {freshness.safeUrl}
          </a>
        ) : (
          <span className="plerl-error-text">URL blocked or unavailable</span>
        )}
      </div>
      {freshness.needsCaution && (
        <p className="plerl-muted" style={{ margin: '0.35rem 0 0' }}>
          <strong>Data-quality note:</strong> {freshness.reason}{' '}
          <strong>Offline / alternative channel:</strong> {source.fallbackChannel}
        </p>
      )}
    </article>
  );
}

export function SourcesDirectoryPanel({ asOfDate }) {
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const health = useMemo(() => summarizeSourceHealth(OFFICIAL_SOURCES, asOfDate), [asOfDate]);
  const filtered = useMemo(
    () =>
      filterOfficialSources(
        OFFICIAL_SOURCES,
        { query, stateCode: stateFilter, tier: tierFilter, status: statusFilter },
        asOfDate,
      ),
    [query, stateFilter, tierFilter, statusFilter, asOfDate],
  );

  const resetFilters = () => {
    setQuery('');
    setStateFilter('ALL');
    setTierFilter('all');
    setStatusFilter('all');
  };

  return (
    <section className="plerl-card" aria-labelledby="sources-heading">
      <h2 id="sources-heading">Official Records & Source Freshness Directory</h2>
      <p className="plerl-muted">
        Every entry shows its issuing authority, HTTPS source URL, last-verified date, geography,
        and statutory rule version as of {asOfDate}. Outdated, incomplete, conflicting, and
        unavailable portals remain visibly flagged rather than silently removed.
      </p>

      <div className="plerl-stats-bar" aria-label="Source freshness summary">
        <span className="plerl-badge plerl-badge--neutral">Total: {health.total}</span>
        <span className="plerl-badge plerl-badge--verified">Verified: {health.verified}</span>
        <span className="plerl-badge plerl-badge--aging">Aging: {health.aging}</span>
        <span className="plerl-badge plerl-badge--stale">Stale: {health.stale}</span>
        <span className="plerl-badge plerl-badge--incomplete">Incomplete: {health.incomplete}</span>
        <span className="plerl-badge plerl-badge--conflicting">
          Conflicting: {health.conflicting}
        </span>
        <span className="plerl-badge plerl-badge--unavailable">
          Unavailable: {health.unavailable}
        </span>
      </div>

      <div className="plerl-grid" style={{ marginBottom: '1rem' }}>
        <div className="plerl-field">
          <label htmlFor="plerl-source-search">Search official sources</label>
          <input
            id="plerl-source-search"
            type="search"
            className="plerl-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Bhulekh, CPGRAMS, Railways, DDA"
          />
        </div>
        <div className="plerl-field">
          <label htmlFor="plerl-source-state">Filter by geography / state</label>
          <select
            id="plerl-source-state"
            className="plerl-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="ALL">All geographies (Central + States)</option>
            {STATE_PROFILES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name} (+ Central)
              </option>
            ))}
          </select>
        </div>
        <div className="plerl-field">
          <label htmlFor="plerl-source-tier">Filter by tier</label>
          <select
            id="plerl-source-tier"
            className="plerl-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            {GOVERNANCE_TIERS.map((tier) => (
              <option key={tier} value={tier}>
                {GOVERNANCE_TIER_LABELS[tier]}
              </option>
            ))}
          </select>
        </div>
        <div className="plerl-field">
          <label htmlFor="plerl-source-status">Filter by freshness status</label>
          <select
            id="plerl-source-status"
            className="plerl-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified (≤90 days)</option>
            <option value="aging">Aging (91–180 days)</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="incomplete">Incomplete</option>
            <option value="conflicting">Conflicting</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching source records found"
          message="Try broadening your search keyword or resetting the geography, tier, or freshness filters."
          actionLabel="Reset source filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="plerl-grid--two">
          {filtered.map((source) => (
            <SourceMetadataCard key={source.id} source={source} />
          ))}
        </div>
      )}
    </section>
  );
}

export function DocumentsAndStagesPanel({ plan, checkedDocs, onToggleDoc }) {
  const [summaryPreview, setSummaryPreview] = useState('');

  const handleGeneratePacket = () => {
    setSummaryPreview(exportPathwaySummaryText(plan));
  };

  return (
    <>
      <section className="plerl-card" aria-labelledby="docs-heading">
        <h2 id="docs-heading">Document Preparation Checklist ({plan.stateProfile.name})</h2>
        <p className="plerl-muted">
          Local checklist only — checking items does not upload files or submit any application.
          Relevant state terminology: <strong>{plan.stateProfile.recordTerminology}</strong>.
        </p>
        <ul className="plerl-checklist">
          {plan.recommendedDocuments.map((doc) => {
            const isChecked = checkedDocs.includes(doc.id);
            return (
              <li key={doc.id} className="plerl-checklist-item">
                <input
                  id={`check-${doc.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleDoc(doc.id)}
                />
                <div>
                  <label htmlFor={`check-${doc.id}`} style={{ fontWeight: 600, cursor: 'pointer' }}>
                    [{doc.group}] {doc.label}
                  </label>
                  <div className="plerl-muted">Privacy tip: {doc.privacyTip}</div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="plerl-btn-row">
          <button
            type="button"
            className="plerl-btn plerl-btn--primary"
            onClick={handleGeneratePacket}
          >
            Generate offline summary packet
          </button>
          <button
            type="button"
            className="plerl-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print this guide
          </button>
        </div>
        {summaryPreview && (
          <div style={{ marginTop: '0.9rem' }}>
            <h3>Printable / Offline Pathway Summary (No Personal Data)</h3>
            <pre className="plerl-pre">{summaryPreview}</pre>
          </div>
        )}
      </section>

      <section className="plerl-card" aria-labelledby="stages-heading">
        <h2 id="stages-heading">Lawful Process Stages (7 Steps)</h2>
        <ol className="plerl-stage-list">
          {PROCESS_STAGES.map((stage) => (
            <li key={stage.id} className="plerl-stage-item">
              <h3>
                Stage {stage.order}: {stage.title}
              </h3>
              <p className="plerl-muted" style={{ margin: '0.2rem 0' }}>
                <strong>Typical actors:</strong> {stage.typicalActors}
              </p>
              <p style={{ margin: '0.3rem 0' }}>{stage.description}</p>
              <p className="plerl-muted" style={{ margin: 0 }}>
                <strong>Expected paper trail:</strong> {stage.expectedProof}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="plerl-card" aria-labelledby="statuses-heading">
        <h2 id="statuses-heading">Plain-Language Official Status Explanations</h2>
        <div className="plerl-grid--two">
          {STATUS_EXPLANATIONS.map((item) => (
            <article key={item.status} className="plerl-source-card">
              <h3>{item.status}</h3>
              <p style={{ margin: '0.3rem 0' }}>{item.meaning}</p>
              <p className="plerl-muted" style={{ margin: 0 }}>
                <strong>Next lawful step:</strong> {item.nextLawfulStep}
              </p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

export function LocalTrackerAndCorrectionPanel({
  notes,
  asOfDate,
  defaultStateCode,
  defaultLandCategoryId,
  onAddNote,
  onDeleteNote,
  onLoadSamples,
  onClearAll,
}) {
  const [maskedRef, setMaskedRef] = useState('');
  const [stateCode, setStateCode] = useState(defaultStateCode || 'MH');
  const [districtLabel, setDistrictLabel] = useState('');
  const [landCategoryId, setLandCategoryId] = useState(
    defaultLandCategoryId || 'revenue_govt_land',
  );
  const [stageId, setStageId] = useState('record_lookup');
  const [shortTitle, setShortTitle] = useState('');
  const [factualNotes, setFactualNotes] = useState('');
  const [notedDate, setNotedDate] = useState(asOfDate);
  const [formError, setFormError] = useState('');
  const [formFeedback, setFormFeedback] = useState('');
  const [exportText, setExportText] = useState('');

  const [corrSourceId, setCorrSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [corrIssueType, setCorrIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [corrSuggestedUrl, setCorrSuggestedUrl] = useState('');
  const [corrDescription, setCorrDescription] = useState('');
  const [corrError, setCorrError] = useState('');
  const [corrDraft, setCorrDraft] = useState(null);

  const handleSaveNote = (event) => {
    event.preventDefault();
    setFormError('');
    setFormFeedback('');

    const result = validateLocalNoteDraft(
      {
        maskedRef,
        stateCode,
        districtLabel,
        landCategoryId,
        stageId,
        shortTitle,
        factualNotes,
        notedDate,
      },
      notes,
      asOfDate,
    );

    if (!result.valid) {
      setFormError(result.error);
      return;
    }

    onAddNote(result.note);
    setMaskedRef('');
    setDistrictLabel('');
    setShortTitle('');
    setFactualNotes('');
    setFormFeedback(
      result.redactedKeys.length > 0
        ? `Saved locally with automatic redaction (${result.redactedKeys.join(', ')}). Not officially confirmed.`
        : 'Saved locally on this device only. Not officially confirmed.',
    );
  };

  const handleBuildCorrection = (event) => {
    event.preventDefault();
    setCorrError('');
    setCorrDraft(null);
    const result = buildCorrectionReportDraft({
      sourceId: corrSourceId,
      issueType: corrIssueType,
      suggestedUrl: corrSuggestedUrl,
      description: corrDescription,
    });
    if (!result.valid) {
      setCorrError(result.error);
      return;
    }
    setCorrDraft(result);
    setCorrDescription('');
    setCorrSuggestedUrl('');
  };

  return (
    <>
      <section className="plerl-card" aria-labelledby="tracker-heading">
        <h2 id="tracker-heading">Privacy-Safe Local Tracking Notes</h2>
        <p className="plerl-muted">
          Stored strictly in your browser&apos;s local storage. Entries are labeled{' '}
          <strong>User-entered • Not officially confirmed</strong> and are separated from{' '}
          <strong>Illustrative samples</strong>. Raw Aadhaar, PAN, phone numbers, emails, GPS
          coordinates (5+ decimals), OTP/passwords, and labeled private names are redacted
          automatically.
        </p>

        <form onSubmit={handleSaveNote} noValidate>
          <div className="plerl-grid">
            <div className="plerl-field">
              <label htmlFor="plerl-masked-ref">Masked reference code *</label>
              <input
                id="plerl-masked-ref"
                type="text"
                className="plerl-input"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                placeholder="e.g., REV-****-401"
              />
            </div>
            <div className="plerl-field">
              <label htmlFor="plerl-note-state">State / UT</label>
              <select
                id="plerl-note-state"
                className="plerl-select"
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
            <div className="plerl-field">
              <label htmlFor="plerl-note-district">District / ward (non-personal)</label>
              <input
                id="plerl-note-district"
                type="text"
                className="plerl-input"
                value={districtLabel}
                onChange={(e) => setDistrictLabel(e.target.value)}
                placeholder="e.g., Ward 14 / Pune"
              />
            </div>
            <div className="plerl-field">
              <label htmlFor="plerl-note-date">Observation date (YYYY-MM-DD) *</label>
              <input
                id="plerl-note-date"
                type="text"
                className="plerl-input"
                value={notedDate}
                onChange={(e) => setNotedDate(e.target.value)}
              />
            </div>
            <div className="plerl-field">
              <label htmlFor="plerl-note-category">Land category</label>
              <select
                id="plerl-note-category"
                className="plerl-select"
                value={landCategoryId}
                onChange={(e) => setLandCategoryId(e.target.value)}
              >
                {LAND_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="plerl-field">
              <label htmlFor="plerl-note-stage">Current stage</label>
              <select
                id="plerl-note-stage"
                className="plerl-select"
                value={stageId}
                onChange={(e) => setStageId(e.target.value)}
              >
                {PROCESS_STAGES.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    Stage {stage.order}: {stage.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="plerl-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="plerl-note-title">Short factual title *</label>
            <input
              id="plerl-note-title"
              type="text"
              className="plerl-input"
              value={shortTitle}
              onChange={(e) => setShortTitle(e.target.value)}
              placeholder="e.g., Requesting certified A-Register extract"
            />
          </div>

          <div className="plerl-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="plerl-note-body">Factual progress notes (no private names or IDs)</label>
            <textarea
              id="plerl-note-body"
              className="plerl-textarea"
              value={factualNotes}
              onChange={(e) => setFactualNotes(e.target.value)}
              placeholder="Record dates, office desks, and official status labels only."
            />
          </div>

          {formError && (
            <p className="plerl-error-text" role="alert">
              {formError}
            </p>
          )}
          {formFeedback && (
            <p className="plerl-success-text" role="status" aria-live="polite">
              {formFeedback}
            </p>
          )}

          <div className="plerl-btn-row">
            <button type="submit" className="plerl-btn plerl-btn--primary">
              Save local tracking note
            </button>
            <button type="button" className="plerl-btn" onClick={() => onLoadSamples(ILLUSTRATIVE_SAMPLES)}>
              Load illustrative sample notes
            </button>
            <button
              type="button"
              className="plerl-btn"
              disabled={notes.length === 0}
              onClick={() => setExportText(exportLocalNotesJson(notes))}
            >
              Preview redacted JSON export
            </button>
            <button
              type="button"
              className="plerl-btn"
              disabled={notes.length === 0}
              onClick={() => setExportText(exportLocalNotesCsv(notes))}
            >
              Preview safe CSV export
            </button>
            {notes.length > 0 && (
              <button type="button" className="plerl-btn plerl-btn--danger" onClick={onClearAll}>
                Clear all local data
              </button>
            )}
          </div>
        </form>

        {notes.length === 0 ? (
          <div style={{ marginTop: '1rem' }}>
            <EmptyState
              title="No local tracking notes saved yet"
              message="Add a masked reference note above or load illustrative sample entries to explore the workflow safely."
              provenanceNote="Local-only storage • Not officially confirmed"
              compact
            />
          </div>
        ) : (
          <ul className="plerl-note-list">
            {notes.map((note) => (
              <li key={note.id} className="plerl-note-item">
                <div className="plerl-source-header">
                  <strong>
                    {note.maskedRef} — {note.shortTitle}
                  </strong>
                  <span
                    className={
                      note.isIllustrativeSample
                        ? 'plerl-badge plerl-badge--aging'
                        : 'plerl-badge plerl-badge--neutral'
                    }
                  >
                    {note.isIllustrativeSample
                      ? 'Illustrative sample • Not real record'
                      : 'User-entered • Not officially confirmed'}
                  </span>
                </div>
                <div className="plerl-meta-row">
                  <span>State: {note.stateCode}</span>
                  {note.districtLabel && <span>Area: {note.districtLabel}</span>}
                  <span>Stage: {note.stageId}</span>
                  <span>Date: {note.notedDate}</span>
                </div>
                {note.factualNotes && <p style={{ margin: '0.3rem 0' }}>{note.factualNotes}</p>}
                <button
                  type="button"
                  className="plerl-btn"
                  onClick={() => onDeleteNote(note.id)}
                >
                  Remove {note.maskedRef}
                </button>
              </li>
            ))}
          </ul>
        )}

        {exportText && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Export Preview (Redacted & Formula-Safe)</h3>
            <pre className="plerl-pre">{exportText}</pre>
          </div>
        )}
      </section>

      <section className="plerl-card" aria-labelledby="correction-heading">
        <h2 id="correction-heading">Source Correction Report Draft (Local Only)</h2>
        <p className="plerl-muted">
          Spot a broken link, outdated rule version, or conflicting agency note? Prepare a redacted
          correction draft below and share it via the repository issue tracker. Nothing is sent
          automatically from this browser.
        </p>

        <form onSubmit={handleBuildCorrection} noValidate>
          <div className="plerl-grid">
            <div className="plerl-field">
              <label htmlFor="plerl-corr-source">Official source entry</label>
              <select
                id="plerl-corr-source"
                className="plerl-select"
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
            <div className="plerl-field">
              <label htmlFor="plerl-corr-type">Issue type</label>
              <select
                id="plerl-corr-type"
                className="plerl-select"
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
            <div className="plerl-field">
              <label htmlFor="plerl-corr-url">Suggested official HTTPS URL (optional)</label>
              <input
                id="plerl-corr-url"
                type="url"
                className="plerl-input"
                value={corrSuggestedUrl}
                onChange={(e) => setCorrSuggestedUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="plerl-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="plerl-corr-desc">What changed or needs review? *</label>
            <textarea
              id="plerl-corr-desc"
              className="plerl-textarea"
              value={corrDescription}
              onChange={(e) => setCorrDescription(e.target.value)}
              placeholder="Describe the updated circular, broken portal path, or custody conflict (no personal data)."
            />
          </div>

          {corrError && (
            <p className="plerl-error-text" role="alert">
              {corrError}
            </p>
          )}

          <div className="plerl-btn-row">
            <button type="submit" className="plerl-btn plerl-btn--primary">
              Prepare redacted correction draft
            </button>
          </div>
        </form>

        {corrDraft && (
          <div style={{ marginTop: '0.9rem' }}>
            <p className="plerl-success-text" role="status" aria-live="polite">
              Correction draft prepared locally (not transmitted).
              {corrDraft.hadSensitiveData
                ? ` Sensitive details redacted: ${corrDraft.redactedKeys.join(', ')}.`
                : ''}
            </p>
            <pre className="plerl-pre">{JSON.stringify(corrDraft.report, null, 2)}</pre>
          </div>
        )}
      </section>
    </>
  );
}

export function EscalationAndGlossaryPanel() {
  return (
    <>
      <section className="plerl-card" aria-labelledby="escalation-heading">
        <h2 id="escalation-heading">Safe Escalation Ladder</h2>
        <div className="plerl-grid--two">
          {ESCALATION_OPTIONS.map((opt) => (
            <article key={opt.level} className="plerl-source-card">
              <h3>{opt.level}</h3>
              <p style={{ margin: '0.25rem 0' }}>
                <strong>Channel:</strong> {opt.channel}
              </p>
              <p style={{ margin: '0.25rem 0' }}>
                <strong>When to use:</strong> {opt.whenToUse}
              </p>
              <p className="plerl-muted" style={{ margin: 0 }}>
                {opt.note}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="plerl-card" aria-labelledby="crosslinks-heading">
        <h2 id="crosslinks-heading">Related Civic Help Setu Guides</h2>
        <div className="plerl-cross-link-grid">
          {CROSS_LINKS.map((link) => (
            <div key={link.to} className="plerl-cross-link-card">
              <Link to={link.to} className="plerl-link">
                <strong>{link.title}</strong>
              </Link>
              <p className="plerl-muted" style={{ margin: '0.3rem 0 0' }}>
                {link.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="plerl-card" aria-labelledby="glossary-heading">
        <h2 id="glossary-heading">Plain-Language Land Record Glossary</h2>
        <dl style={{ margin: 0, display: 'grid', gap: '0.7rem' }}>
          {LAND_GLOSSARY.map((item) => (
            <div key={item.term} className="plerl-stage-item">
              <dt style={{ fontWeight: 700 }}>{item.term}</dt>
              <dd style={{ margin: '0.25rem 0 0' }}>{item.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
