import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DOCUMENT_CHECKLIST,
  ESCALATION_LADDER,
  OFFICIAL_SOURCES,
  PROCUREMENT_STAGES,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
  VERIFIED_CROSS_LINKS,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildQueryDraftText,
  buildSanitizedEntry,
  exportEntriesCsv,
  exportEntriesJson,
  filterSources,
  summarizeEntriesByScope,
} from './engine.js';
import { safeHttpsUrl } from './privacy.js';
import {
  CORRECTION_ISSUE_TYPES,
  DATA_CONDITIONS,
  ENTRY_STATUSES,
  GOVERNANCE_TIERS,
  LOCAL_BODY_TYPES,
  PROCUREMENT_CATEGORIES,
  QUERY_GOALS,
  VALUE_BANDS,
} from './schema.js';
import { GLOSSARY } from './translations.js';

const TIER_LABELS = {
  central: 'Central / Union / CPSE',
  state: 'State Department / PSU',
  district: 'District / Zilla Parishad',
  local_body: 'Local Body (ULB / GP / Cantt)',
};

const LOCAL_BODY_LABELS = {
  municipal_corp: 'Municipal Corporation',
  municipality: 'Municipality / Nagar Panchayat',
  gram_panchayat: 'Gram Panchayat (Rural)',
  cantonment_board: 'Cantonment Board (MoD / DGDE)',
};

const CATEGORY_LABELS = {
  works: 'Civil Works (roads, drains, buildings)',
  goods: 'Goods & Supplies (medicines, equipment)',
  services: 'Services (sanitation, security, IT)',
  consultancy: 'Consultancy / DPR / PMC',
  emergency_single_source: 'Emergency / Single-Source / Nomination',
};

const VALUE_LABELS = {
  micro_under_5l: 'Under ₹5 lakh (illustrative)',
  small_5l_to_50l: '₹5 lakh – ₹50 lakh (illustrative)',
  medium_50l_to_5cr: '₹50 lakh – ₹5 crore (illustrative)',
  large_over_5cr: 'Above ₹5 crore (illustrative)',
};

const GOAL_LABELS = {
  verify_award_details: 'Verify awarded entity, value & timeline',
  compare_award_vs_estimate: 'Compare award vs. estimate / BOQ',
  check_corrigendum_or_extension: 'Check corrigenda or time extensions',
  report_delay_or_quality_gap: 'Document delay or quality gap',
  request_award_records_rti: 'Prepare RTI Section 6(1) record request',
  flag_conflict_or_single_bid: 'Review single-bid or conflicting records',
};

const CONDITION_LABELS = {
  available_consistent: 'Available & consistent',
  incomplete_missing_fields: 'Incomplete / missing fields',
  conflicting_portals: 'Conflicting across portals',
  unavailable_portal: 'Portal unavailable / broken link',
  outdated_archived: 'Outdated / archived summary',
};

const STATUS_LABELS = {
  draft_query: 'Draft query',
  checking_portal: 'Checking portal',
  waiting_for_records: 'Waiting for records / RTI',
  rti_or_grievance_filed_externally: 'Filed externally',
  resolved_externally: 'Resolved externally',
  archived_incomplete: 'Archived (incomplete)',
};

const CORRECTION_LABELS = {
  outdated_url: 'Outdated or broken URL',
  wrong_authority: 'Wrong procuring authority',
  rule_update: 'Rule / threshold update',
  missing_state_portal: 'Missing state or local portal',
  conflicting_info: 'Conflicting award/portal information',
  unavailable_feed: 'Portal feed unavailable',
};

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function SourceMetadataCard({ source, isOffline }) {
  const verifiedUrl = source.safeUrl ?? safeHttpsUrl(source.sourceUrl);
  const freshness = source.freshness;
  return (
    <article className="ppat-source-card" data-source-id={source.id}>
      <div className="ppat-source-card__top">
        <h3>{source.title}</h3>
        <span className={`ppat-badge ppat-badge--${freshness.status}`}>
          {freshness.badge}
        </span>
      </div>
      <p className="ppat-muted">{source.scopeNote}</p>
      <dl className="ppat-meta-list">
        <div>
          <dt>Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Tier</dt>
          <dd>{TIER_LABELS[source.tier] || source.tier}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Pending review'}</dd>
        </div>
        <div>
          <dt>Rule version</dt>
          <dd>{source.ruleVersion}</dd>
        </div>
        <div>
          <dt>Offline fallback</dt>
          <dd>{source.fallbackChannel}</dd>
        </div>
      </dl>
      <p className="ppat-muted">
        <strong>Freshness note:</strong> {freshness.summary}
      </p>
      <div>
        {verifiedUrl ? (
          <a
            href={verifiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ppat-link"
          >
            {isOffline ? `Official URL (requires internet): ${verifiedUrl}` : `Open official source: ${verifiedUrl}`}
          </a>
        ) : (
          <span className="ppat-badge ppat-badge--incomplete">
            Blocked: unverified non-HTTPS or non-allowlisted URL
          </span>
        )}
      </div>
    </article>
  );
}

export function AuthorityPathwayPanel({ inputs, onChange, plan, isOffline }) {
  return (
    <div className="ppat-section">
      <section className="ppat-card" aria-labelledby="ppat-decision-heading">
        <h2 id="ppat-decision-heading">Jurisdiction &amp; Award Decision Points</h2>
        <p className="ppat-muted">
          Choose the government tier, location, contract type, and observed data condition. Routing updates instantly in your browser.
        </p>
        <div className="ppat-grid" style={{ marginTop: '0.8rem' }}>
          <label className="ppat-field" htmlFor="ppat-tier">
            Governance tier
            <select
              id="ppat-tier"
              value={inputs.tier}
              onChange={(e) => onChange({ tier: e.target.value })}
            >
              {GOVERNANCE_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {TIER_LABELS[tier]}
                </option>
              ))}
            </select>
          </label>

          <label className="ppat-field" htmlFor="ppat-state">
            State / Union scope
            <select
              id="ppat-state"
              value={inputs.stateCode}
              onChange={(e) => onChange({ stateCode: e.target.value })}
            >
              {STATE_PROFILES.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </select>
          </label>

          {inputs.tier === 'local_body' && (
            <label className="ppat-field" htmlFor="ppat-local-body">
              Local body type
              <select
                id="ppat-local-body"
                value={inputs.localBodyType}
                onChange={(e) => onChange({ localBodyType: e.target.value })}
              >
                {LOCAL_BODY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {LOCAL_BODY_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="ppat-field" htmlFor="ppat-category">
            Procurement category
            <select
              id="ppat-category"
              value={inputs.category}
              onChange={(e) => onChange({ category: e.target.value })}
            >
              {PROCUREMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </label>

          <label className="ppat-field" htmlFor="ppat-value">
            Estimated / award value band
            <select
              id="ppat-value"
              value={inputs.valueBand}
              onChange={(e) => onChange({ valueBand: e.target.value })}
            >
              {VALUE_BANDS.map((band) => (
                <option key={band} value={band}>
                  {VALUE_LABELS[band]}
                </option>
              ))}
            </select>
          </label>

          <label className="ppat-field" htmlFor="ppat-goal">
            What do you want to verify or ask?
            <select
              id="ppat-goal"
              value={inputs.queryGoal}
              onChange={(e) => onChange({ queryGoal: e.target.value })}
            >
              {QUERY_GOALS.map((goal) => (
                <option key={goal} value={goal}>
                  {GOAL_LABELS[goal]}
                </option>
              ))}
            </select>
          </label>

          <label className="ppat-field" htmlFor="ppat-condition">
            Observed award data condition
            <select
              id="ppat-condition"
              value={inputs.dataCondition}
              onChange={(e) => onChange({ dataCondition: e.target.value })}
            >
              {DATA_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {CONDITION_LABELS[cond]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="ppat-card" aria-labelledby="ppat-result-heading">
        <h2 id="ppat-result-heading">Recommended Authority &amp; Transparency Route</h2>
        <dl className="ppat-meta-list" style={{ marginBottom: '0.85rem' }}>
          <div>
            <dt>Primary procuring authority</dt>
            <dd>{plan.primaryAuthority}</dd>
          </div>
          <div>
            <dt>Grievance channel</dt>
            <dd>{plan.grievanceChannel}</dd>
          </div>
          <div>
            <dt>Oversight / audit body</dt>
            <dd>{plan.auditBody}</dd>
          </div>
          <div>
            <dt>Rule snapshot version</dt>
            <dd>{plan.ruleVersion}</dd>
          </div>
        </dl>

        <p>{plan.jurisdictionNote}</p>

        <div className="ppat-banner ppat-banner--scope" style={{ marginTop: '0.75rem' }}>
          <strong>{plan.valueBandContext.label}</strong>
          <p>{plan.valueBandContext.note}</p>
        </div>

        <div
          className={`ppat-banner ${
            plan.dataConditionGuidance.tone === 'caution'
              ? 'ppat-banner--warning'
              : plan.dataConditionGuidance.tone === 'warning'
                ? 'ppat-banner--offline'
                : 'ppat-banner--success'
          }`}
        >
          <strong>Data condition: {plan.dataConditionGuidance.heading}</strong>
          <p>{plan.dataConditionGuidance.action}</p>
        </div>

        {plan.warnings.length > 0 && (
          <div className="ppat-banner ppat-banner--warning" role="alert">
            <strong>Important cautions for this route</strong>
            <ul>
              {plan.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="ppat-card" aria-labelledby="ppat-matched-sources-heading">
        <h2 id="ppat-matched-sources-heading">
          Official Sources for This Jurisdiction ({plan.recommendedSources.length})
        </h2>
        <p className="ppat-muted" style={{ marginBottom: '0.8rem' }}>
          Authority, official HTTPS URL, last-verified date, geography, rule version, and offline fallback are shown at point of use.
        </p>
        <div className="ppat-cards-grid">
          {plan.recommendedSources.map((source) => (
            <SourceMetadataCard key={source.id} source={source} isOffline={isOffline} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function StagesChecklistPanel({
  plan,
  checklistState,
  onToggleChecklist,
  onPrint,
}) {
  const activeChecklist = plan.checklist.length > 0 ? plan.checklist : DOCUMENT_CHECKLIST;
  const completedCount = activeChecklist.filter((item) => Boolean(checklistState[item.id])).length;

  return (
    <div className="ppat-section">
      <section className="ppat-card" aria-labelledby="ppat-checklist-heading">
        <h2 id="ppat-checklist-heading">
          Document Preparation Checklist ({completedCount}/{activeChecklist.length} ready)
        </h2>
        <p className="ppat-muted" style={{ marginBottom: '0.75rem' }}>
          Tailored for: <strong>{plan.queryGoalLabel}</strong>. Progress is saved locally in your browser only.
        </p>
        <ul className="ppat-checklist">
          {activeChecklist.map((item) => (
            <li key={item.id}>
              <label htmlFor={`chk-${item.id}`}>
                <input
                  id={`chk-${item.id}`}
                  type="checkbox"
                  checked={Boolean(checklistState[item.id])}
                  onChange={() => onToggleChecklist(item.id)}
                />
                <span>
                  <strong>
                    {item.label}{' '}
                    {item.required && (
                      <span className="ppat-badge ppat-badge--neutral">Recommended</span>
                    )}
                  </strong>
                  <br />
                  <span className="ppat-muted">{item.detail}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="ppat-actions ppat-no-print">
          <button type="button" className="ppat-btn ppat-btn--secondary" onClick={onPrint}>
            Print Checklist
          </button>
        </div>
      </section>

      <section className="ppat-card" aria-labelledby="ppat-stages-heading">
        <h2 id="ppat-stages-heading">Contract Award Lifecycle Stages (What Should Be Disclosed)</h2>
        <ol className="ppat-stage-list">
          {PROCUREMENT_STAGES.map((stage) => (
            <li key={stage.id} className="ppat-stage-item">
              <h3>
                Stage {stage.step}: {stage.title}
              </h3>
              <p>
                <strong>Expected public disclosure:</strong> {stage.disclosure}
              </p>
              <p className="ppat-muted">
                <strong>Citizen check:</strong> {stage.citizenCheck}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ppat-card" aria-labelledby="ppat-statuses-heading">
        <h2 id="ppat-statuses-heading">Common Award &amp; Tender Status Explanations</h2>
        <div className="ppat-cards-grid">
          {STATUS_EXPLANATIONS.map((item) => (
            <article key={item.code} className="ppat-source-card">
              <div className="ppat-source-card__top">
                <h3>{item.label}</h3>
                <span
                  className={`ppat-badge ${
                    item.severity === 'caution'
                      ? 'ppat-badge--incomplete'
                      : item.severity === 'warning'
                        ? 'ppat-badge--aging'
                        : 'ppat-badge--verified'
                  }`}
                >
                  {item.severity}
                </span>
              </div>
              <p>{item.meaning}</p>
              <p className="ppat-muted">
                <strong>Suggested next check:</strong> {item.nextStep}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({ isOffline, referenceDate }) {
  const [tier, setTier] = useState('all');
  const [stateCode, setStateCode] = useState('all');
  const [condition, setCondition] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = filterSources(
    OFFICIAL_SOURCES,
    { tier, stateCode, condition, query },
    referenceDate,
  );

  return (
    <div className="ppat-section">
      <section className="ppat-card" aria-labelledby="ppat-sources-filter-heading">
        <h2 id="ppat-sources-filter-heading">
          Official Procurement Sources Directory ({filtered.length} of {OFFICIAL_SOURCES.length})
        </h2>
        <p className="ppat-muted">
          Aging, stale, incomplete, conflicting, and intermittently unavailable portals are kept transparently flagged with offline fallback routes.
        </p>
        <div className="ppat-grid" style={{ marginTop: '0.8rem' }}>
          <label className="ppat-field" htmlFor="ppat-filter-tier">
            Filter by tier
            <select
              id="ppat-filter-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value="all">All tiers</option>
              {GOVERNANCE_TIERS.map((t) => (
                <option key={t} value={t}>
                  {TIER_LABELS[t]}
                </option>
              ))}
            </select>
          </label>

          <label className="ppat-field" htmlFor="ppat-filter-state">
            Filter by state / scope
            <select
              id="ppat-filter-state"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
            >
              <option value="all">All states &amp; central</option>
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="ppat-field" htmlFor="ppat-filter-condition">
            Filter by freshness / data state
            <select
              id="ppat-filter-condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
            >
              <option value="all">All conditions</option>
              <option value="verified">Verified (&lt;= 90d)</option>
              <option value="aging">Aging (91–180d)</option>
              <option value="stale">Stale (&gt; 180d)</option>
              <option value="incomplete">Incomplete metadata</option>
              <option value="conflicting">Conflicting records</option>
              <option value="unavailable">Intermittently unavailable</option>
            </select>
          </label>

          <label className="ppat-field" htmlFor="ppat-filter-search">
            Search authority or portal
            <input
              id="ppat-filter-search"
              type="search"
              placeholder="e.g., GeM, KPPP, eGramSwaraj, RTI"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Adjust your tier, state, freshness condition, or search keyword to view available portals and offline fallback routes."
          actionLabel="Reset source filters"
          onAction={() => {
            setTier('all');
            setStateCode('all');
            setCondition('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="ppat-cards-grid">
          {filtered.map((source) => (
            <SourceMetadataCard key={source.id} source={source} isOffline={isOffline} />
          ))}
        </div>
      )}
    </div>
  );
}

export function LocalNotebookPanel({
  inputs,
  plan,
  entries,
  correctionDrafts,
  onAddEntry,
  onDeleteEntry,
  onLoadSamples,
  onAddCorrectionDraft,
  onClearAll,
  buttons,
}) {
  const [maskedAwardRef, setMaskedAwardRef] = useState('');
  const [status, setStatus] = useState('draft_query');
  const [summary, setSummary] = useState('');
  const [entryFeedback, setEntryFeedback] = useState(null);
  const [selectedDraft, setSelectedDraft] = useState('');

  const [corrSourceId, setCorrSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [corrIssueType, setCorrIssueType] = useState('outdated_url');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrDesc, setCorrDesc] = useState('');
  const [corrFeedback, setCorrFeedback] = useState(null);

  const metrics = summarizeEntriesByScope(entries);

  function handleSaveEntry(event) {
    event.preventDefault();
    const result = onBuildAndSaveEntry();
    if (!result.ok) {
      setEntryFeedback({ type: 'error', text: result.error });
      return;
    }
    const redactionNote =
      result.findings.length > 0
        ? ` Auto-redacted: ${result.findings.map((f) => f.label).join(', ')}.`
        : '';
    setEntryFeedback({
      type: 'success',
      text: `Saved locally in your browser (officiallyConfirmed: false). Nothing was transmitted.${redactionNote}`,
    });
    setMaskedAwardRef('');
    setSummary('');
    setSelectedDraft(buildQueryDraftText(result.entry, plan));
  }

  function onBuildAndSaveEntry() {
    const built = buildSanitizedEntry({
      ...inputs,
      maskedAwardRef,
      status,
      summary,
    });
    if (built.ok) {
      onAddEntry(built.entry);
    }
    return built;
  }

  function handleCreateCorrection(event) {
    event.preventDefault();
    const built = buildCorrectionDraft({
      sourceId: corrSourceId,
      issueType: corrIssueType,
      replacementUrl: corrUrl,
      description: corrDesc,
    });
    if (!built.ok) {
      setCorrFeedback({ type: 'error', text: built.error });
      return;
    }
    onAddCorrectionDraft(built.draft);
    const redactionNote =
      built.findings.length > 0
        ? ` Auto-redacted: ${built.findings.map((f) => f.label).join(', ')}.`
        : '';
    setCorrFeedback({
      type: 'success',
      text: `Redacted correction draft prepared (transmitted: false). Review JSON below before filing manually on GitHub referencing #6950.${redactionNote}`,
    });
    setCorrUrl('');
    setCorrDesc('');
  }

  return (
    <div className="ppat-section">
      <section className="ppat-card" aria-labelledby="ppat-metrics-heading">
        <h2 id="ppat-metrics-heading">Local Storage Summary (Browser-Only, Zero Transmission)</h2>
        <div className="ppat-kpi-row">
          <div className="ppat-kpi">
            <div className="ppat-kpi__value">{metrics.userEnteredCount}</div>
            <div className="ppat-kpi__label">User-entered notes</div>
          </div>
          <div className="ppat-kpi">
            <div className="ppat-kpi__value">{metrics.illustrativeSampleCount}</div>
            <div className="ppat-kpi__label">Illustrative samples</div>
          </div>
          <div className="ppat-kpi">
            <div className="ppat-kpi__value">{metrics.incompleteOrConflictingCount}</div>
            <div className="ppat-kpi__label">Incomplete / conflicting flags</div>
          </div>
          <div className="ppat-kpi">
            <div className="ppat-kpi__value">{metrics.officiallyConfirmedCount}</div>
            <div className="ppat-kpi__label">Officially confirmed (always 0 locally)</div>
          </div>
        </div>
        <p className="ppat-muted">{metrics.disclaimer}</p>
        <div className="ppat-actions ppat-no-print">
          <button type="button" className="ppat-btn ppat-btn--secondary" onClick={onLoadSamples}>
            {buttons.loadSample}
          </button>
          <button
            type="button"
            className="ppat-btn ppat-btn--secondary"
            disabled={entries.length === 0 && correctionDrafts.length === 0}
            onClick={() =>
              downloadTextFile(
                'procurement-award-queries.json',
                exportEntriesJson(entries, correctionDrafts),
                'application/json',
              )
            }
          >
            {buttons.exportJson}
          </button>
          <button
            type="button"
            className="ppat-btn ppat-btn--secondary"
            disabled={entries.length === 0}
            onClick={() =>
              downloadTextFile(
                'procurement-award-queries.csv',
                exportEntriesCsv(entries),
                'text/csv;charset=utf-8',
              )
            }
          >
            {buttons.exportCsv}
          </button>
          <button type="button" className="ppat-btn ppat-btn--danger" onClick={onClearAll}>
            {buttons.clearAll}
          </button>
        </div>
      </section>

      <section className="ppat-card" aria-labelledby="ppat-new-entry-heading">
        <h2 id="ppat-new-entry-heading">Add Privacy-Safe Local Query Note</h2>
        <p className="ppat-muted">
          Do NOT enter personal phone numbers, Aadhaar, PAN, email, UPI IDs, bank account numbers, OTPs, precise GPS coordinates, or unverified personal accusations. Sensitive patterns are rejected or auto-redacted before saving.
        </p>
        <form onSubmit={handleSaveEntry} noValidate style={{ marginTop: '0.8rem' }}>
          <div className="ppat-grid">
            <label className="ppat-field" htmlFor="ppat-masked-ref">
              Masked Tender / AOC reference *
              <input
                id="ppat-masked-ref"
                type="text"
                placeholder="e.g., AOC-WARD12-XXXX"
                value={maskedAwardRef}
                onChange={(e) => setMaskedAwardRef(e.target.value)}
                required
              />
            </label>
            <label className="ppat-field" htmlFor="ppat-entry-status">
              Personal tracking status
              <select
                id="ppat-entry-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {ENTRY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="ppat-field" htmlFor="ppat-entry-summary" style={{ marginTop: '0.8rem' }}>
            Factual observation (minimum 10 characters) *
            <textarea
              id="ppat-entry-summary"
              placeholder="Example: AOC summary is visible on the state portal, but BOQ PDF link returns 404 and defect liability period is blank."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              required
            />
          </label>
          <div className="ppat-actions">
            <button type="submit" className="ppat-btn">
              {buttons.saveEntry}
            </button>
          </div>
        </form>
        {entryFeedback && (
          <div
            className={`ppat-banner ${
              entryFeedback.type === 'error' ? 'ppat-banner--warning' : 'ppat-banner--success'
            }`}
            role={entryFeedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            style={{ marginTop: '0.8rem' }}
          >
            <p>{entryFeedback.text}</p>
          </div>
        )}
      </section>

      <section className="ppat-card" aria-labelledby="ppat-entries-heading">
        <h2 id="ppat-entries-heading">Saved Local Entries ({entries.length})</h2>
        {entries.length === 0 ? (
          <EmptyState
            title="No local query entries yet"
            message="Save a redacted note above or load the clearly labeled illustrative samples to preview how tracking and RTI query drafting work."
            actionLabel={buttons.loadSample}
            onAction={onLoadSamples}
            provenanceNote="Local browser storage only. Nothing is sent to a server."
          />
        ) : (
          <div className="ppat-cards-grid">
            {entries.map((entry) => (
              <article key={entry.id} className="ppat-source-card">
                <div className="ppat-source-card__top">
                  <h3>{entry.maskedAwardRef}</h3>
                  <span
                    className={`ppat-badge ${
                      entry.provenance === 'illustrative_sample'
                        ? 'ppat-badge--sample'
                        : 'ppat-badge--neutral'
                    }`}
                  >
                    {entry.provenance === 'illustrative_sample'
                      ? 'Illustrative sample'
                      : 'User entered (unconfirmed)'}
                  </span>
                </div>
                <p>{entry.summary}</p>
                <dl className="ppat-meta-list">
                  <div>
                    <dt>Tier</dt>
                    <dd>{TIER_LABELS[entry.tier] || entry.tier}</dd>
                  </div>
                  <div>
                    <dt>Condition</dt>
                    <dd>{CONDITION_LABELS[entry.dataCondition] || entry.dataCondition}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{STATUS_LABELS[entry.status] || entry.status}</dd>
                  </div>
                  <div>
                    <dt>Official status</dt>
                    <dd>Not confirmed</dd>
                  </div>
                </dl>
                {entry.redactionApplied && (
                  <p className="ppat-muted">
                    <strong>Redacted:</strong> {entry.redactedCategories.join(', ')}
                  </p>
                )}
                <div className="ppat-actions ppat-no-print">
                  <button
                    type="button"
                    className="ppat-btn ppat-btn--secondary"
                    onClick={() => setSelectedDraft(buildQueryDraftText(entry, plan))}
                  >
                    Preview Query / RTI Draft
                  </button>
                  <button
                    type="button"
                    className="ppat-btn ppat-btn--danger"
                    onClick={() => onDeleteEntry(entry.id)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {selectedDraft && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Non-Transmitted Citizen Query / RTI Preparation Sheet</h3>
            <pre className="ppat-pre" aria-label="Citizen query draft preview">
              {selectedDraft}
            </pre>
            <div className="ppat-actions ppat-no-print">
              <button
                type="button"
                className="ppat-btn ppat-btn--secondary"
                onClick={() =>
                  downloadTextFile('procurement-rti-draft.txt', selectedDraft, 'text/plain;charset=utf-8')
                }
              >
                {buttons.exportTxt}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="ppat-card" aria-labelledby="ppat-correction-heading">
        <h2 id="ppat-correction-heading">Source Correction Report Draft (Non-Transmitted)</h2>
        <p className="ppat-muted">
          Spot a broken portal URL, stale rule version, or conflicting procurement link? Generate a redacted JSON draft to submit manually as a GitHub issue referencing <code>#6950</code>.
        </p>
        <form onSubmit={handleCreateCorrection} noValidate style={{ marginTop: '0.8rem' }}>
          <div className="ppat-grid">
            <label className="ppat-field" htmlFor="ppat-corr-source">
              Catalog source
              <select
                id="ppat-corr-source"
                value={corrSourceId}
                onChange={(e) => setCorrSourceId(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.id} — {src.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="ppat-field" htmlFor="ppat-corr-type">
              Issue type
              <select
                id="ppat-corr-type"
                value={corrIssueType}
                onChange={(e) => setCorrIssueType(e.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {CORRECTION_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
            <label className="ppat-field" htmlFor="ppat-corr-url">
              Replacement official HTTPS URL (optional)
              <input
                id="ppat-corr-url"
                type="url"
                placeholder="https://example.gov.in/..."
                value={corrUrl}
                onChange={(e) => setCorrUrl(e.target.value)}
              />
            </label>
          </div>
          <label className="ppat-field" htmlFor="ppat-corr-desc" style={{ marginTop: '0.8rem' }}>
            Factual discrepancy description (minimum 15 characters) *
            <textarea
              id="ppat-corr-desc"
              placeholder="Explain what changed, rule circular date, or which portal field conflicts."
              value={corrDesc}
              onChange={(e) => setCorrDesc(e.target.value)}
              required
            />
          </label>
          <div className="ppat-actions">
            <button type="submit" className="ppat-btn">
              {buttons.prepareCorrection}
            </button>
          </div>
        </form>

        {corrFeedback && (
          <div
            className={`ppat-banner ${
              corrFeedback.type === 'error' ? 'ppat-banner--warning' : 'ppat-banner--success'
            }`}
            role={corrFeedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            style={{ marginTop: '0.8rem' }}
          >
            <p>{corrFeedback.text}</p>
          </div>
        )}

        {correctionDrafts.length > 0 && (
          <div style={{ marginTop: '0.9rem' }}>
            <h3>Latest Redacted Correction Draft (JSON — transmitted: false)</h3>
            <pre className="ppat-pre">
              {JSON.stringify(correctionDrafts[0], null, 2)}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function EscalationGlossaryPanel({ plan }) {
  return (
    <div className="ppat-section">
      <section className="ppat-card" aria-labelledby="ppat-escalation-heading">
        <h2 id="ppat-escalation-heading">Safe Escalation Ladder</h2>
        <p className="ppat-muted" style={{ marginBottom: '0.75rem' }}>
          Escalate proportionally with documented records. For active safety hazards on a public work site, call <strong>112</strong> — this tool is not an emergency dispatch system.
        </p>
        <ol className="ppat-stage-list">
          {ESCALATION_LADDER.map((step) => {
            const emphasized = plan.recommendedEscalation.some((e) => e.level === step.level);
            return (
              <li key={step.level} className="ppat-stage-item">
                <h3>
                  Step {step.level}: {step.title}{' '}
                  {emphasized && (
                    <span className="ppat-badge ppat-badge--verified">Relevant to your route</span>
                  )}
                </h3>
                <p>
                  <strong>Official channel:</strong> {step.channel}
                </p>
                <p>
                  <strong>When to use:</strong> {step.whenToUse}
                </p>
                <p className="ppat-muted">
                  <strong>Safety note:</strong> {step.safetyNote}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="ppat-card" aria-labelledby="ppat-crosslinks-heading">
        <h2 id="ppat-crosslinks-heading">Related Civic Help Setu Tools</h2>
        <div className="ppat-cards-grid">
          {VERIFIED_CROSS_LINKS.map((link) => (
            <article key={link.path} className="ppat-source-card">
              <h3>
                <Link to={link.path} className="ppat-link">
                  {link.title}
                </Link>
              </h3>
              <p className="ppat-muted">{link.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="ppat-card" aria-labelledby="ppat-glossary-heading">
        <h2 id="ppat-glossary-heading">Plain-Language Procurement Glossary</h2>
        <dl className="ppat-meta-list" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          {GLOSSARY.map((item) => (
            <div key={item.term} className="ppat-source-card">
              <dt>{item.term}</dt>
              <dd>{item.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
