/**
 * @file WorkflowPanels.jsx
 * @description Accessible, modular tab panels for Issue #6925:
 * Street Lighting Failure Mapping and Ward-Level Repair SLA Monitor.
 */

import { useMemo, useState } from 'react';
import { STATE_PROFILES, SYNTHETIC_MAP_SAMPLES } from './catalog.js';
import {
  buildJsonExportPayload,
  buildLocalCorrectionDraft,
  buildPlainTextSummary,
  buildWardSlaSummary,
  evaluateRepairSla,
  filterDocuments,
  filterMapEntries,
  filterSources,
} from './engine.js';
import {
  COMPLAINANT_ROLES,
  CORRIDOR_PRIORITIES,
  FAILURE_SCENARIOS,
  GOVERNANCE_TIERS,
  LOCAL_BODY_TYPES,
  MAP_RECORD_STATUSES,
  RECORD_DATA_KINDS,
  SLA_RECEIPT_OPTIONS,
  TRACKER_STATUSES,
} from './schema.js';

function ExternalOfficialLink({ url, label }) {
  if (!url) {
    return <span className="slfw-muted">No verified official URL available — use offline fallback.</span>;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {label}
      <span className="slfw-sr-only"> (opens official website in a new tab)</span>
    </a>
  );
}

function FreshnessBadge({ freshness }) {
  if (!freshness) return null;
  const cls = `slfw-badge slfw-badge-${freshness.status}`;
  return <span className={cls}>{freshness.label}</span>;
}

export function GuidedRoutingPanel({ plan, answers, onAnswerChange, onJumpToTab }) {
  return (
    <div className="slfw-panel">
      <section className="slfw-card" aria-labelledby="slfw-intake-heading">
        <h2 id="slfw-intake-heading">Guided Decision Intake (No Personal Data Required)</h2>
        <p className="slfw-muted">
          Choose your failure scenario, state/UT, road-owning agency, corridor context, and receipt
          status to see the right 4-tier authority path and official source freshness.
        </p>

        <div className="slfw-grid">
          <div className="slfw-field">
            <label htmlFor="slfw-scenario">Observed Street Lighting Failure</label>
            <select
              id="slfw-scenario"
              value={answers.failureScenario}
              onChange={(e) => onAnswerChange('failureScenario', e.target.value)}
            >
              {FAILURE_SCENARIOS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="slfw-field">
            <label htmlFor="slfw-state">State / Union Territory</label>
            <select
              id="slfw-state"
              value={answers.stateCode}
              onChange={(e) => onAnswerChange('stateCode', e.target.value)}
            >
              {STATE_PROFILES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="slfw-field">
            <label htmlFor="slfw-local-body">Local Body / Road Agency Track</label>
            <select
              id="slfw-local-body"
              value={answers.localBodyType}
              onChange={(e) => onAnswerChange('localBodyType', e.target.value)}
            >
              {LOCAL_BODY_TYPES.map((lb) => (
                <option key={lb.id} value={lb.id}>
                  {lb.label}
                </option>
              ))}
            </select>
          </div>

          <div className="slfw-field">
            <label htmlFor="slfw-corridor">Corridor Priority Context</label>
            <select
              id="slfw-corridor"
              value={answers.corridorPriority}
              onChange={(e) => onAnswerChange('corridorPriority', e.target.value)}
            >
              {CORRIDOR_PRIORITIES.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.label}
                </option>
              ))}
            </select>
          </div>

          <div className="slfw-field">
            <label htmlFor="slfw-role">Reporter Context / Privacy Sensitivity</label>
            <select
              id="slfw-role"
              value={answers.complainantRole}
              onChange={(e) => onAnswerChange('complainantRole', e.target.value)}
            >
              {COMPLAINANT_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="slfw-field">
            <label htmlFor="slfw-receipt">Official Complaint / SLA Receipt Status</label>
            <select
              id="slfw-receipt"
              value={answers.slaReceiptStatus}
              onChange={(e) => onAnswerChange('slaReceiptStatus', e.target.value)}
            >
              {SLA_RECEIPT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="slfw-meta">
          <span>
            Rule version: <strong>{plan.ruleVersion}</strong>
          </span>
          <span>
            Reference date: <strong>{plan.referenceDate}</strong>
          </span>
          <span>
            Corridor note: {plan.corridorNote}
          </span>
        </p>
      </section>

      {plan.alerts.length > 0 && (
        <section aria-labelledby="slfw-alerts-heading">
          <h2 id="slfw-alerts-heading" className="slfw-sr-only">
            Active Safety, Privacy, and Jurisdiction Alerts
          </h2>
          {plan.alerts.map((alert) => (
            <div
              key={alert.id}
              className={`slfw-banner slfw-banner-${alert.tone}`}
              role={alert.tone === 'critical' ? 'alert' : 'note'}
            >
              <strong>{alert.title}</strong>
              <p>{alert.body}</p>
            </div>
          ))}
        </section>
      )}

      <section className="slfw-card" aria-labelledby="slfw-tiers-heading">
        <div className="slfw-item-header">
          <h2 id="slfw-tiers-heading">4-Tier Authority & SLA Responsibility Map</h2>
          <button
            type="button"
            className="slfw-btn"
            onClick={() => onJumpToTab('map')}
          >
            Open Failure Map & SLA Monitor
          </button>
        </div>
        <div className="slfw-grid">
          {plan.authorityTiers.map((item) => (
            <article key={item.tier} className="slfw-item">
              <div className="slfw-item-header">
                <h3>{item.label}</h3>
                <div className="slfw-actions">
                  <span className="slfw-badge">{item.tier.replace('_', ' ')}</span>
                  <FreshnessBadge freshness={item.freshness} />
                </div>
              </div>
              <p>
                <strong>Authority:</strong> {item.authority}
              </p>
              <p className="slfw-muted">{item.responsibility}</p>
              <p className="slfw-muted">
                <strong>SLA reality:</strong> {item.slaNote}
              </p>
              {(item.geography || item.ruleVersion || item.lastVerifiedDate) && (
                <div className="slfw-meta">
                  {item.geography && <span>Geography: {item.geography}</span>}
                  {item.ruleVersion && <span>Rule version: {item.ruleVersion}</span>}
                  <span>Last verified: {item.lastVerifiedDate || 'Not provided'}</span>
                </div>
              )}
              {item.freshness?.requiresFallback && item.fallbackChannel && (
                <p className="slfw-muted" style={{ margin: '0.35rem 0' }}>
                  <strong>Offline / verification fallback:</strong> {item.fallbackChannel}
                </p>
              )}
              <p>
                <ExternalOfficialLink
                  url={item.officialUrl}
                  label={item.officialUrl || 'Visit official authority portal'}
                />
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="slfw-card" aria-labelledby="slfw-escalation-heading">
        <h2 id="slfw-escalation-heading">Safe Escalation Ladder</h2>
        <ol className="slfw-list">
          {plan.escalationSteps.map((step) => (
            <li key={step.level} className="slfw-item">
              <strong>{step.level}</strong>
              <div>{step.target}</div>
              <div className="slfw-muted">When to use: {step.when}</div>
            </li>
          ))}
        </ol>
      </section>

      <section className="slfw-card" aria-labelledby="slfw-related-heading">
        <h2 id="slfw-related-heading">Related Civic Help Setu Guides</h2>
        <ul className="slfw-links">
          {plan.relatedGuides.map((guide) => (
            <li key={guide.path}>
              <a href={guide.path}>{guide.label}</a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function FailureMapSlaPanel({
  plan,
  localMapEntries,
  onAddMapEntry,
  onRemoveMapEntry,
  onUpdateMapStatus,
}) {
  const [showSynthetic, setShowSynthetic] = useState(true);
  const [wardFilter, setWardFilter] = useState('all');
  const [slaFilter, setSlaFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [formState, setFormState] = useState({
    wardLabel: '',
    poleOrFeederLabel: '',
    publicLandmark: '',
    failureType: 'single_pole_dark',
    poleCount: '1',
    reportedDate: plan.referenceDate,
    targetDueDate: '',
    priorClosureDate: '',
    status: 'reported_open',
    maskedRef: '',
    note: '',
  });
  const [formErrors, setFormErrors] = useState([]);
  const [redactionNotice, setRedactionNotice] = useState('');

  const combinedEntries = useMemo(
    () => (showSynthetic ? [...localMapEntries, ...SYNTHETIC_MAP_SAMPLES] : [...localMapEntries]),
    [localMapEntries, showSynthetic],
  );

  const summary = useMemo(
    () => buildWardSlaSummary(combinedEntries, plan.referenceDate),
    [combinedEntries, plan.referenceDate],
  );

  const wardOptions = useMemo(
    () => Array.from(new Set(combinedEntries.map((e) => e.wardLabel))).sort(),
    [combinedEntries],
  );

  const filtered = useMemo(
    () =>
      filterMapEntries(
        combinedEntries,
        { ward: wardFilter, slaCode: slaFilter, dataKind: kindFilter, query: searchQuery },
        plan.referenceDate,
      ),
    [combinedEntries, wardFilter, slaFilter, kindFilter, searchQuery, plan.referenceDate],
  );

  const maxWardPoles = useMemo(
    () => Math.max(1, ...summary.wardBreakdown.map((w) => w.activeDarkPoles)),
    [summary.wardBreakdown],
  );

  function resetFilters() {
    setWardFilter('all');
    setSlaFilter('all');
    setKindFilter('all');
    setSearchQuery('');
  }

  function handleSubmit(event) {
    event.preventDefault();
    const result = onAddMapEntry(formState);
    if (!result.entry) {
      setFormErrors(result.errors || ['Please check required fields.']);
      setRedactionNotice('');
      return;
    }
    setFormErrors([]);
    if (result.redactedKinds.length > 0) {
      setRedactionNotice(
        `Sensitive details automatically redacted before saving locally: ${result.redactedKinds.join(', ')}.`,
      );
    } else {
      setRedactionNotice('Saved locally on this device only. Nothing was transmitted.');
    }
    setFormState((prev) => ({
      ...prev,
      poleOrFeederLabel: '',
      publicLandmark: '',
      maskedRef: '',
      note: '',
    }));
  }

  return (
    <div className="slfw-panel">
      <div className="slfw-banner slfw-banner-warning" role="note">
        <strong>Synthetic demo data vs. local observations</strong>
        <p>
          Civic Help Setu has no live municipal CCMS/SCADA feed. Pre-loaded rows are explicitly
          labelled <strong>Synthetic Demo</strong> to illustrate SLA flags. Any pole or stretch you
          log stays strictly in this browser.
        </p>
      </div>

      <section className="slfw-card" aria-labelledby="slfw-kpi-heading">
        <div className="slfw-item-header">
          <h2 id="slfw-kpi-heading">Ward-Level Repair SLA Snapshot</h2>
          <label className="slfw-check-row">
            <input
              type="checkbox"
              checked={showSynthetic}
              onChange={(e) => setShowSynthetic(e.target.checked)}
            />
            <span>Include synthetic demo records</span>
          </label>
        </div>

        <div className="slfw-kpi-grid">
          <div className="slfw-kpi">
            <span className="slfw-kpi-value">{summary.totalDarkPoles}</span>
            <span className="slfw-kpi-label">Active dark poles ({summary.totalRecords} records)</span>
          </div>
          <div className="slfw-kpi">
            <span className="slfw-kpi-value">{summary.hazardCount}</span>
            <span className="slfw-kpi-label">Immediate hazards (112/1912)</span>
          </div>
          <div className="slfw-kpi">
            <span className="slfw-kpi-value">{summary.overdueCount}</span>
            <span className="slfw-kpi-label">Past official target date</span>
          </div>
          <div className="slfw-kpi">
            <span className="slfw-kpi-value">{summary.prematureClosureCount}</span>
            <span className="slfw-kpi-label">Premature closures (≤14d)</span>
          </div>
          <div className="slfw-kpi">
            <span className="slfw-kpi-value">{summary.repeatCount}</span>
            <span className="slfw-kpi-label">Repeat outages (≤60d)</span>
          </div>
          <div className="slfw-kpi">
            <span className="slfw-kpi-value">{summary.noSlaCount}</span>
            <span className="slfw-kpi-label">No verified target date</span>
          </div>
        </div>

        <h3>Ward Dark-Pole Concentration</h3>
        {summary.wardBreakdown.length === 0 ? (
          <div className="slfw-empty">
            No pole observations yet. Add a non-personal observation below or toggle synthetic demo
            records back on.
          </div>
        ) : (
          <div className="slfw-table-wrap">
            <table className="slfw-table">
              <thead>
                <tr>
                  <th scope="col">Ward / Zone</th>
                  <th scope="col">Active Dark Poles</th>
                  <th scope="col">Overdue</th>
                  <th scope="col">Repeat</th>
                  <th scope="col">Hazards</th>
                </tr>
              </thead>
              <tbody>
                {summary.wardBreakdown.map((ward) => {
                  const pct = Math.round((ward.activeDarkPoles / maxWardPoles) * 100);
                  const fillCls =
                    ward.hazardCount > 0 || ward.overdueCount > 0
                      ? 'slfw-bar-fill slfw-bar-fill-critical'
                      : 'slfw-bar-fill';
                  return (
                    <tr key={ward.wardLabel}>
                      <td>
                        <strong>{ward.wardLabel}</strong>
                        <div className="slfw-bar-track" aria-hidden="true">
                          <div className={fillCls} style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td>{ward.activeDarkPoles}</td>
                      <td>{ward.overdueCount}</td>
                      <td>{ward.repeatCount}</td>
                      <td>{ward.hazardCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="slfw-card" aria-labelledby="slfw-add-map-heading">
        <h2 id="slfw-add-map-heading">Log a Non-Personal Pole / Corridor Observation (Local Only)</h2>
        <p className="slfw-muted">
          Use painted pole stencils or feeder IDs and public landmarks only. Names, phone numbers,
          emails, door numbers, PIN codes, and GPS coordinates are automatically redacted.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="slfw-grid">
            <div className="slfw-field">
              <label htmlFor="slfw-map-ward">Public Ward / Zone Label *</label>
              <input
                id="slfw-map-ward"
                type="text"
                value={formState.wardLabel}
                placeholder="e.g., Ward 14 — North Zone"
                aria-invalid={formErrors.some((e) => e.toLowerCase().includes('ward'))}
                aria-describedby={formErrors.length > 0 ? 'slfw-map-errors' : undefined}
                onChange={(e) => setFormState((p) => ({ ...p, wardLabel: e.target.value }))}
              />
            </div>

            <div className="slfw-field">
              <label htmlFor="slfw-map-pole">Pole Stencil / Feeder Pillar ID *</label>
              <input
                id="slfw-map-pole"
                type="text"
                value={formState.poleOrFeederLabel}
                placeholder="e.g., ST-14A or FP-09"
                aria-invalid={formErrors.some((e) => e.toLowerCase().includes('pole'))}
                aria-describedby={formErrors.length > 0 ? 'slfw-map-errors' : undefined}
                onChange={(e) => setFormState((p) => ({ ...p, poleOrFeederLabel: e.target.value }))}
              />
            </div>

            <div className="slfw-field">
              <label htmlFor="slfw-map-landmark">Public Landmark / Stretch</label>
              <input
                id="slfw-map-landmark"
                type="text"
                value={formState.publicLandmark}
                placeholder="e.g., Transit Stop to School Corner"
                onChange={(e) => setFormState((p) => ({ ...p, publicLandmark: e.target.value }))}
              />
            </div>

            <div className="slfw-field">
              <label htmlFor="slfw-map-failure">Failure Type</label>
              <select
                id="slfw-map-failure"
                value={formState.failureType}
                onChange={(e) => setFormState((p) => ({ ...p, failureType: e.target.value }))}
              >
                {FAILURE_SCENARIOS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="slfw-field">
              <label htmlFor="slfw-map-count">Dark Pole Count</label>
              <input
                id="slfw-map-count"
                type="number"
                min="1"
                max="250"
                value={formState.poleCount}
                onChange={(e) => setFormState((p) => ({ ...p, poleCount: e.target.value }))}
              />
            </div>

            <div className="slfw-field">
              <label htmlFor="slfw-map-reported">Observed / Reported Date (YYYY-MM-DD) *</label>
              <input
                id="slfw-map-reported"
                type="date"
                value={formState.reportedDate}
                aria-invalid={formErrors.some((e) => e.toLowerCase().includes('observed'))}
                aria-describedby={formErrors.length > 0 ? 'slfw-map-errors' : undefined}
                onChange={(e) => setFormState((p) => ({ ...p, reportedDate: e.target.value }))}
              />
            </div>

            <div className="slfw-field">
              <label htmlFor="slfw-map-due">Official Target Date (if on receipt)</label>
              <input
                id="slfw-map-due"
                type="date"
                value={formState.targetDueDate}
                aria-invalid={formErrors.some((e) => e.toLowerCase().includes('target'))}
                aria-describedby={formErrors.length > 0 ? 'slfw-map-errors' : undefined}
                onChange={(e) => setFormState((p) => ({ ...p, targetDueDate: e.target.value }))}
              />
            </div>

            <div className="slfw-field">
              <label htmlFor="slfw-map-closure">Prior Closure Date (for repeat outage)</label>
              <input
                id="slfw-map-closure"
                type="date"
                value={formState.priorClosureDate}
                aria-invalid={formErrors.some((e) => e.toLowerCase().includes('closure'))}
                aria-describedby={formErrors.length > 0 ? 'slfw-map-errors' : undefined}
                onChange={(e) => setFormState((p) => ({ ...p, priorClosureDate: e.target.value }))}
              />
            </div>

            <div className="slfw-field">
              <label htmlFor="slfw-map-status">Observation Status</label>
              <select
                id="slfw-map-status"
                value={formState.status}
                onChange={(e) => setFormState((p) => ({ ...p, status: e.target.value }))}
              >
                {MAP_RECORD_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="slfw-field">
              <label htmlFor="slfw-map-ref">Official Docket ID (masked to last 4)</label>
              <input
                id="slfw-map-ref"
                type="text"
                value={formState.maskedRef}
                placeholder="Optional (auto-masked)"
                onChange={(e) => setFormState((p) => ({ ...p, maskedRef: e.target.value }))}
              />
            </div>
          </div>

          <div className="slfw-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="slfw-map-note">Short Non-Personal Note</label>
            <textarea
              id="slfw-map-note"
              rows={2}
              value={formState.note}
              placeholder="Objective lighting observations only..."
              onChange={(e) => setFormState((p) => ({ ...p, note: e.target.value }))}
            />
          </div>

          {formErrors.length > 0 && (
            <div id="slfw-map-errors" className="slfw-error-text" role="alert">
              {formErrors.map((err) => (
                <div key={err}>{err}</div>
              ))}
            </div>
          )}
          {redactionNotice && (
            <p className="slfw-muted" role="status" aria-live="polite">
              {redactionNotice}
            </p>
          )}

          <div className="slfw-actions" style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="slfw-btn slfw-btn-primary">
              Add Local Pole Observation
            </button>
          </div>
        </form>
      </section>

      <section className="slfw-card" aria-labelledby="slfw-map-list-heading">
        <h2 id="slfw-map-list-heading">Failure Mapping Register ({filtered.length})</h2>
        <div className="slfw-grid" style={{ marginBottom: '0.85rem' }}>
          <div className="slfw-field">
            <label htmlFor="slfw-filter-ward">Filter by Ward</label>
            <select
              id="slfw-filter-ward"
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
            >
              <option value="all">All Wards</option>
              {wardOptions.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
          <div className="slfw-field">
            <label htmlFor="slfw-filter-sla">Filter by SLA State</label>
            <select
              id="slfw-filter-sla"
              value={slaFilter}
              onChange={(e) => setSlaFilter(e.target.value)}
            >
              <option value="all">All SLA States</option>
              <option value="emergency_immediate">Immediate Hazard</option>
              <option value="overdue">Past Official Target</option>
              <option value="premature_closure">Premature Closure</option>
              <option value="due_soon">Due Today / Soon</option>
              <option value="on_track">Within Target</option>
              <option value="no_sla_verified">No Target Date</option>
              <option value="closed_pending_check">Nighttime Check Pending</option>
              <option value="closed_verified">Verified Lit</option>
            </select>
          </div>
          <div className="slfw-field">
            <label htmlFor="slfw-filter-kind">Record Source</label>
            <select
              id="slfw-filter-kind"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
            >
              <option value="all">All Records</option>
              <option value={RECORD_DATA_KINDS.LOCAL_OBSERVATION}>Local User Observations</option>
              <option value={RECORD_DATA_KINDS.SYNTHETIC_SAMPLE}>Synthetic Demo Only</option>
            </select>
          </div>
          <div className="slfw-field">
            <label htmlFor="slfw-filter-map-q">Search Pole / Landmark</label>
            <input
              id="slfw-filter-map-q"
              type="search"
              value={searchQuery}
              placeholder="e.g., ST-14 or School"
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="slfw-empty">
            <p>No observations match your filters.</p>
            <button type="button" className="slfw-btn" onClick={resetFilters}>
              Reset Map Filters
            </button>
          </div>
        ) : (
          <ul className="slfw-list">
            {filtered.map((item) => {
              const isSynthetic = item.dataKind === RECORD_DATA_KINDS.SYNTHETIC_SAMPLE;
              return (
                <li key={item.id} className="slfw-item">
                  <div className="slfw-item-header">
                    <div>
                      <strong>{item.wardLabel}</strong> — <code>{item.poleOrFeederLabel}</code>
                    </div>
                    <div className="slfw-actions">
                      <span className={`slfw-badge slfw-badge-${item.sla.tone}`}>
                        {item.sla.label}
                      </span>
                      <span className="slfw-badge">
                        {isSynthetic ? 'Synthetic Demo' : 'Local Only'}
                      </span>
                    </div>
                  </div>
                  {item.publicLandmark && <div>{item.publicLandmark}</div>}
                  {item.note && <div className="slfw-muted">{item.note}</div>}
                  <div className="slfw-meta">
                    <span>Poles: {item.poleCount}</span>
                    <span>Observed: {item.reportedDate}</span>
                    {item.targetDueDate && <span>Official target: {item.targetDueDate}</span>}
                    {item.priorClosureDate && <span>Prior closure: {item.priorClosureDate}</span>}
                    {item.maskedRef && <span>Ref: {item.maskedRef}</span>}
                  </div>
                  {!isSynthetic && (
                    <div className="slfw-actions" style={{ marginTop: '0.55rem' }}>
                      <label htmlFor={`slfw-status-${item.id}`} className="slfw-sr-only">
                        Update status for {item.poleOrFeederLabel}
                      </label>
                      <select
                        id={`slfw-status-${item.id}`}
                        value={item.status}
                        onChange={(e) => onUpdateMapStatus(item.id, e.target.value)}
                      >
                        {MAP_RECORD_STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="slfw-btn slfw-btn-danger"
                        onClick={() => onRemoveMapEntry(item.id)}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ChecklistAndLifecyclePanel({ plan, checkedDocs, onToggleDoc, onResetDocs }) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const filteredDocs = useMemo(
    () => filterDocuments(plan.requiredDocs, { category, query }),
    [plan.requiredDocs, category, query],
  );

  const completedCount = plan.requiredDocs.filter((d) => checkedDocs.includes(d.id)).length;

  return (
    <div className="slfw-panel">
      <section className="slfw-card" aria-labelledby="slfw-docs-heading">
        <div className="slfw-item-header">
          <div>
            <h2 id="slfw-docs-heading">Document & Evidence Preparation Checklist</h2>
            <p className="slfw-muted">
              {completedCount} of {plan.requiredDocs.length} items marked ready locally.
            </p>
          </div>
          <button type="button" className="slfw-btn" onClick={onResetDocs}>
            Reset Checklist Ticks
          </button>
        </div>

        <div className="slfw-grid" style={{ marginBottom: '0.85rem' }}>
          <div className="slfw-field">
            <label htmlFor="slfw-doc-cat">Filter by Category</label>
            <select
              id="slfw-doc-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">All Categories</option>
              <option value="asset">Asset / Pole ID</option>
              <option value="location">Public Location</option>
              <option value="jurisdiction">Jurisdiction</option>
              <option value="evidence">Observation Evidence</option>
              <option value="safety">Safety</option>
              <option value="sla">SLA Receipt</option>
              <option value="escalation">Escalation</option>
            </select>
          </div>
          <div className="slfw-field">
            <label htmlFor="slfw-doc-q">Search Checklist</label>
            <input
              id="slfw-doc-q"
              type="search"
              value={query}
              placeholder="e.g., pole, receipt, closure"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="slfw-empty">
            <p>No checklist items match your filters.</p>
            <button
              type="button"
              className="slfw-btn"
              onClick={() => {
                setCategory('all');
                setQuery('');
              }}
            >
              Reset Checklist Filters
            </button>
          </div>
        ) : (
          <ul className="slfw-list">
            {filteredDocs.map((doc) => {
              const checked = checkedDocs.includes(doc.id);
              return (
                <li key={doc.id} className="slfw-item">
                  <label className="slfw-check-row" htmlFor={`slfw-check-${doc.id}`}>
                    <input
                      id={`slfw-check-${doc.id}`}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDoc(doc.id)}
                    />
                    <span>
                      <strong>{doc.title}</strong>
                      <span className="slfw-muted" style={{ display: 'block' }}>
                        {doc.detail}
                      </span>
                      <span className="slfw-meta" style={{ display: 'block' }}>
                        Privacy & safety: {doc.privacyTip}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="slfw-card" aria-labelledby="slfw-stages-heading">
        <h2 id="slfw-stages-heading">6-Stage Street Lighting Complaint Lifecycle</h2>
        <ol className="slfw-list">
          {plan.processStages.map((s) => (
            <li key={s.stage} className="slfw-item">
              <strong>
                Stage {s.stage}: {s.title}
              </strong>
              <p className="slfw-muted" style={{ margin: '0.25rem 0 0' }}>
                {s.detail}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="slfw-card" aria-labelledby="slfw-glossary-heading">
        <h2 id="slfw-glossary-heading">Portal Status & SLA Term Glossary</h2>
        <div className="slfw-table-wrap">
          <table className="slfw-table">
            <thead>
              <tr>
                <th scope="col">Status / Term</th>
                <th scope="col">What It Usually Means</th>
                <th scope="col">Suggested Safe Next Step</th>
              </tr>
            </thead>
            <tbody>
              {plan.statusGlossary.map((row) => (
                <tr key={row.code}>
                  <td>
                    <strong>{row.code}</strong>
                  </td>
                  <td>{row.meaning}</td>
                  <td>{row.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function OfficialSourcesPanel({ plan }) {
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [showAllStates, setShowAllStates] = useState(false);

  const pool = showAllStates ? plan.allSources : plan.sources;
  const filtered = useMemo(
    () => filterSources(pool, { tier, status, query }),
    [pool, tier, status, query],
  );

  function resetFilters() {
    setTier('all');
    setStatus('all');
    setQuery('');
  }

  return (
    <div className="slfw-panel">
      <section className="slfw-card" aria-labelledby="slfw-sources-heading">
        <div className="slfw-item-header">
          <div>
            <h2 id="slfw-sources-heading">Official Sources & Provenance Freshness</h2>
            <p className="slfw-muted">
              Verified: {plan.freshnessSummary.verified} | Aging: {plan.freshnessSummary.aging} |
              Stale: {plan.freshnessSummary.stale} | Incomplete: {plan.freshnessSummary.incomplete} |
              Conflicting: {plan.freshnessSummary.conflicting} | Unavailable:{' '}
              {plan.freshnessSummary.unavailable}
            </p>
          </div>
          <label className="slfw-check-row">
            <input
              type="checkbox"
              checked={showAllStates}
              onChange={(e) => setShowAllStates(e.target.checked)}
            />
            <span>Show all states/UTs</span>
          </label>
        </div>

        <div className="slfw-grid" style={{ marginBottom: '0.85rem' }}>
          <div className="slfw-field">
            <label htmlFor="slfw-src-tier">Governance Tier</label>
            <select
              id="slfw-src-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value="all">All Tiers</option>
              <option value={GOVERNANCE_TIERS.CENTRAL}>Central</option>
              <option value={GOVERNANCE_TIERS.STATE}>State / UT</option>
              <option value={GOVERNANCE_TIERS.DISTRICT}>District</option>
              <option value={GOVERNANCE_TIERS.LOCAL_BODY}>Local Body</option>
            </select>
          </div>
          <div className="slfw-field">
            <label htmlFor="slfw-src-status">Freshness / Data Quality</label>
            <select
              id="slfw-src-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="verified">Verified</option>
              <option value="aging">Aging (&gt;90d)</option>
              <option value="stale">Stale (&gt;180d)</option>
              <option value="incomplete">Incomplete</option>
              <option value="conflicting">Conflicting</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
          <div className="slfw-field">
            <label htmlFor="slfw-src-q">Search Sources</label>
            <input
              id="slfw-src-q"
              type="search"
              value={query}
              placeholder="e.g., BMC, MCD, NHAI, RTI"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="slfw-empty">
            <p>No official sources match your current filters.</p>
            <button type="button" className="slfw-btn" onClick={resetFilters}>
              Reset Source Filters
            </button>
          </div>
        ) : (
          <ul className="slfw-list">
            {filtered.map((source) => (
              <li key={source.id} className="slfw-item">
                <div className="slfw-item-header">
                  <strong>{source.title}</strong>
                  <FreshnessBadge freshness={source.freshness} />
                </div>
                <div className="slfw-meta">
                  <span>Authority: {source.authority}</span>
                  <span>Geography: {source.geography}</span>
                  <span>Rule version: {source.ruleVersion}</span>
                  <span>Last verified: {source.lastVerifiedDate || 'Not provided'}</span>
                </div>
                <p className="slfw-muted" style={{ margin: '0.4rem 0' }}>
                  {source.caveat}
                </p>
                {source.freshness.requiresFallback && (
                  <p className="slfw-muted" style={{ margin: '0.2rem 0 0.4rem' }}>
                    <strong>Offline / verification fallback:</strong> {source.fallbackChannel}
                  </p>
                )}
                <div>
                  <ExternalOfficialLink url={source.safeUrl} label={source.safeUrl || ''} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function TrackerAndCorrectionsPanel({
  plan,
  workspaceState,
  onAddTrackerEntry,
  onRemoveTrackerEntry,
}) {
  const [wardCorridor, setWardCorridor] = useState('');
  const [date, setDate] = useState(plan.referenceDate);
  const [targetDueDate, setTargetDueDate] = useState('');
  const [maskedRef, setMaskedRef] = useState('');
  const [status, setStatus] = useState('draft_local');
  const [note, setNote] = useState('');
  const [trackerError, setTrackerError] = useState('');
  const [trackerNotice, setTrackerNotice] = useState('');

  const [exportFormat, setExportFormat] = useState('none');

  const [corrSourceId, setCorrSourceId] = useState(plan.allSources[0]?.id || '');
  const [corrIssueKind, setCorrIssueKind] = useState('outdated_date');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrError, setCorrError] = useState('');
  const [corrDraft, setCorrDraft] = useState(null);

  const exportOutput = useMemo(() => {
    if (exportFormat === 'text') {
      return buildPlainTextSummary(
        plan,
        workspaceState.checkedDocs,
        workspaceState.localMapEntries,
      );
    }
    if (exportFormat === 'json') {
      return JSON.stringify(buildJsonExportPayload(plan, workspaceState), null, 2);
    }
    return '';
  }, [exportFormat, plan, workspaceState]);

  function handleTrackerSubmit(event) {
    event.preventDefault();
    const res = onAddTrackerEntry({
      wardCorridor,
      date,
      targetDueDate,
      maskedRef,
      status,
      note,
    });
    if (!res.entry) {
      setTrackerError(res.error || 'Could not save note.');
      setTrackerNotice('');
      return;
    }
    setTrackerError('');
    setTrackerNotice(
      res.redactedKinds.length > 0
        ? `Saved locally with automatic redaction: ${res.redactedKinds.join(', ')}.`
        : 'Saved locally in this browser only. Nothing was transmitted.',
    );
    setWardCorridor('');
    setMaskedRef('');
    setNote('');
  }

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    const res = buildLocalCorrectionDraft(
      {
        sourceId: corrSourceId,
        issueKind: corrIssueKind,
        summary: corrSummary,
        suggestedUrl: corrUrl,
      },
      plan.referenceDate,
    );
    if (!res.draft) {
      setCorrError(res.error);
      setCorrDraft(null);
      return;
    }
    setCorrError('');
    setCorrDraft(res.draft);
  }

  return (
    <div className="slfw-panel">
      <section className="slfw-card" aria-labelledby="slfw-tracker-heading">
        <h2 id="slfw-tracker-heading">Private Local Follow-Up Tracker (Zero Uploads)</h2>
        <p className="slfw-muted">
          Track masked official docket IDs (last 4 characters only) and repair target dates.
          Personal details and home addresses are automatically redacted.
        </p>

        <form onSubmit={handleTrackerSubmit} noValidate>
          <div className="slfw-grid">
            <div className="slfw-field">
              <label htmlFor="slfw-trk-corridor">Ward / Public Corridor</label>
              <input
                id="slfw-trk-corridor"
                type="text"
                value={wardCorridor}
                placeholder="e.g., Ward 14 — Market Crossing"
                aria-invalid={Boolean(trackerError)}
                aria-describedby={trackerError ? 'slfw-trk-error' : undefined}
                onChange={(e) => setWardCorridor(e.target.value)}
              />
            </div>
            <div className="slfw-field">
              <label htmlFor="slfw-trk-date">Log Date (YYYY-MM-DD)</label>
              <input
                id="slfw-trk-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="slfw-field">
              <label htmlFor="slfw-trk-due">Official Target Date (Optional)</label>
              <input
                id="slfw-trk-due"
                type="date"
                value={targetDueDate}
                onChange={(e) => setTargetDueDate(e.target.value)}
              />
            </div>
            <div className="slfw-field">
              <label htmlFor="slfw-trk-ref">Docket ID (Masked to Last 4)</label>
              <input
                id="slfw-trk-ref"
                type="text"
                value={maskedRef}
                placeholder="Optional"
                onChange={(e) => setMaskedRef(e.target.value)}
              />
            </div>
            <div className="slfw-field">
              <label htmlFor="slfw-trk-status">Progress Stage</label>
              <select
                id="slfw-trk-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {TRACKER_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="slfw-field" style={{ marginTop: '0.7rem' }}>
            <label htmlFor="slfw-trk-note">Short Non-Personal Note</label>
            <textarea
              id="slfw-trk-note"
              rows={2}
              value={note}
              placeholder="Avoid phone numbers, emails, names, or house numbers."
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {trackerError && (
            <div id="slfw-trk-error" className="slfw-error-text" role="alert">
              {trackerError}
            </div>
          )}
          {trackerNotice && (
            <p className="slfw-muted" role="status" aria-live="polite">
              {trackerNotice}
            </p>
          )}

          <div className="slfw-actions" style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="slfw-btn slfw-btn-primary">
              Save Local Tracker Note
            </button>
          </div>
        </form>

        <h3 style={{ marginTop: '1rem' }}>
          Saved Local Notes ({workspaceState.trackerEntries.length})
        </h3>
        {workspaceState.trackerEntries.length === 0 ? (
          <div className="slfw-empty">No local tracker notes saved yet.</div>
        ) : (
          <ul className="slfw-list">
            {workspaceState.trackerEntries.map((entry) => {
              const statusLabel =
                TRACKER_STATUSES.find((s) => s.id === entry.status)?.label || entry.status;
              const sla = evaluateRepairSla(
                {
                  reportedDate: entry.date,
                  targetDueDate: entry.targetDueDate,
                  status: entry.status === 'verified_resolved' ? 'closed_verified' : 'reported_open',
                },
                plan.referenceDate,
              );
              const badgeTone =
                ['sla_overdue', 'premature_closure', 'repeat_escalation'].includes(entry.status)
                  ? 'critical'
                  : sla.tone;
              return (
                <li key={entry.id} className="slfw-item">
                  <div className="slfw-item-header">
                    <strong>{entry.wardCorridor}</strong>
                    <span className={`slfw-badge slfw-badge-${badgeTone}`}>{statusLabel}</span>
                  </div>
                  {entry.note && <div className="slfw-muted">{entry.note}</div>}
                  <div className="slfw-meta">
                    {entry.date && <span>Date: {entry.date}</span>}
                    {entry.targetDueDate && <span>Target: {entry.targetDueDate}</span>}
                    {entry.maskedRef && <span>Ref: {entry.maskedRef}</span>}
                    <span>Local only (not transmitted)</span>
                  </div>
                  <div className="slfw-actions" style={{ marginTop: '0.45rem' }}>
                    <button
                      type="button"
                      className="slfw-btn slfw-btn-danger"
                      onClick={() => onRemoveTrackerEntry(entry.id)}
                    >
                      Remove Note
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="slfw-card" aria-labelledby="slfw-export-heading">
        <h2 id="slfw-export-heading">Safe Summary Export (Local Only)</h2>
        <p className="slfw-muted">
          Export previews strip forbidden personal keys and always mark{' '}
          <code>transmitted: false</code> and <code>officiallyConfirmed: false</code>.
        </p>
        <div className="slfw-actions">
          <button
            type="button"
            className="slfw-btn"
            aria-pressed={exportFormat === 'text'}
            onClick={() => setExportFormat(exportFormat === 'text' ? 'none' : 'text')}
          >
            Preview Plain-Text Summary
          </button>
          <button
            type="button"
            className="slfw-btn"
            aria-pressed={exportFormat === 'json'}
            onClick={() => setExportFormat(exportFormat === 'json' ? 'none' : 'json')}
          >
            Preview Sanitized JSON
          </button>
        </div>
        {exportFormat !== 'none' && (
          <pre
            className="slfw-export-box"
            tabIndex={0}
            aria-label={
              exportFormat === 'json' ? 'Sanitized JSON export preview' : 'Plain-text summary preview'
            }
          >
            {exportOutput}
          </pre>
        )}
      </section>

      <section className="slfw-card" aria-labelledby="slfw-corr-heading">
        <h2 id="slfw-corr-heading">Draft a Source Correction Report (Local Only)</h2>
        <p className="slfw-muted">
          Spot a broken official URL, stale SLA circular, or conflicting road-agency rule? Build a
          redacted report draft here before sharing it manually.
        </p>

        <form onSubmit={handleCorrectionSubmit} noValidate>
          <div className="slfw-grid">
            <div className="slfw-field">
              <label htmlFor="slfw-corr-source">Official Source</label>
              <select
                id="slfw-corr-source"
                value={corrSourceId}
                onChange={(e) => setCorrSourceId(e.target.value)}
              >
                {plan.allSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="slfw-field">
              <label htmlFor="slfw-corr-kind">Issue Type</label>
              <select
                id="slfw-corr-kind"
                value={corrIssueKind}
                onChange={(e) => setCorrIssueKind(e.target.value)}
              >
                <option value="outdated_date">Outdated verification date</option>
                <option value="broken_link">Broken or moved official URL</option>
                <option value="conflicting_sla">Conflicting SLA timeline / rule</option>
                <option value="wrong_authority">Wrong authority / road boundary</option>
                <option value="other">Other data-quality issue</option>
              </select>
            </div>
            <div className="slfw-field">
              <label htmlFor="slfw-corr-url">Suggested Official Replacement URL (Optional)</label>
              <input
                id="slfw-corr-url"
                type="url"
                value={corrUrl}
                placeholder="https://example.gov.in/..."
                aria-invalid={Boolean(corrError && corrError.toLowerCase().includes('url'))}
                aria-describedby={corrError ? 'slfw-corr-error' : undefined}
                onChange={(e) => setCorrUrl(e.target.value)}
              />
            </div>
          </div>

          <div className="slfw-field" style={{ marginTop: '0.7rem' }}>
            <label htmlFor="slfw-corr-summary">Correction Details (Auto-Redacted)</label>
            <textarea
              id="slfw-corr-summary"
              rows={2}
              value={corrSummary}
              aria-invalid={Boolean(corrError)}
              aria-describedby={corrError ? 'slfw-corr-error' : undefined}
              placeholder="Describe what changed (at least 10 characters, no personal details)."
              onChange={(e) => setCorrSummary(e.target.value)}
            />
          </div>

          {corrError && (
            <div id="slfw-corr-error" className="slfw-error-text" role="alert">
              {corrError}
            </div>
          )}

          <div className="slfw-actions" style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="slfw-btn slfw-btn-primary">
              Build Local Correction Draft
            </button>
          </div>
        </form>

        {corrDraft && (
          <pre
            className="slfw-export-box"
            tabIndex={0}
            aria-label="Local source correction report draft"
          >
            {JSON.stringify(corrDraft, null, 2)}
          </pre>
        )}
      </section>
    </div>
  );
}
