/**
 * @file GuidePanels.jsx
 * @description Modular accessible panels for the Public Employment Guarantee
 * Job Card and Wage Delay Resolution Guide (#7299):
 * - PathwayPanel (citizen routing, statutory transition, 15-day & 0.05%/day estimators)
 * - ChecklistPanel (branched evidence & verification checklists, privacy notes, exports)
 * - SourcesPanel (filterable official source registry with provenance & freshness badges)
 * - EscalationPanel (local authority ladder, glossary, companion tools)
 * - AdminMaintenancePanel (administrator review queue, SLA dashboard, correction draft builder)
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITATIVE_SOURCES,
  GLOSSARY_TERMS,
  STATUTORY_TRANSITION_NOTE,
} from './catalog.js';
import {
  buildAdminMaintenanceCsv,
  buildChecklistCsv,
  buildMaintenanceSummary,
  buildPlainTextSummary,
  filterSources,
} from './engine.js';
import {
  maskReferenceCode,
  redactSensitiveText,
  sanitizeDraftNote,
} from './privacy.js';
import {
  ADMIN_REVIEW_STATUSES,
  CORRECTION_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  validateAdminDraft,
  validateOfficialUrl,
} from './schema.js';

const QUALITY_BADGE_LABELS = Object.freeze({
  complete: 'Verified',
  current: 'Verified Current',
  due_soon: 'Due Soon',
  incomplete: 'Incomplete / Unverified',
  conflicting: 'Conflicting Practice',
  unavailable: 'Unavailable',
  outdated: 'Outdated',
  expired: 'Expired',
  superseded: 'Superseded',
});

function formatEnumLabel(value = '') {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function triggerDownload(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export function ProvenanceBadge({ status }) {
  const safeKey = QUALITY_BADGE_LABELS[status] ? status : 'incomplete';
  return (
    <span className={`peg-badge peg-badge--${safeKey}`}>
      {QUALITY_BADGE_LABELS[safeKey]}
    </span>
  );
}

function OfficialSourceLink({ url, label }) {
  const safeHref = validateOfficialUrl(url);
  if (!safeHref) {
    return (
      <span className="peg-muted-tag">Official URL unavailable / not allowlisted</span>
    );
  }
  return (
    <a
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      className="peg-ext-link"
    >
      {label || 'Open official portal'} <span aria-hidden="true">↗</span>
      <span className="peg-sr-only"> (opens in new tab)</span>
    </a>
  );
}

export function PathwayPanel({
  route,
  state,
  onFieldChange,
  workDemandEval,
  wageDelayEval,
}) {
  return (
    <section aria-labelledby="peg-pathway-heading" className="peg-panel">
      <div className="peg-callout peg-callout--transition" role="note">
        <strong>{STATUTORY_TRANSITION_NOTE.headline}</strong>
        <p>{STATUTORY_TRANSITION_NOTE.summary}</p>
      </div>

      {route.alerts.map((alert, idx) => (
        <div
          key={`${alert.level}-${idx}`}
          className={`peg-callout peg-callout--${alert.level}`}
          role="status"
        >
          {alert.text}
        </div>
      ))}

      <div className="peg-card">
        <div className="peg-card__header">
          <h2 id="peg-pathway-heading">{route.trackInfo.title}</h2>
          <ProvenanceBadge status={route.state.dataQuality} />
        </div>
        <p>{route.trackInfo.plainSummary}</p>

        <dl className="peg-meta-grid">
          <div>
            <dt>Jurisdiction</dt>
            <dd>
              {route.state.name} ({route.state.code})
            </dd>
          </div>
          <div>
            <dt>Statutory Fee</dt>
            <dd>{route.trackInfo.fee}</dd>
          </div>
          <div>
            <dt>Sourced Timeline</dt>
            <dd>{route.trackInfo.statutoryTimeline}</dd>
          </div>
          <div>
            <dt>First Local Authority</dt>
            <dd>{route.state.localAuthorityLabel}</dd>
          </div>
          <div>
            <dt>Block / Taluka Escalation</dt>
            <dd>{route.state.blockAuthorityLabel}</dd>
          </div>
          <div>
            <dt>Social Audit Unit</dt>
            <dd>{route.state.sauName}</dd>
          </div>
        </dl>

        <h3>Action steps</h3>
        <ol className="peg-step-list">
          {route.trackInfo.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </div>

      <div className="peg-two-col">
        <div className="peg-card">
          <h3>Work Demand 15-Day Estimator (Indicative)</h3>
          <p className="peg-helper">
            Check the 15-day statutory deadline from your dated written work demand receipt.
          </p>
          <div className="peg-field">
            <label htmlFor="peg-app-date">Written work demand receipt date (YYYY-MM-DD)</label>
            <input
              id="peg-app-date"
              type="date"
              value={state.applicationDate}
              onChange={(e) => onFieldChange('applicationDate', e.target.value)}
              aria-invalid={Boolean(state.applicationDate && !workDemandEval.valid)}
              aria-describedby="peg-app-date-msg"
            />
          </div>
          <div id="peg-app-date-msg" aria-live="polite">
            {state.applicationDate && !workDemandEval.valid && (
              <p className="peg-error-text">{workDemandEval.errors.applicationDate}</p>
            )}
            {workDemandEval.valid && workDemandEval.result && (
              <div className="peg-result-box">
                <p>
                  <strong>15-day due date:</strong> {workDemandEval.result.dueDate}
                </p>
                <p>
                  <strong>Allowance trigger date:</strong>{' '}
                  {workDemandEval.result.allowanceTriggerDate}
                </p>
                <p>
                  <strong>Status:</strong>{' '}
                  {workDemandEval.result.overdueDays > 0
                    ? `${workDemandEval.result.overdueDays} day(s) past day 15 — eligible to inquire/claim unemployment allowance.`
                    : `${workDemandEval.result.daysRemaining} day(s) remaining in initial 15-day window.`}
                </p>
                <p className="peg-helper">{workDemandEval.result.note}</p>
              </div>
            )}
          </div>
        </div>

        <div className="peg-card">
          <h3>Wage Delay &amp; 0.05%/Day Compensation Estimator</h3>
          <p className="peg-helper">
            Indicative calculation from muster-roll closure date. Enter the exact unpaid amount from
            your wage list / FTO — do not rely on expired prior-year daily wage rates.
          </p>
          <div className="peg-field">
            <label htmlFor="peg-mr-date">Muster-roll closure date</label>
            <input
              id="peg-mr-date"
              type="date"
              value={state.mrClosureDate}
              onChange={(e) => onFieldChange('mrClosureDate', e.target.value)}
              aria-invalid={Boolean(wageDelayEval && state.mrClosureDate && wageDelayEval.errors.mrClosureDate)}
            />
          </div>
          <div className="peg-field">
            <label htmlFor="peg-pay-date">Actual payment date (optional, leave blank if unpaid)</label>
            <input
              id="peg-pay-date"
              type="date"
              value={state.paymentDate}
              onChange={(e) => onFieldChange('paymentDate', e.target.value)}
              aria-invalid={Boolean(wageDelayEval && state.paymentDate && wageDelayEval.errors.paymentDate)}
            />
          </div>
          <div className="peg-field">
            <label htmlFor="peg-unpaid-amt">Unpaid wage amount (INR)</label>
            <input
              id="peg-unpaid-amt"
              type="number"
              min="1"
              step="0.01"
              inputMode="decimal"
              placeholder="e.g. 4200"
              value={state.unpaidAmount}
              onChange={(e) => onFieldChange('unpaidAmount', e.target.value)}
              aria-invalid={Boolean(wageDelayEval && state.unpaidAmount && wageDelayEval.errors.unpaidAmount)}
            />
          </div>
          <div aria-live="polite">
            {(state.mrClosureDate || state.unpaidAmount || state.paymentDate) &&
              !wageDelayEval.valid && (
                <ul className="peg-error-list">
                  {Object.values(wageDelayEval.errors).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            {wageDelayEval.valid && wageDelayEval.result && (
              <div className="peg-result-box">
                <p>
                  <strong>15-day disbursement due:</strong> {wageDelayEval.result.dueDate}
                </p>
                <p>
                  <strong>Days delayed beyond day 15:</strong> {wageDelayEval.result.delayDays}{' '}
                  day(s) (as of {wageDelayEval.result.asOfDate})
                </p>
                <p>
                  <strong>Indicative compensation (0.05%/day):</strong> INR{' '}
                  {wageDelayEval.result.estimatedCompensation.toFixed(2)}
                </p>
                <p className="peg-helper">{wageDelayEval.result.note}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="peg-card">
        <h3>Official records &amp; sources for this pathway</h3>
        <div className="peg-source-mini-grid">
          {route.sources.map((src) => (
            <article key={src.id} className="peg-source-mini">
              <div className="peg-source-mini__top">
                <strong>{src.title}</strong>
                <ProvenanceBadge status={src.freshness.status} />
              </div>
              <p className="peg-helper">
                {src.authority} · Last verified:{' '}
                {src.lastVerifiedDate ? src.lastVerifiedDate : 'Not verified'}
              </p>
              {src.caveat && <p className="peg-caveat">{src.caveat}</p>}
              <OfficialSourceLink url={src.sourceUrl} label="Visit official source" />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ChecklistPanel({
  route,
  state,
  evidenceChecklist,
  verifyChecklist,
  workDemandResult,
  wageDelayResult,
  onToggleDoc,
  onToggleVerify,
  onFieldChange,
  onAnnounce,
}) {
  const [downloadStatus, setDownloadStatus] = useState('');
  const noteCheck = useMemo(() => sanitizeDraftNote(state.personalNotes), [state.personalNotes]);
  const maskedRef = useMemo(() => maskReferenceCode(state.maskedRefInput), [state.maskedRefInput]);

  const docsChecked = evidenceChecklist.filter((d) => d.checked).length;
  const verifyChecked = verifyChecklist.filter((c) => c.checked).length;

  const handleDownloadTxt = () => {
    const content = buildPlainTextSummary({
      route,
      evidenceChecklist,
      verifyChecklist,
      maskedRefInput: state.maskedRefInput,
      personalNotes: state.personalNotes,
      workDemandResult,
      wageDelayResult,
    });
    const ok = triggerDownload(
      content,
      'employment-guarantee-summary.txt',
      'text/plain;charset=utf-8'
    );
    const msg = ok
      ? 'Downloaded redacted plain-text summary.'
      : 'Browser blocked download; use Print summary instead.';
    setDownloadStatus(msg);
    onAnnounce(msg);
  };

  const handleDownloadCsv = () => {
    const csv = buildChecklistCsv(evidenceChecklist, state.maskedRefInput);
    const ok = triggerDownload(
      csv,
      'employment-guarantee-checklist.csv',
      'text/csv;charset=utf-8'
    );
    const msg = ok
      ? 'Downloaded formula-safe CSV checklist.'
      : 'Browser blocked CSV download.';
    setDownloadStatus(msg);
    onAnnounce(msg);
  };

  return (
    <section aria-labelledby="peg-checklist-heading" className="peg-panel">
      <div className="peg-card">
        <h2 id="peg-checklist-heading">Documents &amp; Evidence Checklist</h2>
        <p className="peg-helper">
          Checklist adapts to your workflow track and household category ({docsChecked}/
          {evidenceChecklist.length} checked). Do not upload files here — keep originals safely at
          home.
        </p>

        <ul className="peg-checklist">
          {evidenceChecklist.map((doc) => (
            <li key={doc.id} className="peg-checklist__item">
              <label htmlFor={`doc-${doc.id}`}>
                <input
                  id={`doc-${doc.id}`}
                  type="checkbox"
                  checked={doc.checked}
                  onChange={() => onToggleDoc(doc.id)}
                />
                <span>
                  <strong>{doc.label}</strong>{' '}
                  <span className="peg-tag">{doc.required ? 'Key evidence' : 'Optional / situational'}</span>
                  <span className="peg-checklist__note">{doc.note}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="peg-card">
        <h3>Muster-Roll &amp; Process Verification Checkpoints ({verifyChecked}/{verifyChecklist.length})</h3>
        <ul className="peg-checklist">
          {verifyChecklist.map((item) => (
            <li key={item.id} className="peg-checklist__item">
              <label htmlFor={`chk-${item.id}`}>
                <input
                  id={`chk-${item.id}`}
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleVerify(item.id)}
                />
                <span>{item.label}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="peg-card">
        <h3>Local Private Notes (Redacted &amp; Browser-Only)</h3>
        <div className="peg-field">
          <label htmlFor="peg-masked-ref">
            Optional Job Card / Muster-Roll / Grievance Reference (auto-masked on export)
          </label>
          <input
            id="peg-masked-ref"
            type="text"
            autoComplete="off"
            placeholder="e.g. last 4 digits only"
            value={state.maskedRefInput}
            onChange={(e) => onFieldChange('maskedRefInput', e.target.value)}
          />
          {maskedRef && (
            <span className="peg-helper">Displayed/exported masked as: <code>{maskedRef}</code></span>
          )}
        </div>

        <div className="peg-field">
          <label htmlFor="peg-notes">
            Personal notes (avoid Aadhaar, bank/IFSC, phone, full Job Card IDs, or names)
          </label>
          <textarea
            id="peg-notes"
            rows={4}
            value={state.personalNotes}
            onChange={(e) => onFieldChange('personalNotes', e.target.value)}
            placeholder="Note receipt dates, Block office visit dates, or Social Audit agenda items…"
          />
        </div>

        {noteCheck.findings.length > 0 && (
          <div className="peg-callout peg-callout--warning" role="alert">
            <strong>Sensitive detail detected — automatically redacted when saved/exported:</strong>{' '}
            {noteCheck.findings.map((f) => f.label).join(', ')}.
          </div>
        )}

        <div className="peg-btn-row">
          <button type="button" className="peg-btn peg-btn--primary" onClick={handleDownloadTxt}>
            Download redacted summary (.txt)
          </button>
          <button type="button" className="peg-btn" onClick={handleDownloadCsv}>
            Export checklist (.csv)
          </button>
        </div>
        {downloadStatus && (
          <p className="peg-helper" role="status">
            {downloadStatus}
          </p>
        )}
      </div>
    </section>
  );
}

export function SourcesPanel({ referenceDate = DEFAULT_REFERENCE_DATE }) {
  const [quality, setQuality] = useState('all');
  const [tier, setTier] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterSources(AUTHORITATIVE_SOURCES, { quality, tier, query }, referenceDate),
    [quality, tier, query, referenceDate]
  );

  return (
    <section aria-labelledby="peg-sources-heading" className="peg-panel">
      <div className="peg-card">
        <h2 id="peg-sources-heading">Official Sources &amp; Verification Registry</h2>
        <p className="peg-helper">
          Every rule, deadline, and authority link is mapped to an allowlisted HTTPS{' '}
          <code>.gov.in</code> or <code>.nic.in</code> source with jurisdiction and last-verified
          date (reference date: {referenceDate}). Missing, conflicting, outdated, expired,
          unavailable, and superseded items are shown transparently.
        </p>

        <div className="peg-filter-bar">
          <div className="peg-field">
            <label htmlFor="peg-src-quality">Data quality / status</label>
            <select
              id="peg-src-quality"
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
            >
              <option value="all">All statuses ({AUTHORITATIVE_SOURCES.length})</option>
              <option value="complete">Verified / Complete</option>
              <option value="incomplete">Incomplete / Unverified</option>
              <option value="conflicting">Conflicting Practice</option>
              <option value="unavailable">Unavailable</option>
              <option value="outdated">Outdated</option>
              <option value="expired">Expired</option>
              <option value="superseded">Superseded</option>
            </select>
          </div>

          <div className="peg-field">
            <label htmlFor="peg-src-tier">Authority tier</label>
            <select id="peg-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State</option>
            </select>
          </div>

          <div className="peg-field">
            <label htmlFor="peg-src-query">Search sources</label>
            <input
              id="peg-src-query"
              type="search"
              placeholder="e.g. Kerala, Ombudsperson, RTI…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="peg-empty-box" role="status">
            <p>No official source records match the current filters.</p>
            <button
              type="button"
              className="peg-btn"
              onClick={() => {
                setQuality('all');
                setTier('all');
                setQuery('');
              }}
            >
              Reset source filters
            </button>
          </div>
        ) : (
          <div className="peg-table-wrap">
            <table className="peg-table">
              <thead>
                <tr>
                  <th scope="col">Source &amp; Authority</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Link</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((src) => (
                  <tr key={src.id}>
                    <td>
                      <strong>{src.title}</strong>
                      <div className="peg-helper">
                        {src.authority} · <em>{src.ruleVersion}</em>
                      </div>
                      {src.caveat && <div className="peg-caveat">{src.caveat}</div>}
                    </td>
                    <td>{src.jurisdiction}</td>
                    <td>
                      <ProvenanceBadge status={src.dataQuality} />
                      <div className="peg-helper">{src.freshness.label}</div>
                    </td>
                    <td>{src.lastVerifiedDate || 'Not verified'}</td>
                    <td>
                      <OfficialSourceLink url={src.sourceUrl} label="Open" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export function EscalationPanel({ route }) {
  return (
    <section aria-labelledby="peg-escalation-heading" className="peg-panel">
      <div className="peg-card">
        <h2 id="peg-escalation-heading">Authority Routing &amp; Escalation Ladder</h2>
        <p className="peg-helper">
          Free-of-cost grievance progression for {route.state.name}. Always keep dated written
          acknowledgements at each tier before escalating.
        </p>

        <ol className="peg-ladder">
          {route.escalationChain.map((item) => (
            <li key={item.step} className="peg-ladder__item">
              <div className="peg-ladder__step" aria-hidden="true">
                {item.step}
              </div>
              <div>
                <h3>{item.level}</h3>
                <p>{item.role}</p>
                <p className="peg-helper">
                  <strong>Expected action:</strong> {item.expectedAction}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="peg-card">
        <h3>Related Civic Help Setu tools</h3>
        <ul className="peg-link-list">
          <li>
            <Link to="/mgnrega-evidence">Wage Delay &amp; MGNREGA Evidence Workspace</Link>
          </li>
          <li>
            <Link to="/learn/social-audit-finding-follow-up-corrective-action-register">
              Social Audit Finding Follow-Up &amp; Corrective Action Register (#6952)
            </Link>
          </li>
        </ul>
      </div>

      <div className="peg-card">
        <h3>Plain-Language Glossary</h3>
        <dl className="peg-glossary">
          {GLOSSARY_TERMS.map((entry) => (
            <div key={entry.term}>
              <dt>{entry.term}</dt>
              <dd>{entry.definition}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function AdminMaintenancePanel({
  adminReviewMap,
  onUpdateAdminReview,
  onAnnounce,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [onlyNeedsAttention, setOnlyNeedsAttention] = useState(true);
  const [draft, setDraft] = useState({
    sourceId: 'src-ombudsperson-guidelines',
    category: 'statutory_transition',
    reviewStatus: 'needs_check',
    suggestedUrl: '',
    verifiedDate: '',
    description: '',
  });
  const [draftErrors, setDraftErrors] = useState({});
  const [draftSavedOutput, setDraftSavedOutput] = useState('');

  const summary = useMemo(
    () => buildMaintenanceSummary(AUTHORITATIVE_SOURCES, adminReviewMap, referenceDate),
    [adminReviewMap, referenceDate]
  );

  const visibleRows = useMemo(
    () =>
      onlyNeedsAttention
        ? summary.rows.filter((r) => r.freshness.needsAdminAttention)
        : summary.rows,
    [summary.rows, onlyNeedsAttention]
  );

  const handleExportCsv = () => {
    const csv = buildAdminMaintenanceCsv(summary.rows);
    const ok = triggerDownload(csv, 'peg-source-maintenance-queue.csv', 'text/csv;charset=utf-8');
    onAnnounce(ok ? 'Exported source maintenance CSV.' : 'Browser blocked CSV export.');
  };

  const handleSubmitDraft = (event) => {
    event.preventDefault();
    const check = validateAdminDraft(draft);
    if (!check.valid) {
      setDraftErrors(check.errors);
      setDraftSavedOutput('');
      onAnnounce('Please fix the validation errors in the source update draft.');
      return;
    }

    setDraftErrors({});
    const cleanDesc = redactSensitiveText(check.cleaned.description, {
      max: 1500,
      multiline: true,
    });
    const record = {
      id: `draft-${check.cleaned.sourceId}`,
      sourceId: check.cleaned.sourceId,
      category: check.cleaned.category,
      reviewStatus: check.cleaned.reviewStatus,
      suggestedUrl: check.cleaned.suggestedUrl || null,
      verifiedDate: check.cleaned.verifiedDate || null,
      description: cleanDesc,
      createdAt: referenceDate,
      localStagingOnly: true,
    };

    onUpdateAdminReview(check.cleaned.sourceId, {
      status: check.cleaned.reviewStatus,
      note: cleanDesc.slice(0, 200),
      updatedAt: referenceDate,
    });

    setDraftSavedOutput(JSON.stringify(record, null, 2));
    onAnnounce('Source maintenance draft validated and staged locally (no server write).');
  };

  return (
    <section aria-labelledby="peg-admin-heading" className="peg-panel">
      <div className="peg-callout peg-callout--info" role="note">
        <strong>Administrator Data Maintenance View (Local Staging Only)</strong>
        <p>
          Designed for content maintainers verifying statutory updates, state circulars, and broken
          links. Changes are staged strictly in your browser — there is no backend write API. Export
          CSV/JSON to submit through pull-request review.
        </p>
      </div>

      <div className="peg-kpi-grid" aria-label="Source catalog freshness summary">
        <div className="peg-kpi">
          <span>Total Sources</span>
          <strong>{summary.counts.total}</strong>
        </div>
        <div className="peg-kpi">
          <span>Needs Review</span>
          <strong>{summary.counts.needsAttention}</strong>
        </div>
        <div className="peg-kpi">
          <span>Outdated / Expired</span>
          <strong>{summary.counts.outdatedOrExpired}</strong>
        </div>
        <div className="peg-kpi">
          <span>Incomplete / Conflict / Unavail.</span>
          <strong>{summary.counts.incompleteConflictingUnavailable}</strong>
        </div>
        <div className="peg-kpi">
          <span>Superseded</span>
          <strong>{summary.counts.superseded}</strong>
        </div>
        <div className="peg-kpi">
          <span>Staged Verified</span>
          <strong>{summary.counts.stagedVerified}</strong>
        </div>
      </div>

      <div className="peg-card">
        <div className="peg-card__header">
          <h2 id="peg-admin-heading">Source Review Queue</h2>
          <div className="peg-btn-row">
            <label className="peg-inline-check" htmlFor="peg-admin-only-attention">
              <input
                id="peg-admin-only-attention"
                type="checkbox"
                checked={onlyNeedsAttention}
                onChange={(e) => setOnlyNeedsAttention(e.target.checked)}
              />
              Show only records needing attention
            </label>
            <button type="button" className="peg-btn" onClick={handleExportCsv}>
              Export queue (.csv)
            </button>
          </div>
        </div>

        <div className="peg-table-wrap">
          <table className="peg-table">
            <thead>
              <tr>
                <th scope="col">Source ID &amp; Title</th>
                <th scope="col">Freshness</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Staged Review Status</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ source, freshness, staged }) => {
                const currentStatus = staged?.status || 'needs_check';
                return (
                  <tr key={source.id}>
                    <td>
                      <code>{source.id}</code>
                      <div>{source.title}</div>
                      {staged?.note && (
                        <div className="peg-helper">Staged note: {staged.note}</div>
                      )}
                    </td>
                    <td>
                      <ProvenanceBadge status={freshness.status} />
                      <div className="peg-helper">
                        {freshness.reviewDueDate ? `Due: ${freshness.reviewDueDate}` : freshness.label}
                      </div>
                    </td>
                    <td>{source.lastVerifiedDate || 'Not verified'}</td>
                    <td>
                      <label htmlFor={`review-${source.id}`} className="peg-sr-only">
                        Review status for {source.id}
                      </label>
                      <select
                        id={`review-${source.id}`}
                        value={currentStatus}
                        onChange={(e) =>
                          onUpdateAdminReview(source.id, {
                            status: e.target.value,
                            note: staged?.note || '',
                            updatedAt: referenceDate,
                          })
                        }
                      >
                        {ADMIN_REVIEW_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {formatEnumLabel(st)}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="peg-card">
        <h3>Create Source Update / Correction Draft</h3>
        <form onSubmit={handleSubmitDraft} noValidate>
          <div className="peg-two-col">
            <div className="peg-field">
              <label htmlFor="peg-draft-source">Source record</label>
              <select
                id="peg-draft-source"
                value={draft.sourceId}
                onChange={(e) => setDraft((d) => ({ ...d, sourceId: e.target.value }))}
              >
                {AUTHORITATIVE_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.title}
                  </option>
                ))}
              </select>
              {draftErrors.sourceId && <p className="peg-error-text">{draftErrors.sourceId}</p>}
            </div>

            <div className="peg-field">
              <label htmlFor="peg-draft-cat">Maintenance category</label>
              <select
                id="peg-draft-cat"
                value={draft.category}
                onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
              >
                {CORRECTION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {formatEnumLabel(c)}
                  </option>
                ))}
              </select>
              {draftErrors.category && <p className="peg-error-text">{draftErrors.category}</p>}
            </div>

            <div className="peg-field">
              <label htmlFor="peg-draft-url">
                Suggested official URL (HTTPS .gov.in / .nic.in allowlist only)
              </label>
              <input
                id="peg-draft-url"
                type="url"
                placeholder="https://nrega.dord.gov.in/..."
                value={draft.suggestedUrl}
                onChange={(e) => setDraft((d) => ({ ...d, suggestedUrl: e.target.value }))}
                aria-invalid={Boolean(draftErrors.suggestedUrl)}
              />
              {draftErrors.suggestedUrl && (
                <p className="peg-error-text">{draftErrors.suggestedUrl}</p>
              )}
            </div>

            <div className="peg-field">
              <label htmlFor="peg-draft-date">Verified date (optional YYYY-MM-DD)</label>
              <input
                id="peg-draft-date"
                type="date"
                value={draft.verifiedDate}
                onChange={(e) => setDraft((d) => ({ ...d, verifiedDate: e.target.value }))}
                aria-invalid={Boolean(draftErrors.verifiedDate)}
              />
              {draftErrors.verifiedDate && (
                <p className="peg-error-text">{draftErrors.verifiedDate}</p>
              )}
            </div>
          </div>

          <div className="peg-field">
            <label htmlFor="peg-draft-desc">
              Verification summary / correction note (min. 20 chars)
            </label>
            <textarea
              id="peg-draft-desc"
              rows={3}
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              aria-invalid={Boolean(draftErrors.description)}
              placeholder="Note circular number, observed change, conflicting rule, or link failure…"
            />
            {draftErrors.description && (
              <p className="peg-error-text">{draftErrors.description}</p>
            )}
          </div>

          <div className="peg-field">
            <label htmlFor="peg-draft-status">Staged review status</label>
            <select
              id="peg-draft-status"
              value={draft.reviewStatus}
              onChange={(e) => setDraft((d) => ({ ...d, reviewStatus: e.target.value }))}
            >
              {ADMIN_REVIEW_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {formatEnumLabel(st)}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="peg-btn peg-btn--primary">
            Validate &amp; stage draft locally
          </button>
        </form>

        {draftSavedOutput && (
          <div className="peg-result-box peg-spacer-top" role="status">
            <strong>Staged JSON draft (local only — copy into PR review):</strong>
            <pre className="peg-code-pre">{draftSavedOutput}</pre>
          </div>
        )}
      </div>
    </section>
  );
}
