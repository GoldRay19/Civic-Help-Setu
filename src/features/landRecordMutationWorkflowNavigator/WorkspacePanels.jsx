/**
 * @file WorkspacePanels.jsx
 * @description Accessible modular tab panels for the Land Record Mutation,
 * Inheritance and Appeal Workflow Navigator (#6873).
 */

import { useMemo, useState } from 'react';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  buildCorrectionReportText,
  resolveSourcesForJurisdiction,
} from './engine.js';
import {
  detectSensitiveData,
  maskReferenceId,
  sanitizeCorrectionDraft,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CORRECTION_ISSUE_TYPES,
  DISPUTE_STATUS_OPTIONS,
  DOC_READINESS_OPTIONS,
  LAND_CATEGORY_OPTIONS,
  PATHWAY_OPTIONS,
  PROCESS_STATUS_EXPLANATIONS,
  PRIVACY_NOTICE,
  STORAGE_KEY,
  VERIFICATION_STATUSES,
} from './schema.js';

function formatStatusLabel(status) {
  return String(status || 'unknown').replace(/_/g, ' ');
}

export function SourceCard({ source, onFlagIncorrect, compact = false }) {
  const safeUrl = source.url ? sanitizeOfficialUrl(source.url) : null;
  return (
    <article
      className={`lmwn-source-card lmwn-source-card--${source.verificationStatus}`}
      data-testid={`source-card-${source.id}`}
    >
      <div className="lmwn-source-card__top">
        <div className="lmwn-badges">
          <span className="lmwn-badge lmwn-badge--tier">
            {AUTHORITY_LEVEL_LABELS[source.authorityLevel] || source.authorityLevel}
          </span>
          <span className={`lmwn-badge lmwn-badge--status lmwn-badge--${source.verificationStatus}`}>
            {formatStatusLabel(source.verificationStatus)}
          </span>
          <span className={`lmwn-badge lmwn-badge--fresh lmwn-badge--fresh-${source.freshness?.state || 'unverified'}`}>
            Freshness: {formatStatusLabel(source.freshness?.state || 'unverified')}
          </span>
        </div>
        {onFlagIncorrect && (
          <button
            type="button"
            className="lmwn-btn lmwn-btn--ghost lmwn-btn--sm"
            onClick={() => onFlagIncorrect(source.id)}
          >
            Report issue
          </button>
        )}
      </div>

      <h4 className="lmwn-source-card__title">{source.title}</h4>

      <dl className={`lmwn-meta-grid ${compact ? 'lmwn-meta-grid--compact' : ''}`}>
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.authorityName}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{source.applicableGeography}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleOrNoticeVersion || 'Not specified'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {source.lastVerifiedDate || 'Unavailable (not yet verified)'}
            {typeof source.freshness?.ageDays === 'number' && source.freshness.ageDays >= 0
              ? ` (${source.freshness.ageDays}d ago)`
              : ''}
          </dd>
        </div>
        <div>
          <dt>Gazette / circular date</dt>
          <dd>{source.publicationDate || 'Not pinned — verify on official portal'}</dd>
        </div>
        <div>
          <dt>Official URL</dt>
          <dd>
            {safeUrl ? (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="lmwn-ext-link"
              >
                {safeUrl}
                <span className="lmwn-sr-only"> (opens official government site in a new tab)</span>
              </a>
            ) : (
              <span className="lmwn-muted">Not indexed locally — verify via State portal or Tehsil office</span>
            )}
          </dd>
        </div>
      </dl>

      {source.conflictOrGapNote && (
        <p className="lmwn-inline-alert" role="note">
          <strong>Important note: </strong>
          {source.conflictOrGapNote}
        </p>
      )}
      {!compact && source.notes && <p className="lmwn-source-card__notes">{source.notes}</p>}
    </article>
  );
}

export function WorkflowPanel({
  workflowInput,
  onInputChange,
  onValidate,
  validationErrors,
  workflow,
  onJumpToTab,
  onFlagSource,
}) {
  const districtPii = useMemo(
    () => detectSensitiveData(workflowInput.districtName),
    [workflowInput.districtName]
  );

  const errorList = Object.values(validationErrors || {}).filter(Boolean);

  return (
    <div className="lmwn-panel-stack">
      <section className="lmwn-card" aria-labelledby="lmwn-decision-heading">
        <div className="lmwn-card__head">
          <h2 id="lmwn-decision-heading">Guided decision points</h2>
          <p className="lmwn-muted">
            Select your State/UT and situation to adapt authorities, document checks, and escalation routes. Rules are never applied universally across States.
          </p>
        </div>

        {errorList.length > 0 && (
          <div className="lmwn-alert lmwn-alert--error" role="alert">
            <strong>Please review the following:</strong>
            <ul>
              {errorList.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="lmwn-form-grid">
          <label className="lmwn-field">
            <span>State / Union Territory *</span>
            <select
              name="stateCode"
              value={workflowInput.stateCode}
              onChange={(e) => onInputChange('stateCode', e.target.value)}
              aria-invalid={Boolean(validationErrors?.stateCode)}
            >
              {STATE_PROFILES.map((profile) => (
                <option key={profile.code} value={profile.code}>
                  {profile.name}
                </option>
              ))}
            </select>
          </label>

          <label className="lmwn-field">
            <span>District / Tehsil / Local label (optional, general only)</span>
            <input
              type="text"
              name="districtName"
              maxLength={80}
              value={workflowInput.districtName}
              onChange={(e) => onInputChange('districtName', e.target.value)}
              placeholder="e.g. Pune district or Sadar tehsil"
              aria-invalid={Boolean(validationErrors?.districtName)}
            />
            {districtPii.hasSensitiveData && (
              <span className="lmwn-field-warning" role="alert">
                Avoid personal data ({districtPii.findings.map((f) => f.label).join(', ')}). Use general geography only.
              </span>
            )}
          </label>

          <label className="lmwn-field">
            <span>Mutation / Inheritance / Dispute pathway *</span>
            <select
              name="pathway"
              value={workflowInput.pathway}
              onChange={(e) => onInputChange('pathway', e.target.value)}
            >
              {PATHWAY_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="lmwn-field">
            <span>Land / Property category *</span>
            <select
              name="landCategory"
              value={workflowInput.landCategory}
              onChange={(e) => onInputChange('landCategory', e.target.value)}
            >
              {LAND_CATEGORY_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="lmwn-field">
            <span>Objection / Dispute status *</span>
            <select
              name="disputeStatus"
              value={workflowInput.disputeStatus}
              onChange={(e) => onInputChange('disputeStatus', e.target.value)}
            >
              {DISPUTE_STATUS_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="lmwn-field">
            <span>Document readiness *</span>
            <select
              name="docReadiness"
              value={workflowInput.docReadiness}
              onChange={(e) => onInputChange('docReadiness', e.target.value)}
            >
              {DOC_READINESS_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="lmwn-field lmwn-field--wide">
            <span>Current application status (for plain-language explanation)</span>
            <select
              name="currentStatusId"
              value={workflowInput.currentStatusId}
              onChange={(e) => onInputChange('currentStatusId', e.target.value)}
            >
              {PROCESS_STATUS_EXPLANATIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="lmwn-actions">
          <button type="button" className="lmwn-btn lmwn-btn--primary" onClick={onValidate}>
            Validate &amp; update workflow summary
          </button>
          <button
            type="button"
            className="lmwn-btn lmwn-btn--secondary"
            onClick={() => onJumpToTab('documents')}
          >
            Open tailored document checklist ({workflow.documents.length})
          </button>
          <button
            type="button"
            className="lmwn-btn lmwn-btn--secondary"
            onClick={() => onJumpToTab('escalation')}
          >
            View appeal &amp; escalation ladder
          </button>
        </div>
      </section>

      <section className="lmwn-card" aria-labelledby="lmwn-profile-heading">
        <div className="lmwn-card__head">
          <h2 id="lmwn-profile-heading">
            Jurisdiction snapshot: {workflow.profile.name}
          </h2>
          <div className="lmwn-badges">
            <span className="lmwn-badge lmwn-badge--tier">
              Track: {formatStatusLabel(workflow.trackType)}
            </span>
            <span className="lmwn-badge lmwn-badge--neutral">
              Mutation ≠ legal title
            </span>
            {workflow.decisionHighlights.separateLocalBodyCheckRequired && (
              <span className="lmwn-badge lmwn-badge--warn">
                Separate local-body check required
              </span>
            )}
            {workflow.decisionHighlights.dualPortalConflictDetected && (
              <span className="lmwn-badge lmwn-badge--conflicting">
                Portal conflict / transition flagged
              </span>
            )}
            {workflow.decisionHighlights.civilCourtReferral && (
              <span className="lmwn-badge lmwn-badge--error">
                Civil court scope check
              </span>
            )}
            {workflow.decisionHighlights.isFallbackJurisdiction && (
              <span className="lmwn-badge lmwn-badge--warn">
                State rules not bundled
              </span>
            )}
          </div>
        </div>

        <dl className="lmwn-meta-grid">
          <div>
            <dt>Primary statutory framework</dt>
            <dd>{workflow.profile.statuteName}</dd>
          </div>
          <div>
            <dt>Record terminology</dt>
            <dd>{workflow.profile.recordTerms}</dd>
          </div>
          <div>
            <dt>Mutation / inheritance terms</dt>
            <dd>{workflow.profile.mutationTerms}</dd>
          </div>
          <div>
            <dt>Local-body / portal distinction</dt>
            <dd>{workflow.profile.localBodyNuance}</dd>
          </div>
        </dl>

        <div className="lmwn-status-callout">
          <h3>Current status meaning: {workflow.statusExplanation.label}</h3>
          <p>{workflow.statusExplanation.meaning}</p>
          <p>
            <strong>Safe next step: </strong>
            {workflow.statusExplanation.safeNextStep}
          </p>
        </div>
      </section>

      {workflow.transparencyAlerts.length > 0 && (
        <section className="lmwn-card" aria-labelledby="lmwn-transparency-heading">
          <h2 id="lmwn-transparency-heading">
            Data completeness, conflicts &amp; scope notices ({workflow.transparencyAlerts.length})
          </h2>
          <ul className="lmwn-alert-list">
            {workflow.transparencyAlerts.map((alert) => (
              <li
                key={alert.code}
                className={`lmwn-alert lmwn-alert--${alert.severity === 'warning' ? 'warn' : 'info'}`}
              >
                <strong>{alert.title}</strong>
                <p>{alert.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="lmwn-card" aria-labelledby="lmwn-stages-heading">
        <h2 id="lmwn-stages-heading">Official process stages</h2>
        <ol className="lmwn-stage-list">
          {workflow.processStages.map((stage) => (
            <li key={stage.id} className="lmwn-stage-item">
              <div className="lmwn-stage-item__num" aria-hidden="true">
                {stage.step}
              </div>
              <div className="lmwn-stage-item__body">
                <div className="lmwn-stage-item__header">
                  <h3>{stage.title}</h3>
                  <span className="lmwn-badge lmwn-badge--tier">
                    {AUTHORITY_LEVEL_LABELS[stage.authorityTier] || stage.authorityTier}
                  </span>
                </div>
                <p>{stage.summary}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="lmwn-card" aria-labelledby="lmwn-pou-sources-heading">
        <div className="lmwn-card__head">
          <h2 id="lmwn-pou-sources-heading">
            Official links &amp; source freshness at point of use
          </h2>
          <p className="lmwn-muted">
            Every source shows issuing authority, applicable geography, version label, last-verified date, and verification status.
          </p>
        </div>
        <div className="lmwn-source-grid">
          {workflow.pointOfUseSources.map((source) => (
            <SourceCard
              key={source.id}
              source={source}
              compact
              onFlagIncorrect={onFlagSource}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

export function SourcesPanel({
  selectedStateCode,
  referenceDate,
  reportSourceId,
  onReportSourceChange,
  onExportCsv,
  onExportJson,
  onSaveCorrectionDraft,
  correctionDrafts,
  onAnnounce,
}) {
  const [stateFilter, setStateFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [reportType, setReportType] = useState('outdated_rule_or_notice');
  const [reportUrl, setReportUrl] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportErrors, setReportErrors] = useState([]);
  const [generatedReport, setGeneratedReport] = useState('');

  const results = useMemo(
    () =>
      resolveSourcesForJurisdiction(OFFICIAL_SOURCES, {
        stateCode: stateFilter,
        level: levelFilter,
        status: statusFilter,
        query: searchQuery,
        referenceDate,
        includeCentralAndGaps: stateFilter === 'ALL' ? true : false,
      }),
    [stateFilter, levelFilter, statusFilter, searchQuery, referenceDate]
  );

  const reportPii = useMemo(
    () => detectSensitiveData(reportDescription),
    [reportDescription]
  );

  function resetFilters() {
    setStateFilter('ALL');
    setLevelFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    onAnnounce?.('Source filters reset to all jurisdictions.');
  }

  function handleSubmitReport(event) {
    event.preventDefault();
    const errors = [];
    if (!reportSourceId) errors.push('Select the official source entry to report.');
    if (reportDescription.trim().length < 10) {
      errors.push('Describe the discrepancy in at least 10 characters (without personal data).');
    }
    if (reportUrl.trim() && !sanitizeOfficialUrl(reportUrl.trim())) {
      errors.push(
        'Suggested official URL must use HTTPS on an allowlisted .gov.in or .nic.in domain (leave blank if unsure).'
      );
    }
    setReportErrors(errors);
    if (errors.length > 0) return;

    const draftInput = {
      id: `corr-${Date.now()}`,
      sourceId: reportSourceId,
      issueType: reportType,
      description: reportDescription,
      suggestedOfficialUrl: reportUrl.trim(),
      createdAt: new Date().toISOString(),
    };
    const { report, wasRedacted, redactedLabels } = sanitizeCorrectionDraft(draftInput);
    const text = buildCorrectionReportText(draftInput);
    setGeneratedReport(text);
    onSaveCorrectionDraft?.(report);
    setReportDescription('');
    setReportUrl('');
    onAnnounce?.(
      wasRedacted
        ? `Correction draft prepared locally (redacted: ${redactedLabels.join(', ')}). Not submitted to any server.`
        : 'Correction draft prepared locally. Copy it to the Incorrect Information GitHub issue template to submit.'
    );
  }

  async function handleCopyReport() {
    if (!generatedReport) return;
    try {
      await navigator.clipboard.writeText(generatedReport);
      onAnnounce?.('Redacted correction draft copied to clipboard.');
    } catch {
      onAnnounce?.('Clipboard unavailable. Select and copy the draft text manually.');
    }
  }

  return (
    <div className="lmwn-panel-stack">
      <section className="lmwn-card" aria-labelledby="lmwn-sources-heading">
        <div className="lmwn-card__head">
          <h2 id="lmwn-sources-heading">Official sources, versions &amp; freshness audit</h2>
          <p className="lmwn-muted">
            Public catalog only (reference date: {referenceDate}). Private notes and correction drafts are structurally excluded from this view and from exports.
          </p>
        </div>

        <div className="lmwn-metrics-grid" aria-label="Source verification counts">
          <div className="lmwn-metric"><span>Matching</span><strong>{results.statusCounts.total}</strong></div>
          <div className="lmwn-metric"><span>Verified</span><strong>{results.statusCounts.verified}</strong></div>
          <div className="lmwn-metric"><span>Conflicting</span><strong>{results.statusCounts.conflicting}</strong></div>
          <div className="lmwn-metric"><span>Partial</span><strong>{results.statusCounts.partial}</strong></div>
          <div className="lmwn-metric"><span>Outdated</span><strong>{results.statusCounts.outdated}</strong></div>
          <div className="lmwn-metric"><span>Unavailable</span><strong>{results.statusCounts.unavailable}</strong></div>
          <div className="lmwn-metric"><span>Out of scope</span><strong>{results.statusCounts.out_of_scope}</strong></div>
        </div>

        <div className="lmwn-form-grid lmwn-form-grid--filters">
          <label className="lmwn-field">
            <span>Jurisdiction filter</span>
            <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
              <option value="ALL">All (Central, State, District &amp; Local)</option>
              {STATE_PROFILES.filter((s) => s.code !== 'OTHER').map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </label>

          <label className="lmwn-field">
            <span>Authority tier</span>
            <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
              <option value="all">All tiers</option>
              {AUTHORITY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {AUTHORITY_LEVEL_LABELS[lvl]}
                </option>
              ))}
            </select>
          </label>

          <label className="lmwn-field">
            <span>Verification status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              {VERIFICATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {formatStatusLabel(st)}
                </option>
              ))}
            </select>
          </label>

          <label className="lmwn-field">
            <span>Search title, authority, or gap</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. e-Swathu, Dharani, Ferfar"
            />
          </label>
        </div>

        <div className="lmwn-actions">
          <button
            type="button"
            className="lmwn-btn lmwn-btn--secondary"
            onClick={() => setStateFilter(selectedStateCode === 'OTHER' ? 'ALL' : selectedStateCode)}
          >
            Filter to selected State ({selectedStateCode})
          </button>
          <button type="button" className="lmwn-btn lmwn-btn--ghost" onClick={resetFilters}>
            Reset filters
          </button>
          <button type="button" className="lmwn-btn lmwn-btn--secondary" onClick={onExportCsv}>
            Export public catalog (CSV)
          </button>
          <button type="button" className="lmwn-btn lmwn-btn--secondary" onClick={onExportJson}>
            Export public catalog (JSON)
          </button>
        </div>

        {results.sources.length === 0 ? (
          <div className="lmwn-empty" role="status">
            <h3>No official sources matched these filters</h3>
            <p>Try clearing your search term or switching back to all jurisdictions and statuses.</p>
            <button type="button" className="lmwn-btn lmwn-btn--secondary" onClick={resetFilters}>
              Clear all filters
            </button>
          </div>
        ) : (
          <div className="lmwn-source-grid">
            {results.sources.map((src) => (
              <SourceCard
                key={src.id}
                source={src}
                onFlagIncorrect={(id) => {
                  onReportSourceChange(id);
                  document.getElementById('lmwn-report-heading')?.scrollIntoView?.({ behavior: 'smooth' });
                }}
              />
            ))}
          </div>
        )}
      </section>

      <section className="lmwn-card" aria-labelledby="lmwn-report-heading">
        <h2 id="lmwn-report-heading">
          Report incorrect or outdated information (local draft only)
        </h2>
        <p className="lmwn-muted">
          Drafts stay private and non-public on your device (never sent to any server or displayed in the public catalog). Sensitive identifiers are redacted automatically.
        </p>

        <form onSubmit={handleSubmitReport} className="lmwn-form-stack" noValidate>
          <div className="lmwn-form-grid">
            <label className="lmwn-field">
              <span>Source entry</span>
              <select value={reportSourceId} onChange={(e) => onReportSourceChange(e.target.value)}>
                {OFFICIAL_SOURCES.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="lmwn-field">
              <span>Issue category</span>
              <select value={reportType} onChange={(e) => setReportType(e.target.value)}>
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="lmwn-field lmwn-field--wide">
              <span>Suggested official HTTPS URL (optional, .gov.in / .nic.in only)</span>
              <input
                type="url"
                value={reportUrl}
                onChange={(e) => setReportUrl(e.target.value)}
                placeholder="https://example.gov.in/"
              />
            </label>

            <label className="lmwn-field lmwn-field--wide">
              <span>Describe what changed or looks wrong (no personal data) *</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={reportDescription}
                onChange={(e) => setReportDescription(e.target.value)}
                placeholder="e.g. Official portal moved to a new HTTPS subdomain or circular replaced an older notice."
              />
              {reportPii.hasSensitiveData && (
                <span className="lmwn-field-warning" role="alert">
                  Sensitive data detected ({reportPii.findings.map((f) => f.label).join(', ')}) — it will be redacted automatically.
                </span>
              )}
            </label>
          </div>

          {reportErrors.length > 0 && (
            <div className="lmwn-alert lmwn-alert--error" role="alert">
              <ul>
                {reportErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="lmwn-actions">
            <button type="submit" className="lmwn-btn lmwn-btn--primary">
              Prepare redacted local draft
            </button>
          </div>
        </form>

        {generatedReport && (
          <div className="lmwn-output-box">
            <div className="lmwn-output-box__head">
              <h3>Copy-ready redacted report draft</h3>
              <button type="button" className="lmwn-btn lmwn-btn--secondary lmwn-btn--sm" onClick={handleCopyReport}>
                Copy draft
              </button>
            </div>
            <pre>{generatedReport}</pre>
          </div>
        )}

        {correctionDrafts.length > 0 && (
          <div className="lmwn-local-list">
            <h3>Your private local drafts ({correctionDrafts.length}) — not public</h3>
            <ul>
              {correctionDrafts.map((item) => (
                <li key={item.id}>
                  <strong>{item.sourceId}</strong> · {formatStatusLabel(item.issueType)} —{' '}
                  <span>{item.description}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

export function DocumentsAndStatusPanel({
  workflow,
  pathwayId,
  checkedDocIds,
  onToggleDoc,
  onResetDocs,
  onSelectStatus,
}) {
  const checkedSet = new Set(checkedDocIds);
  const completedCount = workflow.documents.filter((doc) => checkedSet.has(doc.id)).length;
  const pathwayLabel =
    PATHWAY_OPTIONS.find((p) => p.id === pathwayId)?.shortLabel || 'Selected pathway';

  return (
    <div className="lmwn-panel-stack">
      <section className="lmwn-card" aria-labelledby="lmwn-docs-heading">
        <div className="lmwn-card__head">
          <h2 id="lmwn-docs-heading">
            Document preparation checklist ({completedCount} / {workflow.documents.length} ready)
          </h2>
          <p className="lmwn-muted">
            Tailored for <strong>{workflow.profile.name}</strong> · {pathwayLabel}.
            Do NOT upload scans or type ID numbers here — keep originals offline for the official portal or counter.
          </p>
        </div>

        <fieldset className="lmwn-checklist">
          <legend className="lmwn-sr-only">Document readiness items</legend>
          {workflow.documents.map((doc) => (
            <label key={doc.id} className="lmwn-check-item">
              <input
                type="checkbox"
                checked={checkedSet.has(doc.id)}
                onChange={() => onToggleDoc(doc.id)}
              />
              <div>
                <div className="lmwn-check-item__title">
                  <strong>{doc.label}</strong>
                  <span className={`lmwn-badge lmwn-badge--req lmwn-badge--req-${doc.requirementLevel}`}>
                    {formatStatusLabel(doc.requirementLevel)}
                  </span>
                </div>
                <p>{doc.detail}</p>
                {doc.privacyNote && (
                  <p className="lmwn-privacy-hint">{doc.privacyNote}</p>
                )}
              </div>
            </label>
          ))}
        </fieldset>

        <div className="lmwn-actions">
          <button
            type="button"
            className="lmwn-btn lmwn-btn--secondary"
            onClick={onResetDocs}
            disabled={completedCount === 0}
          >
            Clear checklist selections
          </button>
        </div>
      </section>

      <section className="lmwn-card" aria-labelledby="lmwn-statuses-heading">
        <h2 id="lmwn-statuses-heading">Plain-language status explanations</h2>
        <div className="lmwn-status-grid">
          {PROCESS_STATUS_EXPLANATIONS.map((status) => {
            const isCurrent = status.id === workflow.statusExplanation.id;
            return (
              <article
                key={status.id}
                className={`lmwn-status-card ${isCurrent ? 'lmwn-status-card--active' : ''}`}
              >
                <div className="lmwn-source-card__top">
                  <h3>{status.label}</h3>
                  {status.escalateYet ? (
                    <span className="lmwn-badge lmwn-badge--warn">Escalation check</span>
                  ) : (
                    <span className="lmwn-badge lmwn-badge--neutral">Routine stage</span>
                  )}
                </div>
                <p>{status.meaning}</p>
                <p className="lmwn-status-card__next">
                  <strong>Next safe step: </strong>
                  {status.safeNextStep}
                </p>
                {!isCurrent && (
                  <button
                    type="button"
                    className="lmwn-btn lmwn-btn--ghost lmwn-btn--sm"
                    onClick={() => onSelectStatus(status.id)}
                  >
                    Mark as my current status
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function EscalationPanel({ workflow, onFlagSource }) {
  const ecourts = workflow.pointOfUseSources.find((s) => s.id === 'central-ecourts');
  const nalsa = workflow.pointOfUseSources.find((s) => s.id === 'central-nalsa');
  const cpgrams = workflow.pointOfUseSources.find((s) => s.id === 'central-cpgrams-boundary');

  return (
    <div className="lmwn-panel-stack">
      <section className="lmwn-card" aria-labelledby="lmwn-ladder-heading">
        <h2 id="lmwn-ladder-heading">
          Statutory authority &amp; appeal ladder: {workflow.profile.name}
        </h2>
        <p className="lmwn-muted">{workflow.profile.appealNote}</p>

        <ol className="lmwn-stage-list">
          {workflow.escalationLadder.map((tier, index) => (
            <li key={`${tier.level}-${tier.role}`} className="lmwn-stage-item">
              <div className="lmwn-stage-item__num" aria-hidden="true">
                {index + 1}
              </div>
              <div className="lmwn-stage-item__body">
                <div className="lmwn-stage-item__header">
                  <h3>{tier.role}</h3>
                  <span className="lmwn-badge lmwn-badge--tier">
                    {AUTHORITY_LEVEL_LABELS[tier.level] || tier.level}
                  </span>
                </div>
                <p>{tier.responsibility}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="lmwn-card" aria-labelledby="lmwn-safe-boundary-heading">
        <h2 id="lmwn-safe-boundary-heading">
          Revenue mutation court vs Civil Court vs Grievance portal
        </h2>
        <div className="lmwn-boundary-grid">
          <div className="lmwn-boundary-box">
            <h3>Revenue Appeals (Statutory Ladder)</h3>
            <p>
              Use for rejected, delayed, or objected mutation entries (e.g. SDO, SDM, DCLR, Assistant Commissioner, RDO). Avoid endlessly re-filing identical applications with the same initial officer after a formal rejection order.
            </p>
          </div>
          <div className="lmwn-boundary-box">
            <h3>Civil Courts &amp; Free Legal Aid</h3>
            <p>
              Use for substantive legal title disputes, forged deeds, disputed Wills, or declaratory injunctions that exceed fiscal mutation authority. Check eligibility for free legal aid through NALSA / District Legal Services Authority.
            </p>
          </div>
          <div className="lmwn-boundary-box">
            <h3>CPGRAMS Scope Limit</h3>
            <p>
              Land revenue is a State subject under the Constitution of India. Central grievance portals do not decide contested State mutation orders or replace statutory appellate deadlines.
            </p>
          </div>
        </div>
        <div className="lmwn-source-grid">
          {[ecourts, nalsa, cpgrams].filter(Boolean).map((src) => (
            <SourceCard key={src.id} source={src} compact onFlagIncorrect={onFlagSource} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function PrivacyPanel({
  consentToStoreLocally,
  onToggleConsent,
  privateDraft,
  onDraftChange,
  storageMessage,
  summaryText,
  onGenerateSummary,
  onCopySummary,
  onPrint,
  onClearAll,
}) {
  const [rawRefInput, setRawRefInput] = useState('');
  const draftPii = useMemo(
    () => detectSensitiveData(`${privateDraft.caseLabel}\n${privateDraft.notes}`),
    [privateDraft.caseLabel, privateDraft.notes]
  );

  function handleMaskReference(value) {
    setRawRefInput(value);
    onDraftChange('maskedReference', maskReferenceId(value));
  }

  return (
    <div className="lmwn-panel-stack">
      <section className="lmwn-card" aria-labelledby="lmwn-privacy-heading">
        <div className="lmwn-card__head">
          <h2 id="lmwn-privacy-heading">Data flow, local storage &amp; public-view isolation</h2>
          <span className="lmwn-badge lmwn-badge--neutral">
            Zero server transmission
          </span>
        </div>

        <p>{PRIVACY_NOTICE}</p>

        <ul className="lmwn-bullet-list">
          <li>
            <strong>Session memory by default:</strong> Nothing is saved to browser storage until you explicitly opt in below.
          </li>
          <li>
            <strong>Storage key (opt-in only):</strong> <code>{STORAGE_KEY}</code> in your browser’s <code>localStorage</code>. Disabling opt-in deletes it immediately.
          </li>
          <li>
            <strong>Public-view isolation:</strong> Private notes and correction drafts carry non-public flags (<code>isPublicView: false</code>) and are structurally excluded from the official source register, CSV exports, and JSON exports.
          </li>
          <li>
            <strong>Automatic minimization:</strong> Emails, UPI IDs, PAN, IFSC, OTP/PIN/passwords, Aadhaar-like 12-digit numbers, long numeric IDs, and phone numbers are redacted before save/export. Official references are masked to the last 4 characters.
          </li>
        </ul>

        <label className="lmwn-consent-box">
          <input
            type="checkbox"
            checked={consentToStoreLocally}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            <strong>Opt in to local browser storage on this device</strong>
            <small>
              Saves my workflow choices, checklist selections, and redacted notes only inside this browser. Do not enable on a shared or public computer.
            </small>
          </span>
        </label>

        {storageMessage && (
          <p className="lmwn-alert lmwn-alert--info" role="status">
            {storageMessage}
          </p>
        )}
      </section>

      <section className="lmwn-card" aria-labelledby="lmwn-notes-heading">
        <div className="lmwn-card__head">
          <h2 id="lmwn-notes-heading">Private case preparation note (non-public)</h2>
          <span className="lmwn-badge lmwn-badge--tier">
            Excluded from public views &amp; exports
          </span>
        </div>

        <div className="lmwn-form-grid">
          <label className="lmwn-field">
            <span>Personal parcel label (avoid owner names / IDs)</span>
            <input
              type="text"
              maxLength={80}
              value={privateDraft.caseLabel}
              onChange={(e) => onDraftChange('caseLabel', e.target.value)}
              placeholder="e.g. Family ancestral plot note"
            />
          </label>

          <label className="lmwn-field">
            <span>Official acknowledgement / diary ref (auto-masked)</span>
            <input
              type="text"
              maxLength={40}
              value={rawRefInput}
              onChange={(e) => handleMaskReference(e.target.value)}
              placeholder="Stored as ****1234 only"
            />
            {privateDraft.maskedReference && (
              <small className="lmwn-muted">
                Masked value stored: <strong>{privateDraft.maskedReference}</strong>
              </small>
            )}
          </label>

          <label className="lmwn-field lmwn-field--wide">
            <span>Checklist questions or hearing notes (no Aadhaar, PAN, bank, phone, OTP)</span>
            <textarea
              rows={4}
              maxLength={1500}
              value={privateDraft.notes}
              onChange={(e) => onDraftChange('notes', e.target.value)}
              placeholder="List questions to ask the Tehsil / Circle Officer or documents still to collect."
            />
            {draftPii.hasSensitiveData && (
              <span className="lmwn-field-warning" role="alert">
                Sensitive information detected ({draftPii.findings.map((f) => f.label).join(', ')}). It will be redacted automatically before saving or exporting.
              </span>
            )}
          </label>
        </div>

        <div className="lmwn-actions">
          <button type="button" className="lmwn-btn lmwn-btn--primary" onClick={onGenerateSummary}>
            Generate redacted summary
          </button>
          <button
            type="button"
            className="lmwn-btn lmwn-btn--secondary"
            onClick={onCopySummary}
            disabled={!summaryText}
          >
            Copy summary
          </button>
          <button
            type="button"
            className="lmwn-btn lmwn-btn--secondary"
            onClick={onPrint}
            disabled={!summaryText}
          >
            Print summary
          </button>
          <button
            type="button"
            className="lmwn-btn lmwn-btn--danger"
            onClick={() => {
              setRawRefInput('');
              onClearAll();
            }}
          >
            Clear all local data
          </button>
        </div>

        {summaryText && (
          <div className="lmwn-output-box">
            <div className="lmwn-output-box__head">
              <h3>Generated preparation summary</h3>
            </div>
            <pre>{summaryText}</pre>
          </div>
        )}
      </section>
    </div>
  );
}
