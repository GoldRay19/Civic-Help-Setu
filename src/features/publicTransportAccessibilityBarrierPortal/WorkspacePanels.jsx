import { useMemo, useState } from 'react';
import {
  PROCESS_STAGES,
  RELIABILITY_SCENARIOS,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildCorrectionReportText,
  buildDraftsCsv,
  buildExportSummary,
  filterOfficialSources,
} from './engine.js';
import {
  buildPublicSafeProjection,
  detectSensitiveData,
  safeHttpsUrl,
} from './privacy.js';
import {
  BARRIER_CATEGORIES,
  CORRECTION_REPORT_URL,
  DRAFT_STAGES,
  FRESHNESS_STATUSES,
  JURISDICTION_AREA_TYPES,
  OPERATOR_TYPES,
  PROHIBITED_PERSONAL_DATA_NOTE,
  TRANSPORT_MODES,
  URGENCY_LEVELS,
  createEmptyDraft,
} from './schema.js';

export function FreshnessBadge({ freshness }) {
  const status = freshness?.status || 'unavailable';
  const meta = FRESHNESS_STATUSES[status] || FRESHNESS_STATUSES.unavailable;
  return (
    <span
      className={`ptabp-badge ptabp-badge--${status}`}
      title={freshness?.reason || meta.description}
    >
      {meta.label}
    </span>
  );
}

export function SourceProvenanceBlock({ source, heading }) {
  if (!source) {
    return (
      <div className="ptabp-provenance ptabp-provenance--missing">
        <p className="ptabp-provenance__title">{heading || 'Official source unavailable'}</p>
        <p className="ptabp-muted">No verified source record is linked for this entry.</p>
      </div>
    );
  }

  const verifiedHref = safeHttpsUrl(source.safeUrl || source.sourceUrl);

  return (
    <div className="ptabp-provenance">
      <div className="ptabp-provenance__top">
        <span className="ptabp-provenance__title">{heading || source.title}</span>
        <FreshnessBadge freshness={source.freshness} />
      </div>
      <dl className="ptabp-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.issuingAuthority || 'Not recorded'}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{source.applicableGeography || 'Not specified'}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleVersion || 'Unlisted'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Unknown date'}</dd>
        </div>
      </dl>
      {source.freshness?.reason && (
        <p className="ptabp-provenance__note">{source.freshness.reason}</p>
      )}
      <div className="ptabp-provenance__link-row">
        {verifiedHref ? (
          <a
            href={verifiedHref}
            target="_blank"
            rel="noopener noreferrer"
            className="ptabp-link"
          >
            Open official source ({source.title})
            <span className="ptabp-sr-only"> (opens in a new tab)</span>
          </a>
        ) : (
          <span className="ptabp-unavailable-link">
            Official link unavailable — verify via your official .gov.in / .nic.in directory.
          </span>
        )}
      </div>
    </div>
  );
}

export function GuidedWorkflowPanel({
  answers,
  onAnswerChange,
  resolution,
  checkedDocumentIds,
  onToggleDocument,
  checklist,
  activeStageId,
  onSelectStage,
  onJumpToDrafts,
}) {
  const checkedCount = checklist.filter((item) => checkedDocumentIds.includes(item.id)).length;

  return (
    <div className="ptabp-stack">
      <section className="ptabp-card" aria-labelledby="ptabp-decisions-heading">
        <div className="ptabp-card__header">
          <h2 id="ptabp-decisions-heading">Step 1: Guided decision points</h2>
          <p className="ptabp-muted">
            Select your jurisdiction, transit mode, and barrier context to tailor the 4-tier
            authority stack, process stages, and document checklist.
          </p>
        </div>

        <div className="ptabp-form-grid">
          <div className="ptabp-field">
            <label htmlFor="ptabp-state">State / Union Territory</label>
            <select
              id="ptabp-state"
              value={answers.stateId}
              onChange={(e) => onAnswerChange('stateId', e.target.value)}
            >
              {STATE_PROFILES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="ptabp-field">
            <label htmlFor="ptabp-area-type">Local area type</label>
            <select
              id="ptabp-area-type"
              value={answers.areaType}
              onChange={(e) => onAnswerChange('areaType', e.target.value)}
            >
              {JURISDICTION_AREA_TYPES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ptabp-field">
            <label htmlFor="ptabp-mode">Public transport mode</label>
            <select
              id="ptabp-mode"
              value={answers.transportMode}
              onChange={(e) => onAnswerChange('transportMode', e.target.value)}
            >
              {TRANSPORT_MODES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="ptabp-hint">{resolution.modeMeta.examples}</span>
          </div>

          <div className="ptabp-field">
            <label htmlFor="ptabp-barrier">Barrier category</label>
            <select
              id="ptabp-barrier"
              value={answers.barrierCategory}
              onChange={(e) => onAnswerChange('barrierCategory', e.target.value)}
            >
              {BARRIER_CATEGORIES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ptabp-field">
            <label htmlFor="ptabp-operator">Operator / asset ownership</label>
            <select
              id="ptabp-operator"
              value={answers.operatorType}
              onChange={(e) => onAnswerChange('operatorType', e.target.value)}
            >
              {OPERATOR_TYPES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ptabp-field">
            <label htmlFor="ptabp-urgency">Urgency / recurrence</label>
            <select
              id="ptabp-urgency"
              value={answers.urgency}
              onChange={(e) => onAnswerChange('urgency', e.target.value)}
            >
              {URGENCY_LEVELS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="ptabp-checkbox-group">
          <legend>Additional routing signals</legend>
          <label className="ptabp-check-row">
            <input
              type="checkbox"
              checked={answers.hasPreviousRef}
              onChange={(e) => onAnswerChange('hasPreviousRef', e.target.checked)}
            />
            <span>I already submitted an earlier request and received no fix or an unclear transfer.</span>
          </label>
          <label className="ptabp-check-row">
            <input
              type="checkbox"
              checked={answers.disagreementObserved}
              onChange={(e) => onAnswerChange('disagreementObserved', e.target.checked)}
            />
            <span>Two notices, offices, or posted rules disagree on ownership or standards.</span>
          </label>
        </fieldset>

        {resolution.reliabilityAlerts.length > 0 && (
          <div className="ptabp-alert-list" role="alert">
            {resolution.reliabilityAlerts.map((alertItem, idx) => (
              <div
                key={`${alertItem.severity}-${idx}`}
                className={`ptabp-callout ptabp-callout--${alertItem.severity}`}
              >
                <strong>{alertItem.title}</strong>
                <p>{alertItem.detail}</p>
              </div>
            ))}
          </div>
        )}

        <div className="ptabp-routing-banner">
          <div>
            <strong>Recommended starting path</strong>
            <p>{resolution.startingTierMessage}</p>
          </div>
          <button
            type="button"
            className="ptabp-btn ptabp-btn--primary"
            onClick={onJumpToDrafts}
          >
            Prepare local audit draft
          </button>
        </div>
      </section>

      <section className="ptabp-card" aria-labelledby="ptabp-stages-heading">
        <div className="ptabp-card__header">
          <h2 id="ptabp-stages-heading">Step 2: Official process stages &amp; status explanations</h2>
          <p className="ptabp-muted">
            Select a stage to inspect what its status means, what it does not guarantee, and the
            next safe action.
          </p>
        </div>

        <ol className="ptabp-stage-list">
          {PROCESS_STAGES.map((stage) => {
            const expanded = activeStageId === stage.id;
            const panelId = `ptabp-stage-panel-${stage.id}`;
            return (
              <li key={stage.id} className="ptabp-stage-item">
                <button
                  type="button"
                  className={`ptabp-stage-trigger ${expanded ? 'is-active' : ''}`}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => onSelectStage(stage.id)}
                >
                  <span className="ptabp-stage-num" aria-hidden="true">
                    {stage.step}
                  </span>
                  <span className="ptabp-stage-title">{stage.title}</span>
                  <span className="ptabp-stage-toggle" aria-hidden="true">
                    {expanded ? 'Hide' : 'Details'}
                  </span>
                </button>
                {expanded && (
                  <div id={panelId} className="ptabp-stage-body">
                    <p>{stage.summary}</p>
                    <dl className="ptabp-meta-grid">
                      <div>
                        <dt>What this status means</dt>
                        <dd>{stage.statusMeaning}</dd>
                      </div>
                      <div>
                        <dt>What it does not guarantee</dt>
                        <dd>{stage.doesNotGuarantee}</dd>
                      </div>
                      <div>
                        <dt>Next safe action</dt>
                        <dd>{stage.nextAction}</dd>
                      </div>
                      <div>
                        <dt>Timeline note</dt>
                        <dd>{stage.typicalTimelineNote}</dd>
                      </div>
                    </dl>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="ptabp-card" aria-labelledby="ptabp-docs-heading">
        <div className="ptabp-card__header ptabp-card__header--row">
          <div>
            <h2 id="ptabp-docs-heading">Step 3: Document &amp; privacy preparation checklist</h2>
            <p className="ptabp-muted">
              Tailored for {resolution.modeMeta.label} in {resolution.state.name}. Stored locally
              only.
            </p>
          </div>
          <span className="ptabp-counter" aria-live="polite">
            {checkedCount} of {checklist.length} ready
          </span>
        </div>

        <ul className="ptabp-doc-list">
          {checklist.map((item) => {
            const checked = checkedDocumentIds.includes(item.id);
            return (
              <li key={item.id} className="ptabp-doc-item">
                <label className="ptabp-check-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDocument(item.id)}
                  />
                  <span>
                    <span className="ptabp-doc-title">
                      {item.label}{' '}
                      <span className="ptabp-tag">
                        {item.required ? 'Required' : 'Optional'}
                      </span>{' '}
                      <span className="ptabp-tag ptabp-tag--privacy">{item.privacyTag}</span>
                    </span>
                    <span className="ptabp-doc-detail">{item.detail}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        {resolution.applicableStandard && (
          <SourceProvenanceBlock
            source={resolution.applicableStandard}
            heading="Primary reference standard for this selection"
          />
        )}
      </section>
    </div>
  );
}

export function AuthorityMatrixPanel({ resolution }) {
  return (
    <div className="ptabp-stack">
      <section className="ptabp-card" aria-labelledby="ptabp-matrix-heading">
        <div className="ptabp-card__header">
          <h2 id="ptabp-matrix-heading">4-tier authority &amp; escalation matrix</h2>
          <p className="ptabp-muted">
            Jurisdiction mapping for <strong>{resolution.state.name}</strong> ·{' '}
            {resolution.modeMeta.label} · {resolution.barrierMeta.label}. Always confirm the exact
            road or asset owner on official notices before filing.
          </p>
        </div>

        <div className="ptabp-tier-grid">
          {resolution.authorities.map((tier) => (
            <article key={tier.level} className="ptabp-tier-card">
              <div className="ptabp-tier-card__header">
                <span className="ptabp-tier-pill">{tier.levelLabel}</span>
                <h3>{tier.body}</h3>
              </div>
              <p className="ptabp-tier-role">{tier.role}</p>
              <p className="ptabp-tier-when">
                <strong>When to use:</strong> {tier.whenToUse}
              </p>
              <SourceProvenanceBlock source={tier.source} />
              {tier.secondarySource && (
                <SourceProvenanceBlock
                  source={tier.secondarySource}
                  heading={`Additional official portal: ${tier.secondarySource.title}`}
                />
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="ptabp-card" aria-labelledby="ptabp-support-heading">
        <div className="ptabp-card__header">
          <h2 id="ptabp-support-heading">National escalation &amp; transparency portals</h2>
          <p className="ptabp-muted">
            Safe escalation and information-request channels. Civic Help Setu never files on your
            behalf.
          </p>
        </div>
        <div className="ptabp-support-grid">
          {resolution.supportingSources.map((src) => (
            <SourceProvenanceBlock key={src.id} source={src} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function LocalDraftsPanel({
  drafts,
  resolution,
  checkedDocumentIds,
  onSaveDraft,
  onDeleteDraft,
  onClearAllDrafts,
  onAnnounce,
  onReportError,
  referenceDate,
  validateDraftFn,
}) {
  const [form, setForm] = useState(() => createEmptyDraft(resolution.answers));
  const [validation, setValidation] = useState({ errors: {}, sensitiveFindings: [] });
  const [previewMode, setPreviewMode] = useState('public_redacted');
  const [selectedDraftId, setSelectedDraftId] = useState('');

  const liveSensitiveFindings = useMemo(() => {
    return Array.from(
      new Set([
        ...detectSensitiveData(form.shortTitle),
        ...detectSensitiveData(form.generalLandmark),
        ...detectSensitiveData(form.factualObservation),
      ]),
    );
  }, [form.shortTitle, form.generalLandmark, form.factualObservation]);

  const activeDraftForPreview =
    drafts.find((d) => d.id === selectedDraftId) || drafts[0] || null;

  const previewText = useMemo(() => {
    if (!activeDraftForPreview) return '';
    return buildExportSummary(
      activeDraftForPreview,
      resolution,
      checkedDocumentIds,
      previewMode,
    );
  }, [activeDraftForPreview, resolution, checkedDocumentIds, previewMode]);

  const previewProjection = useMemo(() => {
    if (!activeDraftForPreview) return null;
    return buildPublicSafeProjection(activeDraftForPreview);
  }, [activeDraftForPreview]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setValidation((prev) => {
      if (!prev.errors[field]) return prev;
      const nextErrors = { ...prev.errors };
      delete nextErrors[field];
      return { ...prev, errors: nextErrors };
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const candidate = {
      ...form,
      stateId: resolution.answers.stateId,
      areaType: resolution.answers.areaType,
      transportMode: resolution.answers.transportMode,
      barrierCategory: resolution.answers.barrierCategory,
      operatorType: resolution.answers.operatorType,
      urgency: resolution.answers.urgency,
    };

    const result = validateDraftFn(candidate, referenceDate);
    setValidation({ errors: result.errors, sensitiveFindings: result.sensitiveFindings });

    if (!result.isValid) {
      onAnnounce('Please fix the highlighted validation errors before saving your local draft.');
      return;
    }

    const saved = onSaveDraft(candidate);
    if (saved) {
      setSelectedDraftId(saved.id);
      setForm(createEmptyDraft(resolution.answers));
      setValidation({ errors: {}, sensitiveFindings: [] });
    }
  };

  const handleCopyPreview = async () => {
    if (!previewText) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(previewText);
        onAnnounce('Summary copied to clipboard.');
      } else {
        onReportError('Clipboard access is unavailable in this browser. Select and copy manually.');
      }
    } catch {
      onReportError('Could not copy summary to clipboard. Please copy the text manually.');
    }
  };

  const handleDownloadCsv = () => {
    if (!drafts.length) return;
    try {
      const csv = buildDraftsCsv(drafts);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'accessibility-barrier-drafts-redacted.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      onAnnounce('Redacted CSV downloaded.');
    } catch {
      onReportError('Unable to generate CSV download in this environment.');
    }
  };

  const errorKeys = Object.keys(validation.errors);

  return (
    <div className="ptabp-stack">
      <section className="ptabp-card" aria-labelledby="ptabp-draft-form-heading">
        <div className="ptabp-card__header">
          <h2 id="ptabp-draft-form-heading">Create a private local barrier audit draft</h2>
          <p className="ptabp-muted">
            Saved strictly inside your browser ({resolution.state.name} · {resolution.modeMeta.label}
            ). Nothing is uploaded, sent to a government body, or shown publicly.
          </p>
        </div>

        <div className="ptabp-callout ptabp-callout--privacy">
          <strong>Privacy minimization &amp; non-publication guard</strong>
          <p>{PROHIBITED_PERSONAL_DATA_NOTE}</p>
        </div>

        {liveSensitiveFindings.length > 0 && (
          <div className="ptabp-callout ptabp-callout--conflicting" role="alert">
            <strong>Sensitive pattern detected — auto-redaction active</strong>
            <p>
              Possible {liveSensitiveFindings.join(', ')} found in your text. These values will be
              scrubbed before saving locally or generating any preview/export.
            </p>
          </div>
        )}

        {errorKeys.length > 0 && (
          <div className="ptabp-callout ptabp-callout--error" role="alert">
            <strong>Validation needs attention ({errorKeys.length})</strong>
            <ul>
              {errorKeys.map((key) => (
                <li key={key}>{validation.errors[key]}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="ptabp-form-stack">
          <div className="ptabp-form-grid">
            <div className="ptabp-field">
              <label htmlFor="ptabp-draft-title">Barrier title (required)</label>
              <input
                id="ptabp-draft-title"
                type="text"
                value={form.shortTitle}
                onChange={(e) => handleFieldChange('shortTitle', e.target.value)}
                aria-invalid={Boolean(validation.errors.shortTitle)}
                aria-describedby={validation.errors.shortTitle ? 'ptabp-err-title' : undefined}
                placeholder="e.g., Steep broken curb ramp at north exit"
                maxLength={120}
              />
              {validation.errors.shortTitle && (
                <span id="ptabp-err-title" className="ptabp-error-text">
                  {validation.errors.shortTitle}
                </span>
              )}
            </div>

            <div className="ptabp-field">
              <label htmlFor="ptabp-draft-landmark">General stop / station landmark (required)</label>
              <input
                id="ptabp-draft-landmark"
                type="text"
                value={form.generalLandmark}
                onChange={(e) => handleFieldChange('generalLandmark', e.target.value)}
                aria-invalid={Boolean(validation.errors.generalLandmark)}
                aria-describedby={
                  validation.errors.generalLandmark ? 'ptabp-err-landmark' : undefined
                }
                placeholder="e.g., Central Bus Stand Bay 4 (general area only)"
                maxLength={140}
              />
              {validation.errors.generalLandmark && (
                <span id="ptabp-err-landmark" className="ptabp-error-text">
                  {validation.errors.generalLandmark}
                </span>
              )}
            </div>

            <div className="ptabp-field">
              <label htmlFor="ptabp-draft-date">Date observed (required)</label>
              <input
                id="ptabp-draft-date"
                type="date"
                value={form.observedDate}
                max={referenceDate}
                onChange={(e) => handleFieldChange('observedDate', e.target.value)}
                aria-invalid={Boolean(validation.errors.observedDate)}
                aria-describedby={validation.errors.observedDate ? 'ptabp-err-date' : undefined}
              />
              {validation.errors.observedDate && (
                <span id="ptabp-err-date" className="ptabp-error-text">
                  {validation.errors.observedDate}
                </span>
              )}
            </div>

            <div className="ptabp-field">
              <label htmlFor="ptabp-draft-stage">Personal tracking stage</label>
              <select
                id="ptabp-draft-stage"
                value={form.stage}
                onChange={(e) => handleFieldChange('stage', e.target.value)}
              >
                {DRAFT_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ptabp-field">
            <label htmlFor="ptabp-draft-observation">
              Factual barrier observation (required, no personal IDs)
            </label>
            <textarea
              id="ptabp-draft-observation"
              rows={4}
              value={form.factualObservation}
              onChange={(e) => handleFieldChange('factualObservation', e.target.value)}
              aria-invalid={Boolean(validation.errors.factualObservation)}
              aria-describedby={
                validation.errors.factualObservation ? 'ptabp-err-obs' : 'ptabp-obs-hint'
              }
              placeholder="Describe the physical or service barrier objectively (e.g., lift indicator blank, no ramp deployment, missing tactile strip)."
              maxLength={700}
            />
            <span id="ptabp-obs-hint" className="ptabp-hint">
              {form.factualObservation.length}/700 characters
            </span>
            {validation.errors.factualObservation && (
              <span id="ptabp-err-obs" className="ptabp-error-text">
                {validation.errors.factualObservation}
              </span>
            )}
          </div>

          <fieldset className="ptabp-checkbox-group">
            <legend>Mandatory privacy confirmations</legend>
            <label className="ptabp-check-row">
              <input
                type="checkbox"
                checked={form.publicLocationConfirmed}
                onChange={(e) => handleFieldChange('publicLocationConfirmed', e.target.checked)}
                aria-invalid={Boolean(validation.errors.publicLocationConfirmed)}
                aria-describedby={
                  validation.errors.publicLocationConfirmed ? 'ptabp-err-public-loc' : undefined
                }
              />
              <span>
                This draft uses a general public transit landmark only (no house number, unit, or
                exact GPS coordinates).
              </span>
            </label>
            {validation.errors.publicLocationConfirmed && (
              <span id="ptabp-err-public-loc" className="ptabp-error-text">
                {validation.errors.publicLocationConfirmed}
              </span>
            )}

            <label className="ptabp-check-row">
              <input
                type="checkbox"
                checked={form.excludeSensitiveDataConfirmed}
                onChange={(e) =>
                  handleFieldChange('excludeSensitiveDataConfirmed', e.target.checked)
                }
                aria-invalid={Boolean(validation.errors.excludeSensitiveDataConfirmed)}
                aria-describedby={
                  validation.errors.excludeSensitiveDataConfirmed
                    ? 'ptabp-err-exclude-sensitive'
                    : undefined
                }
              />
              <span>
                I excluded Aadhaar, UDID/disability certificate numbers, PAN, OTP, bank/UPI details,
                ticket/PNR references, phone numbers, and emails.
              </span>
            </label>
            {validation.errors.excludeSensitiveDataConfirmed && (
              <span id="ptabp-err-exclude-sensitive" className="ptabp-error-text">
                {validation.errors.excludeSensitiveDataConfirmed}
              </span>
            )}
          </fieldset>

          <div className="ptabp-actions-row">
            <button type="submit" className="ptabp-btn ptabp-btn--primary">
              Save local draft (browser only)
            </button>
            <button
              type="button"
              className="ptabp-btn"
              onClick={() => {
                setForm(createEmptyDraft(resolution.answers));
                setValidation({ errors: {}, sensitiveFindings: [] });
              }}
            >
              Reset form
            </button>
          </div>
        </form>
      </section>

      <section className="ptabp-card" aria-labelledby="ptabp-saved-drafts-heading">
        <div className="ptabp-card__header ptabp-card__header--row">
          <div>
            <h2 id="ptabp-saved-drafts-heading">Saved local drafts ({drafts.length})</h2>
            <p className="ptabp-muted">
              Marked <code>local_draft_only</code> — never publicly listed or sent automatically.
            </p>
          </div>
          {drafts.length > 0 && (
            <div className="ptabp-actions-row">
              <button type="button" className="ptabp-btn" onClick={handleDownloadCsv}>
                Download redacted CSV
              </button>
              <button type="button" className="ptabp-btn ptabp-btn--danger" onClick={onClearAllDrafts}>
                Clear all local drafts
              </button>
            </div>
          )}
        </div>

        {drafts.length === 0 ? (
          <div className="ptabp-empty">
            <h3>No local barrier audit drafts yet</h3>
            <p>
              Use the form above to prepare a privacy-safe note for your own reference before
              self-submitting on an official government or operator portal.
            </p>
          </div>
        ) : (
          <div className="ptabp-draft-layout">
            <ul className="ptabp-draft-list">
              {drafts.map((draft) => {
                const isSelected = activeDraftForPreview?.id === draft.id;
                const stageMeta = DRAFT_STAGES.find((s) => s.id === draft.stage);
                return (
                  <li key={draft.id} className={`ptabp-draft-item ${isSelected ? 'is-selected' : ''}`}>
                    <div className="ptabp-draft-item__main">
                      <strong>{draft.shortTitle}</strong>
                      <span className="ptabp-muted">
                        {draft.generalLandmark} · {draft.observedDate || 'Date omitted'}
                      </span>
                      <div className="ptabp-tag-row">
                        <span className="ptabp-tag">{stageMeta?.label || draft.stage}</span>
                        <span className="ptabp-tag ptabp-tag--privacy">Local only (private)</span>
                      </div>
                    </div>
                    <div className="ptabp-draft-item__actions">
                      <button
                        type="button"
                        className="ptabp-btn ptabp-btn--small"
                        onClick={() => setSelectedDraftId(draft.id)}
                        aria-pressed={isSelected}
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        className="ptabp-btn ptabp-btn--small ptabp-btn--danger"
                        onClick={() => onDeleteDraft(draft.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {activeDraftForPreview && (
              <div className="ptabp-preview-box">
                <div className="ptabp-card__header ptabp-card__header--row">
                  <h3>Export preview</h3>
                  <div className="ptabp-actions-row" role="group" aria-label="Export preview mode">
                    <button
                      type="button"
                      className={`ptabp-btn ptabp-btn--small ${
                        previewMode === 'public_redacted' ? 'ptabp-btn--primary' : ''
                      }`}
                      aria-pressed={previewMode === 'public_redacted'}
                      onClick={() => setPreviewMode('public_redacted')}
                    >
                      Public-safe redacted
                    </button>
                    <button
                      type="button"
                      className={`ptabp-btn ptabp-btn--small ${
                        previewMode === 'private_local' ? 'ptabp-btn--primary' : ''
                      }`}
                      aria-pressed={previewMode === 'private_local'}
                      onClick={() => setPreviewMode('private_local')}
                    >
                      Private packet
                    </button>
                  </div>
                </div>

                {previewProjection?.containsRedactedPlaceholders && (
                  <p className="ptabp-hint">
                    Privacy shield removed: {previewProjection.redactionsApplied.join(', ')}.
                  </p>
                )}

                <pre className="ptabp-preview-pre">{previewText}</pre>

                <button type="button" className="ptabp-btn ptabp-btn--primary" onClick={handleCopyPreview}>
                  Copy summary text
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export function SourcesAndReliabilityPanel({
  onAnnounce,
  onReportError,
  onRefreshSources,
  isRefreshing,
  referenceDate,
}) {
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reportSourceId, setReportSourceId] = useState('src_state_kl_rtc');
  const [reportIssueType, setReportIssueType] = useState('outdated');
  const [reportNote, setReportNote] = useState('');

  const filteredSources = useMemo(
    () =>
      filterOfficialSources(
        { query, level: levelFilter, status: statusFilter },
        referenceDate,
      ),
    [query, levelFilter, statusFilter, referenceDate],
  );

  const selectedSource =
    filterOfficialSources({}, referenceDate).find((s) => s.id === reportSourceId) || null;

  const correctionText = useMemo(
    () => buildCorrectionReportText(selectedSource, reportIssueType, reportNote),
    [selectedSource, reportIssueType, reportNote],
  );

  const correctionSensitive = useMemo(() => detectSensitiveData(reportNote), [reportNote]);

  const handleCopyCorrection = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(correctionText);
        onAnnounce('Privacy-scrubbed correction report copied.');
      } else {
        onReportError('Clipboard is unavailable. Select and copy the correction text manually.');
      }
    } catch {
      onReportError('Could not copy correction report. Please copy manually.');
    }
  };

  return (
    <div className="ptabp-stack">
      <section className="ptabp-card" aria-labelledby="ptabp-reliability-heading">
        <div className="ptabp-card__header">
          <h2 id="ptabp-reliability-heading">
            Incomplete, conflicting, unavailable &amp; outdated information
          </h2>
          <p className="ptabp-muted">
            Known gaps and disagreements are surfaced transparently instead of guessing URLs or
            presenting stale rules as current.
          </p>
        </div>

        <div className="ptabp-reliability-grid">
          {RELIABILITY_SCENARIOS.map((item) => (
            <article key={item.id} className={`ptabp-callout ptabp-callout--${item.status}`}>
              <div className="ptabp-provenance__top">
                <h3>{item.title}</h3>
                <FreshnessBadge freshness={{ status: item.status, reason: item.summary }} />
              </div>
              <p className="ptabp-muted">
                <strong>Geography:</strong> {item.geography} · <strong>Version:</strong>{' '}
                {item.ruleVersion}
              </p>
              <p>{item.summary}</p>
              <p>
                <strong>Safe action:</strong> {item.recommendedAction}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="ptabp-card" aria-labelledby="ptabp-registry-heading">
        <div className="ptabp-card__header ptabp-card__header--row">
          <div>
            <h2 id="ptabp-registry-heading">Official source registry &amp; freshness check</h2>
            <p className="ptabp-muted">
              Reference check date: {referenceDate}. Freshness threshold: 180 days.
            </p>
          </div>
          <button
            type="button"
            className="ptabp-btn"
            onClick={onRefreshSources}
            disabled={isRefreshing}
          >
            {isRefreshing ? 'Re-checking catalog…' : 'Re-check source freshness'}
          </button>
        </div>

        <div className="ptabp-form-grid">
          <div className="ptabp-field">
            <label htmlFor="ptabp-src-search">Search sources</label>
            <input
              id="ptabp-src-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search authority, geography, rule version…"
            />
          </div>

          <div className="ptabp-field">
            <label htmlFor="ptabp-src-level">Authority level</label>
            <select
              id="ptabp-src-level"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="all">All levels</option>
              <option value="central">Central / National</option>
              <option value="state">State / UT</option>
              <option value="district">District</option>
              <option value="local">Local Body / Operator</option>
            </select>
          </div>

          <div className="ptabp-field">
            <label htmlFor="ptabp-src-status">Freshness status</label>
            <select
              id="ptabp-src-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="outdated">Outdated</option>
              <option value="conflicting">Conflicting</option>
              <option value="incomplete">Incomplete</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
        </div>

        {isRefreshing ? (
          <div className="ptabp-loading" role="status" aria-busy="true">
            Checking local source metadata and freshness thresholds…
          </div>
        ) : filteredSources.length === 0 ? (
          <div className="ptabp-empty">
            <h3>No official sources match your filters</h3>
            <p>Try clearing your search term or selecting &ldquo;All statuses&rdquo;.</p>
            <button
              type="button"
              className="ptabp-btn"
              onClick={() => {
                setQuery('');
                setLevelFilter('all');
                setStatusFilter('all');
              }}
            >
              Reset source filters
            </button>
          </div>
        ) : (
          <div className="ptabp-support-grid">
            {filteredSources.map((src) => (
              <SourceProvenanceBlock key={src.id} source={src} />
            ))}
          </div>
        )}
      </section>

      <section className="ptabp-card" aria-labelledby="ptabp-correction-heading">
        <div className="ptabp-card__header">
          <h2 id="ptabp-correction-heading">Report an outdated, broken, or conflicting source</h2>
          <p className="ptabp-muted">
            Prepares a privacy-scrubbed correction note for repository maintainers. Does not contact
            any government office.
          </p>
        </div>

        <div className="ptabp-form-grid">
          <div className="ptabp-field">
            <label htmlFor="ptabp-report-source">Source entry</label>
            <select
              id="ptabp-report-source"
              value={reportSourceId}
              onChange={(e) => setReportSourceId(e.target.value)}
            >
              {filterOfficialSources({}, referenceDate).map((src) => (
                <option key={src.id} value={src.id}>
                  {src.title}
                </option>
              ))}
            </select>
          </div>

          <div className="ptabp-field">
            <label htmlFor="ptabp-report-type">Issue type</label>
            <select
              id="ptabp-report-type"
              value={reportIssueType}
              onChange={(e) => setReportIssueType(e.target.value)}
            >
              <option value="outdated">Outdated / superseded notice</option>
              <option value="conflicting">Conflicting version or agency</option>
              <option value="incomplete">Missing geography / SLA detail</option>
              <option value="unavailable">Broken or unavailable link</option>
            </select>
          </div>
        </div>

        <div className="ptabp-field">
          <label htmlFor="ptabp-report-note">Correction details (no personal info)</label>
          <textarea
            id="ptabp-report-note"
            rows={3}
            value={reportNote}
            onChange={(e) => setReportNote(e.target.value)}
            placeholder="Share the official Gazette/notice number or corrected .gov.in/.nic.in URL."
            maxLength={500}
          />
          {correctionSensitive.length > 0 && (
            <span className="ptabp-error-text">
              Redacting potential {correctionSensitive.join(', ')} from the prepared report.
            </span>
          )}
        </div>

        <pre className="ptabp-preview-pre">{correctionText}</pre>

        <div className="ptabp-actions-row">
          <button
            type="button"
            className="ptabp-btn ptabp-btn--primary"
            onClick={handleCopyCorrection}
          >
            Copy correction report
          </button>
          <a
            href={safeHttpsUrl(CORRECTION_REPORT_URL)}
            target="_blank"
            rel="noopener noreferrer"
            className="ptabp-btn"
          >
            Open repository issue form
            <span className="ptabp-sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </section>
    </div>
  );
}
