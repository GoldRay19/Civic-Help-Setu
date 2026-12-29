/**
 * @file PlannerPanels.jsx
 * @description Accessible tab panels for the Agricultural Input Subsidy Application
 * and Grievance Dependency Planner (#7490).
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  COMPANION_TOOLS,
  JURISDICTION_PROFILES,
  SUBSIDY_TRACKS,
} from './catalog.js';
import {
  filterCommunityReports,
  filterOfficialSources,
  summarizeSourceReviewQueue,
} from './engine.js';
import {
  COMMUNITY_REPORT_CATEGORIES,
  FARMER_CATEGORIES,
  FRESHNESS_STATES,
  LOG_ENTRY_TYPES,
  NODE_STATUS_VALUES,
  REFERENCE_DATE,
  SEASON_IDS,
} from './schema.js';

const STATUS_LABELS = Object.freeze({
  unknown: 'Not checked yet (uncertain)',
  pending: 'In progress / waiting',
  completed: 'Completed (citizen checked)',
  blocked: 'Blocked / stalled',
  missing_record: 'Missing record / notice',
  conflicting: 'Conflicting info / mismatch',
  not_applicable: 'Not applicable',
});

const COMPUTED_LABELS = Object.freeze({
  completed: 'Checked complete',
  not_applicable: 'Skipped (N/A)',
  active_blocker: 'Active blocker',
  blocked_by_upstream: 'Blocked by upstream step',
  ready: 'Ready next action',
  in_progress_waiting: 'In progress',
  waiting_upstream: 'Waiting on prerequisites',
});

const FARMER_CATEGORY_LABELS = Object.freeze({
  small_marginal: 'Small / Marginal landholder',
  other_owner: 'Other registered landholder',
  tenant_lessee: 'Tenant / Lessee / Sharecropper',
  women_farmer_shg: 'Women farmer / SHG member',
  fpo_cooperative: 'FPO / Cooperative member',
  custom_unknown: 'Unsure / Verify category locally',
});

const SEASON_LABELS = Object.freeze({
  kharif: 'Kharif',
  rabi: 'Rabi',
  zaid: 'Zaid / Summer',
  year_round: 'Year-round / Perennial',
});

const REPORT_CATEGORY_LABELS = Object.freeze({
  portal_sync_delay: 'Portal / registry sync delay',
  pos_receipt_refusal: 'PoS receipt refused',
  overcharging_or_stock_refusal: 'Overcharging or stock refusal',
  physical_verification_delay: 'Field verification delay',
  dbt_credit_delay: 'DBT / PFMS credit delay',
  land_record_mismatch: 'Land record mismatch',
  dealer_quota_confusion: 'Dealer quota confusion',
});

const LOG_TYPE_LABELS = Object.freeze({
  application_token: 'Portal application / token',
  pos_bill_note: 'PoS / dealer invoice note',
  inspection_note: 'Field inspection request',
  grievance_reference: 'Grievance / helpline ref',
  dbt_check_note: 'Bank / PFMS check note',
});

function freshnessClass(freshness) {
  switch (freshness) {
    case 'verified':
      return 'aisdp-badge aisdp-badge--verified';
    case 'aging':
      return 'aisdp-badge aisdp-badge--aging';
    case 'stale':
    case 'expired':
      return 'aisdp-badge aisdp-badge--stale';
    case 'conflicting':
      return 'aisdp-badge aisdp-badge--conflicting';
    default:
      return 'aisdp-badge aisdp-badge--missing';
  }
}

function cardStateClass(computedState) {
  if (computedState === 'active_blocker' || computedState === 'blocked_by_upstream') {
    return 'aisdp-card aisdp-card--blocker';
  }
  if (computedState === 'ready') return 'aisdp-card aisdp-card--ready';
  if (computedState === 'completed' || computedState === 'not_applicable') {
    return 'aisdp-card aisdp-card--done';
  }
  return 'aisdp-card aisdp-card--waiting';
}

export function DependencyPlannerPanel({
  plan,
  onScenarioChange,
  onNodeStatusChange,
  onResetStatuses,
}) {
  const { scenario, track, jurisdiction, nodes, summary, warnings, recommendedGrievanceTier } = plan;

  return (
    <section aria-labelledby="aisdp-tab-planner">
      <div className="aisdp-card">
        <h2 className="aisdp-card__title" style={{ marginBottom: '0.75rem' }}>
          Configure your scenario
        </h2>
        <div className="aisdp-grid">
          <div className="aisdp-field">
            <label htmlFor="aisdp-jurisdiction">State / Union Territory</label>
            <select
              id="aisdp-jurisdiction"
              className="aisdp-select"
              value={scenario.jurisdiction}
              onChange={(e) => onScenarioChange({ jurisdiction: e.target.value })}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>

          <div className="aisdp-field">
            <label htmlFor="aisdp-track">Input Subsidy Track</label>
            <select
              id="aisdp-track"
              className="aisdp-select"
              value={scenario.trackId}
              onChange={(e) => onScenarioChange({ trackId: e.target.value })}
            >
              {SUBSIDY_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="aisdp-field">
            <label htmlFor="aisdp-farmer-category">Applicant Category</label>
            <select
              id="aisdp-farmer-category"
              className="aisdp-select"
              value={scenario.farmerCategory}
              onChange={(e) => onScenarioChange({ farmerCategory: e.target.value })}
            >
              {FARMER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {FARMER_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="aisdp-field">
            <label htmlFor="aisdp-season">Season</label>
            <select
              id="aisdp-season"
              className="aisdp-select"
              value={scenario.season}
              onChange={(e) => onScenarioChange({ season: e.target.value })}
            >
              {SEASON_IDS.map((s) => (
                <option key={s} value={s}>
                  {SEASON_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div className="aisdp-field">
            <label htmlFor="aisdp-app-date">Application Date (optional)</label>
            <input
              id="aisdp-app-date"
              type="date"
              className="aisdp-input"
              value={scenario.applicationDate}
              onChange={(e) => onScenarioChange({ applicationDate: e.target.value })}
            />
          </div>

          <div className="aisdp-field">
            <label htmlFor="aisdp-purchase-date">Purchase / Invoice Date (optional)</label>
            <input
              id="aisdp-purchase-date"
              type="date"
              className="aisdp-input"
              value={scenario.purchaseDate}
              onChange={(e) => onScenarioChange({ purchaseDate: e.target.value })}
            />
          </div>
        </div>

        <p className="aisdp-meta" style={{ marginTop: '0.75rem' }}>
          <strong>Scheme family:</strong> {track.schemeFamily} ·{' '}
          <strong>Portal:</strong> {jurisdiction.portalName} ·{' '}
          <strong>Rule certainty:</strong> {jurisdiction.ruleCertainty.replace(/_/g, ' ')}
        </p>
        <p className="aisdp-meta">{track.keyRiskNote}</p>
      </div>

      {warnings.map((warn) => (
        <div
          key={warn.id}
          role="alert"
          className={`aisdp-notice ${
            warn.severity === 'high'
              ? 'aisdp-notice--danger'
              : warn.severity === 'medium'
                ? 'aisdp-notice--warn'
                : 'aisdp-notice--info'
          }`}
        >
          <strong>{warn.title}:</strong> {warn.message}
        </div>
      ))}

      <div className="aisdp-stats" aria-label="Dependency plan summary">
        <div className="aisdp-stat">
          <div className="aisdp-stat__value">{summary.readinessPercent}%</div>
          <div className="aisdp-stat__label">
            Citizen-checked steps ({summary.completedApplicable}/{summary.applicableTotal})
          </div>
        </div>
        <div className="aisdp-stat">
          <div className="aisdp-stat__value">{summary.blockedCount}</div>
          <div className="aisdp-stat__label">Active blockers</div>
        </div>
        <div className="aisdp-stat">
          <div className="aisdp-stat__value">{summary.readyCount}</div>
          <div className="aisdp-stat__label">Ready next actions</div>
        </div>
        <div className="aisdp-stat">
          <div className="aisdp-stat__value">{summary.unconfirmedCount}</div>
          <div className="aisdp-stat__label">Unconfirmed / stale steps</div>
        </div>
      </div>

      <div className="aisdp-notice aisdp-notice--info">
        <strong>Earliest recommended grievance route:</strong> Tier {recommendedGrievanceTier.level} —{' '}
        {recommendedGrievanceTier.title} ({recommendedGrievanceTier.roles}).{' '}
        {plan.primaryBlocker
          ? `Triggered by active blocker: "${plan.primaryBlocker.title}" impacting ${plan.primaryBlocker.transitiveDependents.length} downstream step(s).`
          : 'No active blocker marked yet. Use Tier 0 desk checks first, and verify missing official records before escalating.'}
      </div>

      <div className="aisdp-card__header">
        <h2 className="aisdp-card__title">Dependency chain ({nodes.length} steps)</h2>
        <button type="button" className="aisdp-btn aisdp-no-print" onClick={onResetStatuses}>
          Reset step statuses
        </button>
      </div>

      {nodes.map((node) => (
        <article key={node.id} className={cardStateClass(node.computedState)}>
          <div className="aisdp-card__header">
            <div>
              <span className="aisdp-meta">
                Step {node.order} · {node.stage}
              </span>
              <h3 className="aisdp-card__title">{node.title}</h3>
            </div>
            <div className="aisdp-btn-row">
              <span
                className={
                  node.computedState === 'active_blocker' ||
                  node.computedState === 'blocked_by_upstream'
                    ? 'aisdp-badge aisdp-badge--blocker'
                    : 'aisdp-badge aisdp-badge--missing'
                }
              >
                {COMPUTED_LABELS[node.computedState]}
              </span>
              {node.source && (
                <span className={freshnessClass(node.source.freshness)}>
                  Source: {node.source.freshness}
                </span>
              )}
            </div>
          </div>

          <div className="aisdp-grid" style={{ alignItems: 'end', marginBottom: '0.5rem' }}>
            <div className="aisdp-field">
              <label htmlFor={`aisdp-node-${node.id}`}>Your checked status</label>
              <select
                id={`aisdp-node-${node.id}`}
                className="aisdp-select"
                value={node.userStatus}
                onChange={(e) => onNodeStatusChange(node.id, e.target.value)}
              >
                {NODE_STATUS_VALUES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
            <p className="aisdp-meta">
              <strong>Prerequisites:</strong>{' '}
              {node.activeDeps.length > 0 ? node.activeDeps.join(', ') : 'None (root step)'}
              <br />
              <strong>Downstream impact:</strong> {node.transitiveDependents.length} step(s)
              {node.upstreamBlockers.length > 0 && (
                <>
                  <br />
                  <strong>Blocked by:</strong> {node.upstreamBlockers.join(', ')}
                </>
              )}
            </p>
          </div>

          <p className="aisdp-meta">
            <strong>Evidence to note:</strong> {node.requiredEvidence}
          </p>
          <p className="aisdp-meta">
            <strong>Timing uncertainty:</strong> {node.typicalWindowNote}
          </p>
          <p className="aisdp-meta">
            <strong>If stalled (Tier {node.authorityTier.level}):</strong> {node.grievanceHint}
          </p>
          {node.source && (
            <p className="aisdp-meta">
              <strong>Provenance:</strong> {node.source.title} · Review state:{' '}
              {node.source.reviewState} · Confirmed fact eligible:{' '}
              <strong>{node.sourceConfirmed ? 'Yes (within 90d & reviewed)' : 'No — verify locally'}</strong>
            </p>
          )}
        </article>
      ))}
    </section>
  );
}

export function AuthoritiesPanel({ plan }) {
  const { jurisdiction, authorityLadder, primaryBlocker } = plan;

  return (
    <section aria-labelledby="aisdp-tab-authorities">
      <div className="aisdp-card">
        <h2 className="aisdp-card__title">Jurisdiction mapping: {jurisdiction.name}</h2>
        <p className="aisdp-meta">
          <strong>Primary portal:</strong> {jurisdiction.portalName}
        </p>
        <p className="aisdp-meta">
          <strong>Land record system:</strong> {jurisdiction.landRecordSystem}
        </p>
        <p className="aisdp-meta">
          <strong>Local desk:</strong> {jurisdiction.localDesk}
        </p>
        <p className="aisdp-meta">
          <strong>District authority:</strong> {jurisdiction.districtAuthority}
        </p>
        <p className="aisdp-meta">
          <strong>State authority:</strong> {jurisdiction.stateAuthority}
        </p>
        <ul className="aisdp-list">
          {jurisdiction.uncertainNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>

      {primaryBlocker && (
        <div className="aisdp-notice aisdp-notice--danger">
          <strong>Active blocker routing:</strong> Step &ldquo;{primaryBlocker.title}&rdquo; routes
          first to <strong>Tier {primaryBlocker.authorityTier.level}</strong> (
          {primaryBlocker.authorityTier.title}). {primaryBlocker.grievanceHint}
        </div>
      )}

      <h2 className="aisdp-card__title" style={{ marginBottom: '0.75rem' }}>
        5-tier grievance & escalation ladder
      </h2>
      {authorityLadder.map((tier) => (
        <article
          key={tier.id}
          className={`aisdp-card ${
            primaryBlocker && primaryBlocker.authorityTier.id === tier.id
              ? 'aisdp-card--blocker'
              : ''
          }`}
        >
          <div className="aisdp-card__header">
            <h3 className="aisdp-card__title">
              Tier {tier.level}: {tier.title}
            </h3>
            {primaryBlocker && primaryBlocker.authorityTier.id === tier.id && (
              <span className="aisdp-badge aisdp-badge--blocker">Matched to active blocker</span>
            )}
          </div>
          <p className="aisdp-meta">
            <strong>Authorities / desks:</strong> {tier.roles}
          </p>
          <p className="aisdp-meta">
            <strong>Handles:</strong> {tier.handles}
          </p>
          <p className="aisdp-meta">
            <strong>When to escalate:</strong> {tier.escalationTrigger}
          </p>
          <p className="aisdp-meta">
            <strong>Prepare first:</strong> {tier.prepareBeforeEscalating}
          </p>
        </article>
      ))}

      <div className="aisdp-card">
        <h2 className="aisdp-card__title">Related Civic Help Setu tools (no duplication)</h2>
        <ul className="aisdp-list">
          {COMPANION_TOOLS.map((tool) => (
            <li key={tool.to}>
              <Link to={tool.to}>{tool.label}</Link> — {tool.description}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function OfficialSourcesPanel({ evaluatedSources, selectedJurisdiction }) {
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [query, setQuery] = useState('');

  const summary = summarizeSourceReviewQueue(evaluatedSources);
  const filtered = filterOfficialSources(evaluatedSources, {
    freshness: freshnessFilter,
    jurisdiction: jurisdictionFilter,
    query,
  });

  return (
    <section aria-labelledby="aisdp-tab-sources">
      <div className="aisdp-notice aisdp-notice--info">
        <strong>Official sources only (reference date: {REFERENCE_DATE}).</strong> Unverified
        community reports are strictly excluded from this catalog and never influence review states.
      </div>

      <div className="aisdp-stats" aria-label="Official source review queue">
        <div className="aisdp-stat">
          <div className="aisdp-stat__value">{summary.confirmedEligible}</div>
          <div className="aisdp-stat__label">Reviewed &amp; verified (&le;90d)</div>
        </div>
        <div className="aisdp-stat">
          <div className="aisdp-stat__value">{summary.aging}</div>
          <div className="aisdp-stat__label">Aging (91–180d)</div>
        </div>
        <div className="aisdp-stat">
          <div className="aisdp-stat__value">{summary.stale + summary.expired}</div>
          <div className="aisdp-stat__label">Stale / Expired (&gt;180d)</div>
        </div>
        <div className="aisdp-stat">
          <div className="aisdp-stat__value">
            {summary.conflicting + summary.missing + summary.unavailable}
          </div>
          <div className="aisdp-stat__label">Conflicting / Missing / Unavailable</div>
        </div>
      </div>

      <div className="aisdp-card">
        <div className="aisdp-grid">
          <div className="aisdp-field">
            <label htmlFor="aisdp-src-freshness">Filter by freshness</label>
            <select
              id="aisdp-src-freshness"
              className="aisdp-select"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="all">All freshness states</option>
              {FRESHNESS_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="aisdp-field">
            <label htmlFor="aisdp-src-jurisdiction">Filter by jurisdiction</label>
            <select
              id="aisdp-src-jurisdiction"
              className="aisdp-select"
              value={jurisdictionFilter}
              onChange={(e) => setJurisdictionFilter(e.target.value)}
            >
              <option value="all">All jurisdictions</option>
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                  {j.code === selectedJurisdiction ? ' (selected)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="aisdp-field">
            <label htmlFor="aisdp-src-search">Search official sources</label>
            <input
              id="aisdp-src-search"
              type="search"
              className="aisdp-input"
              placeholder="e.g., PFMS, SMAM, MahaDBT"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Try broadening your freshness, jurisdiction, or search filter."
          actionLabel="Clear filters"
          onAction={() => {
            setFreshnessFilter('all');
            setJurisdictionFilter('all');
            setQuery('');
          }}
        />
      ) : (
        filtered.map((src) => (
          <article key={src.id} className="aisdp-card">
            <div className="aisdp-card__header">
              <div>
                <h3 className="aisdp-card__title">{src.title}</h3>
                <p className="aisdp-meta">
                  {src.authority} · Jurisdiction: {src.jurisdiction} · Version: {src.ruleVersion}
                </p>
              </div>
              <div className="aisdp-btn-row">
                <span className={freshnessClass(src.freshness)}>{src.freshness}</span>
                <span className="aisdp-badge aisdp-badge--missing">
                  Review: {src.reviewState}
                </span>
              </div>
            </div>
            <p className="aisdp-meta">{src.reason}</p>
            <p className="aisdp-meta">
              <strong>Effective:</strong> {src.effectiveDate || 'Not specified'} ·{' '}
              <strong>Last verified:</strong> {src.lastVerifiedDate || 'Missing'} ·{' '}
              <strong>Confirmed fact eligible:</strong>{' '}
              {src.confirmedEligible ? 'Yes' : 'No'}
            </p>
            <p className="aisdp-meta">{src.scopeNote}</p>
            {src.urlValid && src.sourceUrl ? (
              <p className="aisdp-meta">
                <a href={src.sourceUrl} target="_blank" rel="noopener noreferrer">
                  Open official domain ({new URL(src.sourceUrl).hostname})
                </a>
              </p>
            ) : (
              <p className="aisdp-meta">
                <em>No validated HTTPS official URL available for this entry.</em>
              </p>
            )}
          </article>
        ))
      )}
    </section>
  );
}

export function CommunityReportsPanel({
  reports,
  defaultJurisdiction,
  defaultTrackId,
  onSubmitReport,
  onDeleteLocalReport,
}) {
  const [jurisdiction, setJurisdiction] = useState(defaultJurisdiction || 'IN');
  const [trackId, setTrackId] = useState(defaultTrackId || 'certified_seed');
  const [category, setCategory] = useState('portal_sync_delay');
  const [observedDate, setObservedDate] = useState(REFERENCE_DATE);
  const [summary, setSummary] = useState('');
  const [feedback, setFeedback] = useState({ error: '', success: '' });
  const [filterJurisdiction, setFilterJurisdiction] = useState('all');

  const visibleReports = filterCommunityReports(reports, {
    jurisdiction: filterJurisdiction,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = onSubmitReport({
      jurisdiction,
      trackId,
      category,
      observedDate,
      summary,
    });
    if (!result.ok) {
      setFeedback({ error: result.errors.join(' '), success: '' });
      return;
    }
    setSummary('');
    const redactionNote =
      result.report.redactedFlags?.length > 0
        ? ` Automatically redacted: ${result.report.redactedFlags.join(', ')}.`
        : '';
    setFeedback({
      error: '',
      success: `Saved locally as UNVERIFIED COMMUNITY REPORT (never sent to any server).${redactionNote}`,
    });
  };

  return (
    <section aria-labelledby="aisdp-tab-community">
      <div className="aisdp-notice aisdp-notice--community">
        <strong>UNVERIFIED COMMUNITY REPORTS — STRICTLY SEPARATED FROM OFFICIAL INFORMATION.</strong>{' '}
        Every entry below is marked <code>Officially confirmed: No</code>. Pre-seeded examples are
        synthetic illustrations only. Your submitted notes stay strictly in this browser with
        automatic PII redaction.
      </div>

      <form className="aisdp-card" onSubmit={handleSubmit}>
        <h2 className="aisdp-card__title" style={{ marginBottom: '0.75rem' }}>
          Add a local unverified observation
        </h2>
        <div className="aisdp-grid">
          <div className="aisdp-field">
            <label htmlFor="aisdp-comm-jurisdiction">State / UT</label>
            <select
              id="aisdp-comm-jurisdiction"
              className="aisdp-select"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>
          <div className="aisdp-field">
            <label htmlFor="aisdp-comm-track">Subsidy track</label>
            <select
              id="aisdp-comm-track"
              className="aisdp-select"
              value={trackId}
              onChange={(e) => setTrackId(e.target.value)}
            >
              {SUBSIDY_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="aisdp-field">
            <label htmlFor="aisdp-comm-cat">Issue category</label>
            <select
              id="aisdp-comm-cat"
              className="aisdp-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {COMMUNITY_REPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {REPORT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="aisdp-field">
            <label htmlFor="aisdp-comm-date">Observed date</label>
            <input
              id="aisdp-comm-date"
              type="date"
              className="aisdp-input"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
            />
          </div>
        </div>
        <div className="aisdp-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="aisdp-comm-summary">
            Observation summary (no names, phone numbers, Aadhaar, bank details, or OTPs)
          </label>
          <textarea
            id="aisdp-comm-summary"
            className="aisdp-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what happened generally (e.g., PoS terminal refused printed receipt)."
          />
        </div>
        <div className="aisdp-btn-row" style={{ marginTop: '0.75rem' }}>
          <button type="submit" className="aisdp-btn aisdp-btn--primary">
            Save unverified note locally
          </button>
        </div>
        {feedback.error && <p className="aisdp-error" role="alert">{feedback.error}</p>}
        {feedback.success && <p className="aisdp-success" role="status">{feedback.success}</p>}
      </form>

      <div className="aisdp-card__header">
        <h2 className="aisdp-card__title">Unverified reports ({visibleReports.length})</h2>
        <div className="aisdp-field" style={{ maxWidth: 240 }}>
          <label htmlFor="aisdp-comm-filter">Filter by State / UT</label>
          <select
            id="aisdp-comm-filter"
            className="aisdp-select"
            value={filterJurisdiction}
            onChange={(e) => setFilterJurisdiction(e.target.value)}
          >
            <option value="all">All</option>
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.code} value={j.code}>
                {j.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {visibleReports.length === 0 ? (
        <EmptyState
          title="No unverified reports for this filter"
          message="Unverified community notes remain separate from official guidance."
        />
      ) : (
        visibleReports.map((rep) => (
          <article key={rep.id} className="aisdp-card">
            <div className="aisdp-card__header">
              <div className="aisdp-btn-row">
                <span className="aisdp-badge aisdp-badge--unverified">
                  UNVERIFIED COMMUNITY REPORT
                </span>
                <span className="aisdp-badge aisdp-badge--missing">
                  Officially confirmed: No
                </span>
                {rep.isSyntheticSample && (
                  <span className="aisdp-badge aisdp-badge--aging">Illustrative sample</span>
                )}
              </div>
              {!rep.isSyntheticSample && (
                <button
                  type="button"
                  className="aisdp-btn"
                  onClick={() => onDeleteLocalReport(rep.id)}
                >
                  Remove
                </button>
              )}
            </div>
            <p style={{ margin: '0.4rem 0' }}>{rep.summary}</p>
            <p className="aisdp-meta">
              State: {rep.jurisdiction} · Track: {rep.trackId} · Category:{' '}
              {REPORT_CATEGORY_LABELS[rep.category] || rep.category} · Date: {rep.observedDate}
            </p>
          </article>
        ))
      )}
    </section>
  );
}

export function ChecklistAndLogPanel({
  plan,
  checkedItems,
  onToggleCheck,
  localLogs,
  onAddLog,
  onDeleteLog,
  onExport,
  onClearAll,
  exportPreview,
}) {
  const [entryType, setEntryType] = useState('application_token');
  const [label, setLabel] = useState('');
  const [maskedRef, setMaskedRef] = useState('');
  const [entryDate, setEntryDate] = useState(REFERENCE_DATE);
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState({ error: '', success: '' });

  const handleAdd = (e) => {
    e.preventDefault();
    const result = onAddLog({ entryType, label, maskedRef, entryDate, notes });
    if (!result.ok) {
      setFeedback({ error: result.errors.join(' '), success: '' });
      return;
    }
    setLabel('');
    setMaskedRef('');
    setNotes('');
    const redactionMsg =
      result.entry.redactedFlags?.length > 0
        ? ` Auto-redacted: ${result.entry.redactedFlags.join(', ')}.`
        : '';
    setFeedback({
      error: '',
      success: `Added masked local note (not an official submission).${redactionMsg}`,
    });
  };

  return (
    <section aria-labelledby="aisdp-tab-checklist">
      <div className="aisdp-card">
        <h2 className="aisdp-card__title">Evidence readiness checklist ({plan.track.shortLabel})</h2>
        <p className="aisdp-meta">
          No file uploads are accepted here — keep physical receipts and official copies safely in
          your own folder.
        </p>
        {plan.checklist.map((item) => (
          <div key={item.id} className="aisdp-checklist-item">
            <input
              id={`aisdp-chk-${item.id}`}
              type="checkbox"
              checked={checkedItems.includes(item.id)}
              onChange={() => onToggleCheck(item.id)}
            />
            <label htmlFor={`aisdp-chk-${item.id}`}>
              <strong>{item.label}</strong>
              {item.required && ' (recommended)'}
              <br />
              <span className="aisdp-meta">{item.privacyNote}</span>
            </label>
          </div>
        ))}
      </div>

      <form className="aisdp-card" onSubmit={handleAdd}>
        <h2 className="aisdp-card__title" style={{ marginBottom: '0.75rem' }}>
          Add a masked local reference log entry
        </h2>
        <div className="aisdp-grid">
          <div className="aisdp-field">
            <label htmlFor="aisdp-log-type">Entry type</label>
            <select
              id="aisdp-log-type"
              className="aisdp-select"
              value={entryType}
              onChange={(e) => setEntryType(e.target.value)}
            >
              {LOG_ENTRY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {LOG_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="aisdp-field">
            <label htmlFor="aisdp-log-label">Short label</label>
            <input
              id="aisdp-log-label"
              type="text"
              className="aisdp-input"
              placeholder="e.g., Block drip application"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <div className="aisdp-field">
            <label htmlFor="aisdp-log-ref">Masked reference (max 8 digits)</label>
            <input
              id="aisdp-log-ref"
              type="text"
              className="aisdp-input"
              placeholder="e.g., APP-****42"
              value={maskedRef}
              onChange={(e) => setMaskedRef(e.target.value)}
            />
          </div>
          <div className="aisdp-field">
            <label htmlFor="aisdp-log-date">Date</label>
            <input
              id="aisdp-log-date"
              type="date"
              className="aisdp-input"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
            />
          </div>
        </div>
        <div className="aisdp-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="aisdp-log-notes">Notes (auto-redacts sensitive values)</label>
          <textarea
            id="aisdp-log-notes"
            className="aisdp-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record factual dates and office steps only."
          />
        </div>
        <div className="aisdp-btn-row" style={{ marginTop: '0.75rem' }}>
          <button type="submit" className="aisdp-btn aisdp-btn--primary">
            Add masked entry
          </button>
        </div>
        {feedback.error && <p className="aisdp-error" role="alert">{feedback.error}</p>}
        {feedback.success && <p className="aisdp-success" role="status">{feedback.success}</p>}
      </form>

      <div className="aisdp-card">
        <div className="aisdp-card__header">
          <h2 className="aisdp-card__title">Local log entries ({localLogs.length})</h2>
          <div className="aisdp-btn-row aisdp-no-print">
            <button type="button" className="aisdp-btn" onClick={() => onExport('json')}>
              Export JSON
            </button>
            <button type="button" className="aisdp-btn" onClick={() => onExport('csv')}>
              Export CSV
            </button>
            <button type="button" className="aisdp-btn" onClick={() => onExport('txt')}>
              Export TXT
            </button>
            <button type="button" className="aisdp-btn aisdp-btn--danger" onClick={onClearAll}>
              Clear all local data
            </button>
          </div>
        </div>

        {localLogs.length === 0 ? (
          <EmptyState
            title="No local log entries yet"
            message="Add masked references above to keep a private, device-only trail of applications and grievances."
            compact
          />
        ) : (
          localLogs.map((entry) => (
            <div key={entry.id} className="aisdp-checklist-item" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>{entry.label}</strong>{' '}
                <span className="aisdp-badge aisdp-badge--missing">Local note · Unverified</span>
                <p className="aisdp-meta">
                  {entry.entryDate} · {LOG_TYPE_LABELS[entry.entryType] || entry.entryType} · Ref:{' '}
                  {entry.maskedRef || 'none'}
                </p>
                {entry.notes && <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem' }}>{entry.notes}</p>}
              </div>
              <button
                type="button"
                className="aisdp-btn"
                onClick={() => onDeleteLog(entry.id)}
              >
                Delete
              </button>
            </div>
          ))
        )}

        {exportPreview && (
          <div style={{ marginTop: '0.75rem' }}>
            <p className="aisdp-meta">
              <strong>Latest export preview ({exportPreview.format.toUpperCase()})</strong> —
              re-redacted &amp; watermarked as independent:
            </p>
            <pre className="aisdp-pre">{exportPreview.content}</pre>
          </div>
        )}
      </div>
    </section>
  );
}
