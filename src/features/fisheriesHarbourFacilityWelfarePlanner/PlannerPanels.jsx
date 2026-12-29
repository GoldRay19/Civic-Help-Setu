/**
 * @file PlannerPanels.jsx
 * @description Tab panel components for the Fisheries Harbour Facility Access and
 * Welfare Service Planner (#7493). Strictly separates official reference records
 * from unverified citizen community observations.
 */

import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_MATRIX,
  EMERGENCY_CONTACTS,
  ESCALATION_LADDER,
  FACILITY_STATUS_META,
  GLOSSARY_ITEMS,
  HARBOUR_CATALOG,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  ROLE_PROFILES,
  SERVICE_ITEMS,
} from './catalog.js';
import {
  getSafeSourceHref,
  getSafeTelHref,
  redactSensitiveText,
} from './privacy.js';
import {
  COMMUNITY_CATEGORIES,
  CORRECTION_ISSUE_TYPES,
  FRESHNESS_META,
  PROVENANCE_META,
  REVIEW_STATE_META,
  SERVICE_DOMAINS,
} from './schema.js';

function Badge({ meta, fallbackLabel = 'Unknown', className = '' }) {
  const tone = meta?.tone || 'muted';
  const symbol = meta?.symbol ? `${meta.symbol} ` : '';
  const label = meta?.label || fallbackLabel;
  return (
    <span className={`fhfwp-badge fhfwp-badge--${tone} ${className}`.trim()}>
      {symbol}
      {label}
    </span>
  );
}

export function ServicePlannerPanel({
  workspace,
  jurisdictionId,
  onJurisdictionChange,
  onHarbourChange,
  roleId,
  onRoleChange,
  selectedServiceIds,
  onToggleService,
  communityCount,
}) {
  const harboursForJurisdiction = HARBOUR_CATALOG.filter(
    (item) => item.jurisdictionId === jurisdictionId
  );

  return (
    <div className="fhfwp-stack">
      <section className="fhfwp-card" aria-labelledby="fhfwp-config-heading">
        <div className="fhfwp-card-head">
          <h2 id="fhfwp-config-heading">1. Configure Your Harbour &amp; Role Plan</h2>
          <span className="fhfwp-segregation-chip">
            Official refs: {workspace.officialCatalogCounts.harbours} harbours ·{' '}
            {workspace.officialCatalogCounts.services} services · Separate unverified notes:{' '}
            {communityCount}
          </span>
        </div>

        <div className="fhfwp-form-grid">
          <label className="fhfwp-field">
            <span>Coastal State / UT</span>
            <select
              value={jurisdictionId}
              onChange={(e) => onJurisdictionChange(e.target.value)}
            >
              {JURISDICTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label className="fhfwp-field">
            <span>Reference Harbour Profile (Illustrative)</span>
            <select
              value={workspace.harbour.id}
              onChange={(e) => onHarbourChange(e.target.value)}
            >
              {(harboursForJurisdiction.length
                ? harboursForJurisdiction
                : HARBOUR_CATALOG
              ).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.maskedCode} — {item.name}
                </option>
              ))}
            </select>
          </label>

          <label className="fhfwp-field">
            <span>Your Harbour Role</span>
            <select value={roleId} onChange={(e) => onRoleChange(e.target.value)}>
              {ROLE_PROFILES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="fhfwp-muted">
          Selected profile hint: {workspace.role.primaryIdHint}.{' '}
          <strong>Do not enter real vessel IDs, Aadhaar, or phone numbers.</strong>
        </p>

        <fieldset className="fhfwp-fieldset">
          <legend>Focus Facility &amp; Welfare Needs (optional filter)</legend>
          <div className="fhfwp-chip-grid">
            {SERVICE_ITEMS.map((svc) => {
              const active = selectedServiceIds.includes(svc.id);
              const eligible = svc.roles.includes(roleId);
              return (
                <label
                  key={svc.id}
                  className={`fhfwp-check-chip${active ? ' is-selected' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => onToggleService(svc.id)}
                  />
                  <span>
                    {svc.title}
                    {!eligible ? ' (other role — check locally)' : ''}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </section>

      {workspace.jurisdiction.isUnverifiedFallback && (
        <div className="fhfwp-alert fhfwp-alert--warning" role="alert">
          <strong>Unverified Fallback Jurisdiction Active:</strong> Local harbour boards,
          fee tariffs, welfare rules, and seasonal fishing ban windows for this state/UT are
          not confirmed in this planner. Do not treat sample guidance as confirmed law.
        </div>
      )}

      {workspace.jurisdiction.jurisdictionSplit && (
        <div className="fhfwp-alert fhfwp-alert--info" role="note">
          <strong>Jurisdiction Split Note:</strong> {workspace.jurisdiction.splitExplanation}
        </div>
      )}

      <section className="fhfwp-card" aria-labelledby="fhfwp-provenance-heading">
        <div className="fhfwp-card-head">
          <h2 id="fhfwp-provenance-heading">
            2. Active Reference Record &amp; Provenance
          </h2>
          <div className="fhfwp-badges">
            <Badge meta={PROVENANCE_META[workspace.harbour.provenance]} />
            <Badge meta={REVIEW_STATE_META[workspace.harbour.reviewState]} />
          </div>
        </div>

        <dl className="fhfwp-kv-grid">
          <div>
            <dt>Masked Reference</dt>
            <dd>{workspace.harbour.maskedCode}</dd>
          </div>
          <div>
            <dt>Managing Authorities</dt>
            <dd>{workspace.harbour.managingBody}</dd>
          </div>
          <div>
            <dt>Harbour Tariff Status</dt>
            <dd>Unavailable — confirm printed tariff board offline</dd>
          </div>
          <div>
            <dt>Seasonal Ban Guidance</dt>
            <dd>{workspace.jurisdiction.banWindowNote}</dd>
          </div>
        </dl>
        <p className="fhfwp-muted">{workspace.harbour.feeNote}</p>
        <div className="fhfwp-facility-row">
          {Object.entries(workspace.harbour.facilities).map(([key, status]) => (
            <div key={key} className="fhfwp-mini-card">
              <span className="fhfwp-mini-label">{key.replaceAll('_', ' ')}</span>
              <Badge meta={FACILITY_STATUS_META[status]} fallbackLabel={status} />
            </div>
          ))}
        </div>
      </section>

      <section className="fhfwp-card" aria-labelledby="fhfwp-conflicts-heading">
        <div className="fhfwp-card-head">
          <h2 id="fhfwp-conflicts-heading">
            3. Missing Data, Conflicts &amp; Review Flags ({workspace.conflicts.length})
          </h2>
        </div>
        {workspace.conflicts.length === 0 ? (
          <p className="fhfwp-muted">No review flags triggered for this selection.</p>
        ) : (
          <ul className="fhfwp-flag-list">
            {workspace.conflicts.map((flag) => (
              <li
                key={flag.id}
                className={`fhfwp-flag fhfwp-flag--${flag.severity}`}
              >
                <div className="fhfwp-flag-head">
                  <strong>{flag.title}</strong>
                  <span className="fhfwp-badges">
                    <span className={`fhfwp-badge fhfwp-badge--${flag.severity === 'high' ? 'danger' : flag.severity === 'medium' ? 'warning' : 'muted'}`}>
                      {flag.severity.toUpperCase()}
                    </span>
                    <Badge meta={REVIEW_STATE_META[flag.reviewState]} />
                  </span>
                </div>
                <p>{flag.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="fhfwp-card" aria-labelledby="fhfwp-workflow-heading">
        <h2 id="fhfwp-workflow-heading">4. Five-Stage Traceable Citizen Workflow</h2>
        <ol className="fhfwp-stage-list">
          {workspace.stages.map((stage) => (
            <li key={stage.id} className="fhfwp-stage-card">
              <div className="fhfwp-stage-head">
                <div>
                  <span className="fhfwp-stage-num">Stage {stage.order}</span>
                  <h3>{stage.title}</h3>
                </div>
                {stage.authority && (
                  <span className="fhfwp-authority-pill">{stage.authority.label}</span>
                )}
              </div>
              <p>{stage.summary}</p>
              <p className="fhfwp-muted">
                <strong>Exit check:</strong> {stage.exitCheck}
              </p>
              {stage.services.length > 0 && (
                <div className="fhfwp-stage-items">
                  <strong>Mapped Services:</strong>
                  <ul>
                    {stage.services.map((svc) => (
                      <li key={svc.id}>
                        <span>{svc.title}</span>{' '}
                        <Badge
                          meta={FRESHNESS_META[svc.sourceFreshness.status]}
                          className="fhfwp-inline-badge"
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {stage.documents.length > 0 && (
                <p className="fhfwp-muted">
                  <strong>Key documents ({stage.documents.length}):</strong>{' '}
                  {stage.documents.map((doc) => doc.label).join(' · ')}
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function FacilitiesCatalogPanel({
  domainFilter,
  onDomainFilterChange,
  roleFilter,
  onRoleFilterChange,
  catalogQuery,
  onCatalogQueryChange,
  onResetFilters,
  filteredServices,
  harbour,
}) {
  return (
    <div className="fhfwp-stack">
      <section className="fhfwp-card">
        <h2>Harbour Facilities &amp; Welfare Catalogue</h2>
        <p className="fhfwp-muted">
          Official/illustrative planning catalogue only. Unverified community observations
          are excluded from this list and its counts.
        </p>

        <div className="fhfwp-form-grid">
          <label className="fhfwp-field">
            <span>Search services</span>
            <input
              type="search"
              value={catalogQuery}
              onChange={(e) => onCatalogQueryChange(e.target.value)}
              placeholder="e.g., ice, berthing, insurance, vendor"
            />
          </label>
          <label className="fhfwp-field">
            <span>Domain</span>
            <select
              value={domainFilter}
              onChange={(e) => onDomainFilterChange(e.target.value)}
            >
              <option value="all">All domains</option>
              <option value={SERVICE_DOMAINS.FACILITY_ACCESS}>
                Harbour Facility Access
              </option>
              <option value={SERVICE_DOMAINS.WELFARE_SERVICE}>
                Welfare Services
              </option>
            </select>
          </label>
          <label className="fhfwp-field">
            <span>Role filter</span>
            <select
              value={roleFilter}
              onChange={(e) => onRoleFilterChange(e.target.value)}
            >
              <option value="all">All harbour roles</option>
              {ROLE_PROFILES.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {filteredServices.length === 0 ? (
          <EmptyState
            title="No matching services"
            message="No catalogue items match your current search and filter selection."
            actionLabel="Reset filters"
            onAction={onResetFilters}
            compact
          />
        ) : (
          <div className="fhfwp-card-grid">
            {filteredServices.map((svc) => {
              const facStatus = svc.facilityKey
                ? harbour.facilities[svc.facilityKey]
                : null;
              return (
                <article key={svc.id} className="fhfwp-item-card">
                  <div className="fhfwp-item-head">
                    <h3>{svc.title}</h3>
                    <Badge
                      meta={
                        svc.domain === SERVICE_DOMAINS.FACILITY_ACCESS
                          ? { label: 'Facility Access', tone: 'info' }
                          : { label: 'Welfare Service', tone: 'success' }
                      }
                    />
                  </div>
                  <p>{svc.summary}</p>
                  {facStatus && (
                    <p className="fhfwp-meta-line">
                      <strong>Reference status ({harbour.maskedCode}):</strong>{' '}
                      <Badge meta={FACILITY_STATUS_META[facStatus]} />
                    </p>
                  )}
                  <p className="fhfwp-uncertainty">
                    <strong>Uncertainty note:</strong> {svc.uncertaintyNote}
                  </p>
                  <p className="fhfwp-muted">
                    Authority tier:{' '}
                    {AUTHORITY_MATRIX.find((a) => a.tier === svc.authorityTier)?.label ||
                      svc.authorityTier}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function ChecklistPrintPanel({
  workspace,
  checkedDocIds,
  onToggleDoc,
  compactPrint,
  onToggleCompactPrint,
  onPrint,
  csvPreview,
  onGenerateCsv,
  jsonPreview,
  onGenerateJson,
  noteDraft,
  onNoteDraftChange,
  noteErrors,
  onAddNote,
  planNotes,
  onDeleteNote,
}) {
  const redactionPreview = redactSensitiveText(noteDraft.note);

  return (
    <div className={`fhfwp-stack${compactPrint ? ' fhfwp-print-compact' : ''}`}>
      <section className="fhfwp-card">
        <div className="fhfwp-card-head">
          <div>
            <h2>Document &amp; Desk-Readiness Checklist</h2>
            <p className="fhfwp-muted">
              Role: <strong>{workspace.role.label}</strong> · Progress:{' '}
              <strong>
                {workspace.checkedCount}/{workspace.roleChecklist.length} (
                {workspace.completionPct}%)
              </strong>
            </p>
          </div>
          <div className="fhfwp-actions-row fhfwp-no-print">
            <label className="fhfwp-inline-toggle">
              <input
                type="checkbox"
                checked={compactPrint}
                onChange={(e) => onToggleCompactPrint(e.target.checked)}
              />
              <span>Compact print layout</span>
            </label>
            <button type="button" className="fhfwp-btn" onClick={onPrint}>
              Print Plan
            </button>
          </div>
        </div>

        <div
          className="fhfwp-progress"
          role="progressbar"
          aria-valuenow={workspace.completionPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Checklist readiness progress"
        >
          <div
            className="fhfwp-progress-fill"
            style={{ width: `${workspace.completionPct}%` }}
          />
        </div>

        <ul className="fhfwp-checklist">
          {workspace.roleChecklist.map((doc) => {
            const checked = checkedDocIds.includes(doc.id);
            return (
              <li key={doc.id} className={checked ? 'is-checked' : ''}>
                <label>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(doc.id)}
                  />
                  <span>
                    <strong>{doc.label}</strong>
                    <small>{doc.note}</small>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="fhfwp-card fhfwp-no-print">
        <h3>Local Visit Reminders (Auto-Redacted, Zero PII)</h3>
        <form className="fhfwp-form-stack" onSubmit={onAddNote} noValidate>
          <div className="fhfwp-form-grid">
            <label className="fhfwp-field">
              <span>Planned Desk Date (optional)</span>
              <input
                type="date"
                value={noteDraft.plannedDate}
                onChange={(e) =>
                  onNoteDraftChange({ ...noteDraft, plannedDate: e.target.value })
                }
              />
              {noteErrors.plannedDate && (
                <span className="fhfwp-error">{noteErrors.plannedDate}</span>
              )}
            </label>
            <label className="fhfwp-field">
              <span>Masked Reference Code (optional)</span>
              <input
                type="text"
                placeholder="e.g., MH-HDK-***12"
                value={noteDraft.maskedToken}
                onChange={(e) =>
                  onNoteDraftChange({ ...noteDraft, maskedToken: e.target.value })
                }
              />
              {noteErrors.maskedToken && (
                <span className="fhfwp-error">{noteErrors.maskedToken}</span>
              )}
            </label>
          </div>
          <label className="fhfwp-field">
            <span>Reminder Note</span>
            <textarea
              rows={2}
              value={noteDraft.note}
              onChange={(e) => onNoteDraftChange({ ...noteDraft, note: e.target.value })}
              placeholder="e.g., Confirm printed ice-plant tariff notice at committee counter."
            />
            {noteErrors.note && <span className="fhfwp-error">{noteErrors.note}</span>}
          </label>
          {redactionPreview.redactions.length > 0 && (
            <p className="fhfwp-alert fhfwp-alert--warning" role="status">
              Auto-redaction preview active ({redactionPreview.redactions.join(', ')}):
              sensitive values will be stripped before saving locally.
            </p>
          )}
          <button type="submit" className="fhfwp-btn fhfwp-btn--primary">
            Save local reminder
          </button>
        </form>

        {planNotes.length > 0 && (
          <ul className="fhfwp-note-list">
            {planNotes.map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong>
                    {entry.plannedDate || 'Unscheduled'}
                    {entry.maskedToken ? ` · ${entry.maskedToken}` : ''}
                  </strong>
                  <p>{entry.note}</p>
                </div>
                <button
                  type="button"
                  className="fhfwp-btn fhfwp-btn--ghost"
                  onClick={() => onDeleteNote(entry.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="fhfwp-card fhfwp-no-print">
        <h3>Safe Local Exports</h3>
        <p className="fhfwp-muted">
          CSV exports neutralize spreadsheet formula prefixes (CWE-1236). JSON exports keep
          unverified community reports strictly segregated with <code>isOfficialFact: false</code>.
        </p>
        <div className="fhfwp-actions-row">
          <button type="button" className="fhfwp-btn" onClick={onGenerateCsv}>
            Preview CSV Export
          </button>
          <button type="button" className="fhfwp-btn" onClick={onGenerateJson}>
            Preview JSON Export
          </button>
        </div>
        {csvPreview && (
          <pre className="fhfwp-code-preview" aria-label="CSV export preview">
            {csvPreview}
          </pre>
        )}
        {jsonPreview && (
          <pre className="fhfwp-code-preview" aria-label="JSON export preview">
            {jsonPreview}
          </pre>
        )}
      </section>
    </div>
  );
}

export function SourcesFreshnessPanel({
  catalogHealth,
  filteredSources,
  sourceQuery,
  onSourceQueryChange,
  tierFilter,
  onTierFilterChange,
  statusFilter,
  onStatusFilterChange,
  onResetFilters,
  corrDraft,
  onCorrDraftChange,
  corrErrors,
  corrFeedback,
  onSubmitCorrection,
  correctionDrafts,
}) {
  return (
    <div className="fhfwp-stack">
      <section className="fhfwp-card">
        <h2>Official Source Register &amp; Freshness Tracking</h2>
        <p className="fhfwp-muted">
          Only HTTPS URLs on allowlisted <code>.gov.in</code> / <code>.nic.in</code> domains
          are accepted. Thresholds: verified ≤90 days, aging 91–180 days, stale &gt;180 days.
        </p>

        <div className="fhfwp-stat-grid">
          <div className="fhfwp-stat">
            <span>Total Official</span>
            <strong>{catalogHealth.totalOfficialSources}</strong>
          </div>
          {Object.entries(catalogHealth.counts).map(([key, value]) => (
            <div key={key} className="fhfwp-stat">
              <span>{FRESHNESS_META[key]?.label || key}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>

        <div className="fhfwp-form-grid">
          <label className="fhfwp-field">
            <span>Search sources</span>
            <input
              type="search"
              value={sourceQuery}
              onChange={(e) => onSourceQueryChange(e.target.value)}
              placeholder="e.g., NFDP, PMMSY, Kerala"
            />
          </label>
          <label className="fhfwp-field">
            <span>Authority tier</span>
            <select
              value={tierFilter}
              onChange={(e) => onTierFilterChange(e.target.value)}
            >
              <option value="all">All tiers</option>
              {AUTHORITY_MATRIX.map((item) => (
                <option key={item.tier} value={item.tier}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="fhfwp-field">
            <span>Freshness state</span>
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
            >
              <option value="all">All states</option>
              {Object.entries(FRESHNESS_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {filteredSources.length === 0 ? (
          <EmptyState
            title="No sources match"
            message="Adjust or reset filters to view official fisheries portals."
            actionLabel="Reset filters"
            onAction={onResetFilters}
            compact
          />
        ) : (
          <ul className="fhfwp-source-list">
            {filteredSources.map((src) => {
              const safeHref = getSafeSourceHref(src.url);
              return (
                <li key={src.id} className="fhfwp-source-card">
                  <div className="fhfwp-source-head">
                    <div>
                      <h3>{src.title}</h3>
                      <p className="fhfwp-muted">
                        {src.authority} · Verified: {src.lastVerifiedDate || 'Unavailable'}
                      </p>
                    </div>
                    <div className="fhfwp-badges">
                      <Badge meta={FRESHNESS_META[src.freshness.status]} />
                      <Badge meta={REVIEW_STATE_META[src.freshness.reviewState]} />
                    </div>
                  </div>
                  <p>{src.summary}</p>
                  <p className="fhfwp-muted">{src.freshness.reason}</p>
                  {safeHref ? (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="fhfwp-link"
                    >
                      Open official portal ({safeHref}) ↗
                    </a>
                  ) : (
                    <span className="fhfwp-badge fhfwp-badge--muted">
                      — No verified public URL available
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="fhfwp-card">
        <h3>Flag Outdated or Conflicting Source (Local Stewardship Draft)</h3>
        <form className="fhfwp-form-stack" onSubmit={onSubmitCorrection} noValidate>
          <div className="fhfwp-form-grid">
            <label className="fhfwp-field">
              <span>Source Record</span>
              <select
                value={corrDraft.sourceId}
                onChange={(e) =>
                  onCorrDraftChange({ ...corrDraft, sourceId: e.target.value })
                }
              >
                {OFFICIAL_SOURCES.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
              {corrErrors.sourceId && (
                <span className="fhfwp-error">{corrErrors.sourceId}</span>
              )}
            </label>
            <label className="fhfwp-field">
              <span>Issue Type</span>
              <select
                value={corrDraft.issueType}
                onChange={(e) =>
                  onCorrDraftChange({ ...corrDraft, issueType: e.target.value })
                }
              >
                {CORRECTION_ISSUE_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              {corrErrors.issueType && (
                <span className="fhfwp-error">{corrErrors.issueType}</span>
              )}
            </label>
          </div>
          <label className="fhfwp-field">
            <span>Official Evidence URL (.gov.in / .nic.in HTTPS only)</span>
            <input
              type="url"
              value={corrDraft.evidenceUrl}
              onChange={(e) =>
                onCorrDraftChange({ ...corrDraft, evidenceUrl: e.target.value })
              }
              placeholder="https://dof.gov.in/..."
            />
            {corrErrors.evidenceUrl && (
              <span className="fhfwp-error">{corrErrors.evidenceUrl}</span>
            )}
          </label>
          <label className="fhfwp-field">
            <span>What needs review?</span>
            <textarea
              rows={3}
              value={corrDraft.description}
              onChange={(e) =>
                onCorrDraftChange({ ...corrDraft, description: e.target.value })
              }
              placeholder="Describe the discrepancy or outdated rule without personal data."
            />
            {corrErrors.description && (
              <span className="fhfwp-error">{corrErrors.description}</span>
            )}
          </label>
          <button type="submit" className="fhfwp-btn fhfwp-btn--primary">
            Save correction draft locally
          </button>
          {corrFeedback && (
            <p className="fhfwp-alert fhfwp-alert--info" role="status">
              {corrFeedback}
            </p>
          )}
        </form>
        {correctionDrafts.length > 0 && (
          <ul className="fhfwp-note-list">
            {correctionDrafts.map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong>
                    {entry.issueType.replaceAll('_', ' ')} — {entry.sourceId}
                  </strong>
                  <p>{entry.description}</p>
                  <small className="fhfwp-muted">Local draft · Not submitted online</small>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function CommunityReportsPanel({
  communityReports,
  communityDraft,
  onCommunityDraftChange,
  communityErrors,
  communityFeedback,
  onSubmitCommunityReport,
  onDeleteCommunityReport,
}) {
  const redactionPreview = redactSensitiveText(communityDraft.summary);

  return (
    <div className="fhfwp-stack fhfwp-community-zone">
      <div className="fhfwp-alert fhfwp-alert--amber" role="note">
        <strong>Strictly Separated — Unverified Community Reports:</strong> Citizen notes
        saved here are stored under a separate local key, NEVER merged into official
        catalogue counts, and always tagged <code>isOfficialFact: false</code>. Do not
        treat them as confirmed closures, tariffs, or official eligibility rules.
      </div>

      <section className="fhfwp-card fhfwp-card--amber">
        <h2>Log an Unverified Harbour Observation</h2>
        <form className="fhfwp-form-stack" onSubmit={onSubmitCommunityReport} noValidate>
          <div className="fhfwp-form-grid">
            <label className="fhfwp-field">
              <span>Reference Harbour</span>
              <select
                value={communityDraft.harbourId}
                onChange={(e) =>
                  onCommunityDraftChange({
                    ...communityDraft,
                    harbourId: e.target.value,
                  })
                }
              >
                {HARBOUR_CATALOG.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.maskedCode} — {item.name}
                  </option>
                ))}
              </select>
              {communityErrors.harbourId && (
                <span className="fhfwp-error">{communityErrors.harbourId}</span>
              )}
            </label>
            <label className="fhfwp-field">
              <span>Category</span>
              <select
                value={communityDraft.category}
                onChange={(e) =>
                  onCommunityDraftChange({
                    ...communityDraft,
                    category: e.target.value,
                  })
                }
              >
                {COMMUNITY_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              {communityErrors.category && (
                <span className="fhfwp-error">{communityErrors.category}</span>
              )}
            </label>
            <label className="fhfwp-field">
              <span>Observed Date</span>
              <input
                type="date"
                value={communityDraft.observedDate}
                onChange={(e) =>
                  onCommunityDraftChange({
                    ...communityDraft,
                    observedDate: e.target.value,
                  })
                }
              />
              {communityErrors.observedDate && (
                <span className="fhfwp-error">{communityErrors.observedDate}</span>
              )}
            </label>
          </div>

          <label className="fhfwp-field">
            <span>Masked Reference (optional — e.g., MH-HDK-***42)</span>
            <input
              type="text"
              value={communityDraft.maskedRef}
              onChange={(e) =>
                onCommunityDraftChange({
                  ...communityDraft,
                  maskedRef: e.target.value,
                })
              }
              placeholder="MH-HDK-***42"
            />
            {communityErrors.maskedRef && (
              <span className="fhfwp-error">{communityErrors.maskedRef}</span>
            )}
          </label>

          <label className="fhfwp-field">
            <span>Observation Summary (personal data is auto-redacted)</span>
            <textarea
              rows={3}
              value={communityDraft.summary}
              onChange={(e) =>
                onCommunityDraftChange({
                  ...communityDraft,
                  summary: e.target.value,
                })
              }
              placeholder="Describe facility access or queue conditions without names, phone numbers, GPS, or boat IDs."
            />
            {communityErrors.summary && (
              <span className="fhfwp-error">{communityErrors.summary}</span>
            )}
          </label>

          {redactionPreview.redactions.length > 0 && (
            <p className="fhfwp-alert fhfwp-alert--warning" role="status">
              Auto-redaction detected ({redactionPreview.redactions.join(', ')}) — sensitive
              details will be replaced with <code>[REDACTED-*]</code> markers locally.
            </p>
          )}

          <button type="submit" className="fhfwp-btn fhfwp-btn--amber">
            Save unverified local note
          </button>
          {communityFeedback && (
            <p className="fhfwp-alert fhfwp-alert--amber" role="status">
              {communityFeedback}
            </p>
          )}
        </form>
      </section>

      <section className="fhfwp-card fhfwp-card--amber">
        <h3>Saved Unverified Notes ({communityReports.length})</h3>
        {communityReports.length === 0 ? (
          <EmptyState
            title="No unverified citizen notes saved"
            message="Community observations stay strictly separate from official harbour reference counts."
            compact
          />
        ) : (
          <ul className="fhfwp-note-list">
            {communityReports.map((item) => (
              <li key={item.id} className="fhfwp-community-item">
                <div>
                  <div className="fhfwp-badges">
                    <Badge meta={PROVENANCE_META.community_unverified} />
                    <Badge meta={REVIEW_STATE_META.unverified_community_report} />
                    <span className="fhfwp-badge fhfwp-badge--muted">
                      Not Official Fact
                    </span>
                  </div>
                  <p>
                    <strong>
                      {item.observedDate} · {item.category.replaceAll('_', ' ')}
                      {item.maskedRef ? ` · ${item.maskedRef}` : ''}
                    </strong>
                  </p>
                  <p>{item.summary}</p>
                  {item.redactionsApplied?.length > 0 && (
                    <small className="fhfwp-muted">
                      Redacted locally: {item.redactionsApplied.join(', ')}
                    </small>
                  )}
                </div>
                <button
                  type="button"
                  className="fhfwp-btn fhfwp-btn--ghost"
                  onClick={() => onDeleteCommunityReport(item.id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function EscalationGlossaryPanel() {
  return (
    <div className="fhfwp-stack">
      <section className="fhfwp-card fhfwp-card--danger">
        <h2>Emergency Sea-Safety &amp; Harbour Distress Contacts</h2>
        <div className="fhfwp-card-grid">
          {EMERGENCY_CONTACTS.map((contact) => {
            const telHref = getSafeTelHref(contact.number);
            const safeUrl = getSafeSourceHref(contact.sourceUrl);
            return (
              <div key={contact.id} className="fhfwp-item-card">
                <h3>{contact.label}</h3>
                <p>
                  {telHref ? (
                    <a href={telHref} className="fhfwp-phone-link">
                      Call {contact.number}
                    </a>
                  ) : (
                    <strong>{contact.number}</strong>
                  )}{' '}
                  — {contact.note}
                </p>
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fhfwp-link"
                  >
                    Official portal ↗
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="fhfwp-card">
        <h2>Tiered Harbour &amp; Welfare Escalation Ladder</h2>
        <ol className="fhfwp-stage-list">
          {ESCALATION_LADDER.map((tier) => {
            const safeUrl = getSafeSourceHref(tier.sourceUrl);
            return (
              <li key={tier.step} className="fhfwp-stage-card">
                <span className="fhfwp-stage-num">Step {tier.step}</span>
                <h3>{tier.level}</h3>
                <p>
                  <strong>Handles:</strong> {tier.handles}
                </p>
                <p className="fhfwp-muted">
                  <strong>Prepare offline:</strong> {tier.prepare}
                </p>
                <p className="fhfwp-muted">
                  <strong>Channel:</strong> {tier.targetChannel}
                </p>
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fhfwp-link"
                  >
                    Official portal ({safeUrl}) ↗
                  </a>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="fhfwp-card">
        <h2>Authority Matrix</h2>
        <div className="fhfwp-card-grid">
          {AUTHORITY_MATRIX.map((item) => (
            <article key={item.tier} className="fhfwp-item-card">
              <h3>{item.label}</h3>
              <p>{item.role}</p>
              <p className="fhfwp-muted">
                <strong>Typical records:</strong> {item.typicalDocuments.join(', ')}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="fhfwp-card">
        <h2>Plain-Language Glossary</h2>
        <dl className="fhfwp-glossary">
          {GLOSSARY_ITEMS.map((item) => (
            <div key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
