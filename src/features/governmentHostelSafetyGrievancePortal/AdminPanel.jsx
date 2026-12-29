/**
 * @file AdminPanel.jsx
 * @description Local client-side Administrator Maintenance Console for
 * Government Hostel Safety and Grievance Escalation Portal Guide (#7304).
 *
 * Explicitly communicates that it runs locally in the browser as a maintenance
 * sandbox with NO fake server authentication or backend mutation claims.
 * Exported governance JSON bundles can be submitted via GitHub PR.
 */

import { useState } from 'react';
import { OFFICIAL_SOURCES, DISCLOSURE_ITEMS, PORTAL_META } from './catalog.js';
import { SOURCE_FRESHNESS_STATES } from './schema.js';
import { buildAdminOverrideRecord } from './engine.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function AdminPanel({
  correctionReports,
  adminOverrides,
  auditLog,
  metrics,
  onTriageReport,
  onSaveOverride,
  onExportBundle,
}) {
  const [targetType, setTargetType] = useState('disclosure');
  const [targetId, setTargetId] = useState(DISCLOSURE_ITEMS[0]?.id || '');
  const [status, setStatus] = useState('verified');
  const [lastVerifiedAt, setLastVerifiedAt] = useState(PORTAL_META.referenceDate);
  const [sourceUrl, setSourceUrl] = useState('https://www.ugc.gov.in/');
  const [jurisdiction, setJurisdiction] = useState('');
  const [reviewerRole, setReviewerRole] = useState('Catalog Maintainer');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState([]);
  const [successMsg, setSuccessMsg] = useState('');
  const [triageNotes, setTriageNotes] = useState({});

  const targetOptions = targetType === 'source' ? OFFICIAL_SOURCES : DISCLOSURE_ITEMS;

  const handleTargetTypeChange = (nextType) => {
    setTargetType(nextType);
    const list = nextType === 'source' ? OFFICIAL_SOURCES : DISCLOSURE_ITEMS;
    setTargetId(list[0]?.id || '');
  };

  const handleOverrideSubmit = (e) => {
    e.preventDefault();
    setSuccessMsg('');
    const result = buildAdminOverrideRecord(
      {
        targetType,
        targetId,
        status,
        lastVerifiedAt,
        sourceUrl,
        jurisdiction,
        reviewerRole,
        note,
      },
      new Date().toISOString(),
    );
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    onSaveOverride(result.override);
    setSuccessMsg(
      'Validated metadata override applied locally across the Routing Wizard and Sources Ledger.',
    );
    setNote('');
  };

  return (
    <section aria-labelledby="hsp-admin-heading" className="hsp-panel">
      <h2 id="hsp-admin-heading">6. Administrator Maintenance Console (Local Sandbox)</h2>
      <div className="hsp-alert hsp-alert--info" role="note">
        <strong>Sandbox Notice:</strong> This maintenance console runs strictly in your browser with
        no server authentication or backend writes. Export the governance bundle JSON below to propose
        reviewed updates through a repository Pull Request.
      </div>

      <div className="hsp-kpi-row">
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{metrics.pendingReports}</span>
          <span className="hsp-kpi-label">Pending Citizen Reports</span>
        </div>
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{adminOverrides.length}</span>
          <span className="hsp-kpi-label">Active Local Overrides</span>
        </div>
        <div className="hsp-kpi-card">
          <span className="hsp-kpi-value">{auditLog.length}</span>
          <span className="hsp-kpi-label">Audit Log Entries</span>
        </div>
      </div>

      <h3>Citizen Correction Triage Queue</h3>
      {correctionReports.length === 0 ? (
        <EmptyState
          compact
          title="Triage queue is empty"
          message="Submit a draft in Tab 5 (Report Correction) to test reviewing, approving, requesting sources, or rejecting."
        />
      ) : (
        <ul className="hsp-simple-list">
          {correctionReports.map((r) => (
            <li key={r.id} className="hsp-disclosure-card">
              <div className="hsp-item-header">
                <strong>{r.issueType}</strong>
                <span className={`hsp-badge hsp-badge--${r.status === 'approved' ? 'verified' : r.status === 'rejected' ? 'expired' : 'aging'}`}>
                  [{r.status.toUpperCase()}]
                </span>
              </div>
              <p><strong>Scope:</strong> {r.jurisdictionScope}</p>
              <p>{r.summary}</p>
              <div className="hsp-field">
                <label htmlFor={`triage-note-${r.id}`}>Reviewer Note</label>
                <input
                  id={`triage-note-${r.id}`}
                  type="text"
                  value={triageNotes[r.id] ?? r.triageNote ?? ''}
                  onChange={(e) =>
                    setTriageNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                  }
                  placeholder="Optional concise decision reason (no personal data)"
                />
              </div>
              <div className="hsp-action-row">
                <button
                  type="button"
                  className="hsp-btn hsp-btn--primary"
                  onClick={() => onTriageReport(r.id, 'approved', triageNotes[r.id] || 'Verified against official source')}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="hsp-btn"
                  onClick={() => onTriageReport(r.id, 'needs_source', triageNotes[r.id] || 'Provide dated official HTTPS URL')}
                >
                  Needs Source
                </button>
                <button
                  type="button"
                  className="hsp-btn"
                  onClick={() => onTriageReport(r.id, 'rejected', triageNotes[r.id] || 'Outside portal scope or unverified')}
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h3>Add / Update Verified Metadata Override</h3>
      <form onSubmit={handleOverrideSubmit} noValidate className="hsp-stack-form">
        <div className="hsp-form-grid">
          <div className="hsp-field">
            <label htmlFor="hsp-adm-type">Target Type</label>
            <select
              id="hsp-adm-type"
              value={targetType}
              onChange={(e) => handleTargetTypeChange(e.target.value)}
            >
              <option value="disclosure">Disclosure (Rule / Fee / Deadline / Authority)</option>
              <option value="source">Official Source Record</option>
            </select>
          </div>
          <div className="hsp-field">
            <label htmlFor="hsp-adm-target">Target Record</label>
            <select
              id="hsp-adm-target"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
            >
              {targetOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label || item.title}
                </option>
              ))}
            </select>
          </div>
          <div className="hsp-field">
            <label htmlFor="hsp-adm-status">Updated Status</label>
            <select
              id="hsp-adm-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {SOURCE_FRESHNESS_STATES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
          <div className="hsp-field">
            <label htmlFor="hsp-adm-date">Last Verified Date (YYYY-MM-DD)</label>
            <input
              id="hsp-adm-date"
              type="text"
              value={lastVerifiedAt}
              onChange={(e) => setLastVerifiedAt(e.target.value)}
              placeholder="2026-12-29"
            />
          </div>
          <div className="hsp-field">
            <label htmlFor="hsp-adm-url">Official HTTPS Source URL</label>
            <input
              id="hsp-adm-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://www.ugc.gov.in/"
            />
          </div>
          <div className="hsp-field">
            <label htmlFor="hsp-adm-role">Reviewer Role</label>
            <input
              id="hsp-adm-role"
              type="text"
              value={reviewerRole}
              onChange={(e) => setReviewerRole(e.target.value)}
            />
          </div>
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-adm-jurisdiction">Jurisdiction Override (optional)</label>
          <input
            id="hsp-adm-jurisdiction"
            type="text"
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value)}
            placeholder="e.g. Maharashtra (State Welfare)"
          />
        </div>

        <div className="hsp-field">
          <label htmlFor="hsp-adm-note">Update Note (minimum 10 characters, NO personal data)</label>
          <textarea
            id="hsp-adm-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Summarize the verified circular change or link update."
          />
        </div>

        {errors.length > 0 && (
          <div className="hsp-alert hsp-alert--error" role="alert">
            <strong>Override validation failed:</strong>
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
            Apply Local Override
          </button>
          <button type="button" className="hsp-btn" onClick={onExportBundle}>
            Export Governance Bundle (.json)
          </button>
        </div>
      </form>

      <h3>Local Audit Log ({auditLog.length})</h3>
      {auditLog.length === 0 ? (
        <EmptyState
          compact
          title="No governance actions recorded yet"
          message="Approvals, rejections, and metadata overrides appear here with timestamps."
        />
      ) : (
        <ul className="hsp-simple-list">
          {auditLog.map((entry) => (
            <li key={entry.id} className="hsp-audit-row">
              <strong>{entry.action}</strong> · <span>{entry.targetId}</span> ·{' '}
              <span className="hsp-muted">{entry.actorRole}</span>
              <div>{entry.detail}</div>
              <div className="hsp-muted">{entry.timestamp}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
