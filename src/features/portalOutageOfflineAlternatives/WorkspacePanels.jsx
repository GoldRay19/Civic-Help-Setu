/**
 * @file WorkspacePanels.jsx
 * @description Accessible, responsive UI panels for the Government Service Portal
 * Outage & Offline Application Alternatives workflow (#7308).
 */

import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileWarning,
  Info,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CHANNEL_TYPES,
  CHANNEL_TYPE_LABELS,
  CORRECTION_ISSUE_TYPES,
  DEFAULT_REFERENCE_DATE,
  FOLLOW_UP_STAGES,
  JURISDICTION_LABELS,
  JURISDICTION_LEVELS,
  SERVICE_CATEGORIES,
  VERIFICATION_STATES,
} from './schema.js';
import {
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_LADDER,
  OUTAGE_SCENARIO_OPTIONS,
  SERVICE_CATEGORY_OPTIONS,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildCorrectionDraft,
  detectDuplicateRecords,
  evaluateRecordStatus,
} from './engine.js';
import { PRIVACY_WARNING, safeOfficialUrl } from './privacy.js';
import { PLAIN_LANGUAGE_GLOSSARY } from './translations.js';
import { validateDirectoryRecord } from './schema.js';

const STATUS_META = {
  verified: { label: 'Verified', cls: 'pooa-badge--success', Icon: ShieldCheck },
  expiring_soon: { label: 'Expiring Soon', cls: 'pooa-badge--warning', Icon: Clock },
  expired: { label: 'Expired', cls: 'pooa-badge--danger', Icon: XCircle },
  stale: { label: 'Stale', cls: 'pooa-badge--warning', Icon: Clock },
  conflicting: { label: 'Conflicting', cls: 'pooa-badge--danger', Icon: ShieldAlert },
  unavailable: { label: 'Source Unavailable', cls: 'pooa-badge--warning', Icon: FileWarning },
  missing: { label: 'Missing Dates/Source', cls: 'pooa-badge--danger', Icon: AlertTriangle },
  incomplete: { label: 'Incomplete', cls: 'pooa-badge--warning', Icon: AlertTriangle },
  superseded: { label: 'Superseded', cls: 'pooa-badge--neutral', Icon: Info },
  unverified: { label: 'Unverified', cls: 'pooa-badge--neutral', Icon: Info },
};

const FOLLOW_UP_LABELS = {
  prepared_offline: 'Prepared offline checklist',
  submitted_at_counter: 'Submitted at counter / centre',
  acknowledgement_received: 'Acknowledgement slip received',
  pending_authority_review: 'Pending authority review',
  portal_rechecked: 'Rechecked official portal',
  escalated_grievance: 'Escalated via grievance / RTI',
  completed_externally: 'Completed externally',
};

const ISSUE_TYPE_LABELS = {
  expired_entry: 'Expired entry needs re-verification',
  broken_official_link: 'Broken or redirected official link',
  wrong_jurisdiction: 'Wrong jurisdiction or state routing',
  conflicting_procedure: 'Conflicting instructions across entries',
  missing_channel_detail: 'Missing counter, helpline, or postal rule',
  accessibility_or_clarity: 'Accessibility or plain-language clarity issue',
};

export function StatusBadge({ status }) {
  const info = STATUS_META[status] || STATUS_META.unverified;
  const Icon = info.Icon;
  return (
    <span className={`pooa-badge ${info.cls}`}>
      <Icon size={13} aria-hidden="true" />
      {info.label}
    </span>
  );
}

function AttributedRuleRow({ label, detail }) {
  if (!detail) return null;
  const safeSrc = safeOfficialUrl(detail.sourceUrl || '');
  return (
    <div className="pooa-rule-row">
      <div className="pooa-rule-row__label">{label}</div>
      <div className="pooa-rule-row__body">
        <p style={{ margin: 0 }}>{detail.text || 'Not verified — confirm with issuing authority.'}</p>
        <div className="pooa-rule-row__meta">
          <span>Jurisdiction: {detail.jurisdictionLabel || 'Missing'}</span>
          <span>Verified: {detail.lastVerifiedDate || 'Missing'}</span>
          <span>Expires: {detail.expiryDate || 'Missing'}</span>
          {safeSrc ? (
            <a href={safeSrc} target="_blank" rel="noopener noreferrer">
              Official source <ExternalLink size={11} aria-hidden="true" />
              <span className="sr-only"> (opens in new tab)</span>
            </a>
          ) : (
            <span className="pooa-missing-tag">Source link missing/unverified</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function DirectoryEntryCard({ record, meta, reasons = [] }) {
  const safeSrc = safeOfficialUrl(record.sourceUrl || '');
  const safePortal = safeOfficialUrl(record.officialPortalUrl || '');
  return (
    <article className="pooa-card" aria-labelledby={`pooa-card-${record.id}`}>
      <header className="pooa-card__header">
        <div className="pooa-card__badges">
          <span className="pooa-badge pooa-badge--jurisdiction">
            {JURISDICTION_LABELS[record.jurisdictionLevel] || record.jurisdictionLevel}: {record.jurisdictionLabel}
          </span>
          <span className="pooa-badge pooa-badge--neutral">
            {CHANNEL_TYPE_LABELS[record.channelType] || record.channelType}
          </span>
          <StatusBadge status={meta.effectiveStatus} />
          <span className="pooa-badge pooa-badge--neutral">
            {record.dataKind === 'illustrative_edge_case' ? 'Illustrative Edge Case' : `v${record.version || 1}`}
          </span>
        </div>
        <h3 id={`pooa-card-${record.id}`} className="pooa-card__title">
          {record.serviceName}
        </h3>
        <p className="pooa-card__subtitle">{record.title}</p>
      </header>

      {meta.needsReview && (
        <div className="pooa-callout pooa-callout--warning" role="note">
          <AlertTriangle size={16} aria-hidden="true" />
          <div>
            <strong>Verification alert ({meta.flags.join(', ')}):</strong>{' '}
            {meta.effectiveStatus === 'expired'
              ? `Expired on ${record.expiryDate}. Do not rely on this entry without re-checking the official authority.`
              : meta.effectiveStatus === 'expiring_soon'
                ? `Expires in ${meta.daysUntilExpiry} day(s) (${record.expiryDate}). Re-check the official source before visiting.`
                : meta.effectiveStatus === 'conflicting'
                  ? 'Active entries disagree for this portal and jurisdiction. Verify directly with the issuing office.'
                  : meta.effectiveStatus === 'unavailable'
                    ? 'Official source could not be confirmed when last checked. This does NOT mean the portal is currently down.'
                    : meta.effectiveStatus === 'missing' || meta.effectiveStatus === 'incomplete'
                      ? 'Required provenance metadata (source URL, last-verified date, or expiry date) is missing.'
                      : 'Re-verification is needed before relying on this guidance.'}
          </div>
        </div>
      )}

      {reasons.length > 0 && (
        <ul className="pooa-reasons" aria-label="Why this pathway matched">
          {reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}

      <p className="pooa-plain">{record.plainExplanation}</p>

      <dl className="pooa-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{record.authorityName}</dd>
        </div>
        <div>
          <dt>Last-verified date</dt>
          <dd>{record.lastVerifiedDate || 'Missing'}</dd>
        </div>
        <div>
          <dt>Expiry date</dt>
          <dd>
            {record.expiryDate || 'Missing'}
            {meta.daysUntilExpiry !== null && meta.effectiveStatus !== 'superseded' && (
              <span className="pooa-subtle">
                {' '}
                ({meta.daysUntilExpiry < 0 ? `${Math.abs(meta.daysUntilExpiry)}d past expiry` : `${meta.daysUntilExpiry}d left`})
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Official portal / source</dt>
          <dd>
            {safeSrc && record.sourceReachable !== false ? (
              <a href={safeSrc} target="_blank" rel="noopener noreferrer">
                {record.officialSourceName || 'Open official source'} <ExternalLink size={12} aria-hidden="true" />
              </a>
            ) : (
              <span className="pooa-missing-tag">
                {record.sourceReachable === false ? 'Unconfirmed on last check' : 'Missing official link'}
              </span>
            )}
            {safePortal && safePortal !== safeSrc && (
              <>
                {' · '}
                <a href={safePortal} target="_blank" rel="noopener noreferrer">
                  Portal <ExternalLink size={11} aria-hidden="true" />
                </a>
              </>
            )}
          </dd>
        </div>
      </dl>

      <div className="pooa-rules-box" aria-label="Source-attributed rules and details">
        <AttributedRuleRow label="Eligibility" detail={record.eligibilityRule} />
        <AttributedRuleRow label="Fee" detail={record.feeDetail} />
        <AttributedRuleRow label="Deadline" detail={record.deadlineDetail} />
        <AttributedRuleRow label="Authority" detail={record.authorityDetail} />
      </div>

      {record.submissionProcedure?.length > 0 && (
        <div>
          <strong className="pooa-mini-heading">Alternate submission steps</strong>
          <ol className="pooa-step-list">
            {record.submissionProcedure.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {record.followUpSteps?.length > 0 && (
        <div>
          <strong className="pooa-mini-heading">Follow-up steps</strong>
          <ul className="pooa-step-list">
            {record.followUpSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </div>
      )}

      <details className="pooa-details">
        <summary>Version history, amendment note &amp; plain-language terms (v{record.version || 1})</summary>
        <p style={{ margin: '0.4rem 0' }}>
          <strong>Amendment note:</strong> {record.amendmentReason || 'Initial entry'}
        </p>
        {record.supersededById && (
          <p style={{ margin: '0.4rem 0' }}>
            <strong>Superseded by:</strong> <code>{record.supersededById}</code>
          </p>
        )}
        {record.versionHistory?.length > 0 && (
          <ul style={{ margin: '0.35rem 0', paddingLeft: '1.1rem' }}>
            {record.versionHistory.map((vh) => (
              <li key={`${record.id}-v${vh.version}`}>
                v{vh.version} ({vh.recordedAt}): {vh.summary}
              </li>
            ))}
          </ul>
        )}
        {record.terminologyNotes?.length > 0 && (
          <p style={{ margin: '0.35rem 0 0' }}>
            <strong>Terms:</strong> {record.terminologyNotes.join(' · ')}
          </p>
        )}
      </details>
    </article>
  );
}

export function RouteFinderPanel({
  routingInput,
  onChangeInput,
  onSubmitRoute,
  routingResult,
  routingErrors,
}) {
  return (
    <div className="pooa-stack">
      <form className="pooa-surface" onSubmit={onSubmitRoute} noValidate>
        <h2 className="pooa-section-title">Jurisdiction-aware offline alternative finder</h2>
        <p className="pooa-subtle">
          Select the government service, jurisdiction, and issue you are experiencing. No sensitive personal data is collected.
        </p>

        {routingErrors.length > 0 && (
          <div className="pooa-callout pooa-callout--danger" role="alert" id="pooa-routing-errors">
            <XCircle size={16} aria-hidden="true" />
            <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
              {routingErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="pooa-form-grid">
          <div className="pooa-field">
            <label htmlFor="pooa-route-category">Service category</label>
            <select
              id="pooa-route-category"
              value={routingInput.serviceCategory}
              onChange={(e) => onChangeInput({ ...routingInput, serviceCategory: e.target.value })}
            >
              {SERVICE_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="pooa-field">
            <label htmlFor="pooa-route-jurisdiction">Jurisdiction level</label>
            <select
              id="pooa-route-jurisdiction"
              value={routingInput.jurisdictionLevel}
              onChange={(e) => onChangeInput({ ...routingInput, jurisdictionLevel: e.target.value })}
            >
              <option value="unsure">Not sure — help me verify</option>
              {JURISDICTION_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>{JURISDICTION_LABELS[lvl]}</option>
              ))}
            </select>
          </div>

          <div className="pooa-field">
            <label htmlFor="pooa-route-state">State / Union Territory</label>
            <select
              id="pooa-route-state"
              value={routingInput.stateCode}
              onChange={(e) => onChangeInput({ ...routingInput, stateCode: e.target.value })}
            >
              {STATE_PROFILES.map((sp) => (
                <option key={sp.code} value={sp.code}>{sp.label}</option>
              ))}
            </select>
          </div>

          <div className="pooa-field">
            <label htmlFor="pooa-route-scenario">Access / outage situation</label>
            <select
              id="pooa-route-scenario"
              value={routingInput.outageScenario}
              onChange={(e) => onChangeInput({ ...routingInput, outageScenario: e.target.value })}
            >
              {OUTAGE_SCENARIO_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="pooa-checkbox-row">
          <label>
            <input
              type="checkbox"
              checked={Boolean(routingInput.hasUpcomingDeadline)}
              onChange={(e) => onChangeInput({ ...routingInput, hasUpcomingDeadline: e.target.checked })}
            />
            I have a close or statutory deadline
          </label>
          <label>
            <input
              type="checkbox"
              checked={Boolean(routingInput.needsAssistedAccess)}
              onChange={(e) => onChangeInput({ ...routingInput, needsAssistedAccess: e.target.checked })}
            />
            I need assisted / in-person access support
          </label>
        </div>

        <div className="pooa-actions">
          <button type="submit" className="pooa-btn pooa-btn--primary">
            Find official alternatives
          </button>
        </div>
      </form>

      {routingResult && routingResult.ok && (
        <div className="pooa-stack" role="region" aria-label="Matched offline alternatives">
          <div className="pooa-callout pooa-callout--success" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            <div>
              <strong>{routingResult.summaryText}</strong>
              {routingResult.stateProfile && (
                <div className="pooa-subtle" style={{ marginTop: '0.2rem' }}>
                  State reference: {routingResult.stateProfile.portalName} · Assisted network:{' '}
                  {routingResult.stateProfile.assistedCentreName} (
                  <a href={safeOfficialUrl(routingResult.stateProfile.portalUrl)} target="_blank" rel="noopener noreferrer">
                    official link <ExternalLink size={11} aria-hidden="true" />
                  </a>
                  )
                </div>
              )}
            </div>
          </div>

          {routingResult.caveats.map((caveat) => (
            <div key={caveat} className="pooa-callout pooa-callout--warning" role="note">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{caveat}</span>
            </div>
          ))}

          {routingResult.matches.length === 0 ? (
            <EmptyState
              title="No matching pathways in this scope"
              message="Try selecting a broader State/UT or browse the full Verified Directory tab."
            />
          ) : (
            <div className="pooa-grid">
              {routingResult.matches.map(({ record, meta, reasons }) => (
                <DirectoryEntryCard key={record.id} record={record} meta={meta} reasons={reasons} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function DirectoryPanel({
  items,
  metrics,
  filters,
  onChangeFilters,
  onResetFilters,
  onExportJson,
  onExportCsv,
}) {
  return (
    <div className="pooa-stack">
      <div className="pooa-metrics" role="region" aria-label="Directory freshness summary">
        <div className="pooa-metric"><strong>{metrics.active}</strong><span>Active entries</span></div>
        <div className="pooa-metric pooa-metric--ok"><strong>{metrics.verified}</strong><span>Verified</span></div>
        <div className="pooa-metric pooa-metric--warn"><strong>{metrics.expiringSoon}</strong><span>Expiring soon</span></div>
        <div className="pooa-metric pooa-metric--danger"><strong>{metrics.expired}</strong><span>Expired</span></div>
        <div className="pooa-metric pooa-metric--danger"><strong>{metrics.conflicting}</strong><span>Conflicting</span></div>
        <div className="pooa-metric pooa-metric--warn"><strong>{metrics.missingOrIncomplete + metrics.unavailable}</strong><span>Missing / unavailable</span></div>
      </div>

      <div className="pooa-surface" role="search" aria-label="Filter verified offline alternatives">
        <div className="pooa-form-grid">
          <div className="pooa-field">
            <label htmlFor="pooa-dir-search">Search portal, authority, or state</label>
            <input
              id="pooa-dir-search"
              type="search"
              value={filters.query}
              onChange={(e) => onChangeFilters({ ...filters, query: e.target.value })}
              placeholder="e.g., CSC, RTO, RTI, Tamil Nadu, MCD"
            />
          </div>
          <div className="pooa-field">
            <label htmlFor="pooa-dir-jurisdiction">Jurisdiction level</label>
            <select
              id="pooa-dir-jurisdiction"
              value={filters.jurisdictionLevel}
              onChange={(e) => onChangeFilters({ ...filters, jurisdictionLevel: e.target.value })}
            >
              <option value="all">All jurisdictions</option>
              {JURISDICTION_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>{JURISDICTION_LABELS[lvl]}</option>
              ))}
            </select>
          </div>
          <div className="pooa-field">
            <label htmlFor="pooa-dir-channel">Channel type</label>
            <select
              id="pooa-dir-channel"
              value={filters.channelType}
              onChange={(e) => onChangeFilters({ ...filters, channelType: e.target.value })}
            >
              <option value="all">All channel types</option>
              {CHANNEL_TYPES.map((ct) => (
                <option key={ct} value={ct}>{CHANNEL_TYPE_LABELS[ct]}</option>
              ))}
            </select>
          </div>
          <div className="pooa-field">
            <label htmlFor="pooa-dir-status">Verification / expiry status</label>
            <select
              id="pooa-dir-status"
              value={filters.status}
              onChange={(e) => onChangeFilters({ ...filters, status: e.target.value })}
            >
              <option value="all">All active &amp; flagged</option>
              {VERIFICATION_STATES.map((st) => (
                <option key={st} value={st}>{(STATUS_META[st] || {}).label || st}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="pooa-toolbar-footer">
          <label className="pooa-inline-check">
            <input
              type="checkbox"
              checked={filters.includeSuperseded}
              onChange={(e) => onChangeFilters({ ...filters, includeSuperseded: e.target.checked })}
            />
            Show superseded version history ({metrics.superseded})
          </label>
          <div className="pooa-actions">
            <button type="button" className="pooa-btn pooa-btn--secondary" onClick={onResetFilters}>
              <RotateCcw size={14} aria-hidden="true" /> Reset filters
            </button>
            <button type="button" className="pooa-btn pooa-btn--secondary" onClick={onExportJson}>
              <Download size={14} aria-hidden="true" /> Export JSON
            </button>
            <button type="button" className="pooa-btn pooa-btn--secondary" onClick={onExportCsv}>
              <Download size={14} aria-hidden="true" /> Export CSV
            </button>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No matching alternative channels found"
          message="Try clearing filters, changing jurisdiction, or showing superseded version history."
          actionLabel="Reset filters"
          onAction={onResetFilters}
        />
      ) : (
        <div className="pooa-grid">
          {items.map(({ record, meta }) => (
            <DirectoryEntryCard key={record.id} record={record} meta={meta} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ChecklistPanel({
  checkedDocIds,
  notes,
  noteInput,
  noteFeedback,
  onToggleDoc,
  onChangeNoteInput,
  onAddNote,
  onClearWorkspace,
}) {
  const requiredItems = DOCUMENT_CHECKLIST_ITEMS.filter((i) => i.required);
  const doneRequired = requiredItems.filter((i) => checkedDocIds.includes(i.id)).length;
  const pct = Math.round((checkedDocIds.length / DOCUMENT_CHECKLIST_ITEMS.length) * 100);

  return (
    <div className="pooa-stack">
      <div className="pooa-surface">
        <div className="pooa-row-between">
          <h2 className="pooa-section-title" style={{ margin: 0 }}>
            <ClipboardCheck size={19} aria-hidden="true" /> Document &amp; evidence checklist
          </h2>
          <button type="button" className="pooa-btn pooa-btn--secondary" onClick={onClearWorkspace}>
            <Trash2 size={14} aria-hidden="true" /> Clear local checklist
          </button>
        </div>
        <p className="pooa-subtle">
          Required items ready: <strong>{doneRequired} of {requiredItems.length}</strong> ({pct}% of all items checked). Saved locally in your browser only.
        </p>
        <div
          className="pooa-progress"
          role="progressbar"
          aria-label="Checklist completion"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="pooa-progress__fill" style={{ width: `${pct}%` }} />
        </div>

        <ul className="pooa-checklist">
          {DOCUMENT_CHECKLIST_ITEMS.map((item) => {
            const checked = checkedDocIds.includes(item.id);
            return (
              <li key={item.id}>
                <label>
                  <input type="checkbox" checked={checked} onChange={() => onToggleDoc(item.id)} />
                  <span>
                    <strong>{item.label}</strong>{' '}
                    <span className={`pooa-badge ${item.required ? 'pooa-badge--warning' : 'pooa-badge--neutral'}`}>
                      {item.required ? 'Required' : 'Optional'}
                    </span>
                    <span className="pooa-subtle" style={{ display: 'block' }}>{item.plainHint}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <form className="pooa-surface" onSubmit={onAddNote}>
        <h3 className="pooa-section-title">Personal attempt log (NOT official case status)</h3>
        <p className="pooa-subtle">{PRIVACY_WARNING}</p>
        <div className="pooa-field">
          <label htmlFor="pooa-note-input">Add a non-sensitive outage or counter-visit note</label>
          <textarea
            id="pooa-note-input"
            rows={3}
            value={noteInput}
            onChange={(e) => onChangeNoteInput(e.target.value)}
            placeholder="e.g., Portal timed out at 10:30 IST; planning to verify with District e-Seva desk tomorrow."
          />
        </div>
        <div className="pooa-actions">
          <button type="submit" className="pooa-btn pooa-btn--primary">Save local note</button>
        </div>
        {noteFeedback && (
          <p className="pooa-feedback" role="status" aria-live="polite">{noteFeedback}</p>
        )}

        {notes.length > 0 && (
          <ul className="pooa-note-list" aria-label="Saved personal notes">
            {notes.map((n) => (
              <li key={n.id} className="pooa-note-item">
                <div className="pooa-row-between">
                  <span className="pooa-badge pooa-badge--neutral">User-entered note — NOT official status</span>
                  <span className="pooa-subtle">{n.actionDate}</span>
                </div>
                <p style={{ margin: '0.35rem 0 0' }}>{n.text}</p>
              </li>
            ))}
          </ul>
        )}
      </form>
    </div>
  );
}

export function FollowUpPanel({
  followUps,
  followUpForm,
  followUpFeedback,
  onChangeFollowUpForm,
  onAddFollowUp,
}) {
  return (
    <div className="pooa-stack">
      <div className="pooa-surface">
        <h2 className="pooa-section-title">Clear follow-up &amp; escalation ladder</h2>
        <ol className="pooa-ladder">
          {ESCALATION_LADDER.map((step) => (
            <li key={step.step} className="pooa-ladder-item">
              <div>
                <strong>Step {step.step}: {step.level}</strong>
                <p style={{ margin: '0.2rem 0' }}>{step.whenToUse}</p>
                <p className="pooa-subtle" style={{ margin: 0 }}>{step.note}</p>
              </div>
              <a href={safeOfficialUrl(step.officialUrl)} target="_blank" rel="noopener noreferrer">
                Official portal <ExternalLink size={12} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ol>
      </div>

      <form className="pooa-surface" onSubmit={onAddFollowUp} noValidate>
        <h3 className="pooa-section-title">Log a local follow-up step</h3>
        <div className="pooa-form-grid">
          <div className="pooa-field">
            <label htmlFor="pooa-fup-service">Service or portal name</label>
            <input
              id="pooa-fup-service"
              type="text"
              value={followUpForm.serviceLabel}
              onChange={(e) => onChangeFollowUpForm({ ...followUpForm, serviceLabel: e.target.value })}
              placeholder="e.g., State Revenue Certificate Portal"
            />
          </div>
          <div className="pooa-field">
            <label htmlFor="pooa-fup-stage">Follow-up stage</label>
            <select
              id="pooa-fup-stage"
              value={followUpForm.stage}
              onChange={(e) => onChangeFollowUpForm({ ...followUpForm, stage: e.target.value })}
            >
              {FOLLOW_UP_STAGES.map((st) => (
                <option key={st} value={st}>{FOLLOW_UP_LABELS[st]}</option>
              ))}
            </select>
          </div>
          <div className="pooa-field">
            <label htmlFor="pooa-fup-date">Action date</label>
            <input
              id="pooa-fup-date"
              type="date"
              value={followUpForm.actionDate}
              onChange={(e) => onChangeFollowUpForm({ ...followUpForm, actionDate: e.target.value })}
            />
          </div>
          <div className="pooa-field">
            <label htmlFor="pooa-fup-next">Next check date (optional)</label>
            <input
              id="pooa-fup-next"
              type="date"
              value={followUpForm.nextReviewDate}
              onChange={(e) => onChangeFollowUpForm({ ...followUpForm, nextReviewDate: e.target.value })}
            />
          </div>
        </div>
        <div className="pooa-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="pooa-fup-summary">Brief non-sensitive summary</label>
          <input
            id="pooa-fup-summary"
            type="text"
            value={followUpForm.summary}
            onChange={(e) => onChangeFollowUpForm({ ...followUpForm, summary: e.target.value })}
            placeholder="e.g., Visited authorized counter and kept dated receipt offline."
          />
        </div>
        <label className="pooa-inline-check" style={{ marginTop: '0.6rem' }}>
          <input
            type="checkbox"
            checked={Boolean(followUpForm.hasAcknowledgementSlip)}
            onChange={(e) => onChangeFollowUpForm({ ...followUpForm, hasAcknowledgementSlip: e.target.checked })}
          />
          I received a date-stamped acknowledgement slip (stored offline)
        </label>
        <div className="pooa-actions">
          <button type="submit" className="pooa-btn pooa-btn--primary">Add follow-up record</button>
        </div>
        {followUpFeedback && <p className="pooa-feedback" role="status">{followUpFeedback}</p>}

        {followUps.length > 0 && (
          <ul className="pooa-note-list" aria-label="Local follow-up entries">
            {followUps.map((f) => (
              <li key={f.id} className="pooa-note-item">
                <div className="pooa-row-between">
                  <strong>{f.serviceLabel}</strong>
                  <span className="pooa-badge pooa-badge--neutral">{FOLLOW_UP_LABELS[f.stage] || f.stage}</span>
                </div>
                <div className="pooa-subtle">
                  Date: {f.actionDate}{f.nextReviewDate ? ` · Next check: ${f.nextReviewDate}` : ''}
                  {f.hasAcknowledgementSlip ? ' · Receipt saved offline' : ''}
                </div>
                {f.summary && <p style={{ margin: '0.25rem 0 0' }}>{f.summary}</p>}
              </li>
            ))}
          </ul>
        )}
      </form>
    </div>
  );
}

const EMPTY_ADMIN_FORM = {
  serviceName: '',
  title: '',
  serviceCategory: 'certificates_revenue',
  channelType: 'offline_counter',
  jurisdictionLevel: 'state',
  jurisdictionLabel: '',
  stateCode: 'ALL',
  authorityName: '',
  sourceUrl: '',
  officialSourceName: '',
  lastVerifiedDate: DEFAULT_REFERENCE_DATE,
  expiryDate: '',
  ttlDays: '90',
  dataStatus: 'verified',
  plainExplanation: '',
  amendmentReason: '',
};

export function AdminMaintenancePanel({
  canAdmin,
  records,
  auditLog,
  referenceDate,
  onPublishEntry,
  onAmendEntry,
}) {
  const [form, setForm] = useState(EMPTY_ADMIN_FORM);
  const [checkResult, setCheckResult] = useState(null);
  const [dupes, setDupes] = useState([]);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Quick re-verify/expire amendment
  const [amendTarget, setAmendTarget] = useState('');
  const [amendExpiry, setAmendExpiry] = useState('');
  const [amendReason, setAmendReason] = useState('');

  // Citizen/contributor gap report builder
  const [reportForm, setReportForm] = useState({
    issueType: 'expired_entry',
    recordId: '',
    suggestedSourceUrl: '',
    description: '',
  });
  const [reportOutput, setReportOutput] = useState('');
  const [reportError, setReportError] = useState('');

  const flaggedEntries = records
    .map((r) => ({ record: r, meta: evaluateRecordStatus(r, records, referenceDate) }))
    .filter(({ meta }) => meta.needsReview);

  const handleValidate = () => {
    setErrorMsg('');
    setMessage('');
    const candidate = { ...form, ttlDays: Number(form.ttlDays) || 90 };
    const val = validateDirectoryRecord(candidate);
    const foundDupes = detectDuplicateRecords(candidate, records);
    setCheckResult(val);
    setDupes(foundDupes);
  };

  const handlePublish = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setMessage('');
    try {
      const result = onPublishEntry({ ...form, ttlDays: Number(form.ttlDays) || 90 });
      setMessage(`Published "${result.record.id}" (audit: ${result.auditEntry.auditId}).`);
      setForm(EMPTY_ADMIN_FORM);
      setCheckResult(null);
      setDupes([]);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleAmend = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setMessage('');
    try {
      const result = onAmendEntry(amendTarget, {
        lastVerifiedDate: referenceDate,
        expiryDate: amendExpiry,
        dataStatus: 'verified',
        sourceReachable: true,
      }, amendReason);
      setMessage(`Amended "${amendTarget}" -> new version "${result.record.id}" (previous preserved as superseded).`);
      setAmendTarget('');
      setAmendExpiry('');
      setAmendReason('');
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleGenerateReport = (e) => {
    e.preventDefault();
    setReportError('');
    const draft = buildCorrectionDraft(reportForm, referenceDate);
    if (!draft.ok) {
      setReportError(draft.errors.join(' '));
      setReportOutput('');
      return;
    }
    setReportOutput(draft.markdown);
  };

  return (
    <div className="pooa-stack">
      <div className="pooa-surface">
        <h2 className="pooa-section-title">Entries requiring maintainer attention ({flaggedEntries.length})</h2>
        {flaggedEntries.length === 0 ? (
          <p className="pooa-subtle">All active entries are currently within their verification and expiry windows.</p>
        ) : (
          <div className="pooa-table-wrap">
            <table className="pooa-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Service &amp; Jurisdiction</th>
                  <th scope="col">Status</th>
                  <th scope="col">Verified</th>
                  <th scope="col">Expiry</th>
                </tr>
              </thead>
              <tbody>
                {flaggedEntries.map(({ record, meta }) => (
                  <tr key={record.id}>
                    <td><code>{record.id}</code></td>
                    <td>{record.serviceName} ({record.jurisdictionLabel})</td>
                    <td><StatusBadge status={meta.effectiveStatus} /></td>
                    <td>{record.lastVerifiedDate || 'Missing'}</td>
                    <td>{record.expiryDate || 'Missing'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!canAdmin ? (
        <div className="pooa-callout pooa-callout--warning" role="note">
          <ShieldAlert size={16} aria-hidden="true" />
          <div>
            <strong>Administrator role required to publish or amend directory records.</strong>{' '}
            Public visitors stay in read-only mode. Use the sanitized correction-report builder below to flag expired, missing, or conflicting entries.
          </div>
        </div>
      ) : (
        <>
          <form className="pooa-surface" onSubmit={handlePublish} noValidate>
            <h3 className="pooa-section-title">Publish new verified offline alternative</h3>
            <p className="pooa-subtle">
              Requires an official HTTPS government source URL (<code>.gov.in</code> / <code>.nic.in</code>), jurisdiction label, last-verified date, and expiry date.
            </p>
            <div className="pooa-form-grid">
              <div className="pooa-field">
                <label htmlFor="pooa-adm-service">Service name</label>
                <input id="pooa-adm-service" type="text" value={form.serviceName} onChange={(e) => setForm({ ...form, serviceName: e.target.value })} />
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-title">Entry title</label>
                <input id="pooa-adm-title" type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-cat">Service category</label>
                <select id="pooa-adm-cat" value={form.serviceCategory} onChange={(e) => setForm({ ...form, serviceCategory: e.target.value })}>
                  {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-ch">Channel type</label>
                <select id="pooa-adm-ch" value={form.channelType} onChange={(e) => setForm({ ...form, channelType: e.target.value })}>
                  {CHANNEL_TYPES.map((c) => <option key={c} value={c}>{CHANNEL_TYPE_LABELS[c]}</option>)}
                </select>
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-jlevel">Jurisdiction level</label>
                <select id="pooa-adm-jlevel" value={form.jurisdictionLevel} onChange={(e) => setForm({ ...form, jurisdictionLevel: e.target.value })}>
                  {JURISDICTION_LEVELS.map((l) => <option key={l} value={l}>{JURISDICTION_LABELS[l]}</option>)}
                </select>
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-jlabel">Jurisdiction label</label>
                <input id="pooa-adm-jlabel" type="text" value={form.jurisdictionLabel} onChange={(e) => setForm({ ...form, jurisdictionLabel: e.target.value })} placeholder="e.g., Kerala (State Revenue)" />
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-auth">Issuing authority</label>
                <input id="pooa-adm-auth" type="text" value={form.authorityName} onChange={(e) => setForm({ ...form, authorityName: e.target.value })} />
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-url">Official source URL (HTTPS)</label>
                <input id="pooa-adm-url" type="url" value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} placeholder="https://example.gov.in/" />
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-ver">Last-verified date</label>
                <input id="pooa-adm-ver" type="date" value={form.lastVerifiedDate} onChange={(e) => setForm({ ...form, lastVerifiedDate: e.target.value })} />
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-exp">Expiry date</label>
                <input id="pooa-adm-exp" type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-status">Status</label>
                <select id="pooa-adm-status" value={form.dataStatus} onChange={(e) => setForm({ ...form, dataStatus: e.target.value })}>
                  <option value="verified">Verified</option>
                  <option value="unverified">Unverified (draft)</option>
                  <option value="unavailable">Source unavailable</option>
                </select>
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-adm-reason">Source verification note</label>
                <input id="pooa-adm-reason" type="text" value={form.amendmentReason} onChange={(e) => setForm({ ...form, amendmentReason: e.target.value })} placeholder="e.g., Confirmed on official circular" />
              </div>
            </div>
            <div className="pooa-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor="pooa-adm-plain">Plain-language explanation</label>
              <textarea id="pooa-adm-plain" rows={2} value={form.plainExplanation} onChange={(e) => setForm({ ...form, plainExplanation: e.target.value })} />
            </div>

            <div className="pooa-actions">
              <button type="button" className="pooa-btn pooa-btn--secondary" onClick={handleValidate}>
                Validate &amp; check duplicates
              </button>
              <button type="submit" className="pooa-btn pooa-btn--primary">
                Publish record
              </button>
            </div>

            {checkResult && (
              <div className={`pooa-callout ${checkResult.isValid ? 'pooa-callout--success' : 'pooa-callout--danger'}`} role="status">
                <div>
                  <strong>{checkResult.isValid ? 'Validation passed.' : 'Validation errors found.'}</strong>
                  {checkResult.errors.length > 0 && (
                    <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem' }}>
                      {checkResult.errors.map((err) => <li key={err}>{err}</li>)}
                    </ul>
                  )}
                  {dupes.length > 0 && (
                    <p style={{ margin: '0.35rem 0 0' }}>
                      Potential duplicate(s): {dupes.map((d) => d.existingId).join(', ')}
                    </p>
                  )}
                </div>
              </div>
            )}
            {message && <div className="pooa-callout pooa-callout--success" role="status">{message}</div>}
            {errorMsg && <div className="pooa-callout pooa-callout--danger" role="alert">{errorMsg}</div>}
          </form>

          <form className="pooa-surface" onSubmit={handleAmend} noValidate>
            <h3 className="pooa-section-title">Re-verify &amp; amend existing record (preserves version history)</h3>
            <div className="pooa-form-grid">
              <div className="pooa-field">
                <label htmlFor="pooa-amend-id">Record to amend</label>
                <select id="pooa-amend-id" value={amendTarget} onChange={(e) => setAmendTarget(e.target.value)}>
                  <option value="">Select record…</option>
                  {records.filter((r) => r.dataStatus !== 'superseded').map((r) => (
                    <option key={r.id} value={r.id}>{r.id} — {r.serviceName}</option>
                  ))}
                </select>
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-amend-exp">New expiry date</label>
                <input id="pooa-amend-exp" type="date" value={amendExpiry} onChange={(e) => setAmendExpiry(e.target.value)} />
              </div>
              <div className="pooa-field">
                <label htmlFor="pooa-amend-reason">Amendment reason</label>
                <input id="pooa-amend-reason" type="text" value={amendReason} onChange={(e) => setAmendReason(e.target.value)} placeholder="e.g., Re-verified official link" />
              </div>
            </div>
            <div className="pooa-actions">
              <button type="submit" className="pooa-btn pooa-btn--primary">Amend &amp; supersede previous</button>
            </div>
          </form>

          <div className="pooa-surface">
            <h3 className="pooa-section-title">Sanitized audit log ({auditLog.length})</h3>
            {auditLog.length === 0 ? (
              <p className="pooa-subtle">No maintenance actions recorded in this browser session yet.</p>
            ) : (
              <ul className="pooa-note-list">
                {auditLog.map((a) => (
                  <li key={a.auditId} className="pooa-note-item">
                    <strong>{a.action}</strong> on <code>{a.recordId}</code> by {a.actor} ({a.dataStatus}) — {a.note}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <form className="pooa-surface" onSubmit={handleGenerateReport} noValidate>
        <h3 className="pooa-section-title">Suggest a source or expiry correction (sanitized draft)</h3>
        <p className="pooa-subtle">Generates a privacy-safe markdown note to report outdated, missing, or conflicting entries. Nothing is sent automatically.</p>
        <div className="pooa-form-grid">
          <div className="pooa-field">
            <label htmlFor="pooa-rep-type">Issue type</label>
            <select id="pooa-rep-type" value={reportForm.issueType} onChange={(e) => setReportForm({ ...reportForm, issueType: e.target.value })}>
              {CORRECTION_ISSUE_TYPES.map((t) => <option key={t} value={t}>{ISSUE_TYPE_LABELS[t]}</option>)}
            </select>
          </div>
          <div className="pooa-field">
            <label htmlFor="pooa-rep-id">Record ID (optional)</label>
            <input id="pooa-rep-id" type="text" value={reportForm.recordId} onChange={(e) => setReportForm({ ...reportForm, recordId: e.target.value })} placeholder="e.g., alt-edge-mh-expired" />
          </div>
          <div className="pooa-field">
            <label htmlFor="pooa-rep-url">Suggested official URL (optional)</label>
            <input id="pooa-rep-url" type="url" value={reportForm.suggestedSourceUrl} onChange={(e) => setReportForm({ ...reportForm, suggestedSourceUrl: e.target.value })} placeholder="https://example.gov.in/" />
          </div>
        </div>
        <div className="pooa-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="pooa-rep-desc">Description (do not include personal data)</label>
          <textarea id="pooa-rep-desc" rows={3} value={reportForm.description} onChange={(e) => setReportForm({ ...reportForm, description: e.target.value })} />
        </div>
        <div className="pooa-actions">
          <button type="submit" className="pooa-btn pooa-btn--secondary">Generate correction draft</button>
        </div>
        {reportError && <p className="pooa-callout pooa-callout--danger" role="alert">{reportError}</p>}
        {reportOutput && (
          <pre className="pooa-pre" aria-label="Generated sanitized correction draft">{reportOutput}</pre>
        )}
      </form>
    </div>
  );
}

export function GlossaryPanel() {
  return (
    <div className="pooa-surface">
      <h2 className="pooa-section-title">
        <BookOpen size={19} aria-hidden="true" /> Plain-language glossary
      </h2>
      <div className="pooa-glossary-grid">
        {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
          <div key={item.term} className="pooa-glossary-item">
            <strong>{item.term}</strong>
            <p className="pooa-subtle" style={{ margin: '0.25rem 0 0' }}>{item.meaning}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
