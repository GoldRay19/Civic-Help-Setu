/**
 * @file ResolutionPanels.jsx
 * @description Accessible, modular panels for the Old Age Pension Life
 * Certificate and Payment Failure Resolution workflow (#7293):
 * - Source status badges & verified source cards
 * - Troubleshooting & bank/DBT guidance
 * - Document checklist & redacted representation draft builder
 * - Offline-first follow-up log (validation, empty/success states, CSV/JSON export)
 * - Escalation ladder & verified grievance authorities
 * - Sources & provenance directory
 * - Local Administrator Content Maintenance workbench
 * - Plain-language glossary
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTH_FAILURE_SCENARIOS,
  FOLLOW_UP_STAGE_LABELS,
  PAYMENT_ISSUE_SCENARIOS,
} from './catalog.js';
import {
  buildAdminAuditSummary,
  buildSafeComplaintDraft,
  createFollowUpEntry,
  evaluateSourceFreshness,
  exportFollowUpCsv,
} from './engine.js';
import { detectSensitiveData, safeHttpsUrl } from './privacy.js';
import {
  DATA_STATUSES,
  DEFAULT_REFERENCE_DATE,
  FOLLOW_UP_STAGES,
} from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';

const STATUS_BADGE_META = {
  verified: { symbol: '✓', className: 'oap-badge--verified', text: 'Verified' },
  stale: { symbol: '!', className: 'oap-badge--stale', text: 'Stale — re-verify' },
  expired: { symbol: '×', className: 'oap-badge--expired', text: 'Expired' },
  conflicting: { symbol: '≠', className: 'oap-badge--conflicting', text: 'Conflicting' },
  unavailable: { symbol: '?', className: 'oap-badge--unavailable', text: 'Unavailable' },
  missing_source: { symbol: '?', className: 'oap-badge--unavailable', text: 'Missing source' },
};

function triggerDownload(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function StatusBadge({ status, labelOverride }) {
  const meta = STATUS_BADGE_META[status] || STATUS_BADGE_META.unavailable;
  return (
    <span className={`oap-badge ${meta.className}`}>
      <span aria-hidden="true">{meta.symbol}</span> {labelOverride || meta.text}
    </span>
  );
}

export function SourceLinkCard({ source }) {
  if (!source) {
    return (
      <div className="oap-source-card oap-source-card--missing">
        <StatusBadge status="missing_source" />
        <p className="oap-muted">No official source linked. Verify directly with your administering office.</p>
      </div>
    );
  }
  const freshness = source.freshness || evaluateSourceFreshness(source);
  const href = safeHttpsUrl(source.url);

  return (
    <div className="oap-source-card">
      <div className="oap-source-card__top">
        <strong>{source.title}</strong>
        <StatusBadge status={freshness.effectiveStatus} labelOverride={freshness.statusLabel} />
        {source.dataKind === 'illustrative_edge_case' && (
          <span className="oap-badge oap-badge--illustrative">Illustrative edge case</span>
        )}
        {source.hasLocalOverride && (
          <span className="oap-badge oap-badge--override">Local admin edit</span>
        )}
      </div>
      <p className="oap-meta">
        <span><strong>Authority:</strong> {source.issuingAuthority}</span>
        {' • '}
        <span><strong>Jurisdiction:</strong> {source.jurisdiction}</span>
        {' • '}
        <span><strong>Last verified:</strong> {source.lastVerifiedDate || 'Missing'}</span>
      </p>
      <p className="oap-body-sm">{source.coverage}</p>
      <p className="oap-meta">
        <span><strong>Fee:</strong> {source.feeNote || 'Not verified'}</span>
        {' • '}
        <span><strong>Window / SLA:</strong> {source.deadlineNote || 'Not verified'}</span>
      </p>
      {freshness.needsAttention && (
        <p className="oap-inline-warn" role="note">
          <span aria-hidden="true">⚠</span> {freshness.statusNote}
        </p>
      )}
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="oap-link"
        >
          Open official portal ({href}) <span className="oap-sr-only">(opens in a new tab)</span>
        </a>
      ) : (
        <p className="oap-muted">Official link unavailable — visit your District Social Welfare / Treasury office.</p>
      )}
    </div>
  );
}

export function TroubleshootPanel({ route, sources, referenceDate }) {
  const [selectedAuthId, setSelectedAuthId] = useState(
    route?.authFailure?.id || AUTH_FAILURE_SCENARIOS[0].id
  );
  const [selectedPayId, setSelectedPayId] = useState(
    route?.paymentIssue?.id || PAYMENT_ISSUE_SCENARIOS[0].id
  );

  const authScenario = AUTH_FAILURE_SCENARIOS.find((a) => a.id === selectedAuthId) || AUTH_FAILURE_SCENARIOS[0];
  const payScenario = PAYMENT_ISSUE_SCENARIOS.find((p) => p.id === selectedPayId) || PAYMENT_ISSUE_SCENARIOS[0];
  const authSource = sources.find((s) => s.id === authScenario.sourceId);
  const paySource = sources.find((s) => s.id === payScenario.sourceId);

  return (
    <div className="oap-panel-stack">
      <section className="oap-card" aria-labelledby="oap-auth-heading">
        <h2 id="oap-auth-heading">Authentication Failure Troubleshooting</h2>
        <p className="oap-muted">
          Repeated face or fingerprint failures are common for senior citizens and do not automatically cancel your pension.
        </p>
        <div className="oap-field">
          <label htmlFor="oap-auth-scenario-select">Choose authentication issue</label>
          <select
            id="oap-auth-scenario-select"
            value={selectedAuthId}
            onChange={(e) => setSelectedAuthId(e.target.value)}
          >
            {AUTH_FAILURE_SCENARIOS.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </div>
        <div className="oap-detail-box">
          <h3>{authScenario.label}</h3>
          <p>{authScenario.plainMeaning}</p>
          <ol className="oap-steps">
            {authScenario.immediateSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
          {authSource && (
            <SourceLinkCard
              source={{ ...authSource, freshness: evaluateSourceFreshness(authSource, referenceDate) }}
            />
          )}
        </div>
      </section>

      <section className="oap-card" aria-labelledby="oap-pay-heading">
        <h2 id="oap-pay-heading">Delayed Credits & Bank / DBT / PFMS Correction</h2>
        <p className="oap-muted">
          Separate bank-side blocks (re-KYC, dormant account, NPCI mapping) from government release delays before filing complaints.
        </p>
        <div className="oap-field">
          <label htmlFor="oap-pay-scenario-select">Choose payment or bank issue</label>
          <select
            id="oap-pay-scenario-select"
            value={selectedPayId}
            onChange={(e) => setSelectedPayId(e.target.value)}
          >
            {PAYMENT_ISSUE_SCENARIOS.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </div>
        <div className="oap-detail-box">
          <h3>{payScenario.label}</h3>
          <p>
            <span className="oap-badge oap-badge--neutral">
              Likely first contact: {payScenario.authorityType === 'bank' ? 'Bank Branch' : 'PDA / DSWO / Treasury'}
            </span>
          </p>
          <p>{payScenario.plainMeaning}</p>
          <ol className="oap-steps">
            {payScenario.immediateSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
          {paySource && (
            <SourceLinkCard
              source={{ ...paySource, freshness: evaluateSourceFreshness(paySource, referenceDate) }}
            />
          )}
        </div>
      </section>
    </div>
  );
}

export function ChecklistAndDraftPanel({ route, checkedDocIds, onToggleDoc }) {
  const [officeName, setOfficeName] = useState('');
  const [actionDate, setActionDate] = useState(route?.referenceDate || DEFAULT_REFERENCE_DATE);
  const [notes, setNotes] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

  const sensitiveHits = useMemo(() => detectSensitiveData(`${officeName} ${notes}`), [officeName, notes]);
  const checkedLabels = useMemo(
    () => route.checklist.filter((item) => checkedDocIds.includes(item.id)).map((item) => item.label),
    [route.checklist, checkedDocIds]
  );

  const draftText = useMemo(
    () => buildSafeComplaintDraft(route, { officeName, actionDate, notes, checkedLabels }),
    [route, officeName, actionDate, notes, checkedLabels]
  );

  async function handleCopy() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(draftText);
        setCopyStatus('Redacted draft copied to clipboard. Remember: nothing was submitted.');
      } else {
        setCopyStatus('Clipboard unavailable — select and copy the text box manually.');
      }
    } catch {
      setCopyStatus('Copy failed — select and copy the text box manually.');
    }
  }

  return (
    <div className="oap-panel-stack">
      <section className="oap-card" aria-labelledby="oap-checklist-heading">
        <h2 id="oap-checklist-heading">Document & Evidence Checklist</h2>
        <p className="oap-muted">
          Tailored for <strong>{route.scheme.shortLabel}</strong> in <strong>{route.state.name}</strong> ({checkedLabels.length} of {route.checklist.length} ready).
        </p>
        <ul className="oap-checklist">
          {route.checklist.map((item) => {
            const checked = checkedDocIds.includes(item.id);
            return (
              <li key={item.id} className="oap-checklist__item">
                <label className="oap-checkbox-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <span className="oap-block-muted">{item.note}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="oap-card" aria-labelledby="oap-draft-heading">
        <h2 id="oap-draft-heading">Privacy-Safe Written Representation Draft</h2>
        <p className="oap-muted">
          Do not enter Aadhaar, VID, OTP, bank account numbers, IFSC, or PPO numbers. Any detected sensitive values are automatically redacted in the draft preview.
        </p>

        {sensitiveHits.length > 0 && (
          <div className="oap-alert oap-alert--warning" role="alert">
            <strong>Sensitive data detected ({sensitiveHits.join(', ')}):</strong> Remove it from the form. It has been redacted automatically in the preview below.
          </div>
        )}

        <div className="oap-grid-2">
          <div className="oap-field">
            <label htmlFor="oap-draft-office">Recipient office / bank branch</label>
            <input
              id="oap-draft-office"
              type="text"
              value={officeName}
              onChange={(e) => setOfficeName(e.target.value)}
              placeholder={route.state.primaryAuthority}
            />
          </div>
          <div className="oap-field">
            <label htmlFor="oap-draft-date">Letter date</label>
            <input
              id="oap-draft-date"
              type="date"
              value={actionDate}
              onChange={(e) => setActionDate(e.target.value)}
            />
          </div>
        </div>
        <div className="oap-field">
          <label htmlFor="oap-draft-notes">Brief non-sensitive summary</label>
          <textarea
            id="oap-draft-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Example: Submitted signed physical form at branch; requested dated acknowledgement for sync delay."
          />
        </div>
        <div className="oap-field">
          <label htmlFor="oap-draft-preview">Generated plain-text draft (local preview only)</label>
          <textarea
            id="oap-draft-preview"
            rows={12}
            readOnly
            value={draftText}
            className="oap-mono-box"
          />
        </div>
        <div className="oap-actions">
          <button type="button" className="oap-btn oap-btn--primary" onClick={handleCopy}>
            Copy Redacted Draft
          </button>
          <button
            type="button"
            className="oap-btn"
            onClick={() => {
              const ok = triggerDownload(draftText, 'pension-representation-draft.txt', 'text/plain;charset=utf-8');
              setCopyStatus(ok ? 'Downloaded draft (.txt).' : 'Download unavailable in this browser.');
            }}
          >
            Download .txt
          </button>
          <button type="button" className="oap-btn" onClick={() => window.print?.()}>
            Print Guide
          </button>
        </div>
        {copyStatus && (
          <p className="oap-feedback" role="status" aria-live="polite">{copyStatus}</p>
        )}
      </section>
    </div>
  );
}

export function FollowUpLogPanel({ entries, onAddEntry, onDeleteEntry, referenceDate }) {
  const [actionDate, setActionDate] = useState(referenceDate || DEFAULT_REFERENCE_DATE);
  const [stage, setStage] = useState('channel_attempted');
  const [channelOrOffice, setChannelOrOffice] = useState('');
  const [summary, setSummary] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [errors, setErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  const sensitiveHits = useMemo(
    () => detectSensitiveData(`${channelOrOffice} ${summary}`),
    [channelOrOffice, summary]
  );

  function handleSubmit(e) {
    e.preventDefault();
    setStatusMessage('');
    const result = createFollowUpEntry({
      actionDate,
      stage,
      channelOrOffice,
      summary,
      reminderDate,
    });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    onAddEntry(result.entry);
    setChannelOrOffice('');
    setSummary('');
    setReminderDate('');
    setStatusMessage('Follow-up entry saved locally in this browser (automatically redacted).');
  }

  return (
    <div className="oap-panel-stack">
      <section className="oap-card" aria-labelledby="oap-fu-heading">
        <h2 id="oap-fu-heading">Local Follow-Up Tracker</h2>
        <p className="oap-muted">
          Track dates, offices visited, and next reminder dates privately in your browser. Nothing is uploaded or checked against any government server.
        </p>

        <form onSubmit={handleSubmit} noValidate className="oap-form">
          {errors.length > 0 && (
            <div className="oap-alert oap-alert--error" role="alert">
              <strong>Please fix these fields:</strong>
              <ul>
                {errors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>
          )}
          {sensitiveHits.length > 0 && (
            <div className="oap-alert oap-alert--warning" role="alert">
              <strong>Privacy warning ({sensitiveHits.join(', ')}):</strong> Sensitive values will be automatically redacted before saving.
            </div>
          )}

          <div className="oap-grid-2">
            <div className="oap-field">
              <label htmlFor="oap-fu-date">Action date *</label>
              <input
                id="oap-fu-date"
                type="date"
                value={actionDate}
                onChange={(e) => setActionDate(e.target.value)}
                required
              />
            </div>
            <div className="oap-field">
              <label htmlFor="oap-fu-stage">Stage *</label>
              <select
                id="oap-fu-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
              >
                {FOLLOW_UP_STAGES.map((st) => (
                  <option key={st} value={st}>{FOLLOW_UP_STAGE_LABELS[st]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="oap-grid-2">
            <div className="oap-field">
              <label htmlFor="oap-fu-office">Channel or office visited *</label>
              <input
                id="oap-fu-office"
                type="text"
                value={channelOrOffice}
                onChange={(e) => setChannelOrOffice(e.target.value)}
                placeholder="e.g., Block Welfare Desk or Local Bank Branch"
                required
              />
            </div>
            <div className="oap-field">
              <label htmlFor="oap-fu-reminder">Reminder date (optional)</label>
              <input
                id="oap-fu-reminder"
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
              />
            </div>
          </div>

          <div className="oap-field">
            <label htmlFor="oap-fu-summary">Outcome / note (no personal IDs)</label>
            <textarea
              id="oap-fu-summary"
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g., Collected stamped physical acknowledgement; asked to re-check after next cycle."
            />
          </div>

          <div className="oap-actions">
            <button type="submit" className="oap-btn oap-btn--primary">
              Add Follow-Up Entry
            </button>
            <button
              type="button"
              className="oap-btn"
              disabled={entries.length === 0}
              onClick={() => {
                const csv = exportFollowUpCsv(entries);
                const ok = triggerDownload(csv, 'pension-followup-log.csv', 'text/csv;charset=utf-8');
                setStatusMessage(ok ? 'Exported redacted CSV log.' : 'Export unavailable in this browser.');
              }}
            >
              Export CSV
            </button>
            <button
              type="button"
              className="oap-btn"
              disabled={entries.length === 0}
              onClick={() => {
                const ok = triggerDownload(
                  JSON.stringify(entries, null, 2),
                  'pension-followup-log.json',
                  'application/json'
                );
                setStatusMessage(ok ? 'Exported redacted JSON log.' : 'Export unavailable in this browser.');
              }}
            >
              Export JSON
            </button>
          </div>
          {statusMessage && (
            <p className="oap-feedback" role="status" aria-live="polite">{statusMessage}</p>
          )}
        </form>
      </section>

      <section className="oap-card" aria-labelledby="oap-fu-list-heading">
        <h2 id="oap-fu-list-heading">Saved Entries ({entries.length})</h2>
        {entries.length === 0 ? (
          <EmptyState
            title="No follow-up entries yet"
            message="Add your first visit, submission attempt, or written inquiry above to build a dated local history."
            provenanceNote="Stored only in this browser."
            compact
          />
        ) : (
          <ul className="oap-log-list">
            {entries.map((entry) => (
              <li key={entry.id} className="oap-log-item">
                <div className="oap-log-item__header">
                  <strong>{entry.actionDate} — {entry.stageLabel}</strong>
                  <button
                    type="button"
                    className="oap-btn oap-btn--small"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label={`Delete follow-up entry from ${entry.actionDate}`}
                  >
                    Remove
                  </button>
                </div>
                <p className="oap-meta"><strong>Office / Channel:</strong> {entry.channelOrOffice}</p>
                {entry.summary && <p className="oap-body-sm">{entry.summary}</p>}
                {entry.reminderDate && (
                  <p className="oap-meta"><strong>Next reminder:</strong> {entry.reminderDate}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function EscalationPanel({ route }) {
  return (
    <div className="oap-panel-stack">
      <section className="oap-card" aria-labelledby="oap-esc-heading">
        <h2 id="oap-esc-heading">Verified Grievance & Escalation Ladder</h2>
        <p className="oap-muted">
          Matched to <strong>{route.scheme.label}</strong> ({route.state.name}). Authorities are separated strictly so Central CPENGRAMS, EPFO EPFiGMS, State portals, and RBI Ombudsman are never confused.
        </p>
        <div className="oap-alert oap-alert--info" role="note">
          <strong>Common pitfall to avoid:</strong> {route.scheme.pitfall}
        </div>
        <ol className="oap-ladder">
          {route.escalationLadder.map((step) => (
            <li key={`${step.level}-${step.authority}`} className="oap-ladder__step">
              <div className="oap-ladder__head">
                <span className="oap-step-num">Level {step.level}</span>
                <h3>{step.authority}</h3>
                {step.rbiEligible === true && (
                  <span className="oap-badge oap-badge--verified">✓ Prerequisite met</span>
                )}
                {step.rbiEligible === false && (
                  <span className="oap-badge oap-badge--stale">! Check bank-first prerequisite</span>
                )}
              </div>
              <p>{step.action}</p>
              <p className="oap-meta">{step.timelineNote}</p>
              {step.source && <SourceLinkCard source={step.source} />}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({ sources, referenceDate }) {
  const [filter, setFilter] = useState('all');
  const enriched = useMemo(
    () =>
      sources.map((src) => ({
        ...src,
        freshness: evaluateSourceFreshness(src, referenceDate),
      })),
    [sources, referenceDate]
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return enriched;
    if (filter === 'attention') return enriched.filter((s) => s.freshness.needsAttention);
    if (filter === 'illustrative') return enriched.filter((s) => s.dataKind === 'illustrative_edge_case');
    return enriched.filter((s) => s.freshness.effectiveStatus === filter);
  }, [enriched, filter]);

  return (
    <section className="oap-card" aria-labelledby="oap-sources-heading">
      <h2 id="oap-sources-heading">Official Sources, Jurisdictions & Provenance</h2>
      <p className="oap-muted">
        Reference date: <strong>{referenceDate}</strong>. Records older than 180 days, conflicting, expired, or unavailable are surfaced transparently instead of hidden.
      </p>
      <div className="oap-field oap-field--inline">
        <label htmlFor="oap-source-filter">Filter sources</label>
        <select
          id="oap-source-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All records ({enriched.length})</option>
          <option value="attention">Needs attention ({enriched.filter((s) => s.freshness.needsAttention).length})</option>
          <option value="verified">Verified</option>
          <option value="stale">Stale</option>
          <option value="conflicting">Conflicting</option>
          <option value="expired">Expired</option>
          <option value="unavailable">Unavailable</option>
          <option value="illustrative">Illustrative edge cases</option>
        </select>
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          title="No sources match this filter"
          message="Switch back to 'All records' to inspect the full verified provenance list."
          actionLabel="Show All Sources"
          onAction={() => setFilter('all')}
          compact
        />
      ) : (
        <div className="oap-panel-stack">
          {filtered.map((src) => <SourceLinkCard key={src.id} source={src} />)}
        </div>
      )}
    </section>
  );
}

export function AdminMaintenancePanel({
  sources,
  auditLog,
  referenceDate,
  onApplyUpdate,
  onResetOverrides,
}) {
  const [selectedId, setSelectedId] = useState('src-up-sspy');
  const currentSource = sources.find((s) => s.id === selectedId) || sources[0];

  const [dataStatus, setDataStatus] = useState(currentSource.dataStatus || 'verified');
  const [lastVerifiedDate, setLastVerifiedDate] = useState(currentSource.lastVerifiedDate || referenceDate);
  const [expiresOn, setExpiresOn] = useState(currentSource.expiresOn || '');
  const [sourceUrl, setSourceUrl] = useState(currentSource.url || '');
  const [conflictNote, setConflictNote] = useState(currentSource.conflictNote || '');
  const [reviewerLabel, setReviewerLabel] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [errors, setErrors] = useState([]);
  const [feedback, setFeedback] = useState('');

  const summary = useMemo(
    () => buildAdminAuditSummary(sources, referenceDate),
    [sources, referenceDate]
  );

  function handleSelectSource(id) {
    setSelectedId(id);
    const next = sources.find((s) => s.id === id);
    if (!next) return;
    setDataStatus(next.dataStatus || 'verified');
    setLastVerifiedDate(next.lastVerifiedDate || referenceDate);
    setExpiresOn(next.expiresOn || '');
    setSourceUrl(next.url || '');
    setConflictNote(next.conflictNote || '');
    setErrors([]);
    setFeedback('');
  }

  function handleSubmit(e) {
    e.preventDefault();
    setFeedback('');
    const result = onApplyUpdate({
      sourceId: selectedId,
      dataStatus,
      lastVerifiedDate,
      expiresOn,
      sourceUrl,
      conflictNote,
      reviewerLabel,
      reviewNote,
    });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    setReviewNote('');
    setFeedback('Local source maintenance override applied and added to audit log. Export JSON patch to submit via Pull Request.');
  }

  return (
    <div className="oap-panel-stack">
      <section className="oap-card" aria-labelledby="oap-admin-heading">
        <h2 id="oap-admin-heading">Administrator Content Maintenance Workbench</h2>
        <div className="oap-alert oap-alert--info" role="note">
          <strong>Local-only maintenance mode:</strong> Civic Help Setu has no live backend database here. Changes saved in this panel update only your browser session/storage so maintainers can audit stale records, test edge cases, and export a JSON review patch for Git/PR updates.
        </div>

        <div className="oap-metrics-grid" role="list" aria-label="Source health summary">
          <div className="oap-metric" role="listitem"><span className="oap-metric__val">{summary.total}</span><span className="oap-metric__label">Total</span></div>
          <div className="oap-metric" role="listitem"><span className="oap-metric__val">{summary.verified}</span><span className="oap-metric__label">Verified</span></div>
          <div className="oap-metric" role="listitem"><span className="oap-metric__val">{summary.stale}</span><span className="oap-metric__label">Stale</span></div>
          <div className="oap-metric" role="listitem"><span className="oap-metric__val">{summary.conflicting}</span><span className="oap-metric__label">Conflicting</span></div>
          <div className="oap-metric" role="listitem"><span className="oap-metric__val">{summary.expired}</span><span className="oap-metric__label">Expired</span></div>
          <div className="oap-metric" role="listitem"><span className="oap-metric__val">{summary.unavailable}</span><span className="oap-metric__label">Unavailable</span></div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="oap-form">
          {errors.length > 0 && (
            <div className="oap-alert oap-alert--error" role="alert">
              <strong>Validation errors:</strong>
              <ul>
                {errors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>
          )}

          <div className="oap-field">
            <label htmlFor="oap-adm-source">Select source record to maintain</label>
            <select
              id="oap-adm-source"
              value={selectedId}
              onChange={(e) => handleSelectSource(e.target.value)}
            >
              {sources.map((src) => {
                const eff = evaluateSourceFreshness(src, referenceDate).effectiveStatus;
                return (
                  <option key={src.id} value={src.id}>
                    [{eff.toUpperCase()}] {src.title}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="oap-grid-3">
            <div className="oap-field">
              <label htmlFor="oap-adm-status">Verification status *</label>
              <select
                id="oap-adm-status"
                value={dataStatus}
                onChange={(e) => setDataStatus(e.target.value)}
              >
                {DATA_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div className="oap-field">
              <label htmlFor="oap-adm-verified">Last verified date *</label>
              <input
                id="oap-adm-verified"
                type="date"
                value={lastVerifiedDate}
                onChange={(e) => setLastVerifiedDate(e.target.value)}
              />
            </div>
            <div className="oap-field">
              <label htmlFor="oap-adm-expires">Expiry date (optional)</label>
              <input
                id="oap-adm-expires"
                type="date"
                value={expiresOn}
                onChange={(e) => setExpiresOn(e.target.value)}
              />
            </div>
          </div>

          <div className="oap-grid-2">
            <div className="oap-field">
              <label htmlFor="oap-adm-url">Official HTTPS URL</label>
              <input
                id="oap-adm-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://example.gov.in/"
              />
            </div>
            <div className="oap-field">
              <label htmlFor="oap-adm-reviewer">Reviewer handle / role (optional)</label>
              <input
                id="oap-adm-reviewer"
                type="text"
                value={reviewerLabel}
                onChange={(e) => setReviewerLabel(e.target.value)}
                placeholder="e.g., Content maintainer"
              />
            </div>
          </div>

          {dataStatus === 'conflicting' && (
            <div className="oap-field">
              <label htmlFor="oap-adm-conflict">Conflict explanation *</label>
              <textarea
                id="oap-adm-conflict"
                rows={2}
                value={conflictNote}
                onChange={(e) => setConflictNote(e.target.value)}
                placeholder="Describe both conflicting official notices."
              />
            </div>
          )}

          <div className="oap-field">
            <label htmlFor="oap-adm-note">Review note *</label>
            <textarea
              id="oap-adm-note"
              rows={2}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="Explain what circular or portal check triggered this update."
            />
          </div>

          <div className="oap-actions">
            <button type="submit" className="oap-btn oap-btn--primary">
              Save Local Override
            </button>
            <button
              type="button"
              className="oap-btn"
              onClick={() => {
                const payload = {
                  referenceDate,
                  localOverrides: summary.localOverrides,
                  auditLog,
                };
                const ok = triggerDownload(
                  JSON.stringify(payload, null, 2),
                  'pension-source-review-patch.json',
                  'application/json'
                );
                setFeedback(ok ? 'Exported JSON review patch.' : 'Export unavailable in this browser.');
              }}
            >
              Export Review Patch JSON
            </button>
            <button
              type="button"
              className="oap-btn"
              disabled={summary.localOverrides === 0 && auditLog.length === 0}
              onClick={() => {
                onResetOverrides();
                setFeedback('All local admin overrides cleared; base catalog restored.');
              }}
            >
              Restore Base Catalog
            </button>
          </div>

          {feedback && (
            <p className="oap-feedback" role="status" aria-live="polite">{feedback}</p>
          )}
        </form>
      </section>

      <section className="oap-card" aria-labelledby="oap-adm-audit-heading">
        <h2 id="oap-adm-audit-heading">Local Maintenance Audit Log ({auditLog.length})</h2>
        {auditLog.length === 0 ? (
          <EmptyState
            title="No local maintenance edits yet"
            message="Apply a source review update above to record a timestamped verification entry in this browser."
            compact
          />
        ) : (
          <ul className="oap-log-list">
            {auditLog.map((item) => (
              <li key={item.id} className="oap-log-item">
                <strong>{item.sourceTitle}</strong>
                <p className="oap-meta">
                  {item.previousStatus} → <strong>{item.newStatus}</strong> • Verified: {item.lastVerifiedDate} • By: {item.reviewerLabel}
                </p>
                <p className="oap-body-sm">{item.reviewNote}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function GlossaryPanel() {
  return (
    <section className="oap-card" aria-labelledby="oap-glossary-heading">
      <h2 id="oap-glossary-heading">Plain-Language Pension & Banking Glossary</h2>
      <dl className="oap-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="oap-glossary__item">
            <dt>{item.term}</dt>
            <dd>{item.plain}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
