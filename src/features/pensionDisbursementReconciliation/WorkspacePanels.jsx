/**
 * @file WorkspacePanels.jsx
 * @description Modular, accessible panels for Issue #6872:
 * Guided Navigator, Ledger Reconciliation, Document Prep, Sources & Freshness, and Privacy & Storage.
 */

import { useMemo, useState } from 'react';
import {
  CATALOG_AS_OF_DATE,
  CATALOG_VERSION,
  ENTRY_STATUSES,
  JURISDICTION_LEVELS,
  MISSING_PAYMENT_SCENARIOS,
  PENSION_TRACKS,
  REPORT_CATEGORIES,
  SETTING_TYPES,
  SOCIAL_SCHEME_SUBTYPES,
  STORAGE_KEY,
  validateDiscrepancyReportDraft,
  validateReconciliationEntry,
} from './schema.js';
import {
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PAYMENT_STATUS_EXPLAINERS,
  PRIVACY_SAFEGUARD_NOTICE,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildDocumentChecklist,
  buildEscalationLadder,
  buildProcessStages,
  computeJurisdictionRoute,
  evaluateSourceFreshness,
  exportPrivateSummaryJson,
  exportPublicCatalogCsv,
  getSourceById,
  reconcilePaymentLedger,
} from './engine.js';
import {
  detectSensitiveData,
  isSafeOfficialUrl,
  maskReference,
  redactSensitiveText,
} from './privacy.js';

function formatInr(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function StatusBadge({ status }) {
  const map = {
    verified: { label: 'Verified official host', tone: 'ok' },
    partial: { label: 'Partial / gated detail', tone: 'warning' },
    conflicting: { label: 'Conflicting / split notice', tone: 'warning' },
    outdated: { label: 'Outdated / migrated URL', tone: 'danger' },
    unavailable: { label: 'Unavailable online', tone: 'warning' },
    out_of_scope: { label: 'Verification only (not disbursing)', tone: 'warning' },
  };
  const info = map[status] || { label: status, tone: 'warning' };
  return <span className={`pdr-pill pdr-pill--${info.tone}`}>{info.label}</span>;
}

function FreshnessBadge({ freshness }) {
  if (!freshness) return null;
  return (
    <span className={`pdr-pill pdr-pill--${freshness.tone}`}>
      {freshness.label}
    </span>
  );
}

function OfficialSourceMeta({ source, freshness, onReportSource }) {
  if (!source) return null;
  const safeHref = isSafeOfficialUrl(source.url) ? source.url : null;
  return (
    <div className="pdr-meta">
      <div>
        <strong>Issuing authority:</strong> {source.authority}
      </div>
      <div>
        <strong>Applicable geography:</strong> {source.applicableGeography}
      </div>
      <div>
        <strong>Rule / notice version:</strong> {source.ruleOrNoticeVersion}
      </div>
      <div>
        <strong>Last verified:</strong> {source.lastVerifiedDate}
        {' · '}
        <strong>Publication date:</strong> {source.publicationDate || 'Not pinned to a single circular PDF'}
      </div>
      <div className="pdr-actions" style={{ marginTop: '0.25rem' }}>
        <StatusBadge status={source.verificationStatus} />
        <FreshnessBadge freshness={freshness || evaluateSourceFreshness(source)} />
      </div>
      {source.conflictOrGapNote && (
        <div className="pdr-banner pdr-banner--warning" style={{ margin: '0.4rem 0 0' }}>
          <strong>Important gap / conflict note</strong>
          <span>{source.conflictOrGapNote}</span>
        </div>
      )}
      <div className="pdr-actions" style={{ marginTop: '0.35rem' }}>
        {safeHref ? (
          <a
            className="pdr-link"
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open official source ({new URL(safeHref).hostname})
          </a>
        ) : (
          <span className="pdr-error-text">URL blocked by official-host allowlist.</span>
        )}
        {onReportSource && (
          <button
            type="button"
            className="pdr-btn"
            onClick={() => onReportSource(source.id)}
          >
            Report incorrect info
          </button>
        )}
      </div>
    </div>
  );
}

// ── PANEL 1: GUIDED NAVIGATOR ──────────────────────────────────────────────
export function GuidedNavigatorPanel({ selection, onSelectionChange, onReportSource, onJumpToLedger }) {
  const route = useMemo(() => computeJurisdictionRoute(selection), [selection]);
  const stages = useMemo(() => buildProcessStages(selection), [selection]);
  const ladder = useMemo(() => buildEscalationLadder(selection), [selection]);

  const update = (key, value) => {
    onSelectionChange({ ...selection, [key]: value });
  };

  return (
    <div className="pdr-panel">
      <section className="pdr-card" aria-labelledby="pdr-decision-heading">
        <h2 id="pdr-decision-heading">1. Match your jurisdiction & pension track</h2>
        <p className="pdr-muted">
          Rules, verification portals, and escalation offices differ across Central, State/UT, District, and Local-Body schemes. Do not reuse another state’s process blindly.
        </p>

        <div className="pdr-grid" style={{ marginTop: '0.85rem' }}>
          <div className="pdr-field">
            <label htmlFor="pdr-track">Pension administration track</label>
            <select
              id="pdr-track"
              className="pdr-select"
              value={selection.pensionTrack}
              onChange={(e) => update('pensionTrack', e.target.value)}
            >
              {PENSION_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div className="pdr-field">
            <label htmlFor="pdr-jurisdiction">State / UT / Track profile</label>
            <select
              id="pdr-jurisdiction"
              className="pdr-select"
              value={selection.jurisdictionId}
              onChange={(e) => update('jurisdictionId', e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
          </div>

          {selection.pensionTrack === 'social_nsap' && (
            <div className="pdr-field">
              <label htmlFor="pdr-subtype">Welfare scheme subtype</label>
              <select
                id="pdr-subtype"
                className="pdr-select"
                value={selection.socialSubtype}
                onChange={(e) => update('socialSubtype', e.target.value)}
              >
                {SOCIAL_SCHEME_SUBTYPES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>
          )}

          <div className="pdr-field">
            <label htmlFor="pdr-setting">Local-body setting</label>
            <select
              id="pdr-setting"
              className="pdr-select"
              value={selection.settingType}
              onChange={(e) => update('settingType', e.target.value)}
            >
              {SETTING_TYPES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>

          <div className="pdr-field">
            <label htmlFor="pdr-scenario">Missing-payment situation</label>
            <select
              id="pdr-scenario"
              className="pdr-select"
              value={selection.scenario}
              onChange={(e) => update('scenario', e.target.value)}
            >
              {MISSING_PAYMENT_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>{sc.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="pdr-banner pdr-banner--info" style={{ marginTop: '1rem', marginBottom: 0 }}>
          <strong>{route.profile.name} — jurisdiction snapshot</strong>
          <p style={{ margin: '0.25rem 0' }}>{route.profile.summary}</p>
          <p style={{ margin: '0.25rem 0' }}>
            <strong>Local-body boundary:</strong> {route.localBodyBoundaryNote}
          </p>
          <p style={{ margin: '0.25rem 0 0' }}>
            <strong>Typical cycle:</strong> {route.profile.disbursementCadence}
          </p>
        </div>

        {route.warnings.length > 0 && (
          <div className="pdr-banner pdr-banner--warning" role="note" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
            <strong>Jurisdiction-specific cautions</strong>
            <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
              {route.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="pdr-card" aria-labelledby="pdr-authorities-heading">
        <div className="pdr-item-header">
          <h2 id="pdr-authorities-heading">2. Relevant public authorities & live source status</h2>
          <button type="button" className="pdr-btn" onClick={onJumpToLedger}>
            Compare missing months locally
          </button>
        </div>
        {route.hasUnavailableOrConflicting && (
          <div className="pdr-banner pdr-banner--warning">
            <strong>Some official sources here are conflicting, migrated, or unavailable</strong>
            <span>Check the inline notices below before concluding a pension is rejected or stopped.</span>
          </div>
        )}
        <ol className="pdr-list">
          {route.authorities.map((item) => (
            <li key={item.source.id} className="pdr-item">
              <div className="pdr-item-header">
                <h3>
                  {item.stepOrder}. {item.role}
                </h3>
                <span className="pdr-pill">{item.source.jurisdictionLevel.replace('_', ' ')}</span>
              </div>
              <p className="pdr-muted" style={{ margin: '0.25rem 0' }}>
                <strong>{item.source.title}</strong> — {item.whyItMatters}
              </p>
              <OfficialSourceMeta
                source={item.source}
                freshness={item.freshness}
                onReportSource={onReportSource}
              />
            </li>
          ))}
        </ol>
      </section>

      <section className="pdr-card" aria-labelledby="pdr-stages-heading">
        <h2 id="pdr-stages-heading">3. Official process stages</h2>
        <ol className="pdr-list">
          {stages.map((st) => (
            <li key={st.step} className="pdr-item">
              <h3>Stage {st.step}: {st.title}</h3>
              <p className="pdr-muted" style={{ margin: '0.25rem 0' }}>
                <strong>Owner:</strong> {st.who}
              </p>
              <p style={{ margin: '0.25rem 0 0.45rem' }}>{st.detail}</p>
              {st.source && isSafeOfficialUrl(st.source.url) && (
                <a
                  className="pdr-link"
                  href={st.source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Source: {st.source.title} (verified {st.source.lastVerifiedDate})
                </a>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="pdr-card" aria-labelledby="pdr-status-heading">
        <h2 id="pdr-status-heading">4. Common status explanations</h2>
        <div className="pdr-grid">
          {PAYMENT_STATUS_EXPLAINERS.map((ex) => {
            const src = getSourceById(ex.sourceId);
            return (
              <article key={ex.id} className="pdr-item">
                <h3>{ex.label}</h3>
                <p className="pdr-muted" style={{ margin: '0.2rem 0' }}>
                  <strong>Typically held by:</strong> {ex.heldBy}
                </p>
                <p style={{ margin: '0.35rem 0' }}>{ex.meaning}</p>
                <p style={{ margin: '0.35rem 0' }}>
                  <strong>Safe next step:</strong> {ex.safeAction}
                </p>
                {src && isSafeOfficialUrl(src.url) && (
                  <a className="pdr-link" href={src.url} target="_blank" rel="noopener noreferrer">
                    Reference: {src.title}
                  </a>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="pdr-card" aria-labelledby="pdr-escalation-heading">
        <h2 id="pdr-escalation-heading">5. Safe escalation ladder</h2>
        <p className="pdr-muted">
          Escalate in order and keep written acknowledgement numbers. Never share ATM PINs, OTPs, or net-banking passwords with any helpline or middleman.
        </p>
        <ol className="pdr-list" style={{ marginTop: '0.75rem' }}>
          {ladder.map((step) => (
            <li key={step.level} className="pdr-item">
              <h3>{step.level}</h3>
              <p style={{ margin: '0.2rem 0' }}><strong>Channel:</strong> {step.channel}</p>
              <p style={{ margin: '0.2rem 0' }}><strong>Bring / confirm first:</strong> {step.prerequisite}</p>
              <p className="pdr-muted" style={{ margin: '0.2rem 0 0.4rem' }}>{step.note}</p>
              {step.source && isSafeOfficialUrl(step.source.url) && (
                <a className="pdr-link" href={step.source.url} target="_blank" rel="noopener noreferrer">
                  Official portal: {step.source.title} (verified {step.source.lastVerifiedDate})
                </a>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

// ── PANEL 2: LEDGER RECONCILIATION ─────────────────────────────────────────
export function LedgerReconciliationPanel({
  entries,
  onAddEntry,
  onRemoveEntry,
  onLoadSample,
  onClearEntries,
  onAnnounce,
}) {
  const [form, setForm] = useState({
    month: '2026-12',
    expectedAmount: '',
    creditedAmount: '0',
    status: 'missing',
    referenceHint: '',
    note: '',
  });
  const [errors, setErrors] = useState({});

  const summary = useMemo(() => reconcilePaymentLedger(entries), [entries]);
  const noteWarnings = useMemo(() => detectSensitiveData(form.note), [form.note]);
  const recommendedExplainer = summary.recommendedStatusId
    ? PAYMENT_STATUS_EXPLAINERS.find((p) => p.id === summary.recommendedStatusId)
    : null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const validation = validateReconciliationEntry(form);
    if (!validation.valid) {
      setErrors(validation.errors);
      onAnnounce('Please fix the highlighted validation errors before adding the monthly entry.');
      return;
    }
    setErrors({});
    onAddEntry({
      id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      month: form.month,
      expectedAmount: Number(form.expectedAmount),
      creditedAmount: form.creditedAmount === '' ? 0 : Number(form.creditedAmount),
      status: form.status,
      referenceHint: maskReference(form.referenceHint),
      note: redactSensitiveText(form.note),
    });
    setForm((prev) => ({
      ...prev,
      referenceHint: '',
      note: '',
    }));
  };

  return (
    <div className="pdr-panel">
      <section className="pdr-card" aria-labelledby="pdr-ledger-heading">
        <h2 id="pdr-ledger-heading">Local monthly disbursement reconciliation</h2>
        <p className="pdr-muted">
          Personal planning calculator only — <strong>not</strong> an official treasury statement or eligibility ruling. Reference hints are automatically masked to the last 4 characters, and sensitive strings in notes are redacted.
        </p>

        <div className="pdr-metrics" style={{ marginTop: '0.9rem' }}>
          <div className="pdr-metric">
            <div className="pdr-metric-label">Entries logged</div>
            <div className="pdr-metric-value">{summary.totalMonths}</div>
          </div>
          <div className="pdr-metric">
            <div className="pdr-metric-label">Total expected</div>
            <div className="pdr-metric-value">{formatInr(summary.totalExpected)}</div>
          </div>
          <div className="pdr-metric">
            <div className="pdr-metric-label">Total credited</div>
            <div className="pdr-metric-value">{formatInr(summary.totalCredited)}</div>
          </div>
          <div className="pdr-metric">
            <div className="pdr-metric-label">Estimated shortfall</div>
            <div className="pdr-metric-value">{formatInr(summary.totalShortfall)}</div>
          </div>
        </div>

        <div
          className={`pdr-banner ${summary.totalShortfall > 0 ? 'pdr-banner--warning' : 'pdr-banner--info'}`}
          style={{ marginTop: '0.9rem' }}
        >
          <strong>Pattern summary (local estimate — not official)</strong>
          <p style={{ margin: '0.2rem 0 0' }}>{summary.summaryMessage}</p>
          {recommendedExplainer && (
            <p style={{ margin: '0.35rem 0 0' }}>
              <strong>Closest status bucket:</strong> {recommendedExplainer.label} — {recommendedExplainer.safeAction}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate style={{ marginTop: '1rem' }}>
          <div className="pdr-grid">
            <div className="pdr-field">
              <label htmlFor="pdr-month">Month (YYYY-MM)</label>
              <input
                id="pdr-month"
                className="pdr-input"
                type="month"
                value={form.month}
                aria-invalid={Boolean(errors.month)}
                aria-describedby={errors.month ? 'pdr-month-err' : undefined}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
              />
              {errors.month && (
                <span id="pdr-month-err" className="pdr-error-text" role="alert">
                  {errors.month}
                </span>
              )}
            </div>

            <div className="pdr-field">
              <label htmlFor="pdr-expected">Expected amount (₹)</label>
              <input
                id="pdr-expected"
                className="pdr-input"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={form.expectedAmount}
                aria-invalid={Boolean(errors.expectedAmount)}
                aria-describedby={errors.expectedAmount ? 'pdr-expected-err' : undefined}
                onChange={(e) => setForm({ ...form, expectedAmount: e.target.value })}
              />
              {errors.expectedAmount && (
                <span id="pdr-expected-err" className="pdr-error-text" role="alert">
                  {errors.expectedAmount}
                </span>
              )}
            </div>

            <div className="pdr-field">
              <label htmlFor="pdr-credited">Credited amount (₹)</label>
              <input
                id="pdr-credited"
                className="pdr-input"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={form.creditedAmount}
                aria-invalid={Boolean(errors.creditedAmount)}
                aria-describedby={errors.creditedAmount ? 'pdr-credited-err' : undefined}
                onChange={(e) => setForm({ ...form, creditedAmount: e.target.value })}
              />
              {errors.creditedAmount && (
                <span id="pdr-credited-err" className="pdr-error-text" role="alert">
                  {errors.creditedAmount}
                </span>
              )}
            </div>

            <div className="pdr-field">
              <label htmlFor="pdr-entry-status">Payment status</label>
              <select
                id="pdr-entry-status"
                className="pdr-select"
                value={form.status}
                aria-invalid={Boolean(errors.status)}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {ENTRY_STATUSES.map((st) => (
                  <option key={st.id} value={st.id}>{st.label}</option>
                ))}
              </select>
            </div>

            <div className="pdr-field">
              <label htmlFor="pdr-ref">Masked reference hint (optional)</label>
              <input
                id="pdr-ref"
                className="pdr-input"
                type="text"
                maxLength={40}
                placeholder="Will mask to last 4 chars"
                value={form.referenceHint}
                onChange={(e) => setForm({ ...form, referenceHint: e.target.value })}
              />
            </div>
          </div>

          <div className="pdr-field" style={{ marginTop: '0.8rem' }}>
            <label htmlFor="pdr-entry-note">Short note (optional — no Aadhaar/OTP/bank account numbers)</label>
            <input
              id="pdr-entry-note"
              className="pdr-input"
              type="text"
              maxLength={280}
              placeholder="e.g., Central share credited; State top-up pending"
              value={form.note}
              aria-invalid={Boolean(errors.note)}
              aria-describedby={noteWarnings.length > 0 ? 'pdr-note-pii' : undefined}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
            />
            {noteWarnings.length > 0 && (
              <span id="pdr-note-pii" className="pdr-error-text" role="alert">
                Sensitive pattern detected ({noteWarnings.map((w) => w.label).join(', ')}). It will be redacted automatically before saving.
              </span>
            )}
            {errors.note && <span className="pdr-error-text" role="alert">{errors.note}</span>}
          </div>

          <div className="pdr-actions" style={{ marginTop: '0.9rem' }}>
            <button type="submit" className="pdr-btn pdr-btn--primary">
              Add month entry
            </button>
            <button type="button" className="pdr-btn" onClick={onLoadSample}>
              Load synthetic example
            </button>
            {entries.length > 0 && (
              <button type="button" className="pdr-btn pdr-btn--danger" onClick={onClearEntries}>
                Clear entries
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="pdr-card" aria-labelledby="pdr-ledger-table-heading">
        <h2 id="pdr-ledger-table-heading">Entered payment timeline</h2>
        {entries.length === 0 ? (
          <div className="pdr-empty">
            <p style={{ margin: '0 0 0.5rem' }}>No payment entries logged yet.</p>
            <p className="pdr-muted" style={{ margin: 0 }}>
              Add your monthly expected vs credited amounts above, or click <strong>Load synthetic example</strong> to inspect how shortfalls and patterns are flagged.
            </p>
          </div>
        ) : (
          <div className="pdr-table-wrap">
            <table className="pdr-table">
              <caption className="pdr-sr-only">Local monthly pension disbursement comparison table</caption>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Status</th>
                  <th scope="col">Expected</th>
                  <th scope="col">Credited</th>
                  <th scope="col">Shortfall</th>
                  <th scope="col">Ref (masked)</th>
                  <th scope="col">Note</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((row) => {
                  const short = Math.max(0, Number(row.expectedAmount || 0) - Number(row.creditedAmount || 0));
                  return (
                    <tr key={row.id}>
                      <td>{row.month}</td>
                      <td>{ENTRY_STATUSES.find((s) => s.id === row.status)?.label || row.status}</td>
                      <td>{formatInr(row.expectedAmount)}</td>
                      <td>{formatInr(row.creditedAmount)}</td>
                      <td>{formatInr(short)}</td>
                      <td>{row.referenceHint || '—'}</td>
                      <td>{row.note || '—'}</td>
                      <td>
                        <button
                          type="button"
                          className="pdr-btn"
                          aria-label={`Remove entry for ${row.month}`}
                          onClick={() => onRemoveEntry(row.id)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

// ── PANEL 3: DOCUMENT PREP ─────────────────────────────────────────────────
export function DocumentPrepPanel({ selection, checkedDocIds, onToggleDoc }) {
  const checklist = useMemo(() => buildDocumentChecklist(selection), [selection]);
  const completedCount = checklist.filter((item) => checkedDocIds.includes(item.id)).length;

  return (
    <div className="pdr-panel">
      <section className="pdr-card" aria-labelledby="pdr-doc-heading">
        <div className="pdr-item-header">
          <div>
            <h2 id="pdr-doc-heading">Tailored document preparation checklist</h2>
            <p className="pdr-muted" style={{ margin: 0 }}>
              Based on your selected pension track, jurisdiction, local-body setting, and missing-payment scenario.
            </p>
          </div>
          <span className="pdr-pill pdr-pill--ok">
            {completedCount} of {checklist.length} ready
          </span>
        </div>

        <div className="pdr-banner pdr-banner--info" style={{ marginTop: '0.85rem' }}>
          <strong>Privacy reminder before visiting counters or portals</strong>
          <span>{PRIVACY_SAFEGUARD_NOTICE}</span>
        </div>

        <ul className="pdr-list" style={{ marginTop: '0.85rem' }}>
          {checklist.map((item) => {
            const checked = checkedDocIds.includes(item.id);
            const checkboxId = `pdr-doc-${item.id}`;
            return (
              <li key={item.id} className="pdr-item">
                <div className="pdr-check-row">
                  <input
                    id={checkboxId}
                    type="checkbox"
                    className="pdr-checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <div>
                    <label htmlFor={checkboxId} style={{ fontWeight: 600, cursor: 'pointer' }}>
                      {item.label}
                      {' '}
                      <span className="pdr-pill">{item.required ? 'Recommended core' : 'Conditional / helpful'}</span>
                    </label>
                    <p style={{ margin: '0.25rem 0' }}>{item.why}</p>
                    <p className="pdr-muted" style={{ margin: 0 }}>
                      <strong>Privacy tip:</strong> {item.privacyNote}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

// ── PANEL 4: SOURCES & FRESHNESS ───────────────────────────────────────────
export function SourcesAndFreshnessPanel({ preselectedSourceId, onAnnounce }) {
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [reportForm, setReportForm] = useState(() => ({
    sourceId: preselectedSourceId || OFFICIAL_SOURCES[0].id,
    category: REPORT_CATEGORIES[0].id,
    suggestedUrl: '',
    description: '',
  }));
  const [reportErrors, setReportErrors] = useState({});
  const [draft, setDraft] = useState(null);

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OFFICIAL_SOURCES.filter((src) => {
      if (levelFilter !== 'all' && src.jurisdictionLevel !== levelFilter) return false;
      if (statusFilter !== 'all' && src.verificationStatus !== statusFilter) return false;
      if (
        q &&
        !`${src.title} ${src.authority} ${src.applicableGeography} ${src.ruleOrNoticeVersion} ${src.conflictOrGapNote}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [levelFilter, statusFilter, query]);

  const descWarnings = useMemo(
    () => detectSensitiveData(reportForm.description),
    [reportForm.description],
  );

  const handleGenerateDraft = (e) => {
    e.preventDefault();
    const validation = validateDiscrepancyReportDraft(reportForm);
    if (!validation.valid) {
      setReportErrors(validation.errors);
      onAnnounce('Please complete the required fields in the incorrect-information draft form.');
      return;
    }
    setReportErrors({});
    const built = buildCorrectionDraft(reportForm);
    setDraft(built);
    onAnnounce('Local incorrect-information report draft generated with sensitive data redacted.');
  };

  const handleDownloadCsv = () => {
    const csv = exportPublicCatalogCsv(filteredSources);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pension-official-sources-${CATALOG_AS_OF_DATE}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onAnnounce('Downloaded public official-sources CSV (private notes excluded).');
  };

  const handleCopyDraft = async () => {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.markdown);
      onAnnounce('Copied redacted report draft to clipboard.');
    } catch {
      onAnnounce('Could not access clipboard automatically; copy the text directly from the preview box.');
    }
  };

  return (
    <div className="pdr-panel">
      <section className="pdr-card" aria-labelledby="pdr-sources-heading">
        <div className="pdr-item-header">
          <div>
            <h2 id="pdr-sources-heading">Official source registry & freshness health</h2>
            <p className="pdr-muted" style={{ margin: 0 }}>
              Catalog version <code>{CATALOG_VERSION}</code> (reviewed as of {CATALOG_AS_OF_DATE}). Showing {filteredSources.length} of {OFFICIAL_SOURCES.length} public sources.
            </p>
          </div>
          <button type="button" className="pdr-btn" onClick={handleDownloadCsv}>
            Export public CSV
          </button>
        </div>

        <div className="pdr-grid" style={{ marginTop: '0.9rem' }}>
          <div className="pdr-field">
            <label htmlFor="pdr-src-search">Search authority or state</label>
            <input
              id="pdr-src-search"
              className="pdr-input"
              type="search"
              placeholder="e.g., Rajasthan, SPARSH, agae, PFMS"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="pdr-field">
            <label htmlFor="pdr-src-level">Jurisdiction level</label>
            <select
              id="pdr-src-level"
              className="pdr-select"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="all">All levels</option>
              {JURISDICTION_LEVELS.map((l) => (
                <option key={l.id} value={l.id}>{l.label}</option>
              ))}
            </select>
          </div>
          <div className="pdr-field">
            <label htmlFor="pdr-src-status">Verification status</label>
            <select
              id="pdr-src-status"
              className="pdr-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="partial">Partial / gated</option>
              <option value="conflicting">Conflicting / split</option>
              <option value="outdated">Outdated / migrated</option>
              <option value="unavailable">Unavailable online</option>
              <option value="out_of_scope">Verification only</option>
            </select>
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <div className="pdr-empty" style={{ marginTop: '1rem' }}>
            No sources match your current filter. Clear the search or pick “All statuses”.
          </div>
        ) : (
          <ul className="pdr-list" style={{ marginTop: '1rem' }}>
            {filteredSources.map((src) => (
              <li key={src.id} className="pdr-item">
                <div className="pdr-item-header">
                  <h3>{src.title}</h3>
                  <span className="pdr-pill">{src.jurisdictionLevel.replace('_', ' ')}</span>
                </div>
                <p style={{ margin: '0.2rem 0' }}>{src.whatItCovers}</p>
                <p className="pdr-muted" style={{ margin: '0.2rem 0' }}>
                  <strong>Limits:</strong> {src.limitations}
                </p>
                <OfficialSourceMeta
                  source={src}
                  onReportSource={(id) => {
                    setReportForm((prev) => ({ ...prev, sourceId: id }));
                    onAnnounce(`Selected "${src.title}" in the incorrect-information report draft below.`);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="pdr-card" aria-labelledby="pdr-report-heading">
        <h2 id="pdr-report-heading">Report incorrect or outdated information (local draft only)</h2>
        <p className="pdr-muted">
          Nothing typed here is transmitted automatically. Generate a redacted draft below and paste it into the repository’s <strong>Incorrect Information</strong> issue template.
        </p>

        <form onSubmit={handleGenerateDraft} noValidate style={{ marginTop: '0.85rem' }}>
          <div className="pdr-grid">
            <div className="pdr-field">
              <label htmlFor="pdr-report-source">Source entry</label>
              <select
                id="pdr-report-source"
                className="pdr-select"
                value={reportForm.sourceId}
                onChange={(e) => setReportForm({ ...reportForm, sourceId: e.target.value })}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
            </div>
            <div className="pdr-field">
              <label htmlFor="pdr-report-cat">Issue category</label>
              <select
                id="pdr-report-cat"
                className="pdr-select"
                value={reportForm.category}
                onChange={(e) => setReportForm({ ...reportForm, category: e.target.value })}
              >
                {REPORT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div className="pdr-field">
              <label htmlFor="pdr-report-url">Suggested official HTTPS URL (optional)</label>
              <input
                id="pdr-report-url"
                className="pdr-input"
                type="url"
                placeholder="https://example.gov.in/..."
                value={reportForm.suggestedUrl}
                onChange={(e) => setReportForm({ ...reportForm, suggestedUrl: e.target.value })}
              />
            </div>
          </div>

          <div className="pdr-field" style={{ marginTop: '0.8rem' }}>
            <label htmlFor="pdr-report-desc">What changed or conflicts? (do not include personal data)</label>
            <textarea
              id="pdr-report-desc"
              className="pdr-textarea"
              value={reportForm.description}
              aria-invalid={Boolean(reportErrors.description)}
              aria-describedby={reportErrors.description ? 'pdr-report-desc-err' : undefined}
              onChange={(e) => setReportForm({ ...reportForm, description: e.target.value })}
            />
            {descWarnings.length > 0 && (
              <span className="pdr-error-text" role="alert">
                Sensitive pattern detected ({descWarnings.map((w) => w.label).join(', ')}). It will be stripped from the generated draft.
              </span>
            )}
            {reportErrors.description && (
              <span id="pdr-report-desc-err" className="pdr-error-text" role="alert">
                {reportErrors.description}
              </span>
            )}
          </div>

          <div className="pdr-actions" style={{ marginTop: '0.85rem' }}>
            <button type="submit" className="pdr-btn pdr-btn--primary">
              Generate redacted draft
            </button>
          </div>
        </form>

        {draft && (
          <div style={{ marginTop: '1rem' }}>
            <div className="pdr-item-header">
              <h3>Draft preview (local only — not submitted)</h3>
              <button type="button" className="pdr-btn" onClick={handleCopyDraft}>
                Copy draft
              </button>
            </div>
            {!draft.suggestedUrlAccepted && (
              <p className="pdr-error-text" role="note">
                Suggested URL was excluded because it is not on the allowlisted HTTPS government/regulator host list.
              </p>
            )}
            <pre className="pdr-pre">{draft.markdown}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

// ── PANEL 5: PRIVACY & STORAGE ─────────────────────────────────────────────
export function PrivacyAndStoragePanel({
  state,
  storageMessage,
  onToggleConsent,
  onUpdateNotes,
  onClearAll,
  onAnnounce,
}) {
  const noteWarnings = useMemo(() => detectSensitiveData(state.privateNotes), [state.privateNotes]);

  const handleExportPrivateJson = () => {
    const json = exportPrivateSummaryJson(state);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pension-reconciliation-private-summary-${CATALOG_AS_OF_DATE}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onAnnounce('Exported redacted private reconciliation summary JSON (marked non-public).');
  };

  return (
    <div className="pdr-panel">
      <section className="pdr-card" aria-labelledby="pdr-privacy-heading">
        <h2 id="pdr-privacy-heading">Data flow, local storage & public-view isolation</h2>
        <ul style={{ paddingLeft: '1.2rem', margin: '0.5rem 0 0' }}>
          <li>
            <strong>Zero server submission:</strong> All routing, reconciliation math, notes, and report drafts run strictly inside your browser tab. Civic Help Setu does not send them to any server or government office.
          </li>
          <li>
            <strong>Memory-only by default:</strong> Browser <code>localStorage</code> key <code>{STORAGE_KEY}</code> is written <strong>only</strong> when you turn on the explicit opt-in toggle below.
          </li>
          <li>
            <strong>Automatic minimization:</strong> PPO/ticket hints are masked to the last 4 characters, and email, UPI, PAN, IFSC, OTP/PIN/password, phone, 12-digit Aadhaar-like numbers, and 11–18 digit account IDs are redacted before storage or export.
          </li>
          <li>
            <strong>Public-view separation:</strong> Private ledger rows, notes, and report drafts are flagged <code>isPublicView: false</code> and can never enter public catalog views or public CSV exports.
          </li>
        </ul>

        <div className="pdr-item" style={{ marginTop: '1rem' }}>
          <div className="pdr-check-row">
            <input
              id="pdr-consent-toggle"
              type="checkbox"
              className="pdr-checkbox"
              checked={state.consentToStoreLocally}
              onChange={(e) => onToggleConsent(e.target.checked)}
            />
            <div>
              <label htmlFor="pdr-consent-toggle" style={{ fontWeight: 700, cursor: 'pointer' }}>
                Save my selections, checklist ticks, ledger entries, and redacted notes in this browser
              </label>
              <p className="pdr-muted" style={{ margin: '0.2rem 0 0' }}>
                Leave unchecked on shared/public computers or CSC kiosks. Turning this off deletes saved data immediately.
              </p>
            </div>
          </div>
        </div>

        {storageMessage && (
          <div className="pdr-banner pdr-banner--info" role="status" style={{ marginTop: '0.85rem' }}>
            <span>{storageMessage}</span>
          </div>
        )}

        <div className="pdr-field" style={{ marginTop: '1rem' }}>
          <label htmlFor="pdr-private-notes">Private reconciliation notes (not sent anywhere; auto-redacted on save/export)</label>
          <textarea
            id="pdr-private-notes"
            className="pdr-textarea"
            maxLength={1000}
            placeholder="Record follow-up dates, counter names, or questions to ask the treasury or bank."
            value={state.privateNotes}
            aria-describedby={noteWarnings.length > 0 ? 'pdr-priv-note-warn' : undefined}
            onChange={(e) => onUpdateNotes(e.target.value)}
          />
          {noteWarnings.length > 0 && (
            <span id="pdr-priv-note-warn" className="pdr-error-text" role="alert">
              Sensitive data detected ({noteWarnings.map((w) => w.label).join(', ')}). Please remove it — it will be redacted automatically before saving or exporting.
            </span>
          )}
        </div>

        <div className="pdr-actions" style={{ marginTop: '1rem' }}>
          <button type="button" className="pdr-btn" onClick={handleExportPrivateJson}>
            Export redacted private summary (JSON)
          </button>
          <button type="button" className="pdr-btn pdr-btn--danger" onClick={onClearAll}>
            Clear all local data
          </button>
        </div>
      </section>
    </div>
  );
}
