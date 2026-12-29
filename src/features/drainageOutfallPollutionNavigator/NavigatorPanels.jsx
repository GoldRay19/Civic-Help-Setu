/**
 * @file NavigatorPanels.jsx
 * @description Accessible tab panels for Issue #6446:
 * 1. AuthorityRoutingPanel — state/district/department/service routing & Water Amendment Act 2024 status
 * 2. EscalationMapPanel — visual dependency ladder & interactive readiness tracker
 * 3. SafeEvidencePanel — safety-first rules, tailored checklist, Schedule VI benchmarks
 * 4. CaseLogPanel — validated local-only case log, redaction preview, drafts & safe exports
 * 5. SourcesAndStatusPanel — searchable official sources, freshness flags, status links & glossary
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  Info,
  Lock,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  COMPANION_ROUTES,
  DEPARTMENT_OPTIONS,
  FREQUENCY_OPTIONS,
  ISSUE_CATEGORY_OPTIONS,
  SCHEDULE_VI_BENCHMARKS,
  SERVICE_VARIATION_OPTIONS,
  STATE_PROFILES,
  STATUS_OPTIONS,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildRedactedDraft,
  createSanitizedCaseRecord,
  evaluateEscalationDependencies,
  exportCasesCsv,
  exportCasesJson,
  exportCasesText,
  filterCases,
  filterSources,
  getEnrichedSources,
  summarizeSourceHealth,
} from './engine.js';
import { redactSensitiveText } from './privacy.js';
import { GLOSSARY_TERMS } from './translations.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

function FreshnessBadge({ status, ageDays }) {
  const labels = {
    verified: ageDays !== null && ageDays !== undefined ? `Verified (${ageDays}d)` : 'Verified',
    aging: ageDays !== null && ageDays !== undefined ? `Aging (${ageDays}d)` : 'Aging',
    stale: ageDays !== null && ageDays !== undefined ? `Stale (${ageDays}d)` : 'Stale',
    expired: ageDays !== null && ageDays !== undefined ? `Expired (${ageDays}d)` : 'Expired',
    conflicting: 'Conflicting',
    missing: 'Missing URL/Date',
    unavailable: 'Unavailable',
  };
  return (
    <span className={`dopn-badge dopn-badge--${status || 'missing'}`}>
      {labels[status] || status || 'Unknown'}
    </span>
  );
}

export function AuthorityRoutingPanel({
  context,
  onContextChange,
  routingPlan,
  isOffline,
  onGoToTab,
}) {
  const { stateProfile, selectedDistrict, primaryDepartment, parallelDepartments, channels, flags } =
    routingPlan;

  return (
    <section className="dopn-panel" aria-labelledby="dopn-routing-heading">
      <div className="dopn-panel__head">
        <h2 id="dopn-routing-heading">Identify responsible municipal & pollution-control channels</h2>
        <p className="dopn-muted">
          Select your state/UT, district, issue type, department focus, and service-area boundary.
          No single city is hard-coded — choose the national fallback if your state is not listed.
        </p>
      </div>

      <div className="dopn-card dopn-form-grid">
        <div className="dopn-field">
          <label htmlFor="dopn-state">State / Union Territory</label>
          <select
            id="dopn-state"
            value={context.stateCode}
            onChange={(e) => {
              const nextState = STATE_PROFILES.find((s) => s.code === e.target.value);
              onContextChange({
                stateCode: e.target.value,
                district: nextState ? nextState.districts[0] : '',
              });
            }}
          >
            {STATE_PROFILES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="dopn-field">
          <label htmlFor="dopn-district">District / Public Area</label>
          <select
            id="dopn-district"
            value={selectedDistrict}
            onChange={(e) => onContextChange({ district: e.target.value })}
          >
            {stateProfile.districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="dopn-field">
          <label htmlFor="dopn-issue">Outfall Issue Type</label>
          <select
            id="dopn-issue"
            value={context.issueCategory}
            onChange={(e) => onContextChange({ issueCategory: e.target.value })}
          >
            {ISSUE_CATEGORY_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="dopn-field">
          <label htmlFor="dopn-service">Service-Area Variation</label>
          <select
            id="dopn-service"
            value={context.serviceVariation}
            onChange={(e) => onContextChange({ serviceVariation: e.target.value })}
          >
            {SERVICE_VARIATION_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="dopn-field">
          <label htmlFor="dopn-frequency">Observed Frequency</label>
          <select
            id="dopn-frequency"
            value={context.frequency}
            onChange={(e) => onContextChange({ frequency: e.target.value })}
          >
            {FREQUENCY_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="dopn-field">
          <label htmlFor="dopn-dept">Department Focus (Optional Override)</label>
          <select
            id="dopn-dept"
            value={context.departmentOverride}
            onChange={(e) => onContextChange({ departmentOverride: e.target.value })}
          >
            <option value="auto">Auto-select primary authority for issue</option>
            {DEPARTMENT_OPTIONS.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {flags.length > 0 && (
        <div className="dopn-callout dopn-callout--warning" role="note">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>Routing alerts for this selection</strong>
            <ul className="dopn-list">
              {flags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="dopn-grid-2">
        <article className="dopn-card">
          <div className="dopn-card__meta">
            <span className="dopn-badge dopn-badge--primary">Primary Department</span>
            <FreshnessBadge
              status={routingPlan.stateFreshness.status}
              ageDays={routingPlan.stateFreshness.ageDays}
            />
          </div>
          <h3>{primaryDepartment.label}</h3>
          <p>{primaryDepartment.mandate}</p>
          <p className="dopn-muted">
            <strong>Service-area rule:</strong> {routingPlan.service.routingNote}
          </p>
        </article>

        <article className="dopn-card">
          <div className="dopn-card__meta">
            <span className="dopn-badge dopn-badge--neutral">Water Amendment Act, 2024</span>
            <span
              className={`dopn-badge ${
                stateProfile.waterAmendment2024Status === 'applicable_direct'
                  ? 'dopn-badge--verified'
                  : 'dopn-badge--aging'
              }`}
            >
              {stateProfile.waterAmendment2024Status === 'applicable_direct'
                ? 'Direct (Art. 252 / UT)'
                : 'Check State Resolution'}
            </span>
          </div>
          <h3>Statutory context for {stateProfile.name}</h3>
          <p>{stateProfile.waterAmendmentNote}</p>
          <p className="dopn-muted">
            <strong>Fees:</strong> {stateProfile.feeInfo}
            <br />
            <strong>Timelines:</strong> {stateProfile.slaInfo}
            <br />
            <strong>Last verified:</strong> {stateProfile.lastVerifiedDate}
          </p>
        </article>
      </div>

      {parallelDepartments.length > 0 && (
        <div className="dopn-card">
          <h3>Parallel / secondary departments to coordinate</h3>
          <div className="dopn-pill-grid">
            {parallelDepartments.map((dept) => (
              <div key={dept.id} className="dopn-subcard">
                <strong>{dept.label}</strong>
                <p className="dopn-muted">{dept.mandate}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="dopn-card">
        <h3>Official portals & status-check channels ({stateProfile.name})</h3>
        {isOffline && (
          <p className="dopn-muted">
            Offline mode active: copy the official URLs below for use when your connection returns.
          </p>
        )}
        <div className="dopn-channel-list">
          {channels.map((ch) => (
            <div key={`${ch.role}-${ch.name}`} className="dopn-channel-item">
              <div>
                <div className="dopn-card__meta">
                  <span className="dopn-badge dopn-badge--neutral">
                    {ch.role.replace(/_/g, ' ')}
                  </span>
                  <span className="dopn-date">Verified: {ch.lastVerifiedDate}</span>
                </div>
                <h4>{ch.name}</h4>
                <p className="dopn-muted">{ch.note}</p>
                <p className="dopn-small dopn-muted">
                  Fees: {ch.feeInfo} · SLA: {ch.slaInfo}
                </p>
              </div>
              <div className="dopn-channel-item__links">
                {ch.portalUrl ? (
                  <a
                    className="dopn-btn dopn-btn--secondary"
                    href={ch.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open portal <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ) : (
                  <span className="dopn-badge dopn-badge--missing">URL unavailable</span>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="dopn-inline-actions">
          <button
            type="button"
            className="dopn-btn dopn-btn--primary"
            onClick={() => onGoToTab('escalation')}
          >
            Review escalation dependencies <ArrowRight size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dopn-btn dopn-btn--secondary"
            onClick={() => onGoToTab('cases')}
          >
            Log local case note
          </button>
        </div>
      </div>

      <div className="dopn-card">
        <h3>Related Civic Help Setu workflows</h3>
        <ul className="dopn-companion-list">
          {COMPANION_ROUTES.map((item) => (
            <li key={item.path}>
              <Link to={item.path}>{item.label}</Link> — <span className="dopn-muted">{item.purpose}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function EscalationMapPanel({ completedStepIds, onToggleStep, onResetSteps }) {
  const nodes = useMemo(() => evaluateEscalationDependencies(completedStepIds), [completedStepIds]);
  const completedCount = nodes.filter((n) => n.isCompleted).length;
  const readyCount = nodes.filter((n) => n.dependencyStatus === 'ready').length;

  return (
    <section className="dopn-panel" aria-labelledby="dopn-escalation-heading">
      <div className="dopn-panel__head">
        <h2 id="dopn-escalation-heading">Inter-agency escalation dependencies</h2>
        <p className="dopn-muted">
          Track which prerequisites help unlock stronger follow-up without boundary ping-pong.
          Checking a box records <strong>only your personal local progress</strong> — it never files
          a complaint or verifies agency receipt.
        </p>
      </div>

      <div className="dopn-kpi-row">
        <div className="dopn-kpi">
          <span className="dopn-kpi__value">{completedCount}/{nodes.length}</span>
          <span className="dopn-kpi__label">Checked locally</span>
        </div>
        <div className="dopn-kpi">
          <span className="dopn-kpi__value">{readyCount}</span>
          <span className="dopn-kpi__label">Ready next</span>
        </div>
        <div className="dopn-kpi">
          <span className="dopn-kpi__value">
            {nodes.filter((n) => n.isBlocked).length}
          </span>
          <span className="dopn-kpi__label">Waiting on prior steps</span>
        </div>
        <button type="button" className="dopn-btn dopn-btn--secondary" onClick={onResetSteps}>
          Reset checklist
        </button>
      </div>

      <ol className="dopn-escalation-list">
        {nodes.map((node) => (
          <li
            key={node.id}
            className={`dopn-card dopn-step dopn-step--${node.dependencyStatus}`}
          >
            <div className="dopn-step__top">
              <label className="dopn-checkbox-label" htmlFor={`step-${node.id}`}>
                <input
                  id={`step-${node.id}`}
                  type="checkbox"
                  checked={node.isCompleted}
                  onChange={() => onToggleStep(node.id)}
                />
                <span>
                  Stage {node.stage}: {node.title}
                </span>
              </label>
              <div className="dopn-card__meta">
                <span className="dopn-badge dopn-badge--neutral">{node.mode}</span>
                <span
                  className={`dopn-badge ${
                    node.dependencyStatus === 'completed'
                      ? 'dopn-badge--verified'
                      : node.dependencyStatus === 'ready'
                        ? 'dopn-badge--primary'
                        : 'dopn-badge--aging'
                  }`}
                >
                  {node.dependencyStatus === 'completed'
                    ? 'Done (local note)'
                    : node.dependencyStatus === 'ready'
                      ? 'Ready'
                      : 'Needs prerequisite'}
                </span>
              </div>
            </div>

            <p className="dopn-muted">
              <strong>Responsible channel:</strong> {node.ownerLabel} ·{' '}
              <strong>Basis:</strong> {node.verificationBasis} ·{' '}
              <strong>Verified:</strong> {node.lastVerifiedDate}
            </p>

            {node.unmetDependencies.length > 0 && (
              <p className="dopn-dep-warning">
                <Lock size={14} aria-hidden="true" /> Recommended prerequisite(s):{' '}
                {node.unmetDependencies.map((d) => d.title).join('; ')}
              </p>
            )}

            <p className="dopn-small">{node.blockingReason}</p>

            <ul className="dopn-list">
              {node.requiredArtifacts.map((artifact) => (
                <li key={artifact}>{artifact}</li>
              ))}
            </ul>

            {node.safeOfficialUrl && (
              <a
                className="dopn-text-link"
                href={node.safeOfficialUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Official reference portal <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SafeEvidencePanel({ issueCategory, onIssueCategoryChange }) {
  const checklist = useMemo(() => buildEvidenceChecklist(issueCategory), [issueCategory]);
  const selectedIssue = ISSUE_CATEGORY_OPTIONS.find((i) => i.id === issueCategory);

  return (
    <section className="dopn-panel" aria-labelledby="dopn-evidence-heading">
      <div className="dopn-panel__head">
        <h2 id="dopn-evidence-heading">Safe evidence guidance & effluent reference benchmarks</h2>
        <p className="dopn-muted">
          Protect yourself and bystanders first. Only document from safe public ground and avoid
          capturing faces, vehicle plates, private homes, or exact high-precision coordinates.
        </p>
      </div>

      <div className="dopn-callout dopn-callout--danger" role="alert">
        <ShieldAlert size={20} aria-hidden="true" />
        <div>
          <strong>Do not enter drains, culverts, or polluted water</strong>
          <p className="dopn-small">
            Never collect DIY chemical samples or approach toxic foam/fumes. Hydrogen sulphide,
            methane, sudden surges, and chemical burns are life-threatening. Leave formal sample
            collection to trained SPCB/PCC officers.
          </p>
        </div>
      </div>

      <div className="dopn-card">
        <div className="dopn-field dopn-field--narrow">
          <label htmlFor="dopn-evidence-issue">Tailor checklist for issue type</label>
          <select
            id="dopn-evidence-issue"
            value={issueCategory}
            onChange={(e) => onIssueCategoryChange(e.target.value)}
          >
            {ISSUE_CATEGORY_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        {selectedIssue && <p className="dopn-muted">{selectedIssue.shortDesc}</p>}

        <ul className="dopn-evidence-list">
          {checklist.map((item) => (
            <li key={item.id} className={`dopn-evidence-item dopn-evidence-item--${item.priority}`}>
              <div className="dopn-card__meta">
                <span
                  className={`dopn-badge ${
                    item.priority === 'mandatory_safety' || item.priority === 'urgent'
                      ? 'dopn-badge--expired'
                      : item.priority === 'core'
                        ? 'dopn-badge--primary'
                        : 'dopn-badge--verified'
                  }`}
                >
                  {item.priority.replace(/_/g, ' ')}
                </span>
              </div>
              <h3>{item.title}</h3>
              <p className="dopn-muted">{item.detail}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="dopn-card">
        <h3>Reference baseline: EP Rules, 1986 — Schedule VI (Part A: Effluents)</h3>
        <p className="dopn-small dopn-muted">
          Source: MoEFCC / CPCB (verified 2026-12-29). Visual appearance alone does{' '}
          <strong>not</strong> establish non-compliance; accredited laboratory testing and the
          specific Consent to Operate (CTO) order govern legal limits.
        </p>
        <div
          className="dopn-table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Schedule VI general effluent discharge standards table"
        >
          <table className="dopn-table">
            <thead>
              <tr>
                <th scope="col">Parameter</th>
                <th scope="col">Inland Surface Water</th>
                <th scope="col">Public Sewers</th>
                <th scope="col">Land for Irrigation</th>
                <th scope="col">Marine Coastal</th>
                <th scope="col">Notes</th>
              </tr>
            </thead>
            <tbody>
              {SCHEDULE_VI_BENCHMARKS.map((row) => (
                <tr key={row.parameter}>
                  <th scope="row">{row.parameter}</th>
                  <td>{row.inlandSurfaceWater}</td>
                  <td>{row.publicSewers}</td>
                  <td>{row.landIrrigation}</td>
                  <td>{row.marineCoastal}</td>
                  <td>{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

const EMPTY_DRAFT = (context, referenceDate) => ({
  title: '',
  stateCode: context.stateCode || 'OTHER',
  district: context.district || '',
  localityLabel: '',
  issueCategory: context.issueCategory || 'polluted_outfall_discoloration',
  frequency: context.frequency || 'recurring_daily',
  serviceVariation: context.serviceVariation || 'urban_municipal_corporation',
  observedDate: referenceDate,
  observationSummary: '',
  maskedReference: '',
  approxLat: '',
  approxLng: '',
  status: 'draft_local_only',
  statusNote: '',
});

export function CaseLogPanel({
  context,
  cases,
  routingPlan,
  referenceDate,
  storageMode,
  storageError,
  onAddCase,
  onUpdateCaseStatus,
  onDeleteCase,
  onLoadSamples,
  onClearAll,
  onAnnounce,
}) {
  const [form, setForm] = useState(() => EMPTY_DRAFT(context, referenceDate));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formWarning, setFormWarning] = useState('');
  const [redactionNotice, setRedactionNotice] = useState('');

  const [filterQuery, setFilterQuery] = useState('');
  const [filterState, setFilterState] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [includeSamples, setIncludeSamples] = useState(true);
  const [selectedDraftCaseId, setSelectedDraftCaseId] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');

  const livePiiPreview = useMemo(
    () => redactSensitiveText(form.observationSummary),
    [form.observationSummary],
  );

  const visibleCases = useMemo(
    () =>
      filterCases(cases, {
        query: filterQuery,
        stateCode: filterState,
        status: filterStatus,
        includeSamples,
      }),
    [cases, filterQuery, filterState, filterStatus, includeSamples],
  );

  const draftCase =
    cases.find((item) => item.id === selectedDraftCaseId) || visibleCases[0] || null;
  const draftText = useMemo(
    () => (draftCase ? buildRedactedDraft(draftCase, routingPlan) : ''),
    [draftCase, routingPlan],
  );

  function handleSubmit(event) {
    event.preventDefault();
    setCopyFeedback('');
    const result = createSanitizedCaseRecord(form, { referenceDate });
    if (!result.ok) {
      setFieldErrors(result.errors);
      setFormWarning(result.warning || '');
      setRedactionNotice('');
      onAnnounce('Please fix the highlighted validation errors before saving.');
      return;
    }
    setFieldErrors({});
    setFormWarning(result.warning || '');
    onAddCase(result.record);
    setSelectedDraftCaseId(result.record.id);
    if (result.redactions.length > 0) {
      setRedactionNotice(
        `Saved locally after automatically redacting ${result.record.redactionCount} sensitive item(s): ${result.redactions.map((r) => r.label).join(', ')}.`,
      );
    } else {
      setRedactionNotice('Saved locally in your browser. Nothing was sent to any government portal.');
    }
    setForm(EMPTY_DRAFT(context, referenceDate));
  }

  async function handleCopyDraft() {
    if (!draftText) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(draftText);
        setCopyFeedback('Redacted draft copied to clipboard.');
        onAnnounce('Redacted draft copied to clipboard.');
      } else {
        setCopyFeedback('Clipboard unavailable — select and copy the preview text manually.');
      }
    } catch {
      setCopyFeedback('Copy failed — select and copy the preview text manually.');
    }
  }

  return (
    <section className="dopn-panel" aria-labelledby="dopn-cases-heading">
      <div className="dopn-panel__head">
        <h2 id="dopn-cases-heading">Local case log & redacted complaint draft</h2>
        <p className="dopn-muted">
          Storage mode: <strong>{storageMode}</strong> (local to this browser only — never uploaded).
          Sensitive personal details and high-precision GPS pins are automatically redacted before
          saving or exporting.
        </p>
      </div>

      {storageError && (
        <div className="dopn-callout dopn-callout--warning" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{storageError}</span>
        </div>
      )}

      <form className="dopn-card" onSubmit={handleSubmit} noValidate>
        <h3>Add a local observation entry</h3>
        <div className="dopn-form-grid">
          <div className="dopn-field">
            <label htmlFor="dopn-case-title">Short Outfall Label *</label>
            <input
              id="dopn-case-title"
              type="text"
              value={form.title}
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'err-title' : undefined}
              placeholder="e.g., Bridge South Culvert Foam Outfall"
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            {fieldErrors.title && (
              <span id="err-title" className="dopn-error" role="alert">
                {fieldErrors.title}
              </span>
            )}
          </div>

          <div className="dopn-field">
            <label htmlFor="dopn-case-state">State / UT *</label>
            <select
              id="dopn-case-state"
              value={form.stateCode}
              onChange={(e) => setForm({ ...form, stateCode: e.target.value })}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
            {fieldErrors.stateCode && (
              <span className="dopn-error" role="alert">
                {fieldErrors.stateCode}
              </span>
            )}
          </div>

          <div className="dopn-field">
            <label htmlFor="dopn-case-locality">Public Landmark / Ward Label *</label>
            <input
              id="dopn-case-locality"
              type="text"
              value={form.localityLabel}
              aria-invalid={Boolean(fieldErrors.localityLabel)}
              aria-describedby={fieldErrors.localityLabel ? 'err-locality' : undefined}
              placeholder="Public road/bridge only — no house address"
              onChange={(e) => setForm({ ...form, localityLabel: e.target.value })}
            />
            {fieldErrors.localityLabel && (
              <span id="err-locality" className="dopn-error" role="alert">
                {fieldErrors.localityLabel}
              </span>
            )}
          </div>

          <div className="dopn-field">
            <label htmlFor="dopn-case-date">Observation Date (YYYY-MM-DD) *</label>
            <input
              id="dopn-case-date"
              type="date"
              value={form.observedDate}
              max={referenceDate}
              aria-invalid={Boolean(fieldErrors.observedDate)}
              aria-describedby={fieldErrors.observedDate ? 'err-date' : undefined}
              onChange={(e) => setForm({ ...form, observedDate: e.target.value })}
            />
            {fieldErrors.observedDate && (
              <span id="err-date" className="dopn-error" role="alert">
                {fieldErrors.observedDate}
              </span>
            )}
          </div>

          <div className="dopn-field">
            <label htmlFor="dopn-case-issue">Issue Category *</label>
            <select
              id="dopn-case-issue"
              value={form.issueCategory}
              onChange={(e) => setForm({ ...form, issueCategory: e.target.value })}
            >
              {ISSUE_CATEGORY_OPTIONS.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dopn-field">
            <label htmlFor="dopn-case-freq">Frequency *</label>
            <select
              id="dopn-case-freq"
              value={form.frequency}
              onChange={(e) => setForm({ ...form, frequency: e.target.value })}
            >
              {FREQUENCY_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dopn-field">
            <label htmlFor="dopn-case-ref">Masked External Reference (Optional)</label>
            <input
              id="dopn-case-ref"
              type="text"
              value={form.maskedReference}
              aria-invalid={Boolean(fieldErrors.maskedReference)}
              aria-describedby="hint-ref"
              placeholder="e.g., SPCB-***42"
              onChange={(e) => setForm({ ...form, maskedReference: e.target.value })}
            />
            <span id="hint-ref" className="dopn-small dopn-muted">
              Mask long docket IDs with * — never paste phones, emails, Aadhaar, or PAN.
            </span>
            {fieldErrors.maskedReference && (
              <span className="dopn-error" role="alert">
                {fieldErrors.maskedReference}
              </span>
            )}
          </div>

          <div className="dopn-field">
            <label htmlFor="dopn-case-lat">Approx. Latitude (optional, ≤3 decimals)</label>
            <input
              id="dopn-case-lat"
              type="text"
              inputMode="decimal"
              value={form.approxLat}
              aria-invalid={Boolean(fieldErrors.approxCoords)}
              aria-describedby={fieldErrors.approxCoords ? 'err-coords' : undefined}
              placeholder="e.g., 18.520"
              onChange={(e) => setForm({ ...form, approxLat: e.target.value })}
            />
          </div>

          <div className="dopn-field">
            <label htmlFor="dopn-case-lng">Approx. Longitude (optional, ≤3 decimals)</label>
            <input
              id="dopn-case-lng"
              type="text"
              inputMode="decimal"
              value={form.approxLng}
              aria-invalid={Boolean(fieldErrors.approxCoords)}
              aria-describedby={fieldErrors.approxCoords ? 'err-coords' : undefined}
              placeholder="e.g., 73.856"
              onChange={(e) => setForm({ ...form, approxLng: e.target.value })}
            />
            {fieldErrors.approxCoords && (
              <span id="err-coords" className="dopn-error" role="alert">
                {fieldErrors.approxCoords}
              </span>
            )}
          </div>
        </div>

        <div className="dopn-field">
          <label htmlFor="dopn-case-summary">Safe Public-Vantage Observation Summary *</label>
          <textarea
            id="dopn-case-summary"
            rows={3}
            value={form.observationSummary}
            aria-invalid={Boolean(fieldErrors.observationSummary)}
            aria-describedby={fieldErrors.observationSummary ? 'err-summary' : undefined}
            placeholder="Describe visible colour, foam, odour, blockage, time window, and recurrence — no private names or accusations."
            onChange={(e) => setForm({ ...form, observationSummary: e.target.value })}
          />
          {fieldErrors.observationSummary && (
            <span id="err-summary" className="dopn-error" role="alert">
              {fieldErrors.observationSummary}
            </span>
          )}
          {livePiiPreview.hadRedactions && (
            <p className="dopn-warning-inline" role="status">
              <Info size={14} aria-hidden="true" /> Sensitive text detected (
              {livePiiPreview.redactions.map((r) => r.label).join(', ')}). It will be automatically
              redacted on save.
            </p>
          )}
        </div>

        {formWarning && (
          <p className="dopn-warning-inline" role="status">
            {formWarning}
          </p>
        )}
        {redactionNotice && (
          <p className="dopn-success-inline" role="status">
            <CheckCircle2 size={14} aria-hidden="true" /> {redactionNotice}
          </p>
        )}

        <div className="dopn-inline-actions">
          <button type="submit" className="dopn-btn dopn-btn--primary">
            Save local case note
          </button>
          <button
            type="button"
            className="dopn-btn dopn-btn--secondary"
            onClick={onLoadSamples}
          >
            Load synthetic sample cases
          </button>
          <button
            type="button"
            className="dopn-btn dopn-btn--danger-ghost"
            onClick={onClearAll}
            disabled={cases.length === 0}
          >
            Clear all local data
          </button>
        </div>
      </form>

      <div className="dopn-card">
        <div className="dopn-card__header-row">
          <h3>Saved local notes ({visibleCases.length}/{cases.length})</h3>
          <div className="dopn-inline-actions">
            <button
              type="button"
              className="dopn-btn dopn-btn--secondary"
              disabled={visibleCases.length === 0}
              onClick={() =>
                triggerDownload(
                  'outfall-cases-redacted.json',
                  exportCasesJson(visibleCases, { referenceDate }),
                  'application/json',
                )
              }
            >
              <Download size={14} aria-hidden="true" /> JSON
            </button>
            <button
              type="button"
              className="dopn-btn dopn-btn--secondary"
              disabled={visibleCases.length === 0}
              onClick={() =>
                triggerDownload(
                  'outfall-cases-redacted.csv',
                  exportCasesCsv(visibleCases),
                  'text/csv;charset=utf-8',
                )
              }
            >
              <Download size={14} aria-hidden="true" /> CSV
            </button>
            <button
              type="button"
              className="dopn-btn dopn-btn--secondary"
              disabled={visibleCases.length === 0}
              onClick={() =>
                triggerDownload(
                  'outfall-cases-redacted.txt',
                  exportCasesText(visibleCases, { referenceDate }),
                  'text/plain;charset=utf-8',
                )
              }
            >
              <Download size={14} aria-hidden="true" /> TXT
            </button>
          </div>
        </div>

        <div className="dopn-filter-row">
          <div className="dopn-field">
            <label htmlFor="dopn-case-search">Filter notes</label>
            <input
              id="dopn-case-search"
              type="search"
              value={filterQuery}
              placeholder="Search landmark, masked ref, notes..."
              onChange={(e) => setFilterQuery(e.target.value)}
            />
          </div>
          <div className="dopn-field">
            <label htmlFor="dopn-case-filter-state">State</label>
            <select
              id="dopn-case-filter-state"
              value={filterState}
              onChange={(e) => setFilterState(e.target.value)}
            >
              <option value="all">All states</option>
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="dopn-field">
            <label htmlFor="dopn-case-filter-status">Local status</label>
            <select
              id="dopn-case-filter-status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="all">All statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <label className="dopn-checkbox-label" htmlFor="dopn-include-samples">
            <input
              id="dopn-include-samples"
              type="checkbox"
              checked={includeSamples}
              onChange={(e) => setIncludeSamples(e.target.checked)}
            />
            <span>Show synthetic samples</span>
          </label>
        </div>

        {visibleCases.length === 0 ? (
          <EmptyState
            title="No local case entries match"
            message={
              cases.length === 0
                ? 'Add a redacted observation above, or load synthetic sample cases to explore how inter-agency tracking and draft generation work.'
                : 'Try clearing your search or status filters to see saved local notes.'
            }
            actionLabel={cases.length === 0 ? 'Load synthetic samples' : 'Reset filters'}
            onAction={
              cases.length === 0
                ? onLoadSamples
                : () => {
                    setFilterQuery('');
                    setFilterState('all');
                    setFilterStatus('all');
                    setIncludeSamples(true);
                  }
            }
            compact
          />
        ) : (
          <ul className="dopn-case-list">
            {visibleCases.map((item) => (
              <li key={item.id} className="dopn-subcard">
                <div className="dopn-card__meta">
                  {item.isIllustrativeSample && (
                    <span className="dopn-badge dopn-badge--aging">
                      Illustrative Sample — Synthetic
                    </span>
                  )}
                  <span className="dopn-badge dopn-badge--neutral">Not submitted by app</span>
                  <span className="dopn-date">{item.observedDate}</span>
                </div>
                <h4>{item.title}</h4>
                <p className="dopn-small dopn-muted">
                  {item.localityLabel} · {item.district || item.stateCode}, {item.stateCode}
                  {item.maskedReference ? ` · Ref: ${item.maskedReference}` : ''}
                </p>
                <p>{item.observationSummary}</p>
                <div className="dopn-case-actions">
                  <label htmlFor={`status-${item.id}`} className="dopn-small">
                    Local status
                    <select
                      id={`status-${item.id}`}
                      value={item.status}
                      onChange={(e) => onUpdateCaseStatus(item.id, e.target.value)}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="dopn-btn dopn-btn--secondary"
                    onClick={() => setSelectedDraftCaseId(item.id)}
                  >
                    Preview draft
                  </button>
                  <button
                    type="button"
                    className="dopn-btn dopn-btn--danger-ghost"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => onDeleteCase(item.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {draftCase && (
        <div className="dopn-card">
          <div className="dopn-card__header-row">
            <h3>Redacted draft preview (NOT submitted)</h3>
            <button
              type="button"
              className="dopn-btn dopn-btn--secondary"
              onClick={handleCopyDraft}
            >
              <ClipboardCopy size={14} aria-hidden="true" /> Copy draft
            </button>
          </div>
          {copyFeedback && (
            <p className="dopn-small" role="status">
              {copyFeedback}
            </p>
          )}
          <pre className="dopn-draft-pre">{draftText}</pre>
        </div>
      )}
    </section>
  );
}

export function SourcesAndStatusPanel({ referenceDate, copy, language = 'en' }) {
  const [query, setQuery] = useState('');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const enrichedSources = useMemo(() => getEnrichedSources(referenceDate), [referenceDate]);
  const counts = useMemo(() => summarizeSourceHealth(enrichedSources), [enrichedSources]);
  const visibleSources = useMemo(
    () =>
      filterSources(enrichedSources, {
        query,
        freshnessStatus: freshnessFilter,
        category: categoryFilter,
      }),
    [enrichedSources, query, freshnessFilter, categoryFilter],
  );

  return (
    <section className="dopn-panel" aria-labelledby="dopn-sources-heading">
      <div className="dopn-panel__head">
        <h2 id="dopn-sources-heading">Official sources, freshness checks & public status links</h2>
        <p className="dopn-muted">
          Reference date: <strong>{referenceDate}</strong>. No live ticket-status API is connected.
          Use the dated official links below to check rule updates and track any complaint you filed
          externally.
        </p>
      </div>

      <div className="dopn-kpi-row">
        <div className="dopn-kpi">
          <span className="dopn-kpi__value">{counts.verified}</span>
          <span className="dopn-kpi__label">Verified (≤90d)</span>
        </div>
        <div className="dopn-kpi">
          <span className="dopn-kpi__value">{counts.aging}</span>
          <span className="dopn-kpi__label">Aging (91–180d)</span>
        </div>
        <div className="dopn-kpi">
          <span className="dopn-kpi__value">{counts.stale + counts.expired}</span>
          <span className="dopn-kpi__label">Stale / Expired</span>
        </div>
        <div className="dopn-kpi">
          <span className="dopn-kpi__value">
            {counts.conflicting + counts.missing + counts.unavailable}
          </span>
          <span className="dopn-kpi__label">Conflicting / Missing / Unavailable</span>
        </div>
      </div>

      <div className="dopn-card">
        <div className="dopn-filter-row">
          <div className="dopn-field">
            <label htmlFor="dopn-source-search">Search official sources</label>
            <input
              id="dopn-source-search"
              type="search"
              value={query}
              placeholder="Search Water Act, CPCB, RTI, NGT..."
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="dopn-field">
            <label htmlFor="dopn-source-freshness">Verification status</label>
            <select
              id="dopn-source-freshness"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="all">All statuses ({counts.total})</option>
              <option value="verified">Verified ({counts.verified})</option>
              <option value="aging">Aging ({counts.aging})</option>
              <option value="stale">Stale ({counts.stale})</option>
              <option value="expired">Expired ({counts.expired})</option>
              <option value="conflicting">Conflicting ({counts.conflicting})</option>
              <option value="missing">Missing ({counts.missing})</option>
              <option value="unavailable">Unavailable ({counts.unavailable})</option>
            </select>
          </div>
          <div className="dopn-field">
            <label htmlFor="dopn-source-cat">Category</label>
            <select
              id="dopn-source-cat"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All categories</option>
              <option value="statute">Statutes & Amendments</option>
              <option value="standards">Effluent Standards</option>
              <option value="monitoring">Monitoring & GIS</option>
              <option value="grievance_status">Grievance & Status Links</option>
              <option value="basin_agency">Basin Agencies</option>
              <option value="handoff_agency">Highway / Railway Handoff</option>
              <option value="transparency">RTI Transparency</option>
              <option value="tribunal">Tribunal (NGT)</option>
            </select>
          </div>
        </div>

        {visibleSources.length === 0 ? (
          <EmptyState
            title="No sources match your filter"
            message="Adjust the search text or select 'All statuses' to view every official source entry."
            actionLabel="Reset source filters"
            onAction={() => {
              setQuery('');
              setFreshnessFilter('all');
              setCategoryFilter('all');
            }}
            compact
          />
        ) : (
          <div className="dopn-source-list">
            {visibleSources.map((src) => (
              <article key={src.id} className="dopn-subcard">
                <div className="dopn-card__meta">
                  <FreshnessBadge status={src.freshness.status} ageDays={src.freshness.ageDays} />
                  <span className="dopn-badge dopn-badge--neutral">{src.category.replace(/_/g, ' ')}</span>
                  <span className="dopn-date">
                    Last verified: {src.lastVerifiedDate || 'Not dated'}
                  </span>
                </div>
                <h3>{src.title}</h3>
                <p className="dopn-small dopn-muted">
                  <strong>Authority:</strong> {src.authority} · <strong>Jurisdiction:</strong>{' '}
                  {src.jurisdiction} · <strong>Version:</strong> {src.ruleVersion}
                </p>
                <p className="dopn-small">{src.caveat}</p>
                <p className="dopn-small dopn-muted">
                  <strong>Freshness check:</strong> {src.freshness.reason}
                  <br />
                  <strong>Fees:</strong> {src.feeInfo} · <strong>Timelines:</strong>{' '}
                  {src.deadlineInfo}
                  <br />
                  <strong>Fallback:</strong> {src.fallbackChannel}
                </p>
                <div className="dopn-inline-actions">
                  {src.freshness.safeUrl ? (
                    <a
                      className="dopn-text-link"
                      href={src.freshness.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Source URL <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="dopn-badge dopn-badge--missing">Official URL missing</span>
                  )}
                  {src.safeStatusUrl && src.safeStatusUrl !== src.freshness.safeUrl && (
                    <a
                      className="dopn-text-link"
                      href={src.safeStatusUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Status / Portal link <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="dopn-card">
        <h3>{copy.glossaryHeading}</h3>
        <dl className="dopn-glossary">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term} className="dopn-glossary__item">
              <dt>{item.term}</dt>
              <dd>{language === 'hi' ? item.hi : item.en}</dd>
              <dd className="dopn-muted dopn-small">{language === 'hi' ? item.en : item.hi}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
