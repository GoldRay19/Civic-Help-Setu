/**
 * @file CitizenPanels.jsx
 * @description Accessible citizen panels for the Women SHG Credit Linkage &
 * Subsidy Navigator (#7296): Workflow Router, Schemes & Lenders, Checklist &
 * Follow-Up, Grievance Draft Builder, and Official Sources & Glossary.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CHECKLIST_ITEMS,
  GLOSSARY,
  LENDER_TYPES,
  STATES,
} from './catalog.js';
import {
  buildGrievanceDraft,
  calculateChecklistReadiness,
  filterRecords,
  routeShgWorkflow,
} from './engine.js';
import { cleanPortalUrlForShare, isSafeHttpsUrl } from './privacy.js';
import { RECORD_CATEGORIES, RECORD_STATUSES } from './schema.js';
import {
  GRIEVANCE_ISSUE_OPTIONS,
  SHG_STAGE_OPTIONS,
  STATUS_BADGE_LABELS,
} from './uiConstants.js';

const STATUS_PREFIX = Object.freeze({
  verified: '✓',
  conflicting: '⚠',
  expired: '✕',
  stale: '◷',
  unverified: '?',
  unavailable: '⊘',
  historical: '◴',
});

export function StatusBadge({ status }) {
  const safe = STATUS_BADGE_LABELS[status] ? status : 'unverified';
  return (
    <span className={`shg-badge shg-badge--${safe}`}>
      <span aria-hidden="true">{STATUS_PREFIX[safe]}</span>
      <span>{STATUS_BADGE_LABELS[safe]}</span>
    </span>
  );
}

function RecordCard({ record }) {
  const status = record.effectiveStatus || record.status;
  const href = isSafeHttpsUrl(record.sourceUrl) ? record.sourceUrl : '';
  return (
    <article className="shg-record-card">
      <div className="shg-record-header">
        <h4>{record.title}</h4>
        <StatusBadge status={status} />
      </div>
      <p>{record.summary}</p>
      {record.quote && (
        <blockquote className="shg-quote">
          “{record.quote}”
          {record.locator ? ` — ${record.locator}` : ''}
        </blockquote>
      )}
      {record.transparencyNote && (
        <p className="shg-muted">
          <strong>Transparency note:</strong> {record.transparencyNote}
        </p>
      )}
      <div className="shg-meta-row">
        <span>
          <strong>Jurisdiction:</strong> {record.jurisdiction}
        </span>
        <span>
          <strong>Authority:</strong> {record.authority}
        </span>
        <span>
          <strong>Last verified:</strong> {record.lastVerifiedDate || 'Not recorded'}
        </span>
        {record.periodEndsOn && (
          <span>
            <strong>Period ends:</strong> {record.periodEndsOn}
          </span>
        )}
      </div>
      {href ? (
        <div className="shg-meta-row">
          <a
            className="shg-link"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            Official source ({cleanPortalUrlForShare(href)})
          </a>
        </div>
      ) : (
        <p className="shg-muted" style={{ marginBottom: 0 }}>
          <em>No verified official link available in read sources.</em>
        </p>
      )}
    </article>
  );
}

export function WorkflowRouterPanel({
  records,
  stateCode,
  setStateCode,
  areaType,
  setAreaType,
  stage,
  setStage,
  lenderId,
  setLenderId,
  asOfDate,
}) {
  const result = useMemo(
    () =>
      routeShgWorkflow({
        stateCode,
        areaType,
        stage,
        lenderId,
        records,
        asOfDate,
      }),
    [stateCode, areaType, stage, lenderId, records, asOfDate]
  );

  return (
    <section aria-labelledby="shg-router-heading">
      <div className="shg-card">
        <h2 id="shg-router-heading">Jurisdiction-Aware SHG Workflow Router</h2>
        <p className="shg-muted">
          Select your state/UT, area type, current goal, and lender type to see
          applicable rules, caveats, official portals, and follow-up steps.
        </p>

        <div className="shg-grid shg-grid--2">
          <div className="shg-field">
            <label htmlFor="shg-state-select">State / Union Territory</label>
            <select
              id="shg-state-select"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
            >
              {STATES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="shg-field">
            <label htmlFor="shg-area-select">Area Type</label>
            <select
              id="shg-area-select"
              value={areaType}
              onChange={(e) => setAreaType(e.target.value)}
            >
              <option value="rural">Rural (DAY-NRLM check)</option>
              <option value="urban">Urban (DAY-NULM check)</option>
            </select>
          </div>

          <div className="shg-field">
            <label htmlFor="shg-stage-select">What do you need help with?</label>
            <select
              id="shg-stage-select"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              {SHG_STAGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="shg-field">
            <label htmlFor="shg-lender-select">Lender Type (for bank linkage)</label>
            <select
              id="shg-lender-select"
              value={lenderId}
              onChange={(e) => setLenderId(e.target.value)}
            >
              {LENDER_TYPES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {result.alerts.map((alert, idx) => (
        <div
          key={`${alert.title}-${idx}`}
          className={`shg-banner shg-banner--${alert.level}`}
          role={alert.level === 'warning' ? 'alert' : 'note'}
        >
          <h3>{alert.title}</h3>
          <p>{alert.message}</p>
        </div>
      ))}

      <div className="shg-grid shg-grid--2">
        <div className="shg-card">
          <h3>
            Recommended Route: {result.activeProgramme} · {result.state.name}
          </h3>
          <ol className="shg-steps">
            {result.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="shg-card">
          <div className="shg-record-header">
            <h3>Official Mission &amp; Portal Route</h3>
            <StatusBadge status={result.portalLink.status} />
          </div>
          <p>
            <strong>{result.portalLink.label}</strong>
          </p>
          <p className="shg-muted">{result.portalLink.note}</p>
          {isSafeHttpsUrl(result.portalLink.url) && (
            <p>
              <a
                className="shg-link"
                href={result.portalLink.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open {result.portalLink.url}
              </a>
            </p>
          )}
          <hr style={{ border: 0, borderTop: '1px solid var(--shg-border)', margin: '0.85rem 0' }} />
          <p className="shg-muted" style={{ marginBottom: '0.35rem' }}>
            <strong>Selected Lender ({result.lender.name}):</strong>{' '}
            {result.lender.appraisalNote}
          </p>
          <p className="shg-muted" style={{ marginBottom: 0 }}>
            <strong>Fee status:</strong>{' '}
            <StatusBadge status={result.lender.feeStatus} /> {result.lender.feeNote}
          </p>
        </div>
      </div>

      <div className="shg-card">
        <h3>Source-Grounded Rules for This Selection</h3>
        {result.scopedRecords.length === 0 ? (
          <EmptyState
            compact
            title="No state-specific rules indexed for this stage"
            message="Use the Official Sources tab to review central DAY-NRLM, PMFME, and grievance records, and confirm local terms directly with your Block Mission office or ULB."
          />
        ) : (
          <div className="shg-record-list">
            {result.scopedRecords.map((rec) => (
              <RecordCard key={rec.id} record={rec} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function SchemesAndLendersPanel({ records }) {
  const highlighted = records.filter((r) =>
    ['credit_support', 'bank_linkage', 'subsidy'].includes(r.category)
  );

  return (
    <section aria-labelledby="shg-schemes-heading">
      <div className="shg-card">
        <h2 id="shg-schemes-heading">
          Scheme Contrast: Group Corpus vs Loan Subvention vs Subsidy
        </h2>
        <div className="shg-table-wrap">
          <table className="shg-table">
            <thead>
              <tr>
                <th scope="col">Support Type</th>
                <th scope="col">Who Receives It</th>
                <th scope="col">Repayable?</th>
                <th scope="col">Key Source Figure &amp; Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>DAY-NRLM Revolving Fund (RF)</strong></td>
                <td>Eligible rural SHG practising Panchasutra</td>
                <td>No — stays with SHG as group corpus</td>
                <td>
                  <StatusBadge status="conflicting" /> ₹20,000–₹30,000 (2025/2026 PIB) vs ₹10,000–₹15,000 (Dec 2023 explainer).
                </td>
              </tr>
              <tr>
                <td><strong>DAY-NRLM Community Investment Fund (CIF)</strong></td>
                <td>SHG federations (VO / CLF) for member MCPs</td>
                <td>Yes — group loan repaid up the SHG→VO→CLF chain</td>
                <td>
                  <StatusBadge status="verified" /> Up to ₹2.50 lakh/SHG (Aug 2026 PIB). Historical note: ₹50k–₹1.10L.
                </td>
              </tr>
              <tr>
                <td><strong>SHG Bank Loan Interest Subvention</strong></td>
                <td>SHG borrowing from a participating bank</td>
                <td>Yes — full loan MUST be repaid</td>
                <td>
                  <StatusBadge status="verified" /> 7% p.a. up to ₹3L; ₹3L–₹5L at lower of 1-yr MCLR/EBLR or 10% p.a.
                </td>
              </tr>
              <tr>
                <td><strong>PMFME SHG Seed Capital</strong></td>
                <td>Grant to SHG federation → lent to food-processing member</td>
                <td>Member repays to SHG</td>
                <td>
                  <StatusBadge status="expired" /> ₹40,000/member (MoFPI adds ₹4L/SHG cap). Period ended Sept 2026; continuation unconfirmed.
                </td>
              </tr>
              <tr>
                <td><strong>PMFME Individual Credit-Linked Subsidy</strong></td>
                <td>Individual existing food-processing unit with bank loan</td>
                <td>Loan repaid; subsidy credited after 3 yrs if standard</td>
                <td>
                  <StatusBadge status="expired" /> 35% up to ₹10L (min. 10% own share). Period ended Sept 2026; continuation unconfirmed.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="shg-card">
        <h3>Lender-Type Differences (Commercial Banks, RRBs, Cooperative Banks)</h3>
        <div className="shg-grid shg-grid--3">
          {LENDER_TYPES.map((lender) => (
            <article key={lender.id} className="shg-record-card">
              <h4>{lender.name}</h4>
              <p><strong>Benchmark / Rate:</strong> {lender.benchmarkNote}</p>
              <p><strong>Appraisal:</strong> {lender.appraisalNote}</p>
              <p>
                <strong>Fees:</strong> <StatusBadge status={lender.feeStatus} />{' '}
                {lender.feeNote}
              </p>
              <p className="shg-muted" style={{ marginBottom: 0 }}>
                <strong>Grievance path:</strong> {lender.grievancePath}
              </p>
            </article>
          ))}
        </div>
      </div>

      <div className="shg-card">
        <h3>Detailed Source-Grounded Credit &amp; Subsidy Records</h3>
        <div className="shg-record-list">
          {highlighted.map((rec) => (
            <RecordCard key={rec.id} record={rec} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function ChecklistPanel({
  doneIds,
  onToggleItem,
  notes,
  onNotesChange,
  onClearChecklist,
}) {
  const readiness = useMemo(
    () => calculateChecklistReadiness(doneIds, CHECKLIST_ITEMS),
    [doneIds]
  );

  return (
    <section aria-labelledby="shg-checklist-heading">
      <div className="shg-card">
        <div className="shg-record-header">
          <h2 id="shg-checklist-heading">Document &amp; Evidence Readiness Checklist</h2>
          <button
            type="button"
            className="shg-btn shg-no-print"
            onClick={onClearChecklist}
          >
            Reset checklist
          </button>
        </div>
        <p className="shg-muted">
          Track preparation locally in your browser. Do NOT enter Aadhaar, PAN,
          bank account numbers, OTPs, or member phone numbers in your notes.
        </p>

        <div role="status" aria-live="polite">
          <strong>
            Readiness: {readiness.completed} of {readiness.total} items ({readiness.percent}%)
          </strong>
        </div>
        <div
          className="shg-progress-track"
          role="progressbar"
          aria-valuenow={readiness.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Checklist readiness percentage"
        >
          <div
            className="shg-progress-fill"
            style={{ width: `${readiness.percent}%` }}
          />
        </div>

        <div className="shg-record-list">
          {CHECKLIST_ITEMS.map((item) => {
            const checked = doneIds.includes(item.id);
            return (
              <label key={item.id} className="shg-checklist-item">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleItem(item.id)}
                />
                <span>
                  <strong>{item.title}</strong>
                  <br />
                  <span className="shg-muted">{item.why}</span>
                  <br />
                  <small className="shg-muted">
                    <em>Privacy tip:</em> {item.privacyTip}
                  </small>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="shg-card">
        <div className="shg-field">
          <label htmlFor="shg-followup-notes">
            Follow-up reminder notes (saved locally with automatic PII redaction)
          </label>
          <textarea
            id="shg-followup-notes"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Example: Visit BMMU on Tuesday to confirm active RF rate and ask bank branch for written Schedule of Charges."
          />
        </div>
      </div>
    </section>
  );
}

export function GrievanceDraftPanel({ stateCode, areaType }) {
  const [issueType, setIssueType] = useState('bank_delay_or_rejection');
  const [officeOrBranch, setOfficeOrBranch] = useState('');
  const [incidentDate, setIncidentDate] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  const handleGenerate = (e) => {
    e.preventDefault();
    setCopyStatus('');
    const built = buildGrievanceDraft({
      issueType,
      stateCode,
      areaType,
      officeOrBranch,
      incidentDate,
      summary,
    });
    setResult(built);
  };

  const handleCopy = async () => {
    if (!result?.draftText) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(result.draftText);
        setCopyStatus('Draft copied to clipboard.');
      } else {
        setCopyStatus('Clipboard unavailable — select and copy the text manually.');
      }
    } catch {
      setCopyStatus('Unable to access clipboard — select and copy manually.');
    }
  };

  return (
    <section aria-labelledby="shg-grievance-heading">
      <div className="shg-card">
        <h2 id="shg-grievance-heading">Privacy-Safe Grievance Draft Builder</h2>
        <p className="shg-muted">
          Prepare a plain-text follow-up or grievance draft to send directly to
          the bank, BMMU, SNA, RBI CMS Ombudsman (<code>cms.rbi.org.in</code>), or
          CPGRAMS. <strong>Sensitive data (Aadhaar, phone, email, OTP, IFSC, UPI, bank account numbers) is automatically redacted.</strong>{' '}
          Nothing is submitted from this page.
        </p>

        <form onSubmit={handleGenerate} noValidate>
          <div className="shg-grid shg-grid--2">
            <div className="shg-field">
              <label htmlFor="shg-issue-type">Issue Type</label>
              <select
                id="shg-issue-type"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {GRIEVANCE_ISSUE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="shg-field">
              <label htmlFor="shg-incident-date">Incident / Visit Date (optional)</label>
              <input
                id="shg-incident-date"
                type="text"
                inputMode="numeric"
                placeholder="YYYY-MM-DD"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                aria-invalid={Boolean(result?.errors?.incidentDate)}
              />
              {result?.errors?.incidentDate && (
                <span className="shg-field-error" role="alert">
                  {result.errors.incidentDate}
                </span>
              )}
            </div>
          </div>

          <div className="shg-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="shg-office-input">Bank Branch / BMMU / Office Name</label>
            <input
              id="shg-office-input"
              type="text"
              value={officeOrBranch}
              onChange={(e) => setOfficeOrBranch(e.target.value)}
              placeholder="e.g., Block Mission Management Unit or Bank Branch name"
            />
          </div>

          <div className="shg-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="shg-summary-input">
              Describe what happened (required, min 15 characters)
            </label>
            <textarea
              id="shg-summary-input"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Briefly explain the delay, missing written acknowledgement, or fee demand without entering personal ID numbers."
              aria-invalid={Boolean(result?.errors?.summary)}
            />
            {result?.errors?.summary && (
              <span className="shg-field-error" role="alert">
                {result.errors.summary}
              </span>
            )}
          </div>

          <div className="shg-action-group" style={{ marginTop: '0.95rem' }}>
            <button type="submit" className="shg-btn shg-btn--primary">
              Generate Masked Draft
            </button>
          </div>
        </form>

        {result?.valid && (
          <div style={{ marginTop: '1rem' }}>
            <div className="shg-banner shg-banner--success" role="status">
              <h3>Masked draft ready</h3>
              <p>
                {result.redactionCount > 0
                  ? `${result.redactionCount} sensitive pattern(s) were automatically redacted.`
                  : 'No sensitive patterns detected.'}{' '}
                Escalation route: {result.escalationChannel}
              </p>
            </div>
            <pre className="shg-draft-output" aria-label="Generated grievance draft">
              {result.draftText}
            </pre>
            <div className="shg-action-group" style={{ marginTop: '0.65rem' }}>
              <button type="button" className="shg-btn" onClick={handleCopy}>
                Copy draft
              </button>
              {copyStatus && (
                <span role="status" className="shg-muted">
                  {copyStatus}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function OfficialSourcesPanel({ records, copy }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');

  const filtered = useMemo(
    () => filterRecords(records, { query, category, status }),
    [records, query, category, status]
  );

  const reset = () => {
    setQuery('');
    setCategory('all');
    setStatus('all');
  };

  return (
    <section aria-labelledby="shg-sources-heading">
      <div className="shg-card">
        <h2 id="shg-sources-heading">Official Source Registry &amp; Verification Audit</h2>
        <div className="shg-grid shg-grid--3">
          <div className="shg-field">
            <label htmlFor="shg-src-search">Search sources</label>
            <input
              id="shg-src-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search PIB, PMFME, RBI, Punjab..."
            />
          </div>
          <div className="shg-field">
            <label htmlFor="shg-src-cat">Category</label>
            <select
              id="shg-src-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">All categories</option>
              {RECORD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="shg-field">
            <label htmlFor="shg-src-status">Status</label>
            <select
              id="shg-src-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All statuses</option>
              {RECORD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_BADGE_LABELS[s] || s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="shg-muted" style={{ marginTop: '0.75rem' }}>
          Showing {filtered.length} of {records.length} traceable records.
        </p>

        {filtered.length === 0 ? (
          <EmptyState
            title={copy.emptyTitle}
            message={copy.emptyMessage}
            actionLabel={copy.resetFilters}
            onAction={reset}
          />
        ) : (
          <div className="shg-record-list">
            {filtered.map((rec) => (
              <RecordCard key={rec.id} record={rec} />
            ))}
          </div>
        )}
      </div>

      <div className="shg-card">
        <h3>Plain-Language Glossary</h3>
        <dl style={{ margin: 0 }}>
          {GLOSSARY.map((g) => (
            <div key={g.term} style={{ marginBottom: '0.65rem' }}>
              <dt style={{ fontWeight: 700 }}>{g.term}</dt>
              <dd style={{ margin: '0.15rem 0 0', color: 'var(--shg-muted)' }}>
                {g.definition}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
