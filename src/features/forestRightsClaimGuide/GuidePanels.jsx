/**
 * @file GuidePanels.jsx
 * @description Modular, accessible tab panels for the Forest Rights Claim Status
 * and Gram Sabha Documentation Guide (#7319). Renders all dynamic text strictly as
 * React children and gates every external link through validateOfficialUrl.
 */

import { useMemo, useState } from 'react';
import {
  AUTHORITATIVE_SOURCES,
  EDITORIAL_CLAIM_STAGES,
  ESCALATION_CHANNELS,
  ILLUSTRATIVE_SCENARIOS,
  STATE_PROFILES,
  STATUTORY_FEE_NOTE,
} from './catalog.js';
import {
  buildChecklistCsv,
  buildCorrectionReportText,
  buildPlainTextSummary,
  evaluateSourceFreshness,
  getSourceById,
} from './engine.js';
import { detectSensitiveData, maskReferenceCode, sanitizeDraftNote } from './privacy.js';
import {
  CORRECTION_CATEGORIES,
  validateCorrectionDraft,
  validateOfficialUrl,
} from './schema.js';

function QualityBadge({ status, label }) {
  return (
    <span className={`frag-badge frag-badge--${status}`}>
      {label}
    </span>
  );
}

function OfficialLink({ url, label = 'Official portal' }) {
  const safeHref = validateOfficialUrl(url);
  if (!safeHref) {
    return <span className="frag-muted">Official URL unavailable — verify locally</span>;
  }
  return (
    <a
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      className="frag-link"
    >
      {label} ↗
      <span className="frag-sr-only"> (opens official government site in a new tab)</span>
    </a>
  );
}

function SourceChipList({ sourceIds = [] }) {
  const sources = sourceIds.map((id) => getSourceById(id)).filter(Boolean);
  if (sources.length === 0) return null;
  return (
    <div className="frag-source-chips">
      {sources.map((src) => {
        const freshness = evaluateSourceFreshness(src);
        return (
          <div key={src.id} className="frag-source-chip">
            <span className="frag-source-chip__title">{src.title}</span>
            <span className="frag-source-chip__meta">
              {src.jurisdiction} · Last verified: {src.lastVerifiedDate || 'Not verified'}
            </span>
            <QualityBadge status={freshness.status} label={freshness.label} />
            <OfficialLink url={src.sourceUrl} label="Verify source" />
          </div>
        );
      })}
    </div>
  );
}

function triggerTextDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
  return true;
}

export function OverviewPanel({
  route,
  selection,
  onApplyScenario,
  onGoToTab,
  recordChecklist,
  evidenceChecklist,
}) {
  return (
    <div className="frag-stack">
      <div className="frag-callout frag-callout--info">
        <h3 className="frag-card__title">Active Route: {route.activeStage.title}</h3>
        <p>{route.activeStage.plainExplanation}</p>
        <dl className="frag-dl">
          <div>
            <dt>Authority</dt>
            <dd>{route.activeStage.authority}</dd>
          </div>
          <div>
            <dt>Jurisdiction</dt>
            <dd>{route.stateProfile.name}</dd>
          </div>
          <div>
            <dt>Claim Form</dt>
            <dd>{route.formLabel}</dd>
          </div>
          <div>
            <dt>Statutory Filing Fee</dt>
            <dd>{STATUTORY_FEE_NOTE.filingFee}</dd>
          </div>
          <div>
            <dt>Expected Output</dt>
            <dd>{route.activeStage.expectedOutput}</dd>
          </div>
          <div>
            <dt>Deadline Note</dt>
            <dd>{route.activeStage.deadlineNote}</dd>
          </div>
        </dl>
        <p className="frag-next-step">
          <strong>Next step:</strong> {route.activeStage.nextStep}
        </p>
        <p className="frag-muted">{STATUTORY_FEE_NOTE.certifiedCopiesNote}</p>
        <div className="frag-btn-row">
          <button type="button" className="frag-btn frag-btn--primary" onClick={() => onGoToTab('records')}>
            Open Gram Sabha &amp; Evidence Checklist ({recordChecklist.completedCount + evidenceChecklist.completedCount}/
            {recordChecklist.totalCount + evidenceChecklist.totalCount})
          </button>
          {(selection.stage === 'rejected_sdlc' || selection.stage === 'rejected_dlc' || selection.stage === 'remanded') && (
            <button type="button" className="frag-btn" onClick={() => onGoToTab('appeals')}>
              Open Rejection &amp; Appeal Planner
            </button>
          )}
        </div>
      </div>

      {route.stateProfile.conflictWarning && (
        <div className="frag-callout frag-callout--warn" role="alert">
          <strong>Jurisdiction data-quality alert ({route.stateProfile.name}):</strong>{' '}
          {route.stateProfile.conflictWarning}
        </div>
      )}

      {route.qualityAlerts.length > 0 && (
        <section className="frag-card" aria-labelledby="frag-quality-alerts-h">
          <h3 id="frag-quality-alerts-h" className="frag-card__title">
            Transparent Data-Quality &amp; Freshness Flags
          </h3>
          <ul className="frag-list">
            {route.qualityAlerts.map((alert) => (
              <li key={alert.sourceId} className="frag-list__item">
                <QualityBadge status={alert.status} label={alert.label} />{' '}
                <strong>{alert.title}:</strong> {alert.warning}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="frag-card" aria-labelledby="frag-stages-map-h">
        <h3 id="frag-stages-map-h" className="frag-card__title">
          End-to-End Forest Rights Claim Lifecycle (FRA 2006)
        </h3>
        <ol className="frag-stage-grid">
          {EDITORIAL_CLAIM_STAGES.map((stage) => {
            const isActive = stage.id === selection.stage;
            return (
              <li
                key={stage.id}
                className={`frag-stage-item ${isActive ? 'frag-stage-item--active' : ''}`}
                aria-current={isActive ? 'step' : undefined}
              >
                <span className="frag-stage-num">{stage.order}</span>
                <div>
                  <strong>{stage.title}</strong>
                  <p className="frag-muted">{stage.authority}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="frag-card" aria-labelledby="frag-demos-h">
        <h3 id="frag-demos-h" className="frag-card__title">
          Try Illustrative Demo Scenarios (Fictional)
        </h3>
        <p className="frag-muted">
          Load a fictional example to preview how branching checklists, state warnings, and appeal estimates respond.
        </p>
        <div className="frag-btn-row">
          {ILLUSTRATIVE_SCENARIOS.map((demo) => (
            <button
              key={demo.id}
              type="button"
              className="frag-btn"
              onClick={() => onApplyScenario(demo)}
            >
              {demo.label}
            </button>
          ))}
        </div>
      </section>

      <section className="frag-card" aria-labelledby="frag-route-sources-h">
        <h3 id="frag-route-sources-h" className="frag-card__title">
          Official Sources for This Route
        </h3>
        <SourceChipList sourceIds={route.linkedSources.map((s) => s.id)} />
      </section>
    </div>
  );
}

export function RecordsChecklistPanel({
  route,
  recordChecklist,
  evidenceChecklist,
  onToggleRecord,
  onToggleEvidence,
  onNotify,
}) {
  const handleCsvExport = () => {
    const csv = buildChecklistCsv(recordChecklist, evidenceChecklist, route);
    const ok = triggerTextDownload('fra-gram-sabha-checklist.csv', csv, 'text/csv;charset=utf-8');
    onNotify(
      ok
        ? 'Formula-safe CSV checklist exported locally (no sensitive fields included).'
        : 'CSV export is unavailable in this browser environment.'
    );
  };

  return (
    <div className="frag-stack">
      <section className="frag-card" aria-labelledby="frag-gs-records-h">
        <div className="frag-card__head">
          <div>
            <h3 id="frag-gs-records-h" className="frag-card__title">
              Gram Sabha &amp; FRC Records Checklist ({recordChecklist.completedCount}/{recordChecklist.totalCount})
            </h3>
            <p className="frag-muted">
              Jurisdiction body: <strong>{route.stateProfile.gramSabhaTerm}</strong> · Quorum:{' '}
              {route.stateProfile.quorumRule}
            </p>
          </div>
          <button type="button" className="frag-btn" onClick={handleCsvExport}>
            Export CSV Checklist
          </button>
        </div>

        <div
          className="frag-progress"
          role="progressbar"
          aria-label="Gram Sabha records checklist progress"
          aria-valuenow={recordChecklist.percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="frag-progress__bar" style={{ width: `${recordChecklist.percent}%` }} />
        </div>

        <ul className="frag-checklist">
          {recordChecklist.items.map((item) => (
            <li key={item.id} className="frag-checklist__item">
              <label className="frag-check-label">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleRecord(item.id)}
                />
                <span>
                  <strong>{item.title}</strong>{' '}
                  <span className={`frag-pill ${item.required ? 'frag-pill--req' : ''}`}>
                    {item.required ? 'Core' : 'Recommended'}
                  </span>
                  <br />
                  <span className="frag-muted">{item.note}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="frag-card" aria-labelledby="frag-evidence-h">
        <h3 id="frag-evidence-h" className="frag-card__title">
          Rule 13 Evidence Preparation ({evidenceChecklist.completedCount}/{evidenceChecklist.totalCount})
        </h3>
        <div
          className={`frag-callout ${evidenceChecklist.rule13MinMet ? 'frag-callout--ok' : 'frag-callout--warn'}`}
          role="status"
        >
          {evidenceChecklist.rule13MinMet
            ? 'Minimum guideline met: you selected at least two evidence categories (Rule 13). Keep originals offline and carry copies to the Gram Sabha.'
            : 'Rule 13 guideline: aim to submit at least two independent types of evidence. Authorities cannot reject solely because one record type is missing.'}
        </div>
        <ul className="frag-checklist">
          {evidenceChecklist.items.map((item) => (
            <li key={item.id} className="frag-checklist__item">
              <label className="frag-check-label">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleEvidence(item.id)}
                />
                <span>
                  <strong>{item.title}</strong>{' '}
                  {item.required && <span className="frag-pill frag-pill--req">Recommended Core</span>}
                  <br />
                  <span className="frag-muted">{item.note}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function AppealsPanel({
  route,
  selection,
  receiptDate,
  onReceiptDateChange,
  onStageChange,
  appealWindow,
}) {
  const isRejectionStage =
    selection.stage === 'rejected_sdlc' || selection.stage === 'rejected_dlc';

  return (
    <div className="frag-stack">
      <section className="frag-card" aria-labelledby="frag-reject-guide-h">
        <h3 id="frag-reject-guide-h" className="frag-card__title">
          {route.rejectionGuide.title}
        </h3>
        <div className="frag-callout frag-callout--info">
          <strong>Statutory safeguard check:</strong> {route.rejectionGuide.safeguardCheck}
        </div>
        <ul className="frag-list">
          {route.rejectionGuide.checklist.map((step) => (
            <li key={step} className="frag-list__item">
              {step}
            </li>
          ))}
        </ul>
        <SourceChipList sourceIds={route.rejectionGuide.sourceIds} />
      </section>

      <section className="frag-card" aria-labelledby="frag-window-calc-h">
        <h3 id="frag-window-calc-h" className="frag-card__title">
          60-Day Statutory Petition Window Estimator (Sec 6(2) / 6(4))
        </h3>
        <p className="frag-muted">
          Calculates an indicative 60-day date from the day you received a written reasoned order.
          Always confirm exact filing dates and condonation rules directly with the SDLC, DLC, or DLSA.
        </p>

        {!isRejectionStage && (
          <div className="frag-btn-row">
            <button
              type="button"
              className="frag-btn"
              onClick={() => onStageChange('rejected_sdlc')}
            >
              Switch stage to Rejected at SDLC
            </button>
            <button
              type="button"
              className="frag-btn"
              onClick={() => onStageChange('rejected_dlc')}
            >
              Switch stage to Rejected at DLC
            </button>
          </div>
        )}

        <div className="frag-field-inline">
          <label htmlFor="frag-receipt-date">Date written rejection order was received</label>
          <input
            id="frag-receipt-date"
            type="date"
            value={receiptDate}
            onChange={(e) => onReceiptDateChange(e.target.value)}
            aria-invalid={Boolean(receiptDate && appealWindow && !appealWindow.ok && appealWindow.errors.receiptDate)}
            aria-describedby="frag-receipt-date-help"
          />
          <p id="frag-receipt-date-help" className="frag-muted">
            Format: YYYY-MM-DD. Kept locally in this browser only.
          </p>
        </div>

        {appealWindow && !appealWindow.ok && receiptDate && (
          <div className="frag-callout frag-callout--error" role="alert">
            {appealWindow.errors.receiptDate || appealWindow.errors.stage}
          </div>
        )}

        {appealWindow && appealWindow.ok && (
          <div
            className={`frag-callout ${
              appealWindow.status === 'elapsed' || appealWindow.status === 'urgent'
                ? 'frag-callout--warn'
                : 'frag-callout--ok'
            }`}
            role="status"
          >
            <p>
              <strong>Target forum:</strong> {appealWindow.targetAuthority}
            </p>
            <p>
              <strong>Estimated 60-day date:</strong> {appealWindow.deadlineIso}{' '}
              {appealWindow.daysRemaining !== null && (
                <span>
                  (
                  {appealWindow.daysRemaining >= 0
                    ? `${appealWindow.daysRemaining} day(s) remaining from today`
                    : `${Math.abs(appealWindow.daysRemaining)} day(s) past estimate — check delay condonation options locally`}
                  )
                </span>
              )}
            </p>
            <p className="frag-muted">{appealWindow.statutoryBasis}</p>
            <p className="frag-muted">{appealWindow.caveat}</p>
          </div>
        )}
      </section>

      <section className="frag-card" aria-labelledby="frag-escalations-h">
        <h3 id="frag-escalations-h" className="frag-card__title">
          Petition, Record Copy &amp; Legal Aid Channels
        </h3>
        <div className="frag-grid-2">
          {ESCALATION_CHANNELS.map((ch) => (
            <article key={ch.id} className="frag-subcard">
              <h4>{ch.title}</h4>
              <p>{ch.whenToUse}</p>
              <p className="frag-muted">
                <strong>Fee note:</strong> {ch.feeNote}
              </p>
              <SourceChipList sourceIds={ch.sourceIds} />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function StateDifferencesPanel({ selectedStateId, onSelectState }) {
  return (
    <div className="frag-stack">
      <section className="frag-card" aria-labelledby="frag-state-compare-h">
        <h3 id="frag-state-compare-h" className="frag-card__title">
          State Implementation Differences (Offline Reference)
        </h3>
        <p className="frag-muted">
          Core rights under FRA 2006 apply nationally, but village body terminology, online portals,
          and circular freshness vary widely by state. Unknown or unverified state details are flagged explicitly.
        </p>

        <div className="frag-table-wrap">
          <table className="frag-table">
            <thead>
              <tr>
                <th scope="col">State / Jurisdiction</th>
                <th scope="col">Local Gram Sabha Body</th>
                <th scope="col">Submission / Practice Note</th>
                <th scope="col">Data Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {STATE_PROFILES.map((profile) => {
                const primarySource = getSourceById(profile.sourceIds[0]);
                const freshness = evaluateSourceFreshness(primarySource);
                const isSelected = profile.id === selectedStateId;
                return (
                  <tr key={profile.id} className={isSelected ? 'frag-row--active' : undefined}>
                    <th scope="row">{profile.name}</th>
                    <td>{profile.gramSabhaTerm}</td>
                    <td>
                      {profile.submissionMode}
                      {profile.conflictWarning && (
                        <p className="frag-inline-warn">{profile.conflictWarning}</p>
                      )}
                    </td>
                    <td>
                      <QualityBadge status={freshness.status} label={freshness.label} />
                      <div className="frag-muted">
                        Last verified: {primarySource?.lastVerifiedDate || 'Not verified'}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="frag-btn"
                        aria-pressed={isSelected}
                        onClick={() => onSelectState(profile.id)}
                      >
                        {isSelected ? 'Selected' : 'Use route'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function SourcesRegistryPanel() {
  const [filterText, setFilterText] = useState('');
  const [tierFilter, setTierFilter] = useState('all');

  const filteredSources = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return AUTHORITATIVE_SOURCES.filter((src) => {
      if (tierFilter !== 'all' && src.authorityTier !== tierFilter) return false;
      if (!q) return true;
      return (
        src.title.toLowerCase().includes(q) ||
        src.authority.toLowerCase().includes(q) ||
        src.jurisdiction.toLowerCase().includes(q) ||
        src.dataQuality.toLowerCase().includes(q)
      );
    });
  }, [filterText, tierFilter]);

  return (
    <div className="frag-stack">
      <section className="frag-card" aria-labelledby="frag-sources-reg-h">
        <h3 id="frag-sources-reg-h" className="frag-card__title">
          Authoritative Source Registry &amp; Verification Log
        </h3>
        <div className="frag-filter-row">
          <div>
            <label htmlFor="frag-source-search">Search sources</label>
            <input
              id="frag-source-search"
              type="search"
              placeholder="e.g. Odisha, MoTA, conflicting, unavailable…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="frag-tier-filter">Authority tier</label>
            <select
              id="frag-tier-filter"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
              <option value="local_body">Local body / PESA</option>
            </select>
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <div className="frag-callout frag-callout--empty" role="status">
            <strong>No matching sources found.</strong>{' '}
            <button
              type="button"
              className="frag-btn"
              onClick={() => {
                setFilterText('');
                setTierFilter('all');
              }}
            >
              Reset source filters
            </button>
          </div>
        ) : (
          <ul className="frag-source-list">
            {filteredSources.map((src) => {
              const freshness = evaluateSourceFreshness(src);
              return (
                <li key={src.id} className="frag-source-card">
                  <div className="frag-source-card__top">
                    <strong>{src.title}</strong>
                    <QualityBadge status={freshness.status} label={freshness.label} />
                  </div>
                  <p className="frag-muted">
                    {src.authority} · Jurisdiction: {src.jurisdiction} · Version: {src.ruleVersion}
                  </p>
                  <p className="frag-muted">
                    Published: {src.publicationDate || 'Not listed'} · Effective:{' '}
                    {src.effectiveDate || 'Not listed'} · Last verified:{' '}
                    {src.lastVerifiedDate || 'Not verified'} · Review cycle: {src.reviewCycleDays} days
                  </p>
                  {src.statusNote && <p className="frag-inline-warn">{src.statusNote}</p>}
                  {src.supersededBy && (
                    <p className="frag-muted">Superseded by source ID: <code>{src.supersededBy}</code></p>
                  )}
                  <OfficialLink url={src.sourceUrl} label="Open official government portal" />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export function DraftsAndCorrectionsPanel({
  selection,
  route,
  recordChecklist,
  evidenceChecklist,
  appealWindow,
  maskedRefInput,
  onMaskedRefChange,
  personalNotes,
  onPersonalNotesChange,
  onNotify,
  copy,
}) {
  const [corrSourceId, setCorrSourceId] = useState(AUTHORITATIVE_SOURCES[0].id);
  const [corrCategory, setCorrCategory] = useState('outdated_rule');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrDescription, setCorrDescription] = useState('');
  const [corrErrors, setCorrErrors] = useState({});
  const [generatedDraft, setGeneratedDraft] = useState('');

  const noteCheck = useMemo(() => sanitizeDraftNote(personalNotes), [personalNotes]);
  const corrFindings = useMemo(() => detectSensitiveData(corrDescription), [corrDescription]);
  const maskedPreview = maskReferenceCode(maskedRefInput);

  const handleDownloadSummary = () => {
    const text = buildPlainTextSummary({
      selection,
      route,
      recordChecklist,
      evidenceChecklist,
      appealWindow,
      maskedRefInput,
      personalNotes,
    });
    const ok = triggerTextDownload('fra-claim-preparation-summary.txt', text);
    onNotify(
      ok
        ? 'Privacy-redacted summary (.txt) downloaded locally.'
        : 'Download unavailable in this browser environment.'
    );
  };

  const handleCorrectionSubmit = (event) => {
    event.preventDefault();
    const result = validateCorrectionDraft({
      sourceId: corrSourceId,
      category: corrCategory,
      suggestedUrl: corrUrl,
      description: corrDescription,
    });
    setCorrErrors(result.errors);
    if (!result.valid) {
      setGeneratedDraft('');
      onNotify('Please fix the highlighted correction form errors.');
      return;
    }
    const draftText = buildCorrectionReportText(result.cleaned);
    setGeneratedDraft(draftText);
    onNotify('Offline correction report draft generated. Nothing was uploaded automatically.');
  };

  return (
    <div className="frag-stack">
      <section className="frag-card" aria-labelledby="frag-local-summary-h">
        <h3 id="frag-local-summary-h" className="frag-card__title">
          Privacy-Safe Preparation Notes &amp; Offline Summary
        </h3>
        <div className="frag-grid-2">
          <div>
            <label htmlFor="frag-ref-input">{copy.form.refLabel}</label>
            <input
              id="frag-ref-input"
              type="text"
              maxLength={24}
              value={maskedRefInput}
              onChange={(e) => onMaskedRefChange(e.target.value)}
              placeholder="e.g. GS-2026-041"
            />
            {maskedPreview && (
              <p className="frag-muted">
                Masked display in exports: <code>{maskedPreview}</code>
              </p>
            )}
          </div>
          <div>
            <label htmlFor="frag-notes-input">{copy.form.notesLabel}</label>
            <textarea
              id="frag-notes-input"
              rows={3}
              value={personalNotes}
              onChange={(e) => onPersonalNotesChange(e.target.value)}
              placeholder="Short checklist reminders only — avoid names, IDs, GPS, or survey numbers."
            />
          </div>
        </div>

        {noteCheck.findings.length > 0 && (
          <div className="frag-callout frag-callout--warn" role="alert">
            <strong>Sensitive detail detected and auto-redacted before saving/export:</strong>{' '}
            {noteCheck.findings.map((f) => f.label).join(', ')}.
          </div>
        )}

        <div className="frag-btn-row">
          <button type="button" className="frag-btn frag-btn--primary" onClick={handleDownloadSummary}>
            Download Redacted Summary (.txt)
          </button>
        </div>
      </section>

      <section className="frag-card" aria-labelledby="frag-corr-h">
        <h3 id="frag-corr-h" className="frag-card__title">
          Report Outdated, Broken, or Conflicting Official Source (Offline Draft)
        </h3>
        <p className="frag-muted">
          Generates a plain-text draft you can review and share manually with maintainers. Nothing is sent over the network.
        </p>

        <form onSubmit={handleCorrectionSubmit} noValidate className="frag-stack">
          <div className="frag-grid-2">
            <div>
              <label htmlFor="frag-corr-source">Official source record</label>
              <select
                id="frag-corr-source"
                value={corrSourceId}
                onChange={(e) => setCorrSourceId(e.target.value)}
                aria-invalid={Boolean(corrErrors.sourceId)}
              >
                {AUTHORITATIVE_SOURCES.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
              {corrErrors.sourceId && <p className="frag-error">{corrErrors.sourceId}</p>}
            </div>

            <div>
              <label htmlFor="frag-corr-category">Issue category</label>
              <select
                id="frag-corr-category"
                value={corrCategory}
                onChange={(e) => setCorrCategory(e.target.value)}
                aria-invalid={Boolean(corrErrors.category)}
              >
                {CORRECTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
              {corrErrors.category && <p className="frag-error">{corrErrors.category}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="frag-corr-url">Optional replacement official URL (.gov.in / .nic.in HTTPS only)</label>
            <input
              id="frag-corr-url"
              type="url"
              value={corrUrl}
              onChange={(e) => setCorrUrl(e.target.value)}
              placeholder="https://forestrights.tribal.gov.in"
              aria-invalid={Boolean(corrErrors.suggestedUrl)}
              aria-describedby={corrErrors.suggestedUrl ? 'frag-corr-url-err' : undefined}
            />
            {corrErrors.suggestedUrl && (
              <p id="frag-corr-url-err" className="frag-error" role="alert">
                {corrErrors.suggestedUrl}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="frag-corr-desc">Describe what needs updating (at least 20 characters)</label>
            <textarea
              id="frag-corr-desc"
              rows={3}
              value={corrDescription}
              onChange={(e) => setCorrDescription(e.target.value)}
              aria-invalid={Boolean(corrErrors.description)}
              aria-describedby={corrErrors.description ? 'frag-corr-desc-err' : undefined}
              placeholder="Example: State portal circular link changed; new notification number published in official gazette."
            />
            {corrErrors.description && (
              <p id="frag-corr-desc-err" className="frag-error" role="alert">
                {corrErrors.description}
              </p>
            )}
            {corrFindings.length > 0 && (
              <p className="frag-inline-warn" role="alert">
                Privacy check: remove or expect redaction of {corrFindings.map((f) => f.label).join(', ')}.
              </p>
            )}
          </div>

          <div className="frag-btn-row">
            <button type="submit" className="frag-btn frag-btn--primary">
              Generate Offline Correction Draft
            </button>
          </div>
        </form>

        {generatedDraft && (
          <div className="frag-callout frag-callout--ok" role="status">
            <h4>Ready-to-Review Correction Draft (Not Uploaded)</h4>
            <pre className="frag-pre">{generatedDraft}</pre>
            <button
              type="button"
              className="frag-btn"
              onClick={() => triggerTextDownload('fra-source-correction-draft.txt', generatedDraft)}
            >
              Download Draft (.txt)
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
