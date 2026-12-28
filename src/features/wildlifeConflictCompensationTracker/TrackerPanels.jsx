import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DAMAGE_TYPES,
  GLOSSARY_ITEMS,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  QUALITY_STATUSES,
  REFERENCE_DATE,
  STATUS_EXPLANATIONS,
  ZONE_CONTEXTS,
} from './catalog.js';
import {
  buildCorrectionExport,
  buildLocalClaimExport,
  evaluateSourceFreshness,
  filterResponseRecords,
} from './engine.js';
import { redactClaimDraft, toSafeExternalUrl } from './privacy.js';
import { CORRECTION_CATEGORIES, validateClaimDraft, validateCorrectionReport } from './schema.js';

const QUALITY_SYMBOLS = Object.freeze({
  verified: '✓',
  stale: '◷',
  incomplete: '…',
  conflicting: '⚠',
  unavailable: '⊘',
  superseded: '↺',
});

export function QualityBadge({ status, labels }) {
  const safeStatus = QUALITY_SYMBOLS[status] ? status : 'incomplete';
  const label = labels?.[safeStatus] || safeStatus;
  return (
    <span className={`hwc-badge hwc-badge--${safeStatus}`}>
      <span aria-hidden="true">{QUALITY_SYMBOLS[safeStatus]}</span>
      <span>{label}</span>
    </span>
  );
}

export function SourceProvenanceCard({ source, labels, referenceDate = REFERENCE_DATE }) {
  if (!source) return null;
  const href = toSafeExternalUrl(source.url);
  const freshness = source.freshness || evaluateSourceFreshness(source.lastVerifiedAt, referenceDate);
  const effectiveBadge =
    source.status === 'unavailable' || source.status === 'incomplete' || source.status === 'conflicting' || source.status === 'superseded'
      ? source.status
      : freshness.status === 'stale'
        ? 'stale'
        : 'verified';

  return (
    <article className="hwc-source-card">
      <div className="hwc-badge-row">
        <QualityBadge status={effectiveBadge} labels={labels} />
        <span className="hwc-badge">{source.tier.replace('_', ' ')}</span>
      </div>
      <h3>{source.title}</h3>
      <dl className="hwc-meta-dl">
        <dt>Authority</dt>
        <dd>{source.authority}</dd>
        <dt>Geography</dt>
        <dd>{source.geography}</dd>
        <dt>Rule version</dt>
        <dd>{source.ruleVersion || 'Missing — verify locally'}</dd>
        <dt>Last verified</dt>
        <dd>
          {source.lastVerifiedAt || 'Not recorded'} ({freshness.label})
        </dd>
      </dl>
      {source.notes && <p className="hwc-muted">{source.notes}</p>}
      <p className="hwc-muted">
        {href ? (
          <a className="hwc-link" href={href} target="_blank" rel="noopener noreferrer">
            Open official source ({new URL(href).hostname})
          </a>
        ) : (
          <span>Official link unavailable or rejected by safety check.</span>
        )}
      </p>
    </article>
  );
}

export function JurisdictionDecisionPanel({
  selection,
  onChangeSelection,
  routing,
  t,
  onGoNext,
}) {
  const confidenceLabels = {
    high: 'High (bundled verified links fresh)',
    moderate: 'Moderate (re-check stale references)',
    limited: 'Limited (portal unavailable or conflicting circular)',
    verify_locally: 'Verify locally (state circular incomplete/unbundled)',
  };

  return (
    <div>
      <section className="hwc-card">
        <h2>Decision points: identify your jurisdiction & situation</h2>
        <p className="hwc-muted">
          Rules, eligible species, and filing offices differ across central, state/UT, district, and local-body levels. Choose the closest match below to inspect who handles your claim and which official links apply.
        </p>
        <div className="hwc-grid" style={{ marginTop: 14 }}>
          <div className="hwc-field">
            <label htmlFor="hwc-jurisdiction">State / UT</label>
            <select
              id="hwc-jurisdiction"
              value={selection.jurisdictionId}
              onChange={(e) => onChangeSelection({ jurisdictionId: e.target.value })}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hwc-field">
            <label htmlFor="hwc-damage-type">Incident / damage type</label>
            <select
              id="hwc-damage-type"
              value={selection.damageType}
              onChange={(e) => onChangeSelection({ damageType: e.target.value })}
            >
              {DAMAGE_TYPES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div className="hwc-field">
            <label htmlFor="hwc-zone-context">Land / boundary context</label>
            <select
              id="hwc-zone-context"
              value={selection.zoneContext}
              onChange={(e) => onChangeSelection({ zoneContext: e.target.value })}
            >
              {ZONE_CONTEXTS.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </select>
          </div>
          <div className="hwc-field">
            <label htmlFor="hwc-status-stage">Current stage (for escalation tailoring)</label>
            <select
              id="hwc-status-stage"
              value={selection.statusId}
              onChange={(e) => onChangeSelection({ statusId: e.target.value })}
            >
              {STATUS_EXPLANATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="hwc-card">
        <div className="hwc-badge-row">
          <span className="hwc-badge">Rule version: {routing.jurisdiction.ruleVersion}</span>
          <span className="hwc-badge">
            Routing confidence: {confidenceLabels[routing.routingConfidence] || routing.routingConfidence}
          </span>
        </div>
        <h2>Recommended starting office</h2>
        <p>
          <strong>{routing.primaryOffice}</strong>
        </p>
        <p className="hwc-muted">{routing.zone.routingNote}</p>
        <p className="hwc-muted">{routing.disclaimer}</p>

        {routing.warnings.length > 0 && (
          <div className="hwc-banner" role="note">
            <strong>Data quality & overlap notices for this selection:</strong>
            <ul className="hwc-warning-list">
              {routing.warnings.map((w, idx) => (
                <li key={`${w.type}-${idx}`}>{w.text}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="hwc-actions-row hwc-no-print">
          <button type="button" className="hwc-btn" onClick={onGoNext}>
            Continue to documents & draft →
          </button>
        </div>
      </section>

      <section className="hwc-card">
        <h2>Central, State, District & Local-Body Responsibilities</h2>
        <p className="hwc-muted">
          Scope for {routing.jurisdiction.name}: {routing.jurisdiction.tierScope}
        </p>
        <div className="hwc-grid--tiers">
          {routing.tierBreakdown.map((tier) => (
            <article key={tier.id} className="hwc-tier-card">
              <h3>{tier.label}</h3>
              <p><strong>Role:</strong> {tier.role}</p>
              <p className="hwc-muted"><strong>Authority:</strong> {tier.specificAuthority}</p>
              <p className="hwc-muted"><strong>Does NOT do:</strong> {tier.doesNotDo}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="hwc-card">
        <h2>Official sources & freshness for {routing.jurisdiction.name}</h2>
        <p className="hwc-muted">
          Always confirm the active Government Resolution (GR) date on the official portal or with your Range/DFO office before relying on older summaries.
        </p>
        <div className="hwc-list-stack">
          {routing.sources.map((src) => (
            <SourceProvenanceCard key={src.id} source={src} labels={t.qualityLabels} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function DocumentsChecklistPanel({
  selection,
  routing,
  checklist,
  checkedDocs,
  onToggleDoc,
  drafts,
  onSaveDraft,
  onDeleteDraft,
  onAnnounce,
  t,
}) {
  const [incidentDate, setIncidentDate] = useState('');
  const [generalLocality, setGeneralLocality] = useState('');
  const [officeName, setOfficeName] = useState('');
  const [summaryNote, setSummaryNote] = useState('');
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [formWarnings, setFormWarnings] = useState([]);
  const [previewText, setPreviewText] = useState('');

  const completedCount = checklist.items.filter((item) => checkedDocs.includes(item.id)).length;

  const handleSave = (event) => {
    event.preventDefault();
    const rawDraft = {
      id: `draft-${Date.now()}`,
      jurisdictionId: selection.jurisdictionId,
      damageType: selection.damageType,
      zoneContext: selection.zoneContext,
      statusId: selection.statusId,
      incidentDate,
      generalLocality,
      officeName,
      summaryNote,
      privacyAcknowledged,
      savedAt: new Date().toISOString().slice(0, 10),
    };
    const validation = validateClaimDraft(rawDraft);
    setFormErrors(validation.errors);
    setFormWarnings(validation.warnings);
    if (!validation.valid) {
      onAnnounce('Please fix the highlighted draft validation errors.');
      return;
    }
    const redacted = redactClaimDraft(rawDraft);
    const exportText = buildLocalClaimExport(redacted, routing, checklist);
    setPreviewText(exportText);
    onSaveDraft(redacted);
    setIncidentDate('');
    setGeneralLocality('');
    setOfficeName('');
    setSummaryNote('');
    setPrivacyAcknowledged(false);
    onAnnounce(
      redacted.redactedCount > 0
        ? `Local draft saved with ${redacted.redactedCount} sensitive pattern(s) automatically redacted.`
        : 'Local unverified draft saved on this device.'
    );
  };

  const handleCopyPreview = async () => {
    const text =
      previewText ||
      buildLocalClaimExport(
        redactClaimDraft({
          ...selection,
          incidentDate,
          generalLocality,
          officeName,
          summaryNote,
          privacyAcknowledged,
        }),
        routing,
        checklist
      );
    setPreviewText(text);
    try {
      await navigator.clipboard.writeText(text);
      onAnnounce('Redacted local preparation note copied.');
    } catch {
      onAnnounce('Clipboard unavailable; copy manually from the preview box below.');
    }
  };

  return (
    <div>
      <section className="hwc-card">
        <div className="hwc-badge-row">
          <span className="hwc-badge">{routing.jurisdiction.name}</span>
          <span className="hwc-badge">{routing.damage.label}</span>
          <span className="hwc-badge">
            Progress: {completedCount}/{checklist.items.length}
          </span>
        </div>
        <h2>Document preparation checklist</h2>
        <p className="hwc-muted">
          {checklist.requiredCount} required, {checklist.optionalCount} conditional. Checklist ticks are saved locally on this device only.
        </p>
        {checklist.extraBoundaryNote && (
          <div className="hwc-banner" role="note">
            {checklist.extraBoundaryNote}
          </div>
        )}
        <ul className="hwc-checklist">
          {checklist.items.map((item) => {
            const isChecked = checkedDocs.includes(item.id);
            return (
              <li key={item.id}>
                <label className="hwc-check-label">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span>
                    <strong>
                      {item.label}{' '}
                      <span className="hwc-muted">({item.required ? 'Required' : 'Conditional'})</span>
                    </strong>
                    <br />
                    <span className="hwc-muted">{item.note}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="hwc-banner hwc-banner--danger" role="note">
          <strong>Do NOT store these sensitive details in this tool or public posts:</strong>
          <ul className="hwc-warning-list">
            {checklist.doNotShare.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        </div>
        <div className="hwc-actions-row hwc-no-print">
          <button type="button" className="hwc-btn hwc-btn--secondary" onClick={() => window.print()}>
            Print checklist
          </button>
          <button type="button" className="hwc-btn hwc-btn--secondary" onClick={handleCopyPreview}>
            Copy redacted summary
          </button>
        </div>
      </section>

      <section className="hwc-card">
        <h2>Private local claim preparation note</h2>
        <p className="hwc-muted">{t.privacyNote}</p>
        <form onSubmit={handleSave} noValidate style={{ marginTop: 14 }}>
          <div className="hwc-grid">
            <div className="hwc-field">
              <label htmlFor="hwc-incident-date">Incident date (optional)</label>
              <input
                id="hwc-incident-date"
                type="date"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                aria-invalid={Boolean(formErrors.incidentDate)}
              />
              {formErrors.incidentDate && (
                <span className="hwc-field-error" role="alert">{formErrors.incidentDate}</span>
              )}
            </div>
            <div className="hwc-field">
              <label htmlFor="hwc-locality">General village / ward (no house no. or GPS)</label>
              <input
                id="hwc-locality"
                type="text"
                maxLength={140}
                value={generalLocality}
                onChange={(e) => setGeneralLocality(e.target.value)}
                placeholder="Example: Northern fringe village"
              />
              {formErrors.generalLocality && (
                <span className="hwc-field-error" role="alert">{formErrors.generalLocality}</span>
              )}
            </div>
            <div className="hwc-field hwc-field--full">
              <label htmlFor="hwc-office-name">Forest Range / DFO office visited (optional)</label>
              <input
                id="hwc-office-name"
                type="text"
                maxLength={140}
                value={officeName}
                onChange={(e) => setOfficeName(e.target.value)}
                placeholder="Example: Territorial Range Office"
              />
            </div>
            <div className="hwc-field hwc-field--full">
              <label htmlFor="hwc-summary-note">Factual note (required, auto-redacted before save)</label>
              <textarea
                id="hwc-summary-note"
                maxLength={1000}
                value={summaryNote}
                onChange={(e) => setSummaryNote(e.target.value)}
                placeholder="Describe damage type, date of intimation, or follow-up questions without personal IDs or GPS."
                aria-invalid={Boolean(formErrors.summaryNote)}
              />
              {formErrors.summaryNote && (
                <span className="hwc-field-error" role="alert">{formErrors.summaryNote}</span>
              )}
            </div>
            <div className="hwc-field hwc-field--full">
              <label className="hwc-check-label">
                <input
                  type="checkbox"
                  checked={privacyAcknowledged}
                  onChange={(e) => setPrivacyAcknowledged(e.target.checked)}
                />
                <span>
                  I confirm this note is saved locally only (not sent to any government office) and omits Aadhaar, PAN, bank/UPI details, medical diagnoses, and exact wildlife GPS coordinates.
                </span>
              </label>
              {formErrors.privacyAcknowledged && (
                <span className="hwc-field-error" role="alert">{formErrors.privacyAcknowledged}</span>
              )}
            </div>
          </div>

          {formWarnings.length > 0 && (
            <div className="hwc-banner" role="status">
              {formWarnings.map((w, idx) => (
                <p key={idx} style={{ margin: 0 }}>{w}</p>
              ))}
            </div>
          )}

          <div className="hwc-actions-row hwc-no-print">
            <button type="submit" className="hwc-btn">
              Save redacted local draft
            </button>
          </div>
        </form>

        {previewText && (
          <div style={{ marginTop: 16 }}>
            <h3>Redacted local export preview</h3>
            <pre className="hwc-pre" aria-live="polite">{previewText}</pre>
          </div>
        )}
      </section>

      <section className="hwc-card">
        <h2>Saved local notes ({drafts.length})</h2>
        {drafts.length === 0 ? (
          <p className="hwc-muted">No local claim notes saved on this device yet.</p>
        ) : (
          <div className="hwc-list-stack">
            {drafts.map((d) => (
              <article key={d.id} className="hwc-record-card">
                <div className="hwc-badge-row">
                  <span className="hwc-badge">local_draft_unverified</span>
                  <span className="hwc-badge">{d.jurisdictionId}</span>
                  <span className="hwc-badge">{d.damageType.replace('_', ' ')}</span>
                  {d.redactedCount > 0 && (
                    <span className="hwc-badge hwc-badge--stale">
                      Redacted {d.redactedCount} sensitive pattern(s)
                    </span>
                  )}
                </div>
                <p><strong>{d.generalLocality || 'General locality not entered'}</strong></p>
                <p className="hwc-muted">{d.summaryNote}</p>
                <p className="hwc-muted">Saved locally: {d.savedAt || 'today'} · Stage: {d.statusId}</p>
                <div className="hwc-actions-row hwc-no-print">
                  <button
                    type="button"
                    className="hwc-btn hwc-btn--danger"
                    onClick={() => onDeleteDraft(d.id)}
                  >
                    Delete note
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function ResponseTrackerPanel({
  records,
  health,
  sourceMap,
  t,
  referenceDate = REFERENCE_DATE,
}) {
  const [search, setSearch] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [damageFilter, setDamageFilter] = useState('all');
  const [qualityFilter, setQualityFilter] = useState('all');

  const filtered = useMemo(
    () =>
      filterResponseRecords(
        records,
        {
          search,
          jurisdictionId: jurisdictionFilter,
          damageType: damageFilter,
          qualityStatus: qualityFilter,
        },
        sourceMap,
        referenceDate
      ),
    [records, search, jurisdictionFilter, damageFilter, qualityFilter, sourceMap, referenceDate]
  );

  const resetFilters = () => {
    setSearch('');
    setJurisdictionFilter('all');
    setDamageFilter('all');
    setQualityFilter('all');
  };

  return (
    <div>
      <section className="hwc-card">
        <h2>Illustrative response tracker & data-quality states</h2>
        <p className="hwc-muted">
          All bundled entries below are synthetic <strong>illustrative_demo</strong> records demonstrating how verified, stale, incomplete, conflicting, unavailable, and superseded sources are surfaced transparently. They are <strong>not</strong> live government case statuses.
        </p>

        <div className="hwc-grid--stats">
          <div className="hwc-stat">
            <div className="hwc-stat__value">{health.totalRecords}</div>
            <div className="hwc-stat__label">Demo workflow records</div>
          </div>
          <div className="hwc-stat">
            <div className="hwc-stat__value">{health.freshSources}/{health.totalSources}</div>
            <div className="hwc-stat__label">Fresh official sources (≤90d)</div>
          </div>
          <div className="hwc-stat">
            <div className="hwc-stat__value">{health.staleSources}</div>
            <div className="hwc-stat__label">Stale sources needing re-check</div>
          </div>
        </div>

        <div className="hwc-grid" style={{ marginTop: 14 }}>
          <div className="hwc-field">
            <label htmlFor="hwc-filter-search">Search records</label>
            <input
              id="hwc-filter-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, state, rule version..."
            />
          </div>
          <div className="hwc-field">
            <label htmlFor="hwc-filter-jurisdiction">State / UT</label>
            <select
              id="hwc-filter-jurisdiction"
              value={jurisdictionFilter}
              onChange={(e) => setJurisdictionFilter(e.target.value)}
            >
              <option value="all">All jurisdictions</option>
              {JURISDICTIONS.filter((j) => j.id !== 'other').map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
          </div>
          <div className="hwc-field">
            <label htmlFor="hwc-filter-damage">Damage type</label>
            <select
              id="hwc-filter-damage"
              value={damageFilter}
              onChange={(e) => setDamageFilter(e.target.value)}
            >
              <option value="all">All incident types</option>
              {DAMAGE_TYPES.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
          </div>
          <div className="hwc-field">
            <label htmlFor="hwc-filter-quality">Data quality state</label>
            <select
              id="hwc-filter-quality"
              value={qualityFilter}
              onChange={(e) => setQualityFilter(e.target.value)}
            >
              <option value="all">All quality states</option>
              {QUALITY_STATUSES.map((q) => (
                <option key={q} value={q}>{t.qualityLabels[q] || q}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="hwc-card">
        <h3>Matching records ({filtered.length})</h3>
        {filtered.length === 0 ? (
          <EmptyState
            title={t.emptyTitle}
            message={t.emptyMessage}
            actionLabel={t.resetFilters}
            onAction={resetFilters}
            provenanceNote="No live government database is queried."
            compact
          />
        ) : (
          <div className="hwc-list-stack">
            {filtered.map(({ record, quality }) => {
              const sourceHref = quality.source ? toSafeExternalUrl(quality.source.url) : '';
              return (
                <article key={record.id} className="hwc-record-card">
                  <div className="hwc-badge-row">
                    <QualityBadge status={quality.effectiveStatus} labels={t.qualityLabels} />
                    <span className="hwc-badge">illustrative_demo</span>
                    <span className="hwc-badge">{record.statusId.replace(/_/g, ' ')}</span>
                  </div>
                  <h4>{record.title}</h4>
                  <p className="hwc-muted">{record.summary}</p>
                  <dl className="hwc-meta-dl">
                    <dt>Geography</dt>
                    <dd>{record.geographyLabel}</dd>
                    <dt>Authority</dt>
                    <dd>{record.authority}</dd>
                    <dt>Rule version</dt>
                    <dd>{record.ruleVersion || 'Missing — verify locally'}</dd>
                    <dt>Last verified</dt>
                    <dd>
                      {record.lastVerifiedAt || 'Not recorded'} ({quality.freshness.label})
                    </dd>
                  </dl>
                  <ul className="hwc-warning-list">
                    {quality.reasons.map((reason, idx) => (
                      <li key={idx} className="hwc-muted">{reason}</li>
                    ))}
                  </ul>
                  {sourceHref && (
                    <p className="hwc-muted">
                      <a className="hwc-link" href={sourceHref} target="_blank" rel="noopener noreferrer">
                        Reference portal: {quality.source.title}
                      </a>
                    </p>
                  )}
                  <p className="hwc-muted"><small>{record.dataNote}</small></p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function StagesEscalationPanel({
  escalationPlan,
  corrections,
  onSaveCorrection,
  onAnnounce,
  t,
}) {
  const [targetTitle, setTargetTitle] = useState('');
  const [category, setCategory] = useState('outdated');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});
  const [exportPreview, setExportPreview] = useState('');

  const handleSubmitCorrection = (event) => {
    event.preventDefault();
    const draft = {
      id: `corr-${Date.now()}`,
      targetTitle,
      category,
      sourceUrl,
      summary,
      savedAt: new Date().toISOString().slice(0, 10),
    };
    const validation = validateCorrectionReport(draft);
    setErrors(validation.errors);
    if (!validation.valid) {
      onAnnounce('Please correct the highlighted fields in the correction report.');
      return;
    }
    const text = buildCorrectionExport(draft);
    setExportPreview(text);
    onSaveCorrection(draft);
    setTargetTitle('');
    setSourceUrl('');
    setSummary('');
    onAnnounce('Local source-correction draft saved (unsubmitted).');
  };

  return (
    <div>
      <section className="hwc-card">
        <h2>Forest department process stages</h2>
        <div className="hwc-list-stack">
          {PROCESS_STAGES.map((stage) => (
            <article key={stage.id} className="hwc-stage-card">
              <h3>{stage.title}</h3>
              <p className="hwc-muted"><strong>Who acts:</strong> {stage.whoActs}</p>
              <p className="hwc-muted"><strong>What to verify:</strong> {stage.citizenCheck}</p>
              <p className="hwc-muted"><strong>Avoid:</strong> {stage.trapToAvoid}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="hwc-card">
        <h2>What common response statuses mean</h2>
        <div className="hwc-list-stack">
          {STATUS_EXPLANATIONS.map((s) => (
            <article key={s.id} className="hwc-record-card">
              <h3>{s.label}</h3>
              <p className="hwc-muted">{s.meaning}</p>
              <p className="hwc-muted"><strong>Practical next step:</strong> {s.nextStep}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="hwc-card">
        <h2>Safe escalation ladder ({escalationPlan.jurisdictionName})</h2>
        <p className="hwc-muted">
          Tailored for self-reported stage: <strong>{escalationPlan.statusLabel}</strong> — {escalationPlan.statusGuidance}
        </p>
        <div className="hwc-banner" role="note">
          <strong>Safety reminder:</strong> {escalationPlan.safetyReminder}
        </div>
        <div className="hwc-list-stack">
          {escalationPlan.steps.map((step) => {
            const href = step.source ? toSafeExternalUrl(step.source.url) : '';
            return (
              <article
                key={step.step}
                className={`hwc-stage-card${step.emphasized ? ' hwc-stage-card--emphasized' : ''}`}
              >
                <div className="hwc-badge-row">
                  <span className="hwc-badge">Step {step.step}</span>
                  <span className="hwc-badge">{step.tier}</span>
                  {step.emphasized && <span className="hwc-badge hwc-badge--verified">Suggested focus</span>}
                </div>
                <h3>{step.level}</h3>
                <p className="hwc-muted"><strong>When to use:</strong> {step.whenToUse}</p>
                <p className="hwc-muted"><strong>Safe action:</strong> {step.safeAction}</p>
                {href && (
                  <p className="hwc-muted">
                    <a className="hwc-link" href={href} target="_blank" rel="noopener noreferrer">
                      Official link: {step.source.title}
                    </a>{' '}
                    (verified {step.source.lastVerifiedAt})
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="hwc-card">
        <h2>Report an outdated, broken, or conflicting source</h2>
        <p className="hwc-muted">
          Because this app is offline-first and makes no backend writes, correction notes are saved locally on your device so you can paste them into a repository issue or PR citing an official government notice.
        </p>
        <form onSubmit={handleSubmitCorrection} noValidate style={{ marginTop: 14 }}>
          <div className="hwc-grid">
            <div className="hwc-field">
              <label htmlFor="hwc-corr-target">Source or rule title</label>
              <input
                id="hwc-corr-target"
                type="text"
                value={targetTitle}
                onChange={(e) => setTargetTitle(e.target.value)}
                placeholder="Example: Telangana Forest Dept. portal"
                aria-invalid={Boolean(errors.targetTitle)}
              />
              {errors.targetTitle && (
                <span className="hwc-field-error" role="alert">{errors.targetTitle}</span>
              )}
            </div>
            <div className="hwc-field">
              <label htmlFor="hwc-corr-category">Issue category</label>
              <select
                id="hwc-corr-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
            <div className="hwc-field hwc-field--full">
              <label htmlFor="hwc-corr-url">Official https:// source URL (optional)</label>
              <input
                id="hwc-corr-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                aria-invalid={Boolean(errors.sourceUrl)}
              />
              {errors.sourceUrl && (
                <span className="hwc-field-error" role="alert">{errors.sourceUrl}</span>
              )}
            </div>
            <div className="hwc-field hwc-field--full">
              <label htmlFor="hwc-corr-summary">Factual correction details</label>
              <textarea
                id="hwc-corr-summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Explain what circular/link is outdated, broken, conflicting, or exposes a sensitive wildlife location."
                aria-invalid={Boolean(errors.summary)}
              />
              {errors.summary && (
                <span className="hwc-field-error" role="alert">{errors.summary}</span>
              )}
            </div>
          </div>
          <div className="hwc-actions-row hwc-no-print">
            <button type="submit" className="hwc-btn">Save local correction draft</button>
          </div>
        </form>

        {exportPreview && (
          <pre className="hwc-pre" style={{ marginTop: 12 }} aria-live="polite">
            {exportPreview}
          </pre>
        )}

        {corrections.length > 0 && (
          <div className="hwc-list-stack" style={{ marginTop: 14 }}>
            <h3>Saved correction drafts ({corrections.length})</h3>
            {corrections.map((c) => (
              <article key={c.id} className="hwc-record-card">
                <div className="hwc-badge-row">
                  <span className="hwc-badge">local_correction_draft_unsubmitted</span>
                  <span className="hwc-badge">{c.category}</span>
                </div>
                <p><strong>{c.targetTitle}</strong></p>
                <p className="hwc-muted">{c.summary}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="hwc-card">
        <h2>Complete official source directory ({OFFICIAL_SOURCES.length})</h2>
        <div className="hwc-list-stack">
          {OFFICIAL_SOURCES.map((src) => (
            <SourceProvenanceCard key={src.id} source={src} labels={t.qualityLabels} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function GlossaryPanel() {
  return (
    <section className="hwc-card">
      <h2>Plain-language glossary</h2>
      <div className="hwc-list-stack">
        {GLOSSARY_ITEMS.map((item) => (
          <article key={item.term} className="hwc-record-card">
            <h3>{item.term}</h3>
            <p className="hwc-muted">{item.definition}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
