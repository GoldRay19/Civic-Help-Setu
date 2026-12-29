/**
 * @file GuidePanels.jsx
 * @description Accessible section panels for Public Hostel Safety, Maintenance
 * and Student Complaint Escalation (#6942).
 *
 * Every official link displays its authority, last-verified date, geography,
 * rule version, and freshness badge right at the point of use.
 */

import { useState } from 'react';
import {
  AUTHORITY_TIERS,
  HOSTEL_TYPES,
  ISSUE_CATEGORIES,
  STATE_JURISDICTIONS,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import { CORRECTION_ISSUE_TYPES } from './schema.js';
import { buildCorrectionReportDraft } from './engine.js';
import { cleanReferenceUrl } from './privacy.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

function FreshnessBadge({ effectiveState, badgeLabel, dataKind }) {
  const safeState = effectiveState || 'unavailable';
  return (
    <span style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap' }}>
      <span className={`phsc-badge phsc-badge--${safeState}`}>
        {badgeLabel || '[UNAVAILABLE]'}
      </span>
      {dataKind === 'illustrative_demo' && (
        <span className="phsc-badge phsc-badge--demo">[ILLUSTRATIVE DEMO]</span>
      )}
    </span>
  );
}

function WarningBannerList({ warnings }) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <ul className="phsc-warning-list" aria-label="Safety and data quality notices">
      {warnings.map((w) => (
        <li
          key={w.code}
          className={`phsc-warning-item${
            w.severity === 'critical'
              ? ' phsc-warning-item--critical'
              : w.severity === 'high'
                ? ' phsc-warning-item--high'
                : ''
          }`}
        >
          {w.message}
        </li>
      ))}
    </ul>
  );
}

export function TriagePanel({ state, onChange, plan }) {
  const errors = plan.validation?.errors || {};

  return (
    <section aria-labelledby="phsc-triage-heading">
      <h2 id="phsc-triage-heading">Guided Decision Triage</h2>
      <p className="phsc-lead">
        Select your hostel type, jurisdiction, issue category, and safety context. No personal
        identifiers, room numbers, or uploads are requested.
      </p>

      <div className="phsc-grid">
        <div className="phsc-field">
          <label htmlFor="phsc-state">State / Union Territory</label>
          <select
            id="phsc-state"
            className="phsc-select"
            value={state.stateId}
            onChange={(e) => onChange({ stateId: e.target.value })}
          >
            {STATE_JURISDICTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="phsc-field">
          <label htmlFor="phsc-tier">Primary Tier Focus</label>
          <select
            id="phsc-tier"
            className="phsc-select"
            value={state.tierId}
            onChange={(e) => onChange({ tierId: e.target.value })}
          >
            {AUTHORITY_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="phsc-field">
          <label htmlFor="phsc-area">Local Area Type</label>
          <select
            id="phsc-area"
            className="phsc-select"
            value={state.areaType}
            onChange={(e) => onChange({ areaType: e.target.value })}
          >
            <option value="urban">Urban (Municipal Corporation / Council / ULB)</option>
            <option value="rural">Rural (Block / Gram Panchayat)</option>
          </select>
        </div>

        <div className="phsc-field">
          <label htmlFor="phsc-hostel-type">Hostel Type</label>
          <select
            id="phsc-hostel-type"
            className="phsc-select"
            value={state.hostelTypeId}
            onChange={(e) => onChange({ hostelTypeId: e.target.value })}
          >
            {HOSTEL_TYPES.map((h) => (
              <option key={h.id} value={h.id}>
                {h.label}
              </option>
            ))}
          </select>
        </div>

        <div className="phsc-field">
          <label htmlFor="phsc-issue">Issue Category</label>
          <select
            id="phsc-issue"
            className="phsc-select"
            value={state.issueCategoryId}
            onChange={(e) => onChange({ issueCategoryId: e.target.value })}
          >
            {ISSUE_CATEGORIES.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </div>

        <div className="phsc-field">
          <label htmlFor="phsc-resident">Resident Category</label>
          <select
            id="phsc-resident"
            className="phsc-select"
            value={state.residentCategory}
            onChange={(e) => onChange({ residentCategory: e.target.value })}
          >
            <option value="adult_student">Adult College / University Student (18+)</option>
            <option value="working_adult">Working Women / Adult Hostel Resident (18+)</option>
            <option value="minor_school">Minor School / EMRS Resident (Under 18)</option>
          </select>
        </div>

        <div className="phsc-field">
          <label htmlFor="phsc-status">Current Complaint Status</label>
          <select
            id="phsc-status"
            className="phsc-select"
            value={state.currentStatusCode}
            onChange={(e) => onChange({ currentStatusCode: e.target.value })}
          >
            {STATUS_EXPLANATIONS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="phsc-field">
          <label htmlFor="phsc-days">Days Since Written Complaint (optional)</label>
          <input
            id="phsc-days"
            type="number"
            min="0"
            max="1095"
            className="phsc-input"
            value={state.daysSinceComplaint}
            placeholder="e.g. 10"
            onChange={(e) => onChange({ daysSinceComplaint: e.target.value })}
          />
          {errors.daysSinceComplaint && (
            <span className="phsc-field-error" role="alert">
              {errors.daysSinceComplaint}
            </span>
          )}
        </div>

        <div className="phsc-field">
          <label htmlFor="phsc-incident-date">Incident Date (YYYY-MM-DD, optional)</label>
          <input
            id="phsc-incident-date"
            type="text"
            inputMode="numeric"
            className="phsc-input"
            placeholder="2026-12-20"
            value={state.incidentDate}
            onChange={(e) => onChange({ incidentDate: e.target.value })}
          />
          {errors.incidentDate && (
            <span className="phsc-field-error" role="alert">
              {errors.incidentDate}
            </span>
          )}
        </div>
      </div>

      <div className="phsc-check-grid" role="group" aria-label="Safety and escalation flags">
        <label className="phsc-check-item">
          <input
            type="checkbox"
            checked={Boolean(state.isImmediateDanger)}
            onChange={(e) => onChange({ isImmediateDanger: e.target.checked })}
          />
          <span>Immediate physical, fire, electrical, medical, or assault danger</span>
        </label>

        <label className="phsc-check-item">
          <input
            type="checkbox"
            checked={Boolean(state.isRetaliationRisk)}
            onChange={(e) => onChange({ isRetaliationRisk: e.target.checked })}
          />
          <span>Fear of retaliation, room eviction, or academic pressure</span>
        </label>

        <label className="phsc-check-item">
          <input
            type="checkbox"
            checked={Boolean(state.prefersAnonymousRoute)}
            onChange={(e) => onChange({ prefersAnonymousRoute: e.target.checked })}
          />
          <span>Prefer anonymous / external-first reporting route</span>
        </label>

        <label className="phsc-check-item">
          <input
            type="checkbox"
            checked={Boolean(state.affectedMultipleResidents)}
            onChange={(e) => onChange({ affectedMultipleResidents: e.target.checked })}
          />
          <span>Issue affects multiple residents (collective safety risk)</span>
        </label>
      </div>

      <WarningBannerList warnings={plan.warnings} />
    </section>
  );
}

export function AuthorityPanel({ plan }) {
  return (
    <section aria-labelledby="phsc-authority-heading">
      <h2 id="phsc-authority-heading">
        Authority & Jurisdiction Map — {plan.state.name}
      </h2>
      <p className="phsc-lead">
        {plan.hostelType.label}: {plan.hostelType.note}
      </p>

      <div className="phsc-card-list">
        {plan.authorityMatrix.map((row) => {
          const isFocus = row.tierId === plan.tier.id;
          return (
            <article
              key={row.tierId}
              className={`phsc-card${isFocus ? ' phsc-card--high' : ''}`}
            >
              <div className="phsc-card-header">
                <h3>{row.tierLabel}{isFocus ? ' — Selected Focus' : ''}</h3>
                <span className="phsc-badge phsc-badge--verified">
                  {row.tierId === 'local_body' ? plan.input.areaType.toUpperCase() : row.tierId.toUpperCase()}
                </span>
              </div>
              <p><strong>Authority:</strong> {row.authority}</p>
              <p>{row.role}</p>
              <p>
                <a
                  className="phsc-link"
                  href={cleanReferenceUrl(row.sourceUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Official Portal ({cleanReferenceUrl(row.sourceUrl)})
                </a>
              </p>
            </article>
          );
        })}
      </div>

      <h3>Relevant Official Sources at Point of Use</h3>
      <div className="phsc-card-list">
        {plan.relevantSources.map((src) => (
          <article key={src.id} className="phsc-card">
            <div className="phsc-card-header">
              <strong>{src.title}</strong>
              <FreshnessBadge
                effectiveState={src.effectiveState}
                badgeLabel={src.badgeLabel}
                dataKind={src.dataKind}
              />
            </div>
            <p>{src.notes}</p>
            <div className="phsc-meta-row">
              <span><strong>Authority:</strong> {src.authority}</span>
              <span><strong>Geography:</strong> {src.geography}</span>
              <span><strong>Rule Version:</strong> {src.ruleVersion}</span>
              <span><strong>Last Verified:</strong> {src.lastVerifiedAt}</span>
            </div>
            <p style={{ marginBottom: 0 }}>
              <a
                className="phsc-link"
                href={src.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {src.safeUrl}
              </a>
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function DocumentsPanel({ state, onChange, plan }) {
  const toggleDoc = (docId) => {
    const current = Array.isArray(state.checkedDocIds) ? state.checkedDocIds : [];
    const next = current.includes(docId)
      ? current.filter((id) => id !== docId)
      : [...current, docId];
    onChange({ checkedDocIds: next });
  };

  return (
    <section aria-labelledby="phsc-docs-heading">
      <h2 id="phsc-docs-heading">Document Preparation & Privacy Checklist</h2>
      <p className="phsc-lead">
        Tailored for <strong>{plan.issue.label}</strong>. Keep actual IDs, receipts, medical
        records, and photos offline on your own device — never upload them into Civic Help Setu.
      </p>

      <p className="phsc-progress" aria-live="polite">
        Prepared: {plan.checklistProgress.completed} of {plan.checklistProgress.total} items
      </p>

      <div className="phsc-card-list">
        {plan.checklist.map((item) => (
          <label key={item.id} className="phsc-check-item">
            <input
              type="checkbox"
              checked={item.checked}
              onChange={() => toggleDoc(item.id)}
            />
            <span>
              <strong>{item.label}</strong>
              {item.required ? ' (Core item)' : ' (Optional / if available)'}
              <br />
              <small style={{ color: '#475569' }}>Privacy tip: {item.privacyTip}</small>
            </span>
          </label>
        ))}
      </div>

      <div className="phsc-field" style={{ marginTop: '1.25rem' }}>
        <label htmlFor="phsc-notes">
          Private Non-Identifying Notes (automatically redacted before local save or export)
        </label>
        <textarea
          id="phsc-notes"
          className="phsc-textarea"
          value={state.notes}
          placeholder="Example: Water filter near ground floor corridor non-functional since Monday evening."
          onChange={(e) => onChange({ notes: e.target.value })}
        />
        <small style={{ color: '#475569' }}>
          Do not enter student names, roll numbers, room numbers, phone numbers, Aadhaar, or FIR
          references. Redaction strips detected identifiers automatically on save/export.
        </small>
      </div>
    </section>
  );
}

export function ProcessStatusPanel({ state, onChange, plan }) {
  const toggleStage = (stageId) => {
    const current = Array.isArray(state.completedStageIds) ? state.completedStageIds : [];
    const next = current.includes(stageId)
      ? current.filter((id) => id !== stageId)
      : [...current, stageId];
    onChange({ completedStageIds: next });
  };

  return (
    <section aria-labelledby="phsc-process-heading">
      <h2 id="phsc-process-heading">Process Stages & Status Explanations</h2>
      <p className="phsc-lead">
        Current status: <strong>{plan.statusInfo.label}</strong>
      </p>

      <article
        className={`phsc-card${plan.statusInfo.escalationSuggested ? ' phsc-card--high' : ''}`}
      >
        <h3>{plan.statusInfo.label}</h3>
        <p>{plan.statusInfo.meaning}</p>
        <p><strong>Suggested Next Step:</strong> {plan.statusInfo.nextStep}</p>
        {plan.statusInfo.escalationSuggested && (
          <p style={{ color: '#9a3412', fontWeight: 700, marginBottom: 0 }}>
            Escalation recommended based on your current status, elapsed days, or safety flags.
          </p>
        )}
      </article>

      <h3>Standard Escalation Workflow</h3>
      <div className="phsc-card-list">
        {plan.stages.map((stage) => (
          <label key={stage.id} className="phsc-check-item">
            <input
              type="checkbox"
              checked={stage.completed}
              onChange={() => toggleStage(stage.id)}
            />
            <span>
              <strong>
                Stage {stage.order}: {stage.title}
              </strong>{' '}
              <small style={{ color: '#475569' }}>({stage.typicalWindow})</small>
              <br />
              <span>{stage.summary}</span>
            </span>
          </label>
        ))}
      </div>

      <h3>All Status Explanations</h3>
      <div className="phsc-card-list">
        {plan.allStatuses.map((s) => (
          <article key={s.code} className="phsc-card">
            <strong>{s.label}</strong>
            <p style={{ margin: '0.3rem 0' }}>{s.meaning}</p>
            <small style={{ color: '#334155' }}>Next: {s.nextStep}</small>
          </article>
        ))}
      </div>
    </section>
  );
}

export function EscalationPanel({ plan }) {
  return (
    <section aria-labelledby="phsc-escalation-heading">
      <h2 id="phsc-escalation-heading">Safe Escalation Options & Emergency Helplines</h2>
      <p className="phsc-lead">
        Ordered for <strong>{plan.issue.label}</strong> in <strong>{plan.state.name}</strong>.
        Civic Help Setu never files complaints on your behalf or guarantees outcomes.
      </p>

      <WarningBannerList warnings={plan.warnings} />

      <h3>Recommended Escalation Ladder</h3>
      <div className="phsc-card-list">
        {plan.escalationLadder.map((step) => (
          <article
            key={`${step.order}-${step.level}`}
            className={`phsc-card${
              step.priority === 'critical'
                ? ' phsc-card--critical'
                : step.priority === 'high'
                  ? ' phsc-card--high'
                  : ''
            }`}
          >
            <div className="phsc-card-header">
              <h3>
                {step.order}. {step.level}: {step.title}
              </h3>
              {step.sourceMeta && (
                <FreshnessBadge
                  effectiveState={step.sourceMeta.effectiveState}
                  badgeLabel={step.sourceMeta.badgeLabel}
                />
              )}
            </div>
            <p>{step.action}</p>
            <p>
              <a
                className="phsc-link"
                href={cleanReferenceUrl(step.officialUrl)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {step.officialLabel}
              </a>
            </p>
            {step.sourceMeta && (
              <div className="phsc-meta-row">
                <span><strong>Authority:</strong> {step.sourceMeta.authority}</span>
                <span><strong>Geography:</strong> {step.sourceMeta.geography}</span>
                <span><strong>Rule Version:</strong> {step.sourceMeta.ruleVersion}</span>
                <span><strong>Last Verified:</strong> {step.sourceMeta.lastVerifiedAt}</span>
              </div>
            )}
            <small style={{ display: 'block', marginTop: '0.4rem', color: '#475569' }}>
              Safety & Privacy: {step.anonymousNote}
            </small>
          </article>
        ))}
      </div>

      <h3>24x7 Official Emergency & Safeguarding Helplines (India)</h3>
      <div className="phsc-grid">
        {plan.emergencyContacts.map((contact) => (
          <article key={contact.id} className="phsc-card phsc-card--critical">
            <strong>{contact.label}</strong>
            <p style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0.35rem 0' }}>
              {contact.number} <small style={{ fontSize: '0.8rem', fontWeight: 500 }}>({contact.availability})</small>
            </p>
            <p style={{ margin: '0 0 0.4rem' }}>{contact.scope}</p>
            <a
              className="phsc-link"
              href={cleanReferenceUrl(contact.sourceUrl)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Official Source
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}

export function SourcesPanel({ plan }) {
  const [tierFilter, setTierFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = plan.allSources.filter((src) => {
    if (tierFilter !== 'all' && src.tier !== tierFilter) return false;
    if (freshnessFilter !== 'all' && src.effectiveState !== freshnessFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${src.title} ${src.authority} ${src.geography} ${src.ruleVersion} ${src.notes}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const resetFilters = () => {
    setTierFilter('all');
    setFreshnessFilter('all');
    setSearchQuery('');
  };

  return (
    <section aria-labelledby="phsc-sources-heading">
      <h2 id="phsc-sources-heading">Official Sources & Freshness Registry</h2>
      <p className="phsc-lead">
        Snapshot date: <strong>{plan.meta.referenceDate}</strong>. Verified records older than{' '}
        <strong>{plan.meta.staleThresholdDays} days</strong> are automatically flagged{' '}
        <strong>[OUTDATED]</strong>. Currently {plan.degradedSourceCount} of {plan.allSources.length}{' '}
        entries carry degraded-data transparency flags (conflicting, incomplete, unavailable, or
        outdated).
      </p>

      <div className="phsc-filter-row">
        <div className="phsc-field">
          <label htmlFor="phsc-src-search">Search Sources</label>
          <input
            id="phsc-src-search"
            type="search"
            className="phsc-input"
            placeholder="Search state, UGC, fire, FSSAI..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="phsc-field">
          <label htmlFor="phsc-src-tier">Filter by Tier</label>
          <select
            id="phsc-src-tier"
            className="phsc-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="district">District</option>
            <option value="local_body">Local-Body / Campus</option>
          </select>
        </div>
        <div className="phsc-field">
          <label htmlFor="phsc-src-freshness">Filter by Freshness</label>
          <select
            id="phsc-src-freshness"
            className="phsc-select"
            value={freshnessFilter}
            onChange={(e) => setFreshnessFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">[VERIFIED]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="incomplete">[INCOMPLETE]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
            <option value="outdated">[OUTDATED]</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Try clearing your search term or selecting broader tier and freshness filters."
          actionLabel="Reset Filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="phsc-card-list">
          {filtered.map((src) => (
            <article key={src.id} className="phsc-card">
              <div className="phsc-card-header">
                <h3>{src.title}</h3>
                <FreshnessBadge
                  effectiveState={src.effectiveState}
                  badgeLabel={src.badgeLabel}
                  dataKind={src.dataKind}
                />
              </div>
              <p>{src.notes}</p>
              <div className="phsc-meta-row">
                <span><strong>Authority:</strong> {src.authority}</span>
                <span><strong>Geography:</strong> {src.geography}</span>
                <span><strong>Rule Version:</strong> {src.ruleVersion}</span>
                <span>
                  <strong>Last Verified:</strong> {src.lastVerifiedAt}
                  {src.staleAutoPromoted ? ' (auto-promoted >180 days)' : ''}
                </span>
              </div>
              <p style={{ marginBottom: 0 }}>
                <a
                  className="phsc-link"
                  href={src.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {src.safeUrl}
                </a>
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionPanel({ plan }) {
  const [issueType, setIssueType] = useState('outdated_url');
  const [geography, setGeography] = useState(plan.state.name);
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const built = buildCorrectionReportDraft({
      issueType,
      geography,
      officialUrl,
      summary,
    });
    setResult(built);
  };

  return (
    <section aria-labelledby="phsc-correction-heading">
      <h2 id="phsc-correction-heading">Report Outdated or Incorrect Guidance (Local Draft)</h2>
      <p className="phsc-lead">
        Generate an <strong>unsent local JSON draft</strong> to report outdated URLs, rule
        changes, conflicting desk notices, or accessibility barriers. Personal data is strictly
        blocked and never echoed back.
      </p>

      <form onSubmit={handleSubmit}>
        <div className="phsc-grid">
          <div className="phsc-field">
            <label htmlFor="phsc-corr-type">Issue Type</label>
            <select
              id="phsc-corr-type"
              className="phsc-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="phsc-field">
            <label htmlFor="phsc-corr-geo">Affected Geography / Institution Scope</label>
            <input
              id="phsc-corr-geo"
              type="text"
              className="phsc-input"
              value={geography}
              placeholder="e.g. Maharashtra — Pune District"
              onChange={(e) => setGeography(e.target.value)}
            />
          </div>

          <div className="phsc-field">
            <label htmlFor="phsc-corr-url">Official HTTPS URL (optional)</label>
            <input
              id="phsc-corr-url"
              type="url"
              className="phsc-input"
              value={officialUrl}
              placeholder="https://grievances.maharashtra.gov.in/"
              onChange={(e) => setOfficialUrl(e.target.value)}
            />
          </div>
        </div>

        <div className="phsc-field" style={{ marginTop: '0.9rem' }}>
          <label htmlFor="phsc-corr-summary">
            Factual Summary (minimum 15 chars, zero personal data)
          </label>
          <textarea
            id="phsc-corr-summary"
            className="phsc-textarea"
            value={summary}
            placeholder="Describe which portal link, department title, or rule version needs updating."
            onChange={(e) => setSummary(e.target.value)}
          />
        </div>

        <div style={{ marginTop: '0.9rem' }}>
          <button type="submit" className="phsc-btn">
            Validate & Generate Local Draft
          </button>
        </div>
      </form>

      {result && !result.ok && (
        <ul className="phsc-warning-list" role="alert" aria-live="assertive">
          {result.errors.map((err, idx) => (
            <li key={idx} className="phsc-warning-item phsc-warning-item--critical">
              {err}
            </li>
          ))}
        </ul>
      )}

      {result && result.ok && (
        <div role="status" aria-live="polite" style={{ marginTop: '1rem' }}>
          <p className="phsc-banner phsc-banner--scope">
            <strong>Unsent local draft ready.</strong> Nothing was transmitted. Submit verified
            updates via a GitHub issue or pull request against{' '}
            <code>src/features/publicHostelSafetyComplaintEscalation/catalog.js</code>.
          </p>
          <pre className="phsc-code-box">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}
