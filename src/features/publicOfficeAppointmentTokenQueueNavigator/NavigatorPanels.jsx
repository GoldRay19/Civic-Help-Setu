/**
 * @file NavigatorPanels.jsx
 * @description Reusable, accessible sub-panels for the Public Office
 * Appointment, Token and Queue Accessibility Navigator (#7336).
 */

import { useState } from 'react';
import {
  CORRECTION_ISSUE_TYPES,
  ILLUSTRATIVE_FEED_SCENARIOS,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildPlainTextSummary,
  evaluateLiveQueueStatus,
  getApplicableSources,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

function SafeOfficialLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span>{label} (link unavailable)</span>;
  return (
    <a className="poq-link" href={safe} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

function FreshnessBadge({ freshness }) {
  const state = freshness?.effectiveState || 'unavailable';
  const code = freshness?.badge?.code || 'UNAVAILABLE';
  return <span className={`poq-badge poq-badge--${state}`}>[{code}]</span>;
}

export function OverviewPanel({ plan }) {
  const { dataQualityFlags, jurisdiction, office, isFallbackJurisdiction, asOfDate } = plan;

  return (
    <section
      id="poq-panel-overview"
      role="tabpanel"
      aria-labelledby="poq-tab-overview"
      className="poq-panel"
    >
      <div className="poq-panel__header">
        <h2>Point-of-Use Provenance &amp; Summary</h2>
        <span className="poq-counter">Reference Date: {asOfDate}</span>
      </div>

      {isFallbackJurisdiction && (
        <div className="poq-banner poq-banner--warning" role="note">
          <strong>Fallback Jurisdiction Active</strong>
          No state-specific counter record is verified here for this selection. Do not assume
          another state’s fee, token cap, or booking rule applies. Check the official{' '}
          <SafeOfficialLink url={jurisdiction.citizenPortal.url} label={jurisdiction.citizenPortal.label} />.
        </div>
      )}

      {(dataQualityFlags.outdatedCount > 0 || dataQualityFlags.conflictingCount > 0) && (
        <div className="poq-banner poq-banner--warning" role="note">
          <strong>Data Freshness Notice</strong>
          This view includes {dataQualityFlags.conflictingCount} conflicting notice(s) and{' '}
          {dataQualityFlags.outdatedCount} outdated reference(s). Official portals and the latest
          local office notice board always take precedence.
        </div>
      )}

      <div className="poq-grid">
        <article className="poq-card">
          <h3>Selected Jurisdiction</h3>
          <p>
            <strong>{jurisdiction.name}</strong>
          </p>
          <p className="poq-meta-line">{jurisdiction.notes}</p>
          <p className="poq-meta-line">
            Citizen portal:{' '}
            <SafeOfficialLink
              url={jurisdiction.citizenPortal.url}
              label={jurisdiction.citizenPortal.label}
            />
          </p>
        </article>

        <article className="poq-card">
          <h3>Selected Office / Service Type</h3>
          <p>
            <strong>{office.label}</strong>
          </p>
          <p className="poq-meta-line">{office.plainSummary}</p>
          <p className="poq-meta-line">
            Official portal:{' '}
            <SafeOfficialLink url={office.officialDefaultUrl} label={office.officialDefaultUrl} />
          </p>
        </article>

        <article className="poq-card">
          <h3>Source Health Snapshot</h3>
          <p>
            <span className="poq-badge poq-badge--verified">
              [VERIFIED] {dataQualityFlags.verifiedCount}
            </span>
            <span className="poq-badge poq-badge--outdated">
              [OUTDATED] {dataQualityFlags.outdatedCount}
            </span>
            <span className="poq-badge poq-badge--conflicting">
              [CONFLICTING] {dataQualityFlags.conflictingCount}
            </span>
            <span className="poq-badge poq-badge--incomplete">
              [INCOMPLETE] {dataQualityFlags.incompleteCount}
            </span>
            <span className="poq-badge poq-badge--unavailable">
              [UNAVAILABLE] {dataQualityFlags.unavailableCount}
            </span>
          </p>
          <p className="poq-meta-line">
            Fees &amp; deadlines are linked to official sources; local counter wait times and daily
            token caps are never invented.
          </p>
        </article>
      </div>

      <h3 style={{ marginTop: '1.25rem' }}>Key Assumptions &amp; Safeguards</h3>
      <ul className="poq-list">
        {plan.assumptions.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}

export function RoutesPanel({ plan }) {
  const { appointmentRoute, walkInRoute, priorityRoute, onlineAlternative } = plan.routes;

  return (
    <section
      id="poq-panel-routes"
      role="tabpanel"
      aria-labelledby="poq-tab-routes"
      className="poq-panel"
    >
      <h2>Appointment, Walk-In, Priority &amp; Complaint Routes</h2>

      <div className="poq-grid">
        <article
          className={`poq-card ${appointmentRoute.recommended ? 'poq-card--recommended' : ''}`}
        >
          {appointmentRoute.recommended && (
            <span className="poq-badge poq-badge--recommended">RECOMMENDED FIRST CHECK</span>
          )}
          <h3>{appointmentRoute.title}</h3>
          <p>{appointmentRoute.summary}</p>
          <p className="poq-meta-line">
            <strong>Fee rule:</strong> {appointmentRoute.feeStatus}
          </p>
          <p className="poq-meta-line">
            <strong>Deadline / slot rule:</strong> {appointmentRoute.deadlineStatus}
          </p>
          <p className="poq-meta-line">
            Official portal:{' '}
            <SafeOfficialLink
              url={appointmentRoute.officialUrl}
              label={appointmentRoute.officialUrl}
            />
          </p>
          <ul className="poq-list">
            {appointmentRoute.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </article>

        <article className={`poq-card ${walkInRoute.recommended ? 'poq-card--recommended' : ''}`}>
          {walkInRoute.recommended && (
            <span className="poq-badge poq-badge--recommended">RECOMMENDED ACCESSIBLE FALLBACK</span>
          )}
          <h3>{walkInRoute.title}</h3>
          <p>{walkInRoute.summary}</p>
          <p className="poq-meta-line">
            <strong>Fee rule:</strong> {walkInRoute.feeStatus}
          </p>
          <p className="poq-meta-line">
            <strong>Timing / cap rule:</strong> {walkInRoute.deadlineStatus}
          </p>
          <p className="poq-meta-line">
            Digital alternative: {onlineAlternative}
          </p>
          <ul className="poq-list">
            {walkInRoute.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </article>

        <article className={`poq-card ${priorityRoute.recommended ? 'poq-card--recommended' : ''}`}>
          {priorityRoute.recommended && (
            <span className="poq-badge poq-badge--recommended">RELEVANT TO SELECTED NEED</span>
          )}
          <h3>{priorityRoute.title}</h3>
          <p>{priorityRoute.summary}</p>
          <ul className="poq-list">
            {priorityRoute.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
          {priorityRoute.references.length > 0 && (
            <div style={{ marginTop: '0.65rem' }}>
              <p className="poq-meta-line">
                <strong>Official legal / accessibility references:</strong>
              </p>
              <ul className="poq-list">
                {priorityRoute.references.map((ref) => (
                  <li key={ref.url}>
                    <SafeOfficialLink url={ref.url} label={ref.label} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      </div>

      <h3 style={{ marginTop: '1.35rem' }}>Official Complaint &amp; Escalation Routes</h3>
      <div className="poq-table-wrap">
        <table className="poq-table">
          <thead>
            <tr>
              <th>Portal</th>
              <th>Authority</th>
              <th>When to Use</th>
              <th>Last Verified</th>
            </tr>
          </thead>
          <tbody>
            {plan.complaintRoutes.map((route) => (
              <tr key={route.url}>
                <td>
                  <SafeOfficialLink url={route.url} label={route.label} />
                </td>
                <td>{route.authority}</td>
                <td>{route.whenToUse}</td>
                <td>{route.lastVerifiedAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function LiveQueueGatekeeperPanel() {
  const [scenarioId, setScenarioId] = useState('none_connected');
  const scenario =
    ILLUSTRATIVE_FEED_SCENARIOS.find((s) => s.id === scenarioId) ||
    ILLUSTRATIVE_FEED_SCENARIOS[0];

  const evaluation = evaluateLiveQueueStatus(scenario.feed, {
    nowIso: scenario.feed?.nowIso || null,
    isIllustrativeDemo: scenario.dataKind === 'illustrative_demo',
  });

  return (
    <section
      id="poq-panel-queue"
      role="tabpanel"
      aria-labelledby="poq-tab-queue"
      className="poq-panel"
    >
      <h2>Live Queue Status Gatekeeper (Transparency Check)</h2>
      <p>
        Civic Help Setu does <strong>not</strong> connect to live public-office queue servers. Use
        this interactive checker to inspect how unverified, stale, future-dated, missing, or
        official-source sample payloads are handled safely without inventing numbers.
      </p>

      <div className="poq-field" style={{ maxWidth: 520 }}>
        <label htmlFor="poq-feed-scenario">Inspect feed verification scenario</label>
        <select
          id="poq-feed-scenario"
          className="poq-select"
          value={scenarioId}
          onChange={(e) => setScenarioId(e.target.value)}
        >
          {ILLUSTRATIVE_FEED_SCENARIOS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div
        className={`poq-banner ${
          evaluation.showNumericValues ? 'poq-banner--warning' : 'poq-banner--disclaimer'
        }`}
        style={{ marginTop: '1rem' }}
        aria-live="polite"
      >
        <strong>
          {evaluation.isIllustrativeDemo
            ? 'ILLUSTRATIVE SAMPLE ONLY — NOT LIVE DATA FOR ANY REAL OFFICE'
            : 'Real-World Integration Status: Unconfirmed / Not Connected'}
        </strong>
        <p style={{ margin: '0.25rem 0' }}>
          <strong>Wait Time Display:</strong> {evaluation.displayWaitText}
        </p>
        <p style={{ margin: '0.25rem 0' }}>
          <strong>Token Position Display:</strong> {evaluation.displayTokenText}
        </p>
        {evaluation.ageMinutes !== null && (
          <p style={{ margin: '0.25rem 0' }}>
            <strong>Feed Age:</strong> {evaluation.ageMinutes} min (max allowed: 5 min)
          </p>
        )}
        <p style={{ margin: '0.25rem 0' }}>
          <strong>Gatekeeper Notes:</strong> {evaluation.reasons.join(' ')}
        </p>
      </div>

      <h3>Rules for Showing Any Live Queue Number</h3>
      <ul className="poq-list">
        <li>Source must be explicitly marked as an authority-controlled live feed.</li>
        <li>Source URL must be HTTPS on a verified <code>.gov.in</code> or <code>.nic.in</code> domain.</li>
        <li>Timestamp must be valid, not in the future, and no older than 5 minutes.</li>
        <li>Missing, null, or invalid values stay unavailable — never converted to <code>0</code>.</li>
        <li>Even a fresh feed never reserves a token or guarantees counter service.</li>
      </ul>
    </section>
  );
}

export function ChecklistPanel({
  plan,
  checkedDocIds,
  onToggleDoc,
  visitNotes,
  onChangeNotes,
  onPrint,
  onCopySummary,
  strings,
}) {
  const checkedSet = new Set(checkedDocIds);
  const completedCount = plan.checklist.filter((item) => checkedSet.has(item.id)).length;
  const summaryPreview = buildPlainTextSummary(plan, checkedDocIds, visitNotes);

  return (
    <section
      id="poq-panel-checklist"
      role="tabpanel"
      aria-labelledby="poq-tab-checklist"
      className="poq-panel"
    >
      <div className="poq-panel__header">
        <h2>Evidence, Document &amp; Visit-Readiness Checklist</h2>
        <span className="poq-counter">
          {completedCount} / {plan.checklist.length} ready
        </span>
      </div>

      <p>
        Verify final document requirements on{' '}
        <SafeOfficialLink url={plan.office.officialDefaultUrl} label={plan.office.officialDefaultUrl} />{' '}
        before travelling. Do <strong>not</strong> upload identity scans, medical certificates, or
        token slips here.
      </p>

      <ul className="poq-checklist">
        {plan.checklist.map((item) => {
          const isChecked = checkedSet.has(item.id);
          return (
            <li key={item.id} className="poq-checklist-item">
              <label className="poq-checkbox-row">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>
                  {item.label}{' '}
                  <span className="poq-meta-line">
                    ({item.required ? 'Required to verify' : 'Optional'})
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="poq-field" style={{ marginTop: '1rem' }}>
        <label htmlFor="poq-visit-notes">
          Personal non-sensitive visit notes (auto-redacted before export or local save)
        </label>
        <textarea
          id="poq-visit-notes"
          className="poq-textarea"
          value={visitNotes}
          onChange={(e) => onChangeNotes(e.target.value)}
          placeholder="Example: Ask reception desk about ground-floor seating and afternoon token cut-off."
        />
      </div>

      <div className="poq-btn-row">
        <button type="button" className="poq-btn" onClick={onPrint}>
          {strings.printBtn}
        </button>
        <button
          type="button"
          className="poq-btn poq-btn--secondary"
          onClick={() => onCopySummary(summaryPreview)}
        >
          {strings.copySummaryBtn}
        </button>
      </div>

      <details style={{ marginTop: '1rem' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
          Preview printable plain-text checklist
        </summary>
        <pre className="poq-pre">{summaryPreview}</pre>
      </details>
    </section>
  );
}

export function FollowUpPanel({ plan, onStatusMessage }) {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [jurisdiction, setJurisdiction] = useState(plan.jurisdiction.name);
  const [officeType, setOfficeType] = useState(plan.office.label);
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [draftText, setDraftText] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = buildCorrectionDraft({
      issueType,
      jurisdiction,
      officeType,
      sourceUrl,
      summary,
    });
    if (!result.valid) {
      setErrors(result.errors);
      setDraftText('');
      onStatusMessage('Please fix the validation errors in the correction draft form.');
      return;
    }
    setErrors([]);
    setDraftText(result.draftText);
    onStatusMessage('Safe local correction draft generated. Nothing was sent to any server.');
  };

  return (
    <section
      id="poq-panel-followup"
      role="tabpanel"
      aria-labelledby="poq-tab-followup"
      className="poq-panel"
    >
      <h2>Follow-Up &amp; Source Correction Draft (Local Only)</h2>
      <p>
        Draft a non-sensitive correction note when an official link breaks, a walk-in rule changes,
        or an office notice conflicts with this guide. Nothing is transmitted externally. Do not
        include Aadhaar, PAN, phone numbers, email addresses, token/ARN IDs, or medical diagnoses.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="poq-grid">
          <div className="poq-field">
            <label htmlFor="poq-corr-type">Issue type</label>
            <select
              id="poq-corr-type"
              className="poq-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="poq-field">
            <label htmlFor="poq-corr-jurisdiction">Affected State / UT / District</label>
            <input
              id="poq-corr-jurisdiction"
              type="text"
              className="poq-input"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              placeholder="e.g., Punjab — District notice"
            />
          </div>

          <div className="poq-field">
            <label htmlFor="poq-corr-office">Office / service type (optional)</label>
            <input
              id="poq-corr-office"
              type="text"
              className="poq-input"
              value={officeType}
              onChange={(e) => setOfficeType(e.target.value)}
            />
          </div>

          <div className="poq-field">
            <label htmlFor="poq-corr-url">Official HTTPS .gov.in / .nic.in reference URL (optional)</label>
            <input
              id="poq-corr-url"
              type="url"
              className="poq-input"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://example.gov.in/notice"
            />
          </div>
        </div>

        <div className="poq-field" style={{ marginTop: '0.9rem' }}>
          <label htmlFor="poq-corr-summary">
            Describe the outdated, conflicting, or missing guidance (min 15 characters)
          </label>
          <textarea
            id="poq-corr-summary"
            className="poq-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what changed on the official portal notice without adding personal identifiers."
          />
        </div>

        {errors.length > 0 && (
          <div className="poq-banner poq-banner--error" role="alert" style={{ marginTop: '0.85rem' }}>
            <strong>Cannot generate draft yet</strong>
            <ul className="poq-list">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="poq-btn-row">
          <button type="submit" className="poq-btn">
            Generate safe local draft
          </button>
        </div>
      </form>

      {draftText && (
        <div className="poq-banner poq-banner--success" role="status" style={{ marginTop: '1rem' }}>
          <strong>Safe local correction draft ready (not submitted)</strong>
          <pre className="poq-pre">{draftText}</pre>
        </div>
      )}
    </section>
  );
}

export function SourcesAuditPanel({ plan, strings }) {
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = getApplicableSources({
    jurisdictionId: plan.jurisdiction.id,
    officeCategoryId: plan.office.id,
    freshnessFilter,
    searchQuery,
    asOfDate: plan.asOfDate,
  });

  return (
    <section
      id="poq-panel-sources"
      role="tabpanel"
      aria-labelledby="poq-tab-sources"
      className="poq-panel"
    >
      <h2>Official Sources &amp; Freshness Audit</h2>

      <div className="poq-filters" style={{ marginBottom: '1rem' }}>
        <div className="poq-field">
          <label htmlFor="poq-source-status">Filter by freshness status</label>
          <select
            id="poq-source-status"
            className="poq-select"
            value={freshnessFilter}
            onChange={(e) => setFreshnessFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="outdated">Outdated</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>

        <div className="poq-field">
          <label htmlFor="poq-source-search">Search sources</label>
          <input
            id="poq-source-search"
            type="search"
            className="poq-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search authority, portal, or rule…"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="poq-banner poq-banner--warning" role="status">
          <strong>{strings.emptyText}</strong>
          Try clearing the search query or selecting &ldquo;All statuses&rdquo;.
        </div>
      ) : (
        <div className="poq-table-wrap">
          <table className="poq-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Official Source &amp; Rule Version</th>
                <th>Authority &amp; Geography</th>
                <th>Fee / Deadline Note</th>
                <th>Last Verified</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((record) => (
                <tr key={record.id}>
                  <td>
                    <FreshnessBadge freshness={record.freshness} />
                    {record.freshness.warning && (
                      <p className="poq-meta-line">{record.freshness.warning}</p>
                    )}
                  </td>
                  <td>
                    <SafeOfficialLink url={record.sourceUrl} label={record.title} />
                    <p className="poq-meta-line">{record.summary}</p>
                    <p className="poq-meta-line">Version: {record.ruleVersion}</p>
                  </td>
                  <td>
                    <strong>{record.authority}</strong>
                    <p className="poq-meta-line">{record.geography}</p>
                  </td>
                  <td>
                    <p className="poq-meta-line">
                      <strong>Fee:</strong> {record.feeNote}
                    </p>
                    <p className="poq-meta-line">
                      <strong>Deadline:</strong> {record.deadlineNote}
                    </p>
                  </td>
                  <td>{record.lastVerifiedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
