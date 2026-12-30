/**
 * @file WorkflowPanels.jsx
 * @description Accessible, modular step panels for Issue #6908
 * (Integrated Government Scheme Convergence and Eligibility Pathway Planner).
 *
 * Security & privacy invariants:
 * - Zero dangerouslySetInnerHTML / innerHTML / document.write.
 * - All external links pass through `safeOfficialUrl` and use `rel="noopener noreferrer"`.
 * - User free text stays in memory only, triggers live PII warnings, and is redacted
 *   before preview/copy/export (`isPublicView: false`, `officialSubmission: false`).
 */

import { useMemo, useState } from 'react';
import {
  APPLICANT_PROFILES,
  CORRECTION_CATEGORIES,
  LOCAL_BODY_TYPES,
  MAX_TEXT_LENGTH,
  SITUATION_MODES,
  STATE_OPTIONS,
  VERIFICATION_STATUSES,
  validateCorrectionDraft,
} from './schema.js';
import {
  buildCorrectionReportDraft,
  buildPrivatePreparationPacket,
  detectSensitivePatterns,
  safeOfficialUrl,
} from './privacy.js';
import { exportPublicSourcesCsv, getStateSource } from './pathwayEngine.js';
import { SCHEME_CATALOG } from './sources.js';

const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh',
  aging: 'Aging',
  outdated: 'Outdated',
  unknown: 'Unknown',
});

const VERIFICATION_LABELS = Object.freeze({
  verified: 'Verified URL',
  partial: 'Partial coverage',
  conflicting: 'Conflicting / varies',
  outdated: 'Superseded / outdated',
  unavailable: 'URL unavailable',
  out_of_scope: 'Frontline only',
});

const CONVERGENCE_LABELS = Object.freeze({
  COMPLEMENTARY: 'Complementary',
  CONDITIONAL: 'Conditional / top-up',
  RESTRICTED: 'Restricted (non-duplication)',
  CONFLICTING: 'Conflicting rules',
  UNKNOWN: 'Unknown (silence ≠ exclusion)',
});

function formatVerificationLabel(status) {
  return VERIFICATION_LABELS[status] || status || 'Unverified';
}

export function SourceMetaStrip({
  source,
  freshness,
  ruleVersionOverride,
  geographyOverride,
  authorityOverride,
  lastVerifiedOverride,
  onReportSource,
}) {
  const safeHref = source?.safeUrl || (source?.sourceUrl ? safeOfficialUrl(source.sourceUrl) : '');
  const issuingAuthority = authorityOverride || source?.issuingAuthority || 'Confirm issuing department';
  const geography = geographyOverride || source?.applicableGeography || 'Jurisdiction varies';
  const version = ruleVersionOverride || source?.ruleOrNoticeVersion || 'Version unspecified';
  const lastVerified = lastVerifiedOverride || source?.lastVerifiedDate || 'Unrecorded';
  const freshState = freshness?.status || 'unknown';
  const freshText = freshness?.label || FRESHNESS_LABELS[freshState] || 'Unknown';
  const verStatus = source?.verificationStatus || 'partial';

  return (
    <div className="scp-source-strip" data-testid="source-meta-strip">
      <div className="scp-badges">
        <span className={`scp-badge scp-badge--${verStatus}`}>
          {formatVerificationLabel(verStatus)}
        </span>
        <span className={`scp-badge scp-badge--${freshState}`}>
          Freshness: {freshText}
        </span>
      </div>
      <div className="scp-source-meta">
        <span>
          <strong>Authority:</strong> {issuingAuthority}
        </span>
        <span>
          <strong>Geography:</strong> {geography}
        </span>
        <span>
          <strong>Rule/Notice:</strong> {version}
        </span>
        <span>
          <strong>Last verified:</strong> {lastVerified}
        </span>
        {source?.publicationDate === null && (
          <span>
            <strong>Primary notice date:</strong> Not pinned
          </span>
        )}
      </div>
      {source?.conflictOrGapNote && (
        <p style={{ margin: '0.15rem 0' }}>{source.conflictOrGapNote}</p>
      )}
      <div className="scp-source-meta">
        {safeHref ? (
          <a
            className="scp-link"
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            Official source ({new URL(safeHref).hostname})
          </a>
        ) : (
          <span className="scp-muted">
            Official HTTPS URL unavailable / unconfirmed — verify via India.gov.in or local office.
          </span>
        )}
        {typeof onReportSource === 'function' && source?.id && (
          <button
            type="button"
            className="scp-btn scp-btn--subtle"
            onClick={() => onReportSource(source)}
          >
            Report incorrect info
          </button>
        )}
      </div>
    </div>
  );
}

export function SetupDecisionPanel({
  input,
  validation,
  pathway,
  onChangeInput,
  onToggleScheme,
  onSelectRecommended,
  onClearSchemes,
  onReportSource,
}) {
  const recommendedIds = useMemo(() => {
    if (input.applicantProfile === 'unsure') {
      return ['pmjay', 'state-health-topup', 'nfsa-pds'];
    }
    return SCHEME_CATALOG.filter((s) => s.profiles.includes(input.applicantProfile)).map(
      (s) => s.id
    );
  }, [input.applicantProfile]);

  return (
    <div>
      <h2>1. Jurisdiction &amp; Decision Points</h2>
      <p className="scp-muted">
        Choose general non-identifying context only. Do not enter your name, Aadhaar, PAN, phone,
        bank account, or exact income. Every option runs locally in your browser.
      </p>

      {!validation.valid && (
        <div className="scp-banner scp-banner--danger" role="alert">
          <strong>Fix the following selections to continue accurately:</strong>
          <ul className="scp-list">
            {Object.values(validation.errors).map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {validation.warnings.length > 0 && (
        <div className="scp-banner scp-banner--warning" role="status">
          <strong>Incomplete / general guidance notice</strong>
          <ul className="scp-list">
            {validation.warnings.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="scp-grid scp-grid--narrow">
        <div className="scp-field">
          <label htmlFor="scp-state">State / Union Territory *</label>
          <select
            id="scp-state"
            className="scp-select"
            value={input.stateCode}
            aria-invalid={Boolean(validation.errors.stateCode)}
            aria-describedby={validation.errors.stateCode ? 'scp-state-err' : undefined}
            onChange={(e) => onChangeInput({ stateCode: e.target.value })}
          >
            {STATE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
          {validation.errors.stateCode && (
            <p id="scp-state-err" className="scp-field-error">
              {validation.errors.stateCode}
            </p>
          )}
        </div>

        <div className="scp-field">
          <label htmlFor="scp-local-body">Local-body area type *</label>
          <select
            id="scp-local-body"
            className="scp-select"
            value={input.localBodyType}
            aria-invalid={Boolean(validation.errors.localBodyType)}
            aria-describedby={validation.errors.localBodyType ? 'scp-local-err' : undefined}
            onChange={(e) => onChangeInput({ localBodyType: e.target.value })}
          >
            {LOCAL_BODY_TYPES.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          {validation.errors.localBodyType && (
            <p id="scp-local-err" className="scp-field-error">
              {validation.errors.localBodyType}
            </p>
          )}
        </div>

        <div className="scp-field">
          <label htmlFor="scp-profile">General household context (optional)</label>
          <select
            id="scp-profile"
            className="scp-select"
            value={input.applicantProfile}
            onChange={(e) => onChangeInput({ applicantProfile: e.target.value })}
          >
            {APPLICANT_PROFILES.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="scp-field">
          <label htmlFor="scp-situation">Current situation *</label>
          <select
            id="scp-situation"
            className="scp-select"
            value={input.situationMode}
            onChange={(e) => onChangeInput({ situationMode: e.target.value })}
          >
            {SITUATION_MODES.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="scp-fieldset">
        <legend>Additional transparency flags</legend>
        <label className="scp-checkbox-inline">
          <input
            type="checkbox"
            checked={Boolean(input.hasConflictNotice)}
            onChange={(e) => onChangeInput({ hasConflictNotice: e.target.checked })}
          />
          <span>I received conflicting instructions from two offices or circulars.</span>
        </label>
        <label className="scp-checkbox-inline">
          <input
            type="checkbox"
            checked={Boolean(input.isOfflineVerifiedPending)}
            onChange={(e) => onChangeInput({ isOfflineVerifiedPending: e.target.checked })}
          />
          <span>Offline / in-person verification is pending (portal not yet updated).</span>
        </label>
      </fieldset>

      <fieldset className="scp-fieldset">
        <legend>
          Select schemes to plan &amp; compare convergence ({input.selectedSchemeIds.length} selected)
        </legend>
        <p className="scp-muted" style={{ marginTop: 0 }}>
          Selecting 2 or more schemes runs pairwise overlap and non-duplication checks. Silence in
          published rules is always reported as <strong>Unknown</strong>, never as excluded.
        </p>
        <div className="scp-btn-row" style={{ marginTop: '0.4rem', marginBottom: '0.6rem' }}>
          <button
            type="button"
            className="scp-btn scp-btn--subtle"
            onClick={() => onSelectRecommended(recommendedIds)}
          >
            Select schemes matching context ({recommendedIds.length})
          </button>
          <button
            type="button"
            className="scp-btn scp-btn--subtle"
            onClick={onClearSchemes}
          >
            Clear scheme selection
          </button>
        </div>
        <div className="scp-grid">
          {SCHEME_CATALOG.map((scheme) => {
            const checked = input.selectedSchemeIds.includes(scheme.id);
            const enriched = pathway.selectedSchemes.find((s) => s.id === scheme.id);
            const dynamicStateId =
              scheme.level === 'STATE' && scheme.sourceId?.startsWith('state-')
                ? getStateSource(input.stateCode)?.id
                : scheme.sourceId;
            const source =
              enriched?.source ||
              pathway.allSources.find((s) => s.id === dynamicStateId) ||
              pathway.allSources.find((s) => s.id === scheme.sourceId);
            const freshness = enriched?.freshness || source?.freshness;
            const hasStateConflict = scheme.stateConflictCodes.includes(input.stateCode);

            return (
              <div
                key={scheme.id}
                className={`scp-card ${checked ? 'scp-card--selected' : ''} ${
                  hasStateConflict ? 'scp-card--conflict' : ''
                }`}
              >
                <label className="scp-doc-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleScheme(scheme.id)}
                  />
                  <span>
                    <strong className="scp-card-title">{scheme.name}</strong>
                    <span className="scp-badges" style={{ marginTop: '0.25rem' }}>
                      <span className="scp-badge">{scheme.level}</span>
                      <span className="scp-badge">{scheme.benefitType.replaceAll('_', ' ')}</span>
                      {hasStateConflict && (
                        <span className="scp-badge scp-badge--conflicting">
                          State variation flagged
                        </span>
                      )}
                    </span>
                  </span>
                </label>
                <p className="scp-muted" style={{ margin: '0.25rem 0 0', fontSize: '0.86rem' }}>
                  {scheme.eligibilityCue}
                </p>
                {enriched?.localScopeMismatch && (
                  <p className="scp-field-error" style={{ margin: 0 }}>
                    {enriched.localScopeMismatch}
                  </p>
                )}
                <SourceMetaStrip
                  source={source}
                  freshness={freshness}
                  authorityOverride={scheme.issuingAuthority}
                  geographyOverride={scheme.applicableGeography}
                  ruleVersionOverride={scheme.ruleOrNoticeVersion}
                  lastVerifiedOverride={scheme.lastVerifiedDate}
                  onReportSource={onReportSource}
                />
              </div>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

export function AuthorityRoutingPanel({ pathway, onReportSource }) {
  return (
    <div>
      <h2>2. Four-Tier Public Authority Routing</h2>
      <p className="scp-muted">
        Showing jurisdiction responsibilities for <strong>{pathway.stateLabel}</strong> and{' '}
        <strong>{pathway.localBodyLabel}</strong>. Frontline local bodies verify records and issue
        receipts; they cannot override Central or State statutory eligibility rules.
      </p>

      {pathway.alerts.length > 0 && (
        <div className="scp-banner scp-banner--warning" role="status">
          <strong>Jurisdiction &amp; coverage notices</strong>
          <ul className="scp-list">
            {pathway.alerts.map((alert) => (
              <li key={alert.title}>
                <strong>{alert.title}:</strong> {alert.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      {pathway.authorityMatrix.map((group) => (
        <section key={group.tier} aria-labelledby={`scp-tier-${group.tier}`} style={{ marginTop: '1.1rem' }}>
          <h3 id={`scp-tier-${group.tier}`}>{group.heading}</h3>
          <p className="scp-muted" style={{ marginTop: 0 }}>
            {group.summary}
          </p>
          <div className="scp-grid">
            {group.entries.map((entry) => (
              <article
                key={entry.id}
                className={`scp-card ${
                  entry.verificationStatus === 'conflicting'
                    ? 'scp-card--conflict'
                    : entry.verificationStatus === 'unavailable'
                      ? 'scp-card--unknown'
                      : ''
                }`}
              >
                <div className="scp-card-head">
                  <p className="scp-card-title">{entry.title}</p>
                  <span className="scp-badge">{entry.tierRole}</span>
                </div>
                <SourceMetaStrip
                  source={entry}
                  freshness={entry.freshness}
                  onReportSource={onReportSource}
                />
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function ConvergencePathwayPanel({ pathway, onGoToStep, onReportSource }) {
  const counts = useMemo(() => {
    const map = { COMPLEMENTARY: 0, CONDITIONAL: 0, RESTRICTED: 0, CONFLICTING: 0, UNKNOWN: 0 };
    pathway.convergencePairs.forEach((p) => {
      if (Object.hasOwn(map, p.status)) map[p.status] += 1;
    });
    return map;
  }, [pathway.convergencePairs]);

  return (
    <div>
      <h2>3. Convergence Matrix, Sequencing &amp; Official Stages</h2>
      <p className="scp-muted">
        Evaluates overlapping scheme pairs by canonical ID and state rules.{' '}
        <strong>Silence in published rules is treated as UNKNOWN — never as exclusion.</strong>
      </p>

      <div className="scp-summary-stats">
        <div className="scp-stat">
          <span className="scp-stat-val">{pathway.selectedSchemes.length}</span>
          <span className="scp-stat-lbl">Selected schemes</span>
        </div>
        <div className="scp-stat">
          <span className="scp-stat-val">{pathway.convergencePairs.length}</span>
          <span className="scp-stat-lbl">Pairs evaluated</span>
        </div>
        <div className="scp-stat">
          <span className="scp-stat-val">{counts.RESTRICTED}</span>
          <span className="scp-stat-lbl">Restricted pairs</span>
        </div>
        <div className="scp-stat">
          <span className="scp-stat-val">{counts.CONFLICTING}</span>
          <span className="scp-stat-lbl">Conflicting pairs</span>
        </div>
        <div className="scp-stat">
          <span className="scp-stat-val">{counts.UNKNOWN}</span>
          <span className="scp-stat-lbl">Unknown (verify)</span>
        </div>
      </div>

      <h3>Pairwise convergence findings</h3>
      {pathway.convergencePairs.length === 0 ? (
        <div className="scp-empty" data-testid="convergence-empty-state">
          <p>
            Select at least <strong>2 schemes</strong> in Step 1 to run convergence,
            non-duplication, and state-conflict checks.
          </p>
          <button
            type="button"
            className="scp-btn scp-btn--primary"
            onClick={() => onGoToStep('setup')}
          >
            Choose schemes in Step 1
          </button>
        </div>
      ) : (
        <div className="scp-grid">
          {pathway.convergencePairs.map((pair) => {
            const cls =
              pair.status === 'RESTRICTED'
                ? 'scp-card--restricted'
                : pair.status === 'CONFLICTING'
                  ? 'scp-card--conflict'
                  : pair.status === 'CONDITIONAL'
                    ? 'scp-card--conditional'
                    : pair.status === 'COMPLEMENTARY'
                      ? 'scp-card--complementary'
                      : 'scp-card--unknown';

            return (
              <article key={pair.pairKey} className={`scp-card ${cls}`}>
                <div className="scp-card-head">
                  <p className="scp-card-title">
                    {pair.schemeAName} + {pair.schemeBName}
                  </p>
                  <span className={`scp-badge scp-badge--${pair.status.toLowerCase()}`}>
                    {CONVERGENCE_LABELS[pair.status] || pair.status}
                  </span>
                </div>
                <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>{pair.summary}</p>
                {pair.clauseExcerpt && (
                  <p className="scp-muted" style={{ margin: 0, fontSize: '0.84rem' }}>
                    <em>Rule context:</em> {pair.clauseExcerpt}
                  </p>
                )}
                <SourceMetaStrip
                  source={pair.source}
                  freshness={pair.freshness}
                  authorityOverride={pair.issuingAuthority}
                  geographyOverride={pair.applicableGeography}
                  ruleVersionOverride={pair.ruleOrNoticeVersion}
                  lastVerifiedOverride={pair.lastVerifiedDate}
                  onReportSource={onReportSource}
                />
              </article>
            );
          })}
        </div>
      )}

      <h3>Recommended application sequence</h3>
      {pathway.applicationSequence.length === 0 ? (
        <p className="scp-muted">No schemes selected yet — sequence appears once schemes are chosen.</p>
      ) : (
        <ol className="scp-stage-list">
          {pathway.applicationSequence.map((item) => (
            <li key={item.id} className="scp-stage-item">
              <div className="scp-stage-num" aria-hidden="true">
                {item.sequenceOrder}
              </div>
              <div>
                <p className="scp-card-title">
                  {item.name} <span className="scp-badge">{item.level}</span>
                </p>
                <p className="scp-muted" style={{ margin: '0.2rem 0' }}>
                  {item.sequenceReason}
                </p>
                {item.localScopeMismatch && (
                  <p className="scp-field-error" style={{ margin: '0.15rem 0' }}>
                    {item.localScopeMismatch}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      <h3>Official 7-stage process pathway</h3>
      <ol className="scp-stage-list">
        {pathway.processStages.map((stage) => (
          <li key={stage.id} className="scp-stage-item">
            <div className="scp-stage-num" aria-hidden="true">
              {stage.number}
            </div>
            <div>
              <div className="scp-card-head">
                <p className="scp-card-title">{stage.title}</p>
                <span className="scp-badge">{stage.typicalWindow}</span>
              </div>
              <p style={{ margin: '0.25rem 0', fontSize: '0.9rem' }}>
                <strong>Authority / Channel:</strong> {stage.tierLabel}. {stage.action}
              </p>
              <p className="scp-muted" style={{ margin: '0.15rem 0 0.35rem', fontSize: '0.85rem' }}>
                <strong>Watch out:</strong> {stage.watchout}
              </p>
              <SourceMetaStrip
                source={stage.source}
                freshness={stage.freshness}
                onReportSource={onReportSource}
              />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function DocumentsPacketPanel({
  pathway,
  checkedDocIds,
  onToggleDoc,
  onClearDocs,
  onReportSource,
  onAnnounce,
}) {
  const [userNotes, setUserNotes] = useState('');
  const [referenceHint, setReferenceHint] = useState('');
  const [packet, setPacket] = useState(null);

  const livePiiFlags = useMemo(
    () =>
      Array.from(
        new Set([
          ...detectSensitivePatterns(userNotes),
          ...detectSensitivePatterns(referenceHint),
        ])
      ),
    [userNotes, referenceHint]
  );

  const totalDocs = pathway.documentChecklist.length;
  const checkedCount = pathway.documentChecklist.filter((d) =>
    checkedDocIds.includes(d.id)
  ).length;
  const pct = totalDocs > 0 ? Math.round((checkedCount / totalDocs) * 100) : 0;

  const handleGeneratePacket = () => {
    const built = buildPrivatePreparationPacket({
      pathway,
      checkedDocIds,
      userNotes,
      referenceHint,
      referenceDate: pathway.referenceDate,
    });
    setPacket(built);
    onAnnounce(
      built.wasRedacted
        ? 'Private preparation packet generated with sensitive patterns redacted.'
        : 'Private preparation packet generated locally (not public).'
    );
  };

  const handleCopyPacket = async () => {
    if (!packet?.text) return;
    try {
      await navigator.clipboard.writeText(packet.text);
      onAnnounce('Redacted preparation packet copied to clipboard.');
    } catch {
      onAnnounce('Clipboard unavailable — select and copy the text box manually.');
    }
  };

  return (
    <div>
      <h2>4. Document Preparation &amp; Private Packet</h2>
      <p className="scp-muted">
        De-duplicated across all selected schemes. Zero files are uploaded — keep originals safe and
        show them only to authorised government officers or official portals.
      </p>

      <div className="scp-banner">
        <strong>
          Readiness: {checkedCount} of {totalDocs} items checked ({pct}%)
        </strong>
        <div
          className="scp-progress-track"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Document preparation completion"
        >
          <div className="scp-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        {checkedCount > 0 && (
          <button
            type="button"
            className="scp-btn scp-btn--subtle"
            onClick={onClearDocs}
          >
            Uncheck all
          </button>
        )}
      </div>

      {totalDocs === 0 ? (
        <div className="scp-empty">
          <p>Select one or more schemes in Step 1 to generate a de-duplicated checklist.</p>
        </div>
      ) : (
        <div>
          {pathway.documentChecklist.map((doc) => {
            const isChecked = checkedDocIds.includes(doc.id);
            return (
              <article key={doc.id} className="scp-doc-item">
                <label className="scp-doc-label">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleDoc(doc.id)}
                  />
                  <span>
                    <strong className="scp-card-title">{doc.label}</strong>
                    <span className="scp-badges" style={{ marginTop: '0.2rem' }}>
                      <span className="scp-badge">
                        {doc.sharedAcross.length > 1 ? 'Shared' : 'Single-scheme'}:{' '}
                        {doc.sharedAcross.join(', ')}
                      </span>
                      <span className="scp-badge">Issuing office: {doc.issuingOffice}</span>
                    </span>
                  </span>
                </label>
                <p style={{ margin: '0.45rem 0 0.2rem', fontSize: '0.88rem' }}>
                  <strong>Watch out:</strong> {doc.watchout}
                </p>
                <p className="scp-muted" style={{ margin: '0 0 0.35rem', fontSize: '0.86rem' }}>
                  <strong>If missing / incomplete:</strong> {doc.fallbackIfMissing}
                </p>
                <SourceMetaStrip
                  source={doc.source}
                  freshness={doc.freshness}
                  onReportSource={onReportSource}
                />
              </article>
            );
          })}
        </div>
      )}

      <h3>Optional memory-only private preparation packet</h3>
      <p className="scp-muted">
        Notes and reference hints stay strictly in memory (never saved to localStorage or sent to
        any server) and are automatically scrubbed before preview or copy.
      </p>

      {livePiiFlags.length > 0 && (
        <div className="scp-banner scp-banner--warning" role="alert">
          <strong>Sensitive data detected — will be redacted:</strong>{' '}
          {livePiiFlags.join(', ')}. Please remove Aadhaar, PAN, phone, bank/IFSC, UPI, OTP, or
          exact income amounts.
        </div>
      )}

      <div className="scp-grid scp-grid--narrow">
        <div className="scp-field">
          <label htmlFor="scp-ref-hint">Non-sensitive reminder label (optional, max 80 chars)</label>
          <input
            id="scp-ref-hint"
            type="text"
            className="scp-input"
            maxLength={MAX_TEXT_LENGTH.referenceHint}
            value={referenceHint}
            placeholder="e.g., Block visit planned Tuesday"
            onChange={(e) => {
              setReferenceHint(e.target.value);
              setPacket(null);
            }}
          />
        </div>
        <div className="scp-field">
          <label htmlFor="scp-notes">Non-sensitive factual notes (optional, memory only)</label>
          <textarea
            id="scp-notes"
            rows={3}
            className="scp-textarea"
            maxLength={MAX_TEXT_LENGTH.notes}
            value={userNotes}
            placeholder="List questions to ask the Block/Ward nodal desk (no personal IDs)"
            onChange={(e) => {
              setUserNotes(e.target.value);
              setPacket(null);
            }}
          />
        </div>
      </div>

      <div className="scp-btn-row">
        <button type="button" className="scp-btn scp-btn--primary" onClick={handleGeneratePacket}>
          Generate private packet
        </button>
        <button
          type="button"
          className="scp-btn"
          disabled={!packet}
          onClick={handleCopyPacket}
        >
          Copy redacted packet
        </button>
        <button
          type="button"
          className="scp-btn"
          disabled={!packet}
          onClick={() => window.print()}
        >
          Print packet
        </button>
      </div>

      {packet && (
        <div style={{ marginTop: '0.85rem' }}>
          <p className="scp-muted" style={{ margin: '0 0 0.3rem' }}>
            Private preview only (<code>isPublicView: false</code>,{' '}
            <code>officialSubmission: false</code>).
          </p>
          <pre className="scp-pre" data-testid="private-packet-preview">
            {packet.text}
          </pre>
        </div>
      )}
    </div>
  );
}

export function StatusEscalationPanel({ pathway, onReportSource }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(pathway.statusGuides.map((s) => s.category)))],
    [pathway.statusGuides]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pathway.statusGuides.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (!q) return true;
      return `${item.label} ${item.meaning} ${item.nextSafeStep} ${item.responsibleTier}`
        .toLowerCase()
        .includes(q);
    });
  }, [pathway.statusGuides, query, category]);

  return (
    <div>
      <h2>5. Status Explanations &amp; Safe Escalation</h2>
      <p className="scp-muted">
        Decode common scheme, NPCI/PFMS, and non-duplication holds, and follow safe official
        escalation channels in order.
      </p>

      <div className="scp-banner scp-banner--warning">
        <strong>Intermediary &amp; fraud safety reminder</strong>
        <p>
          Never share OTPs, Aadhaar biometrics, or banking passwords with unofficial agents. No
          private agent can guarantee scheme approval. Keep stamped receipts and call{' '}
          <strong>15100 (NALSA/DLSA)</strong> if free legal aid is needed.
        </p>
      </div>

      <div className="scp-grid scp-grid--narrow">
        <div className="scp-field">
          <label htmlFor="scp-status-search">Search portal or DBT status</label>
          <input
            id="scp-status-search"
            type="search"
            className="scp-input"
            placeholder="e.g., NPCI, PFMS, duplicate, mismatch"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="scp-field">
          <label htmlFor="scp-status-cat">Filter by action type</label>
          <select
            id="scp-status-cat"
            className="scp-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? 'All status categories' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="scp-empty" data-testid="status-empty-state">
          <p>No status explanations match your search.</p>
          <button
            type="button"
            className="scp-btn"
            onClick={() => {
              setQuery('');
              setCategory('ALL');
            }}
          >
            Reset status filters
          </button>
        </div>
      ) : (
        <div className="scp-grid">
          {filtered.map((item) => (
            <article key={item.id} className="scp-card">
              <div className="scp-card-head">
                <p className="scp-card-title">{item.label}</p>
                <span className="scp-badge">{item.category}</span>
              </div>
              <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>
                <strong>Meaning:</strong> {item.meaning}
              </p>
              <p style={{ margin: '0.15rem 0', fontSize: '0.88rem' }}>
                <strong>Act or wait:</strong> {item.actOrWait}
              </p>
              <p className="scp-muted" style={{ margin: '0.15rem 0', fontSize: '0.86rem' }}>
                <strong>Next safe step:</strong> {item.nextSafeStep} (Responsible:{' '}
                {item.responsibleTier})
              </p>
              <SourceMetaStrip
                source={item.source}
                freshness={item.freshness}
                onReportSource={onReportSource}
              />
            </article>
          ))}
        </div>
      )}

      <h3>5-step safe escalation ladder ({pathway.stateLabel})</h3>
      <ol className="scp-stage-list">
        {pathway.escalationLadder.map((entry) => (
          <li key={entry.step} className="scp-stage-item">
            <div className="scp-stage-num" aria-hidden="true">
              {entry.step}
            </div>
            <div>
              <p className="scp-card-title">{entry.tier}</p>
              <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>
                <strong>Office / Portal:</strong> {entry.who}
              </p>
              <p className="scp-muted" style={{ margin: '0.15rem 0', fontSize: '0.86rem' }}>
                <strong>When:</strong> {entry.when} <strong>How:</strong> {entry.safeAction}
              </p>
              <SourceMetaStrip
                source={entry.source}
                freshness={entry.freshness}
                onReportSource={onReportSource}
              />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function SourcesCorrectionsPanel({
  pathway,
  prefillSource,
  onClearPrefill,
  onAnnounce,
}) {
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [verFilter, setVerFilter] = useState('ALL');
  const [csvPreview, setCsvPreview] = useState('');

  const [sourceId, setSourceId] = useState(prefillSource?.id || '');
  const [category, setCategory] = useState('outdated_notice');
  const [observedDate, setObservedDate] = useState('');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [details, setDetails] = useState('');
  const [draftErrors, setDraftErrors] = useState({});
  const [draftResult, setDraftResult] = useState(null);

  const activeSourceId = prefillSource?.id || sourceId;
  const activeSourceTitle =
    pathway.allSources.find((s) => s.id === activeSourceId)?.title || '';

  const liveDraftPii = useMemo(() => detectSensitivePatterns(details), [details]);

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pathway.allSources.filter((src) => {
      if (tierFilter !== 'ALL' && src.tier !== tierFilter) return false;
      if (verFilter !== 'ALL' && src.verificationStatus !== verFilter) return false;
      if (!q) return true;
      return `${src.title} ${src.issuingAuthority} ${src.applicableGeography} ${src.conflictOrGapNote}`
        .toLowerCase()
        .includes(q);
    });
  }, [pathway.allSources, query, tierFilter, verFilter]);

  const freshnessSummary = useMemo(() => {
    const counts = { fresh: 0, aging: 0, outdated: 0, unknown: 0 };
    pathway.allSources.forEach((src) => {
      const s = src.freshness?.status || 'unknown';
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [pathway.allSources]);

  const handleExportCsv = () => {
    const csv = exportPublicSourcesCsv(filteredSources, pathway.referenceDate);
    setCsvPreview(csv);
    onAnnounce(`Generated CWE-1236-safe CSV preview for ${filteredSources.length} public sources.`);
  };

  const handleCopyCsv = async () => {
    if (!csvPreview) return;
    try {
      await navigator.clipboard.writeText(csvPreview);
      onAnnounce('Public source catalog CSV copied to clipboard.');
    } catch {
      onAnnounce('Clipboard unavailable — copy from the CSV preview box manually.');
    }
  };

  const handleGenerateDraft = (event) => {
    event.preventDefault();
    const check = validateCorrectionDraft(
      { category, details, observedDate, suggestedUrl },
      safeOfficialUrl
    );
    if (!check.valid) {
      setDraftErrors(check.errors);
      setDraftResult(null);
      onAnnounce('Please fix the highlighted correction draft fields.');
      return;
    }
    setDraftErrors({});
    const built = buildCorrectionReportDraft({
      sourceId: activeSourceId,
      sourceTitle: activeSourceTitle,
      category,
      observedDate,
      suggestedUrl,
      details,
    });
    setDraftResult(built);
    onAnnounce(
      built.wasRedacted
        ? 'Redacted correction draft generated — sensitive patterns were removed.'
        : 'Local correction draft generated for review.'
    );
  };

  const handleCopyDraft = async () => {
    if (!draftResult?.markdown) return;
    try {
      await navigator.clipboard.writeText(draftResult.markdown);
      onAnnounce('Redacted correction draft copied to clipboard.');
    } catch {
      onAnnounce('Clipboard unavailable — copy from the draft preview box manually.');
    }
  };

  return (
    <div>
      <h2>6. Official Sources, Freshness &amp; Correction Reports</h2>
      <p className="scp-muted">
        Reference date: <strong>{pathway.referenceDate}</strong>. Outdated, conflicting, partial,
        and unconfirmed HTTPS entries remain visible transparently rather than being silently hidden.
      </p>

      <div className="scp-summary-stats">
        <div className="scp-stat">
          <span className="scp-stat-val">{freshnessSummary.fresh}</span>
          <span className="scp-stat-lbl">Fresh</span>
        </div>
        <div className="scp-stat">
          <span className="scp-stat-val">{freshnessSummary.aging}</span>
          <span className="scp-stat-lbl">Aging</span>
        </div>
        <div className="scp-stat">
          <span className="scp-stat-val">{freshnessSummary.outdated}</span>
          <span className="scp-stat-lbl">Outdated / superseded</span>
        </div>
        <div className="scp-stat">
          <span className="scp-stat-val">{freshnessSummary.unknown}</span>
          <span className="scp-stat-lbl">Unknown</span>
        </div>
      </div>

      <div className="scp-grid scp-grid--narrow">
        <div className="scp-field">
          <label htmlFor="scp-src-search">Search official sources</label>
          <input
            id="scp-src-search"
            type="search"
            className="scp-input"
            placeholder="e.g., PM-JAY, Maharashtra, PFMS, outdated"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="scp-field">
          <label htmlFor="scp-src-tier">Filter by tier</label>
          <select
            id="scp-src-tier"
            className="scp-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="ALL">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="district">District</option>
            <option value="local">Local Body</option>
          </select>
        </div>
        <div className="scp-field">
          <label htmlFor="scp-src-ver">Filter by verification status</label>
          <select
            id="scp-src-ver"
            className="scp-select"
            value={verFilter}
            onChange={(e) => setVerFilter(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            {VERIFICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {formatVerificationLabel(st)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="scp-btn-row" style={{ marginTop: '0.2rem', marginBottom: '0.8rem' }}>
        <button type="button" className="scp-btn" onClick={handleExportCsv}>
          Export filtered public sources (CSV)
        </button>
        {csvPreview && (
          <button type="button" className="scp-btn" onClick={handleCopyCsv}>
            Copy CSV
          </button>
        )}
      </div>

      {csvPreview && (
        <pre className="scp-pre" data-testid="sources-csv-preview" style={{ marginBottom: '1rem' }}>
          {csvPreview}
        </pre>
      )}

      {filteredSources.length === 0 ? (
        <div className="scp-empty" data-testid="sources-empty-state">
          <p>No official sources match your current filters.</p>
          <button
            type="button"
            className="scp-btn"
            onClick={() => {
              setQuery('');
              setTierFilter('ALL');
              setVerFilter('ALL');
            }}
          >
            Reset source filters
          </button>
        </div>
      ) : (
        <div className="scp-grid">
          {filteredSources.map((src) => (
            <article key={src.id} className="scp-card">
              <p className="scp-card-title">{src.title}</p>
              <SourceMetaStrip
                source={src}
                freshness={src.freshness}
                onReportSource={(chosen) => {
                  setSourceId(chosen.id);
                  onClearPrefill?.();
                  onAnnounce(`Correction form pre-filled for ${chosen.title}.`);
                }}
              />
            </article>
          ))}
        </div>
      )}

      <h3>Report outdated, conflicting, or broken information</h3>
      <p className="scp-muted">
        Generates a redacted local markdown draft compatible with{' '}
        <code>.github/ISSUE_TEMPLATE/incorrect_information.md</code>. Nothing is posted publicly
        from this page.
      </p>

      <form onSubmit={handleGenerateDraft} noValidate>
        <div className="scp-grid scp-grid--narrow">
          <div className="scp-field">
            <label htmlFor="scp-corr-source">Source entry (optional)</label>
            <select
              id="scp-corr-source"
              className="scp-select"
              value={activeSourceId}
              onChange={(e) => {
                onClearPrefill?.();
                setSourceId(e.target.value);
              }}
            >
              <option value="">General planner / unlisted rule</option>
              {pathway.allSources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div className="scp-field">
            <label htmlFor="scp-corr-cat">Issue category *</label>
            <select
              id="scp-corr-cat"
              className="scp-select"
              value={category}
              aria-invalid={Boolean(draftErrors.category)}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CORRECTION_CATEGORIES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            {draftErrors.category && (
              <p className="scp-field-error">{draftErrors.category}</p>
            )}
          </div>
          <div className="scp-field">
            <label htmlFor="scp-corr-date">Observed date (YYYY-MM-DD, optional)</label>
            <input
              id="scp-corr-date"
              type="text"
              className="scp-input"
              placeholder="2026-12-30"
              value={observedDate}
              aria-invalid={Boolean(draftErrors.observedDate)}
              onChange={(e) => setObservedDate(e.target.value)}
            />
            {draftErrors.observedDate && (
              <p className="scp-field-error">{draftErrors.observedDate}</p>
            )}
          </div>
          <div className="scp-field">
            <label htmlFor="scp-corr-url">Official HTTPS URL (optional, .gov.in / .nic.in)</label>
            <input
              id="scp-corr-url"
              type="url"
              className="scp-input"
              placeholder="https://www.myscheme.gov.in/"
              value={suggestedUrl}
              aria-invalid={Boolean(draftErrors.suggestedUrl)}
              onChange={(e) => setSuggestedUrl(e.target.value)}
            />
            {draftErrors.suggestedUrl && (
              <p className="scp-field-error">{draftErrors.suggestedUrl}</p>
            )}
          </div>
        </div>

        <div className="scp-field">
          <label htmlFor="scp-corr-details">Describe what changed (no personal data) *</label>
          <textarea
            id="scp-corr-details"
            rows={4}
            className="scp-textarea"
            maxLength={MAX_TEXT_LENGTH.correctionDetails}
            value={details}
            aria-invalid={Boolean(draftErrors.details)}
            placeholder="Describe the outdated notice, dead link, or conflicting rule (at least 15 chars, zero PII)."
            onChange={(e) => setDetails(e.target.value)}
          />
          {draftErrors.details && (
            <p className="scp-field-error">{draftErrors.details}</p>
          )}
        </div>

        {liveDraftPii.length > 0 && (
          <div className="scp-banner scp-banner--warning" role="alert">
            <strong>Sensitive pattern detected:</strong> {liveDraftPii.join(', ')}. These values
            will be automatically redacted in the draft.
          </div>
        )}

        <div className="scp-btn-row">
          <button type="submit" className="scp-btn scp-btn--primary">
            Generate redacted draft
          </button>
          {draftResult && (
            <button type="button" className="scp-btn" onClick={handleCopyDraft}>
              Copy draft
            </button>
          )}
        </div>
      </form>

      {draftResult && (
        <div style={{ marginTop: '0.85rem' }}>
          <p className="scp-muted" style={{ margin: '0 0 0.3rem' }}>
            Local redacted draft (<code>isPublicView: false</code>,{' '}
            <code>officialSubmission: false</code>).
          </p>
          <pre className="scp-pre" data-testid="correction-draft-preview">
            {draftResult.markdown}
          </pre>
        </div>
      )}
    </div>
  );
}
