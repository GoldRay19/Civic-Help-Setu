/**
 * @file CitizenPanels.jsx
 * @description Accessible, responsive citizen-facing panels for Government
 * Hostel Safety and Grievance Escalation Portal Guide (#7304).
 */

import { useMemo, useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  INSTITUTION_VARIANTS,
  WORKFLOW_TOPICS,
  STATES_AND_UTS,
  STATUS_EXPLANATIONS,
  GLOSSARY_ITEMS,
  DISCLOSURE_ITEMS,
} from './catalog.js';
import { CORRECTION_ISSUE_TYPES } from './schema.js';
import {
  filterSources,
  buildCorrectionReportDraft,
  buildSourcesCsvExport,
} from './engine.js';
import { detectSensitiveCategories } from './privacy.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

const ISSUE_TYPE_LABELS = {
  broken_link: 'Broken or redirected official link',
  outdated_rule: 'Outdated eligibility or hostel rule',
  fee_discrepancy: 'Fee, mess, or caution-deposit discrepancy',
  deadline_change: 'Admission / reporting deadline update',
  missing_authority: 'Missing authority or State/UT portal',
  conflicting_notice: 'Conflicting official circulars',
  safety_channel_update: 'Safety / helpline channel update',
};

function FreshnessBadge({ freshness }) {
  const status = freshness?.status || 'unavailable';
  const label = freshness?.badgeLabel || '[UNAVAILABLE]';
  return (
    <span className={`hsp-badge hsp-badge--${status}`}>
      {label}
    </span>
  );
}

function OfficialLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) {
    return <span className="hsp-muted">Official URL not verified</span>;
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="hsp-official-link"
    >
      {label || safe}
      <span className="sr-only"> (opens official website in a new tab)</span>
    </a>
  );
}

/**
 * Panel 1: Jurisdiction & Institution-Variant Routing Wizard
 */
export function RoutingPanel({ plan, formState, onChangeField }) {
  const liveDaysError = plan.daysWaitingInvalid
    ? 'Enter a whole number between 0 and 3650 days.'
    : '';

  return (
    <section aria-labelledby="hsp-routing-heading" className="hsp-panel">
      <h2 id="hsp-routing-heading">1. Hostel Service Finder &amp; Routing Wizard</h2>
      <p className="hsp-lead">
        Choose your institution type, jurisdiction, lifecycle topic, and safety preferences to see
        verified official portals, competent authorities, and rule disclosures. Nothing leaves your browser.
      </p>

      <div className="hsp-form-grid">
        <div className="hsp-field">
          <label htmlFor="hsp-variant">Institution Variant</label>
          <select
            id="hsp-variant"
            value={formState.institutionVariantId}
            onChange={(e) => onChangeField('institutionVariantId', e.target.value)}
          >
            {INSTITUTION_VARIANTS.map((v) => (
              <option key={v.id} value={v.id}>{v.label}</option>
            ))}
          </select>
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-state">State / Union Territory</label>
          <select
            id="hsp-state"
            value={formState.stateId}
            onChange={(e) => onChangeField('stateId', e.target.value)}
          >
            {STATES_AND_UTS.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-area">Location Type</label>
          <select
            id="hsp-area"
            value={formState.areaType}
            onChange={(e) => onChangeField('areaType', e.target.value)}
          >
            <option value="urban">Urban (Municipal / ULB)</option>
            <option value="rural">Rural (Gram Panchayat / Block)</option>
          </select>
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-topic">Hostel Workflow Topic</label>
          <select
            id="hsp-topic"
            value={formState.topicId}
            onChange={(e) => onChangeField('topicId', e.target.value)}
          >
            {WORKFLOW_TOPICS.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-resident">Resident Profile</label>
          <select
            id="hsp-resident"
            value={formState.residentProfile}
            onChange={(e) => onChangeField('residentProfile', e.target.value)}
          >
            <option value="adult_student">Adult Student / Trainee (18+)</option>
            <option value="minor_student">Minor Resident (Under 18)</option>
            <option value="woman_resident">Woman Resident</option>
            <option value="pwd_resident">Person with Disability (PwD)</option>
          </select>
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-days">Days Waiting (optional)</label>
          <input
            id="hsp-days"
            type="text"
            inputMode="numeric"
            value={formState.daysWaiting}
            onChange={(e) => onChangeField('daysWaiting', e.target.value)}
            placeholder="e.g. 14"
            aria-invalid={Boolean(liveDaysError)}
            aria-describedby={liveDaysError ? 'hsp-days-error' : 'hsp-days-hint'}
          />
          {liveDaysError ? (
            <span id="hsp-days-error" className="hsp-error-text" role="alert">
              {liveDaysError}
            </span>
          ) : (
            <span id="hsp-days-hint" className="hsp-hint">
              Used only locally to flag overdue follow-ups. No SLA is invented.
            </span>
          )}
        </div>
      </div>

      <fieldset className="hsp-toggle-group">
        <legend>Safety &amp; Confidential Routing Options</legend>
        <label className="hsp-check-label">
          <input
            type="checkbox"
            checked={formState.confidentialMode}
            onChange={(e) => onChangeField('confidentialMode', e.target.checked)}
          />
          <span>Prefer confidential / anonymous complaint channels where supported</span>
        </label>
        <label className="hsp-check-label">
          <input
            type="checkbox"
            checked={formState.retaliationRisk}
            onChange={(e) => onChangeField('retaliationRisk', e.target.checked)}
          />
          <span>I fear retaliation or local desk backlash (bypass Warden desk recommendation)</span>
        </label>
        <label className="hsp-check-label">
          <input
            type="checkbox"
            checked={formState.immediateSafetyThreat}
            onChange={(e) => onChangeField('immediateSafetyThreat', e.target.checked)}
          />
          <span>Immediate fire, violence, abuse, or medical safety risk</span>
        </label>
      </fieldset>

      {plan.immediateSafetyThreat && (
        <div className="hsp-alert hsp-alert--critical" role="alert">
          <strong>Immediate Safety Priority:</strong> Call <strong>112</strong> (Emergency),{' '}
          <strong>101</strong> (Fire), <strong>181</strong> (Women), <strong>1098</strong> (Childline),
          or <strong>1800-180-5522</strong> (Anti-Ragging) immediately. Do not wait for a routine hostel register reply.
        </div>
      )}

      {plan.transparencyWarnings.length > 0 && (
        <div className="hsp-alert hsp-alert--warning" role="status" aria-live="polite">
          <strong>Transparency Disclosures:</strong>
          <ul>
            {plan.transparencyWarnings.map((warn, i) => (
              <li key={i}>{warn}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="hsp-summary-card">
        <h3>Selected Institution Context: {plan.variant.label}</h3>
        <p><strong>Governing Tier:</strong> {plan.variant.governingTier}</p>
        <p>{plan.variant.safeguardNote}</p>
        <p><strong>Fee Guidance:</strong> {plan.variant.feeSummary}</p>
        <p className="hsp-muted">
          <strong>Topic:</strong> {plan.topic.label} — {plan.topic.firstStep}
        </p>
      </div>

      <h3>Competent Authority &amp; Escalation Chain ({plan.stateRecord.label} · {plan.areaType === 'rural' ? 'Rural' : 'Urban'})</h3>
      <ol className="hsp-authority-list">
        {plan.authorityChain.map((step, idx) => (
          <li
            key={`${step.tier}-${idx}`}
            className={`hsp-authority-item hsp-authority-item--${step.priority}`}
          >
            <div className="hsp-item-header">
              <strong>{step.tier}: {step.authority}</strong>
              {step.bypassed && <span className="hsp-badge hsp-badge--conflicting">[BYPASSED / OPTIONAL]</span>}
              {step.priority === 'critical' && <span className="hsp-badge hsp-badge--expired">[URGENT]</span>}
            </div>
            <p>{step.role}</p>
            <p className="hsp-meta-row">
              <span><strong>Jurisdiction:</strong> {step.jurisdiction}</span>
              <OfficialLink url={step.portalUrl} label="Open Official Portal" />
            </p>
            <p className="hsp-hint">{step.confidentialNote}</p>
          </li>
        ))}
      </ol>

      <h3>Source-Linked Rules, Fees, Deadlines &amp; Authorities</h3>
      {plan.disclosures.length === 0 ? (
        <EmptyState
          compact
          title="No specific rule records for this combination"
          message="No verified item matches this exact topic and institution variant yet. Verify directly via the official portals listed above."
        />
      ) : (
        <div className="hsp-card-grid">
          {plan.disclosures.map((d) => (
            <article key={d.id} className="hsp-disclosure-card">
              <div className="hsp-item-header">
                <span className="hsp-kind-tag">{d.kind.toUpperCase()}</span>
                <FreshnessBadge freshness={d.freshness} />
                {d.dataKind === 'illustrative_demo' && (
                  <span className="hsp-badge hsp-badge--demo">[ILLUSTRATIVE]</span>
                )}
                {d.hasAdminOverride && (
                  <span className="hsp-badge hsp-badge--verified">[LOCAL UPDATE]</span>
                )}
              </div>
              <h4>{d.label}</h4>
              <p>{d.value}</p>
              <dl className="hsp-meta-list">
                <div>
                  <dt>Jurisdiction</dt>
                  <dd>{d.jurisdiction}</dd>
                </div>
                <div>
                  <dt>Last Verified</dt>
                  <dd>{d.lastVerifiedAt || 'Not verified — check official portal'}</dd>
                </div>
                <div>
                  <dt>Official Source</dt>
                  <dd>
                    <OfficialLink url={d.sourceUrl} label={d.sourceTitle} />
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Panel 2: Document & Evidence Checklist + Follow-Up Tracker
 */
export function ChecklistPanel({
  plan,
  checkedDocIds,
  completedStageIds,
  notes,
  onToggleDoc,
  onToggleStage,
  onChangeNotes,
  onExportText,
}) {
  const checkedSet = new Set(checkedDocIds);
  const completedSet = new Set(completedStageIds);
  const docDone = plan.checklist.filter((item) => checkedSet.has(item.id)).length;
  const stageDone = plan.stages.filter((s) => completedSet.has(s.id)).length;
  const noteWarnings = useMemo(() => detectSensitiveCategories(notes), [notes]);

  return (
    <section aria-labelledby="hsp-checklist-heading" className="hsp-panel">
      <h2 id="hsp-checklist-heading">2. Document Checklist &amp; Follow-Up Steps</h2>
      <p className="hsp-lead">
        Zero file uploads required. Track your preparation locally for <strong>{plan.topic.label}</strong>{' '}
        and export a redacted plain-text summary for your own offline records.
      </p>

      <div className="hsp-kpi-row">
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{docDone} / {plan.checklist.length}</span>
          <span className="hsp-kpi-label">Documents / Evidence Prepared</span>
        </div>
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{stageDone} / {plan.stages.length}</span>
          <span className="hsp-kpi-label">Follow-Up Stages Completed</span>
        </div>
      </div>

      <h3>Evidence &amp; Document Checklist</h3>
      <ul className="hsp-checklist">
        {plan.checklist.map((item) => (
          <li key={item.id}>
            <label className="hsp-check-label">
              <input
                type="checkbox"
                checked={checkedSet.has(item.id)}
                onChange={() => onToggleDoc(item.id)}
              />
              <span>{item.label}</span>
            </label>
          </li>
        ))}
      </ul>

      <h3>Recommended Follow-Up Stages</h3>
      <ol className="hsp-checklist">
        {plan.stages.map((st) => (
          <li key={st.id}>
            <label className="hsp-check-label">
              <input
                type="checkbox"
                checked={completedSet.has(st.id)}
                onChange={() => onToggleStage(st.id)}
              />
              <span>
                <strong>{st.title}:</strong> {st.detail}
              </span>
            </label>
          </li>
        ))}
      </ol>

      <div className="hsp-field">
        <label htmlFor="hsp-notes">Private Offline Notes (Redacted Before Save/Export)</label>
        <textarea
          id="hsp-notes"
          rows={4}
          value={notes}
          onChange={(e) => onChangeNotes(e.target.value)}
          placeholder="Record generic dates and steps (avoid Aadhaar, phone, email, roll/room numbers, bank/UPI details, or personal names)."
          aria-describedby="hsp-notes-help"
        />
        <span id="hsp-notes-help" className="hsp-hint">
          Values resembling personal identifiers are automatically redacted on save and export.
        </span>
        {noteWarnings.length > 0 && (
          <div className="hsp-alert hsp-alert--warning" role="status">
            Detected sensitive categories in notes ({noteWarnings.join(', ')}). They will be automatically
            redacted before local persistence or download.
          </div>
        )}
      </div>

      <div className="hsp-action-row">
        <button type="button" className="hsp-btn hsp-btn--primary" onClick={onExportText}>
          Download Redacted Summary (.txt)
        </button>
      </div>
    </section>
  );
}

/**
 * Panel 3: Confidential Handling, Helplines & Plain-Language Status Guide
 */
export function ConfidentialEscalationPanel({ plan, statusCode, onChangeStatus }) {
  return (
    <section aria-labelledby="hsp-conf-heading" className="hsp-panel">
      <h2 id="hsp-conf-heading">3. Confidential Handling, Helplines &amp; Status Guide</h2>
      <p className="hsp-lead">
        When safety, ragging, harassment, or retaliation is a concern, you do not have to rely only on
        a local hostel desk. Use verified 24x7 toll-free helplines and statutory commissions directly.
      </p>

      <div className="hsp-card-grid">
        {plan.emergencyHelplines.map((h) => (
          <article key={h.id} className="hsp-helpline-card">
            <h3>{h.label}</h3>
            <p className="hsp-helpline-num">{h.number} <span className="hsp-muted">({h.availability})</span></p>
            <p>{h.whenToUse}</p>
            <OfficialLink url={h.sourceUrl} label="Verify Official Helpline Source" />
          </article>
        ))}
      </div>

      <h3>Plain-Language Complaint Status Guide</h3>
      <div className="hsp-field" style={{ maxWidth: '480px' }}>
        <label htmlFor="hsp-status-select">Where is your issue right now?</label>
        <select
          id="hsp-status-select"
          value={statusCode}
          onChange={(e) => onChangeStatus(e.target.value)}
        >
          {STATUS_EXPLANATIONS.map((s) => (
            <option key={s.code} value={s.code}>{s.label}</option>
          ))}
        </select>
      </div>
      <div className="hsp-summary-card" role="status" aria-live="polite">
        <h4>{plan.activeStatus.label}</h4>
        <p><strong>What this means:</strong> {plan.activeStatus.meaning}</p>
        <p><strong>Suggested next step:</strong> {plan.activeStatus.nextAction}</p>
      </div>

      <h3>Plain-Language Glossary</h3>
      <dl className="hsp-glossary">
        {GLOSSARY_ITEMS.map((item) => (
          <div key={item.term} className="hsp-glossary-item">
            <dt>{item.term}</dt>
            <dd>{item.plainLanguage}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * Panel 4: Official Sources & Transparency Ledger
 */
export function SourcesLedgerPanel({ sources, metrics, onDownloadCsv }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');

  const filtered = useMemo(
    () => filterSources(sources, { query, status: statusFilter, dataKind: kindFilter }),
    [sources, query, statusFilter, kindFilter],
  );

  return (
    <section aria-labelledby="hsp-sources-heading" className="hsp-panel">
      <h2 id="hsp-sources-heading">4. Official Sources &amp; Transparency Ledger</h2>
      <p className="hsp-lead">
        Every authority, eligibility note, fee disclosure, and deadline points to an official HTTPS
        source with jurisdiction, owner role, and last-verified date. No live portal status is claimed.
      </p>

      <div className="hsp-kpi-row">
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{metrics.verified}</span>
          <span className="hsp-kpi-label">Verified</span>
        </div>
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{metrics.aging}</span>
          <span className="hsp-kpi-label">Aging (&gt;120d)</span>
        </div>
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{metrics.expired}</span>
          <span className="hsp-kpi-label">Expired (&gt;180d)</span>
        </div>
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{metrics.conflicting + metrics.incomplete}</span>
          <span className="hsp-kpi-label">Conflict / Incomplete</span>
        </div>
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{metrics.illustrativeDemo}</span>
          <span className="hsp-kpi-label">Illustrative Demo</span>
        </div>
      </div>

      <div className="hsp-form-grid">
        <div className="hsp-field">
          <label htmlFor="hsp-src-query">Search Sources</label>
          <input
            id="hsp-src-query"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search authority, state, or portal..."
          />
        </div>
        <div className="hsp-field">
          <label htmlFor="hsp-src-status">Freshness Filter</label>
          <select
            id="hsp-src-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="verified">Verified</option>
            <option value="aging">Aging</option>
            <option value="expired">Expired</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <div className="hsp-field">
          <label htmlFor="hsp-src-kind">Record Kind</label>
          <select
            id="hsp-src-kind"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
          >
            <option value="all">All Records</option>
            <option value="official_reference">Official Reference</option>
            <option value="illustrative_demo">Illustrative Demo</option>
          </select>
        </div>
      </div>

      <div className="hsp-action-row">
        <button
          type="button"
          className="hsp-btn"
          onClick={() => onDownloadCsv(buildSourcesCsvExport(filtered))}
        >
          Export Filtered Ledger (.csv)
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title="No matching sources found"
          message="Try clearing your search or choosing 'All Statuses'."
          actionLabel="Clear Filters"
          onAction={() => {
            setQuery('');
            setStatusFilter('all');
            setKindFilter('all');
          }}
        />
      ) : (
        <div className="hsp-table-wrap">
          <table className="hsp-table">
            <caption className="sr-only">Official sources with jurisdiction, status, owner role, and last-verified date</caption>
            <thead>
              <tr>
                <th scope="col">Source / Portal</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Status</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Owner &amp; Cadence</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td>
                    <OfficialLink url={s.sourceUrl} label={s.title} />
                    <div className="hsp-muted">{s.authority}</div>
                    {s.dataKind === 'illustrative_demo' && (
                      <span className="hsp-badge hsp-badge--demo">[ILLUSTRATIVE]</span>
                    )}
                    {s.hasAdminOverride && (
                      <span className="hsp-badge hsp-badge--verified">[LOCAL UPDATE]</span>
                    )}
                  </td>
                  <td>{s.jurisdiction}</td>
                  <td><FreshnessBadge freshness={s.freshness} /></td>
                  <td>{s.lastVerifiedAt || 'Not verified'}</td>
                  <td>
                    {s.ownerRole}
                    <div className="hsp-muted">Every {s.reviewCadenceDays} days</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/**
 * Panel 5: Citizen Correction / Broken-Link Report Form
 */
export function CorrectionReportPanel({ onSubmitReport, submittedReports }) {
  const [issueType, setIssueType] = useState('broken_link');
  const [targetRecordId, setTargetRecordId] = useState('');
  const [jurisdictionScope, setJurisdictionScope] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setSuccessMsg('');
    const result = buildCorrectionReportDraft(
      { issueType, targetRecordId, jurisdictionScope, officialUrl, summary },
      new Date().toISOString(),
    );
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    onSubmitReport(result.report);
    setSuccessMsg(
      'Correction draft added to the local Administrator Maintenance Queue for review. No data was transmitted over the network.',
    );
    setSummary('');
    setOfficialUrl('');
    setJurisdictionScope('');
    setTargetRecordId('');
  };

  return (
    <section aria-labelledby="hsp-corr-heading" className="hsp-panel">
      <h2 id="hsp-corr-heading">5. Report a Correction or Outdated Link</h2>
      <p className="hsp-lead">
        Spot a broken link, outdated hostel circular, or conflicting notice? Submit a privacy-safe
        draft to the local Administrator Maintenance queue (or copy the JSON for a GitHub PR). Never
        include personal details, student IDs, room numbers, phone numbers, or emails.
      </p>

      <form onSubmit={handleSubmit} noValidate className="hsp-stack-form">
        <div className="hsp-form-grid">
          <div className="hsp-field">
            <label htmlFor="hsp-corr-type">Issue Type</label>
            <select
              id="hsp-corr-type"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>{ISSUE_TYPE_LABELS[t] || t}</option>
              ))}
            </select>
          </div>
          <div className="hsp-field">
            <label htmlFor="hsp-corr-target">Related Disclosure (optional)</label>
            <select
              id="hsp-corr-target"
              value={targetRecordId}
              onChange={(e) => setTargetRecordId(e.target.value)}
            >
              <option value="">General / Not listed</option>
              {DISCLOSURE_ITEMS.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-corr-scope">Affected Jurisdiction / Institution Scope</label>
          <input
            id="hsp-corr-scope"
            type="text"
            value={jurisdictionScope}
            onChange={(e) => setJurisdictionScope(e.target.value)}
            placeholder="e.g. Maharashtra — State Welfare Hostels"
            required
          />
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-corr-url">Official HTTPS Reference URL (optional)</label>
          <input
            id="hsp-corr-url"
            type="url"
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
            placeholder="https://example.gov.in/notice"
          />
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-corr-summary">Factual Summary (minimum 15 characters, NO personal data)</label>
          <textarea
            id="hsp-corr-summary"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which circular, link, fee note, or authority detail needs updating."
            required
          />
        </div>

        {errors.length > 0 && (
          <div className="hsp-alert hsp-alert--error" role="alert">
            <strong>Please fix the following:</strong>
            <ul>
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {successMsg && (
          <div className="hsp-alert hsp-alert--success" role="status" aria-live="polite">
            {successMsg}
          </div>
        )}

        <div className="hsp-action-row">
          <button type="submit" className="hsp-btn hsp-btn--primary">
            Add to Local Review Queue
          </button>
        </div>
      </form>

      <h3>Your Queued Correction Drafts ({submittedReports.length})</h3>
      {submittedReports.length === 0 ? (
        <EmptyState
          compact
          title="No correction drafts submitted yet"
          message="Drafts you submit appear here and inside the Administrator Maintenance Console."
        />
      ) : (
        <ul className="hsp-simple-list">
          {submittedReports.map((r) => (
            <li key={r.id} className="hsp-disclosure-card">
              <div className="hsp-item-header">
                <strong>{ISSUE_TYPE_LABELS[r.issueType] || r.issueType}</strong>
                <span className={`hsp-badge hsp-badge--${r.status === 'approved' ? 'verified' : r.status === 'rejected' ? 'expired' : 'aging'}`}>
                  [{r.status.toUpperCase()}]
                </span>
              </div>
              <p><strong>Scope:</strong> {r.jurisdictionScope}</p>
              <p>{r.summary}</p>
              {r.triageNote && <p className="hsp-hint"><strong>Admin note:</strong> {r.triageNote}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
