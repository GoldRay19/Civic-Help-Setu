/**
 * @file WorkflowSteps.jsx
 * @description Guided step views for Issue #6912:
 * Route Decision & 4-Tier Matrix, Cycle Reconciliation, Docs/Stages/Statuses,
 * Sources & Correction Reporting, and Privacy & Local Storage.
 */

import { useState } from 'react';
import {
  buildCorrectionReportDraft6912,
  buildEscalationPacketDraft6912,
  buildJurisdictionMatrix,
  CORRECTION_CATEGORIES,
  CYCLE_STATUSES,
  detectSensitiveData,
  exportPrivateSummaryJson6912,
  exportPublicSourcesCsv,
  filterStatusExplainers,
  GRIEVANCE_PROGRESS_OPTIONS,
  ISSUE_SCENARIOS,
  JURISDICTION_LEVELS,
  listPublicSources,
  PENSION_TRACKS,
  resolvePensionRoute,
  sanitizeOfficialUrl,
  SETTING_TYPES,
  SOCIAL_SUB_SCHEMES,
  STATE_PROFILES,
  summarizeReconciliation,
  validateReconciliationCycle,
} from './adapter.js';

function badgeClassForFreshness(state) {
  switch (state) {
    case 'fresh':
      return 'prr6912-badge prr6912-badge-fresh';
    case 'partial':
    case 'aging':
    case 'conflicting':
      return 'prr6912-badge prr6912-badge-aging';
    case 'outdated':
    case 'unavailable':
      return 'prr6912-badge prr6912-badge-outdated';
    default:
      return 'prr6912-badge prr6912-badge-out_of_scope';
  }
}

function formatStatusLabel(statusId) {
  const match = CYCLE_STATUSES.find((item) => item.id === statusId);
  return match ? match.label : statusId;
}

function triggerBrowserDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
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
}

export function SourceProvenanceCard({ source, isOnline, onReportSource }) {
  const safeUrl = source.url ? sanitizeOfficialUrl(source.url) : null;
  const freshness = source.freshness || { state: 'unavailable', badgeLabel: 'Unverified', guidance: '' };

  return (
    <article className="prr6912-card" aria-label={source.title}>
      <div className="prr6912-card-head">
        <h4 className="prr6912-card-title">{source.title}</h4>
        <span className={badgeClassForFreshness(freshness.state)}>{freshness.badgeLabel}</span>
      </div>

      <dl>
        <dt>Authority</dt>
        <dd>{source.issuingAuthority}</dd>
        <dt>Geography</dt>
        <dd>{source.applicableGeography}</dd>
        <dt>Tier</dt>
        <dd>{source.jurisdictionLevel.replace(/_/g, ' ')}</dd>
        <dt>Last verified</dt>
        <dd>{source.lastVerifiedDate || 'Not recorded'}</dd>
        <dt>Published date</dt>
        <dd>{source.publicationDate || 'Not pinned from primary circular'}</dd>
        <dt>Rule version</dt>
        <dd>{source.ruleOrNoticeVersion}</dd>
      </dl>

      {source.conflictOrGapNote ? (
        <p className="prr6912-banner prr6912-banner-warn" role="note">
          <strong>Caveat / gap:</strong> {source.conflictOrGapNote}
        </p>
      ) : null}

      <p className="prr6912-muted">{freshness.guidance}</p>

      <div className="prr6912-actions">
        {safeUrl ? (
          isOnline ? (
            <a
              className="prr6912-link"
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open official portal ({new URL(safeUrl).hostname})
            </a>
          ) : (
            <span className="prr6912-muted">
              Offline — reconnect to open {new URL(safeUrl).hostname}
            </span>
          )
        ) : (
          <span className="prr6912-muted">
            No verified HTTPS official link pinned for this entry.
          </span>
        )}

        {onReportSource ? (
          <button
            type="button"
            className="prr6912-btn"
            onClick={() => onReportSource(source.id)}
          >
            Report incorrect info
          </button>
        ) : null}
      </div>
    </article>
  );
}

export function RouteDecisionStep({
  selection,
  onChangeSelection,
  asOfDate,
  isOnline,
  onReportSource,
}) {
  const route = resolvePensionRoute(selection, asOfDate);
  const matrix = buildJurisdictionMatrix(selection, asOfDate);

  const updateField = (field, value) => {
    onChangeSelection({ ...selection, [field]: value });
  };

  return (
    <div>
      <h2>Step 1 — Identify Your Authority &amp; Jurisdiction</h2>
      <p className="prr6912-muted">
        Choose your pension track, geography, and current issue to see which authority handles your
        case, where Central/State/District/Local-Body boundaries sit, and which official portals
        are verified or have known gaps.
      </p>

      <div className="prr6912-grid">
        <div className="prr6912-field">
          <label htmlFor="prr-track">Pension track / scheme family</label>
          <select
            id="prr-track"
            value={selection.track}
            onChange={(e) => updateField('track', e.target.value)}
          >
            {PENSION_TRACKS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="prr6912-field">
          <label htmlFor="prr-state">State / Union Territory</label>
          <select
            id="prr-state"
            value={selection.stateCode}
            onChange={(e) => updateField('stateCode', e.target.value)}
          >
            {STATE_PROFILES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="prr6912-field">
          <label htmlFor="prr-setting">Area type (local-body boundary)</label>
          <select
            id="prr-setting"
            value={selection.setting}
            onChange={(e) => updateField('setting', e.target.value)}
          >
            {SETTING_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="prr6912-field">
          <label htmlFor="prr-scenario">Missing-payment situation</label>
          <select
            id="prr-scenario"
            value={selection.scenario}
            onChange={(e) => updateField('scenario', e.target.value)}
          >
            {ISSUE_SCENARIOS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {selection.track === 'social_welfare' ? (
          <div className="prr6912-field">
            <label htmlFor="prr-subscheme">Social pension sub-scheme</label>
            <select
              id="prr-subscheme"
              value={selection.subScheme}
              onChange={(e) => updateField('subScheme', e.target.value)}
            >
              {SOCIAL_SUB_SCHEMES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {selection.track === 'defence_sparsh' ? (
          <div className="prr6912-field">
            <label htmlFor="prr-sparsh">Has your defence PPO migrated to SPARSH?</label>
            <select
              id="prr-sparsh"
              value={selection.sparshMigrated}
              onChange={(e) => updateField('sparshMigrated', e.target.value)}
            >
              <option value="unsure">Unsure — need to confirm migration split</option>
              <option value="yes">Yes — migrated to SPARSH</option>
              <option value="no">No — legacy bank CPPC / DPDO</option>
            </select>
          </div>
        ) : null}

        {selection.stateCode === 'DL' ? (
          <div className="prr6912-field">
            <label htmlFor="prr-ndmc">Do you reside in the NDMC municipal area (Delhi)?</label>
            <select
              id="prr-ndmc"
              value={selection.ndmcArea}
              onChange={(e) => updateField('ndmcArea', e.target.value)}
            >
              <option value="no">No / Unsure (GNCTD jurisdiction)</option>
              <option value="yes">Yes — check NDMC local-body pension cell</option>
            </select>
          </div>
        ) : null}

        <div className="prr6912-field">
          <label htmlFor="prr-lifecert">Annual life certificate / physical verification</label>
          <select
            id="prr-lifecert"
            value={selection.lifeCertCompleted}
            onChange={(e) => updateField('lifeCertCompleted', e.target.value)}
          >
            <option value="unsure">Unsure if current cycle is recorded</option>
            <option value="yes">Completed for current year</option>
            <option value="no">Not yet completed / missed deadline</option>
          </select>
        </div>

        <div className="prr6912-field">
          <label htmlFor="prr-bank">Bank account or IFSC changed recently?</label>
          <select
            id="prr-bank"
            value={selection.bankChangedRecently}
            onChange={(e) => updateField('bankChangedRecently', e.target.value)}
          >
            <option value="no">No recent change</option>
            <option value="yes">Yes — bank / branch / IFSC updated</option>
          </select>
        </div>

        <div className="prr6912-field">
          <label htmlFor="prr-progress">Prior bank / office enquiry status</label>
          <select
            id="prr-progress"
            value={selection.grievanceProgress}
            onChange={(e) => updateField('grievanceProgress', e.target.value)}
          >
            {GRIEVANCE_PROGRESS_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {route.warnings.length > 0 ? (
        <div className="prr6912-banner prr6912-banner-warn" role="alert">
          <strong>Jurisdiction &amp; data warnings ({route.warnings.length}):</strong>
          <ul className="prr6912-list-tight">
            {route.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {route.decisionCallouts.length > 0 ? (
        <div className="prr6912-banner prr6912-banner-info" role="note">
          <strong>Decision-point guidance:</strong>
          <ul className="prr6912-list-tight">
            {route.decisionCallouts.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <h3>Central, State, District &amp; Local-Body Responsibilities</h3>
      <div className="prr6912-table-wrap">
        <table className="prr6912-table" aria-label="Jurisdiction tier comparison matrix">
          <thead>
            <tr>
              <th scope="col">Tier</th>
              <th scope="col">Role &amp; Boundary</th>
              <th scope="col">Geography &amp; Rule Version</th>
              <th scope="col">Freshness</th>
            </tr>
          </thead>
          <tbody>
            {matrix.map((tier) => (
              <tr key={tier.level}>
                <th scope="row">{tier.label}</th>
                <td>{tier.responsibility}</td>
                <td>
                  <div>{tier.geography}</div>
                  <div className="prr6912-muted">{tier.ruleVersion}</div>
                </td>
                <td>
                  {tier.freshness ? (
                    <span className={badgeClassForFreshness(tier.freshness.state)}>
                      {tier.freshness.badgeLabel}
                    </span>
                  ) : (
                    <span className="prr6912-badge prr6912-badge-outdated">
                      No pinned link
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Primary Official Authorities ({route.primarySources.length})</h3>
      <div className="prr6912-card-grid">
        {route.primarySources.map((src) => (
          <SourceProvenanceCard
            key={src.id}
            source={src}
            isOnline={isOnline}
            onReportSource={onReportSource}
          />
        ))}
      </div>

      <h3>Supporting &amp; Escalation Sources ({route.secondarySources.length})</h3>
      <div className="prr6912-card-grid">
        {route.secondarySources.map((src) => (
          <SourceProvenanceCard
            key={src.id}
            source={src}
            isOnline={isOnline}
            onReportSource={onReportSource}
          />
        ))}
      </div>
    </div>
  );
}

export function ReconcileCyclesStep({
  entries,
  privateNotes,
  noteRedactionNotice = '',
  onAddEntry,
  onRemoveEntry,
  onLoadDemo,
  onClearEntries,
  onChangeNotes,
  sampleCycles,
}) {
  const [month, setMonth] = useState('');
  const [expectedRupees, setExpectedRupees] = useState('');
  const [receivedRupees, setReceivedRupees] = useState('0');
  const [status, setStatus] = useState('missing');
  const [referenceHint, setReferenceHint] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formWarnings, setFormWarnings] = useState([]);

  const summary = summarizeReconciliation(entries);
  const noteSensitiveFindings = detectSensitiveData(privateNotes);

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = validateReconciliationCycle({
      month,
      expectedRupees,
      receivedRupees,
      status,
      referenceHint,
    });
    setFieldErrors(result.fieldErrors);
    setFormWarnings(result.warnings);
    if (!result.ok) return;
    onAddEntry(result.entry);
    setMonth('');
    setExpectedRupees('');
    setReceivedRupees('0');
    setReferenceHint('');
  };

  return (
    <div>
      <h2>Step 2 — Reconcile Payment Cycles Locally</h2>
      <p className="prr6912-muted">
        Log expected vs. credited monthly pension amounts to calculate shortfalls without sending
        anything to a server. Reference hints are automatically masked to the last 4 characters.
      </p>

      <div className="prr6912-kpi-grid" aria-label="Reconciliation summary metrics">
        <div className="prr6912-kpi">
          <span className="prr6912-kpi-label">Cycles logged</span>
          <span className="prr6912-kpi-value">{summary.cycleCount}</span>
        </div>
        <div className="prr6912-kpi">
          <span className="prr6912-kpi-label">Total expected</span>
          <span className="prr6912-kpi-value">₹{summary.totalExpected.toFixed(2)}</span>
        </div>
        <div className="prr6912-kpi">
          <span className="prr6912-kpi-label">Total received</span>
          <span className="prr6912-kpi-value">₹{summary.totalReceived.toFixed(2)}</span>
        </div>
        <div className="prr6912-kpi">
          <span className="prr6912-kpi-label">Net shortfall</span>
          <span className="prr6912-kpi-value">₹{summary.netShortfall.toFixed(2)}</span>
        </div>
      </div>

      {summary.hasSynthetic ? (
        <div className="prr6912-banner prr6912-banner-info" role="note">
          Synthetic demo rows are loaded for exploration. Clear them before recording real cycles.
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate>
        <div className="prr6912-grid">
          <div className="prr6912-field">
            <label htmlFor="prr-month">Payment month (YYYY-MM)</label>
            <input
              id="prr-month"
              type="text"
              placeholder="2026-10"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-invalid={Boolean(fieldErrors.month)}
              aria-describedby={fieldErrors.month ? 'prr-month-err' : undefined}
            />
            {fieldErrors.month ? (
              <p id="prr-month-err" className="prr6912-field-error" role="alert">
                {fieldErrors.month}
              </p>
            ) : null}
          </div>

          <div className="prr6912-field">
            <label htmlFor="prr-status">Cycle status</label>
            <select
              id="prr-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-invalid={Boolean(fieldErrors.status)}
              aria-describedby={fieldErrors.status ? 'prr-status-err' : undefined}
            >
              {CYCLE_STATUSES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            {fieldErrors.status ? (
              <p id="prr-status-err" className="prr6912-field-error" role="alert">
                {fieldErrors.status}
              </p>
            ) : null}
          </div>

          <div className="prr6912-field">
            <label htmlFor="prr-expected">Expected amount (₹)</label>
            <input
              id="prr-expected"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={expectedRupees}
              onChange={(e) => setExpectedRupees(e.target.value)}
              aria-invalid={Boolean(fieldErrors.expectedRupees)}
              aria-describedby={fieldErrors.expectedRupees ? 'prr-expected-err' : undefined}
            />
            {fieldErrors.expectedRupees ? (
              <p id="prr-expected-err" className="prr6912-field-error" role="alert">
                {fieldErrors.expectedRupees}
              </p>
            ) : null}
          </div>

          <div className="prr6912-field">
            <label htmlFor="prr-received">Received amount (₹)</label>
            <input
              id="prr-received"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={receivedRupees}
              onChange={(e) => setReceivedRupees(e.target.value)}
              aria-invalid={Boolean(fieldErrors.receivedRupees)}
              aria-describedby={fieldErrors.receivedRupees ? 'prr-received-err' : undefined}
            />
            {fieldErrors.receivedRupees ? (
              <p id="prr-received-err" className="prr6912-field-error" role="alert">
                {fieldErrors.receivedRupees}
              </p>
            ) : null}
          </div>

          <div className="prr6912-field">
            <label htmlFor="prr-ref">Optional PPO / ticket reference (masked to last 4)</label>
            <input
              id="prr-ref"
              type="text"
              placeholder="Last 4 characters only"
              value={referenceHint}
              onChange={(e) => setReferenceHint(e.target.value)}
            />
          </div>
        </div>

        {formWarnings.length > 0 ? (
          <div className="prr6912-banner prr6912-banner-warn" role="status">
            {formWarnings.join(' ')}
          </div>
        ) : null}

        <div className="prr6912-actions">
          <button type="submit" className="prr6912-btn prr6912-btn-primary">
            Add payment cycle
          </button>
          <button
            type="button"
            className="prr6912-btn"
            onClick={() => onLoadDemo(sampleCycles)}
          >
            Load synthetic demo cycles
          </button>
          {entries.length > 0 ? (
            <button type="button" className="prr6912-btn prr6912-btn-danger" onClick={onClearEntries}>
              Clear cycles
            </button>
          ) : null}
        </div>
      </form>

      {entries.length === 0 ? (
        <div className="prr6912-empty" role="status">
          No payment cycles logged yet. Add a cycle above or load synthetic demo rows to preview
          shortfall calculations.
        </div>
      ) : (
        <div className="prr6912-table-wrap">
          <table className="prr6912-table" aria-label="Logged pension payment cycles">
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Status</th>
                <th scope="col">Expected</th>
                <th scope="col">Received</th>
                <th scope="col">Masked Ref</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.month} {row.isSynthetic ? <span className="prr6912-pill">demo</span> : null}
                  </td>
                  <td>{formatStatusLabel(row.status)}</td>
                  <td>₹{Number(row.expectedRupees).toFixed(2)}</td>
                  <td>₹{Number(row.receivedRupees).toFixed(2)}</td>
                  <td>{row.referenceHint || '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="prr6912-btn"
                      aria-label={`Remove cycle ${row.month}`}
                      onClick={() => onRemoveEntry(row.id)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3>Private Working Notes (Local &amp; Redacted)</h3>
      <div className="prr6912-field">
        <label htmlFor="prr-notes">Optional notes (avoid Aadhaar, OTPs, PAN, IFSC, phone, bank numbers)</label>
        <textarea
          id="prr-notes"
          value={privateNotes}
          onChange={(e) => onChangeNotes(e.target.value)}
          placeholder="Example: Bank counter visit planned for Friday with passbook copy."
        />
      </div>
      {noteRedactionNotice || noteSensitiveFindings.length > 0 ? (
        <div className="prr6912-banner prr6912-banner-warn" role="alert">
          {noteRedactionNotice
            || `Sensitive pattern detected (${noteSensitiveFindings.map((f) => f.label).join(', ')}). Values will be redacted before saving or exporting.`}
        </div>
      ) : null}
    </div>
  );
}

export function DocsAndStatusStep({
  selection,
  checkedDocIds,
  onToggleDoc,
  asOfDate,
  isOnline,
  onReportSource,
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');

  const route = resolvePensionRoute(selection, asOfDate);
  const checkedSet = new Set(checkedDocIds);
  const readyCount = route.requiredDocuments.filter((doc) => checkedSet.has(doc.id)).length;
  const explainers = filterStatusExplainers(query, category);

  return (
    <div>
      <h2>Step 3 — Documents, Process Stages &amp; Status Explanations</h2>
      <p className="prr6912-muted">
        Prepare counter-ready evidence before approaching your bank, treasury, or grievance desk.
        Civic Help Setu never collects or uploads document files.
      </p>

      <h3>
        Document Preparation Checklist ({readyCount} / {route.requiredDocuments.length} ready)
      </h3>
      <ul className="prr6912-checklist">
        {route.requiredDocuments.map((doc) => (
          <li key={doc.id} className="prr6912-check-item">
            <label htmlFor={`doc-${doc.id}`}>
              <input
                id={`doc-${doc.id}`}
                type="checkbox"
                checked={checkedSet.has(doc.id)}
                onChange={() => onToggleDoc(doc.id)}
              />
              <span>{doc.label}</span>
            </label>
            <p className="prr6912-muted">{doc.whyNeeded}</p>
            <p className="prr6912-muted">
              <strong>Privacy:</strong> {doc.privacyReminder}
            </p>
          </li>
        ))}
      </ul>

      <h3>Standard 5-Stage Resolution Process</h3>
      <ol className="prr6912-stage-list">
        {route.processStages.map((stage) => (
          <li key={stage.step}>
            <strong>{stage.title}:</strong> {stage.detail}
          </li>
        ))}
      </ol>

      <h3>Safe Escalation Ladder</h3>
      <div className="prr6912-card-grid">
        {route.safeEscalationOptions.map((opt) => (
          <article key={opt.order} className="prr6912-card">
            <h4 className="prr6912-card-title">
              {opt.order}. {opt.label}
            </h4>
            <p className="prr6912-muted">
              <strong>When:</strong> {opt.when}
            </p>
            <p className="prr6912-muted">{opt.note}</p>
          </article>
        ))}
      </div>

      <h3>Primary Official Links (Point of Use)</h3>
      <div className="prr6912-card-grid">
        {route.primarySources.slice(0, 3).map((src) => (
          <SourceProvenanceCard
            key={src.id}
            source={src}
            isOnline={isOnline}
            onReportSource={onReportSource}
          />
        ))}
      </div>

      <h3>Status Code &amp; Remark Explainer</h3>
      <div className="prr6912-grid">
        <div className="prr6912-field">
          <label htmlFor="prr-status-search">Search status code or message</label>
          <input
            id="prr-status-search"
            type="search"
            placeholder="e.g. DBT, NPCI, life certificate, PPO"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="prr6912-field">
          <label htmlFor="prr-status-cat">Category filter</label>
          <select
            id="prr-status-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All categories</option>
            <option value="Disbursement">Disbursement</option>
            <option value="Bank / DBT">Bank / DBT</option>
            <option value="Verification">Verification</option>
            <option value="Sanction">Sanction</option>
            <option value="Reconciliation">Reconciliation</option>
            <option value="Audit Hold">Audit Hold</option>
            <option value="Portal Gap">Portal Gap</option>
          </select>
        </div>
      </div>

      {explainers.length === 0 ? (
        <div className="prr6912-empty" role="status">
          No matching status explanation found. Try clearing the search filter or check the official
          portal notice directly.
        </div>
      ) : (
        <div className="prr6912-table-wrap">
          <table className="prr6912-table" aria-label="Status code explanations">
            <thead>
              <tr>
                <th scope="col">Status / Remark</th>
                <th scope="col">What it usually means</th>
                <th scope="col">What it does NOT prove</th>
                <th scope="col">Next safe step</th>
              </tr>
            </thead>
            <tbody>
              {explainers.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    <div>{item.code}</div>
                    <span className="prr6912-pill">{item.category}</span>
                  </th>
                  <td>{item.meaning}</td>
                  <td>{item.doesNotProve}</td>
                  <td>{item.nextStep}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function SourcesAndReportStep({
  sessionState,
  asOfDate,
  isOnline,
  preselectedSourceId,
}) {
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceQuery, setSourceQuery] = useState('');
  const [downloadNote, setDownloadNote] = useState('');

  const [reportSourceId, setReportSourceId] = useState(preselectedSourceId || '');
  const [reportCategory, setReportCategory] = useState(CORRECTION_CATEGORIES[0].id);
  const [reportUrl, setReportUrl] = useState('');
  const [reportDesc, setReportDesc] = useState('');
  const [reportResult, setReportResult] = useState(null);

  const effectiveSourceId = reportSourceId || preselectedSourceId || '';
  const allPublicSources = listPublicSources(asOfDate, {});
  const filteredSources = listPublicSources(asOfDate, {
    level: levelFilter,
    status: statusFilter,
    query: sourceQuery,
  });

  const packet = buildEscalationPacketDraft6912(
    sessionState.selection,
    sessionState.entries,
    sessionState.checkedDocIds,
    sessionState.privateNotes,
    asOfDate,
  );

  const handleReportSubmit = (event) => {
    event.preventDefault();
    const res = buildCorrectionReportDraft6912(
      {
        sourceId: effectiveSourceId,
        category: reportCategory,
        officialUrl: reportUrl,
        description: reportDesc,
      },
      asOfDate,
    );
    setReportResult(res);
  };

  const handleCsvDownload = () => {
    const csv = exportPublicSourcesCsv(asOfDate);
    const ok = triggerBrowserDownload('pension-official-sources-6912.csv', csv, 'text/csv;charset=utf-8');
    setDownloadNote(
      ok
        ? 'Downloaded CWE-1236-safe public official-sources CSV (zero personal data).'
        : 'CSV export prepared in browser.',
    );
  };

  const handlePrivateJsonDownload = () => {
    const json = exportPrivateSummaryJson6912(sessionState, asOfDate);
    const ok = triggerBrowserDownload(
      'pension-reconciliation-private-draft-6912.json',
      json,
      'application/json;charset=utf-8',
    );
    setDownloadNote(
      ok
        ? 'Downloaded redacted local private draft JSON (isPublicView: false). Do not post publicly.'
        : 'Private JSON draft prepared in browser.',
    );
  };

  return (
    <div>
      <h2>Step 4 — Source Freshness, Draft Packet &amp; Correction Reporting</h2>
      <p className="prr6912-muted">
        Inspect every official source’s authority, geography, rule version, verification date, and
        conflict/gap notes. Public catalog exports exclude all private notes and entries.
      </p>

      <div className="prr6912-grid">
        <div className="prr6912-field">
          <label htmlFor="prr-src-search">Search catalog</label>
          <input
            id="prr-src-search"
            type="search"
            placeholder="Authority, state, portal, or rule version"
            value={sourceQuery}
            onChange={(e) => setSourceQuery(e.target.value)}
          />
        </div>
        <div className="prr6912-field">
          <label htmlFor="prr-src-level">Jurisdiction tier</label>
          <select
            id="prr-src-level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            {JURISDICTION_LEVELS.map((lvl) => (
              <option key={lvl.id} value={lvl.id}>
                {lvl.label}
              </option>
            ))}
          </select>
        </div>
        <div className="prr6912-field">
          <label htmlFor="prr-src-status">Verification / freshness status</label>
          <select
            id="prr-src-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="partial">Partial</option>
            <option value="conflicting">Conflicting / split</option>
            <option value="outdated">Outdated / superseded</option>
            <option value="unavailable">Unavailable / gap</option>
            <option value="out_of_scope">Out of scope</option>
          </select>
        </div>
      </div>

      <div className="prr6912-actions">
        <button type="button" className="prr6912-btn" onClick={handleCsvDownload}>
          Export public catalog (CSV)
        </button>
        <button type="button" className="prr6912-btn" onClick={handlePrivateJsonDownload}>
          Export private redacted draft (JSON)
        </button>
      </div>
      {downloadNote ? (
        <p className="prr6912-banner prr6912-banner-ok" role="status">
          {downloadNote}
        </p>
      ) : null}

      {filteredSources.length === 0 ? (
        <div className="prr6912-empty" role="status">
          No catalog entries match your current filter.
        </div>
      ) : (
        <div className="prr6912-card-grid">
          {filteredSources.map((src) => (
            <SourceProvenanceCard
              key={src.id}
              source={src}
              isOnline={isOnline}
              onReportSource={(id) => setReportSourceId(id)}
            />
          ))}
        </div>
      )}

      <h3>Redacted Local Escalation Packet Preview</h3>
      <p className="prr6912-muted">
        Marked <code>isPublicView: false</code>. Review carefully before sharing privately with an
        official authority desk — never post on public trackers.
      </p>
      <pre className="prr6912-pre" aria-label="Redacted escalation packet preview">
        {packet.text}
      </pre>

      <h3>Report Incorrect or Outdated Information</h3>
      <form onSubmit={handleReportSubmit} noValidate>
        <div className="prr6912-grid">
          <div className="prr6912-field">
            <label htmlFor="prr-report-source">Official source entry</label>
            <select
              id="prr-report-source"
              value={effectiveSourceId}
              onChange={(e) => setReportSourceId(e.target.value)}
              aria-invalid={Boolean(reportResult?.fieldErrors?.sourceId)}
            >
              <option value="">Select a source entry…</option>
              {allPublicSources.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.title}
                </option>
              ))}
            </select>
            {reportResult?.fieldErrors?.sourceId ? (
              <p className="prr6912-field-error" role="alert">
                {reportResult.fieldErrors.sourceId}
              </p>
            ) : null}
          </div>

          <div className="prr6912-field">
            <label htmlFor="prr-report-cat">Issue category</label>
            <select
              id="prr-report-cat"
              value={reportCategory}
              onChange={(e) => setReportCategory(e.target.value)}
            >
              {CORRECTION_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="prr6912-field">
            <label htmlFor="prr-report-url">Optional replacement official HTTPS URL</label>
            <input
              id="prr-report-url"
              type="url"
              placeholder="https://example.gov.in/"
              value={reportUrl}
              onChange={(e) => setReportUrl(e.target.value)}
              aria-invalid={Boolean(reportResult?.fieldErrors?.officialUrl)}
            />
            {reportResult?.fieldErrors?.officialUrl ? (
              <p className="prr6912-field-error" role="alert">
                {reportResult.fieldErrors.officialUrl}
              </p>
            ) : null}
          </div>
        </div>

        <div className="prr6912-field">
          <label htmlFor="prr-report-desc">What changed? (No personal data)</label>
          <textarea
            id="prr-report-desc"
            value={reportDesc}
            onChange={(e) => setReportDesc(e.target.value)}
            placeholder="Describe the broken link, changed authority, or updated circular version."
            aria-invalid={Boolean(reportResult?.fieldErrors?.description)}
          />
          {reportResult?.fieldErrors?.description ? (
            <p className="prr6912-field-error" role="alert">
              {reportResult.fieldErrors.description}
            </p>
          ) : null}
        </div>

        <div className="prr6912-actions">
          <button type="submit" className="prr6912-btn prr6912-btn-primary">
            Generate redacted correction draft
          </button>
        </div>
      </form>

      {reportResult?.warnings?.length > 0 ? (
        <div className="prr6912-banner prr6912-banner-warn" role="status">
          {reportResult.warnings.join(' ')}
        </div>
      ) : null}

      {reportResult?.draft ? (
        <pre className="prr6912-pre" aria-label="Generated redacted correction draft">
          {reportResult.draft.text}
        </pre>
      ) : null}
    </div>
  );
}

export function PrivacyAndStorageStep({
  consentToStoreLocally,
  onToggleConsent,
  onClearAll,
  storageMessage,
  storageKey,
}) {
  return (
    <div>
      <h2>Step 5 — Privacy &amp; Local Storage Controls</h2>
      <p className="prr6912-muted">
        All routing, freshness evaluation, reconciliation math, redaction, and draft generation
        run strictly inside your browser with zero server transmission.
      </p>

      <div className="prr6912-card">
        <div className="prr6912-check-item">
          <label htmlFor="prr-consent-toggle">
            <input
              id="prr-consent-toggle"
              type="checkbox"
              checked={consentToStoreLocally}
              onChange={(e) => onToggleConsent(e.target.checked)}
            />
            <span>
              Allow storing a redacted copy of my selections and cycles inside this browser only (
              <code>{storageKey}</code>)
            </span>
          </label>
          <p className="prr6912-muted">
            Default is <strong>off (memory-only mode)</strong>. Turning this off deletes any saved
            local copy immediately.
          </p>
        </div>

        <div className="prr6912-actions">
          <button type="button" className="prr6912-btn prr6912-btn-danger" onClick={onClearAll}>
            Clear all local data
          </button>
        </div>

        {storageMessage ? (
          <p className="prr6912-banner prr6912-banner-info" role="status">
            {storageMessage}
          </p>
        ) : null}
      </div>

      <h3>What We Refuse to Store or Expose</h3>
      <ul className="prr6912-list-tight">
        <li>Aadhaar/VID numbers, biometrics, OTPs, PINs, passwords, CVV, PAN, and IFSC codes.</li>
        <li>Full bank account numbers, UPI handles, emails, phone numbers, and ASCII control bytes.</li>
        <li>Full PPO or ticket numbers — only the last 4 alphanumeric characters are retained.</li>
        <li>
          Private notes, payment logs, packet drafts, and correction drafts carry{' '}
          <code>isPublicView: false</code> and are excluded from public catalog CSV exports.
        </li>
      </ul>
    </div>
  );
}
