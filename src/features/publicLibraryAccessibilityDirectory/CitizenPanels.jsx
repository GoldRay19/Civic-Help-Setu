/**
 * @file CitizenPanels.jsx
 * @description Citizen-facing panels for directory browsing, jurisdiction-aware
 * service workflows, document checklists, follow-up tracking, correction
 * reporting, official source auditing, and plain-language glossary (#7305).
 */

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ACCESSIBILITY_FIELD_LABELS,
  GLOSSARY_ITEMS,
  LIBRARY_TYPE_LABELS,
  SERVICE_WORKFLOW_INTENTS,
} from './catalog.js';
import {
  UNKNOWN_LABEL,
  buildSourceAuditRows,
  exportRecordsAsCsv,
  formatAccessibilityLabel,
  formatCurrency,
  getFilterOptions,
  resolveServiceWorkflow,
} from './engine.js';
import {
  containsReadingHistoryReference,
  detectPrivacyWarnings,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  CORRECTION_TYPES,
  FOLLOW_UP_STATUSES,
  validateCorrectionSubmission,
  validateFollowUpEntry,
} from './schema.js';

const CORRECTION_TYPE_LABELS = {
  incorrect_fee: 'Incorrect Fee or Deposit',
  broken_or_outdated_link: 'Broken or Outdated Official Link',
  missing_accessibility_info: 'Missing or Wrong Accessibility Info',
  conflicting_rule: 'Conflicting Rule or Circular',
  hours_or_deadline_change: 'Hours or Renewal Deadline Change',
  wrong_complaint_channel: 'Wrong Complaint / Escalation Channel',
};

const FOLLOW_UP_STATUS_LABELS = {
  preparing_documents: 'Preparing Documents',
  submitted_at_library: 'Submitted at Library / Portal',
  awaiting_response: 'Awaiting Response',
  escalated: 'Escalated to Authority',
  resolved: 'Resolved',
};

const DIGITAL_ACCESS_LABELS = {
  open_access: 'Open Access (No Login)',
  card_required: 'Library Card Required',
  intranet_only: 'On-Premises Intranet Only',
  mixed_access: 'Mixed Access (Some Restricted)',
};

function FreshnessBadge({ freshness }) {
  const tone = freshness?.tone || 'neutral';
  const symbol =
    tone === 'success' ? '✓' : tone === 'danger' ? '!' : tone === 'warning' ? '⚠' : '○';
  return (
    <span className={`plad-badge plad-badge--${tone}`}>
      <span aria-hidden="true">{symbol}</span> {freshness?.label || 'Unknown'}
    </span>
  );
}

function SafeExternalLink({ url, label, className = 'plad-link' }) {
  const safe = safeShareableHttpsUrl(url);
  if (!safe) {
    return <span className="plad-muted">No verified HTTPS link</span>;
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {label} <ExternalLink size={14} aria-hidden="true" />
      <span className="plad-sr-only"> (opens external official site in new tab)</span>
    </a>
  );
}

export function DirectoryBrowserPanel({
  records,
  filteredRecords,
  filters,
  onFiltersChange,
  onResetFilters,
  selectedLibrary,
  onSelectLibrary,
  onJumpToWorkflow,
  onJumpToCorrection,
}) {
  const options = getFilterOptions(records);
  const [exportMessage, setExportMessage] = useState('');

  const handleExportCsv = () => {
    const csv = exportRecordsAsCsv(filteredRecords);
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && URL.createObjectURL) {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = 'public-library-accessibility-directory.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    }
    setExportMessage(`Exported ${filteredRecords.length} record(s) to CSV (formula-safe).`);
  };

  return (
    <section aria-labelledby="plad-directory-heading" className="plad-stack">
      <div className="plad-section-head">
        <div>
          <h2 id="plad-directory-heading">Public Library Directory & Verified Attributes</h2>
          <p className="plad-muted">
            Showing {filteredRecords.length} of {records.length} record(s). Missing or stale values are labeled transparently.
          </p>
        </div>
        <button type="button" className="plad-btn plad-btn--secondary" onClick={handleExportCsv}>
          <Download size={16} aria-hidden="true" /> Export CSV
        </button>
      </div>

      {exportMessage && (
        <div role="status" aria-live="polite" className="plad-alert plad-alert--success">
          <CheckCircle2 size={16} aria-hidden="true" /> {exportMessage}
        </div>
      )}

      <div className="plad-filter-grid" role="search" aria-label="Filter public libraries">
        <label className="plad-field">
          <span>Search library, city, format, or resource</span>
          <input
            type="search"
            value={filters.query}
            onChange={(e) => onFiltersChange({ query: e.target.value })}
            placeholder="e.g. Braille, Chennai, NDLI, Sugamya"
          />
        </label>

        <label className="plad-field">
          <span>State / Scope</span>
          <select
            value={filters.state}
            onChange={(e) => onFiltersChange({ state: e.target.value })}
          >
            <option value="all">All states & online</option>
            {options.states.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </label>

        <label className="plad-field">
          <span>Library Type</span>
          <select
            value={filters.libraryType}
            onChange={(e) => onFiltersChange({ libraryType: e.target.value })}
          >
            <option value="all">All types</option>
            {options.types.map((t) => (
              <option key={t} value={t}>{LIBRARY_TYPE_LABELS[t] || t}</option>
            ))}
          </select>
        </label>

        <label className="plad-field">
          <span>Disability Access Filter</span>
          <select
            value={filters.accessibilityNeed}
            onChange={(e) => onFiltersChange({ accessibilityNeed: e.target.value })}
          >
            <option value="all">Any accessibility status</option>
            {Object.entries(ACCESSIBILITY_FIELD_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label} (Verified)</option>
            ))}
          </select>
        </label>

        <label className="plad-field">
          <span>Source Freshness</span>
          <select
            value={filters.freshness}
            onChange={(e) => onFiltersChange({ freshness: e.target.value })}
          >
            <option value="all">All records</option>
            <option value="fresh">Verified recent</option>
            <option value="needs_attention">Needs attention (stale / conflict / missing)</option>
            <option value="stale">Stale or expired only</option>
          </select>
        </label>

        <label className="plad-checkbox-field">
          <input
            type="checkbox"
            checked={filters.includeIllustrative}
            onChange={(e) => onFiltersChange({ includeIllustrative: e.target.checked })}
          />
          <span>Show illustrative edge-case example</span>
        </label>
      </div>

      {filteredRecords.length === 0 ? (
        <EmptyState
          title="No matching public libraries"
          message="No directory entries match your current filters. Reset filters to view all verified records."
          actionLabel="Reset Directory Filters"
          onAction={onResetFilters}
          provenanceNote="No results are invented or inferred when filters return empty."
        />
      ) : (
        <div className="plad-directory-layout">
          <ul className="plad-card-list" aria-label="Library search results">
            {filteredRecords.map((item) => {
              const isSelected = selectedLibrary?.id === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`plad-lib-card${isSelected ? ' plad-lib-card--selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectLibrary(item.id)}
                  >
                    <div className="plad-lib-card__top">
                      <strong>{item.name}</strong>
                      <FreshnessBadge freshness={item.freshness} />
                    </div>
                    <p className="plad-lib-card__meta">
                      {item.libraryTypeLabel} • {item.jurisdictionLabel}
                    </p>
                    <div className="plad-badge-row">
                      {item.dataKind === 'illustrative_edge_case' && (
                        <span className="plad-badge plad-badge--warning">Illustrative Edge Case</span>
                      )}
                      {item.hasLocalOverride && (
                        <span className="plad-badge plad-badge--info">Local Admin Override</span>
                      )}
                      <span className="plad-badge plad-badge--neutral">
                        Access: {item.accessibleSummary.availableCount}/{item.accessibleSummary.totalAttributes} verified
                        {item.accessibleSummary.unknownCount > 0 ? ` (${item.accessibleSummary.unknownCount} unknown)` : ''}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {selectedLibrary && (
            <article className="plad-detail-panel" aria-label={`Details for ${selectedLibrary.name}`}>
              <div className="plad-detail-header">
                <div>
                  <p className="plad-eyebrow">{selectedLibrary.libraryTypeLabel}</p>
                  <h3>{selectedLibrary.name}</h3>
                  <p className="plad-muted">{selectedLibrary.managingAuthority}</p>
                </div>
                <FreshnessBadge freshness={selectedLibrary.freshness} />
              </div>

              {selectedLibrary.dataKind === 'illustrative_edge_case' && (
                <div className="plad-alert plad-alert--warning" role="note">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>
                    <strong>Illustrative edge-case record only.</strong> This entry demonstrates how conflicting or missing information is surfaced transparently and is not an official government facility.
                  </span>
                </div>
              )}

              {selectedLibrary.freshness.needsAttention && (
                <div className="plad-alert plad-alert--danger" role="note">
                  <ShieldAlert size={16} aria-hidden="true" />
                  <span>
                    <strong>{selectedLibrary.freshness.label}:</strong> {selectedLibrary.freshness.explanation}
                  </span>
                </div>
              )}

              <dl className="plad-kv-grid">
                <div>
                  <dt>Jurisdiction</dt>
                  <dd>{selectedLibrary.jurisdictionLabel}</dd>
                </div>
                <div>
                  <dt>Address / Access Mode</dt>
                  <dd>{selectedLibrary.address}</dd>
                </div>
                <div>
                  <dt>Operating Hours</dt>
                  <dd>{selectedLibrary.operatingHours.hours}</dd>
                </div>
                <div>
                  <dt>Last Verified</dt>
                  <dd>{selectedLibrary.auditMetadata.lastVerifiedDate || 'Missing — re-verify'}</dd>
                </div>
                <div>
                  <dt>Effective Date</dt>
                  <dd>{selectedLibrary.auditMetadata.effectiveDate || 'Not published in verified source'}</dd>
                </div>
                <div>
                  <dt>Update Owner (Cadence)</dt>
                  <dd>{selectedLibrary.auditMetadata.ownerRole} ({selectedLibrary.auditMetadata.reviewCadenceDays} days)</dd>
                </div>
              </dl>

              <div className="plad-action-row">
                <SafeExternalLink url={selectedLibrary.officialContact.portalUrl} label="Official Portal" className="plad-btn plad-btn--secondary" />
                <SafeExternalLink url={selectedLibrary.auditMetadata.sourceUrl} label="Official Source Rule" className="plad-btn plad-btn--secondary" />
                <button type="button" className="plad-btn plad-btn--primary" onClick={onJumpToWorkflow}>
                  Open Service Workflow
                </button>
                <button type="button" className="plad-btn plad-btn--secondary" onClick={onJumpToCorrection}>
                  Report Correction
                </button>
              </div>

              <div className="plad-subblock">
                <h4>Membership, Fees & Renewal</h4>
                {selectedLibrary.membershipSummary && <p>{selectedLibrary.membershipSummary}</p>}
                {selectedLibrary.membershipCategories.length > 0 ? (
                  <div className="plad-table-wrap">
                    <table className="plad-table">
                      <thead>
                        <tr>
                          <th scope="col">Category</th>
                          <th scope="col">Annual Fee</th>
                          <th scope="col">Caution Deposit</th>
                          <th scope="col">Loan Limit & Days</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedLibrary.membershipCategories.map((cat) => (
                          <tr key={cat.category}>
                            <td>
                              <strong>{cat.category.replace(/_/g, ' ')}</strong>
                              <div className="plad-muted plad-small">{cat.eligibility}</div>
                            </td>
                            <td>{formatCurrency(cat.annualFee)}</td>
                            <td>
                              {formatCurrency(cat.cautionDeposit)}
                              {cat.isDepositRefundable ? ' (refundable)' : ''}
                            </td>
                            <td>
                              {cat.maxBooksAllowed} book(s) / {cat.loanPeriodDays} days
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : !selectedLibrary.membershipSummary ? (
                  <p className="plad-muted">{UNKNOWN_LABEL}</p>
                ) : null}
                <p className="plad-small plad-muted">
                  <strong>Renewal rules:</strong> {selectedLibrary.renewalRules.conditions || UNKNOWN_LABEL}
                </p>
              </div>

              <div className="plad-subblock">
                <h4>Disability Access & Accessible Formats</h4>
                <ul className="plad-access-grid">
                  {Object.entries(ACCESSIBILITY_FIELD_LABELS).map(([key, label]) => {
                    const value = selectedLibrary.accessibility[key];
                    const tone =
                      value === 'available' ? 'success' : value === 'unavailable' ? 'danger' : 'neutral';
                    return (
                      <li key={key} className="plad-access-item">
                        <span>{label}</span>
                        <span className={`plad-badge plad-badge--${tone}`}>
                          {formatAccessibilityLabel(value)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p className="plad-small"><strong>Assistive tech:</strong> {selectedLibrary.assistiveTechNote}</p>
                <p className="plad-small"><strong>Physical access:</strong> {selectedLibrary.disabilityAccessNote}</p>
              </div>

              <div className="plad-subblock">
                <h4>Digital Learning Resources</h4>
                {selectedLibrary.digitalResources.length === 0 ? (
                  <p className="plad-muted">No verified facility-specific digital resource links recorded. Check NDLI or Sugamya Pustakalaya in Sources.</p>
                ) : (
                  <ul className="plad-plain-list">
                    {selectedLibrary.digitalResources.map((res) => (
                      <li key={res.name} className="plad-list-card">
                        <div className="plad-list-card__top">
                          <strong>{res.name}</strong>
                          <span className="plad-badge plad-badge--info">
                            {DIGITAL_ACCESS_LABELS[res.accessType] || res.accessType}
                          </span>
                        </div>
                        <p className="plad-small plad-muted">{res.provider} — {res.description}</p>
                        <SafeExternalLink url={res.url} label="Open Official Resource" />
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="plad-subblock">
                <h4>Complaint & Escalation Channels</h4>
                {selectedLibrary.complaintChannels.length === 0 ? (
                  <p className="plad-muted">No verified complaint channel on file. Verify directly with the managing authority.</p>
                ) : (
                  <ul className="plad-plain-list">
                    {selectedLibrary.complaintChannels.map((ch) => (
                      <li key={`${ch.level}-${ch.channel}`} className="plad-list-card">
                        <strong>{ch.level}:</strong> {ch.channel}
                        <div className="plad-small plad-muted">
                          Jurisdiction: {ch.jurisdiction} • Response SLA: {ch.responseSla}
                        </div>
                        <SafeExternalLink url={ch.url} label="Official Channel Link" />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          )}
        </div>
      )}
    </section>
  );
}

export function ServiceWorkflowPanel({
  records,
  selectedLibrary,
  onSelectLibrary,
  selectedIntent,
  onSelectIntent,
  checkedChecklistIds,
  onToggleChecklist,
  followUps,
  onAddFollowUp,
  onUpdateFollowUpStatus,
  onDeleteFollowUp,
  referenceDate,
}) {
  const workflow = resolveServiceWorkflow({
    library: selectedLibrary,
    intent: selectedIntent,
    referenceDate,
  });

  const [title, setTitle] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  const privacyHits = detectPrivacyWarnings(notes);
  const completedCount = workflow.checklist.filter((item) => checkedChecklistIds.includes(item.id)).length;

  const handleAdd = (e) => {
    e.preventDefault();
    setSuccessMsg('');
    const result = validateFollowUpEntry({
      title,
      intent: selectedIntent,
      status: 'preparing_documents',
      targetDate,
    });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    onAddFollowUp({
      libraryId: selectedLibrary?.id || 'general',
      intent: selectedIntent,
      title,
      status: 'preparing_documents',
      targetDate,
      notes,
    });
    setTitle('');
    setTargetDate('');
    setNotes('');
    setSuccessMsg('Follow-up step saved locally with automatic privacy redaction.');
  };

  return (
    <section aria-labelledby="plad-workflow-heading" className="plad-stack">
      <div>
        <h2 id="plad-workflow-heading">Jurisdiction-Aware Civic Service Workflow</h2>
        <p className="plad-muted">
          Choose a library and service goal to generate plain-language steps, official routing, document checklists, and escalation contacts.
        </p>
      </div>

      <div className="plad-filter-grid">
        <label className="plad-field">
          <span>Target Public Library</span>
          <select
            value={selectedLibrary?.id || ''}
            onChange={(e) => onSelectLibrary(e.target.value)}
          >
            {records.map((rec) => (
              <option key={rec.id} value={rec.id}>
                {rec.name} ({rec.state})
              </option>
            ))}
          </select>
        </label>

        <label className="plad-field">
          <span>What do you need help with?</span>
          <select
            value={selectedIntent}
            onChange={(e) => onSelectIntent(e.target.value)}
          >
            {SERVICE_WORKFLOW_INTENTS.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="plad-info-card">
        <div className="plad-list-card__top">
          <h3>{workflow.intentLabel}</h3>
          <span className="plad-badge plad-badge--info">{workflow.jurisdictionLabel}</span>
        </div>
        <p>{workflow.plainExplanation}</p>
        <p className="plad-small plad-muted">
          <strong>Routing Authority:</strong> {workflow.primaryAuthority} •{' '}
          <strong>Last Verified:</strong> {workflow.lastVerifiedDate || 'Missing'}
        </p>
        <div className="plad-action-row">
          <SafeExternalLink url={workflow.officialPortalUrl} label="Official Portal" className="plad-btn plad-btn--secondary" />
          <SafeExternalLink url={workflow.sourceUrl} label="Published Rule Source" className="plad-btn plad-btn--secondary" />
        </div>
        <p className="plad-small plad-muted">
          <Info size={14} aria-hidden="true" /> {workflow.liveStatusDisclaimer}
        </p>
      </div>

      {workflow.warnings.length > 0 && (
        <div className="plad-alert plad-alert--warning" role="note">
          <AlertTriangle size={16} aria-hidden="true" />
          <ul className="plad-tight-list">
            {workflow.warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        </div>
      )}

      <div className="plad-two-col">
        <div className="plad-card">
          <div className="plad-list-card__top">
            <h3>Document & Evidence Checklist</h3>
            <span className="plad-badge plad-badge--neutral">
              {completedCount}/{workflow.checklist.length} checked
            </span>
          </div>
          <ul className="plad-plain-list">
            {workflow.checklist.map((item) => {
              const checked = checkedChecklistIds.includes(item.id);
              return (
                <li key={item.id} className="plad-checklist-item">
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleChecklist(item.id)}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      {item.required && <span className="plad-badge plad-badge--info"> Core</span>}
                      <span className="plad-block plad-small plad-muted">{item.note}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="plad-card">
          <h3>Step-by-Step Follow-Up Plan</h3>
          <ol className="plad-steps-list">
            {workflow.followUpSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <h4 className="plad-mt">Official Escalation Route</h4>
          <ul className="plad-plain-list">
            {workflow.escalationChannels.map((ch) => (
              <li key={`${ch.level}-${ch.channel}`} className="plad-list-card">
                <strong>{ch.level}</strong>: {ch.channel}
                <div className="plad-small plad-muted">{ch.jurisdiction} • SLA: {ch.responseSla}</div>
                <SafeExternalLink url={ch.url} label="Open Official Channel" />
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="plad-card">
        <h3>Personal Follow-Up Tracker (Local Only)</h3>
        <form onSubmit={handleAdd} noValidate className="plad-form">
          <div className="plad-filter-grid">
            <label className="plad-field">
              <span>Action Title *</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Confirm Braille reader availability"
                aria-invalid={Boolean(errors.title)}
              />
              {errors.title && <span className="plad-error-text">{errors.title}</span>}
            </label>
            <label className="plad-field">
              <span>Target Date (optional, YYYY-MM-DD)</span>
              <input
                type="text"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                placeholder="2026-12-31"
                aria-invalid={Boolean(errors.targetDate)}
              />
              {errors.targetDate && <span className="plad-error-text">{errors.targetDate}</span>}
            </label>
          </div>

          <label className="plad-field">
            <span>Neutral Notes (never add card IDs, phone, or borrowing history)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Desk confirmed afternoon timing; follow up next week."
            />
          </label>

          {privacyHits.length > 0 && (
            <div className="plad-alert plad-alert--warning" role="alert">
              <ShieldAlert size={16} aria-hidden="true" />
              Privacy shield detected: {privacyHits.join(', ')}. Sensitive values are redacted before saving.
            </div>
          )}

          {successMsg && (
            <div className="plad-alert plad-alert--success" role="status" aria-live="polite">
              <CheckCircle2 size={16} aria-hidden="true" /> {successMsg}
            </div>
          )}

          <button type="submit" className="plad-btn plad-btn--primary">
            Save Follow-Up Step
          </button>
        </form>

        {followUps.length === 0 ? (
          <p className="plad-muted plad-mt">No saved follow-up steps yet.</p>
        ) : (
          <ul className="plad-plain-list plad-mt">
            {followUps.map((entry) => (
              <li key={entry.id} className="plad-list-card">
                <div className="plad-list-card__top">
                  <strong>{entry.title}</strong>
                  <button
                    type="button"
                    className="plad-btn plad-btn--ghost"
                    aria-label={`Delete follow-up ${entry.title}`}
                    onClick={() => onDeleteFollowUp(entry.id)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
                <div className="plad-small plad-muted">
                  Workflow: {entry.intent.replace(/_/g, ' ')} {entry.targetDate ? `• Target: ${entry.targetDate}` : ''}
                </div>
                {entry.notes && <p className="plad-small">{entry.notes}</p>}
                <label className="plad-inline-field">
                  <span>Status</span>
                  <select
                    value={entry.status}
                    onChange={(e) => onUpdateFollowUpStatus(entry.id, e.target.value)}
                  >
                    {FOLLOW_UP_STATUSES.map((st) => (
                      <option key={st} value={st}>{FOLLOW_UP_STATUS_LABELS[st]}</option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function CorrectionReportPanel({
  records,
  defaultLibraryId,
  corrections,
  onSubmitCorrection,
}) {
  const [libraryId, setLibraryId] = useState(defaultLibraryId || records[0]?.id || 'general-catalog');
  const [issueType, setIssueType] = useState('incorrect_fee');
  const [summary, setSummary] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [observedDate, setObservedDate] = useState('');
  const [errors, setErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  const privacyHits = detectPrivacyWarnings(summary);
  const hasReadingHistory = containsReadingHistoryReference(summary);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSuccessMsg('');
    const result = validateCorrectionSubmission({
      libraryId,
      issueType,
      summary,
      evidenceUrl,
      observedDate,
    });
    const nextErrors = { ...result.errors };
    if (hasReadingHistory) {
      nextErrors.summary = 'Do not include borrowing history, borrowed book titles, or reading preferences.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    const matched = records.find((r) => r.id === libraryId);
    onSubmitCorrection({
      libraryId,
      libraryName: matched?.name || 'General Directory Catalog',
      issueType,
      summary,
      evidenceUrl,
      observedDate,
    });
    setSummary('');
    setEvidenceUrl('');
    setObservedDate('');
    setSuccessMsg('Correction queued locally for Administrator Maintenance review (no data sent to external servers).');
  };

  return (
    <section aria-labelledby="plad-correction-heading" className="plad-stack">
      <div>
        <h2 id="plad-correction-heading">Submit a Correction or Data Issue</h2>
        <p className="plad-muted">
          Flag outdated fees, broken links, missing disability-access details, or conflicting circulars. Submissions enter the local Administrator review queue.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="plad-card plad-form">
        <div className="plad-filter-grid">
          <label className="plad-field">
            <span>Affected Facility *</span>
            <select
              value={libraryId}
              onChange={(e) => setLibraryId(e.target.value)}
              aria-invalid={Boolean(errors.libraryId)}
            >
              {records.map((rec) => (
                <option key={rec.id} value={rec.id}>{rec.name}</option>
              ))}
              <option value="general-catalog">General Directory / Other Public Library</option>
            </select>
            {errors.libraryId && <span className="plad-error-text">{errors.libraryId}</span>}
          </label>

          <label className="plad-field">
            <span>Issue Category *</span>
            <select
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
              aria-invalid={Boolean(errors.issueType)}
            >
              {CORRECTION_TYPES.map((type) => (
                <option key={type} value={type}>{CORRECTION_TYPE_LABELS[type]}</option>
              ))}
            </select>
            {errors.issueType && <span className="plad-error-text">{errors.issueType}</span>}
          </label>
        </div>

        <label className="plad-field">
          <span>Factual Correction Summary * (10–600 chars)</span>
          <textarea
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what changed and what the official notice says. Do NOT include phone numbers, Aadhaar, library card IDs, or borrowing history."
            aria-invalid={Boolean(errors.summary)}
          />
          {errors.summary && <span className="plad-error-text">{errors.summary}</span>}
        </label>

        {privacyHits.length > 0 && (
          <div className="plad-alert plad-alert--warning" role="alert">
            <ShieldAlert size={16} aria-hidden="true" />
            Privacy warning: detected {privacyHits.join(', ')}. Personal data is automatically redacted on save; borrowing history is blocked.
          </div>
        )}

        <div className="plad-filter-grid">
          <label className="plad-field">
            <span>Official Evidence URL (optional, HTTPS only)</span>
            <input
              type="url"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              placeholder="https://example.gov.in/circular"
              aria-invalid={Boolean(errors.evidenceUrl)}
            />
            {errors.evidenceUrl && <span className="plad-error-text">{errors.evidenceUrl}</span>}
          </label>

          <label className="plad-field">
            <span>Date Observed (optional, YYYY-MM-DD)</span>
            <input
              type="text"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
              placeholder="2026-12-29"
              aria-invalid={Boolean(errors.observedDate)}
            />
            {errors.observedDate && <span className="plad-error-text">{errors.observedDate}</span>}
          </label>
        </div>

        {errors.form && <p className="plad-error-text" role="alert">{errors.form}</p>}

        {successMsg && (
          <div className="plad-alert plad-alert--success" role="status" aria-live="polite">
            <CheckCircle2 size={16} aria-hidden="true" /> {successMsg}
          </div>
        )}

        <button type="submit" className="plad-btn plad-btn--primary">
          Submit Correction to Review Queue
        </button>
      </form>

      <div className="plad-card">
        <h3>Submitted Corrections ({corrections.length})</h3>
        {corrections.length === 0 ? (
          <p className="plad-muted">No correction reports submitted in this browser yet.</p>
        ) : (
          <ul className="plad-plain-list">
            {corrections.map((c) => (
              <li key={c.id} className="plad-list-card">
                <div className="plad-list-card__top">
                  <strong>{c.libraryName}</strong>
                  <span className={`plad-badge plad-badge--${c.status === 'approved' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}`}>
                    {c.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="plad-small plad-muted">
                  {CORRECTION_TYPE_LABELS[c.issueType] || c.issueType} • Submitted {c.submittedAt}
                </p>
                <p className="plad-small">{c.summary}</p>
                {c.evidenceUrl && <SafeExternalLink url={c.evidenceUrl} label="Evidence Link" />}
                {c.reviewerNote && (
                  <p className="plad-small plad-muted"><strong>Reviewer note:</strong> {c.reviewerNote}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function SourcesAndGlossaryPanel({ records, referenceDate }) {
  const rows = buildSourceAuditRows(records, referenceDate);

  return (
    <section aria-labelledby="plad-sources-heading" className="plad-stack">
      <div>
        <h2 id="plad-sources-heading">Official Sources, Ownership & Freshness Audit</h2>
        <p className="plad-muted">
          Every facility rule and statutory reference is audited against reference date <strong>{referenceDate}</strong>. Records older than 180 days are flagged stale.
        </p>
      </div>

      <div className="plad-table-wrap">
        <table className="plad-table">
          <thead>
            <tr>
              <th scope="col">Source / Facility</th>
              <th scope="col">Jurisdiction & Owner</th>
              <th scope="col">Data Kind</th>
              <th scope="col">Last Verified</th>
              <th scope="col">Status</th>
              <th scope="col">Official Link</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong>{row.title}</strong>
                  <div className="plad-small plad-muted">{row.authority}</div>
                </td>
                <td>
                  {row.jurisdiction}
                  <div className="plad-small plad-muted">Owner: {row.ownerRole}</div>
                </td>
                <td>
                  <span className={`plad-badge plad-badge--${row.dataKind === 'illustrative_edge_case' ? 'warning' : 'neutral'}`}>
                    {row.dataKind === 'illustrative_edge_case' ? 'Illustrative Edge Case' : 'Official Reference'}
                  </span>
                </td>
                <td>{row.lastVerifiedDate || 'MISSING'}</td>
                <td><FreshnessBadge freshness={row.freshness} /></td>
                <td><SafeExternalLink url={row.url} label="Source" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="plad-card">
        <h3>Plain-Language Glossary</h3>
        <dl className="plad-glossary">
          {GLOSSARY_ITEMS.map((item) => (
            <div key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
