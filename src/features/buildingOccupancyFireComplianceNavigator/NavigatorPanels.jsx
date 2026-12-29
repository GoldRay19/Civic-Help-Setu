import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  History,
  Info,
  PhoneCall,
  Scale,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITIES,
  BUILDING_USES,
  GLOSSARY_TERMS,
  HEIGHT_BANDS,
  ILLUSTRATIVE_SCENARIOS,
  ISSUE_TYPES_FOR_SOURCE_GAP,
  JURISDICTIONS,
  OCCUPANCY_CLASSES,
  OFFICIAL_SOURCES,
  RECORD_STATUS_OPTIONS,
  RECORD_TYPES,
  WORKFLOW_GOALS,
} from './catalog.js';
import {
  buildSourceCorrectionDraft,
  filterSourcesDirectory,
} from './engine.js';
import {
  CONFLICT_REVIEW_STATUSES,
  DATA_KINDS,
  DEFAULT_REFERENCE_DATE,
  isCleanOfficialGovUrl,
} from './schema.js';

export function KindBadge({ dataKind, label }) {
  const map = {
    [DATA_KINDS.OFFICIAL_REFERENCE]: { cls: 'bofr-badge--official', text: 'OFFICIAL REFERENCE' },
    [DATA_KINDS.DERIVED_GUIDANCE]: { cls: 'bofr-badge--derived', text: 'DERIVED GUIDANCE' },
    [DATA_KINDS.LOCAL_REPORT_UNVERIFIED]: { cls: 'bofr-badge--unverified', text: 'USER NOTE · UNVERIFIED' },
    [DATA_KINDS.ILLUSTRATIVE_EDGE_CASE]: { cls: 'bofr-badge--illustrative', text: 'ILLUSTRATIVE EDGE CASE' },
  };
  const meta = map[dataKind] || map[DATA_KINDS.DERIVED_GUIDANCE];
  return <span className={`bofr-badge ${meta.cls}`}>{label || meta.text}</span>;
}

export function FreshnessBadge({ state }) {
  const map = {
    verified_current: { cls: 'bofr-badge--verified', text: '[VERIFIED]' },
    outdated: { cls: 'bofr-badge--outdated', text: '[OUTDATED]' },
    incomplete: { cls: 'bofr-badge--incomplete', text: '[INCOMPLETE]' },
    conflicting: { cls: 'bofr-badge--conflicting', text: '[CONFLICTING]' },
    unavailable: { cls: 'bofr-badge--unavailable', text: '[UNAVAILABLE]' },
  };
  const meta = map[state] || map.unavailable;
  return <span className={`bofr-badge ${meta.cls}`}>{meta.text}</span>;
}

export function SafeOfficialLink({ url, label }) {
  if (!url || !isCleanOfficialGovUrl(url)) {
    return (
      <span className="bofr-unavailable-link">
        Online link unavailable — verify at local municipal / fire office counter
      </span>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="bofr-official-link"
    >
      <span>{label}</span>
      <ExternalLink size={14} aria-hidden="true" />
    </a>
  );
}

export function EmergencyBanner({
  t,
  triggers,
  selectedTriggerIds,
  onToggleTrigger,
  triage,
}) {
  return (
    <section
      className={`bofr-emergency ${triage.isEmergency ? 'bofr-emergency--active' : ''}`}
      aria-label="Emergency safety triage"
    >
      <div className="bofr-emergency__header">
        <PhoneCall size={20} aria-hidden="true" />
        <div>
          <h2>{t.emergencyTitle}</h2>
          <p>{t.emergencyBody}</p>
        </div>
      </div>

      <fieldset className="bofr-emergency__fieldset">
        <legend>{t.emergencyQuestion}</legend>
        <div className="bofr-emergency__grid">
          {triggers.map((trigger) => (
            <label key={trigger.id} className="bofr-check-pill">
              <input
                type="checkbox"
                checked={selectedTriggerIds.includes(trigger.id)}
                onChange={() => onToggleTrigger(trigger.id)}
              />
              <span>{trigger.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {triage.isEmergency && (
        <div className="bofr-emergency__alert" role="alert" aria-live="assertive">
          <ShieldAlert size={20} aria-hidden="true" />
          <div>
            <strong>{triage.message}</strong>
            <div className="bofr-emergency__contacts">
              {triage.contacts.map((c) => (
                <a key={c.id} href={`tel:${c.number}`} className="bofr-emergency__call-btn">
                  Call {c.number} ({c.title})
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function NavigatorPanel({
  t,
  inputs,
  onChangeInput,
  navigationResult,
  checklist,
  onToggleChecklist,
  onApplyScenario,
}) {
  return (
    <div className="bofr-panel-stack">
      <section className="bofr-card" aria-labelledby="bofr-inputs-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-inputs-heading">1. Configure Building &amp; Jurisdiction Scope</h2>
          <KindBadge dataKind={DATA_KINDS.DERIVED_GUIDANCE} label={t.labels.derivedBadge} />
        </div>

        <div className="bofr-form-grid">
          <label className="bofr-field">
            <span>{t.labels.jurisdiction}</span>
            <select
              value={inputs.jurisdictionId}
              onChange={(e) => onChangeInput('jurisdictionId', e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
          </label>

          <label className="bofr-field">
            <span>{t.labels.goal}</span>
            <select
              value={inputs.goalId}
              onChange={(e) => onChangeInput('goalId', e.target.value)}
            >
              {WORKFLOW_GOALS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>

          <label className="bofr-field">
            <span>{t.labels.occupancy}</span>
            <select
              value={inputs.occupancyId}
              onChange={(e) => onChangeInput('occupancyId', e.target.value)}
            >
              {OCCUPANCY_CLASSES.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nbcGroup} — {o.label}
                </option>
              ))}
            </select>
          </label>

          <label className="bofr-field">
            <span>{t.labels.heightBand}</span>
            <select
              value={inputs.heightBandId}
              onChange={(e) => onChangeInput('heightBandId', e.target.value)}
            >
              {HEIGHT_BANDS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
          </label>

          <label className="bofr-field bofr-field--wide">
            <span>{t.labels.buildingUse}</span>
            <select
              value={inputs.buildingUseId}
              onChange={(e) => onChangeInput('buildingUseId', e.target.value)}
            >
              {BUILDING_USES.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="bofr-scenarios">
          <div className="bofr-scenarios__label">
            <KindBadge dataKind={DATA_KINDS.ILLUSTRATIVE_EDGE_CASE} label={t.labels.illustrativeBadge} />
            <span>Load a synthetic edge-case walkthrough (not real buildings):</span>
          </div>
          <div className="bofr-scenarios__actions">
            {ILLUSTRATIVE_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className="bofr-btn bofr-btn--secondary"
                onClick={() => onApplyScenario(sc)}
              >
                {sc.title}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="bofr-card" aria-labelledby="bofr-routing-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-routing-heading">2. Routed Authorities &amp; Uncertainty States</h2>
          <FreshnessBadge state={navigationResult.jurisdiction.freshnessState} />
        </div>

        <div className="bofr-highlight-grid">
          <div className="bofr-subcard">
            <h3>Primary Competent Authority</h3>
            <p className="bofr-strong">{navigationResult.primaryAuthority.name}</p>
            <p className="bofr-muted">
              Channels: {navigationResult.primaryAuthority.channels.join(' · ')}
            </p>
          </div>
          <div className="bofr-subcard">
            <h3>Occupancy / OC Authority ({navigationResult.jurisdiction.name})</h3>
            <p>{navigationResult.jurisdiction.ocAuthorityLabel}</p>
            <p className="bofr-muted">{navigationResult.jurisdiction.heightThresholdNote}</p>
          </div>
          <div className="bofr-subcard">
            <h3>Fire Authority ({navigationResult.jurisdiction.name})</h3>
            <p>{navigationResult.jurisdiction.fireAuthorityLabel}</p>
            <p className="bofr-muted">{navigationResult.jurisdiction.renewalNote}</p>
          </div>
        </div>

        {navigationResult.uncertaintyFlags.length > 0 && (
          <div className="bofr-callout bofr-callout--warn" role="status">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
              <strong>Uncertainty &amp; Scope Boundaries ({navigationResult.uncertaintyFlags.length})</strong>
              <ul className="bofr-list">
                {navigationResult.uncertaintyFlags.map((flag) => (
                  <li key={flag.id}>
                    <span className="bofr-mono">[{flag.code}]</span> {flag.message}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      <section className="bofr-card" aria-labelledby="bofr-trace-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-trace-heading">3. Explainable Decision Path</h2>
          <span className="bofr-mono bofr-muted">Rule v{navigationResult.ruleVersion}</span>
        </div>
        <ol className="bofr-trace-list">
          {navigationResult.decisionPath.map((node) => (
            <li key={node.ruleId} className="bofr-trace-item">
              <div className="bofr-trace-item__top">
                <span className="bofr-step-num">{node.step}</span>
                <strong>{node.label}</strong>
                <span className="bofr-badge bofr-badge--derived">{node.outcome}</span>
              </div>
              <p>{node.reason}</p>
              <p className="bofr-muted bofr-mono">
                Rule: {node.ruleId} · Sources: {node.sourceIds.join(', ')}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bofr-card" aria-labelledby="bofr-checklist-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-checklist-heading">
            <ClipboardCheck size={18} aria-hidden="true" /> Verification Checklist ({checklist.doneCount}/{checklist.totalCount})
          </h2>
          <span className="bofr-badge bofr-badge--derived">{checklist.percentComplete}%</span>
        </div>
        <div className="bofr-checklist">
          {checklist.items.map((item) => (
            <label key={item.id} className="bofr-checklist__item">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => onToggleChecklist(item.id)}
              />
              <span>
                <strong className="bofr-stage-tag">{item.stage}</strong> {item.label}
              </span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}

export function CrossCheckAndConflictsPanel({
  t,
  recordStatuses,
  onChangeRecordStatus,
  navigationResult,
  conflictReviews,
  onReviewConflict,
}) {
  const [activeReviewId, setActiveReviewId] = useState(null);
  const [reviewStatus, setReviewStatus] = useState('under_review');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewError, setReviewError] = useState('');

  const handleOpenReview = (conflictId) => {
    const existing = conflictReviews[conflictId];
    setActiveReviewId(conflictId);
    setReviewStatus(existing?.status || 'under_review');
    setReviewNote(existing?.note || '');
    setReviewError('');
  };

  const handleSubmitReview = (e, conflictId) => {
    e.preventDefault();
    const res = onReviewConflict({
      conflictId,
      status: reviewStatus,
      note: reviewNote,
    });
    if (!res.ok) {
      setReviewError(res.errors.join(' '));
      return;
    }
    setReviewError('');
    setActiveReviewId(null);
  };

  return (
    <div className="bofr-panel-stack">
      <section className="bofr-card" aria-labelledby="bofr-xcheck-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-xcheck-heading">Public-Record Cross-Check Matrix</h2>
          <KindBadge dataKind={DATA_KINDS.LOCAL_REPORT_UNVERIFIED} label="MANUAL INPUT · NOT LIVE" />
        </div>
        <p className="bofr-muted">{t.labels.noLiveIntegration}</p>

        <div className="bofr-record-grid">
          {navigationResult.requiredRecords.map((rec) => (
            <div key={rec.id} className="bofr-record-card">
              <div className="bofr-record-card__top">
                <h3>{rec.shortTitle}</h3>
                {rec.prerequisiteMissing && (
                  <span className="bofr-badge bofr-badge--conflicting">PREREQ GAP</span>
                )}
              </div>
              <p className="bofr-muted">{rec.summary}</p>
              <p className="bofr-meta">
                Issuer: {rec.issuerName} · Fee/SLA: <em>not verified (null)</em>
              </p>
              <label className="bofr-field">
                <span>Observed status for {rec.shortTitle}</span>
                <select
                  value={recordStatuses[rec.id] || 'not_checked'}
                  onChange={(e) => onChangeRecordStatus(rec.id, e.target.value)}
                >
                  {RECORD_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ))}
        </div>
      </section>

      <section className="bofr-card" aria-labelledby="bofr-conflicts-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-conflicts-heading">
            <Scale size={18} aria-hidden="true" /> Flagged Discrepancies &amp; Conflict Review ({navigationResult.detectedConflicts.length})
          </h2>
          <KindBadge dataKind={DATA_KINDS.DERIVED_GUIDANCE} label={t.labels.derivedBadge} />
        </div>

        {navigationResult.detectedConflicts.length === 0 ? (
          <EmptyState
            title="No conflicting records detected yet"
            message="Update observed statuses above (for example: Part-OC + missing Final Fire NOC, or RERA present + OC missing) to test conflict detection and review workflow."
            compact
          />
        ) : (
          <div className="bofr-conflict-list">
            {navigationResult.detectedConflicts.map((conflict) => {
              const rev = conflictReviews[conflict.id];
              const isOpen = activeReviewId === conflict.id;
              return (
                <article key={conflict.id} className="bofr-conflict-card">
                  <div className="bofr-conflict-card__top">
                    <div>
                      <span className={`bofr-badge bofr-badge--severity-${conflict.severity}`}>
                        [{conflict.severity.toUpperCase()}]
                      </span>{' '}
                      <span className="bofr-badge bofr-badge--incomplete">
                        Review: {rev ? rev.status : 'open'}
                      </span>
                      <h3>{conflict.title}</h3>
                    </div>
                    <button
                      type="button"
                      className="bofr-btn bofr-btn--secondary"
                      onClick={() => (isOpen ? setActiveReviewId(null) : handleOpenReview(conflict.id))}
                    >
                      {isOpen ? 'Cancel' : 'Update Review'}
                    </button>
                  </div>
                  <p>{conflict.explanation}</p>
                  <p className="bofr-muted">
                    Linked records: {conflict.relatedRecordIds.join(', ')} · Check with:{' '}
                    {conflict.suggestedAuthorityIds.join(', ')}
                  </p>
                  {rev?.note && (
                    <div className="bofr-review-saved">
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>
                        <strong>Saved review ({rev.updatedDate}):</strong> {rev.note}
                        {rev.redactedSensitiveInput && ' (auto-redacted)'}
                      </span>
                    </div>
                  )}

                  {isOpen && (
                    <form
                      className="bofr-inline-form"
                      onSubmit={(e) => handleSubmitReview(e, conflict.id)}
                    >
                      <label className="bofr-field">
                        <span>Review status</span>
                        <select
                          value={reviewStatus}
                          onChange={(e) => setReviewStatus(e.target.value)}
                        >
                          {CONFLICT_REVIEW_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="bofr-field">
                        <span>Verification note (PII auto-redacted)</span>
                        <textarea
                          rows={2}
                          value={reviewNote}
                          onChange={(e) => setReviewNote(e.target.value)}
                          placeholder="Note which official register or office response was reviewed..."
                        />
                      </label>
                      {reviewError && <p className="bofr-error-text" role="alert">{reviewError}</p>}
                      <button type="submit" className="bofr-btn bofr-btn--primary">
                        Save Conflict Review
                      </button>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function LifecycleAndAuthoritiesPanel({ navigationResult }) {
  return (
    <div className="bofr-panel-stack">
      <section className="bofr-card" aria-labelledby="bofr-stages-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-stages-heading">End-to-End Occupancy &amp; Fire Record Lifecycle</h2>
          <KindBadge dataKind={DATA_KINDS.OFFICIAL_REFERENCE} />
        </div>
        <ol className="bofr-stage-list">
          {navigationResult.processStages.map((stage) => (
            <li key={stage.id} className="bofr-stage-card">
              <div className="bofr-stage-card__head">
                <span className="bofr-step-num">{stage.order}</span>
                <h3>{stage.title}</h3>
              </div>
              <p>{stage.citizenAction}</p>
              <p className="bofr-muted">
                Records: {stage.recordIds.join(', ')} · Authorities: {stage.authorityIds.join(', ')}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bofr-card" aria-labelledby="bofr-auth-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-auth-heading">Public Authority Directory &amp; Routing Boundaries</h2>
          <KindBadge dataKind={DATA_KINDS.OFFICIAL_REFERENCE} />
        </div>
        <div className="bofr-record-grid">
          {AUTHORITIES.map((auth) => (
            <article key={auth.id} className="bofr-subcard">
              <span className="bofr-badge bofr-badge--official">{auth.level.toUpperCase()}</span>
              <h3>{auth.name}</h3>
              <ul className="bofr-list">
                {auth.handles.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="bofr-muted">Channels: {auth.channels.join(' · ')}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function UnverifiedObservationsPanel({
  t,
  localNotes,
  onAddNote,
  onDeleteNote,
}) {
  const [buildingLabel, setBuildingLabel] = useState('');
  const [recordTypeId, setRecordTypeId] = useState('final_fire_noc');
  const [observedDate, setObservedDate] = useState('');
  const [observationText, setObservationText] = useState('');
  const [formError, setFormError] = useState('');
  const [warnings, setWarnings] = useState([]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onAddNote({
      buildingLabel,
      recordTypeId,
      observedDate,
      observationText,
    });
    if (!res.ok) {
      setFormError(res.errors.join(' '));
      setWarnings([]);
      return;
    }
    setFormError('');
    setWarnings(res.warnings || []);
    setBuildingLabel('');
    setObservedDate('');
    setObservationText('');
  };

  return (
    <div className="bofr-panel-stack">
      <section className="bofr-card bofr-card--unverified" aria-labelledby="bofr-obs-form-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-obs-form-heading">Add Local Observation Note (Strictly Unverified)</h2>
          <KindBadge dataKind={DATA_KINDS.LOCAL_REPORT_UNVERIFIED} label={t.labels.unverifiedBadge} />
        </div>
        <p className="bofr-muted">
          Notes stay on your device (or session memory) and are NEVER treated as official records, published publicly, or sent to any government department. No file uploads are accepted. Phone numbers, emails, Aadhaar/PAN, unit/plot IDs, and certificate numbers are automatically redacted.
        </p>

        <form className="bofr-form-stack" onSubmit={handleSubmit}>
          <div className="bofr-form-grid">
            <label className="bofr-field">
              <span>Non-personal site label</span>
              <input
                type="text"
                value={buildingLabel}
                onChange={(e) => setBuildingLabel(e.target.value)}
                placeholder="e.g., Ward 14 commercial complex (north wing)"
              />
            </label>
            <label className="bofr-field">
              <span>Related public record</span>
              <select
                value={recordTypeId}
                onChange={(e) => setRecordTypeId(e.target.value)}
              >
                {RECORD_TYPES.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.shortTitle}
                  </option>
                ))}
              </select>
            </label>
            <label className="bofr-field">
              <span>Observed date (optional YYYY-MM-DD)</span>
              <input
                type="text"
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
                placeholder="2026-12-29"
              />
            </label>
          </div>
          <label className="bofr-field">
            <span>Factual observation (describe what was seen or not found)</span>
            <textarea
              rows={3}
              value={observationText}
              onChange={(e) => setObservationText(e.target.value)}
              placeholder="Example: Lobby board shows 2021 sanction plan reference, no renewal date displayed for Final Fire NOC."
            />
          </label>

          {formError && <p className="bofr-error-text" role="alert">{formError}</p>}
          {warnings.length > 0 && (
            <div className="bofr-callout bofr-callout--warn" role="status">
              <Info size={18} aria-hidden="true" />
              <ul className="bofr-list">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <button type="submit" className="bofr-btn bofr-btn--primary">
            Save Unverified Local Note
          </button>
        </form>
      </section>

      <section className="bofr-card bofr-card--unverified" aria-labelledby="bofr-obs-list-heading">
        <div className="bofr-card__header">
          <h2 id="bofr-obs-list-heading">Saved Unverified Local Notes ({localNotes.length})</h2>
          <KindBadge dataKind={DATA_KINDS.LOCAL_REPORT_UNVERIFIED} label={t.labels.unverifiedBadge} />
        </div>
        {localNotes.length === 0 ? (
          <EmptyState
            title={t.labels.emptyNotesTitle}
            message={t.labels.emptyNotesMessage}
            compact
          />
        ) : (
          <div className="bofr-note-list">
            {localNotes.map((note) => (
              <article key={note.id} className="bofr-note-card">
                <div className="bofr-note-card__top">
                  <div>
                    <KindBadge dataKind={DATA_KINDS.LOCAL_REPORT_UNVERIFIED} label="UNVERIFIED USER NOTE" />
                    <h3>{note.buildingLabel}</h3>
                    <p className="bofr-muted">
                      Record: {note.recordTypeId} · Observed: {note.observedDate}
                      {note.redactionApplied ? ' · PII auto-redacted' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="bofr-btn bofr-btn--secondary"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label={`Delete note ${note.buildingLabel}`}
                  >
                    <Trash2 size={15} aria-hidden="true" /> Remove
                  </button>
                </div>
                <p>{note.observationText}</p>
                {note.neutralityWarning && (
                  <p className="bofr-muted"><em>Reminder: {note.neutralityWarning}</em></p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({ t, referenceDate = DEFAULT_REFERENCE_DATE }) {
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [dataKindFilter, setDataKindFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = filterSourcesDirectory(
    OFFICIAL_SOURCES,
    { freshnessFilter, dataKindFilter, query },
    referenceDate
  );

  return (
    <section className="bofr-card" aria-labelledby="bofr-sources-heading">
      <div className="bofr-card__header">
        <h2 id="bofr-sources-heading">Official Sources, Dates &amp; Edge Cases ({filtered.length}/{OFFICIAL_SOURCES.length})</h2>
        <span className="bofr-mono bofr-muted">Ref date: {referenceDate}</span>
      </div>

      <div className="bofr-form-grid">
        <label className="bofr-field">
          <span><Search size={14} aria-hidden="true" /> Search title, authority, or state</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Delhi, RERA, NBC, Fire"
          />
        </label>
        <label className="bofr-field">
          <span>Freshness state</span>
          <select value={freshnessFilter} onChange={(e) => setFreshnessFilter(e.target.value)}>
            <option value="all">All states</option>
            <option value="verified_current">Verified current</option>
            <option value="outdated">Outdated (&gt;180 days)</option>
            <option value="incomplete">Incomplete</option>
            <option value="conflicting">Conflicting</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </label>
        <label className="bofr-field">
          <span>Record class</span>
          <select value={dataKindFilter} onChange={(e) => setDataKindFilter(e.target.value)}>
            <option value="all">All classes</option>
            <option value={DATA_KINDS.OFFICIAL_REFERENCE}>Official reference</option>
            <option value={DATA_KINDS.ILLUSTRATIVE_EDGE_CASE}>Illustrative edge case</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t.labels.emptySourcesTitle}
          message={t.labels.emptySourcesMessage}
          actionLabel="Reset filters"
          onAction={() => {
            setFreshnessFilter('all');
            setDataKindFilter('all');
            setQuery('');
          }}
          compact
        />
      ) : (
        <div className="bofr-source-list">
          {filtered.map((src) => (
            <article key={src.id} className="bofr-source-card">
              <div className="bofr-source-card__top">
                <div className="bofr-badges">
                  <KindBadge dataKind={src.dataKind} />
                  <FreshnessBadge state={src.freshness.effectiveState} />
                </div>
                <span className="bofr-mono bofr-muted">{src.ruleVersion}</span>
              </div>
              <h3>{src.title}</h3>
              <p className="bofr-muted">
                {src.authority} · Scope: {src.geography}
              </p>
              <p>{src.note}</p>
              <p className="bofr-meta">
                Effective: {src.effectiveDate || 'Not published'} · Last verified:{' '}
                {src.lastVerifiedDate || 'Unverified'} · {src.freshness.reason}
              </p>
              <SafeOfficialLink url={src.sourceUrl} label={src.sourceUrl} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function AuditHistoryPanel({ t, auditHistory }) {
  return (
    <section className="bofr-card" aria-labelledby="bofr-audit-heading">
      <div className="bofr-card__header">
        <h2 id="bofr-audit-heading">
          <History size={18} aria-hidden="true" /> Append-Only Local Audit History ({auditHistory.length})
        </h2>
        <KindBadge dataKind={DATA_KINDS.DERIVED_GUIDANCE} label="REDACTED LOCAL LOG" />
      </div>
      {auditHistory.length === 0 ? (
        <EmptyState
          title={t.labels.emptyAuditTitle}
          message={t.labels.emptyAuditMessage}
          compact
        />
      ) : (
        <ol className="bofr-audit-list">
          {auditHistory.map((evt) => (
            <li key={evt.id} className="bofr-audit-item">
              <div className="bofr-audit-item__meta">
                <span className="bofr-badge bofr-badge--derived">{evt.eventType}</span>
                <span className="bofr-mono bofr-muted">{evt.timestamp}</span>
              </div>
              <p>{evt.summary}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function SourceGapUpdatePanel({ onDraftCreated }) {
  const [jurisdictionId, setJurisdictionId] = useState('delhi_nct');
  const [issueType, setIssueType] = useState('outdated_url');
  const [proposedUrl, setProposedUrl] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = buildSourceCorrectionDraft({
      jurisdictionId,
      issueType,
      proposedUrl,
      effectiveDate,
      details,
    });
    if (!res.ok) {
      setError(res.errors.join(' '));
      setDraft(null);
      return;
    }
    setError('');
    setDraft(res.draft);
    if (typeof onDraftCreated === 'function') onDraftCreated(res.draft);
  };

  return (
    <section className="bofr-card" aria-labelledby="bofr-update-heading">
      <div className="bofr-card__header">
        <h2 id="bofr-update-heading">Draft a Source Correction / Gap Report</h2>
        <span className="bofr-badge bofr-badge--incomplete">LOCAL_UNSENT_DRAFT</span>
      </div>
      <p className="bofr-muted">
        Generates a redacted JSON snippet locally for maintainer review. Nothing is transmitted over the network.
      </p>
      <form className="bofr-form-stack" onSubmit={handleSubmit}>
        <div className="bofr-form-grid">
          <label className="bofr-field">
            <span>Affected jurisdiction</span>
            <select value={jurisdictionId} onChange={(e) => setJurisdictionId(e.target.value)}>
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
          </label>
          <label className="bofr-field">
            <span>Issue category</span>
            <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {ISSUE_TYPES_FOR_SOURCE_GAP.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.label}
                </option>
              ))}
            </select>
          </label>
          <label className="bofr-field">
            <span>Proposed HTTPS .gov.in/.nic.in URL (optional)</span>
            <input
              type="text"
              value={proposedUrl}
              onChange={(e) => setProposedUrl(e.target.value)}
              placeholder="https://example.gov.in/"
            />
          </label>
          <label className="bofr-field">
            <span>Effective date (optional YYYY-MM-DD)</span>
            <input
              type="text"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              placeholder="2026-12-29"
            />
          </label>
        </div>
        <label className="bofr-field">
          <span>Describe the rule gap or circular update</span>
          <textarea
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Summarize the discrepancy or updated rule without adding personal details."
          />
        </label>
        {error && <p className="bofr-error-text" role="alert">{error}</p>}
        <button type="submit" className="bofr-btn bofr-btn--primary">
          Generate Local Draft JSON
        </button>
      </form>

      {draft && (
        <div className="bofr-draft-output">
          <strong>Generated unsent local draft (copy for PR / issue review):</strong>
          <pre>{JSON.stringify(draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  const [termQuery, setTermQuery] = useState('');
  const normalized = termQuery.trim().toLowerCase();
  const visible = GLOSSARY_TERMS.filter(
    (entry) =>
      !normalized ||
      entry.term.toLowerCase().includes(normalized) ||
      entry.definition.toLowerCase().includes(normalized)
  );

  return (
    <section className="bofr-card" aria-labelledby="bofr-glossary-heading">
      <div className="bofr-card__header">
        <h2 id="bofr-glossary-heading">Plain-Language Public-Record Glossary</h2>
      </div>
      <label className="bofr-field">
        <span>Filter terms</span>
        <input
          type="search"
          value={termQuery}
          onChange={(e) => setTermQuery(e.target.value)}
          placeholder="Search OC, Part-OC, Form B, RTI..."
        />
      </label>
      {visible.length === 0 ? (
        <EmptyState
          title="No glossary entries match"
          message="Try searching for OC, CC, Fire NOC, NBC, or RTI."
          compact
        />
      ) : (
        <dl className="bofr-glossary">
          {visible.map((entry) => (
            <div key={entry.term} className="bofr-glossary__item">
              <dt>{entry.term}</dt>
              <dd>{entry.definition}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
