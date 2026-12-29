import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_CATEGORIES,
  GLOSSARY_TERMS,
  INCIDENT_TYPES,
  JURISDICTION_TIERS,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  QUALITY_META,
  REFERENCE_DATE,
  SAFETY_DO_NOT_RULES,
  URGENCY_LEVELS,
  ZONE_CONTEXTS,
} from './catalog.js';
import {
  evaluateSourceFreshness,
  formatRedactedExportText,
} from './engine.js';
import { sanitizeOfficialUrl } from './privacy.js';
import {
  validateCorrectionDraft,
  validateIncidentNoteDraft,
} from './schema.js';

export function QualityBadge({ status = 'missing' }) {
  const meta = QUALITY_META[status] || QUALITY_META.missing;
  return (
    <span className={`wcrs-badge wcrs-badge--${meta.id}`} title={meta.description}>
      <span className="wcrs-badge__symbol" aria-hidden="true">{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}

export function SourceCitation({ source, referenceDate = REFERENCE_DATE, compact = false }) {
  if (!source) {
    return (
      <div className="wcrs-citation wcrs-citation--missing">
        <QualityBadge status="missing" />
        <span>No verified official source linked for this item.</span>
      </div>
    );
  }
  const freshness = evaluateSourceFreshness(source, referenceDate);
  const href = sanitizeOfficialUrl(source.url, { requireGovDomain: false });

  return (
    <div className={`wcrs-citation${compact ? ' wcrs-citation--compact' : ''}`}>
      <div className="wcrs-citation__head">
        <strong>{source.title}</strong>
        <QualityBadge status={freshness.effectiveStatus} />
      </div>
      <p className="wcrs-citation__meta">
        Authority: {source.authority} • Jurisdiction: {source.jurisdiction} • Last verified:{' '}
        <span>{source.lastVerifiedAt || 'Not recorded'}</span>
        {freshness.ageDays !== null ? ` (${freshness.ageDays} days ago)` : ''}
        {source.ruleVersion ? ` • Ref: ${source.ruleVersion}` : ''}
      </p>
      {href && freshness.effectiveStatus !== 'unavailable' ? (
        <a
          className="wcrs-link"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          Visit official portal: {href}
        </a>
      ) : href ? (
        <p className="wcrs-citation__note">
          Portal URL ({href}) is flagged unavailable/expired at last check. Confirm directly at the local Forest Range Office before relying on online access.
        </p>
      ) : (
        <p className="wcrs-citation__note">Official link unavailable or rejected by URL safety checks.</p>
      )}
    </div>
  );
}

export function SafetyResponsePanel({
  selection,
  onSelectChange,
  triage,
  referenceDate,
  onGoToTab,
}) {
  return (
    <section className="wcrs-panel" aria-labelledby="wcrs-safety-heading">
      <div className="wcrs-panel__intro">
        <h2 id="wcrs-safety-heading">Safety-first response triage</h2>
        <p>
          Always prioritize human safety and authorized Forest Department or emergency responders before documenting damage or thinking about compensation.
        </p>
      </div>

      <div className="wcrs-form-grid">
        <div className="wcrs-field">
          <label htmlFor="wcrs-urgency-select">1. Current situation urgency</label>
          <select
            id="wcrs-urgency-select"
            value={selection.urgencyId}
            onChange={(e) => onSelectChange({ urgencyId: e.target.value })}
          >
            {URGENCY_LEVELS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </div>

        <div className="wcrs-field">
          <label htmlFor="wcrs-incident-select">2. Incident / damage category</label>
          <select
            id="wcrs-incident-select"
            value={selection.incidentType}
            onChange={(e) => {
              const nextType = e.target.value;
              const match = INCIDENT_TYPES.find((i) => i.id === nextType);
              onSelectChange({
                incidentType: nextType,
                ...(match && match.defaultUrgency === 'immediate_danger' ? { urgencyId: 'immediate_danger' } : {}),
              });
            }}
          >
            {INCIDENT_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        className={`wcrs-alert ${triage.isEmergency ? 'wcrs-alert--emergency' : triage.showPaperworkLaterBanner ? 'wcrs-alert--warning' : 'wcrs-alert--info'}`}
        role={triage.isEmergency ? 'alert' : 'status'}
      >
        <h3>
          {triage.isEmergency
            ? 'Immediate life safety comes first'
            : triage.showPaperworkLaterBanner
              ? 'Official Forest Department response first'
              : 'Safe post-incident reporting path'}
        </h3>
        <p><strong>Immediate priority:</strong> {triage.urgency.shortAction}</p>
        <p><strong>Official responders:</strong> {triage.primaryResponders}</p>
        <ul className="wcrs-list">
          {triage.urgency.guidance.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      </div>

      {triage.hasConflictWarning && (
        <div className="wcrs-alert wcrs-alert--conflict" role="status">
          <h3>Overlapping or potentially conflicting schemes</h3>
          <p>{triage.conflictDetail}</p>
        </div>
      )}

      <div className="wcrs-card">
        <h3>What NOT to do (safety &amp; legal safeguards)</h3>
        <p className="wcrs-muted">
          Civic Help Setu never recommends capturing, chasing, tranquilizing, or harming wildlife.
        </p>
        <ul className="wcrs-list wcrs-list--danger">
          {SAFETY_DO_NOT_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </div>

      <div className="wcrs-card">
        <h3>Official source behind this triage guidance</h3>
        <p>{triage.overlapWarning}</p>
        <SourceCitation source={triage.leadSource} referenceDate={referenceDate} />
        {triage.incidentSource && triage.incidentSource.id !== triage.leadSource?.id && (
          <SourceCitation source={triage.incidentSource} referenceDate={referenceDate} compact />
        )}
      </div>

      <div className="wcrs-actions-row">
        <button type="button" className="wcrs-btn wcrs-btn--primary" onClick={() => onGoToTab('routing')}>
          Next: Check state rules &amp; routing
        </button>
        <button type="button" className="wcrs-btn" onClick={() => onGoToTab('evidence')}>
          Prepare evidence checklist
        </button>
      </div>
    </section>
  );
}

export function JurisdictionRoutingPanel({
  selection,
  onSelectChange,
  routing,
  referenceDate,
  onGoToTab,
}) {
  return (
    <section className="wcrs-panel" aria-labelledby="wcrs-routing-heading">
      <div className="wcrs-panel__intro">
        <h2 id="wcrs-routing-heading">Jurisdiction-aware routing &amp; official rules</h2>
        <p>
          Wildlife conflict compensation rules, fees, and timelines vary strictly by state or Union Territory. Never borrow another state’s circular.
        </p>
      </div>

      <div className="wcrs-form-grid">
        <div className="wcrs-field">
          <label htmlFor="wcrs-state-select">State / Union Territory</label>
          <select
            id="wcrs-state-select"
            value={selection.jurisdictionId}
            onChange={(e) => onSelectChange({ jurisdictionId: e.target.value })}
          >
            {JURISDICTIONS.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} ({j.code})
              </option>
            ))}
          </select>
        </div>

        <div className="wcrs-field">
          <label htmlFor="wcrs-zone-select">Land / boundary context</label>
          <select
            id="wcrs-zone-select"
            value={selection.zoneContext}
            onChange={(e) => onSelectChange({ zoneContext: e.target.value })}
          >
            {ZONE_CONTEXTS.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="wcrs-card">
        <div className="wcrs-card__header">
          <h3>{routing.jurisdiction.name} — {routing.incident.label}</h3>
          <QualityBadge status={routing.overallStatus} />
        </div>
        <p><strong>Primary authority:</strong> {routing.jurisdiction.primaryAuthority}</p>
        <p><strong>Boundary note:</strong> {routing.zone.routingNote}</p>
        <p><strong>State context:</strong> {routing.jurisdiction.stateNuance}</p>
        <p className="wcrs-muted">{routing.jurisdiction.compensationNote}</p>
        <p className="wcrs-muted"><strong>Status integration:</strong> {routing.noLiveStatusNotice}</p>

        {routing.cautions.length > 0 && (
          <div className="wcrs-alert wcrs-alert--warning" role="status">
            <h4>Data-quality &amp; routing cautions</h4>
            <ul className="wcrs-list">
              {routing.cautions.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="wcrs-two-col">
        <div className="wcrs-card">
          <div className="wcrs-card__header">
            <h3>Application fee detail</h3>
            <QualityBadge status={routing.feeDetails.effectiveStatus} />
          </div>
          <p>{routing.feeDetails.value}</p>
          <p className="wcrs-muted">
            Jurisdiction: {routing.jurisdiction.name} • Last verified: {routing.feeDetails.lastVerifiedAt || 'Not recorded'}
          </p>
        </div>

        <div className="wcrs-card">
          <div className="wcrs-card__header">
            <h3>Intimation / filing deadline</h3>
            <QualityBadge status={routing.deadlineDetails.effectiveStatus} />
          </div>
          <p>{routing.deadlineDetails.value}</p>
          <p className="wcrs-muted">
            Jurisdiction: {routing.jurisdiction.name} • Last verified: {routing.deadlineDetails.lastVerifiedAt || 'Not recorded'}
          </p>
        </div>
      </div>

      <div className="wcrs-card">
        <h3>Official portal links for {routing.jurisdiction.name}</h3>
        <div className="wcrs-citation-stack">
          <SourceCitation source={routing.primarySource} referenceDate={referenceDate} />
          {routing.secondarySources.map(({ source }) => (
            <SourceCitation key={source.id} source={source} referenceDate={referenceDate} compact />
          ))}
          <SourceCitation source={routing.grievanceSource} referenceDate={referenceDate} compact />
          <SourceCitation source={routing.rtiSource} referenceDate={referenceDate} compact />
          <SourceCitation source={routing.legalAidSource} referenceDate={referenceDate} compact />
        </div>
      </div>

      <div className="wcrs-card">
        <h3>Four-tier authority responsibilities</h3>
        <div className="wcrs-tier-grid">
          {JURISDICTION_TIERS.map((tier) => (
            <article key={tier.id} className="wcrs-tier-card">
              <h4>{tier.label}</h4>
              <p><strong>Role:</strong> {tier.role}</p>
              <p><strong>Agencies:</strong> {tier.authorities}</p>
              <p className="wcrs-muted"><strong>Does NOT do:</strong> {tier.doesNotDo}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="wcrs-actions-row">
        <button type="button" className="wcrs-btn wcrs-btn--primary" onClick={() => onGoToTab('evidence')}>
          Next: Evidence checklist &amp; local note
        </button>
      </div>
    </section>
  );
}

export function EvidenceAndNotesPanel({
  selection,
  routing,
  checklist,
  checkedEvidence,
  onToggleEvidence,
  notes,
  onSaveNote,
  onDeleteNote,
  referenceDate,
  forceEmptyNotes = false,
  onExitEmptyPreview,
  onAnnounce,
}) {
  const [incidentDate, setIncidentDate] = useState(referenceDate);
  const [summary, setSummary] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [sensitiveWarnings, setSensitiveWarnings] = useState([]);
  const [successMsg, setSuccessMsg] = useState('');
  const [exportPreview, setExportPreview] = useState('');

  const visibleNotes = forceEmptyNotes ? [] : notes;
  const completedCount = checklist.filter((item) => checkedEvidence.includes(item.id)).length;

  const handleSubmit = (event) => {
    event.preventDefault();
    setSuccessMsg('');
    const result = validateIncidentNoteDraft(
      {
        jurisdictionId: selection.jurisdictionId,
        incidentType: selection.incidentType,
        zoneContext: selection.zoneContext,
        urgencyId: selection.urgencyId,
        incidentDate,
        summary,
        nextStep,
        privacyConfirmed,
      },
      { referenceDate }
    );

    setValidationErrors(result.errors);
    setSensitiveWarnings(result.sensitiveWarnings);

    if (!result.valid) {
      onAnnounce('Please fix the highlighted note validation errors.');
      return;
    }

    onSaveNote(result.draft);
    const checkedLabels = checklist
      .filter((item) => checkedEvidence.includes(item.id))
      .map((item) => item.label);
    setExportPreview(
      formatRedactedExportText({
        note: result.draft,
        routing,
        checkedLabels,
      })
    );
    setSummary('');
    setNextStep('');
    setPrivacyConfirmed(false);
    const msg =
      result.sensitiveWarnings.length > 0
        ? `Saved locally as unverified draft with automatic redaction applied (${result.sensitiveWarnings.length} pattern type(s) masked). Nothing was sent online.`
        : 'Saved locally on this device as an unverified preparation note. Nothing was submitted to any government portal.';
    setSuccessMsg(msg);
    onAnnounce(msg);
  };

  return (
    <section className="wcrs-panel" aria-labelledby="wcrs-evidence-heading">
      <div className="wcrs-panel__intro">
        <h2 id="wcrs-evidence-heading">Evidence &amp; document checklist</h2>
        <p>
          Tailored for <strong>{routing.incident.label}</strong> in <strong>{routing.zone.label}</strong> ({completedCount} of {checklist.length} checked locally).
        </p>
      </div>

      <ul className="wcrs-checklist">
        {checklist.map((item) => {
          const checked = checkedEvidence.includes(item.id);
          return (
            <li key={item.id} className={`wcrs-checklist__item${checked ? ' wcrs-checklist__item--done' : ''}`}>
              <label className="wcrs-check-label">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleEvidence(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  <span className="wcrs-check-meta">
                    Category: {item.category.replace(/_/g, ' ')} • {item.privacyWarning}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="wcrs-card">
        <h3>Local incident &amp; follow-up note builder (offline only)</h3>
        <p className="wcrs-muted">
          Saves only on this browser as <code>local_draft_unverified</code>. Never enter Aadhaar, PAN, phone numbers, bank accounts, medical diagnoses, or exact GPS coordinates — detected values are automatically redacted before storage.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="wcrs-form-grid">
            <div className="wcrs-field">
              <label htmlFor="wcrs-note-date">Incident date (YYYY-MM-DD)</label>
              <input
                id="wcrs-note-date"
                type="date"
                value={incidentDate}
                max={referenceDate}
                aria-invalid={Boolean(validationErrors.incidentDate)}
                aria-describedby={validationErrors.incidentDate ? 'wcrs-note-date-err' : undefined}
                onChange={(e) => setIncidentDate(e.target.value)}
              />
              {validationErrors.incidentDate && (
                <p id="wcrs-note-date-err" className="wcrs-error" role="alert">
                  {validationErrors.incidentDate}
                </p>
              )}
            </div>
          </div>

          <div className="wcrs-field">
            <label htmlFor="wcrs-note-summary">Plain factual summary (no sensitive IDs)</label>
            <textarea
              id="wcrs-note-summary"
              rows={3}
              value={summary}
              placeholder="Example: Wild boar damaged part of boundary fence overnight; animal moved away before dawn."
              aria-invalid={Boolean(validationErrors.summary)}
              aria-describedby={validationErrors.summary ? 'wcrs-note-summary-err' : undefined}
              onChange={(e) => setSummary(e.target.value)}
            />
            {validationErrors.summary && (
              <p id="wcrs-note-summary-err" className="wcrs-error" role="alert">
                {validationErrors.summary}
              </p>
            )}
          </div>

          <div className="wcrs-field">
            <label htmlFor="wcrs-note-next">Planned official follow-up step (optional)</label>
            <input
              id="wcrs-note-next"
              type="text"
              value={nextStep}
              placeholder="Example: Submit written intimation at Range Forest Office and keep stamped receipt."
              aria-invalid={Boolean(validationErrors.nextStep)}
              aria-describedby={validationErrors.nextStep ? 'wcrs-note-next-err' : undefined}
              onChange={(e) => setNextStep(e.target.value)}
            />
            {validationErrors.nextStep && (
              <p id="wcrs-note-next-err" className="wcrs-error" role="alert">
                {validationErrors.nextStep}
              </p>
            )}
          </div>

          <label className="wcrs-consent">
            <input
              id="wcrs-note-consent"
              type="checkbox"
              checked={privacyConfirmed}
              aria-invalid={Boolean(validationErrors.privacyConfirmed)}
              aria-describedby={validationErrors.privacyConfirmed ? 'wcrs-note-consent-err' : undefined}
              onChange={(e) => setPrivacyConfirmed(e.target.checked)}
            />
            <span>I understand this note stays only on my device, is not a government claim, and avoids unnecessary personal data.</span>
          </label>
          {validationErrors.privacyConfirmed && (
            <p id="wcrs-note-consent-err" className="wcrs-error" role="alert">
              {validationErrors.privacyConfirmed}
            </p>
          )}

          {sensitiveWarnings.length > 0 && (
            <div className="wcrs-alert wcrs-alert--warning" role="status">
              <strong>Privacy redaction triggered:</strong> Detected {sensitiveWarnings.join(', ')}. These values are masked before saving locally.
            </div>
          )}

          {successMsg && (
            <div className="wcrs-alert wcrs-alert--success" role="status">
              {successMsg}
            </div>
          )}

          <div className="wcrs-actions-row">
            <button type="submit" className="wcrs-btn wcrs-btn--primary">
              Save redacted local note
            </button>
          </div>
        </form>

        {exportPreview && (
          <div className="wcrs-export-box">
            <h4>Redacted plain-text summary preview</h4>
            <pre>{exportPreview}</pre>
          </div>
        )}
      </div>

      <div className="wcrs-card">
        <h3>Saved local preparation notes ({visibleNotes.length})</h3>
        {visibleNotes.length === 0 ? (
          <EmptyState
            compact
            title="No local preparation notes saved yet"
            message="Use the form above to record a redacted personal checklist note on this device. Nothing is uploaded anywhere."
            provenanceNote="Status: empty local workspace (no synthetic or live government claims pre-loaded)."
            actionLabel={forceEmptyNotes && onExitEmptyPreview ? 'Return to live local notes' : ''}
            onAction={forceEmptyNotes ? onExitEmptyPreview : null}
          />
        ) : (
          <ul className="wcrs-notes-list">
            {visibleNotes.map((note) => (
              <li key={note.id} className="wcrs-note-item">
                <div className="wcrs-note-item__head">
                  <strong>{note.incidentDate || 'No date'} — {note.recordType}</strong>
                  <button
                    type="button"
                    className="wcrs-btn wcrs-btn--small"
                    onClick={() => onDeleteNote(note.id)}
                  >
                    Remove
                  </button>
                </div>
                <p>{note.summary}</p>
                <p className="wcrs-muted">Next step: {note.nextStep}</p>
                {note.redactedCount > 0 && (
                  <p className="wcrs-muted">Automatic redaction applied to {note.redactedCount} sensitive pattern type(s).</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function CompensationProcessPanel({
  routing,
  escalationPlan,
  sourceHealth,
  referenceDate,
  correctionDrafts,
  onSaveCorrection,
  onAnnounce,
}) {
  const [sourceQuery, setSourceQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [corrCategory, setCorrCategory] = useState('missing');
  const [corrNotes, setCorrNotes] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrErrors, setCorrErrors] = useState({});
  const [corrSuccess, setCorrSuccess] = useState('');

  const filteredSources = useMemo(() => {
    const q = sourceQuery.trim().toLowerCase();
    return OFFICIAL_SOURCES.filter((src) => {
      const freshness = evaluateSourceFreshness(src, referenceDate);
      if (statusFilter !== 'all' && freshness.effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        src.title.toLowerCase().includes(q) ||
        src.authority.toLowerCase().includes(q) ||
        src.jurisdiction.toLowerCase().includes(q)
      );
    });
  }, [sourceQuery, statusFilter, referenceDate]);

  const handleCorrectionSubmit = (e) => {
    e.preventDefault();
    setCorrSuccess('');
    const result = validateCorrectionDraft(
      {
        category: corrCategory,
        jurisdictionId: routing.jurisdiction.id,
        notes: corrNotes,
        officialUrl: corrUrl,
      },
      { referenceDate }
    );
    setCorrErrors(result.errors);
    if (!result.valid) {
      onAnnounce('Please fix the source-correction form errors.');
      return;
    }
    onSaveCorrection(result.draft);
    setCorrNotes('');
    setCorrUrl('');
    const msg = 'Saved unsubmitted source-correction draft locally. Copy it into a repository issue referencing the official notice.';
    setCorrSuccess(msg);
    onAnnounce(msg);
  };

  return (
    <section className="wcrs-panel" aria-labelledby="wcrs-process-heading">
      <div className="wcrs-panel__intro">
        <h2 id="wcrs-process-heading">Compensation procedure, follow-up &amp; official sources</h2>
        <p>
          Understand each administrative stage, know what counts as proof, and inspect source freshness transparently.
        </p>
      </div>

      <div className="wcrs-card">
        <h3>Six-stage official process &amp; follow-up</h3>
        <ol className="wcrs-stage-list">
          {PROCESS_STAGES.map((stage) => (
            <li key={stage.id} className="wcrs-stage-item">
              <h4>Step {stage.step}: {stage.title}</h4>
              <p>{stage.summary}</p>
              <p><strong>What counts as proof:</strong> {stage.countsAsProof}</p>
              <p className="wcrs-muted"><strong>Important limit:</strong> {stage.doesNotGuarantee}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="wcrs-card">
        <h3>Safe escalation ladder for {routing.jurisdiction.name}</h3>
        <div className="wcrs-citation-stack">
          {escalationPlan.map((step) => (
            <article key={step.id} className="wcrs-escalation-item">
              <h4>{step.level}</h4>
              <p><strong>When to use:</strong> {step.whenToUse}</p>
              <p>{step.action}</p>
              <SourceCitation source={step.source} referenceDate={referenceDate} compact />
            </article>
          ))}
        </div>
      </div>

      <div className="wcrs-card">
        <h3>Official source directory &amp; freshness audit</h3>
        <p className="wcrs-muted">
          Total: {sourceHealth.total} • Verified: {sourceHealth.verified} • Stale (&gt;90 days): {sourceHealth.stale} • Incomplete: {sourceHealth.incomplete} • Conflicting: {sourceHealth.conflicting} • Unavailable: {sourceHealth.unavailable}
        </p>

        <div className="wcrs-form-grid">
          <div className="wcrs-field">
            <label htmlFor="wcrs-source-search">Search sources</label>
            <input
              id="wcrs-source-search"
              type="search"
              value={sourceQuery}
              placeholder="Search state, authority, or portal..."
              onChange={(e) => setSourceQuery(e.target.value)}
            />
          </div>
          <div className="wcrs-field">
            <label htmlFor="wcrs-source-status">Filter by verification status</label>
            <select
              id="wcrs-source-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="stale">Stale (&gt;90 days)</option>
              <option value="incomplete">Incomplete</option>
              <option value="conflicting">Conflicting</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <EmptyState
            compact
            title="No matching official sources"
            message="Adjust your search text or status filter to view bundled official references."
            actionLabel="Reset filters"
            onAction={() => {
              setSourceQuery('');
              setStatusFilter('all');
            }}
          />
        ) : (
          <div className="wcrs-citation-stack">
            {filteredSources.map((src) => (
              <SourceCitation key={src.id} source={src} referenceDate={referenceDate} compact />
            ))}
          </div>
        )}
      </div>

      <div className="wcrs-card">
        <h3>Flag a missing, outdated, conflicting, or unsafe detail (local draft)</h3>
        <form onSubmit={handleCorrectionSubmit} noValidate>
          <div className="wcrs-form-grid">
            <div className="wcrs-field">
              <label htmlFor="wcrs-corr-cat">Issue category</label>
              <select
                id="wcrs-corr-cat"
                value={corrCategory}
                onChange={(e) => setCorrCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div className="wcrs-field">
              <label htmlFor="wcrs-corr-url">Official .gov.in / .nic.in URL (optional)</label>
              <input
                id="wcrs-corr-url"
                type="url"
                value={corrUrl}
                placeholder="https://..."
                aria-invalid={Boolean(corrErrors.officialUrl)}
                aria-describedby={corrErrors.officialUrl ? 'wcrs-corr-url-err' : undefined}
                onChange={(e) => setCorrUrl(e.target.value)}
              />
              {corrErrors.officialUrl && (
                <p id="wcrs-corr-url-err" className="wcrs-error" role="alert">
                  {corrErrors.officialUrl}
                </p>
              )}
            </div>
          </div>

          <div className="wcrs-field">
            <label htmlFor="wcrs-corr-notes">Factual correction notes</label>
            <textarea
              id="wcrs-corr-notes"
              rows={2}
              value={corrNotes}
              placeholder="Cite the official order date, authority, or wording that needs updating."
              aria-invalid={Boolean(corrErrors.notes)}
              aria-describedby={corrErrors.notes ? 'wcrs-corr-notes-err' : undefined}
              onChange={(e) => setCorrNotes(e.target.value)}
            />
            {corrErrors.notes && (
              <p id="wcrs-corr-notes-err" className="wcrs-error" role="alert">
                {corrErrors.notes}
              </p>
            )}
          </div>

          {corrSuccess && (
            <div className="wcrs-alert wcrs-alert--success" role="status">
              {corrSuccess}
            </div>
          )}

          <button type="submit" className="wcrs-btn wcrs-btn--primary">
            Save local correction draft
          </button>
        </form>
        {correctionDrafts.length > 0 && (
          <p className="wcrs-muted" style={{ marginTop: '0.75rem' }}>
            Local unsubmitted correction drafts stored on this device: {correctionDrafts.length}.
          </p>
        )}
      </div>
    </section>
  );
}

export function GlossaryPanel({ referenceDate }) {
  const sourceMap = useMemo(() => new Map(OFFICIAL_SOURCES.map((s) => [s.id, s])), []);
  return (
    <section className="wcrs-panel" aria-labelledby="wcrs-glossary-heading">
      <div className="wcrs-panel__intro">
        <h2 id="wcrs-glossary-heading">Plain-language glossary</h2>
        <p>Key wildlife-response and compensation terms explained clearly with linked official references.</p>
      </div>
      <dl className="wcrs-glossary">
        {GLOSSARY_TERMS.map((item) => {
          const src = sourceMap.get(item.sourceId);
          return (
            <div key={item.id} className="wcrs-card">
              <dt><strong>{item.term}</strong></dt>
              <dd>
                <p>{item.plainMeaning}</p>
                <SourceCitation source={src} referenceDate={referenceDate} compact />
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
