/**
 * @file NavigatorPanels.jsx
 * @description Accessible, modular UI panels for the Municipal Building Permit and Completion
 * Certificate Navigator (#7278). Dynamic text is rendered strictly as plain React children.
 */

import { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  HelpCircle,
  Info,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  APPLICATION_PATHS,
  BUILDING_CATEGORIES,
  COMMON_SCRUTINY_REMARKS,
  GLOSSARY_TERMS,
  ILLUSTRATIVE_DEMO_EXAMPLES,
  JURISDICTIONS,
  SPECIAL_OVERLAYS,
} from './catalog.js';
import { safeOfficialUrl } from './privacy.js';
import { buildSourceUpdateDraft, decodeScrutinyRemarks } from './engine.js';
import { validateLocalNoteInput } from './schema.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

const BADGE_META = Object.freeze({
  verified: { Icon: CheckCircle2, label: 'Verified', className: 'mbpn-badge--verified' },
  aging: { Icon: Clock, label: 'Aging', className: 'mbpn-badge--aging' },
  stale: { Icon: AlertTriangle, label: 'Stale', className: 'mbpn-badge--stale' },
  expired: { Icon: XCircle, label: 'Expired', className: 'mbpn-badge--expired' },
  missing: { Icon: HelpCircle, label: 'Missing', className: 'mbpn-badge--missing' },
  conflicting: { Icon: ShieldAlert, label: 'Conflicting', className: 'mbpn-badge--conflicting' },
  unavailable: { Icon: Ban, label: 'Unavailable', className: 'mbpn-badge--unavailable' },
});

const COMPANION_LINKS = Object.freeze([
  {
    href: '/learn/municipal-building-plan-approval-notice-explorer',
    label: 'Municipal Building Plan Approval Notice Explorer',
  },
  {
    href: '/learn/municipal-building-plan-approval-documents',
    label: 'Building Plan Approval Document Checklist',
  },
  {
    href: '/learn/municipal-building-plan-approval-document-deficiency-resolution-guide',
    label: 'Document Deficiency Resolution Guide',
  },
  {
    href: '/learn/building-certificate-verification',
    label: 'Sanctioned Plan, CC & OC Record Verification',
  },
  {
    href: '/learn/fire-safety-certificate-verification-building-complaint-navigator',
    label: 'Fire Safety Certificate & Building Complaint Navigator',
  },
]);

export function FreshnessBadge({ status, ageDays = null }) {
  const meta = BADGE_META[status] || BADGE_META.missing;
  const Icon = meta.Icon;
  const ageSuffix = typeof ageDays === 'number' && ageDays >= 0 ? ` · ${ageDays}d` : '';
  return (
    <span
      className={`mbpn-badge ${meta.className}`}
      aria-label={`Source status: ${meta.label}${ageSuffix}`}
    >
      <Icon size={14} aria-hidden="true" />
      <span>{meta.label.toUpperCase()}{ageSuffix}</span>
    </span>
  );
}

export function OfficialSourceLink({ url, label, authority }) {
  const safe = safeOfficialUrl(url);
  if (!safe) {
    return (
      <span className="mbpn-unverified-link">
        No verified official URL published — check competent authority directly
      </span>
    );
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="mbpn-official-link"
      aria-label={`${label}${authority ? ` (${authority})` : ''} — opens official portal in new tab`}
    >
      <span>{label}</span>
      <ExternalLink size={14} aria-hidden="true" />
    </a>
  );
}

export function ProvenanceMeta({ source }) {
  if (!source) {
    return (
      <div className="mbpn-provenance">
        <FreshnessBadge status="missing" />
        <span className="mbpn-provenance__meta">Source linkage missing. Verify with your local authority.</span>
      </div>
    );
  }
  return (
    <div className="mbpn-provenance">
      <div className="mbpn-provenance__row">
        <FreshnessBadge status={source.freshness?.status} ageDays={source.freshness?.ageDays} />
        <OfficialSourceLink
          url={source.sourceUrl}
          label={source.title}
          authority={source.authority}
        />
      </div>
      <div className="mbpn-provenance__meta">
        <span>Authority: {source.authority}</span>
        <span> · Scope: {source.jurisdiction}</span>
        <span> · Version: {source.ruleVersion}</span>
        <span> · Last verified: {source.lastVerifiedDate || 'Not verified'}</span>
      </div>
      {source.freshness?.reason && (
        <p className="mbpn-provenance__reason">{source.freshness.reason}</p>
      )}
    </div>
  );
}

export function ConfigurationPanel({
  copy,
  config,
  onChangeConfig,
  onLoadDemo,
  onResetFilters,
}) {
  const toggleOverlay = (overlayId) => {
    const current = new Set(config.overlays);
    if (current.has(overlayId)) current.delete(overlayId);
    else current.add(overlayId);
    onChangeConfig({ overlays: Array.from(current) });
  };

  return (
    <section className="mbpn-card mbpn-config" aria-labelledby="mbpn-config-heading">
      <div className="mbpn-card__header">
        <h2 id="mbpn-config-heading">Configure your scenario</h2>
        <button type="button" className="mbpn-btn mbpn-btn--ghost" onClick={onResetFilters}>
          {copy.labels.resetFilters}
        </button>
      </div>

      <div className="mbpn-grid mbpn-grid--3">
        <div className="mbpn-field">
          <label htmlFor="mbpn-jurisdiction">{copy.labels.jurisdiction}</label>
          <select
            id="mbpn-jurisdiction"
            value={config.jurisdictionId}
            onChange={(e) => onChangeConfig({ jurisdictionId: e.target.value })}
          >
            {JURISDICTIONS.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
                {j.status === 'conflicting'
                  ? ' [CONFLICTING]'
                  : j.status === 'missing'
                    ? ' [MISSING PORTAL]'
                    : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="mbpn-field">
          <label htmlFor="mbpn-category">{copy.labels.buildingCategory}</label>
          <select
            id="mbpn-category"
            value={config.buildingCategoryId}
            onChange={(e) => onChangeConfig({ buildingCategoryId: e.target.value })}
          >
            {BUILDING_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>

        <div className="mbpn-field">
          <label htmlFor="mbpn-path">{copy.labels.applicationPath}</label>
          <select
            id="mbpn-path"
            value={config.applicationPath}
            onChange={(e) => onChangeConfig({ applicationPath: e.target.value })}
          >
            {APPLICATION_PATHS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mbpn-overlays">
        <fieldset className="mbpn-fieldset">
          <legend>{copy.labels.overlays}</legend>
          <div className="mbpn-check-grid">
            {SPECIAL_OVERLAYS.map((overlay) => {
              const checked = config.overlays.includes(overlay.id);
              return (
                <label key={overlay.id} className="mbpn-check">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleOverlay(overlay.id)}
                  />
                  <span>{overlay.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <label className="mbpn-check mbpn-check--emphasis">
          <input
            type="checkbox"
            checked={Boolean(config.hasDeficiencies)}
            onChange={(e) => onChangeConfig({ hasDeficiencies: e.target.checked })}
          />
          <span>{copy.labels.hasDeficiencies}</span>
        </label>
      </div>

      <div className="mbpn-demos" aria-label={copy.labels.loadDemo}>
        <span className="mbpn-demos__label">
          <Info size={14} aria-hidden="true" />
          <span>Illustrative demos (synthetic scenarios, not live cases):</span>
        </span>
        <div className="mbpn-demos__buttons">
          {ILLUSTRATIVE_DEMO_EXAMPLES.map((demo) => (
            <button
              key={demo.id}
              type="button"
              className="mbpn-btn mbpn-btn--chip"
              onClick={() => onLoadDemo(demo)}
              title={demo.description}
            >
              {demo.title}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function WorkflowStagesPanel({ workflow, onToggleStage }) {
  const { jurisdiction, category, pathInfo, stages, dataHealth, attentionCount, activeOverlays } =
    workflow;

  return (
    <div className="mbpn-stack">
      <div
        className={`mbpn-callout ${
          jurisdiction.status === 'conflicting'
            ? 'mbpn-callout--warning'
            : jurisdiction.status === 'missing'
              ? 'mbpn-callout--neutral'
              : 'mbpn-callout--info'
        }`}
        role="region"
        aria-label="Local terminology and status notice"
      >
        <div className="mbpn-callout__head">
          <AlertTriangle size={18} aria-hidden="true" />
          <h3>{jurisdiction.name} — {jurisdiction.portalSystem}</h3>
          {jurisdiction.status !== 'active' && (
            <FreshnessBadge status={jurisdiction.status} />
          )}
        </div>
        <p>{jurisdiction.localTerms.ambiguityWarning}</p>
        <dl className="mbpn-term-grid">
          <div>
            <dt>Permission to start</dt>
            <dd>{jurisdiction.localTerms.startPermit}</dd>
          </div>
          <div>
            <dt>Completion record</dt>
            <dd>{jurisdiction.localTerms.completionDoc}</dd>
          </div>
          <div>
            <dt>Permission to occupy</dt>
            <dd>{jurisdiction.localTerms.occupancyDoc}</dd>
          </div>
        </dl>
        <p className="mbpn-muted">
          <strong>Category note:</strong> {category.typicalHeightWarning} · <strong>Pathway:</strong> {pathInfo.summary}
        </p>
        {attentionCount > 0 && (
          <p className="mbpn-muted">
            <strong>Data transparency:</strong> {attentionCount} linked source(s) are aging, stale,
            expired, missing, conflicting, or unavailable (
            {dataHealth.conflicting} conflicting, {dataHealth.missing} missing,{' '}
            {dataHealth.stale} stale, {dataHealth.expired} expired, {dataHealth.unavailable} unavailable).
            No missing details were invented.
          </p>
        )}
      </div>

      {activeOverlays.length > 0 && (
        <section className="mbpn-card" aria-labelledby="mbpn-overlays-heading">
          <h3 id="mbpn-overlays-heading">Active special-zone / statutory overlays</h3>
          <ul className="mbpn-list">
            {activeOverlays.map((overlay) => (
              <li key={overlay.id} className="mbpn-list__item">
                <strong>{overlay.label}</strong>
                <p>{overlay.triggerNote}</p>
                <ProvenanceMeta source={overlay.source} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mbpn-card" aria-labelledby="mbpn-stages-heading">
        <div className="mbpn-card__header">
          <h3 id="mbpn-stages-heading">End-to-end stages &amp; dependencies ({stages.length} active)</h3>
          <span className="mbpn-muted">Local progress checkboxes are preparation aids only — not approvals.</span>
        </div>

        <ol className="mbpn-stages">
          {stages.map((stage) => {
            const statusText =
              stage.dependencyStatus === 'completed'
                ? 'Marked ready'
                : stage.dependencyStatus === 'out_of_order'
                  ? 'Out of order (prerequisite pending)'
                  : stage.dependencyStatus === 'blocked'
                    ? 'Waiting on prior stage'
                    : 'Next ready stage';
            return (
              <li
                key={stage.id}
                className={`mbpn-stage mbpn-stage--${stage.dependencyStatus}`}
              >
                <div className="mbpn-stage__head">
                  <label className="mbpn-check mbpn-stage__toggle">
                    <input
                      type="checkbox"
                      checked={stage.isCompleted}
                      onChange={() => onToggleStage(stage.id)}
                    />
                    <span className="mbpn-stage__title">
                      Stage {stage.order}: {stage.title}
                    </span>
                  </label>
                  <span className={`mbpn-pill mbpn-pill--${stage.dependencyStatus}`}>
                    {statusText}
                  </span>
                </div>

                {stage.missingPrerequisites.length > 0 && (
                  <p className="mbpn-stage__prereq" role="status">
                    Dependency note: complete upstream stage(s) first —{' '}
                    {stage.missingPrerequisites.join(', ')}.
                  </p>
                )}

                <p>{stage.plainSummary}</p>
                <p className="mbpn-muted"><strong>Primary owner:</strong> {stage.ownerRole}</p>

                <ul className="mbpn-bullets">
                  {stage.citizenActions.map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>

                <p className="mbpn-pitfall">
                  <strong>Watch out:</strong> {stage.blockingPitfall}
                </p>

                {stage.overlayAlerts.length > 0 && (
                  <div className="mbpn-inline-alerts">
                    {stage.overlayAlerts.map((alert) => (
                      <span key={alert.id} className="mbpn-badge mbpn-badge--conflicting">
                        Overlay gate: {alert.label}
                      </span>
                    ))}
                  </div>
                )}

                <ProvenanceMeta source={stage.source} />
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

export function ScrutinyRevisionPanel({ onScrutinyChange }) {
  const [queryText, setQueryText] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [result, setResult] = useState(null);
  const [validationError, setValidationError] = useState('');

  const toggleRemark = (id) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];
    setSelectedIds(next);
  };

  const handleAnalyze = (event) => {
    event.preventDefault();
    if (!queryText.trim() && selectedIds.length === 0) {
      setValidationError('Enter a short scrutiny remark keyword or select at least one objection category.');
      setResult(null);
      return;
    }
    setValidationError('');
    const decoded = decodeScrutinyRemarks(queryText, selectedIds);
    setResult(decoded);
    if (onScrutinyChange) onScrutinyChange(decoded);
  };

  const handleClear = () => {
    setQueryText('');
    setSelectedIds([]);
    setResult(null);
    setValidationError('');
    if (onScrutinyChange) onScrutinyChange(null);
  };

  return (
    <div className="mbpn-stack">
      <section className="mbpn-card" aria-labelledby="mbpn-scrutiny-heading">
        <h3 id="mbpn-scrutiny-heading">Scrutiny remark decoder &amp; revised-drawing check</h3>
        <p>
          Paste keywords from a written scrutiny objection sheet (do <strong>not</strong> paste
          owner names, plot numbers, phone numbers, or full permit IDs) to understand what typically
          triggers a revised drawing and who must sign off.
        </p>

        <form onSubmit={handleAnalyze} className="mbpn-form" noValidate>
          <div className="mbpn-field">
            <label htmlFor="mbpn-remark-input">Scrutiny remark text or keywords</label>
            <textarea
              id="mbpn-remark-input"
              rows={3}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Example: setback deficit on rear margin and missing rainwater harvesting detail"
            />
          </div>

          <fieldset className="mbpn-fieldset">
            <legend>Or select common objection categories</legend>
            <div className="mbpn-check-grid">
              {COMMON_SCRUTINY_REMARKS.map((item) => (
                <label key={item.id} className="mbpn-check">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={() => toggleRemark(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {validationError && (
            <div className="mbpn-alert mbpn-alert--error" role="alert">
              {validationError}
            </div>
          )}

          <div className="mbpn-actions">
            <button type="submit" className="mbpn-btn mbpn-btn--primary">
              Decode remarks
            </button>
            <button type="button" className="mbpn-btn mbpn-btn--ghost" onClick={handleClear}>
              Clear
            </button>
          </div>
        </form>
      </section>

      {result && (
        <section
          className="mbpn-card mbpn-result"
          aria-live="polite"
          aria-labelledby="mbpn-scrutiny-result-heading"
        >
          <h3 id="mbpn-scrutiny-result-heading">Plain-language guidance (not compliance advice)</h3>

          {result.redactionOccurred && (
            <div className="mbpn-alert mbpn-alert--warning" role="status">
              Possible personal or reference identifiers were masked automatically before display.
            </div>
          )}

          {result.riskyPhrases.length > 0 && (
            <div className="mbpn-alert mbpn-alert--warning" role="status">
              Caution: wording like “{result.riskyPhrases.join('”, “')}” implies guaranteed or
              deemed approval. Only a signed written order from your competent authority counts.
            </div>
          )}

          <p><strong>Summary:</strong> {result.advisory}</p>
          <p className="mbpn-muted">
            Compliance confirmed: <strong>No</strong> · Revised drawings likely:{' '}
            <strong>{result.requiresRevisedDrawings ? 'Yes — coordinate revision sign-offs' : 'Verify with officer'}</strong>
          </p>

          {result.matched.length > 0 && (
            <ul className="mbpn-list">
              {result.matched.map((item) => (
                <li key={item.id} className="mbpn-list__item">
                  <div className="mbpn-list__head">
                    <strong>{item.label}</strong>
                    <span className={`mbpn-badge ${item.requiresRevisedDrawings ? 'mbpn-badge--stale' : 'mbpn-badge--verified'}`}>
                      {item.requiresRevisedDrawings ? 'REVISED DRAWING' : 'DOCUMENT / NOC'}
                    </span>
                  </div>
                  <p>{item.plainMeaning}</p>
                  <p className="mbpn-muted">
                    <strong>Who resolves:</strong> {item.whoResolves} · <strong>Action:</strong> {item.citizenAction}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

export function InspectionsAndCertsPanel({
  workflow,
  checklist,
  completedInspectionIds,
  onToggleInspection,
}) {
  const { certifications, jurisdiction } = workflow;

  return (
    <div className="mbpn-stack">
      <section className="mbpn-card" aria-labelledby="mbpn-cert-diff-heading">
        <h3 id="mbpn-cert-diff-heading">Completion Certificate vs Occupancy Certificate vs BUP</h3>
        <p>
          Different Indian states use different acronyms. Always read the operative heading on the
          signed certificate itself — never assume abbreviations match another city.
        </p>
        <div className="mbpn-table-wrap">
          <table className="mbpn-table">
            <caption className="mbpn-sr-only">
              Comparison of municipal building approval and occupancy certificate terminology
            </caption>
            <thead>
              <tr>
                <th scope="col">Document</th>
                <th scope="col">What it means</th>
                <th scope="col">In {jurisdiction.name}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Sanctioned Plan / IOD</strong></td>
                <td>Approves design drawings (or conditions before starting work). Not permission to occupy.</td>
                <td>{jurisdiction.localTerms.startPermit}</td>
              </tr>
              <tr>
                <td><strong>Completion Certificate (CC / BCC)</strong></td>
                <td>Records conformity of finished construction with the approved plan. May NOT permit occupation alone.</td>
                <td>{jurisdiction.localTerms.completionDoc}</td>
              </tr>
              <tr>
                <td><strong>Occupancy Certificate (OC / BUP)</strong></td>
                <td>Authorizes lawful occupation and use (Gujarat uses Building Use Permission / BUP).</td>
                <td>{jurisdiction.localTerms.occupancyDoc}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mbpn-card" aria-labelledby="mbpn-insp-heading">
        <h3 id="mbpn-insp-heading">Inspection scheduling &amp; readiness checklist</h3>
        <p className="mbpn-muted">
          Booking an inspection does not guarantee clearance or occupancy. Keep written memos privately.
        </p>
        <ul className="mbpn-checklist">
          {checklist.map((item) => {
            const checked = completedInspectionIds.includes(item.id);
            return (
              <li key={item.id} className="mbpn-checklist__item">
                <label className="mbpn-check">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleInspection(item.id)}
                  />
                  <span>
                    <strong>[{item.stageGroup.toUpperCase()}] {item.label}</strong>
                    <br />
                    <span className="mbpn-muted">{item.detail}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mbpn-card" aria-labelledby="mbpn-pros-heading">
        <h3 id="mbpn-pros-heading">Required professional certifications</h3>
        <p className="mbpn-muted">
          Exact empanelment tiers and plot-size exemptions vary locally (marked MISSING where not published here).
        </p>
        <ul className="mbpn-list">
          {certifications.map((cert) => (
            <li key={cert.id} className="mbpn-list__item">
              <div className="mbpn-list__head">
                <strong>{cert.role}</strong>
                <span className={`mbpn-badge ${cert.applicability === 'required' ? 'mbpn-badge--verified' : 'mbpn-badge--missing'}`}>
                  {cert.applicability === 'required' ? 'REQUIRED FOR CATEGORY' : 'CONFIRM LOCALLY'}
                </span>
              </div>
              <p><strong>Basis:</strong> {cert.statutoryBasis} · <strong>Scope:</strong> {cert.requiredFor}</p>
              <p className="mbpn-muted">{cert.verifyStep}</p>
              <ProvenanceMeta source={cert.source} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function FeesAndEscalationPanel({ workflow }) {
  const { fees, escalation, jurisdiction } = workflow;

  return (
    <div className="mbpn-stack">
      <section className="mbpn-card" aria-labelledby="mbpn-fees-heading">
        <h3 id="mbpn-fees-heading">Official fee sources (no invented rupee amounts)</h3>
        <div className="mbpn-alert mbpn-alert--info">
          <strong>{jurisdiction.portalSystem}:</strong> {jurisdiction.feeStatusNote}
        </div>
        <div className="mbpn-table-wrap">
          <table className="mbpn-table">
            <caption className="mbpn-sr-only">Fee categories and official payment channels</caption>
            <thead>
              <tr>
                <th scope="col">Fee category</th>
                <th scope="col">When due</th>
                <th scope="col">Published amount</th>
                <th scope="col">Official source guidance</th>
              </tr>
            </thead>
            <tbody>
              {fees.map((fee) => (
                <tr key={fee.id}>
                  <td><strong>{fee.name}</strong></td>
                  <td>{fee.whenDue}</td>
                  <td>
                    <FreshnessBadge status={fee.status} />
                    <div className="mbpn-muted">Check official demand note</div>
                  </td>
                  <td>{fee.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mbpn-muted">
          <strong>Timeline note:</strong> {jurisdiction.slaStatusNote}
        </p>
      </section>

      <section className="mbpn-card" aria-labelledby="mbpn-escalation-heading">
        <h3 id="mbpn-escalation-heading">4-level escalation ladder for delays or unexplained remarks</h3>
        <ol className="mbpn-list">
          {escalation.map((step) => (
            <li key={step.level} className="mbpn-list__item">
              <strong>Level {step.level}: {step.title}</strong>
              <p><strong>When to use:</strong> {step.whenToUse}</p>
              <p className="mbpn-muted">
                <strong>Keep ready:</strong> {step.whatToKeep} — {step.note}
              </p>
              <ProvenanceMeta source={step.source} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function SourcesAndUpdatePanel({
  copy,
  sourceView,
  statusFilter,
  searchQuery,
  jurisdictionScopeOnly,
  referenceDate,
  onStatusFilterChange,
  onSearchQueryChange,
  onScopeToggle,
  onResetSearch,
  onSimulateState,
}) {
  const [draftInput, setDraftInput] = useState({
    authority: '',
    jurisdiction: '',
    title: '',
    sourceUrl: '',
    ruleVersion: '',
    lastVerifiedDate: '',
    sectionOrRef: '',
    feeNote: '',
  });
  const [draftErrors, setDraftErrors] = useState([]);
  const [draftOutput, setDraftOutput] = useState(null);

  const handleDraftSubmit = (event) => {
    event.preventDefault();
    const res = buildSourceUpdateDraft(draftInput, referenceDate);
    if (!res.ok) {
      setDraftErrors(res.errors);
      setDraftOutput(null);
      return;
    }
    setDraftErrors([]);
    setDraftOutput(res.draft);
  };

  const healthEntries = Object.entries(sourceView.healthCounts);

  return (
    <div className="mbpn-stack">
      <section className="mbpn-card" aria-labelledby="mbpn-sources-heading">
        <div className="mbpn-card__header">
          <h3 id="mbpn-sources-heading">
            Official source registry ({sourceView.items.length} of {sourceView.totalCatalogCount} shown)
          </h3>
          <div className="mbpn-actions">
            <button
              type="button"
              className="mbpn-btn mbpn-btn--chip"
              onClick={() => onSimulateState('loading')}
            >
              Preview loading state
            </button>
            <button
              type="button"
              className="mbpn-btn mbpn-btn--chip"
              onClick={() => onSimulateState('error')}
            >
              Preview error state
            </button>
          </div>
        </div>

        <div className="mbpn-health-strip" role="region" aria-label="Source freshness summary">
          {healthEntries.map(([status, count]) => (
            <button
              key={status}
              type="button"
              className={`mbpn-health-btn${statusFilter === status ? ' is-active' : ''}`}
              aria-pressed={statusFilter === status}
              onClick={() => onStatusFilterChange(statusFilter === status ? 'all' : status)}
            >
              <FreshnessBadge status={status} />
              <span className="mbpn-health-btn__count">{count}</span>
            </button>
          ))}
        </div>

        <div className="mbpn-grid mbpn-grid--2">
          <div className="mbpn-field">
            <label htmlFor="mbpn-source-search">Search official sources</label>
            <input
              id="mbpn-source-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search city, portal, RERA, NBC, heritage..."
            />
          </div>
          <div className="mbpn-field">
            <label htmlFor="mbpn-source-status">Freshness filter</label>
            <select
              id="mbpn-source-status"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified (&lt;= 90 days)</option>
              <option value="aging">Aging (91–180 days)</option>
              <option value="stale">Stale (181–365 days)</option>
              <option value="expired">Expired (&gt; 365 days)</option>
              <option value="conflicting">Conflicting / Transitional</option>
              <option value="missing">Missing URL or date</option>
              <option value="unavailable">Unavailable live API</option>
            </select>
          </div>
        </div>

        <label className="mbpn-check">
          <input
            type="checkbox"
            checked={jurisdictionScopeOnly}
            onChange={(e) => onScopeToggle(e.target.checked)}
          />
          <span>Filter to selected jurisdiction + national sources only</span>
        </label>

        {sourceView.items.length === 0 ? (
          <EmptyState
            title={copy.states.emptyTitle}
            message={copy.states.emptyMessage}
            actionLabel="Show all sources"
            onAction={onResetSearch}
            compact
          />
        ) : (
          <ul className="mbpn-list">
            {sourceView.items.map((source) => (
              <li key={source.id} className="mbpn-list__item">
                <ProvenanceMeta source={source} />
                <p>{source.sectionOrRef}</p>
                {source.notes && <p className="mbpn-muted">{source.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mbpn-card" aria-labelledby="mbpn-update-source-heading">
        <h3 id="mbpn-update-source-heading">Propose a source update (local unsent draft)</h3>
        <p className="mbpn-muted">
          Validates allowlisted HTTPS .gov.in / .nic.in links and dates to generate a JSON snippet
          for maintainer review. Nothing is submitted over the network.
        </p>

        <form onSubmit={handleDraftSubmit} className="mbpn-form" noValidate>
          <div className="mbpn-grid mbpn-grid--2">
            <div className="mbpn-field">
              <label htmlFor="mbpn-upd-authority">Issuing authority</label>
              <input
                id="mbpn-upd-authority"
                value={draftInput.authority}
                onChange={(e) => setDraftInput((v) => ({ ...v, authority: e.target.value }))}
                placeholder="e.g. Municipal Corporation of Delhi"
              />
            </div>
            <div className="mbpn-field">
              <label htmlFor="mbpn-upd-jurisdiction">Jurisdiction scope</label>
              <input
                id="mbpn-upd-jurisdiction"
                value={draftInput.jurisdiction}
                onChange={(e) => setDraftInput((v) => ({ ...v, jurisdiction: e.target.value }))}
                placeholder="e.g. Delhi (MCD wards)"
              />
            </div>
            <div className="mbpn-field">
              <label htmlFor="mbpn-upd-title">Official document / portal title</label>
              <input
                id="mbpn-upd-title"
                value={draftInput.title}
                onChange={(e) => setDraftInput((v) => ({ ...v, title: e.target.value }))}
                placeholder="e.g. Updated OBPS Scrutiny Circular"
              />
            </div>
            <div className="mbpn-field">
              <label htmlFor="mbpn-upd-url">Allowlisted HTTPS URL</label>
              <input
                id="mbpn-upd-url"
                type="url"
                value={draftInput.sourceUrl}
                onChange={(e) => setDraftInput((v) => ({ ...v, sourceUrl: e.target.value }))}
                placeholder="https://mcdonline.nic.in/"
              />
            </div>
            <div className="mbpn-field">
              <label htmlFor="mbpn-upd-version">Rule / circular version</label>
              <input
                id="mbpn-upd-version"
                value={draftInput.ruleVersion}
                onChange={(e) => setDraftInput((v) => ({ ...v, ruleVersion: e.target.value }))}
                placeholder="e.g. UBBL-2026-Rev2"
              />
            </div>
            <div className="mbpn-field">
              <label htmlFor="mbpn-upd-date">Last verified date (YYYY-MM-DD)</label>
              <input
                id="mbpn-upd-date"
                type="date"
                value={draftInput.lastVerifiedDate}
                onChange={(e) => setDraftInput((v) => ({ ...v, lastVerifiedDate: e.target.value }))}
              />
            </div>
          </div>

          <div className="mbpn-field">
            <label htmlFor="mbpn-upd-section">Section / clause reference (optional)</label>
            <input
              id="mbpn-upd-section"
              value={draftInput.sectionOrRef}
              onChange={(e) => setDraftInput((v) => ({ ...v, sectionOrRef: e.target.value }))}
              placeholder="e.g. Chapter 4, page 12 — plinth inspection timeline"
            />
          </div>

          {draftErrors.length > 0 && (
            <div className="mbpn-alert mbpn-alert--error" role="alert">
              <ul>
                {draftErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <button type="submit" className="mbpn-btn mbpn-btn--primary">
            Validate &amp; generate local draft
          </button>
        </form>

        {draftOutput && (
          <div className="mbpn-alert mbpn-alert--success" role="status">
            <strong>LOCAL_UNSENT_DRAFT ready</strong> (not sent to any server; maintainer review required).
            <pre className="mbpn-pre">{JSON.stringify(draftOutput, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function LocalNotesAndExportPanel({
  copy,
  workflow,
  localState,
  storageWarning,
  onToggleConsent,
  onAddNote,
  onDeleteNote,
  onPurgeAll,
  onExport,
}) {
  const [noteForm, setNoteForm] = useState({
    title: '',
    stageId: 'jurisdiction-eligibility',
    maskedReference: '',
    targetDate: '',
    summary: '',
  });
  const [formErrors, setFormErrors] = useState([]);
  const [formSuccess, setFormSuccess] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const check = validateLocalNoteInput({
      ...noteForm,
      jurisdictionId: workflow.jurisdiction.id,
    });
    if (!check.valid) {
      setFormErrors(check.errors);
      setFormSuccess('');
      return;
    }
    setFormErrors([]);
    onAddNote(check.sanitized);
    setNoteForm({
      title: '',
      stageId: noteForm.stageId,
      maskedReference: '',
      targetDate: '',
      summary: '',
    });
    setFormSuccess(
      check.sanitized.redactionApplied
        ? 'Local note added with automatic redaction applied. Nothing was sent to any server.'
        : 'Local note added. Nothing was sent to any server.'
    );
  };

  return (
    <div className="mbpn-stack">
      <section className="mbpn-card" aria-labelledby="mbpn-storage-heading">
        <h3 id="mbpn-storage-heading">Privacy-safe local preparation notes</h3>
        <p className="mbpn-muted">{copy.privacyNote}</p>

        <div className="mbpn-consent-row">
          <label className="mbpn-check">
            <input
              type="checkbox"
              checked={Boolean(localState.consentGranted)}
              onChange={(e) => onToggleConsent(e.target.checked)}
            />
            <span>Save checklist progress &amp; redacted notes locally in this browser only</span>
          </label>
          <button type="button" className="mbpn-btn mbpn-btn--danger" onClick={onPurgeAll}>
            <Trash2 size={14} aria-hidden="true" />
            <span>Purge local data</span>
          </button>
        </div>

        {storageWarning && (
          <div className="mbpn-alert mbpn-alert--warning" role="status">
            {storageWarning}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mbpn-form" noValidate>
          <div className="mbpn-grid mbpn-grid--2">
            <div className="mbpn-field">
              <label htmlFor="mbpn-note-title">Note title</label>
              <input
                id="mbpn-note-title"
                value={noteForm.title}
                onChange={(e) => setNoteForm((v) => ({ ...v, title: e.target.value }))}
                placeholder="e.g. Confirm e-Khata spelling with ward office"
              />
            </div>
            <div className="mbpn-field">
              <label htmlFor="mbpn-note-stage">Workflow stage</label>
              <select
                id="mbpn-note-stage"
                value={noteForm.stageId}
                onChange={(e) => setNoteForm((v) => ({ ...v, stageId: e.target.value }))}
              >
                {workflow.stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.order}. {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="mbpn-field">
              <label htmlFor="mbpn-note-ref">Masked reference alias (optional)</label>
              <input
                id="mbpn-note-ref"
                value={noteForm.maskedReference}
                onChange={(e) => setNoteForm((v) => ({ ...v, maskedReference: e.target.value }))}
                placeholder="e.g. PLAN-2026-XX"
              />
            </div>
            <div className="mbpn-field">
              <label htmlFor="mbpn-note-date">Personal reminder date (optional)</label>
              <input
                id="mbpn-note-date"
                type="date"
                value={noteForm.targetDate}
                onChange={(e) => setNoteForm((v) => ({ ...v, targetDate: e.target.value }))}
              />
            </div>
          </div>

          <div className="mbpn-field">
            <label htmlFor="mbpn-note-summary">Preparation note (auto-redacted)</label>
            <textarea
              id="mbpn-note-summary"
              rows={3}
              value={noteForm.summary}
              onChange={(e) => setNoteForm((v) => ({ ...v, summary: e.target.value }))}
              placeholder="Write factual follow-up tasks without personal IDs or phone numbers."
            />
          </div>

          {formErrors.length > 0 && (
            <div className="mbpn-alert mbpn-alert--error" role="alert">
              <ul>
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {formSuccess && (
            <div className="mbpn-alert mbpn-alert--success" role="status">
              {formSuccess}
            </div>
          )}

          <button type="submit" className="mbpn-btn mbpn-btn--primary">
            Add local preparation note
          </button>
        </form>

        {localState.notes.length === 0 ? (
          <p className="mbpn-muted">No local preparation notes added yet.</p>
        ) : (
          <ul className="mbpn-list">
            {localState.notes.map((note) => (
              <li key={note.id} className="mbpn-list__item">
                <div className="mbpn-list__head">
                  <strong>
                    {note.title}
                    {note.maskedReference ? ` (${note.maskedReference})` : ''}
                  </strong>
                  <button
                    type="button"
                    className="mbpn-btn mbpn-btn--ghost"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label={`Delete local note: ${note.title}`}
                  >
                    Remove
                  </button>
                </div>
                <p>{note.summary}</p>
                <p className="mbpn-muted">
                  Stage: {note.stageId}
                  {note.targetDate ? ` · Reminder: ${note.targetDate}` : ''}
                  {note.redactionApplied ? ' · Auto-redacted' : ''}
                  {' · Local draft only (not submitted)'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mbpn-card" aria-labelledby="mbpn-export-heading">
        <h3 id="mbpn-export-heading">Safe redacted exports</h3>
        <p className="mbpn-muted">
          Export your customized stage summary and redacted local notes. CSV cells are protected
          against spreadsheet formula injection.
        </p>
        <div className="mbpn-actions">
          <button type="button" className="mbpn-btn mbpn-btn--primary" onClick={() => onExport('json')}>
            <Download size={14} aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button type="button" className="mbpn-btn mbpn-btn--secondary" onClick={() => onExport('csv')}>
            <Download size={14} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button type="button" className="mbpn-btn mbpn-btn--secondary" onClick={() => onExport('txt')}>
            <Download size={14} aria-hidden="true" />
            <span>Export TXT</span>
          </button>
        </div>
      </section>

      <section className="mbpn-card" aria-labelledby="mbpn-companion-heading">
        <h3 id="mbpn-companion-heading">Companion Civic Help Setu guides</h3>
        <ul className="mbpn-bullets">
          {COMPANION_LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href} className="mbpn-official-link">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function GlossaryPanel() {
  const [termFilter, setTermFilter] = useState('');
  const q = termFilter.trim().toLowerCase();
  const filtered = q
    ? GLOSSARY_TERMS.filter(
        (entry) =>
          entry.term.toLowerCase().includes(q) || entry.plain.toLowerCase().includes(q)
      )
    : GLOSSARY_TERMS;

  return (
    <section className="mbpn-card" aria-labelledby="mbpn-glossary-heading">
      <h3 id="mbpn-glossary-heading">Plain-language building permit glossary</h3>
      <div className="mbpn-field">
        <label htmlFor="mbpn-glossary-filter">Filter glossary terms</label>
        <input
          id="mbpn-glossary-filter"
          type="search"
          value={termFilter}
          onChange={(e) => setTermFilter(e.target.value)}
          placeholder="Search CC, OC, BUP, IOD, FAR, plinth..."
        />
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching glossary term"
          message="Try searching for CC, OC, BUP, IOD, FAR, or deemed approval."
          actionLabel="Clear filter"
          onAction={() => setTermFilter('')}
          compact
        />
      ) : (
        <dl className="mbpn-glossary">
          {filtered.map((entry) => (
            <div key={entry.term} className="mbpn-glossary__item">
              <dt>{entry.term}</dt>
              <dd>{entry.plain}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
