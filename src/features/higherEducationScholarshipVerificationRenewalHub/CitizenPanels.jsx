/**
 * @file CitizenPanels.jsx
 * @description Accessible citizen-facing panels for the Higher Education Scholarship Institute
 * Verification and Renewal Hub (#7302).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  buildFollowUpDraft,
  exportPlanJson,
} from './engine.js';
import {
  detectSensitiveCategories,
  safeHttpsUrl,
} from './privacy.js';
import {
  ALLOWED_GAP_CATEGORIES,
  ALLOWED_JURISDICTIONS,
  ALLOWED_LOG_CHANNELS,
  validateFollowUpEntry,
  validateGapReport,
} from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';

const STATUS_BADGE_META = Object.freeze({
  verified: { symbol: '✓', label: 'Verified' },
  stale: { symbol: '⏱', label: 'Stale (>180d)' },
  missing: { symbol: '?', label: 'Missing' },
  conflicting: { symbol: '⚠', label: 'Conflicting' },
  expired: { symbol: '✕', label: 'Expired' },
  unavailable: { symbol: '∅', label: 'Unavailable (No Live API)' },
});

export function StatusBadge({ status }) {
  const meta = STATUS_BADGE_META[status] || STATUS_BADGE_META.missing;
  return (
    <span className={`hesh-badge hesh-badge--${status || 'missing'}`}>
      <span aria-hidden="true">{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function WorkflowChecklistPanel({ plan, checkedIds, onToggleCheck, onPrint }) {
  const completed = plan.checklist.filter((item) => Boolean(checkedIds[item.id])).length;
  const total = plan.checklist.length;

  return (
    <div>
      {plan.transparencyAlerts.length > 0 && (
        <div className="hesh-banner hesh-banner--safeguard" role="region" aria-label="Data transparency alerts">
          <strong>Transparent gaps, stale checks, or limits for this pathway</strong>
          <ul>
            {plan.transparencyAlerts.map((alert) => (
              <li key={alert.sourceId}>
                <StatusBadge status={alert.status} /> <strong>{alert.title}:</strong> {alert.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="hesh-two-col">
        <section className="hesh-card" aria-labelledby="hesh-meaning-heading">
          <h2 id="hesh-meaning-heading">{plan.track.label}: What this means</h2>
          <p>{plan.track.plainMeaning}</p>
          <p><strong>What this does NOT mean:</strong> {plan.track.whatItDoesNotMean}</p>
          <p>
            <strong>Scheme selected:</strong> {plan.scheme.label}
            <br />
            <strong>Competent authority:</strong> {plan.scheme.authority}
            <br />
            <strong>Jurisdiction / portal:</strong> {plan.jurisdiction.label} ({plan.jurisdiction.portalName})
          </p>
        </section>

        <section className="hesh-card" aria-labelledby="hesh-layers-heading">
          <h2 id="hesh-layers-heading">Policy vs. Scheme vs. Local Execution</h2>
          <h3>National / Policy Boundary</h3>
          <ul>
            {plan.layerNotes.statutory_or_national_policy.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h3>Scheme-Specific Guideline</h3>
          <ul>
            {plan.layerNotes.scheme_guideline.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h3>Local / State / Institution Execution</h3>
          <ul>
            {plan.layerNotes.local_implementation.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className="hesh-card" aria-labelledby="hesh-checklist-heading">
        <div className="hesh-source-card__top">
          <h2 id="hesh-checklist-heading">Document &amp; Evidence Checklist</h2>
          <span aria-live="polite">
            <strong>{completed}</strong> of <strong>{total}</strong> reviewed
          </span>
        </div>
        <p>
          Keep sensitive documents strictly offline or on the official portal. Never upload Aadhaar, PAN, bank passbooks, or medical records here.
        </p>

        <ul className="hesh-checklist">
          {plan.checklist.map((item) => {
            const isChecked = Boolean(checkedIds[item.id]);
            return (
              <li key={item.id} className="hesh-checklist__item">
                <input
                  id={`chk-${item.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleCheck(item.id)}
                />
                <label htmlFor={`chk-${item.id}`}>
                  {item.label}
                  <span className={`hesh-tag ${item.required ? 'hesh-tag--required' : 'hesh-tag--optional'}`}>
                    {item.required ? 'Required' : 'Optional'}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="hesh-form-actions hesh-no-print">
          <button
            type="button"
            className="hesh-btn hesh-btn--primary"
            onClick={() => triggerDownload('scholarship-navigation-plan.json', exportPlanJson(plan, checkedIds), 'application/json')}
          >
            Export Plan (JSON)
          </button>
          <button type="button" className="hesh-btn" onClick={onPrint}>
            Print Privacy-Safe Summary
          </button>
        </div>
      </section>

      <section className="hesh-card" aria-labelledby="hesh-steps-heading">
        <h2 id="hesh-steps-heading">Clear Next Follow-Up Steps</h2>
        <ol>
          {plan.followUpSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function DraftAndLogPanel({
  plan,
  checkedIds,
  draftNote,
  onDraftNoteChange,
  followUpLogs,
  onAddLog,
  onDeleteLog,
}) {
  const [channel, setChannel] = useState('institute_nodal_officer');
  const [date, setDate] = useState(plan.generatedOn || '2026-12-29');
  const [maskedRef, setMaskedRef] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [copyFeedback, setCopyFeedback] = useState('');

  const draftText = useMemo(
    () => buildFollowUpDraft(plan, checkedIds, draftNote),
    [plan, checkedIds, draftNote],
  );
  const draftSensitiveWarnings = useMemo(() => detectSensitiveCategories(draftNote), [draftNote]);
  const logSensitiveWarnings = useMemo(() => detectSensitiveCategories(`${maskedRef} ${note}`), [maskedRef, note]);

  const handleCopy = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(draftText);
        setCopyFeedback('Redacted draft copied to clipboard.');
      } else {
        setCopyFeedback('Clipboard API unavailable — select and copy from the preview box.');
      }
    } catch {
      setCopyFeedback('Could not copy automatically — select text in the preview box.');
    }
  };

  const handleLogSubmit = (e) => {
    e.preventDefault();
    const res = validateFollowUpEntry({ channel, date, maskedRef, note });
    if (!res.valid || !res.entry) {
      setErrors(res.errors);
      return;
    }
    setErrors({});
    onAddLog({
      id: `log-${Date.now().toString(36)}`,
      ...res.entry,
    });
    setMaskedRef('');
    setNote('');
  };

  return (
    <div className="hesh-two-col">
      <section className="hesh-card" aria-labelledby="hesh-draft-heading">
        <h2 id="hesh-draft-heading">Privacy-Safe Follow-Up Draft Builder</h2>
        <div className="hesh-field">
          <label htmlFor="hesh-draft-note">Additional non-sensitive context (auto-redacted before preview/save)</label>
          <textarea
            id="hesh-draft-note"
            value={draftNote}
            onChange={(e) => onDraftNoteChange(e.target.value)}
            placeholder="Example: Institute verification pending after submitting bonafide receipt on 12 Dec. Course year matches admission slip."
          />
        </div>
        {draftSensitiveWarnings.length > 0 && (
          <div className="hesh-banner hesh-banner--error" role="alert">
            <strong>Sensitive pattern detected and redacted automatically</strong>
            <p>Categories detected: {draftSensitiveWarnings.join(', ')}. Please remove personal identifiers.</p>
          </div>
        )}
        <h3>Redacted Draft Preview</h3>
        <pre className="hesh-draft-preview" tabIndex={0} aria-label="Redacted follow-up draft preview">
          {draftText}
        </pre>
        <div className="hesh-form-actions">
          <button type="button" className="hesh-btn hesh-btn--primary" onClick={handleCopy}>
            Copy Redacted Draft
          </button>
          <button
            type="button"
            className="hesh-btn"
            onClick={() => triggerDownload('scholarship-followup-draft.txt', draftText, 'text/plain')}
          >
            Download Draft (.txt)
          </button>
        </div>
        {copyFeedback && <p role="status" aria-live="polite">{copyFeedback}</p>}
      </section>

      <section className="hesh-card" aria-labelledby="hesh-log-heading">
        <h2 id="hesh-log-heading">Local Follow-Up Log (Masked References Only)</h2>
        <p>Stored only in your browser. Do not paste full application IDs, phone numbers, Aadhaar, or bank details.</p>

        <form onSubmit={handleLogSubmit} noValidate>
          <div className="hesh-field">
            <label htmlFor="hesh-log-channel">Official channel contacted</label>
            <select id="hesh-log-channel" value={channel} onChange={(e) => setChannel(e.target.value)}>
              {ALLOWED_LOG_CHANNELS.map((item) => (
                <option key={item} value={item}>{item.replace(/_/g, ' ')}</option>
              ))}
            </select>
            {errors.channel && <span className="hesh-field-error" role="alert">{errors.channel}</span>}
          </div>

          <div className="hesh-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="hesh-log-date">Contact date (YYYY-MM-DD)</label>
            <input id="hesh-log-date" type="text" value={date} onChange={(e) => setDate(e.target.value)} />
            {errors.date && <span className="hesh-field-error" role="alert">{errors.date}</span>}
          </div>

          <div className="hesh-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="hesh-log-ref">Masked reference label (optional)</label>
            <input
              id="hesh-log-ref"
              type="text"
              value={maskedRef}
              onChange={(e) => setMaskedRef(e.target.value)}
              placeholder="e.g., INO-DESK-01"
            />
          </div>

          <div className="hesh-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="hesh-log-note">Non-sensitive outcome note</label>
            <textarea
              id="hesh-log-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Desk asked to confirm course year mapping before next review."
            />
            {errors.note && <span className="hesh-field-error" role="alert">{errors.note}</span>}
          </div>

          {logSensitiveWarnings.length > 0 && (
            <div className="hesh-banner hesh-banner--safeguard" role="alert" style={{ marginTop: '0.75rem' }}>
              <strong>Will redact sensitive patterns on save:</strong> {logSensitiveWarnings.join(', ')}
            </div>
          )}

          <div className="hesh-form-actions">
            <button type="submit" className="hesh-btn hesh-btn--primary">Save Follow-Up Entry</button>
          </div>
        </form>

        <hr style={{ margin: '1.25rem 0', borderColor: '#e2e8f0' }} />

        {followUpLogs.length === 0 ? (
          <EmptyState
            compact
            title="No follow-up entries yet"
            message="Log dated, masked enquiry notes here to track your scholarship verification follow-ups offline."
          />
        ) : (
          <ul className="hesh-checklist">
            {followUpLogs.map((entry) => (
              <li key={entry.id} className="hesh-checklist__item" style={{ justifyContent: 'space-between' }}>
                <div>
                  <strong>{entry.date} — {entry.channel.replace(/_/g, ' ')}</strong>
                  <div><small>Ref: {entry.maskedRef}</small></div>
                  <p style={{ margin: '0.25rem 0 0' }}>{entry.note}</p>
                </div>
                <button
                  type="button"
                  className="hesh-btn hesh-btn--danger hesh-btn--sm"
                  onClick={() => onDeleteLog(entry.id)}
                  aria-label={`Remove follow-up entry from ${entry.date}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ContactsLadderPanel({ plan }) {
  return (
    <section className="hesh-card" aria-labelledby="hesh-contacts-heading">
      <h2 id="hesh-contacts-heading">Official Contacts &amp; Escalation Ladder</h2>
      <p>
        Civic Help Setu never fabricates phone numbers or email addresses. Always retrieve active Nodal Officer emails, helpline numbers, and office hours directly from the verified HTTPS official portal linked below.
      </p>
      <ol className="hesh-ladder">
        {plan.escalation.map((step) => {
          const href = safeHttpsUrl(step.safeUrl);
          return (
            <li key={step.level} className="hesh-ladder__item">
              <div className="hesh-source-card__top">
                <strong>Level {step.level}: {step.role}</strong>
                <StatusBadge status={step.sourceStatus} />
              </div>
              <p style={{ margin: '0.4rem 0' }}><strong>When to contact:</strong> {step.whenToContact}</p>
              <p style={{ margin: '0.2rem 0' }}><strong>Official channel:</strong> {step.channelLabel}</p>
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  Open {step.sourceTitle} (official HTTPS)
                </a>
              ) : (
                <span><em>Official direct URL unavailable — confirm via your college or State department notice.</em></span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function SourceDirectoryPanel({ evaluatedSources }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return evaluatedSources.filter((src) => {
      if (statusFilter !== 'all' && src.effectiveStatus !== statusFilter) return false;
      if (levelFilter !== 'all' && src.jurisdictionLevel !== levelFilter) return false;
      if (q) {
        const hay = `${src.title} ${src.authority} ${src.jurisdictionLabel} ${src.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [evaluatedSources, statusFilter, levelFilter, query]);

  return (
    <section className="hesh-card" aria-labelledby="hesh-sources-heading">
      <h2 id="hesh-sources-heading">Source Provenance &amp; Freshness Directory</h2>
      <p>
        Every eligibility, fee, deadline, and authority reference displays its jurisdiction, HTTPS official link (when verified), last-verified date, and transparent freshness status.
      </p>

      <div className="hesh-form-grid" style={{ marginBottom: '1rem' }}>
        <div className="hesh-field">
          <label htmlFor="hesh-src-search">Search sources</label>
          <input
            id="hesh-src-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., NSP, PFMS, MahaDBT, attendance..."
          />
        </div>
        <div className="hesh-field">
          <label htmlFor="hesh-src-status">Freshness status</label>
          <select id="hesh-src-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="missing">Missing</option>
            <option value="conflicting">Conflicting</option>
            <option value="expired">Expired</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <div className="hesh-field">
          <label htmlFor="hesh-src-level">Jurisdiction level</label>
          <select id="hesh-src-level" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
            <option value="all">All levels</option>
            <option value="national">National</option>
            <option value="state">State / UT</option>
            <option value="district">District / Institution</option>
            <option value="agency">Agency / Bank</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title="No matching sources found"
          message="No source records match your current search and filter selection."
          actionLabel="Clear Filters"
          onAction={() => {
            setStatusFilter('all');
            setLevelFilter('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="hesh-source-list">
          {filtered.map((src) => {
            const href = safeHttpsUrl(src.safeUrl);
            return (
              <article key={src.id} className="hesh-source-card">
                <div className="hesh-source-card__top">
                  <strong>{src.title}</strong>
                  <StatusBadge status={src.effectiveStatus} />
                </div>
                <div className="hesh-source-card__meta">
                  <div><strong>Authority:</strong> {src.authority}</div>
                  <div><strong>Jurisdiction:</strong> {src.jurisdictionLabel}</div>
                  <div><strong>Last verified:</strong> {src.lastVerifiedDate || 'Not verified'}</div>
                  <div><strong>Expires on:</strong> {src.expiresOn || 'No expiry listed'}</div>
                  <div><strong>Fees:</strong> {src.feesNote || 'Not verified'}</div>
                  <div><strong>Deadlines:</strong> {src.deadlineNote || 'Not verified'}</div>
                </div>
                <p style={{ margin: '0.35rem 0' }}>{src.notes}</p>
                {src.dataKind === 'illustrative_edge_case' && (
                  <p style={{ margin: '0.25rem 0', fontSize: '0.82rem' }}>
                    <em>Illustrative transparency disclosure — not a live government notice.</em>
                  </p>
                )}
                {src.hasLocalOverride && (
                  <p style={{ margin: '0.25rem 0', fontSize: '0.82rem', color: '#1d4ed8' }}>
                    <strong>Note:</strong> Showing local browser maintainer override.
                  </p>
                )}
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {href}
                  </a>
                ) : (
                  <span><em>No verified HTTPS link indexed.</em></span>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function GapReportPanel({ evaluatedSources, onSubmitReport }) {
  const [category, setCategory] = useState('outdated_link');
  const [sourceId, setSourceId] = useState('general');
  const [jurisdiction, setJurisdiction] = useState('NATIONAL');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setSuccessMsg('');
    const check = validateGapReport({ category, sourceId, jurisdiction, suggestedUrl, summary });
    if (!check.valid || !check.report) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    onSubmitReport(check.report);
    setSuggestedUrl('');
    setSummary('');
    setSuccessMsg('Report saved locally and queued in the Local Admin Maintenance Console for review.');
  };

  return (
    <section className="hesh-card" aria-labelledby="hesh-report-heading">
      <h2 id="hesh-report-heading">Report a Missing, Stale, or Conflicting Rule</h2>
      <p>
        Help keep this informational guide accurate. Reports stay strictly inside your browser (demo queue for local maintainers) and automatically redact personal data.
      </p>

      {successMsg && (
        <div className="hesh-banner hesh-banner--success" role="status" aria-live="polite">
          <strong>Saved</strong>
          <p>{successMsg}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="hesh-form-grid">
          <div className="hesh-field">
            <label htmlFor="hesh-gap-category">Issue category</label>
            <select id="hesh-gap-category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {ALLOWED_GAP_CATEGORIES.map((item) => (
                <option key={item} value={item}>{item.replace(/_/g, ' ')}</option>
              ))}
            </select>
            {errors.category && <span className="hesh-field-error" role="alert">{errors.category}</span>}
          </div>

          <div className="hesh-field">
            <label htmlFor="hesh-gap-source">Affected source record</label>
            <select id="hesh-gap-source" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              <option value="general">General / not listed</option>
              {evaluatedSources.map((src) => (
                <option key={src.id} value={src.id}>{src.title}</option>
              ))}
            </select>
          </div>

          <div className="hesh-field">
            <label htmlFor="hesh-gap-jur">Jurisdiction</label>
            <select id="hesh-gap-jur" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>
              {ALLOWED_JURISDICTIONS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            {errors.jurisdiction && <span className="hesh-field-error" role="alert">{errors.jurisdiction}</span>}
          </div>
        </div>

        <div className="hesh-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="hesh-gap-url">Suggested official HTTPS URL (optional)</label>
          <input
            id="hesh-gap-url"
            type="url"
            value={suggestedUrl}
            onChange={(e) => setSuggestedUrl(e.target.value)}
            placeholder="https://..."
          />
          {errors.suggestedUrl && <span className="hesh-field-error" role="alert">{errors.suggestedUrl}</span>}
        </div>

        <div className="hesh-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="hesh-gap-summary">Describe the missing, stale, or conflicting detail (no personal IDs)</label>
          <textarea
            id="hesh-gap-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Example: State portal circular for attendance condonation changed for the current academic year."
          />
          {errors.summary && <span className="hesh-field-error" role="alert">{errors.summary}</span>}
        </div>

        <div className="hesh-form-actions">
          <button type="submit" className="hesh-btn hesh-btn--primary">Submit Local Gap Report</button>
        </div>
      </form>
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="hesh-card" aria-labelledby="hesh-glossary-heading">
      <h2 id="hesh-glossary-heading">Plain-Language Scholarship Glossary</h2>
      <dl>
        {GLOSSARY_TERMS.map((entry) => (
          <div key={entry.term} style={{ marginBottom: '0.9rem', paddingBottom: '0.7rem', borderBottom: '1px solid #e2e8f0' }}>
            <dt><strong>{entry.term}</strong></dt>
            <dd style={{ margin: '0.25rem 0 0' }}>{entry.plain}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
