/**
 * @file GuidePanels.jsx
 * @description Accessible, modular tab panels and reusable point-of-use
 * official-source cards for Issue #6893.
 *
 * Security invariants:
 * - No dangerouslySetInnerHTML or raw HTML insertion.
 * - Every external link is gated by isAllowedOfficialUrl and opens with rel="noopener noreferrer".
 * - Private notes and correction drafts stay strictly non-public and PII-redacted.
 */

import { useState } from 'react';
import {
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildChecklistSummaryText,
  buildCorrectionIssueMarkdown,
  computeChecklistReadiness,
  exportPublicSourcesCsv,
  exportPublicSourcesJson,
  filterPublicSources,
} from './engine.js';
import {
  detectSensitiveData,
  isAllowedOfficialUrl,
} from './privacy.js';
import {
  AUTHORITY_TIERS,
  CORRECTION_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  MAX_DESCRIPTION_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_REF_LENGTH,
} from './schema.js';
import {
  CASE_STATUS_OPTIONS,
  LAND_CONTEXT_OPTIONS,
  MATTER_OPTIONS,
} from './workflows.js';

const TIER_LABELS = {
  central: 'Central / National',
  state: 'State / UT',
  district: 'District / Sub-Division',
  local_body: 'Local Body / Field',
};

export function FreshnessBadge({ freshness }) {
  const state = freshness?.state || 'unavailable';
  const label = freshness?.label || 'Unverified';
  return (
    <span className={`lmia-badge lmia-badge-${state}`}>
      {label}
    </span>
  );
}

export function SourceCard({ source, onReportIssue, isOffline }) {
  const safeHref = source.sourceUrl && isAllowedOfficialUrl(source.sourceUrl)
    ? source.sourceUrl
    : null;

  return (
    <li className="lmia-source-item">
      <div className="lmia-source-head">
        <div>
          <strong>{source.title}</strong>
          <div className="lmia-inline-note">
            {TIER_LABELS[source.authorityTier] || source.authorityTier} · <code>{source.sourceId}</code>
          </div>
        </div>
        <FreshnessBadge freshness={source.freshness} />
      </div>

      <dl className="lmia-source-meta">
        <div>
          <dt>Issuing authority:</dt>
          <dd>{source.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Last verified:</dt>
          <dd>{source.lastVerifiedDate || 'Not indexed / verify locally'}</dd>
        </div>
        <div>
          <dt>Applicable geography:</dt>
          <dd>{source.applicableGeography}</dd>
        </div>
        <div>
          <dt>Rule / notice version:</dt>
          <dd>{source.ruleOrNoticeVersion}</dd>
        </div>
        <div>
          <dt>Publication date:</dt>
          <dd>{source.publicationDate || 'Not pinned (check primary circular/gazette)'}</dd>
        </div>
        <div>
          <dt>Verification basis:</dt>
          <dd>{source.verificationProvenance}</dd>
        </div>
      </dl>

      {source.conflictOrGapNote && (
        <div className="lmia-banner lmia-banner-warning" style={{ marginTop: '0.65rem', marginBottom: 0 }}>
          <span className="lmia-banner-title">Transparency note:</span>
          <span>{source.conflictOrGapNote}</span>
        </div>
      )}

      <p className="lmia-inline-note">
        <strong>Scope boundary:</strong> {source.scopeBoundary}
      </p>

      <div className="lmia-btn-row" style={{ marginTop: '0.65rem' }}>
        {safeHref ? (
          <a
            className="lmia-link"
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            Official portal: {safeHref}
            {isOffline ? ' (requires internet)' : ''}
          </a>
        ) : (
          <span className="lmia-inline-note">
            No centralized URL — obtain directly from your local office or State revenue-court portal.
          </span>
        )}
        {onReportIssue && (
          <button
            type="button"
            className="lmia-btn lmia-btn-sm"
            onClick={() => onReportIssue(source.sourceId)}
          >
            Report issue
          </button>
        )}
      </div>
    </li>
  );
}

function triggerTextDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return true;
}

export function NavigatorPanel({
  input,
  guidance,
  onInputChange,
  onResetInput,
  onRefreshGuidance,
  onReportIssue,
  isOffline,
}) {
  const { validation, jurisdiction, matter, landContext, caseStatus, alerts, stages, appealLadder, stateSources, summary } = guidance;
  const fieldErrors = validation?.errors || {};
  const districtSensitive = detectSensitiveData(input.districtLabel || '');

  return (
    <div className="lmia-panel">
      <section className="lmia-card" aria-labelledby="lmia-nav-form-heading">
        <h2 id="lmia-nav-form-heading" className="lmia-card-title">
          Step 1: Describe your jurisdiction &amp; mutation stage
        </h2>
        <p className="lmia-card-subtitle">
          Enter general details only — never type plot deeds, Aadhaar, PAN, phone numbers, or bank account numbers.
        </p>

        <div className="lmia-grid-2">
          <div className="lmia-field">
            <label htmlFor="lmia-state" className="lmia-label">
              State / Union Territory *
            </label>
            <select
              id="lmia-state"
              className="lmia-select"
              value={input.stateCode}
              aria-invalid={Boolean(fieldErrors.stateCode)}
              aria-describedby={fieldErrors.stateCode ? 'lmia-state-err' : undefined}
              onChange={(e) => onInputChange('stateCode', e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name} ({j.code})
                </option>
              ))}
            </select>
            {fieldErrors.stateCode && (
              <p id="lmia-state-err" className="lmia-error-text" role="alert">
                {fieldErrors.stateCode}
              </p>
            )}
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-district" className="lmia-label">
              District / Taluka / Ward (optional, general label only)
            </label>
            <input
              id="lmia-district"
              type="text"
              className="lmia-input"
              maxLength={80}
              placeholder="e.g., Pune / Rural Tehsil"
              value={input.districtLabel}
              aria-describedby="lmia-district-hint"
              onChange={(e) => onInputChange('districtLabel', e.target.value)}
            />
            <p id="lmia-district-hint" className="lmia-hint">
              Keep general; used only in your local preparation summary.
            </p>
            {districtSensitive.length > 0 && (
              <p className="lmia-error-text" role="alert">
                Privacy warning: remove potential sensitive data ({districtSensitive.map((f) => f.label).join(', ')}).
              </p>
            )}
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-context" className="lmia-label">
              Land / property setting *
            </label>
            <select
              id="lmia-context"
              className="lmia-select"
              value={input.landContext}
              aria-invalid={Boolean(fieldErrors.landContext)}
              onChange={(e) => onInputChange('landContext', e.target.value)}
            >
              {LAND_CONTEXT_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-matter" className="lmia-label">
              Mutation / inheritance matter *
            </label>
            <select
              id="lmia-matter"
              className="lmia-select"
              value={input.matterType}
              aria-invalid={Boolean(fieldErrors.matterType)}
              onChange={(e) => onInputChange('matterType', e.target.value)}
            >
              {MATTER_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-status" className="lmia-label">
              Current official status *
            </label>
            <select
              id="lmia-status"
              className="lmia-select"
              value={input.caseStatus}
              aria-invalid={Boolean(fieldErrors.caseStatus)}
              onChange={(e) => onInputChange('caseStatus', e.target.value)}
            >
              {CASE_STATUS_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-disputed" className="lmia-label">
              Any co-owner / heir objection or dispute?
            </label>
            <select
              id="lmia-disputed"
              className="lmia-select"
              value={input.isCoOwnerDisputed}
              onChange={(e) => onInputChange('isCoOwnerDisputed', e.target.value)}
            >
              <option value="no">No known objection</option>
              <option value="yes">Yes — objection or dispute raised</option>
              <option value="unsure">Unsure / not checked yet</option>
            </select>
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-deed" className="lmia-label">
              Registered deed / court order available?
            </label>
            <select
              id="lmia-deed"
              className="lmia-select"
              value={input.hasRegisteredDeedOrOrder}
              onChange={(e) => onInputChange('hasRegisteredDeedOrOrder', e.target.value)}
            >
              <option value="unsure">Not applicable / unsure</option>
              <option value="yes">Yes — registered deed or order ready</option>
              <option value="no">No — unregistered or pending</option>
            </select>
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-app-date" className="lmia-label">
              Application / submission date (optional)
            </label>
            <input
              id="lmia-app-date"
              type="date"
              className="lmia-input"
              value={input.applicationDate}
              aria-invalid={Boolean(fieldErrors.applicationDate)}
              aria-describedby={fieldErrors.applicationDate ? 'lmia-app-date-err' : undefined}
              onChange={(e) => onInputChange('applicationDate', e.target.value)}
            />
            {fieldErrors.applicationDate && (
              <p id="lmia-app-date-err" className="lmia-error-text" role="alert">
                {fieldErrors.applicationDate}
              </p>
            )}
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-notice-date" className="lmia-label">
              Notice date (optional)
            </label>
            <input
              id="lmia-notice-date"
              type="date"
              className="lmia-input"
              value={input.noticeDate}
              aria-invalid={Boolean(fieldErrors.noticeDate)}
              aria-describedby={fieldErrors.noticeDate ? 'lmia-notice-date-err' : undefined}
              onChange={(e) => onInputChange('noticeDate', e.target.value)}
            />
            {fieldErrors.noticeDate && (
              <p id="lmia-notice-date-err" className="lmia-error-text" role="alert">
                {fieldErrors.noticeDate}
              </p>
            )}
          </div>
        </div>

        <div className="lmia-btn-row" style={{ marginTop: '1rem' }}>
          <button type="button" className="lmia-btn lmia-btn-primary" onClick={onRefreshGuidance}>
            Recalculate guidance
          </button>
          <button type="button" className="lmia-btn" onClick={onResetInput}>
            Reset selections
          </button>
        </div>
      </section>

      {alerts.length > 0 && (
        <section aria-label="Jurisdiction and source alerts">
          {alerts.map((alert, idx) => (
            <div
              key={`${alert.title}-${idx}`}
              className={`lmia-banner ${alert.severity === 'warning' ? 'lmia-banner-warning' : 'lmia-banner-info'}`}
              role={alert.severity === 'warning' ? 'alert' : 'status'}
            >
              <span className="lmia-banner-title">{alert.title}:</span>
              <span>{alert.message}</span>
            </div>
          ))}
        </section>
      )}

      <section className="lmia-card" aria-labelledby="lmia-summary-heading">
        <h2 id="lmia-summary-heading" className="lmia-card-title">
          Step 2: Your routed authority snapshot — {jurisdiction.name}
        </h2>
        <div className="lmia-stat-grid">
          <div className="lmia-stat">
            <div className="lmia-stat-label">Local record term</div>
            <div className="lmia-stat-value">{summary.localRecordTerm}</div>
          </div>
          <div className="lmia-stat">
            <div className="lmia-stat-label">Mutation term</div>
            <div className="lmia-stat-value">{summary.mutationTerm}</div>
          </div>
          <div className="lmia-stat">
            <div className="lmia-stat-label">Primary field authority</div>
            <div className="lmia-stat-value">{summary.primaryFieldAuthority}</div>
          </div>
          <div className="lmia-stat">
            <div className="lmia-stat-label">Flagged state sources</div>
            <div className="lmia-stat-value">
              {summary.flaggedStateSources} of {summary.stateSourceCount} need re-verification
            </div>
          </div>
        </div>

        <p className="lmia-inline-note" style={{ marginTop: '0.8rem' }}>
          <strong>Matter note:</strong> {matter.fiscalNote}
        </p>
        <p className="lmia-inline-note">
          <strong>Land setting note:</strong> {landContext.routingHint}
        </p>
        <p className="lmia-inline-note">
          <strong>Urban / local-body reminder:</strong> {jurisdiction.urbanLocalNote}
        </p>
        {summary.elapsedDays !== null && (
          <p className="lmia-inline-note">
            <strong>Days since application date:</strong> {summary.elapsedDays} day(s) relative to {summary.referenceDate}. Statutory SLA periods vary by State — check your dated receipt and State Public Services Guarantee Act.
          </p>
        )}
        {summary.noticeElapsedDays !== null && (
          <p className="lmia-inline-note">
            <strong>Days since notice date:</strong> {summary.noticeElapsedDays} day(s) relative to {summary.referenceDate}. Verify exact objection window days on the official notice.
          </p>
        )}
      </section>

      <section className="lmia-card" aria-labelledby="lmia-status-exp-heading">
        <h2 id="lmia-status-exp-heading" className="lmia-card-title">
          Status explanation: {caseStatus.label}
        </h2>
        <p style={{ margin: '0 0 0.45rem' }}>
          <strong>What it means:</strong> {caseStatus.meaning}
        </p>
        <p style={{ margin: 0 }}>
          <strong>Recommended verification step:</strong> {caseStatus.nextStep}
        </p>
      </section>

      <section className="lmia-card" aria-labelledby="lmia-stages-heading">
        <h2 id="lmia-stages-heading" className="lmia-card-title">
          Official process stages
        </h2>
        <ol className="lmia-stage-list">
          {stages.map((stage) => (
            <li key={stage.id} className="lmia-stage-item" data-status={stage.status}>
              <div className="lmia-stage-head">
                <strong>
                  Stage {stage.stageNumber}: {stage.title}
                </strong>
                <span className={`lmia-badge ${stage.status === 'current' ? 'lmia-badge-verified' : 'lmia-badge-unavailable'}`}>
                  {stage.status === 'current'
                    ? 'Current focus'
                    : stage.status === 'completed_or_prior'
                      ? 'Prior stage'
                      : 'Upcoming'}
                </span>
              </div>
              <p style={{ margin: '0 0 0.35rem', fontSize: '0.92rem' }}>{stage.description}</p>
              <p className="lmia-inline-note">
                <strong>Decision point ({TIER_LABELS[stage.authorityTier]}):</strong> {stage.decisionPoint}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="lmia-card" aria-labelledby="lmia-appeal-heading">
        <h2 id="lmia-appeal-heading" className="lmia-card-title">
          Appeal &amp; safe escalation ladder
        </h2>
        <p className="lmia-card-subtitle">
          Follow statutory forums in order. Verify exact appeal limitation days on your signed order and State Land Revenue Code.
        </p>
        <ol className="lmia-ladder-list">
          {appealLadder.map((step) => (
            <li key={step.step} className="lmia-ladder-item">
              <strong>
                Step {step.step}: {step.label}
              </strong>
              <p style={{ margin: '0.3rem 0', fontSize: '0.9rem' }}>
                <strong>Forum:</strong> {step.forumTemplate}
              </p>
              <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>{step.whenToUse}</p>
              <p className="lmia-inline-note">
                <strong>Caution:</strong> {step.caution}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="lmia-card" aria-labelledby="lmia-point-sources-heading">
        <h2 id="lmia-point-sources-heading" className="lmia-card-title">
          Official sources for {jurisdiction.name} (point of use)
        </h2>
        <ul className="lmia-source-list">
          {stateSources.map((src) => (
            <SourceCard
              key={src.sourceId}
              source={src}
              onReportIssue={onReportIssue}
              isOffline={isOffline}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}

export function DocumentsPanel({
  guidance,
  checkedDocIds,
  onToggleDoc,
  onClearChecks,
}) {
  const [feedback, setFeedback] = useState('');
  const readiness = computeChecklistReadiness(guidance.tailoredDocuments, checkedDocIds);
  const checkedSet = new Set(checkedDocIds);

  const groups = [
    { key: 'required', title: 'Core required documents (verify State exceptions)' },
    { key: 'conditional', title: 'Conditional documents (if applicable to your case)' },
    { key: 'local_check', title: 'Local verification & acknowledgement items' },
  ];

  async function handleCopySummary() {
    const text = buildChecklistSummaryText(guidance, checkedDocIds);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setFeedback('Copied non-sensitive preparation checklist to clipboard.');
      } else {
        setFeedback('Clipboard unavailable in this browser; use Download checklist (.txt) instead.');
      }
    } catch {
      setFeedback('Could not access clipboard; use Download checklist (.txt) instead.');
    }
  }

  function handleDownloadSummary() {
    const text = buildChecklistSummaryText(guidance, checkedDocIds);
    const ok = triggerTextDownload('land-mutation-checklist-6893.txt', text, 'text/plain;charset=utf-8');
    setFeedback(
      ok
        ? 'Downloaded non-sensitive preparation checklist (.txt).'
        : 'File download unavailable in this environment.',
    );
  }

  return (
    <div className="lmia-panel">
      <section className="lmia-card" aria-labelledby="lmia-docs-heading">
        <h2 id="lmia-docs-heading" className="lmia-card-title">
          Tailored document preparation checklist
        </h2>
        <p className="lmia-card-subtitle">
          Matched to <strong>{guidance.jurisdiction.name}</strong> · <strong>{guidance.landContext.label}</strong> · <strong>{guidance.matter.shortLabel}</strong>.
        </p>

        <div style={{ marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', marginBottom: '0.3rem' }}>
            <span>
              Core readiness: <strong>{readiness.requiredDone} / {readiness.requiredTotal}</strong>
            </span>
            <span>
              Total items: <strong>{readiness.totalDone} / {readiness.total}</strong> ({readiness.percentComplete}%)
            </span>
          </div>
          <div className="lmia-progress-track" role="progressbar" aria-valuenow={readiness.percentComplete} aria-valuemin={0} aria-valuemax={100} aria-label="Document checklist progress">
            <div className="lmia-progress-fill" style={{ width: `${readiness.percentComplete}%` }} />
          </div>
        </div>

        <div className="lmia-btn-row" style={{ marginBottom: '0.9rem' }}>
          <button type="button" className="lmia-btn lmia-btn-primary" onClick={handleCopySummary}>
            Copy checklist summary
          </button>
          <button type="button" className="lmia-btn" onClick={handleDownloadSummary}>
            Download checklist (.txt)
          </button>
          <button type="button" className="lmia-btn" onClick={onClearChecks}>
            Clear ticks
          </button>
        </div>

        {feedback && (
          <div className="lmia-banner lmia-banner-info" role="status">
            <span>{feedback}</span>
          </div>
        )}

        {groups.map((grp) => {
          const items = guidance.tailoredDocuments.filter((doc) => doc.group === grp.key);
          if (items.length === 0) return null;
          return (
            <div key={grp.key} style={{ marginTop: '1rem' }}>
              <h3 style={{ fontSize: '1rem', margin: '0 0 0.55rem' }}>{grp.title}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {items.map((doc) => {
                  const id = `lmia-doc-${doc.docId}`;
                  return (
                    <label key={doc.docId} htmlFor={id} className="lmia-check-item">
                      <input
                        id={id}
                        type="checkbox"
                        className="lmia-checkbox"
                        checked={checkedSet.has(doc.docId)}
                        onChange={() => onToggleDoc(doc.docId)}
                      />
                      <span>
                        <strong>{doc.label}</strong>
                        <span className="lmia-inline-note" style={{ display: 'block' }}>
                          {doc.note}
                        </span>
                        <span className="lmia-hint" style={{ display: 'block', marginTop: '0.2rem' }}>
                          Privacy note: {doc.privacyTip}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}

export function AuthoritiesPanel() {
  return (
    <div className="lmia-panel">
      <section className="lmia-card" aria-labelledby="lmia-tiers-heading">
        <h2 id="lmia-tiers-heading" className="lmia-card-title">
          How central, state, district, and local-body roles fit together
        </h2>
        <div className="lmia-grid-2">
          <div className="lmia-stat">
            <div className="lmia-stat-label">Central / National</div>
            <p className="lmia-inline-note">
              Policy &amp; modernisation (DoLR / DILRMP), central Acts on India Code, civil court tracking (eCourts), apex rulings (SCI), legal aid (NALSA), and official directory (IGOD). Does NOT decide individual State mutations.
            </p>
          </div>
          <div className="lmia-stat">
            <div className="lmia-stat-label">State / UT Government</div>
            <p className="lmia-inline-note">
              Sets Land Revenue Codes, digital Record of Rights portals (Bhulekh, Mahabhumi, Bhoomi, Meebhoomi, Banglarbhumi, Jamabandi, etc.), mutation rules, statutory fees, and appellate Boards/Tribunals.
            </p>
          </div>
          <div className="lmia-stat">
            <div className="lmia-stat-label">District / Sub-Division</div>
            <p className="lmia-inline-note">
              Hears contested mutation cases and statutory first/second revenue appeals (SDO, SDM, DCLR, AC, RDO, Collector), maintains cause lists, and enforces restricted/scheduled land permissions.
            </p>
          </div>
          <div className="lmia-stat">
            <div className="lmia-stat-label">Local Body &amp; Village Field Office</div>
            <p className="lmia-inline-note">
              Frontline intake, spot verification, notice service (Talathi, Lekhpal, Patwari, VAO, RI, Tehsildar/CO), plus separate Gram Panchayat (e.g., e-Swathu) or Municipal/ULB property-tax Khata transfers.
            </p>
          </div>
        </div>
      </section>

      <section className="lmia-card" aria-labelledby="lmia-matrix-heading">
        <h2 id="lmia-matrix-heading" className="lmia-card-title">
          Jurisdiction terminology &amp; appellate comparison (15 States/UTs + fallback)
        </h2>
        <div className="lmia-table-wrap">
          <table className="lmia-table">
            <thead>
              <tr>
                <th scope="col">State / UT</th>
                <th scope="col">Record of Rights term</th>
                <th scope="col">Mutation term</th>
                <th scope="col">Field authority</th>
                <th scope="col">First appeal forum</th>
                <th scope="col">Caveat</th>
              </tr>
            </thead>
            <tbody>
              {JURISDICTION_PROFILES.map((j) => (
                <tr key={j.code}>
                  <th scope="row">{j.name}</th>
                  <td>{j.localRecordTerm}</td>
                  <td>{j.mutationTerm}</td>
                  <td>{j.fieldAuthority}</td>
                  <td>{j.firstAppealAuthority}</td>
                  <td>{j.caveat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function SourcesPanel({
  selectedStateCode,
  onReportIssue,
  isOffline,
}) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [exportNotice, setExportNotice] = useState('');

  const filtered = filterPublicSources(
    OFFICIAL_SOURCES,
    { query, tier, stateCode: stateFilter, freshnessFilter },
    DEFAULT_REFERENCE_DATE,
  );

  function resetFilters() {
    setQuery('');
    setTier('all');
    setStateFilter('ALL');
    setFreshnessFilter('all');
  }

  function handleExportJson() {
    const json = exportPublicSourcesJson(filtered, DEFAULT_REFERENCE_DATE);
    const ok = triggerTextDownload('land-mutation-public-sources-6893.json', json, 'application/json;charset=utf-8');
    setExportNotice(ok ? `Exported ${filtered.length} public source record(s) as JSON (no personal data).` : 'Download unavailable.');
  }

  function handleExportCsv() {
    const csv = exportPublicSourcesCsv(filtered, DEFAULT_REFERENCE_DATE);
    const ok = triggerTextDownload('land-mutation-public-sources-6893.csv', csv, 'text/csv;charset=utf-8');
    setExportNotice(ok ? `Exported ${filtered.length} public source record(s) as formula-safe CSV (no personal data).` : 'Download unavailable.');
  }

  return (
    <div className="lmia-panel">
      <section className="lmia-card" aria-labelledby="lmia-sources-heading">
        <h2 id="lmia-sources-heading" className="lmia-card-title">
          Official source registry &amp; freshness audit
        </h2>
        <p className="lmia-card-subtitle">
          Every clickable link is restricted to credential-free HTTPS on allowlisted <code>.gov.in</code> or <code>.nic.in</code> domains. Conflicting, outdated, partial, unavailable, and out-of-scope entries stay visible on purpose.
        </p>

        <div className="lmia-grid-3">
          <div className="lmia-field">
            <label htmlFor="lmia-src-query" className="lmia-label">
              Search sources
            </label>
            <input
              id="lmia-src-query"
              type="search"
              className="lmia-input"
              placeholder="e.g., Bhulekh, Ferfar, Kerala, conflict"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-src-tier" className="lmia-label">
              Authority tier
            </label>
            <select id="lmia-src-tier" className="lmia-select" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">All tiers</option>
              {AUTHORITY_TIERS.map((t) => (
                <option key={t} value={t}>
                  {TIER_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-src-state" className="lmia-label">
              State / UT filter
            </label>
            <select id="lmia-src-state" className="lmia-select" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
              <option value="ALL">All jurisdictions (selected: {selectedStateCode})</option>
              {JURISDICTION_PROFILES.filter((j) => j.code !== 'OTHER').map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name} ({j.code})
                </option>
              ))}
            </select>
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-src-fresh" className="lmia-label">
              Freshness / reliability status
            </label>
            <select id="lmia-src-fresh" className="lmia-select" value={freshnessFilter} onChange={(e) => setFreshnessFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="flagged">Any flagged / needs re-verification</option>
              <option value="verified">Recently checked</option>
              <option value="conflicting">Conflicting / transitioning</option>
              <option value="outdated">Outdated</option>
              <option value="partial">Partial coverage</option>
              <option value="unavailable">Not indexed here</option>
              <option value="out_of_scope">Out of appeal scope</option>
            </select>
          </div>
        </div>

        <div className="lmia-btn-row" style={{ marginTop: '0.9rem', marginBottom: '0.85rem' }}>
          <button type="button" className="lmia-btn" onClick={handleExportJson}>
            Export public JSON
          </button>
          <button type="button" className="lmia-btn" onClick={handleExportCsv}>
            Export public CSV
          </button>
          <button type="button" className="lmia-btn" onClick={resetFilters}>
            Reset filters
          </button>
          <span className="lmia-inline-note">
            Showing <strong>{filtered.length}</strong> of {OFFICIAL_SOURCES.length} catalog records
          </span>
        </div>

        {exportNotice && (
          <div className="lmia-banner lmia-banner-info" role="status">
            <span>{exportNotice}</span>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="lmia-empty" role="status">
            <p style={{ margin: '0 0 0.7rem' }}>
              No official sources match the current search or filters.
            </p>
            <button type="button" className="lmia-btn lmia-btn-primary" onClick={resetFilters}>
              Clear search and filters
            </button>
          </div>
        ) : (
          <ul className="lmia-source-list">
            {filtered.map((source) => (
              <SourceCard
                key={source.sourceId}
                source={source}
                onReportIssue={onReportIssue}
                isOffline={isOffline}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="lmia-card" aria-labelledby="lmia-thresholds-heading">
        <h2 id="lmia-thresholds-heading" className="lmia-card-title">
          Freshness thresholds used by this catalog
        </h2>
        <div className="lmia-table-wrap">
          <table className="lmia-table">
            <thead>
              <tr>
                <th scope="col">Source type</th>
                <th scope="col">Aging after (days)</th>
                <th scope="col">Outdated after (days)</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(FRESHNESS_THRESHOLDS_DAYS).map(([type, rule]) => (
                <tr key={type}>
                  <th scope="row"><code>{type}</code></th>
                  <td>{rule.agingAfterDays}</td>
                  <td>{rule.outdatedAfterDays}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function CorrectionReportPanel({
  draft,
  savedDrafts,
  onDraftChange,
  onSaveLocalDraft,
  onDeleteDraft,
}) {
  const [statusMsg, setStatusMsg] = useState('');
  const [formError, setFormError] = useState('');
  const preview = buildCorrectionIssueMarkdown(draft);
  const sensitiveInDesc = detectSensitiveData(draft.description);
  const sensitiveInCorr = detectSensitiveData(draft.proposedCorrection);
  const combinedSensitive = Array.from(
    new Set([...sensitiveInDesc, ...sensitiveInCorr].map((item) => item.label)),
  );

  function handleSave() {
    if (!draft.description.trim()) {
      setFormError('Describe what is outdated, broken, or incorrect before saving a local draft.');
      setStatusMsg('');
      return;
    }
    if (draft.officialSourceUrl.trim() && !isAllowedOfficialUrl(draft.officialSourceUrl.trim())) {
      setFormError('Suggested URL must be a credential-free HTTPS link on an allowlisted .gov.in or .nic.in domain (or leave blank).');
      setStatusMsg('');
      return;
    }
    setFormError('');
    onSaveLocalDraft(preview.draft);
    setStatusMsg(
      preview.warnings.length
        ? `Saved local draft (never auto-submitted). ${preview.warnings.join(' ')}`
        : 'Saved redacted correction draft locally (never auto-submitted or published).',
    );
  }

  async function handleCopyMarkdown() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(preview.markdown);
        setStatusMsg('Copied sanitized Markdown draft. Paste it into the Incorrect Information issue template on GitHub.');
      } else {
        setStatusMsg('Clipboard unavailable; select and copy the preview box manually.');
      }
    } catch {
      setStatusMsg('Could not access clipboard; select and copy the preview box manually.');
    }
  }

  return (
    <div className="lmia-panel">
      <section className="lmia-card" aria-labelledby="lmia-corr-heading">
        <h2 id="lmia-corr-heading" className="lmia-card-title">
          Report incorrect or outdated information (local draft only)
        </h2>
        <p className="lmia-card-subtitle">
          Drafts stay private on your device and are <strong>never</strong> automatically transmitted to Civic Help Setu servers or published publicly. Copy the redacted Markdown into <code>.github/ISSUE_TEMPLATE/incorrect_information.md</code> for maintainer review.
        </p>

        <div className="lmia-grid-2">
          <div className="lmia-field">
            <label htmlFor="lmia-corr-source" className="lmia-label">
              Catalog source
            </label>
            <select
              id="lmia-corr-source"
              className="lmia-select"
              value={draft.sourceId}
              onChange={(e) => onDraftChange('sourceId', e.target.value)}
            >
              <option value="">General guide / unlisted source</option>
              {OFFICIAL_SOURCES.map((s) => (
                <option key={s.sourceId} value={s.sourceId}>
                  {s.title} ({s.sourceId})
                </option>
              ))}
            </select>
          </div>

          <div className="lmia-field">
            <label htmlFor="lmia-corr-category" className="lmia-label">
              Issue category
            </label>
            <select
              id="lmia-corr-category"
              className="lmia-select"
              value={draft.category}
              onChange={(e) => onDraftChange('category', e.target.value)}
            >
              {CORRECTION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lmia-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="lmia-corr-desc" className="lmia-label">
            Describe what changed or is inaccurate * (no personal data)
          </label>
          <textarea
            id="lmia-corr-desc"
            className="lmia-textarea"
            maxLength={MAX_DESCRIPTION_LENGTH}
            placeholder="Example: Portal redirected to a new official revenue subdomain; old notice window wording changed."
            value={draft.description}
            aria-invalid={Boolean(formError && !draft.description.trim())}
            onChange={(e) => onDraftChange('description', e.target.value)}
          />
        </div>

        <div className="lmia-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="lmia-corr-fix" className="lmia-label">
            Suggested correction (optional)
          </label>
          <textarea
            id="lmia-corr-fix"
            className="lmia-textarea"
            maxLength={MAX_DESCRIPTION_LENGTH}
            value={draft.proposedCorrection}
            onChange={(e) => onDraftChange('proposedCorrection', e.target.value)}
          />
        </div>

        <div className="lmia-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="lmia-corr-url" className="lmia-label">
            Official HTTPS .gov.in / .nic.in source URL (optional)
          </label>
          <input
            id="lmia-corr-url"
            type="url"
            className="lmia-input"
            placeholder="https://example.gov.in/"
            value={draft.officialSourceUrl}
            aria-invalid={Boolean(draft.officialSourceUrl.trim() && !isAllowedOfficialUrl(draft.officialSourceUrl.trim()))}
            onChange={(e) => onDraftChange('officialSourceUrl', e.target.value)}
          />
        </div>

        {combinedSensitive.length > 0 && (
          <div className="lmia-banner lmia-banner-danger" role="alert" style={{ marginTop: '0.85rem' }}>
            <span className="lmia-banner-title">Sensitive data detected:</span>
            <span>
              {combinedSensitive.join(', ')} will be automatically redacted before saving or copying.
            </span>
          </div>
        )}

        {formError && (
          <div className="lmia-banner lmia-banner-danger" role="alert" style={{ marginTop: '0.85rem' }}>
            <span>{formError}</span>
          </div>
        )}

        {statusMsg && (
          <div className="lmia-banner lmia-banner-info" role="status" style={{ marginTop: '0.85rem' }}>
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="lmia-btn-row" style={{ marginTop: '0.9rem' }}>
          <button type="button" className="lmia-btn lmia-btn-primary" onClick={handleSave}>
            Save redacted local draft
          </button>
          <button type="button" className="lmia-btn" onClick={handleCopyMarkdown}>
            Copy Markdown draft
          </button>
        </div>

        <h3 style={{ fontSize: '0.98rem', margin: '1rem 0 0.45rem' }}>
          Sanitized issue-template preview (isPublicView: false)
        </h3>
        <pre className="lmia-code-preview">{preview.markdown}</pre>
      </section>

      <section className="lmia-card" aria-labelledby="lmia-saved-drafts-heading">
        <h2 id="lmia-saved-drafts-heading" className="lmia-card-title">
          Saved local correction drafts ({savedDrafts.length})
        </h2>
        {savedDrafts.length === 0 ? (
          <div className="lmia-empty">No local correction drafts saved yet.</div>
        ) : (
          <ul className="lmia-note-list">
            {savedDrafts.map((item, idx) => (
              <li key={`${item.sourceId || 'gen'}-${idx}`} className="lmia-note-item">
                <div className="lmia-source-head">
                  <strong>{item.sourceId || 'General guide'} · {item.category}</strong>
                  <span className="lmia-badge lmia-badge-unavailable">Local only · unsubmitted</span>
                </div>
                <p style={{ margin: '0.3rem 0', fontSize: '0.9rem' }}>{item.description}</p>
                <button
                  type="button"
                  className="lmia-btn lmia-btn-sm lmia-btn-danger"
                  onClick={() => onDeleteDraft(idx)}
                >
                  Delete draft
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function PrivacyAndNotesPanel({
  consentToStoreLocally,
  storageNotice,
  privateNotes,
  onToggleConsent,
  onAddNote,
  onDeleteNote,
  onClearAllLocalData,
}) {
  const [title, setTitle] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState('');
  const [noteNotice, setNoteNotice] = useState('');

  const liveSensitive = detectSensitiveData(`${title} ${noteText}`);

  function handleSubmit(event) {
    event.preventDefault();
    if (!title.trim() && !noteText.trim()) {
      setNoteError('Enter a brief title or factual note before adding it locally.');
      setNoteNotice('');
      return;
    }
    setNoteError('');
    const result = onAddNote({ title, referenceId, noteText });
    setTitle('');
    setReferenceId('');
    setNoteText('');
    setNoteNotice(
      result?.warnings?.length
        ? `Added private note. ${result.warnings.join(' ')}`
        : 'Added private local note (excluded from all public source views and exports).',
    );
  }

  return (
    <div className="lmia-panel">
      <section className="lmia-card" aria-labelledby="lmia-storage-heading">
        <h2 id="lmia-storage-heading" className="lmia-card-title">
          Data minimization &amp; consent-gated browser storage
        </h2>
        <p className="lmia-card-subtitle">
          Everything in this guide runs client-side with zero server transmission. By default, selections, ticks, notes, and drafts live only in page memory and disappear on reload.
        </p>

        <label htmlFor="lmia-consent-toggle" className="lmia-check-item" style={{ marginBottom: '0.85rem' }}>
          <input
            id="lmia-consent-toggle"
            type="checkbox"
            className="lmia-checkbox"
            checked={consentToStoreLocally}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            <strong>Allow saving redacted drafts in this browser&apos;s localStorage</strong>
            <span className="lmia-inline-note" style={{ display: 'block' }}>
              Key: <code>chs_lmia_6893_v1</code>. Unchecking immediately deletes the stored key from this browser. Never enable on a shared or public computer.
            </span>
          </span>
        </label>

        {storageNotice && (
          <div className="lmia-banner lmia-banner-info" role="status">
            <span>{storageNotice}</span>
          </div>
        )}

        <div className="lmia-btn-row">
          <button type="button" className="lmia-btn lmia-btn-danger" onClick={onClearAllLocalData}>
            Clear all local data
          </button>
        </div>
      </section>

      <section className="lmia-card" aria-labelledby="lmia-notes-heading">
        <h2 id="lmia-notes-heading" className="lmia-card-title">
          Private case-tracking notes (never public)
        </h2>
        <p className="lmia-card-subtitle">
          Aadhaar-like numbers, PAN, IFSC, UPI IDs, emails, phone numbers, bank accounts, and OTP/passwords are automatically redacted. Reference IDs are masked to the last 4 characters.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="lmia-grid-2">
            <div className="lmia-field">
              <label htmlFor="lmia-note-title" className="lmia-label">
                Short label
              </label>
              <input
                id="lmia-note-title"
                type="text"
                className="lmia-input"
                maxLength={100}
                placeholder="e.g., Called Tehsil desk for copy"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="lmia-field">
              <label htmlFor="lmia-note-ref" className="lmia-label">
                Official docket / receipt ID (masked to last 4)
              </label>
              <input
                id="lmia-note-ref"
                type="text"
                className="lmia-input"
                maxLength={MAX_REF_LENGTH}
                placeholder="e.g., MUT20269876"
                value={referenceId}
                onChange={(e) => setReferenceId(e.target.value)}
              />
            </div>
          </div>

          <div className="lmia-field" style={{ marginTop: '0.8rem' }}>
            <label htmlFor="lmia-note-body" className="lmia-label">
              Factual follow-up note
            </label>
            <textarea
              id="lmia-note-body"
              className="lmia-textarea"
              maxLength={MAX_NOTE_LENGTH}
              placeholder="Do not enter Aadhaar, PAN, OTP, PIN, passwords, or bank numbers."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
          </div>

          {liveSensitive.length > 0 && (
            <div className="lmia-banner lmia-banner-danger" role="alert" style={{ marginTop: '0.75rem' }}>
              <span className="lmia-banner-title">Redaction warning:</span>
              <span>
                Detected {liveSensitive.map((f) => f.label).join(', ')}. Sensitive values will be stripped automatically before saving.
              </span>
            </div>
          )}

          {noteError && (
            <p className="lmia-error-text" role="alert" style={{ marginTop: '0.6rem' }}>
              {noteError}
            </p>
          )}
          {noteNotice && (
            <div className="lmia-banner lmia-banner-success" role="status" style={{ marginTop: '0.75rem' }}>
              <span>{noteNotice}</span>
            </div>
          )}

          <div className="lmia-btn-row" style={{ marginTop: '0.85rem' }}>
            <button type="submit" className="lmia-btn lmia-btn-primary">
              Add private note
            </button>
          </div>
        </form>

        <h3 style={{ fontSize: '0.98rem', margin: '1.1rem 0 0.55rem' }}>
          Stored notes ({privateNotes.length})
        </h3>
        {privateNotes.length === 0 ? (
          <div className="lmia-empty">No private notes added in this session.</div>
        ) : (
          <ul className="lmia-note-list">
            {privateNotes.map((note) => (
              <li key={note.id} className="lmia-note-item">
                <div className="lmia-source-head">
                  <strong>{note.title}</strong>
                  <span className="lmia-badge lmia-badge-unavailable">Private · non-public</span>
                </div>
                {note.referenceId && (
                  <p className="lmia-inline-note">
                    Masked ref: <code>{note.referenceId}</code>
                  </p>
                )}
                {note.noteText && <p style={{ margin: '0.3rem 0', fontSize: '0.9rem' }}>{note.noteText}</p>}
                <button
                  type="button"
                  className="lmia-btn lmia-btn-sm lmia-btn-danger"
                  onClick={() => onDeleteNote(note.id)}
                >
                  Delete note
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
