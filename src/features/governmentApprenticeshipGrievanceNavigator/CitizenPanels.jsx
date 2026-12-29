/**
 * @file CitizenPanels.jsx
 * @description Accessible citizen workflow panels for Issue #7300: inline
 * source provenance badges, Portal vs Employer obligation comparison, Rule 11
 * / G.S.R. 610(E) stipend checker, evidence checklist & redacted brief builder,
 * escalation ladder & local follow-up diary, filterable sources directory,
 * citizen gap report form, and plain-language glossary.
 */

import { useMemo, useState } from 'react';
import { GLOSSARY_ITEMS, STIPEND_BANDS } from './catalog.js';
import {
  buildEscalationBrief,
  buildFollowUpEntry,
  buildGapReport,
  evaluateStipendReference,
} from './engine.js';
import { VALID_FOLLOW_UP_STATUSES, VALID_GAP_REPORT_TYPES } from './schema.js';
import { getStatusBadge } from './translations.js';

export function SourceStatusBadge({ status, lang = 'en' }) {
  const badge = getStatusBadge(status, lang);
  return (
    <span className={`gag-badge ${badge.className}`}>
      <span aria-hidden="true">{badge.symbol}</span>
      <span>{badge.label}</span>
    </span>
  );
}

export function InlineSourceCitation({ source, lang = 'en' }) {
  if (!source) return null;
  return (
    <div className="gag-source-meta">
      <SourceStatusBadge status={source.effectiveStatus || source.freshnessState} lang={lang} />
      <span>
        <strong>Jurisdiction:</strong> {source.jurisdiction}
      </span>
      <span>
        <strong>Last verified:</strong> {source.lastVerifiedDate || 'Not recorded'}
      </span>
      {source.expiresOn && (
        <span>
          <strong>Expires:</strong> {source.expiresOn}
        </span>
      )}
      {source.safeUrl ? (
        <a href={source.safeUrl} target="_blank" rel="noopener noreferrer">
          {source.title} ↗
        </a>
      ) : (
        <span>
          <em>{source.title} (no verified URL published)</em>
        </span>
      )}
      {source.isLocallyOverridden && (
        <span className="gag-badge gag-badge--aging">Local Override</span>
      )}
    </div>
  );
}

export function PortalVsEmployerPanel({ plan, copy, lang }) {
  return (
    <section aria-labelledby="gag-compare-heading">
      <div className="gag-card">
        <h2 id="gag-compare-heading">
          {plan.track.title}: Portal Processes vs Employer Obligations
        </h2>
        <p>
          Knowing which responsibility belongs on the <strong>official portal</strong> versus{' '}
          <strong>your employer / training provider (BTP/TPA)</strong> prevents wasted follow-ups
          and helps you gather the right evidence.
        </p>

        <div className="gag-grid-2">
          <div className="gag-split-panel gag-split-panel--portal">
            <h3>{copy.labels.portalProcessHeading}</h3>
            <ol className="gag-list">
              {plan.portalProcess.map((item, idx) => (
                <li key={`portal-${idx}`}>
                  <div>{item.step}</div>
                  <InlineSourceCitation source={item.source} lang={lang} />
                </li>
              ))}
            </ol>
          </div>

          <div className="gag-split-panel gag-split-panel--employer">
            <h3>{copy.labels.employerObligationHeading}</h3>
            <ul className="gag-list">
              {plan.employerObligations.map((item, idx) => (
                <li key={`emp-${idx}`}>
                  <div>{item.obligation}</div>
                  <InlineSourceCitation source={item.source} lang={lang} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="gag-card">
        <h3>{copy.labels.eligibilityHeading}</h3>
        <ul className="gag-list">
          {plan.eligibilityRules.map((item, idx) => (
            <li key={`elig-${idx}`}>
              <div>{item.rule}</div>
              <InlineSourceCitation source={item.source} lang={lang} />
            </li>
          ))}
        </ul>
      </div>

      <div className="gag-grid-2">
        <div className="gag-card">
          <h3>{copy.labels.feesHeading}</h3>
          <ul className="gag-list">
            {plan.fees.map((fee, idx) => (
              <li key={`fee-${idx}`}>
                <div>
                  <strong>{fee.label}:</strong> {fee.amount}
                </div>
                <InlineSourceCitation source={fee.source} lang={lang} />
              </li>
            ))}
          </ul>
        </div>

        <div className="gag-card">
          <h3>{copy.labels.deadlinesHeading}</h3>
          <ul className="gag-list">
            {plan.deadlines.map((dl, idx) => (
              <li key={`dl-${idx}`}>
                <div>
                  <strong>{dl.label}:</strong> {dl.value}
                </div>
                <InlineSourceCitation source={dl.source} lang={lang} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function StipendCheckPanel({
  bandId,
  onBandChange,
  statusId,
  plan,
  lang,
}) {
  const [monthlyPaidInr, setMonthlyPaidInr] = useState('7000');
  const [sanctionedLeaveDeducted, setSanctionedLeaveDeducted] = useState('0');
  const [checkOutput, setCheckOutput] = useState(null);

  const gsrSource = plan.relevantSources.find((s) => s.id === 'src_gsr_610e');
  const legacySource = plan.relevantSources.find((s) => s.id === 'src_legacy_2019_stipend');

  function handleEvaluate(e) {
    e.preventDefault();
    const res = evaluateStipendReference({
      bandId,
      statusId,
      monthlyPaidInr,
      sanctionedLeaveDeducted,
    });
    setCheckOutput(res);
  }

  return (
    <section aria-labelledby="gag-stipend-heading">
      <div className="gag-card">
        <h2 id="gag-stipend-heading">Rule 11 & G.S.R. 610(E) Stipend Reference Check</h2>
        <div className="gag-banner gag-banner--warning">
          <strong>Conflict & Reference Notice:</strong> Secondary sources may still quote older
          2019 minimum floors (₹5,000–₹9,000) alongside Gazette G.S.R. 610(E) (₹6,800–₹12,300,
          published 03 Sep 2025, effective 11 Sep 2025). This tool performs a{' '}
          <strong>reference check only</strong> — never a binding wage order.
        </div>

        <form onSubmit={handleEvaluate} noValidate>
          <div className="gag-grid-2">
            <div className="gag-field">
              <label htmlFor="gag-band-select">Qualification Category</label>
              <select
                id="gag-band-select"
                className="gag-select"
                value={bandId}
                onChange={(e) => onBandChange(e.target.value)}
              >
                {STIPEND_BANDS.map((band) => (
                  <option key={band.id} value={band.id}>
                    {band.label} — G.S.R. 610(E): ₹{band.gsr610eInr.toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
            </div>

            <div className="gag-field">
              <label htmlFor="gag-paid-input">Monthly Stipend Received (INR)</label>
              <input
                id="gag-paid-input"
                type="number"
                className="gag-input"
                value={monthlyPaidInr}
                onChange={(e) => setMonthlyPaidInr(e.target.value)}
                min="0"
                max="200000"
                aria-invalid={Boolean(checkOutput?.errors?.monthlyPaidInr)}
              />
              {checkOutput?.errors?.monthlyPaidInr && (
                <span className="gag-field-error" role="alert">
                  {checkOutput.errors.monthlyPaidInr}
                </span>
              )}
            </div>

            <div className="gag-field">
              <label htmlFor="gag-leave-deducted">
                Sanctioned Casual / Medical Leave Days Deducted
              </label>
              <input
                id="gag-leave-deducted"
                type="number"
                className="gag-input"
                value={sanctionedLeaveDeducted}
                onChange={(e) => setSanctionedLeaveDeducted(e.target.value)}
                min="0"
                max="31"
                aria-invalid={Boolean(checkOutput?.errors?.sanctionedLeaveDeducted)}
              />
              {checkOutput?.errors?.sanctionedLeaveDeducted && (
                <span className="gag-field-error" role="alert">
                  {checkOutput.errors.sanctionedLeaveDeducted}
                </span>
              )}
            </div>
          </div>

          <button type="submit" className="gag-btn gag-btn--primary">
            Compare Against Reference Floors
          </button>
        </form>

        {checkOutput?.valid && checkOutput.result && (
          <div
            className={`gag-banner ${
              checkOutput.result.findingCode === 'meets_reference_floors'
                ? 'gag-banner--success'
                : 'gag-banner--warning'
            }`}
            role="status"
            aria-live="polite"
          >
            <p style={{ margin: '0 0 0.4rem' }}>
              <strong>{checkOutput.result.summary}</strong>
            </p>
            {checkOutput.result.leaveDeductionWarning && (
              <p style={{ margin: '0.35rem 0 0' }}>{checkOutput.result.leaveDeductionWarning}</p>
            )}
          </div>
        )}
      </div>

      <div className="gag-card">
        <h3>Published Minimum Stipend Comparison Table</h3>
        <div className="gag-table-wrap">
          <table className="gag-table">
            <thead>
              <tr>
                <th>Qualification Category</th>
                <th>Legacy 2019 Floor</th>
                <th>G.S.R. 610(E) (Sep 2025)</th>
                <th>Typical Track</th>
              </tr>
            </thead>
            <tbody>
              {STIPEND_BANDS.map((b) => (
                <tr key={b.id}>
                  <td>{b.label}</td>
                  <td>₹{b.legacy2019Inr.toLocaleString('en-IN')}</td>
                  <td>
                    <strong>₹{b.gsr610eInr.toLocaleString('en-IN')}</strong>
                  </td>
                  <td>{b.typicalTrack}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {gsrSource && <InlineSourceCitation source={gsrSource} lang={lang} />}
        {legacySource && <InlineSourceCitation source={legacySource} lang={lang} />}
      </div>
    </section>
  );
}

export function EvidenceAndBriefPanel({
  plan,
  checkedEvidenceIds,
  onToggleEvidence,
  onAnnounce,
}) {
  const [summaryNote, setSummaryNote] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');

  const brief = useMemo(
    () =>
      buildEscalationBrief({
        plan,
        checkedEvidenceIds,
        summaryNote,
      }),
    [plan, checkedEvidenceIds, summaryNote]
  );

  async function handleCopy() {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(brief.text);
        setCopyFeedback('Redacted draft copied locally.');
        onAnnounce('Redacted draft copied to clipboard.');
        return;
      } catch {
        // Fallback message below.
      }
    }
    setCopyFeedback('Clipboard unavailable — select and copy the draft box below manually.');
  }

  return (
    <section aria-labelledby="gag-evidence-heading">
      <div className="gag-card">
        <h2 id="gag-evidence-heading">Offline Evidence Checklist ({plan.track.shortTitle})</h2>
        <p>
          Keep originals and scanned proofs <strong>offline on your own device</strong>. Civic Help
          Setu has no file uploads and sends nothing to any server.
        </p>

        <div className="gag-checkbox-grid">
          {plan.evidenceChecklist.map((item) => (
            <label key={item.id} className="gag-checkbox-label">
              <input
                type="checkbox"
                checked={checkedEvidenceIds.includes(item.id)}
                onChange={() => onToggleEvidence(item.id)}
              />
              <span>
                <strong>{item.label}</strong>
                <br />
                <small>
                  {item.stage} — {item.guidance}
                </small>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="gag-card">
        <h3>Redacted Escalation Brief Builder (Unsent Local Draft)</h3>
        <div className="gag-field">
          <label htmlFor="gag-brief-note">
            Factual Summary (Do NOT enter Aadhaar, PAN, mobile, bank/IFSC/UPI, contract ID, or OTP)
          </label>
          <textarea
            id="gag-brief-note"
            className="gag-textarea"
            value={summaryNote}
            onChange={(e) => setSummaryNote(e.target.value)}
            placeholder="Example: Stipend for October and November remains unpaid past the 10th; written reminder sent on 2026-12-12 with no response."
          />
        </div>

        {brief.hadSensitiveWarning && (
          <div className="gag-banner gag-banner--warning" role="alert">
            Sensitive pattern detected and automatically redacted in the preview below:{' '}
            <strong>{brief.sensitiveCategories.join(', ')}</strong>.
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.8rem' }}>
          <button type="button" className="gag-btn gag-btn--primary" onClick={handleCopy}>
            Copy Redacted Draft
          </button>
          <button
            type="button"
            className="gag-btn"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            Print Summary
          </button>
        </div>

        {copyFeedback && (
          <div className="gag-banner gag-banner--success" role="status" aria-live="polite">
            {copyFeedback}
          </div>
        )}

        <pre className="gag-pre">{brief.text}</pre>
      </div>
    </section>
  );
}

export function EscalationAndLogPanel({
  plan,
  followUpEntries,
  onAddFollowUp,
  onDeleteFollowUp,
  lang,
}) {
  const [actionDate, setActionDate] = useState(plan.referenceDate);
  const [channel, setChannel] = useState('');
  const [status, setStatus] = useState('planned');
  const [note, setNote] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  function handleAdd(e) {
    e.preventDefault();
    setSuccessMsg('');
    const result = buildFollowUpEntry({
      actionDate,
      channel,
      status,
      note,
      nextFollowUpDate,
    });
    if (!result.valid) {
      setFormErrors(result.errors);
      return;
    }
    setFormErrors({});
    onAddFollowUp(result.entry);
    setChannel('');
    setNote('');
    setNextFollowUpDate('');
    setSuccessMsg('Local follow-up entry saved (redacted).');
  }

  return (
    <section aria-labelledby="gag-escalation-heading">
      <div className="gag-card">
        <h2 id="gag-escalation-heading">Evidence-Based Escalation Ladder</h2>
        <ol className="gag-list">
          {plan.escalationSteps.map((step, idx) => (
            <li key={`esc-${idx}`}>
              <div
                className={`gag-banner ${
                  step.priority === 'urgent'
                    ? 'gag-banner--urgent'
                    : step.priority === 'warning'
                      ? 'gag-banner--warning'
                      : ''
                }`}
                style={{ margin: 0 }}
              >
                <strong>{step.stepTitle}</strong>
                <p style={{ margin: '0.35rem 0 0' }}>{step.detail}</p>
                <InlineSourceCitation source={step.source} lang={lang} />
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="gag-card">
        <h3>Local Follow-Up Diary (No Server Transmission)</h3>
        <form onSubmit={handleAdd} noValidate>
          <div className="gag-grid-2">
            <div className="gag-field">
              <label htmlFor="gag-fu-date">Action Date</label>
              <input
                id="gag-fu-date"
                type="date"
                className="gag-input"
                value={actionDate}
                onChange={(e) => setActionDate(e.target.value)}
              />
              {formErrors.actionDate && (
                <span className="gag-field-error" role="alert">
                  {formErrors.actionDate}
                </span>
              )}
            </div>

            <div className="gag-field">
              <label htmlFor="gag-fu-channel">Portal / Authority Channel</label>
              <input
                id="gag-fu-channel"
                type="text"
                className="gag-input"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                placeholder="e.g., RDSDE Maharashtra / BOAT-WR / HR Desk"
              />
              {formErrors.channel && (
                <span className="gag-field-error" role="alert">
                  {formErrors.channel}
                </span>
              )}
            </div>

            <div className="gag-field">
              <label htmlFor="gag-fu-status">Status</label>
              <select
                id="gag-fu-status"
                className="gag-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {VALID_FOLLOW_UP_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="gag-field">
              <label htmlFor="gag-fu-next">Next Follow-Up Date (Optional)</label>
              <input
                id="gag-fu-next"
                type="date"
                className="gag-input"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
              />
              {formErrors.nextFollowUpDate && (
                <span className="gag-field-error" role="alert">
                  {formErrors.nextFollowUpDate}
                </span>
              )}
            </div>
          </div>

          <div className="gag-field">
            <label htmlFor="gag-fu-note">Short Note (No PII / No Ticket IDs Needed)</label>
            <textarea
              id="gag-fu-note"
              className="gag-textarea"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Sent written clarification note asking for October stipend reconciliation."
            />
            {formErrors.note && (
              <span className="gag-field-error" role="alert">
                {formErrors.note}
              </span>
            )}
          </div>

          <button type="submit" className="gag-btn gag-btn--primary">
            Add Local Follow-Up Entry
          </button>
        </form>

        {successMsg && (
          <div className="gag-banner gag-banner--success" role="status" aria-live="polite">
            {successMsg}
          </div>
        )}

        {followUpEntries.length === 0 ? (
          <p style={{ marginTop: '0.9rem', color: '#475569' }}>
            No follow-up entries recorded yet.
          </p>
        ) : (
          <div className="gag-table-wrap" style={{ marginTop: '1rem' }}>
            <table className="gag-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Channel</th>
                  <th>Status</th>
                  <th>Note</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {followUpEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.actionDate}</td>
                    <td>{entry.channel}</td>
                    <td>{entry.status.replaceAll('_', ' ')}</td>
                    <td>
                      {entry.note}
                      {entry.nextFollowUpDate && (
                        <div>
                          <small>Next check: {entry.nextFollowUpDate}</small>
                        </div>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="gag-btn gag-btn--danger"
                        onClick={() => onDeleteFollowUp(entry.id)}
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
      </div>
    </section>
  );
}

export function OfficialSourcesPanel({ sources, lang }) {
  const [filterStatus, setFilterStatus] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sources.filter((src) => {
      if (filterStatus !== 'all' && src.effectiveStatus !== filterStatus) return false;
      if (!q) return true;
      return `${src.title} ${src.authority} ${src.jurisdiction} ${src.ruleVersion} ${src.notes}`
        .toLowerCase()
        .includes(q);
    });
  }, [sources, filterStatus, query]);

  return (
    <section aria-labelledby="gag-sources-heading">
      <div className="gag-card">
        <h2 id="gag-sources-heading">Official Sources & Verification Transparency Directory</h2>
        <p>
          Displays <strong>verified</strong>, <strong>aging (&gt;90d)</strong>,{' '}
          <strong>stale (&gt;180d)</strong>, <strong>conflicting</strong>,{' '}
          <strong>missing</strong>, <strong>expired</strong>, and <strong>unavailable</strong>{' '}
          states explicitly.
        </p>

        <div className="gag-grid-2">
          <div className="gag-field">
            <label htmlFor="gag-source-search">Search Sources</label>
            <input
              id="gag-source-search"
              type="search"
              className="gag-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., NAPS, BOAT, G.S.R. 610(E), Maharashtra..."
            />
          </div>

          <div className="gag-field">
            <label htmlFor="gag-source-status">Filter by Status</label>
            <select
              id="gag-source-status"
              className="gag-select"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="all">All Statuses ({sources.length})</option>
              <option value="verified">Verified</option>
              <option value="aging">Aging (&gt;90d)</option>
              <option value="stale">Stale (&gt;180d)</option>
              <option value="conflicting">Conflicting</option>
              <option value="missing">Missing Data</option>
              <option value="expired">Expired</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
        </div>

        <div className="gag-table-wrap">
          <table className="gag-table">
            <thead>
              <tr>
                <th>Source & Authority</th>
                <th>Jurisdiction</th>
                <th>Status</th>
                <th>Verified / Expires</th>
                <th>Disclosure</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((src) => (
                <tr key={src.id}>
                  <td>
                    <strong>{src.title}</strong>
                    <div>
                      <small>{src.authority}</small>
                    </div>
                    {src.safeUrl ? (
                      <a href={src.safeUrl} target="_blank" rel="noopener noreferrer">
                        {src.safeUrl} ↗
                      </a>
                    ) : (
                      <small>
                        <em>No verified URL</em>
                      </small>
                    )}
                  </td>
                  <td>
                    {src.jurisdiction}
                    <div>
                      <small>{src.ruleVersion}</small>
                    </div>
                  </td>
                  <td>
                    <SourceStatusBadge status={src.effectiveStatus} lang={lang} />
                    {src.dataKind === 'illustrative_edge_case' && (
                      <div style={{ marginTop: '0.25rem' }}>
                        <small>[Illustrative Edge Case]</small>
                      </div>
                    )}
                  </td>
                  <td>
                    {src.lastVerifiedDate || 'Unverified'}
                    {src.expiresOn && (
                      <div>
                        <small>Exp: {src.expiresOn}</small>
                      </div>
                    )}
                  </td>
                  <td>{src.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function GapReportPanel({ onSubmitGapReport }) {
  const [reportType, setReportType] = useState('broken_or_moved_url');
  const [scopeLabel, setScopeLabel] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});
  const [savedNotice, setSavedNotice] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    setSavedNotice('');
    const res = buildGapReport({ reportType, scopeLabel, officialUrl, summary });
    if (!res.valid) {
      setErrors(res.errors);
      return;
    }
    setErrors({});
    onSubmitGapReport(res.report);
    setScopeLabel('');
    setOfficialUrl('');
    setSummary('');
    setSavedNotice(
      'Gap report queued locally for the Admin Maintenance Console (nothing was transmitted over the network).'
    );
  }

  return (
    <section aria-labelledby="gag-report-heading">
      <div className="gag-card">
        <h2 id="gag-report-heading">Report Missing, Broken, or Outdated Official Information</h2>
        <p>
          Help maintain verified apprenticeship sources. Reports stay strictly inside this
          browser’s local Admin Maintenance review queue and reject personal data.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="gag-grid-2">
            <div className="gag-field">
              <label htmlFor="gag-gap-type">Issue Type</label>
              <select
                id="gag-gap-type"
                className="gag-select"
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
              >
                {VALID_GAP_REPORT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="gag-field">
              <label htmlFor="gag-gap-scope">Affected State / Track / Authority</label>
              <input
                id="gag-gap-scope"
                type="text"
                className="gag-input"
                value={scopeLabel}
                onChange={(e) => setScopeLabel(e.target.value)}
                placeholder="e.g., Delhi DTTE grievance URL"
              />
              {errors.scopeLabel && (
                <span className="gag-field-error" role="alert">
                  {errors.scopeLabel}
                </span>
              )}
            </div>
          </div>

          <div className="gag-field">
            <label htmlFor="gag-gap-url">Optional Official HTTPS URL</label>
            <input
              id="gag-gap-url"
              type="url"
              className="gag-input"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://dgt.gov.in/"
            />
            {errors.officialUrl && (
              <span className="gag-field-error" role="alert">
                {errors.officialUrl}
              </span>
            )}
          </div>

          <div className="gag-field">
            <label htmlFor="gag-gap-summary">Factual Summary (No Personal Data)</label>
            <textarea
              id="gag-gap-summary"
              className="gag-textarea"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe what moved, expired, conflicted, or is missing (15–1200 characters)."
            />
            {errors.summary && (
              <span className="gag-field-error" role="alert">
                {errors.summary}
              </span>
            )}
          </div>

          <button type="submit" className="gag-btn gag-btn--primary">
            Queue Local Gap Report
          </button>
        </form>

        {savedNotice && (
          <div className="gag-banner gag-banner--success" role="status" aria-live="polite">
            {savedNotice}
          </div>
        )}
      </div>
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section aria-labelledby="gag-glossary-heading">
      <div className="gag-card">
        <h2 id="gag-glossary-heading">Plain-Language Apprenticeship Glossary</h2>
        <div className="gag-grid-2">
          {GLOSSARY_ITEMS.map((item) => (
            <article key={item.term} className="gag-split-panel">
              <h3>{item.term}</h3>
              <p style={{ margin: 0 }}>{item.definition}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
