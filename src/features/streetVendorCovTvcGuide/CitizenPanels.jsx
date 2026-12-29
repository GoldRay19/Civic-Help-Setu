/**
 * @file CitizenPanels.jsx
 * @description Accessible, responsive citizen-facing panels for Issue #7297:
 *  - WorkflowRouterPanel (survey status, application, renewal, zones, fees, grievance)
 *  - ZonesAndSchemePanel (vending zones, categories, CoV vs. PM SVANidhi)
 *  - UlbContactsPanel (searchable TVC/ULB contact directory with scope isolation)
 *  - EvidenceAndTrackerPanel (per-stage checklist + private local follow-up tracker)
 *  - GrievanceDraftPanel (privacy-safe draft builder; never submits externally)
 *  - SourcesAndGlossaryPanel (official source provenance, edge-case transparency, glossary)
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  COV_VS_SVANIDHI,
  NOTICE_ISSUES_LABELS,
  STATE_OPTIONS,
  SURVEY_STATE_OPTIONS,
  VENDING_ZONE_TYPES,
  VENDOR_CATEGORIES,
  WORKFLOW_STAGE_CATALOG,
} from './uiConstants.js';
import {
  buildGrievanceDraft,
  evaluateSourceFreshness,
  exportCitizenLogCsv,
  searchUlbContacts,
} from './engine.js';
import { maskShortRef, safeOfficialLinkHref } from './privacy.js';
import { FOLLOWUP_STATUSES, validateFollowUpEntry } from './schema.js';
import { GLOSSARY_TERMS, STATUS_LABELS } from './translations.js';

export function StatusBadge({ statusKey }) {
  const info = STATUS_LABELS[statusKey] || STATUS_LABELS.unverified;
  return (
    <span className={`sv-badge sv-badge--${info.tone}`} data-status={statusKey}>
      <span aria-hidden="true">{info.symbol}</span>
      <span>{info.label}</span>
    </span>
  );
}

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function WorkflowRouterPanel({
  stateCode,
  ulbId,
  ulbOptions,
  workflowStage,
  vendorCategory,
  surveyState,
  noticeIssue,
  routing,
  onStateChange,
  onUlbChange,
  onStageChange,
  onCategoryChange,
  onSurveyStateChange,
  onNoticeIssueChange,
  noLiveStatusNote,
  isOffline,
}) {
  const portalHref = safeOfficialLinkHref(routing.linkedPortalUrl);
  const actHref = safeOfficialLinkHref(routing.centralActSource?.url);

  return (
    <section className="sv-panel" aria-labelledby="sv-router-heading">
      <h2 id="sv-router-heading">Jurisdiction-Aware Street Vendor Workflow Router</h2>
      <p className="sv-hint">{noLiveStatusNote}</p>

      <div className="sv-grid" style={{ marginTop: '0.85rem' }}>
        <div className="sv-field">
          <label className="sv-label" htmlFor="sv-state-select">State / Union Territory</label>
          <select
            id="sv-state-select"
            className="sv-select"
            value={stateCode}
            onChange={(e) => onStateChange(e.target.value)}
          >
            {STATE_OPTIONS.map((st) => (
              <option key={st.code} value={st.code}>{st.label}</option>
            ))}
          </select>
        </div>

        <div className="sv-field">
          <label className="sv-label" htmlFor="sv-ulb-select">Urban Local Body (ULB)</label>
          <select
            id="sv-ulb-select"
            className="sv-select"
            value={ulbId}
            onChange={(e) => onUlbChange(e.target.value)}
          >
            {ulbOptions.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>

        <div className="sv-field">
          <label className="sv-label" htmlFor="sv-stage-select">What do you need help with?</label>
          <select
            id="sv-stage-select"
            className="sv-select"
            value={workflowStage}
            onChange={(e) => onStageChange(e.target.value)}
          >
            {WORKFLOW_STAGE_CATALOG.map((st) => (
              <option key={st.id} value={st.id}>{st.title}</option>
            ))}
          </select>
        </div>

        <div className="sv-field">
          <label className="sv-label" htmlFor="sv-category-select">Vendor Category</label>
          <select
            id="sv-category-select"
            className="sv-select"
            value={vendorCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
          >
            {VENDOR_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>

        <div className="sv-field">
          <label className="sv-label" htmlFor="sv-survey-select">Self-Reported Survey / CoV Status</label>
          <select
            id="sv-survey-select"
            className="sv-select"
            value={surveyState}
            onChange={(e) => onSurveyStateChange(e.target.value)}
          >
            {SURVEY_STATE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
        </div>

        {workflowStage === 'grievance' && (
          <div className="sv-field">
            <label className="sv-label" htmlFor="sv-issue-select">Specific Issue / Notice Type</label>
            <select
              id="sv-issue-select"
              className="sv-select"
              value={noticeIssue}
              onChange={(e) => onNoticeIssueChange(e.target.value)}
            >
              {NOTICE_ISSUES_LABELS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {routing.warnings.length > 0 && (
        <div className="sv-banner sv-banner--offline" role="status" style={{ marginTop: '1rem' }}>
          <h3>Routing notice</h3>
          <ul className="sv-meta-list">
            {routing.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="sv-grid--2" style={{ marginTop: '1rem' }}>
        <article className="sv-card">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>{routing.ulb.name}</h3>
            <StatusBadge statusKey={routing.primaryFreshness.badgeKey} />
          </div>
          <p className="sv-hint" style={{ marginTop: '0.35rem' }}>{routing.ulb.cityLabel}</p>
          <p><strong>Jurisdiction boundary:</strong> {routing.ulb.coverageWarning}</p>
          <p><strong>Vending-zone note:</strong> {routing.ulb.vendingZoneNote}</p>
          <p><strong>Fees:</strong> {routing.ulb.feeSummary}</p>
          <p><strong>Deadlines / renewal:</strong> {routing.ulb.deadlineSummary}</p>
          <p><strong>Grievance route:</strong> {routing.ulb.grievanceRoute}</p>
          <p className="sv-hint">
            Source verification: {routing.primarySource?.lastVerifiedDate || 'Missing date'} — {routing.primaryFreshness.reason}
          </p>
          <div className="sv-actions-row">
            {portalHref && !isOffline ? (
              <a className="sv-link" href={portalHref} target="_blank" rel="noopener noreferrer">
                Open Official Local Portal ({routing.ulb.name})
              </a>
            ) : (
              <span className="sv-hint">
                {portalHref && isOffline
                  ? `Offline — portal link unavailable until reconnected: ${portalHref}`
                  : 'No verified official local portal link indexed for this ULB.'}
              </span>
            )}
          </div>
        </article>

        <article className="sv-card">
          <h3 style={{ marginTop: 0 }}>{routing.stage.title}</h3>
          <p className="sv-hint">{routing.stage.statutoryRef}</p>
          <p>{routing.stage.plainSummary}</p>
          <h4>Recommended Follow-Up Steps</h4>
          <ol className="sv-meta-list">
            {routing.followUpSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {actHref && (
            <p style={{ marginTop: '0.75rem' }}>
              <a className="sv-link" href={actHref} target="_blank" rel="noopener noreferrer">
                Read Street Vendors Act, 2014 (India Code)
              </a>
            </p>
          )}
        </article>
      </div>

      {routing.transparentAlerts.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <h3>Data Transparency & Unverified Items</h3>
          <div className="sv-card-list">
            {routing.transparentAlerts.map((alert) => (
              <div
                key={`${alert.title}-${alert.severity}`}
                className="sv-banner"
                role="note"
              >
                <strong>{alert.title}:</strong> {alert.message}
              </div>
            ))}
          </div>
        </div>
      )}

      {routing.relevantStatutes.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <h3>Applicable Central Statutory Framework</h3>
          <div className="sv-grid">
            {routing.relevantStatutes.map((sec) => (
              <div key={sec.id} className="sv-card">
                <p className="sv-hint" style={{ margin: 0 }}>{sec.section}</p>
                <h4 style={{ margin: '0.2rem 0 0.35rem' }}>{sec.title}</h4>
                <p style={{ margin: 0, fontSize: '0.9rem' }}>{sec.summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function ZonesAndSchemePanel() {
  return (
    <section className="sv-panel" aria-labelledby="sv-zones-heading">
      <h2 id="sv-zones-heading">Vending Zones, Categories & PM SVANidhi Separation</h2>
      <p className="sv-hint">
        Static statutory guidance only — no live zone map or spot availability is claimed. Always check your ULB’s latest signed vending plan.
      </p>

      <h3>Vending-Zone Classifications</h3>
      <div className="sv-grid">
        {VENDING_ZONE_TYPES.map((z) => (
          <article key={z.id} className="sv-card">
            <h4 style={{ marginTop: 0 }}>{z.name}</h4>
            <p>{z.summary}</p>
            <p className="sv-hint"><strong>Caveat:</strong> {z.caveat}</p>
          </article>
        ))}
      </div>

      <h3>Vendor Categories</h3>
      <div className="sv-grid">
        {VENDOR_CATEGORIES.map((c) => (
          <article key={c.id} className="sv-card">
            <h4 style={{ marginTop: 0 }}>{c.label}</h4>
            <p style={{ margin: 0 }}>{c.note}</p>
          </article>
        ))}
      </div>

      <h3>Certificate of Vending (CoV) vs. PM SVANidhi Scheme</h3>
      <div className="sv-table-wrap">
        <table className="sv-table">
          <thead>
            <tr>
              <th scope="col">Dimension</th>
              <th scope="col">Certificate of Vending (CoV)</th>
              <th scope="col">PM SVANidhi (Credit Scheme)</th>
            </tr>
          </thead>
          <tbody>
            {COV_VS_SVANIDHI.map((row) => (
              <tr key={row.dimension}>
                <th scope="row">{row.dimension}</th>
                <td>{row.cov}</td>
                <td>{row.svanidhi}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function UlbContactsPanel({
  referenceDate,
  sources,
  emptySearchTitle,
  emptySearchMessage,
  isOffline,
}) {
  const [query, setQuery] = useState('');

  const results = useMemo(
    () => searchUlbContacts(query, referenceDate, sources),
    [query, referenceDate, sources],
  );

  return (
    <section className="sv-panel" aria-labelledby="sv-contacts-heading">
      <h2 id="sv-contacts-heading">Official ULB & Town Vending Committee Contact Directory</h2>
      <p className="sv-hint">
        Strictly scoped public authority contacts only. Direct TVC desks are distinguished from general municipal helpdesks. Unindexed ULBs never borrow another corporation’s phone number. No map pins are plotted because verified TVC office coordinates are unavailable.
      </p>

      <div className="sv-field" style={{ maxWidth: '460px', marginTop: '0.85rem' }}>
        <label className="sv-label" htmlFor="sv-contact-search">Search by city, state, or local body</label>
        <input
          id="sv-contact-search"
          type="search"
          className="sv-input"
          placeholder="e.g., Delhi, MCD, NDMC, Mumbai, Pune, Bengaluru, Chennai"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {results.length === 0 ? (
        <div style={{ marginTop: '1rem' }}>
          <EmptyState
            title={emptySearchTitle}
            message={emptySearchMessage}
            actionLabel="Clear search"
            onAction={() => setQuery('')}
            provenanceNote="National directory: https://services.india.gov.in/"
          />
        </div>
      ) : (
        <div className="sv-card-list">
          {results.map((item) => {
            const href = safeOfficialLinkHref(item.safePortalUrl);
            return (
              <article key={item.ulbId} className="sv-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0 }}>{item.ulbName}</h3>
                  <StatusBadge statusKey={item.freshness.badgeKey} />
                </div>
                <p className="sv-hint" style={{ marginTop: '0.25rem' }}>{item.cityLabel}</p>
                <p><strong>Scope warning:</strong> {item.coverageWarning}</p>
                <p>
                  <strong>Contact entry:</strong> {item.contact.contactName}{' '}
                  <span className="sv-badge sv-badge--unverified">
                    {item.contact.isDirectTvcContact ? 'Direct TVC Contact' : 'Not a Direct TVC Contact'}
                  </span>
                </p>
                <p><strong>Purpose:</strong> {item.contact.purpose}</p>
                {item.contact.phone && (
                  <p><strong>Published phone / helpdesk:</strong> {item.contact.phone}</p>
                )}
                {item.contact.email && (
                  <p><strong>Published email:</strong> {item.contact.email}</p>
                )}
                <p className="sv-hint">{item.contact.addressNote}</p>
                <p className="sv-hint">
                  Last verified: {item.source?.lastVerifiedDate || 'Unverified / missing date'} · Contact freshness limit: 90 days
                </p>
                {href && !isOffline && (
                  <a className="sv-link" href={href} target="_blank" rel="noopener noreferrer">
                    Visit Official Portal
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function EvidenceAndTrackerPanel({
  routing,
  checkedEvidence,
  followUps,
  onToggleEvidence,
  onAddFollowUp,
  onDeleteFollowUp,
  emptyTrackerTitle,
  emptyTrackerMessage,
  stateCode,
  workflowStage,
}) {
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('planned');
  const [refLabel, setRefLabel] = useState('');
  const [actionDate, setActionDate] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [formSuccess, setFormSuccess] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const candidate = {
      id: `fu-${Date.now()}`,
      title: title.trim(),
      workflowStage,
      status,
      stateCode,
      refLabel: refLabel.trim(),
      actionDate: actionDate.trim(),
      nextFollowUpDate: nextFollowUpDate.trim(),
      notes: notes.trim(),
    };
    const check = validateFollowUpEntry(candidate);
    if (!check.valid) {
      setFormErrors(check.errors);
      setFormSuccess('');
      return;
    }
    setFormErrors([]);
    onAddFollowUp(candidate);
    setTitle('');
    setRefLabel('');
    setActionDate('');
    setNextFollowUpDate('');
    setNotes('');
    setFormSuccess('Follow-up step saved locally on this device (sensitive IDs are masked automatically).');
  };

  return (
    <section className="sv-panel" aria-labelledby="sv-evidence-heading">
      <h2 id="sv-evidence-heading">Evidence Checklist & Private Follow-Up Tracker</h2>
      <p className="sv-hint">
        Current workflow: <strong>{routing.stage.title}</strong> ({routing.ulb.name}). Stored locally only — do NOT enter full Aadhaar numbers, bank accounts, or OTPs.
      </p>

      <ul className="sv-checklist">
        {routing.stage.evidenceChecklist.map((item) => {
          const checked = checkedEvidence.includes(item.id);
          return (
            <li key={item.id} className="sv-checklist-item">
              <input
                id={item.id}
                type="checkbox"
                className="sv-checkbox"
                checked={checked}
                onChange={() => onToggleEvidence(item.id)}
              />
              <label htmlFor={item.id}>
                {item.label}{' '}
                <span className="sv-hint">({item.required ? 'Recommended core check' : 'Optional / situational'})</span>
              </label>
            </li>
          );
        })}
      </ul>

      <h3 style={{ marginTop: '1.5rem' }}>Log a Follow-Up Step (Local Device Only)</h3>
      {formErrors.length > 0 && (
        <div className="sv-banner sv-banner--error" role="alert">
          <strong>Please fix these fields:</strong>
          <ul className="sv-meta-list">
            {formErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}
      {formSuccess && (
        <div className="sv-banner sv-banner--success" role="status">
          <p>{formSuccess}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="sv-grid">
          <div className="sv-field">
            <label className="sv-label" htmlFor="sv-fu-title">Step Title *</label>
            <input
              id="sv-fu-title"
              className="sv-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Asked zonal TVC about survey list"
              required
            />
          </div>
          <div className="sv-field">
            <label className="sv-label" htmlFor="sv-fu-status">Status</label>
            <select
              id="sv-fu-status"
              className="sv-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {FOLLOWUP_STATUSES.map((st) => (
                <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div className="sv-field">
            <label className="sv-label" htmlFor="sv-fu-ref">Receipt / Token Suffix (masked)</label>
            <input
              id="sv-fu-ref"
              className="sv-input"
              value={refLabel}
              onChange={(e) => setRefLabel(e.target.value)}
              placeholder="Last 4 chars only, e.g., 4821"
            />
          </div>
          <div className="sv-field">
            <label className="sv-label" htmlFor="sv-fu-action-date">Action Date (YYYY-MM-DD)</label>
            <input
              id="sv-fu-action-date"
              type="date"
              className="sv-input"
              value={actionDate}
              onChange={(e) => setActionDate(e.target.value)}
            />
          </div>
          <div className="sv-field">
            <label className="sv-label" htmlFor="sv-fu-next-date">Next Follow-Up Date</label>
            <input
              id="sv-fu-next-date"
              type="date"
              className="sv-input"
              value={nextFollowUpDate}
              onChange={(e) => setNextFollowUpDate(e.target.value)}
            />
          </div>
        </div>
        <div className="sv-field" style={{ marginTop: '0.75rem' }}>
          <label className="sv-label" htmlFor="sv-fu-notes">Short Notes (auto-redacted on save)</label>
          <textarea
            id="sv-fu-notes"
            className="sv-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record date, office desk, and receipt details without personal ID numbers."
          />
        </div>
        <div className="sv-actions-row">
          <button type="submit" className="sv-btn sv-btn--primary">Save Follow-Up Locally</button>
          {followUps.length > 0 && (
            <button
              type="button"
              className="sv-btn"
              onClick={() =>
                downloadTextFile(
                  'street-vendor-followup-log-masked.csv',
                  exportCitizenLogCsv(followUps),
                  'text/csv;charset=utf-8',
                )
              }
            >
              Export Masked CSV
            </button>
          )}
        </div>
      </form>

      <h3 style={{ marginTop: '1.5rem' }}>Saved Local Follow-Ups ({followUps.length})</h3>
      {followUps.length === 0 ? (
        <EmptyState title={emptyTrackerTitle} message={emptyTrackerMessage} compact />
      ) : (
        <div className="sv-card-list">
          {followUps.map((entry) => (
            <article key={entry.id} className="sv-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{entry.title}</strong>
                <span className="sv-badge sv-badge--unverified">{entry.status.replace(/_/g, ' ')}</span>
              </div>
              <p className="sv-hint">
                Ref: {maskShortRef(entry.refLabel || entry.id)} · Stage: {entry.workflowStage} · State: {entry.stateCode}
                {entry.actionDate ? ` · Date: ${entry.actionDate}` : ''}
                {entry.nextFollowUpDate ? ` · Follow up: ${entry.nextFollowUpDate}` : ''}
              </p>
              {entry.notes && <p>{entry.notes}</p>}
              <button
                type="button"
                className="sv-btn sv-btn--danger"
                onClick={() => onDeleteFollowUp(entry.id)}
              >
                Remove Entry
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function GrievanceDraftPanel({
  stateCode,
  ulbId,
  surveyState,
  referenceDate,
  sources,
}) {
  const [noticeIssue, setNoticeIssue] = useState('survey_omission');
  const [incidentDate, setIncidentDate] = useState('');
  const [referenceLabel, setReferenceLabel] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleGenerate = (e) => {
    e.preventDefault();
    const draft = buildGrievanceDraft({
      stateCode,
      ulbId,
      noticeIssue,
      incidentDate,
      referenceLabel,
      summary,
      surveyState,
      referenceDate,
      sources,
    });
    setResult(draft);
  };

  return (
    <section className="sv-panel" aria-labelledby="sv-grievance-heading">
      <h2 id="sv-grievance-heading">Privacy-Safe Grievance & Objection Draft Builder</h2>
      <p className="sv-hint">
        Prepares a structured plain-text draft for your personal review before approaching the TVC, Section 20 GRC, or municipal office. Nothing is submitted online, and legal outcomes are not guaranteed.
      </p>

      <form onSubmit={handleGenerate} noValidate>
        <div className="sv-grid">
          <div className="sv-field">
            <label className="sv-label" htmlFor="sv-grv-issue">Issue Type *</label>
            <select
              id="sv-grv-issue"
              className="sv-select"
              value={noticeIssue}
              onChange={(e) => setNoticeIssue(e.target.value)}
            >
              {NOTICE_ISSUES_LABELS.filter((item) => item.id !== 'none').map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </div>
          <div className="sv-field">
            <label className="sv-label" htmlFor="sv-grv-date">Incident / Notice Date</label>
            <input
              id="sv-grv-date"
              type="date"
              className="sv-input"
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
            />
          </div>
          <div className="sv-field">
            <label className="sv-label" htmlFor="sv-grv-ref">Local Token / Receipt Suffix</label>
            <input
              id="sv-grv-ref"
              className="sv-input"
              value={referenceLabel}
              onChange={(e) => setReferenceLabel(e.target.value)}
              placeholder="Masked to last 4 chars"
            />
          </div>
        </div>
        <div className="sv-field" style={{ marginTop: '0.75rem' }}>
          <label className="sv-label" htmlFor="sv-grv-summary">Factual Summary * (IDs/phones/UPI auto-redacted)</label>
          <textarea
            id="sv-grv-summary"
            className="sv-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what happened, the ward/market, and what written notice or receipt was provided."
          />
        </div>
        <div className="sv-actions-row">
          <button type="submit" className="sv-btn sv-btn--primary">Generate Masked Draft</button>
        </div>
      </form>

      {result && !result.valid && (
        <div className="sv-banner sv-banner--error" role="alert" style={{ marginTop: '1rem' }}>
          <strong>Could not generate draft:</strong>
          <ul className="sv-meta-list">
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.valid && (
        <div style={{ marginTop: '1rem' }}>
          <div className="sv-banner sv-banner--success" role="status">
            <p>
              Draft ready (personal preparation only).{' '}
              {result.redactionCount > 0
                ? `${result.redactionCount} sensitive value(s) were automatically masked.`
                : 'No sensitive patterns detected.'}
            </p>
          </div>
          <pre className="sv-pre" tabIndex={0} aria-label="Generated masked grievance draft">
            {result.draftText}
          </pre>
        </div>
      )}
    </section>
  );
}

export function SourcesAndGlossaryPanel({ sources, referenceDate, isOffline }) {
  return (
    <section className="sv-panel" aria-labelledby="sv-sources-heading">
      <h2 id="sv-sources-heading">Official Source Provenance, Edge-Case Transparency & Glossary</h2>
      <p className="sv-hint">
        Reference date for freshness checks: <strong>{referenceDate}</strong>. Policy sources expire after 180 days; contact records expire after 90 days. Illustrative edge-case entries are explicitly labeled so missing, conflicting, expired, or unavailable data is never hidden.
      </p>

      <div className="sv-table-wrap">
        <table className="sv-table">
          <thead>
            <tr>
              <th scope="col">Source & Authority</th>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Verification Status</th>
              <th scope="col">Last Verified</th>
              <th scope="col">Kind</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((src) => {
              const ev = evaluateSourceFreshness(src, referenceDate);
              const href = ev.isActionableLink ? safeOfficialLinkHref(src.url) : '';
              return (
                <tr key={src.id}>
                  <td>
                    <strong>{src.title}</strong>
                    <div className="sv-hint">{src.authority}</div>
                    <div className="sv-hint">{src.notes}</div>
                    {href && !isOffline && (
                      <a className="sv-link" href={href} target="_blank" rel="noopener noreferrer">
                        Official link
                      </a>
                    )}
                  </td>
                  <td>{src.jurisdiction}</td>
                  <td>
                    <StatusBadge statusKey={ev.badgeKey} />
                    <div className="sv-hint" style={{ marginTop: '0.25rem' }}>{ev.reason}</div>
                  </td>
                  <td>
                    {src.lastVerifiedDate || 'Missing'}
                    {src.expiryDate ? <div className="sv-hint">Expires: {src.expiryDate}</div> : null}
                  </td>
                  <td>
                    {src.dataKind === 'illustrative_edge_case'
                      ? 'Illustrative edge case'
                      : src.dataKind === 'local_admin_draft'
                        ? 'Local admin draft'
                        : 'Official reference'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3 style={{ marginTop: '1.5rem' }}>Plain-Language Glossary</h3>
      <div className="sv-grid">
        {GLOSSARY_TERMS.map((item) => (
          <article key={item.term} className="sv-card">
            <h4 style={{ marginTop: 0 }}>{item.term}</h4>
            <p style={{ margin: 0 }}>{item.definition}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
