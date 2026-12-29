/**
 * @file WorkspacePanels.jsx
 * @description Accessible panel components for Issue #6874:
 *   1. GuidedWorkflowPanel  — multi-tier jurisdiction routing, decision points,
 *      document prep, process stages, status decoder, escalation ladder, and
 *      point-of-use official source links & freshness badges.
 *   2. SourceFreshnessPanel — filterable official source registry with issuing
 *      authority, URL, last-verified date, rule version, conflict/gap flags,
 *      and local-only incorrect-information reporting form.
 *   3. PrivateDraftPanel    — privacy-minimized local draft workspace with
 *      explicit consent toggle, real-time PII redaction preview, isolation
 *      guarantees, safe TXT/CSV/JSON exports, and one-click clear-all.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CARD_CATEGORIES,
  CORRECTION_ISSUE_KINDS,
  ESCALATION_STAGES,
  FALLBACK_OPTIONS,
  LOCAL_AREA_TYPES,
  MAX_TEXT_LENGTH,
  SCENARIO_TYPES,
} from './schema.js';
import { SUPPORTED_STATES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildPrivateDraft,
  formatDraftsAsCsv,
  formatDraftsAsText,
  getPublicSourceDirectory,
  getStateName,
} from './engine.js';
import { redactSensitiveText } from './privacy.js';

const STATUS_LABELS = {
  verified: 'Verified',
  partial: 'Partial / Caveats',
  conflicting: 'Conflicting',
  outdated: 'Outdated',
  unavailable: 'Unavailable',
  out_of_scope: 'Out of Scope',
};

const FRESHNESS_LABELS = {
  fresh: 'Fresh',
  aging: 'Aging — re-check soon',
  outdated: 'Outdated',
  unavailable: 'Date unavailable',
};

function SourceCitationInline({ source }) {
  if (!source) return null;
  return (
    <div className="pds-source-inline">
      <div className="pds-source-inline__head">
        <strong>{source.title}</strong>
        <span className={`pds-badge pds-badge--${source.verificationStatus}`}>
          {STATUS_LABELS[source.verificationStatus] || source.verificationStatus}
        </span>
        <span className={`pds-badge pds-badge--fresh-${source.freshnessState}`}>
          {FRESHNESS_LABELS[source.freshnessState] || source.freshnessState}
        </span>
      </div>
      <dl className="pds-meta-dl">
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleOrNoticeVersion}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {source.lastVerifiedDate || 'Not verified'}
            {typeof source.ageDays === 'number' ? ` (${source.ageDays}d ago)` : ''}
            {source.publicationDate ? ` · Published: ${source.publicationDate}` : ' · Gazette date not pinned'}
          </dd>
        </div>
      </dl>
      {source.conflictOrGapNote && (
        <p className="pds-gap-note" role="note">
          <strong>Gap / conflict notice:</strong> {source.conflictOrGapNote}
        </p>
      )}
      {source.limitationNotice && (
        <p className="pds-limit-note">
          <small>{source.limitationNotice}</small>
        </p>
      )}
      {source.url ? (
        <a
          className="pds-official-link"
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open official source ({new URL(source.url).hostname})
          <span className="pds-sr-only"> (opens external government site in a new tab)</span>
        </a>
      ) : (
        <span className="pds-unavailable-link">Verified HTTPS URL unavailable</span>
      )}
    </div>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function GuidedWorkflowPanel({
  plan,
  inputs,
  onInputChange,
  checkedPrepIds,
  onTogglePrep,
  onJumpToDraft,
}) {
  const [selectedStatusId, setSelectedStatusId] = useState(plan.statusExplanations[0]?.id || '');
  const activeStatus =
    plan.statusExplanations.find((s) => s.id === selectedStatusId) || plan.statusExplanations[0];

  const isBiometric =
    inputs.scenarioType === 'biometric_epos_denial' ||
    inputs.scenarioType === 'proxy_nominee_refusal';

  return (
    <div className="pds-stack">
      <section className="pds-card" aria-labelledby="pds-selector-heading">
        <h2 id="pds-selector-heading">Configure your jurisdiction &amp; situation</h2>
        <p className="pds-muted">
          Rules differ across central, state, district, and local bodies. Pick both your home and
          destination State/UT so inter-state ONORC obligations are separated cleanly.
        </p>

        <div className="pds-grid-2">
          <div className="pds-field">
            <label htmlFor="pds-home-state">Home (issuing) State / UT</label>
            <select
              id="pds-home-state"
              value={inputs.homeStateCode}
              onChange={(e) => onInputChange('homeStateCode', e.target.value)}
            >
              {SUPPORTED_STATES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-dest-state">Destination (FPS shop) State / UT</label>
            <select
              id="pds-dest-state"
              value={inputs.destinationStateCode}
              onChange={(e) => onInputChange('destinationStateCode', e.target.value)}
            >
              {SUPPORTED_STATES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-scenario">Issue / scenario type</label>
            <select
              id="pds-scenario"
              value={inputs.scenarioType}
              onChange={(e) => onInputChange('scenarioType', e.target.value)}
            >
              {SCENARIO_TYPES.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-local-area">Local area type</label>
            <select
              id="pds-local-area"
              value={inputs.localAreaType}
              onChange={(e) => onInputChange('localAreaType', e.target.value)}
            >
              {LOCAL_AREA_TYPES.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-card-category">Ration card category</label>
            <select
              id="pds-card-category"
              value={inputs.cardCategory}
              onChange={(e) => onInputChange('cardCategory', e.target.value)}
            >
              {CARD_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-stage">Current escalation stage</label>
            <select
              id="pds-stage"
              value={inputs.priorEscalationStage}
              onChange={(e) => onInputChange('priorEscalationStage', e.target.value)}
            >
              {ESCALATION_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>
          </div>

          {isBiometric && (
            <div className="pds-field pds-field--full">
              <label htmlFor="pds-fallback">Fallback authentication offered at shop</label>
              <select
                id="pds-fallback"
                value={inputs.biometricFallbackTried}
                onChange={(e) => onInputChange('biometricFallbackTried', e.target.value)}
              >
                {FALLBACK_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {plan.uncertaintyWarnings.length > 0 && (
        <section className="pds-alert-box" aria-labelledby="pds-uncertainty-heading">
          <h2 id="pds-uncertainty-heading">
            Information gaps, conflicts &amp; cautions ({plan.uncertaintyWarnings.length})
          </h2>
          <ul className="pds-list">
            {plan.uncertaintyWarnings.map((warn, idx) => (
              <li key={`${warn.title}-${idx}`} className={`pds-warn-item pds-warn-item--${warn.severity}`}>
                <strong>{warn.title}:</strong> {warn.detail}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="pds-card" aria-labelledby="pds-decision-heading">
        <h2 id="pds-decision-heading">Key decision points</h2>
        <p className="pds-muted">{plan.scenario.description}</p>
        <div className="pds-summary-pills">
          <span className="pds-pill">
            Mode: {plan.isInterState ? 'Inter-state ONORC (dual-state)' : 'Single-state'}
          </span>
          <span className="pds-pill">Home: {plan.homeStateName}</span>
          <span className="pds-pill">Shop State: {plan.destinationStateName}</span>
        </div>
        <ol className="pds-decision-list">
          {plan.decisionPoints.map((dp) => (
            <li key={dp.id} className="pds-decision-item">
              <div className="pds-decision-item__top">
                <strong>{dp.question}</strong>
                <span className="pds-pill pds-pill--accent">{dp.outcome}</span>
              </div>
              <p>{dp.answer}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pds-card" aria-labelledby="pds-authority-heading">
        <h2 id="pds-authority-heading">
          Responsible authorities (central, state, district &amp; local)
        </h2>
        <p className="pds-muted">
          Official source links, rule versions, and freshness indicators are shown directly at the
          point of use. Civic Help Setu is not one of these authorities.
        </p>
        <div className="pds-stack">
          {plan.authorityTiers.map((tier) => (
            <article key={tier.tierKey} className="pds-tier-card">
              <h3>{tier.levelLabel}</h3>
              <p>
                <strong>Authority:</strong> {tier.authority}
              </p>
              <p>{tier.role}</p>
              {tier.helplines && (
                <p>
                  <strong>Published helplines:</strong> {tier.helplines}
                </p>
              )}
              <p className="pds-variation-note">
                <strong>Jurisdiction variation:</strong> {tier.variationNote}
              </p>
              <div className="pds-source-grid">
                {tier.sources.map((src) => (
                  <SourceCitationInline key={`${tier.tierKey}-${src.id}`} source={src} />
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="pds-card" aria-labelledby="pds-checklist-heading">
        <div className="pds-section-row">
          <div>
            <h2 id="pds-checklist-heading">Privacy-minimized document preparation</h2>
            <p className="pds-muted">
              Prepare these factual details offline before opening an official government portal. Do
              not enter full Aadhaar numbers, OTPs, or full ration card numbers here.
            </p>
          </div>
          <button type="button" className="pds-btn pds-btn--secondary" onClick={onJumpToDraft}>
            Open private draft notes
          </button>
        </div>
        <ul className="pds-checklist">
          {plan.checklist.map((item) => {
            const checked = checkedPrepIds.includes(item.id);
            return (
              <li key={item.id}>
                <label className="pds-check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onTogglePrep(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="pds-card" aria-labelledby="pds-stages-heading">
        <h2 id="pds-stages-heading">Official process stages</h2>
        <ol className="pds-stages">
          {plan.processStages.map((stage) => (
            <li key={stage.step} className={`pds-stage pds-stage--${stage.status}`}>
              <div className="pds-stage__head">
                <strong>
                  Stage {stage.step}: {stage.title}
                </strong>
                <span className="pds-pill">{stage.status}</span>
              </div>
              <p>{stage.description}</p>
              <p className="pds-muted">
                <small>Handled by: {stage.handledBy}</small>
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pds-card" aria-labelledby="pds-status-heading">
        <h2 id="pds-status-heading">Status &amp; error message explanations</h2>
        <div className="pds-field">
          <label htmlFor="pds-status-select">Select a message seen on e-PoS or portal</label>
          <select
            id="pds-status-select"
            value={selectedStatusId}
            onChange={(e) => setSelectedStatusId(e.target.value)}
          >
            {plan.statusExplanations.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
        {activeStatus && (
          <div className="pds-status-detail">
            <p>
              <strong>What it usually means:</strong> {activeStatus.meaning}
            </p>
            <p>
              <strong>Safe next step:</strong> {activeStatus.safeNextStep}
            </p>
            <p className="pds-limit-note">
              <strong>Caution:</strong> {activeStatus.caution}
            </p>
          </div>
        )}
      </section>

      <section className="pds-card" aria-labelledby="pds-escalation-heading">
        <h2 id="pds-escalation-heading">Safe escalation ladder &amp; scope boundary</h2>
        <div className="pds-stack">
          {plan.escalationOptions.map((opt) => (
            <article key={opt.id} className="pds-tier-card">
              <h3>{opt.label}</h3>
              <p>
                <strong>When to use:</strong> {opt.when}
              </p>
              <p>
                <strong>Safe action:</strong> {opt.safeAction}
              </p>
              <SourceCitationInline source={opt.source} />
            </article>
          ))}
        </div>

        <div className="pds-boundary-card" role="note">
          <h3>Scope boundary: Not a commercial consumer helpline matter</h3>
          <p>{plan.boundaryNotice?.officialSummary}</p>
          <SourceCitationInline source={plan.boundaryNotice} />
        </div>
      </section>
    </div>
  );
}

export function SourceFreshnessPanel({
  referenceDate,
  copy,
  correctionDrafts,
  onSaveCorrection,
  onDeleteCorrection,
}) {
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');

  const [corrSourceId, setCorrSourceId] = useState('SRC-IN-HELPLINES');
  const [corrIssueKind, setCorrIssueKind] = useState('broken_or_moved_url');
  const [corrNote, setCorrNote] = useState('');
  const [corrErrors, setCorrErrors] = useState({});
  const [corrFeedback, setCorrFeedback] = useState('');

  const allSources = useMemo(() => getPublicSourceDirectory(referenceDate), [referenceDate]);
  const filteredSources = useMemo(
    () =>
      getPublicSourceDirectory(referenceDate, {
        stateCode: stateFilter,
        status: statusFilter,
        authorityLevel: levelFilter,
        search,
      }),
    [referenceDate, stateFilter, statusFilter, levelFilter, search],
  );

  const gapCounts = useMemo(() => {
    return allSources.reduce(
      (acc, src) => {
        if (src.verificationStatus === 'verified') acc.verified += 1;
        if (src.verificationStatus === 'conflicting') acc.conflicting += 1;
        if (src.verificationStatus === 'outdated' || src.freshnessState === 'outdated') acc.outdated += 1;
        if (src.verificationStatus === 'unavailable') acc.unavailable += 1;
        if (src.verificationStatus === 'partial') acc.partial += 1;
        return acc;
      },
      { verified: 0, partial: 0, conflicting: 0, outdated: 0, unavailable: 0 },
    );
  }, [allSources]);

  const resetFilters = () => {
    setSearch('');
    setStateFilter('ALL');
    setStatusFilter('all');
    setLevelFilter('all');
  };

  const handleCorrectionSubmit = (e) => {
    e.preventDefault();
    const res = buildCorrectionReportDraft({
      sourceId: corrSourceId,
      issueKind: corrIssueKind,
      note: corrNote,
    });
    if (!res.ok) {
      setCorrErrors(res.errors);
      setCorrFeedback('');
      return;
    }
    setCorrErrors({});
    onSaveCorrection(res.report);
    setCorrNote('');
    setCorrFeedback(
      res.hadSensitiveData
        ? `Saved locally with automatic redaction (${res.detectedTypes.join(', ')}). Not sent to any server or public view.`
        : 'Saved locally as a correction note. Not sent to any server or public view.',
    );
  };

  return (
    <div className="pds-stack">
      <section className="pds-card" aria-labelledby="pds-source-stats-heading">
        <h2 id="pds-source-stats-heading">
          Official source directory &amp; freshness audit (as of {referenceDate})
        </h2>
        <p className="pds-muted">
          Only verified public metadata appears here — private drafts and correction reports never
          appear in public views. Gazette publication dates remain unpinned where primary PDFs were
          not inspected.
        </p>
        <div className="pds-summary-pills">
          <span className="pds-pill">Verified: {gapCounts.verified}</span>
          <span className="pds-pill">Partial: {gapCounts.partial}</span>
          <span className="pds-pill pds-pill--warn">Conflicting: {gapCounts.conflicting}</span>
          <span className="pds-pill pds-pill--warn">Outdated: {gapCounts.outdated}</span>
          <span className="pds-pill">Unavailable: {gapCounts.unavailable}</span>
        </div>

        <div className="pds-grid-2 pds-filter-bar">
          <div className="pds-field">
            <label htmlFor="pds-src-search">Search sources</label>
            <input
              id="pds-src-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. Maharashtra, ONORC, DGRO, Smart PDS"
            />
          </div>
          <div className="pds-field">
            <label htmlFor="pds-src-state">Geography / State</label>
            <select
              id="pds-src-state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="ALL">All States &amp; Central</option>
              {SUPPORTED_STATES.filter((st) => st.code !== 'OTHER').map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>
          <div className="pds-field">
            <label htmlFor="pds-src-status">Verification / freshness status</label>
            <select
              id="pds-src-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="needs_caution">Needs caution (partial / conflicting / outdated / unavailable)</option>
              <option value="verified">Verified</option>
              <option value="partial">Partial</option>
              <option value="conflicting">Conflicting</option>
              <option value="outdated">Outdated</option>
              <option value="unavailable">Unavailable</option>
              <option value="out_of_scope">Out of scope (boundary)</option>
            </select>
          </div>
          <div className="pds-field">
            <label htmlFor="pds-src-level">Authority level</label>
            <select
              id="pds-src-level"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="all">All authority levels</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
              <option value="district">District / Appellate</option>
              <option value="local_body">Local Body / Vigilance</option>
              <option value="fps_counter">FPS Counter</option>
              <option value="boundary">Scope Boundary</option>
            </select>
          </div>
        </div>
      </section>

      {filteredSources.length === 0 ? (
        <EmptyState
          title={copy.emptyTitle}
          message={copy.emptyMessage}
          actionLabel={copy.emptyAction}
          onAction={resetFilters}
        />
      ) : (
        <div className="pds-source-grid">
          {filteredSources.map((src) => (
            <SourceCitationInline key={src.id} source={src} />
          ))}
        </div>
      )}

      <section className="pds-card" aria-labelledby="pds-report-heading">
        <h2 id="pds-report-heading">Report incorrect or outdated information (local draft)</h2>
        <p className="pds-muted">
          This form creates a redacted local-only correction note you can copy into a GitHub issue
          or maintainer review request. Nothing is transmitted silently or exposed publicly.
        </p>

        <form onSubmit={handleCorrectionSubmit} noValidate className="pds-form">
          <div className="pds-grid-2">
            <div className="pds-field">
              <label htmlFor="pds-corr-source">Source record</label>
              <select
                id="pds-corr-source"
                value={corrSourceId}
                onChange={(e) => setCorrSourceId(e.target.value)}
                aria-invalid={Boolean(corrErrors.sourceId)}
                aria-describedby={corrErrors.sourceId ? 'pds-corr-source-err' : undefined}
              >
                {allSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.id} — {src.title}
                  </option>
                ))}
              </select>
              {corrErrors.sourceId && (
                <p id="pds-corr-source-err" className="pds-error-text" role="alert">
                  {corrErrors.sourceId}
                </p>
              )}
            </div>

            <div className="pds-field">
              <label htmlFor="pds-corr-kind">Issue category</label>
              <select
                id="pds-corr-kind"
                value={corrIssueKind}
                onChange={(e) => setCorrIssueKind(e.target.value)}
              >
                {CORRECTION_ISSUE_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-corr-note">
              What looks incorrect or outdated? (no personal IDs, max {MAX_TEXT_LENGTH} chars)
            </label>
            <textarea
              id="pds-corr-note"
              rows={3}
              maxLength={MAX_TEXT_LENGTH}
              value={corrNote}
              onChange={(e) => setCorrNote(e.target.value)}
              aria-invalid={Boolean(corrErrors.note)}
              aria-describedby={corrErrors.note ? 'pds-corr-note-err' : undefined}
              placeholder="Example: State portal redirected to a newer .gov.in circular dated ..."
            />
            {corrErrors.note && (
              <p id="pds-corr-note-err" className="pds-error-text" role="alert">
                {corrErrors.note}
              </p>
            )}
          </div>

          <button type="submit" className="pds-btn pds-btn--primary">
            Save local correction draft
          </button>
          {corrFeedback && (
            <p className="pds-success-text" role="status" aria-live="polite">
              {corrFeedback}
            </p>
          )}
        </form>

        {correctionDrafts.length > 0 && (
          <div className="pds-saved-list">
            <h3>Saved local correction drafts ({correctionDrafts.length})</h3>
            <ul>
              {correctionDrafts.map((item) => (
                <li key={item.id} className="pds-saved-item">
                  <div>
                    <strong>{item.sourceId}</strong> ({item.issueKind}) —{' '}
                    <span className="pds-pill">Local only · Not submitted</span>
                    <p>{item.note}</p>
                  </div>
                  <button
                    type="button"
                    className="pds-btn pds-btn--ghost"
                    onClick={() => onDeleteCorrection(item.id)}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

export function PrivateDraftPanel({
  copy,
  inputs,
  consentToStoreLocally,
  storageMode,
  drafts,
  onToggleConsent,
  onSaveDraft,
  onDeleteDraft,
  onClearAll,
}) {
  const [title, setTitle] = useState('');
  const [incidentDate, setIncidentDate] = useState('');
  const [maskedRef, setMaskedRef] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  const liveRedaction = useMemo(
    () => redactSensitiveText(`${title}\n${summary}`, MAX_TEXT_LENGTH * 2),
    [title, summary],
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = buildPrivateDraft({
      title,
      incidentDate,
      homeStateCode: inputs.homeStateCode,
      destinationStateCode: inputs.destinationStateCode,
      scenarioType: inputs.scenarioType,
      maskedRef,
      summary,
    });
    if (!res.ok) {
      setErrors(res.errors);
      setFeedback('');
      return;
    }
    setErrors({});
    onSaveDraft(res.draft);
    setTitle('');
    setIncidentDate('');
    setMaskedRef('');
    setSummary('');
    setFeedback(
      res.hadSensitiveData
        ? `Private draft saved locally with sensitive data redacted (${res.detectedTypes.join(', ')}). Never sent to servers or public views.`
        : 'Private draft saved locally. Never sent to servers or public views.',
    );
  };

  return (
    <div className="pds-stack">
      <section className="pds-card" aria-labelledby="pds-storage-heading">
        <h2 id="pds-storage-heading">{copy.storageBannerTitle}</h2>
        <p>{copy.storageBannerBody}</p>

        <div className="pds-consent-box">
          <label className="pds-check-label">
            <input
              type="checkbox"
              checked={consentToStoreLocally}
              onChange={(e) => onToggleConsent(e.target.checked)}
            />
            <span>
              <strong>Opt in:</strong> Allow saving my redacted checklist &amp; drafts in this
              browser’s <code>localStorage</code> (never uploaded or made public).
            </span>
          </label>
          <p className="pds-muted">
            Current storage mode: <strong>{storageMode}</strong> · Public visibility:{' '}
            <strong>Blocked (always private)</strong>
          </p>
        </div>
      </section>

      <section className="pds-card" aria-labelledby="pds-draft-form-heading">
        <h2 id="pds-draft-form-heading">Add a privacy-minimized preparation note</h2>
        <p className="pds-muted">
          Linked context: {getStateName(inputs.homeStateCode)} →{' '}
          {getStateName(inputs.destinationStateCode)} · Do not paste OTPs, passwords, full Aadhaar,
          PAN, bank accounts, UPI IDs, phone numbers, emails, or full ration card numbers.
        </p>

        {liveRedaction.hadSensitiveData && (
          <div className="pds-gap-note" role="alert">
            <strong>Sensitive pattern detected:</strong> {liveRedaction.detectedTypes.join(', ')}.
            These values will be automatically redacted before saving or exporting.
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="pds-form">
          <div className="pds-grid-2">
            <div className="pds-field">
              <label htmlFor="pds-draft-title">Short note title</label>
              <input
                id="pds-draft-title"
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? 'pds-draft-title-err' : undefined}
                placeholder="e.g. Portability error at destination FPS"
              />
              {errors.title && (
                <p id="pds-draft-title-err" className="pds-error-text" role="alert">
                  {errors.title}
                </p>
              )}
            </div>

            <div className="pds-field">
              <label htmlFor="pds-draft-date">Visit / incident date (optional, YYYY-MM-DD)</label>
              <input
                id="pds-draft-date"
                type="text"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                aria-invalid={Boolean(errors.incidentDate)}
                aria-describedby={errors.incidentDate ? 'pds-draft-date-err' : undefined}
                placeholder="2026-12-29"
              />
              {errors.incidentDate && (
                <p id="pds-draft-date-err" className="pds-error-text" role="alert">
                  {errors.incidentDate}
                </p>
              )}
            </div>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-draft-ref">
              Official acknowledgement reference (optional — automatically masked to last 4 chars)
            </label>
            <input
              id="pds-draft-ref"
              type="text"
              value={maskedRef}
              onChange={(e) => setMaskedRef(e.target.value)}
              placeholder="Will be stored only as ****1234"
            />
          </div>

          <div className="pds-field">
            <label htmlFor="pds-draft-summary">
              Factual summary (max {MAX_TEXT_LENGTH} chars, redacted on save)
            </label>
            <textarea
              id="pds-draft-summary"
              rows={4}
              maxLength={MAX_TEXT_LENGTH}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              aria-invalid={Boolean(errors.summary)}
              aria-describedby={errors.summary ? 'pds-draft-summary-err' : undefined}
              placeholder="Describe error message shown, whether fallback was offered, and what officer/portal to check next..."
            />
            {errors.summary && (
              <p id="pds-draft-summary-err" className="pds-error-text" role="alert">
                {errors.summary}
              </p>
            )}
          </div>

          <div className="pds-action-row">
            <button type="submit" className="pds-btn pds-btn--primary">
              Save private draft
            </button>
            <button type="button" className="pds-btn pds-btn--danger" onClick={onClearAll}>
              {copy.clearAllLabel}
            </button>
          </div>
          {feedback && (
            <p className="pds-success-text" role="status" aria-live="polite">
              {feedback}
            </p>
          )}
        </form>
      </section>

      <section className="pds-card" aria-labelledby="pds-saved-drafts-heading">
        <div className="pds-section-row">
          <h2 id="pds-saved-drafts-heading">Your private local drafts ({drafts.length})</h2>
          <div className="pds-action-row">
            <button
              type="button"
              className="pds-btn pds-btn--secondary"
              disabled={drafts.length === 0}
              onClick={() =>
                triggerDownload(
                  'pds-private-notes.txt',
                  formatDraftsAsText(drafts),
                  'text/plain;charset=utf-8',
                )
              }
            >
              Export TXT
            </button>
            <button
              type="button"
              className="pds-btn pds-btn--secondary"
              disabled={drafts.length === 0}
              onClick={() =>
                triggerDownload(
                  'pds-private-notes.csv',
                  formatDraftsAsCsv(drafts),
                  'text/csv;charset=utf-8',
                )
              }
            >
              Export CSV
            </button>
            <button
              type="button"
              className="pds-btn pds-btn--secondary"
              disabled={drafts.length === 0}
              onClick={() =>
                triggerDownload(
                  'pds-private-notes.json',
                  JSON.stringify(
                    {
                      notice:
                        'Private local preparation notes only. Not a government submission or approval.',
                      drafts,
                    },
                    null,
                    2,
                  ),
                  'application/json;charset=utf-8',
                )
              }
            >
              Export JSON
            </button>
          </div>
        </div>

        {drafts.length === 0 ? (
          <EmptyState
            title="No private drafts saved"
            message="Use the form above to record a privacy-minimized summary for your own reference. Drafts never appear in public views."
            compact
          />
        ) : (
          <ul className="pds-saved-list">
            {drafts.map((d) => (
              <li key={d.id} className="pds-saved-item">
                <div>
                  <div className="pds-decision-item__top">
                    <strong>{d.title}</strong>
                    <span className="pds-pill">Private · Not submitted</span>
                  </div>
                  <p className="pds-muted">
                    <small>
                      {getStateName(d.homeStateCode)} → {getStateName(d.destinationStateCode)} ·{' '}
                      {d.incidentDate || 'No date'} · Ref: {d.maskedRef}
                    </small>
                  </p>
                  <p>{d.summary}</p>
                  {d.hadSensitiveDataRedacted && (
                    <p className="pds-limit-note">
                      <small>Sensitive patterns were automatically redacted on save.</small>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="pds-btn pds-btn--ghost"
                  onClick={() => onDeleteDraft(d.id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
