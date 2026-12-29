/**
 * @file GuidedWorkflowPanels.jsx
 * @description Reusable accessible panels for the guided decision workflow,
 * document checklist, local redacted draft builder, status decoder, safe
 * escalation ladder, and source-correction report builder (#6958).
 */

import { useEffect, useState } from 'react';
import {
  DATA_QUALITY_STATUSES,
  GLOSSARY_TERMS,
  LOCAL_BODY_TYPES,
  SCENARIO_OPTIONS,
  STATE_PROFILES,
} from './catalog.js';
import { buildRedactedExportSummary } from './engine.js';
import { redactCorrectionReport, redactWorkflowDraft, safeHttpUrl } from './privacy.js';
import { validateCorrectionReport, validateWorkflowDraft } from './schema.js';
import {
  clearCorrectionReport,
  clearWorkflowDraft,
  loadCorrectionReport,
  loadWorkflowDraft,
  saveCorrectionReport,
  saveWorkflowDraft,
} from './storage.js';

const EMPTY_DRAFT = {
  stateId: 'Maharashtra',
  localBodyType: 'municipal_corporation',
  scenarioId: 'census_lookup',
  parkName: '',
  locality: '',
  noticeRef: '',
  observationSummary: '',
  privacyConfirmed: false,
  usesTraditionalKnowledge: false,
  picConfirmed: false,
};

const EMPTY_REPORT = {
  targetTitle: '',
  issueType: 'outdated',
  issueSummary: '',
  suggestedSourceUrl: '',
};

export function ProvenanceList({ item, labels }) {
  const safeUrl = safeHttpUrl(item.sourceUrl ?? item.url);
  return (
    <dl className="ptc-provenance">
      <div>
        <dt>{labels.authority}</dt>
        <dd>{item.authority || 'Not specified'}</dd>
      </div>
      <div>
        <dt>{labels.geography}</dt>
        <dd>{item.geography || item.state || 'General reference'}</dd>
      </div>
      <div>
        <dt>{labels.lastVerified}</dt>
        <dd>{item.lastVerifiedAt || 'Missing — verify directly'}</dd>
      </div>
      <div>
        <dt>{labels.ruleVersion}</dt>
        <dd>{item.ruleVersion || 'Unversioned'}</dd>
      </div>
      <div className="ptc-provenance__full">
        <dt>{labels.sourceUrl}</dt>
        <dd>
          {safeUrl ? (
            <a
              className="ptc-link"
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {safeUrl}
            </a>
          ) : (
            <span className="ptc-muted">{labels.notAvailable}</span>
          )}
        </dd>
      </div>
    </dl>
  );
}

export function QualityBadge({ status }) {
  const meta = DATA_QUALITY_STATUSES.find((entry) => entry.id === status) || {
    id: status,
    label: status,
  };
  let variant = 'warning';
  let symbol = '!';
  if (status === 'verified') {
    variant = 'verified';
    symbol = '✓';
  } else if (status === 'conflicting' || status === 'unavailable') {
    variant = 'danger';
    symbol = '⚠';
  } else if (status === 'superseded') {
    variant = 'superseded';
    symbol = '↺';
  }

  return (
    <span className={`ptc-badge ptc-badge--${variant}`}>
      <span aria-hidden="true">{symbol}</span> {meta.label}
    </span>
  );
}

export function GuidedWorkflowSection({
  selection,
  onSelectionChange,
  resolution,
  labels,
  offline,
  initialDraft = null,
}) {
  const [draft, setDraft] = useState(() => ({
    ...EMPTY_DRAFT,
    ...selection,
    ...(initialDraft || {}),
  }));
  const [checkedDocs, setCheckedDocs] = useState({});
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');
  const [exportPreview, setExportPreview] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setDraft((prev) => ({
      ...prev,
      stateId: selection.stateId,
      localBodyType: selection.localBodyType,
      scenarioId: selection.scenarioId,
    }));
  }, [selection]);

  useEffect(() => {
    if (initialDraft) return;
    const loaded = loadWorkflowDraft();
    if (loaded?.draft) {
      setDraft((prev) => ({ ...prev, ...loaded.draft }));
      setSavedNotice(`Loaded locally saved draft (${loaded.savedAt || 'device storage'}).`);
    }
  }, [initialDraft]);

  const toggleDoc = (docId) => {
    setCheckedDocs((prev) => ({ ...prev, [docId]: !prev[docId] }));
  };

  const handleField = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSave = (event) => {
    event.preventDefault();
    setFeedback('');
    const validation = validateWorkflowDraft(draft);
    if (!validation.valid) {
      setErrors(validation.fieldErrors);
      return;
    }

    const saved = saveWorkflowDraft(draft);
    const summary = buildRedactedExportSummary(draft, resolution);
    setDraft((prev) => ({ ...prev, ...saved.payload.draft }));
    setExportPreview(summary.text);
    setSavedNotice(
      `Saved locally (${saved.storageMode}). Status: local_draft_unverified — nothing was sent to any government server.`,
    );
    setFeedback(
      saved.redactedFields.length > 0
        ? `Sensitive text was automatically redacted in: ${saved.redactedFields.join(', ')}.`
        : 'Draft validated and saved locally with no sensitive identifiers detected.',
    );
  };

  const handleClear = () => {
    clearWorkflowDraft();
    setDraft({ ...EMPTY_DRAFT, ...selection });
    setErrors({});
    setExportPreview('');
    setSavedNotice('');
    setFeedback('Cleared local draft from this device.');
  };

  const handlePreviewOnly = () => {
    const { draft: safeDraft, redactedFields } = redactWorkflowDraft(draft);
    const summary = buildRedactedExportSummary(safeDraft, resolution);
    setExportPreview(summary.text);
    setFeedback(
      redactedFields.length > 0
        ? `Preview generated with automatic redaction in: ${redactedFields.join(', ')}.`
        : 'Preview generated locally.',
    );
  };

  return (
    <div className="ptc-stack">
      <section className="ptc-card" aria-labelledby="ptc-decision-heading">
        <h2 id="ptc-decision-heading" className="ptc-card__title">
          1. Guided Decision Points (Authority Routing)
        </h2>
        <p className="ptc-muted">
          Choose your state/UT, local body type, and goal. Rules remain separated by central, state,
          district, and local-body tiers so you are never shown one misleading national checklist.
        </p>

        <div className="ptc-grid ptc-grid--3">
          <label className="ptc-field" htmlFor="ptc-state-select">
            <span>State / UT</span>
            <select
              id="ptc-state-select"
              value={selection.stateId}
              onChange={(e) => onSelectionChange({ stateId: e.target.value })}
            >
              {STATE_PROFILES.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.label}
                </option>
              ))}
            </select>
          </label>

          <label className="ptc-field" htmlFor="ptc-body-select">
            <span>Local body type</span>
            <select
              id="ptc-body-select"
              value={selection.localBodyType}
              onChange={(e) => onSelectionChange({ localBodyType: e.target.value })}
            >
              {LOCAL_BODY_TYPES.map((body) => (
                <option key={body.id} value={body.id}>
                  {body.label}
                </option>
              ))}
            </select>
          </label>

          <label className="ptc-field" htmlFor="ptc-scenario-select">
            <span>What do you need help with?</span>
            <select
              id="ptc-scenario-select"
              value={selection.scenarioId}
              onChange={(e) => onSelectionChange({ scenarioId: e.target.value })}
            >
              {SCENARIO_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {resolution.scenario.urgency === 'safety_alert' && (
          <div className="ptc-callout ptc-callout--danger" role="alert">
            <strong>Safety reminder — not an emergency dispatch system</strong>
            <p>
              Do not stand under cracked branches, leaning trees, or downed power lines. Civic Help
              Setu cannot dispatch crews or notify authorities on your behalf. For immediate danger,
              contact official local emergency services or your municipal control room directly.
            </p>
          </div>
        )}

        <div className="ptc-callout ptc-callout--info">
          <strong>Selected path: {resolution.scenario.label}</strong>
          <p>{resolution.scenario.summary}</p>
          <p className="ptc-muted">
            <strong>Local caveat ({resolution.stateProfile.label}):</strong>{' '}
            {resolution.stateProfile.caveat}
          </p>
        </div>
      </section>

      <section className="ptc-card" aria-labelledby="ptc-point-of-use-sources">
        <h2 id="ptc-point-of-use-sources" className="ptc-card__title">
          2. Verified Authorities &amp; Sources for This Path
        </h2>
        <p className="ptc-muted">
          Official source URL, last-verified date, geography, and rule version are shown at point of
          use.
          {offline ? ' (Offline: live portal reachability is unchecked.)' : ''}
        </p>
        <div className="ptc-grid ptc-grid--2">
          {resolution.recommendedSources.map((src) => (
            <article key={src.id} className="ptc-subcard">
              <div className="ptc-subcard__head">
                <h3 className="ptc-subcard__title">{src.title}</h3>
                <QualityBadge status={src.freshness.effectiveStatus} />
              </div>
              <p className="ptc-muted">{src.freshness.reason}</p>
              <ProvenanceList item={src} labels={labels} />
            </article>
          ))}
        </div>
      </section>

      <div className="ptc-grid ptc-grid--2">
        <section className="ptc-card" aria-labelledby="ptc-docs-heading">
          <h2 id="ptc-docs-heading" className="ptc-card__title">
            3. Document Preparation Checklist
          </h2>
          <p className="ptc-muted">
            Minimal preparation items only. Check items as you gather them on your own device.
          </p>
          <h3 className="ptc-section-label">Recommended core items</h3>
          <ul className="ptc-checklist">
            {resolution.documents.required.map((doc) => (
              <li key={doc.id}>
                <label className="ptc-check-item">
                  <input
                    type="checkbox"
                    checked={Boolean(checkedDocs[doc.id])}
                    onChange={() => toggleDoc(doc.id)}
                  />
                  <span>
                    <strong>{doc.label}</strong>
                    <small>{doc.privacyTip}</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>

          {resolution.documents.optional.length > 0 && (
            <>
              <h3 className="ptc-section-label">Optional context items</h3>
              <ul className="ptc-checklist">
                {resolution.documents.optional.map((doc) => (
                  <li key={doc.id}>
                    <label className="ptc-check-item">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedDocs[doc.id])}
                        onChange={() => toggleDoc(doc.id)}
                      />
                      <span>
                        <strong>{doc.label}</strong>
                        <small>{doc.privacyTip}</small>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="ptc-card" aria-labelledby="ptc-stages-heading">
          <h2 id="ptc-stages-heading" className="ptc-card__title">
            4. Process Stages
          </h2>
          <p className="ptc-muted">
            Step-by-step overview. Civic Help Setu assists with preparation; official filing and
            decisions happen strictly on government portals.
          </p>
          <ol className="ptc-stage-list">
            {resolution.stages.map((stage, index) => (
              <li key={stage.id} className="ptc-stage-item">
                <span className="ptc-stage-num" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <div className="ptc-stage-head">
                    <strong>{stage.title}</strong>
                    <span className="ptc-chip">{stage.statusHint}</span>
                  </div>
                  <p className="ptc-muted">{stage.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="ptc-card" aria-labelledby="ptc-draft-heading">
        <h2 id="ptc-draft-heading" className="ptc-card__title">
          5. Local Privacy-Minimized Preparation Note (Not Submitted)
        </h2>
        <p className="ptc-muted">
          Notes stay on your device only. Do not enter Aadhaar, PAN, phone numbers, emails, OTPs,
          account numbers, vehicle plates, or exact rare-habitat GPS coordinates — our local
          redaction guard automatically masks detected patterns before display or storage.
        </p>

        {savedNotice && (
          <div className="ptc-callout ptc-callout--success" role="status" aria-live="polite">
            {savedNotice}
          </div>
        )}

        <form className="ptc-form" onSubmit={handleSave} noValidate>
          <div className="ptc-grid ptc-grid--2">
            <label className="ptc-field" htmlFor="ptc-draft-park">
              <span>Park name or general label *</span>
              <input
                id="ptc-draft-park"
                type="text"
                value={draft.parkName}
                onChange={(e) => handleField('parkName', e.target.value)}
                placeholder="e.g. Ward 14 Neighbourhood Park"
                aria-invalid={Boolean(errors.parkName)}
                aria-describedby={errors.parkName ? 'ptc-err-park' : undefined}
              />
              {errors.parkName && (
                <span id="ptc-err-park" className="ptc-error-text" role="alert">
                  {errors.parkName}
                </span>
              )}
            </label>

            <label className="ptc-field" htmlFor="ptc-draft-locality">
              <span>Locality / Ward (optional)</span>
              <input
                id="ptc-draft-locality"
                type="text"
                value={draft.locality}
                onChange={(e) => handleField('locality', e.target.value)}
                placeholder="e.g. Shivajinagar, Ward 14"
              />
            </label>
          </div>

          <label className="ptc-field" htmlFor="ptc-draft-notice">
            <span>Public notice / register version (optional)</span>
            <input
              id="ptc-draft-notice"
              type="text"
              value={draft.noticeRef}
              onChange={(e) => handleField('noticeRef', e.target.value)}
              placeholder="e.g. Annual Park Tree Register 2026"
            />
          </label>

          <label className="ptc-field" htmlFor="ptc-draft-summary">
            <span>Factual observation note *</span>
            <textarea
              id="ptc-draft-summary"
              rows={4}
              value={draft.observationSummary}
              onChange={(e) => handleField('observationSummary', e.target.value)}
              placeholder="Describe the tree tag, canopy change, or register mismatch factually without personal identifiers."
              aria-invalid={Boolean(errors.observationSummary)}
              aria-describedby={errors.observationSummary ? 'ptc-err-summary' : undefined}
            />
            {errors.observationSummary && (
              <span id="ptc-err-summary" className="ptc-error-text" role="alert">
                {errors.observationSummary}
              </span>
            )}
          </label>

          <div className="ptc-check-group">
            <label className="ptc-check-item">
              <input
                type="checkbox"
                checked={Boolean(draft.privacyConfirmed)}
                onChange={(e) => handleField('privacyConfirmed', e.target.checked)}
              />
              <span>
                <strong>Privacy check:</strong> I have excluded personal phone numbers, Aadhaar,
                and exact GPS coordinates of nesting sites or rare species.
              </span>
            </label>
            {errors.privacyConfirmed && (
              <span className="ptc-error-text" role="alert">
                {errors.privacyConfirmed}
              </span>
            )}

            <label className="ptc-check-item">
              <input
                type="checkbox"
                checked={Boolean(draft.usesTraditionalKnowledge)}
                onChange={(e) => handleField('usesTraditionalKnowledge', e.target.checked)}
              />
              <span>This note references traditional or community ecological knowledge.</span>
            </label>

            {draft.usesTraditionalKnowledge && (
              <label className="ptc-check-item ptc-check-item--indent">
                <input
                  type="checkbox"
                  checked={Boolean(draft.picConfirmed)}
                  onChange={(e) => handleField('picConfirmed', e.target.checked)}
                />
                <span>
                  <strong>Prior Informed Consent (PIC):</strong> Community custodians consented to
                  referencing this knowledge.
                </span>
              </label>
            )}
            {errors.picConfirmed && (
              <span className="ptc-error-text" role="alert">
                {errors.picConfirmed}
              </span>
            )}
          </div>

          <div className="ptc-btn-row">
            <button type="submit" className="ptc-btn ptc-btn--primary">
              Validate &amp; Save Local Draft
            </button>
            <button type="button" className="ptc-btn" onClick={handlePreviewOnly}>
              Preview Redacted Summary
            </button>
            <button type="button" className="ptc-btn" onClick={handleClear}>
              Clear Local Draft
            </button>
            <button
              type="button"
              className="ptc-btn"
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              Print Checklist
            </button>
          </div>
        </form>

        {feedback && (
          <p className="ptc-feedback" role="status" aria-live="polite">
            {feedback}
          </p>
        )}

        {exportPreview && (
          <div className="ptc-export-box">
            <h3 className="ptc-section-label">Redacted Local Export Preview</h3>
            <pre className="ptc-pre">{exportPreview}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function StatusAndEscalationSection({ resolution }) {
  const [report, setReport] = useState(EMPTY_REPORT);
  const [reportErrors, setReportErrors] = useState({});
  const [reportStatus, setReportStatus] = useState('');

  useEffect(() => {
    const existing = loadCorrectionReport();
    if (existing?.report) {
      setReport((prev) => ({ ...prev, ...existing.report }));
      setReportStatus(`Loaded local correction draft (${existing.savedAt || 'device storage'}).`);
    }
  }, []);

  const handleReportSubmit = (event) => {
    event.preventDefault();
    const validation = validateCorrectionReport(report);
    if (!validation.valid) {
      setReportErrors(validation.fieldErrors);
      return;
    }
    const { report: safeReport, redactedFields } = redactCorrectionReport(report);
    const saved = saveCorrectionReport(safeReport);
    setReport((prev) => ({ ...prev, ...saved.payload.report }));
    setReportErrors({});
    setReportStatus(
      `Correction note saved locally (${saved.storageMode}, unsubmitted).${
        redactedFields.length > 0
          ? ` Automatically redacted: ${redactedFields.join(', ')}.`
          : ''
      }`,
    );
  };

  const handleReportClear = () => {
    clearCorrectionReport();
    setReport(EMPTY_REPORT);
    setReportErrors({});
    setReportStatus('Cleared local correction note.');
  };

  return (
    <div className="ptc-stack">
      <section className="ptc-card" aria-labelledby="ptc-escalation-heading">
        <h2 id="ptc-escalation-heading" className="ptc-card__title">
          Safe Escalation Ladder (Non-Emergency)
        </h2>
        <p className="ptc-muted">
          Highlighted steps match your current selection ({resolution.stateProfile.label} —{' '}
          {resolution.scenario.label}). Civic Help Setu cannot file grievances or dispatch emergency
          help.
        </p>
        <ol className="ptc-escalation-list">
          {resolution.escalation.map((step) => (
            <li
              key={step.step}
              className={`ptc-escalation-item${step.isHighlighted ? ' ptc-escalation-item--active' : ''}`}
            >
              <div className="ptc-subcard__head">
                <strong>
                  Step {step.step}: {step.title}
                </strong>
                {step.isHighlighted && <span className="ptc-chip">Recommended focus</span>}
              </div>
              <p>{step.whenToUse}</p>
              <p className="ptc-muted">{step.contextDetail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ptc-card" aria-labelledby="ptc-status-decoder-heading">
        <h2 id="ptc-status-decoder-heading" className="ptc-card__title">
          Data-Quality &amp; Freshness Status Meanings
        </h2>
        <div className="ptc-grid ptc-grid--2">
          {DATA_QUALITY_STATUSES.map((status) => (
            <article key={status.id} className="ptc-subcard">
              <div className="ptc-subcard__head">
                <QualityBadge status={status.id} />
              </div>
              <p>{status.plainMeaning}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="ptc-card" aria-labelledby="ptc-correction-heading">
        <h2 id="ptc-correction-heading" className="ptc-card__title">
          Report an Outdated, Broken, or Conflicting Source (Local Draft)
        </h2>
        <p className="ptc-muted">
          Draft a factual correction note for maintainers (for example, to open a repository issue
          or PR with a verified government link). Notes stay locally on this device and are redacted
          before saving.
        </p>
        <form className="ptc-form" onSubmit={handleReportSubmit} noValidate>
          <div className="ptc-grid ptc-grid--2">
            <label className="ptc-field" htmlFor="ptc-corr-target">
              <span>Source / rule / record title *</span>
              <input
                id="ptc-corr-target"
                type="text"
                value={report.targetTitle}
                onChange={(e) => setReport((prev) => ({ ...prev, targetTitle: e.target.value }))}
                placeholder="e.g. PMC Tree Authority portal link"
                aria-invalid={Boolean(reportErrors.targetTitle)}
              />
              {reportErrors.targetTitle && (
                <span className="ptc-error-text" role="alert">
                  {reportErrors.targetTitle}
                </span>
              )}
            </label>

            <label className="ptc-field" htmlFor="ptc-corr-type">
              <span>Issue category *</span>
              <select
                id="ptc-corr-type"
                value={report.issueType}
                onChange={(e) => setReport((prev) => ({ ...prev, issueType: e.target.value }))}
              >
                <option value="outdated">Outdated date or superseded rule</option>
                <option value="broken_link">Broken or moved official URL</option>
                <option value="conflict">Conflicting information across tiers</option>
                <option value="missing">Missing authority or jurisdiction note</option>
              </select>
            </label>
          </div>

          <label className="ptc-field" htmlFor="ptc-corr-url">
            <span>Suggested official http/https URL (optional)</span>
            <input
              id="ptc-corr-url"
              type="url"
              value={report.suggestedSourceUrl}
              onChange={(e) =>
                setReport((prev) => ({ ...prev, suggestedSourceUrl: e.target.value }))
              }
              placeholder="https://..."
              aria-invalid={Boolean(reportErrors.suggestedSourceUrl)}
            />
            {reportErrors.suggestedSourceUrl && (
              <span className="ptc-error-text" role="alert">
                {reportErrors.suggestedSourceUrl}
              </span>
            )}
          </label>

          <label className="ptc-field" htmlFor="ptc-corr-summary">
            <span>Factual discrepancy summary *</span>
            <textarea
              id="ptc-corr-summary"
              rows={3}
              value={report.issueSummary}
              onChange={(e) => setReport((prev) => ({ ...prev, issueSummary: e.target.value }))}
              placeholder="Describe what changed and cite the official page date or version."
              aria-invalid={Boolean(reportErrors.issueSummary)}
            />
            {reportErrors.issueSummary && (
              <span className="ptc-error-text" role="alert">
                {reportErrors.issueSummary}
              </span>
            )}
          </label>

          <div className="ptc-btn-row">
            <button type="submit" className="ptc-btn ptc-btn--primary">
              Save Correction Draft Locally
            </button>
            <button type="button" className="ptc-btn" onClick={handleReportClear}>
              Clear Correction Draft
            </button>
          </div>
        </form>

        {reportStatus && (
          <p className="ptc-feedback" role="status" aria-live="polite">
            {reportStatus}
          </p>
        )}
      </section>

      <section className="ptc-card" aria-labelledby="ptc-glossary-heading">
        <h2 id="ptc-glossary-heading" className="ptc-card__title">
          Plain-Language Glossary
        </h2>
        <div className="ptc-grid ptc-grid--2">
          {GLOSSARY_TERMS.map((entry) => (
            <article key={entry.term} className="ptc-subcard">
              <div className="ptc-subcard__head">
                <h3 className="ptc-subcard__title">{entry.term}</h3>
                <span className="ptc-chip">{entry.category}</span>
              </div>
              <p>{entry.plain}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
