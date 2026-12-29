import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  BUDGET_HEADS,
  CATALOG_METADATA,
  ESCALATION_LADDER,
  INTERNAL_CROSS_LINKS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
  WORK_CATEGORIES,
} from './catalog.js';
import {
  buildCorrectionDraft,
  exportEntriesAsCsv,
  exportEntriesAsJson,
  exportEntriesAsText,
  filterSources,
  getChecklistForCategory,
  summarizeEntries,
  validateAndBuildEntry,
} from './engine.js';
import {
  CORRECTION_ISSUE_TYPES,
  DATA_STATUS_FLAGS,
  GOVERNANCE_TIERS,
  GOVERNANCE_TIER_LABELS,
  LOCAL_BODY_TYPES,
  TRACKING_STATUSES,
} from './schema.js';
import { BUDGET_GLOSSARY } from './translations.js';

/**
 * Reusable point-of-use metadata card showing authority, verified HTTPS link,
 * freshness badge, geography, rule version, caution banner, and offline fallback.
 */
export function SourceMetadataCard({ source }) {
  const { freshness, validatedUrl } = source;
  const flagClass = `mbw-badge mbw-badge--${freshness.flag}`;

  return (
    <article className="mbw-source-card" data-source-id={source.id}>
      <div className="mbw-source-card__top">
        <h4 className="mbw-source-card__title">{source.title}</h4>
        <span className={flagClass}>{freshness.label}</span>
      </div>

      <dl className="mbw-meta-grid">
        <div>
          <dt>Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Tier</dt>
          <dd>{GOVERNANCE_TIER_LABELS[source.tier] || source.tier}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Pending review (incomplete)'}</dd>
        </div>
        <div>
          <dt>Rule version</dt>
          <dd><code>{source.ruleVersion}</code></dd>
        </div>
        <div>
          <dt>Official URL</dt>
          <dd>
            {validatedUrl ? (
              <a
                href={validatedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mbw-link"
              >
                {validatedUrl}
              </a>
            ) : (
              <span>Unverified URL withheld</span>
            )}
          </dd>
        </div>
      </dl>

      {freshness.cautionMessage && (
        <p className="mbw-caution-inline" role="note">
          <strong>Data caution:</strong> {freshness.cautionMessage}
        </p>
      )}
      {source.verificationNote && (
        <p className="mbw-source-note">{source.verificationNote}</p>
      )}
      <p className="mbw-fallback-note">
        <strong>Offline / physical fallback:</strong> {source.fallbackChannel}
      </p>
    </article>
  );
}

/**
 * Tab 1: Jurisdiction-aware decision points and authority chain.
 */
export function PathwayPanel({
  stateCode,
  localBodyType,
  budgetHeadId,
  categoryId,
  onChangeState,
  onChangeBodyType,
  onChangeBudgetHead,
  onChangeCategory,
  routingPlan,
}) {
  return (
    <div className="mbw-panel-stack">
      <section className="mbw-card" aria-labelledby="mbw-decision-heading">
        <h2 id="mbw-decision-heading" className="mbw-section-title">
          Choose Your Jurisdiction &amp; Budget Context
        </h2>
        <p className="mbw-muted">
          Municipal budget and tender rules differ sharply across central schemes, state urban acts,
          district committees, cantonments, and peri-urban panchayats. Select all four fields to see
          your exact authority chain and verified sources.
        </p>

        <div className="mbw-form-grid">
          <div className="mbw-field">
            <label htmlFor="mbw-state-select">State / Union Territory</label>
            <select
              id="mbw-state-select"
              value={stateCode}
              onChange={(e) => onChangeState(e.target.value)}
            >
              {STATE_PROFILES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name} ({item.code})
                </option>
              ))}
            </select>
          </div>

          <div className="mbw-field">
            <label htmlFor="mbw-body-select">Local Body Tier</label>
            <select
              id="mbw-body-select"
              value={localBodyType}
              onChange={(e) => onChangeBodyType(e.target.value)}
            >
              {LOCAL_BODY_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mbw-field">
            <label htmlFor="mbw-budget-head-select">Budget Head / Fund Type</label>
            <select
              id="mbw-budget-head-select"
              value={budgetHeadId}
              onChange={(e) => onChangeBudgetHead(e.target.value)}
            >
              {BUDGET_HEADS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mbw-field">
            <label htmlFor="mbw-category-select">Ward Work Category</label>
            <select
              id="mbw-category-select"
              value={categoryId}
              onChange={(e) => onChangeCategory(e.target.value)}
            >
              {WORK_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="mbw-context-note">
          <strong>{routingPlan.bodyType.label}:</strong> {routingPlan.bodyType.tierNote}
        </p>
        <p className="mbw-context-note">
          <strong>Budget Scope:</strong> {routingPlan.budgetHead.summary}
        </p>
        <p className="mbw-context-note">
          <strong>{routingPlan.state.name} Rule Note:</strong> {routingPlan.state.ruleNote}
        </p>
      </section>

      {routingPlan.cautions.length > 0 && (
        <section className="mbw-banner mbw-banner--warning" role="note" aria-label="Jurisdiction and data cautions">
          <h3>Transparent Data &amp; Jurisdiction Notices</h3>
          <ul>
            {routingPlan.cautions.map((msg, idx) => (
              <li key={idx}>{msg}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="mbw-card" aria-labelledby="mbw-chain-heading">
        <h3 id="mbw-chain-heading" className="mbw-section-title">
          Central, State, District &amp; Local-Body Authority Chain
        </h3>
        <div className="mbw-tier-grid">
          {routingPlan.authorityChain.map((step) => (
            <div key={step.tier} className={`mbw-tier-card mbw-tier-card--${step.tier}`}>
              <span className="mbw-tier-tag">{GOVERNANCE_TIER_LABELS[step.tier]}</span>
              <h4>{step.label}</h4>
              <p className="mbw-tier-authority">{step.authority}</p>
              <p className="mbw-muted">{step.role}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mbw-card" aria-labelledby="mbw-point-sources-heading">
        <h3 id="mbw-point-sources-heading" className="mbw-section-title">
          Official Links &amp; Source Freshness for This Pathway
        </h3>
        <p className="mbw-muted">
          Rule version: <code>{routingPlan.ruleVersion}</code> · Reference date:{' '}
          <code>{routingPlan.referenceDate}</code>
        </p>
        <div className="mbw-source-list">
          {routingPlan.sources.map((src) => (
            <SourceMetadataCard key={src.id} source={src} />
          ))}
        </div>
      </section>
    </div>
  );
}

/**
 * Tab 2: Privacy-safe document preparation checklist, process lifecycle, and status meanings.
 */
export function DocumentsAndStagesPanel({
  categoryId,
  budgetHead,
  checkedDocs,
  onToggleDoc,
}) {
  const checklist = useMemo(() => getChecklistForCategory(categoryId), [categoryId]);
  const completedCount = checklist.filter((item) => Boolean(checkedDocs[item.id])).length;

  return (
    <div className="mbw-panel-stack">
      <section className="mbw-card" aria-labelledby="mbw-checklist-heading">
        <div className="mbw-row-between">
          <h2 id="mbw-checklist-heading" className="mbw-section-title">
            Privacy-Safe Document Preparation Checklist
          </h2>
          <span className="mbw-pill" aria-live="polite">
            {completedCount} / {checklist.length} ready
          </span>
        </div>
        <p className="mbw-muted">
          Prepare only minimal public-record references. Crop faces, number plates, private home gates,
          and phone numbers before keeping photos or sharing notes.
        </p>

        <ul className="mbw-checklist">
          {checklist.map((item) => {
            const checked = Boolean(checkedDocs[item.id]);
            const inputId = `mbw-check-${item.id}`;
            return (
              <li key={item.id} className="mbw-checklist__item">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <label htmlFor={inputId}>
                  <strong>{item.title}</strong>
                  <span className="mbw-muted">{item.why}</span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="mbw-subbox">
          <h3>Key Documents for {budgetHead.label}</h3>
          <ul className="mbw-bullet-list">
            {budgetHead.docFocus.map((doc) => (
              <li key={doc}>{doc}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mbw-card" aria-labelledby="mbw-stages-heading">
        <h2 id="mbw-stages-heading" className="mbw-section-title">
          7-Stage Budget-to-Expenditure Process Lifecycle
        </h2>
        <ol className="mbw-stage-list">
          {PROCESS_STAGES.map((stage) => (
            <li key={stage.id} className="mbw-stage-card">
              <div className="mbw-stage-card__head">
                <span className="mbw-step-num">Stage {stage.step}</span>
                <h3>{stage.title}</h3>
              </div>
              <p><strong>Authority:</strong> {stage.authority}</p>
              <p><strong>What to check:</strong> {stage.whatToCheck}</p>
              <p className="mbw-muted"><strong>Common gap:</strong> {stage.commonGap}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mbw-card" aria-labelledby="mbw-statuses-heading">
        <h2 id="mbw-statuses-heading" className="mbw-section-title">
          Status Explanations (Plan vs. Commitment vs. Spend)
        </h2>
        <div className="mbw-status-grid">
          {STATUS_EXPLANATIONS.map((item) => (
            <article key={item.id} className="mbw-status-card">
              <h3>{item.label}</h3>
              <p>{item.meaning}</p>
              <p className="mbw-muted"><strong>Citizen step:</strong> {item.citizenAction}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

/**
 * Tab 3: Filterable Official Sources & Freshness Directory.
 */
export function SourcesDirectoryPanel({ referenceDate }) {
  const [tier, setTier] = useState('all');
  const [stateCode, setStateCode] = useState('all');
  const [flag, setFlag] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterSources({ tier, stateCode, flag, query, referenceDate }),
    [tier, stateCode, flag, query, referenceDate],
  );

  const resetFilters = () => {
    setTier('all');
    setStateCode('all');
    setFlag('all');
    setQuery('');
  };

  return (
    <div className="mbw-panel-stack">
      <section className="mbw-card" aria-labelledby="mbw-sources-dir-heading">
        <h2 id="mbw-sources-dir-heading" className="mbw-section-title">
          Official Sources &amp; Freshness Directory
        </h2>
        <p className="mbw-muted">
          Showing {filtered.length} of {OFFICIAL_SOURCES.length} curated official portals. Incomplete,
          stale, conflicting, and intermittently unavailable sources stay visibly flagged instead of
          being silently hidden.
        </p>

        <div className="mbw-form-grid">
          <div className="mbw-field">
            <label htmlFor="mbw-src-tier">Governance Tier</label>
            <select id="mbw-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">All tiers</option>
              {GOVERNANCE_TIERS.map((t) => (
                <option key={t} value={t}>{GOVERNANCE_TIER_LABELS[t]}</option>
              ))}
            </select>
          </div>

          <div className="mbw-field">
            <label htmlFor="mbw-src-state">State / UT</label>
            <select id="mbw-src-state" value={stateCode} onChange={(e) => setStateCode(e.target.value)}>
              <option value="all">All states / central</option>
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>{s.name} ({s.code})</option>
              ))}
            </select>
          </div>

          <div className="mbw-field">
            <label htmlFor="mbw-src-flag">Freshness / Data Status</label>
            <select id="mbw-src-flag" value={flag} onChange={(e) => setFlag(e.target.value)}>
              <option value="all">All statuses</option>
              {DATA_STATUS_FLAGS.map((f) => (
                <option key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>
              ))}
            </select>
          </div>

          <div className="mbw-field">
            <label htmlFor="mbw-src-query">Search authority or keyword</label>
            <input
              id="mbw-src-query"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. CAG, Maharashtra, tender, stale..."
            />
          </div>
        </div>

        <div className="mbw-actions-row">
          <button type="button" className="mbw-btn mbw-btn--secondary" onClick={resetFilters}>
            Reset Source Filters
          </button>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title="No official sources matched your filters"
          message="Try clearing the search query or selecting a broader tier or freshness flag."
          actionLabel="Reset Source Filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="mbw-source-list">
          {filtered.map((src) => (
            <SourceMetadataCard key={src.id} source={src} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Tab 4: Privacy-safe local expenditure tracker + non-transmitted correction draft builder.
 */
export function TrackingRegisterPanel({
  entries,
  sampleEntries,
  showSamples,
  onToggleSamples,
  onAddEntry,
  onRemoveEntry,
  onClearAll,
  storageMode,
  referenceDate,
  copy,
}) {
  const [maskedRef, setMaskedRef] = useState('');
  const [stateCode, setStateCode] = useState('MH');
  const [localBodyType, setLocalBodyType] = useState('municipal_corporation');
  const [budgetHeadId, setBudgetHeadId] = useState('capex_capital');
  const [categoryId, setCategoryId] = useState('roads_footpaths');
  const [financialYear, setFinancialYear] = useState('FY 2026-27');
  const [status, setStatus] = useState('in_execution');
  const [sanctionedAmountInr, setSanctionedAmountInr] = useState('');
  const [reportedSpendInr, setReportedSpendInr] = useState('');
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [formWarnings, setFormWarnings] = useState([]);
  const [formSuccess, setFormSuccess] = useState('');
  const [exportPreview, setExportPreview] = useState('');

  const [corrSourceId, setCorrSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [corrIssueType, setCorrIssueType] = useState('outdated_url');
  const [corrReplacementUrl, setCorrReplacementUrl] = useState('');
  const [corrDescription, setCorrDescription] = useState('');
  const [corrErrors, setCorrErrors] = useState([]);
  const [corrWarnings, setCorrWarnings] = useState([]);
  const [corrDraftJson, setCorrDraftJson] = useState('');

  const combinedEntries = useMemo(
    () => (showSamples ? [...entries, ...sampleEntries] : [...entries]),
    [entries, sampleEntries, showSamples],
  );
  const summary = useMemo(() => summarizeEntries(combinedEntries), [combinedEntries]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormErrors([]);
    setFormWarnings([]);
    setFormSuccess('');

    const result = validateAndBuildEntry(
      {
        maskedRef,
        stateCode,
        localBodyType,
        budgetHeadId,
        categoryId,
        financialYear,
        status,
        sanctionedAmountInr,
        reportedSpendInr,
        notes,
      },
      referenceDate,
    );

    if (!result.ok) {
      setFormErrors(result.errors);
      return;
    }

    onAddEntry(result.entry);
    setFormWarnings(result.warnings);
    setFormSuccess(`Saved local note ${result.entry.maskedRef} (not officially confirmed).`);
    setMaskedRef('');
    setSanctionedAmountInr('');
    setReportedSpendInr('');
    setNotes('');
  };

  const handlePrepareCorrection = (e) => {
    e.preventDefault();
    setCorrErrors([]);
    setCorrWarnings([]);
    setCorrDraftJson('');

    const result = buildCorrectionDraft({
      sourceId: corrSourceId,
      issueType: corrIssueType,
      replacementUrl: corrReplacementUrl,
      description: corrDescription,
      referenceDate,
    });
    if (!result.ok) {
      setCorrErrors(result.errors);
      return;
    }
    setCorrWarnings(result.warnings);
    setCorrDraftJson(JSON.stringify(result.draft, null, 2));
  };

  return (
    <div className="mbw-panel-stack">
      <section className="mbw-card" aria-labelledby="mbw-add-entry-heading">
        <h2 id="mbw-add-entry-heading" className="mbw-section-title">
          Local Ward-Work &amp; Expenditure Note (Never Uploaded)
        </h2>
        <p className="mbw-muted">
          {storageMode === 'localStorage' ? copy.storageLocal : copy.storageMemory} Sensitive
          patterns (Aadhaar, PAN, phone, email, UPI, bank/IFSC, OTP/passwords, 5+ decimal GPS, and
          labeled names) are automatically redacted before saving.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mbw-form-stack">
          <div className="mbw-form-grid">
            <div className="mbw-field">
              <label htmlFor="mbw-entry-ref">Masked Work / Tender Reference *</label>
              <input
                id="mbw-entry-ref"
                type="text"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                placeholder="e.g. W14-RD-**08"
                required
              />
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-entry-state">State / UT</label>
              <select id="mbw-entry-state" value={stateCode} onChange={(e) => setStateCode(e.target.value)}>
                {STATE_PROFILES.map((s) => (
                  <option key={s.code} value={s.code}>{s.name} ({s.code})</option>
                ))}
              </select>
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-entry-body">Local Body Tier</label>
              <select id="mbw-entry-body" value={localBodyType} onChange={(e) => setLocalBodyType(e.target.value)}>
                {LOCAL_BODY_TYPES.map((b) => (
                  <option key={b.id} value={b.id}>{b.label}</option>
                ))}
              </select>
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-entry-head">Budget Head</label>
              <select id="mbw-entry-head" value={budgetHeadId} onChange={(e) => setBudgetHeadId(e.target.value)}>
                {BUDGET_HEADS.map((h) => (
                  <option key={h.id} value={h.id}>{h.label}</option>
                ))}
              </select>
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-entry-cat">Work Category</label>
              <select id="mbw-entry-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {WORK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-entry-fy">Financial Year</label>
              <input
                id="mbw-entry-fy"
                type="text"
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value)}
                placeholder="FY 2026-27"
              />
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-entry-status">Observed Status</label>
              <select id="mbw-entry-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                {TRACKING_STATUSES.map((st) => (
                  <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-entry-sanctioned">Sanctioned Amount (INR, optional)</label>
              <input
                id="mbw-entry-sanctioned"
                type="number"
                min="0"
                value={sanctionedAmountInr}
                onChange={(e) => setSanctionedAmountInr(e.target.value)}
                placeholder="e.g. 2500000"
              />
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-entry-spend">Reported Spend (INR, optional)</label>
              <input
                id="mbw-entry-spend"
                type="number"
                min="0"
                value={reportedSpendInr}
                onChange={(e) => setReportedSpendInr(e.target.value)}
                placeholder="Leave blank if unknown"
              />
            </div>
          </div>

          <div className="mbw-field">
            <label htmlFor="mbw-entry-notes">Factual Observation Notes (max 600 chars, no PII)</label>
            <textarea
              id="mbw-entry-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Summarize board date, missing MB status, or portal mismatch without personal details..."
            />
          </div>

          {formErrors.length > 0 && (
            <div className="mbw-banner mbw-banner--error" role="alert">
              <strong>Please fix the following:</strong>
              <ul>
                {formErrors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>
          )}

          {formWarnings.length > 0 && (
            <div className="mbw-banner mbw-banner--warning" role="status">
              <ul>
                {formWarnings.map((warn, i) => <li key={i}>{warn}</li>)}
              </ul>
            </div>
          )}

          {formSuccess && (
            <p className="mbw-banner mbw-banner--success" role="status">
              {formSuccess}
            </p>
          )}

          <div className="mbw-actions-row">
            <button type="submit" className="mbw-btn mbw-btn--primary">
              Save Local Note
            </button>
            <label className="mbw-inline-check">
              <input
                type="checkbox"
                checked={showSamples}
                onChange={(e) => onToggleSamples(e.target.checked)}
              />
              <span>Show illustrative sample records</span>
            </label>
          </div>
        </form>
      </section>

      <section className="mbw-card" aria-labelledby="mbw-summary-heading">
        <div className="mbw-row-between">
          <h3 id="mbw-summary-heading" className="mbw-section-title">
            Tracked Notes &amp; Scope-Safe Summary ({summary.totalCount})
          </h3>
          <div className="mbw-actions-row">
            <button type="button" className="mbw-btn mbw-btn--secondary" onClick={() => setExportPreview(exportEntriesAsJson(combinedEntries))}>
              Preview JSON Export
            </button>
            <button type="button" className="mbw-btn mbw-btn--secondary" onClick={() => setExportPreview(exportEntriesAsCsv(combinedEntries))}>
              Preview Safe CSV
            </button>
            <button type="button" className="mbw-btn mbw-btn--secondary" onClick={() => setExportPreview(exportEntriesAsText(combinedEntries))}>
              Preview Text Summary
            </button>
            <button type="button" className="mbw-btn mbw-btn--danger" onClick={onClearAll}>
              Clear Saved Notes
            </button>
          </div>
        </div>

        <p className="mbw-muted">
          User-entered: <strong>{summary.userEnteredCount}</strong> · Illustrative samples:{' '}
          <strong>{summary.sampleCount}</strong> · Delayed / Conflicting:{' '}
          <strong>{summary.disputedCount}</strong>
        </p>

        {summary.mixedScopes && (
          <p className="mbw-banner mbw-banner--warning" role="note">
            <strong>Non-comparable scopes kept separate:</strong> Your list includes multiple budget
            scopes (e.g., CapEx multi-year, OpEx annual, tied grants). Totals are shown per scope so
            unlike spending is never summed together.
          </p>
        )}

        {summary.scopeBuckets.length > 0 && (
          <div className="mbw-scope-grid">
            {summary.scopeBuckets.map((bucket) => (
              <div key={bucket.scope} className="mbw-scope-card">
                <span className="mbw-tier-tag">{bucket.scope.replace(/_/g, ' ')}</span>
                <p>Records: <strong>{bucket.count}</strong></p>
                <p>Sanctioned: <strong>INR {bucket.sanctionedTotalInr.toLocaleString('en-IN')}</strong></p>
                <p>
                  Reported spend: <strong>INR {bucket.reportedSpendTotalInr.toLocaleString('en-IN')}</strong>
                  {bucket.missingSpendCount > 0 ? ` (${bucket.missingSpendCount} missing)` : ''}
                </p>
              </div>
            ))}
          </div>
        )}

        {combinedEntries.length === 0 ? (
          <EmptyState
            title="No ward-work notes tracked yet"
            message="Add a privacy-safe masked reference above or enable illustrative samples to see how scope separation works."
            provenanceNote="All entries remain local to your browser and are never marked officially confirmed."
          />
        ) : (
          <ul className="mbw-entry-list">
            {combinedEntries.map((item) => (
              <li key={item.id} className="mbw-entry-card">
                <div className="mbw-row-between">
                  <strong>{item.maskedRef}</strong>
                  <span className={`mbw-badge mbw-badge--${item.provenance === 'illustrative_sample' ? 'aging' : 'verified'}`}>
                    {item.provenance === 'illustrative_sample' ? 'Illustrative Sample' : 'User-Entered (Unconfirmed)'}
                  </span>
                </div>
                <p className="mbw-muted">
                  {item.stateCode} · {item.localBodyType.replace(/_/g, ' ')} · {item.financialYear} ·{' '}
                  {item.budgetHeadId.replace(/_/g, ' ')} · Status: <strong>{item.status.replace(/_/g, ' ')}</strong>
                </p>
                <p>
                  Sanctioned:{' '}
                  <strong>
                    {item.sanctionedAmountInr === null
                      ? 'Not recorded'
                      : `INR ${item.sanctionedAmountInr.toLocaleString('en-IN')}`}
                  </strong>{' '}
                  · Reported spend:{' '}
                  <strong>
                    {item.reportedSpendInr === null
                      ? 'Not recorded'
                      : `INR ${item.reportedSpendInr.toLocaleString('en-IN')}`}
                  </strong>
                </p>
                {item.notes && <p>{item.notes}</p>}
                {item.provenance === 'user_entered' && (
                  <button
                    type="button"
                    className="mbw-btn mbw-btn--secondary"
                    onClick={() => onRemoveEntry(item.id)}
                  >
                    Remove note
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {exportPreview && (
          <div className="mbw-subbox">
            <h3>Export Preview (Local Only)</h3>
            <pre className="mbw-pre">{exportPreview}</pre>
          </div>
        )}
      </section>

      <section className="mbw-card" aria-labelledby="mbw-correction-heading">
        <h3 id="mbw-correction-heading" className="mbw-section-title">
          Source Correction Report Draft (Non-Transmitted)
        </h3>
        <p className="mbw-muted">
          Spot a broken official link, outdated rule version, or conflicting portal? Prepare a
          PII-redacted JSON draft here (`transmitted: false`) and submit it manually via GitHub
          issue referencing <code>{CATALOG_METADATA.issueRef}</code>.
        </p>

        <form onSubmit={handlePrepareCorrection} noValidate className="mbw-form-stack">
          <div className="mbw-form-grid">
            <div className="mbw-field">
              <label htmlFor="mbw-corr-source">Catalog Source</label>
              <select id="mbw-corr-source" value={corrSourceId} onChange={(e) => setCorrSourceId(e.target.value)}>
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>{s.id} — {s.authority}</option>
                ))}
              </select>
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-corr-type">Issue Type</label>
              <select id="mbw-corr-type" value={corrIssueType} onChange={(e) => setCorrIssueType(e.target.value)}>
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="mbw-field">
              <label htmlFor="mbw-corr-url">Replacement Official HTTPS URL (optional)</label>
              <input
                id="mbw-corr-url"
                type="url"
                value={corrReplacementUrl}
                onChange={(e) => setCorrReplacementUrl(e.target.value)}
                placeholder="https://example.gov.in/..."
              />
            </div>
          </div>

          <div className="mbw-field">
            <label htmlFor="mbw-corr-desc">Factual Issue Description (min 10 chars)</label>
            <textarea
              id="mbw-corr-desc"
              rows={2}
              value={corrDescription}
              onChange={(e) => setCorrDescription(e.target.value)}
              placeholder="Explain what moved, expired, or conflicts across official portals..."
            />
          </div>

          {corrErrors.length > 0 && (
            <div className="mbw-banner mbw-banner--error" role="alert">
              <ul>{corrErrors.map((err, i) => <li key={i}>{err}</li>)}</ul>
            </div>
          )}
          {corrWarnings.length > 0 && (
            <div className="mbw-banner mbw-banner--warning" role="status">
              <ul>{corrWarnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
            </div>
          )}

          <div className="mbw-actions-row">
            <button type="submit" className="mbw-btn mbw-btn--primary">
              Prepare Redacted Correction Draft
            </button>
          </div>
        </form>

        {corrDraftJson && (
          <div className="mbw-subbox">
            <h4>Redacted Draft JSON (not sent anywhere)</h4>
            <pre className="mbw-pre">{corrDraftJson}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * Tab 5: Escalation ladder, verified cross-links, and plain-language budget glossary.
 */
export function EscalationAndGlossaryPanel() {
  return (
    <div className="mbw-panel-stack">
      <section className="mbw-card" aria-labelledby="mbw-escalation-heading">
        <h2 id="mbw-escalation-heading" className="mbw-section-title">
          Safe Escalation &amp; Accountability Ladder
        </h2>
        <p className="mbw-muted">
          Always keep copies of dated inward acknowledgements and cite official budget heads or
          masked references. Escalate step by step rather than alleging wrongdoing before reviewing
          the official Measurement Book (MB) and sanction orders.
        </p>

        <ol className="mbw-stage-list">
          {ESCALATION_LADDER.map((step) => (
            <li key={step.level} className="mbw-stage-card">
              <div className="mbw-stage-card__head">
                <span className="mbw-step-num">Step {step.level}</span>
                <h3>{step.title}</h3>
              </div>
              <p><strong>Typical timeline:</strong> {step.timeline}</p>
              <p><strong>When to use:</strong> {step.whenToUse}</p>
              <p className="mbw-muted"><strong>Channel:</strong> {step.channel}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mbw-card" aria-labelledby="mbw-crosslinks-heading">
        <h2 id="mbw-crosslinks-heading" className="mbw-section-title">
          Related Civic Help Setu Tools
        </h2>
        <ul className="mbw-crosslink-grid">
          {INTERNAL_CROSS_LINKS.map((item) => (
            <li key={item.to} className="mbw-crosslink-card">
              <Link to={item.to} className="mbw-link">{item.title}</Link>
              <p className="mbw-muted">{item.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mbw-card" aria-labelledby="mbw-glossary-heading">
        <h2 id="mbw-glossary-heading" className="mbw-section-title">
          Plain-Language Municipal Budget Glossary
        </h2>
        <dl className="mbw-glossary-grid">
          {BUDGET_GLOSSARY.map((item) => (
            <div key={item.term} className="mbw-glossary-card">
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
