/**
 * @file NavigatorPanels.jsx
 * @description Accessible tab panels for Issue #7491:
 * - WorkflowNavigatorPanel
 * - AuthoritiesAndJurisdictionsPanel
 * - OfficialSourcesPanel
 * - CommunityReportsPanel (STRICTLY SEPARATED from official sources)
 * - ChecklistAndLocalLogPanel
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_LADDER,
  CLAIM_EVENT_CATALOG,
  COMPANION_TOOL_LINKS,
  JURISDICTION_PROFILES,
} from './catalog.js';
import {
  buildRedactedCaseSummary,
  createLocalCommunityReport,
  createLocalTimelineEntry,
  evaluateReviewQueueSummary,
  exportAsCsv,
  exportAsJson,
  exportAsText,
  filterCommunityReports,
  filterOfficialSources,
} from './engine.js';
import {
  FARMER_ENROLMENT_OPTIONS,
  FRESHNESS_STATUSES,
  REVIEW_STATES,
  SEASON_OPTIONS,
  TIMELINE_STAGE_IDS,
} from './schema.js';
import { PLAIN_LANGUAGE_GLOSSARY } from './translations.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function FreshnessBadge({ status }) {
  return (
    <span className={`crop-nav__badge crop-nav__badge--${status || 'missing'}`}>
      Freshness: {status || 'missing'}
    </span>
  );
}

export function WorkflowNavigatorPanel({
  plan,
  stateCode,
  onStateChange,
  eventTypeId,
  onEventTypeChange,
  seasonId,
  onSeasonChange,
  enrolmentType,
  onEnrolmentChange,
  eventDate,
  onEventDateChange,
  harvestDate,
  onHarvestDateChange,
}) {
  return (
    <div className="crop-nav__panel">
      <section className="crop-nav__card" aria-labelledby="crop-nav-config-heading">
        <h2 id="crop-nav-config-heading">Configure your claim event scenario</h2>
        <p className="crop-nav__muted">
          No Aadhaar, PAN, bank account, or phone number is requested. Selections stay strictly on this device.
        </p>
        <div className="crop-nav__grid">
          <div className="crop-nav__field">
            <label htmlFor="crop-nav-state">State / UT jurisdiction</label>
            <select
              id="crop-nav-state"
              className="crop-nav__select"
              value={stateCode}
              onChange={(e) => onStateChange(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>

          <div className="crop-nav__field">
            <label htmlFor="crop-nav-event">Claim event type</label>
            <select
              id="crop-nav-event"
              className="crop-nav__select"
              value={eventTypeId}
              onChange={(e) => onEventTypeChange(e.target.value)}
            >
              {CLAIM_EVENT_CATALOG.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="crop-nav__field">
            <label htmlFor="crop-nav-season">Crop season</label>
            <select
              id="crop-nav-season"
              className="crop-nav__select"
              value={seasonId}
              onChange={(e) => onSeasonChange(e.target.value)}
            >
              {SEASON_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="crop-nav__field">
            <label htmlFor="crop-nav-enrolment">Enrolment type</label>
            <select
              id="crop-nav-enrolment"
              className="crop-nav__select"
              value={enrolmentType}
              onChange={(e) => onEnrolmentChange(e.target.value)}
            >
              {FARMER_ENROLMENT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="crop-nav__field">
            <label htmlFor="crop-nav-event-date">Loss event date (optional, YYYY-MM-DD)</label>
            <input
              id="crop-nav-event-date"
              type="date"
              className="crop-nav__input"
              value={eventDate}
              onChange={(e) => onEventDateChange(e.target.value)}
            />
          </div>

          {plan.eventConfig.maxPostHarvestDays ? (
            <div className="crop-nav__field">
              <label htmlFor="crop-nav-harvest-date">Harvest date (optional, 14-day check)</label>
              <input
                id="crop-nav-harvest-date"
                type="date"
                className="crop-nav__input"
                value={harvestDate}
                onChange={(e) => onHarvestDateChange(e.target.value)}
              />
            </div>
          ) : null}
        </div>
      </section>

      {plan.uncertaintyAlerts.length > 0 && (
        <section aria-label="Uncertainty, missing, and conflicting data alerts">
          {plan.uncertaintyAlerts.map((alert, idx) => (
            <div
              key={`${alert.title}-${idx}`}
              className={`crop-nav__banner crop-nav__banner--${
                alert.severity === 'conflict' ? 'conflict' : 'warning'
              }`}
              role="status"
            >
              <strong>{alert.title}:</strong> {alert.detail}
            </div>
          ))}
        </section>
      )}

      <section className="crop-nav__card" aria-labelledby="crop-nav-intimation-heading">
        <h2 id="crop-nav-intimation-heading">Intimation & assessment summary</h2>
        <div className="crop-nav__badges">
          <span className="crop-nav__badge">Approach: {plan.eventConfig.approach}</span>
          <span className="crop-nav__badge">
            State review: {plan.jurisdiction.reviewState}
          </span>
          {plan.eventConfig.onAccountAdvancePossible ? (
            <span className="crop-nav__badge crop-nav__badge--aging">
              On-account advance may apply if state notifies
            </span>
          ) : null}
        </div>
        <p>
          <strong>{plan.deadlineStatus.headline}</strong>
        </p>
        <p>{plan.deadlineStatus.detail}</p>
        {plan.deadlineStatus.postHarvestWarning && (
          <p className="crop-nav__banner crop-nav__banner--warning">
            {plan.deadlineStatus.postHarvestWarning}
          </p>
        )}
        <p className="crop-nav__muted">
          <strong>Key caveat:</strong> {plan.eventConfig.keyCaveat}
        </p>
      </section>

      <section className="crop-nav__card" aria-labelledby="crop-nav-steps-heading">
        <h2 id="crop-nav-steps-heading">Step-by-step assessment process</h2>
        <ol className="crop-nav__steps">
          {plan.workflowSteps.map((step) => (
            <li key={step.id} className="crop-nav__step">
              <strong>
                Step {step.stepNumber}: {step.title}
              </strong>
              <p>{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="crop-nav__card" aria-labelledby="crop-nav-track-heading">
        <h2 id="crop-nav-track-heading">Assigned assessment track: {plan.assessmentTrack.title}</h2>
        <p>
          <strong>Who conducts it:</strong> {plan.assessmentTrack.whoAssesses}
        </p>
        <p>
          <strong>Records/evidence used:</strong> {plan.assessmentTrack.evidenceUsed}
        </p>
        <p className="crop-nav__muted">{plan.assessmentTrack.transparencyNote}</p>
      </section>

      <section className="crop-nav__card" aria-labelledby="crop-nav-linked-sources-heading">
        <h2 id="crop-nav-linked-sources-heading">
          Linked official sources ({plan.linkedSources.length})
        </h2>
        <div className="crop-nav__grid">
          {plan.linkedSources.map((src) => (
            <article key={src.id} className="crop-nav__card">
              <h3>{src.title}</h3>
              <div className="crop-nav__badges">
                <FreshnessBadge status={src.freshness.status} />
                <span className="crop-nav__badge">Review: {src.reviewState}</span>
              </div>
              <p className="crop-nav__muted">{src.publisher}</p>
              <p>{src.summary}</p>
              {src.conflictNote && (
                <p className="crop-nav__banner crop-nav__banner--conflict">
                  {src.conflictNote}
                </p>
              )}
              <p className="crop-nav__muted">
                Last verified: {src.lastVerifiedDate || 'missing'} · {src.freshness.label}
              </p>
              {src.freshness.urlCheck.valid ? (
                <a
                  href={src.freshness.urlCheck.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open official source ({src.freshness.urlCheck.host})
                </a>
              ) : (
                <span className="crop-nav__muted">Official link unavailable / unverified</span>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AuthoritiesAndJurisdictionsPanel({ plan }) {
  return (
    <div className="crop-nav__panel">
      <section className="crop-nav__card" aria-labelledby="crop-nav-ladder-heading">
        <h2 id="crop-nav-ladder-heading">Authority mapping & escalation ladder</h2>
        <p className="crop-nav__muted">
          Always request a dated docket or receipt ID at each tier before escalating to the next authority.
        </p>
        <div className="crop-nav__grid">
          {(plan?.mappedAuthorities || AUTHORITY_LADDER).map((tier) => (
            <article key={tier.id} className="crop-nav__card">
              <div className="crop-nav__badges">
                <span className="crop-nav__badge">Tier {tier.tier}</span>
                <span className="crop-nav__badge">{tier.jurisdictionScope}</span>
              </div>
              <h3>{tier.title}</h3>
              <p>{tier.applicableNote || tier.role}</p>
              <p>
                <strong>Expected output:</strong> {tier.expectedOutput}
              </p>
              <p className="crop-nav__muted">
                <strong>When to escalate:</strong> {tier.escalationTrigger}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="crop-nav__card" aria-labelledby="crop-nav-jurisdictions-heading">
        <h2 id="crop-nav-jurisdictions-heading">Jurisdiction variation matrix</h2>
        <p className="crop-nav__muted">
          Commercial crop insurance (PMFBY/RWBCIS) is separate from Revenue/Disaster Relief (SDRF/NDRF) and state-run schemes (such as JRFRY or BSB).
        </p>
        <div className="crop-nav__table-wrap">
          <table className="crop-nav__table">
            <thead>
              <tr>
                <th scope="col">State / UT</th>
                <th scope="col">Scheme model</th>
                <th scope="col">Key variation & relief separation</th>
                <th scope="col">Uncertain / unverified fields</th>
                <th scope="col">Review state</th>
              </tr>
            </thead>
            <tbody>
              {JURISDICTION_PROFILES.map((j) => (
                <tr key={j.code}>
                  <td>
                    <strong>{j.name}</strong>
                    <div className="crop-nav__muted">
                      Verified: {j.lastVerifiedDate || 'missing'}
                    </div>
                  </td>
                  <td>{j.schemeModel}</td>
                  <td>
                    <p>{j.stateVariationSummary}</p>
                    <p className="crop-nav__muted">{j.distinctReliefChannelNote}</p>
                  </td>
                  <td>
                    <ul>
                      {j.uncertainFields.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </td>
                  <td>
                    <span className="crop-nav__badge">{j.reviewState}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="crop-nav__card" aria-labelledby="crop-nav-glossary-heading">
        <h2 id="crop-nav-glossary-heading">Plain-language glossary</h2>
        <dl>
          {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
            <div key={item.term} style={{ marginBottom: '0.65rem' }}>
              <dt>
                <strong>{item.term}</strong>
              </dt>
              <dd style={{ marginLeft: '1rem' }}>{item.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export function OfficialSourcesPanel({ referenceDate }) {
  const [stateFilter, setStateFilter] = useState('ALL');
  const [freshnessFilter, setFreshnessFilter] = useState('ALL');
  const [reviewFilter, setReviewFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  const summary = useMemo(
    () => evaluateReviewQueueSummary(referenceDate),
    [referenceDate],
  );

  const filteredSources = useMemo(
    () =>
      filterOfficialSources({
        stateCode: stateFilter,
        freshnessFilter,
        reviewFilter,
        query,
        referenceDate,
      }),
    [stateFilter, freshnessFilter, reviewFilter, query, referenceDate],
  );

  return (
    <div className="crop-nav__panel">
      <section className="crop-nav__card" aria-labelledby="crop-nav-review-summary-heading">
        <h2 id="crop-nav-review-summary-heading">
          Official source provenance, freshness & review state
        </h2>
        <p className="crop-nav__muted">
          Reference date: {referenceDate}. Unverified, stale, expired, conflicting, or unavailable entries are NOT presented as confirmed facts. Community reports are excluded from this table.
        </p>
        <div className="crop-nav__badges">
          <span className="crop-nav__badge">Total: {summary.total}</span>
          <span className="crop-nav__badge crop-nav__badge--verified">
            Verified: {summary.verified}
          </span>
          <span className="crop-nav__badge crop-nav__badge--aging">
            Aging: {summary.aging}
          </span>
          <span className="crop-nav__badge crop-nav__badge--stale">
            Stale: {summary.stale}
          </span>
          <span className="crop-nav__badge crop-nav__badge--expired">
            Expired: {summary.expired}
          </span>
          <span className="crop-nav__badge crop-nav__badge--conflicting">
            Conflicting: {summary.conflicting}
          </span>
          <span className="crop-nav__badge crop-nav__badge--unavailable">
            Unavailable: {summary.unavailable}
          </span>
          <span className="crop-nav__badge">
            Needs human review: {summary.needsHumanReview}
          </span>
        </div>

        <div className="crop-nav__grid" style={{ marginTop: '0.85rem' }}>
          <div className="crop-nav__field">
            <label htmlFor="src-filter-state">Jurisdiction</label>
            <select
              id="src-filter-state"
              className="crop-nav__select"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="ALL">All jurisdictions</option>
              {JURISDICTION_PROFILES.filter((j) => j.code !== 'OTHER').map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>
          <div className="crop-nav__field">
            <label htmlFor="src-filter-freshness">Freshness status</label>
            <select
              id="src-filter-freshness"
              className="crop-nav__select"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="ALL">All freshness states</option>
              {Object.values(FRESHNESS_STATUSES).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="crop-nav__field">
            <label htmlFor="src-filter-review">Review state</label>
            <select
              id="src-filter-review"
              className="crop-nav__select"
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value)}
            >
              <option value="ALL">All review states</option>
              {Object.values(REVIEW_STATES).map((rs) => (
                <option key={rs} value={rs}>
                  {rs}
                </option>
              ))}
            </select>
          </div>
          <div className="crop-nav__field">
            <label htmlFor="src-filter-query">Search official sources</label>
            <input
              id="src-filter-query"
              type="search"
              className="crop-nav__input"
              placeholder="e.g., KRPH, DGRC, JRFRY"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </section>

      {filteredSources.length === 0 ? (
        <EmptyState
          title="No official sources match your filters"
          message="Try clearing search text or widening the freshness/review filters."
          actionLabel="Reset filters"
          onAction={() => {
            setStateFilter('ALL');
            setFreshnessFilter('ALL');
            setReviewFilter('ALL');
            setQuery('');
          }}
        />
      ) : (
        <div className="crop-nav__grid">
          {filteredSources.map((src) => (
            <article key={src.id} className="crop-nav__card">
              <div className="crop-nav__badges">
                <span className="crop-nav__badge">Official reference</span>
                <FreshnessBadge status={src.freshness.status} />
                <span className="crop-nav__badge">Review: {src.reviewState}</span>
              </div>
              <h3>{src.title}</h3>
              <p className="crop-nav__muted">
                {src.publisher} · Scope: {src.jurisdictionCode} · Version: {src.ruleVersion}
              </p>
              <p>{src.summary}</p>
              {src.conflictNote && (
                <div className="crop-nav__banner crop-nav__banner--conflict">
                  <strong>Conflict note:</strong> {src.conflictNote}
                </div>
              )}
              <p className="crop-nav__muted">
                Effective: {src.effectiveDate || 'not listed'} · Last verified:{' '}
                {src.lastVerifiedDate || 'missing'} · {src.freshness.label}
              </p>
              <p className="crop-nav__muted">
                Confirmed fact eligible: {src.freshness.isConfirmedFact ? 'Yes (within 90d & reviewed)' : 'No — verify manually'}
              </p>
              {src.freshness.urlCheck.valid ? (
                <a
                  href={src.freshness.urlCheck.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open official HTTPS source ({src.freshness.urlCheck.host})
                </a>
              ) : (
                <span className="crop-nav__muted">No verified HTTPS link available</span>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function CommunityReportsPanel({
  localCommunityReports,
  onAddCommunityReport,
  referenceDate,
}) {
  const [stateFilter, setStateFilter] = useState('ALL');
  const [formStateCode, setFormStateCode] = useState('MH');
  const [formEventType, setFormEventType] = useState('localized_calamity');
  const [formDate, setFormDate] = useState(referenceDate);
  const [formAreaHint, setFormAreaHint] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [feedback, setFeedback] = useState('');
  const [errors, setErrors] = useState([]);

  const visibleReports = useMemo(
    () =>
      filterCommunityReports({
        localReports: localCommunityReports,
        stateCode: stateFilter,
      }),
    [localCommunityReports, stateFilter],
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = createLocalCommunityReport({
      stateCode: formStateCode,
      eventTypeId: formEventType,
      observedDate: formDate,
      unitAreaHint: formAreaHint,
      summary: formSummary,
    });
    if (!result.ok) {
      setErrors(result.errors);
      setFeedback('');
      return;
    }
    setErrors([]);
    onAddCommunityReport(result.report);
    const redactionMsg = result.redactions.length
      ? ` Sensitive details automatically redacted (${result.redactions.map((r) => r.label).join(', ')}).`
      : '';
    setFeedback(
      `Saved locally as UNVERIFIED community observation. It does NOT modify official rules.${redactionMsg}`,
    );
    setFormAreaHint('');
    setFormSummary('');
  };

  return (
    <div className="crop-nav__panel">
      <div className="crop-nav__banner crop-nav__banner--community" role="note">
        <strong>Strictly separated — Unverified Community Reports:</strong> Observations listed here are illustrative samples or user-entered local notes. They are <strong>never</strong> merged into official guideline records, never alter claim deadlines, and are <strong>not officially confirmed</strong>.
      </div>

      <section className="crop-nav__card crop-nav__card--community" aria-labelledby="comm-form-heading">
        <h2 id="comm-form-heading">Add a local unverified community note</h2>
        <p className="crop-nav__muted">
          Stored only on this device. Do not include personal names, phone numbers, Aadhaar, PAN, bank/IFSC, or exact home coordinates — detected PII is auto-redacted.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="crop-nav__grid">
            <div className="crop-nav__field">
              <label htmlFor="comm-state">State / UT</label>
              <select
                id="comm-state"
                className="crop-nav__select"
                value={formStateCode}
                onChange={(e) => setFormStateCode(e.target.value)}
              >
                {JURISDICTION_PROFILES.filter((j) => j.code !== 'OTHER').map((j) => (
                  <option key={j.code} value={j.code}>
                    {j.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="crop-nav__field">
              <label htmlFor="comm-event">Event category</label>
              <select
                id="comm-event"
                className="crop-nav__select"
                value={formEventType}
                onChange={(e) => setFormEventType(e.target.value)}
              >
                {CLAIM_EVENT_CATALOG.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="crop-nav__field">
              <label htmlFor="comm-date">Observed date</label>
              <input
                id="comm-date"
                type="date"
                className="crop-nav__input"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                required
              />
            </div>
            <div className="crop-nav__field">
              <label htmlFor="comm-area">Coarse block/circle hint (optional)</label>
              <input
                id="comm-area"
                type="text"
                className="crop-nav__input"
                placeholder="e.g., Sample Block"
                value={formAreaHint}
                onChange={(e) => setFormAreaHint(e.target.value)}
              />
            </div>
          </div>
          <div className="crop-nav__field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="comm-summary">Unverified observation summary (min 10 chars)</label>
            <textarea
              id="comm-summary"
              className="crop-nav__textarea"
              placeholder="Describe process delay or confusion observed locally without private identifiers..."
              value={formSummary}
              onChange={(e) => setFormSummary(e.target.value)}
              required
            />
          </div>
          {errors.length > 0 && (
            <div className="crop-nav__banner crop-nav__banner--conflict" role="alert">
              {errors.join(' ')}
            </div>
          )}
          {feedback && (
            <div className="crop-nav__banner crop-nav__banner--guardrail" role="status">
              {feedback}
            </div>
          )}
          <div className="crop-nav__btn-row" style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="crop-nav__btn">
              Save unverified note locally
            </button>
          </div>
        </form>
      </section>

      <section className="crop-nav__card" aria-labelledby="comm-list-heading">
        <div className="crop-nav__btn-row" style={{ justifyContent: 'space-between' }}>
          <h2 id="comm-list-heading">Community observations ({visibleReports.length})</h2>
          <div className="crop-nav__field" style={{ minWidth: '190px' }}>
            <label htmlFor="comm-filter-state">Filter by State / UT</label>
            <select
              id="comm-filter-state"
              className="crop-nav__select"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="ALL">All states</option>
              {JURISDICTION_PROFILES.filter((j) => j.code !== 'OTHER').map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleReports.length === 0 ? (
          <EmptyState
            title="No community reports for this state"
            message="No unverified community notes match the selected state filter."
          />
        ) : (
          <div className="crop-nav__grid" style={{ marginTop: '0.75rem' }}>
            {visibleReports.map((r) => (
              <article key={r.id} className="crop-nav__card crop-nav__card--community">
                <div className="crop-nav__badges">
                  <span className="crop-nav__badge crop-nav__badge--community">
                    UNVERIFIED COMMUNITY REPORT
                  </span>
                  <span className="crop-nav__badge">
                    {r.isIllustrativeSample ? 'Illustrative sample' : 'User-entered local note'}
                  </span>
                </div>
                <p>
                  <strong>{r.stateCode}</strong> · {r.observedDate} · {r.eventTypeId}
                </p>
                {r.unitAreaHint && <p className="crop-nav__muted">Area hint: {r.unitAreaHint}</p>}
                <p>{r.summary}</p>
                <p className="crop-nav__muted">
                  Officially confirmed: <strong>No</strong>
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function ChecklistAndLocalLogPanel({
  plan,
  checkedEvidence,
  onToggleEvidence,
  entries,
  onAddEntry,
  communityReports,
  onClearAll,
  storageMode,
  referenceDate,
}) {
  const [maskedRef, setMaskedRef] = useState('');
  const [stageId, setStageId] = useState('event_identified');
  const [entryEventDate, setEntryEventDate] = useState(referenceDate);
  const [intimationDate, setIntimationDate] = useState('');
  const [followUpDueDate, setFollowUpDueDate] = useState('');
  const [approxAreaHa, setApproxAreaHa] = useState('');
  const [insuranceUnitLabel, setInsuranceUnitLabel] = useState('');
  const [acknowledgementRef, setAcknowledgementRef] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState([]);
  const [feedback, setFeedback] = useState('');

  const previewText = useMemo(
    () =>
      buildRedactedCaseSummary({
        plan,
        entries,
        communityReports,
      }),
    [plan, entries, communityReports],
  );

  const handleAdd = (event) => {
    event.preventDefault();
    const result = createLocalTimelineEntry({
      maskedRef,
      stateCode: plan.jurisdiction.code,
      eventTypeId: plan.eventConfig.id,
      stageId,
      eventDate: entryEventDate,
      intimationDate,
      followUpDueDate,
      approxAreaHa,
      insuranceUnitLabel,
      acknowledgementRef,
      notes,
    });
    if (!result.ok) {
      setErrors(result.errors);
      setFeedback('');
      return;
    }
    setErrors([]);
    onAddEntry(result.entry);
    const redactionMsg = result.redactions.length
      ? ` Auto-redacted: ${result.redactions.map((r) => r.label).join(', ')}.`
      : '';
    setFeedback(`Saved locally as User-Entered (not officially confirmed).${redactionMsg}`);
    setMaskedRef('');
    setIntimationDate('');
    setFollowUpDueDate('');
    setApproxAreaHa('');
    setInsuranceUnitLabel('');
    setAcknowledgementRef('');
    setNotes('');
  };

  return (
    <div className="crop-nav__panel">
      <section className="crop-nav__card" aria-labelledby="chk-heading">
        <h2 id="chk-heading">Metadata-only evidence checklist ({plan.eventConfig.label})</h2>
        <p className="crop-nav__muted">
          No document or photo upload exists here. Use this checklist to keep dated, minimal metadata ready for official portals.
        </p>
        <ul className="crop-nav__checklist">
          {plan.checklist.map((item) => {
            const checked = checkedEvidence.includes(item.id);
            return (
              <li key={item.id} className="crop-nav__check-item">
                <input
                  id={`chk-${item.id}`}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleEvidence(item.id)}
                />
                <label htmlFor={`chk-${item.id}`}>
                  <strong>{item.label}</strong>
                  {item.required ? ' (Recommended/Core)' : ''}
                  <div className="crop-nav__muted">{item.privacyNote}</div>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="crop-nav__card" aria-labelledby="log-form-heading">
        <h2 id="log-form-heading">Add local claim timeline entry (device-only)</h2>
        <p className="crop-nav__muted">
          Storage mode: <strong>{storageMode}</strong>. Sensitive patterns (Aadhaar, PAN, phone, email, UPI, IFSC/bank/KCC, OTP, high-precision GPS, labeled names) are automatically redacted before saving.
        </p>
        <form onSubmit={handleAdd}>
          <div className="crop-nav__grid">
            <div className="crop-nav__field">
              <label htmlFor="entry-ref">Masked local reference (e.g., KH26-PLOT1)</label>
              <input
                id="entry-ref"
                type="text"
                className="crop-nav__input"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                required
              />
            </div>
            <div className="crop-nav__field">
              <label htmlFor="entry-stage">Workflow stage</label>
              <select
                id="entry-stage"
                className="crop-nav__select"
                value={stageId}
                onChange={(e) => setStageId(e.target.value)}
              >
                {TIMELINE_STAGE_IDS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="crop-nav__field">
              <label htmlFor="entry-date">Event date</label>
              <input
                id="entry-date"
                type="date"
                className="crop-nav__input"
                value={entryEventDate}
                onChange={(e) => setEntryEventDate(e.target.value)}
                required
              />
            </div>
            <div className="crop-nav__field">
              <label htmlFor="entry-intimation-date">Intimation date (optional)</label>
              <input
                id="entry-intimation-date"
                type="date"
                className="crop-nav__input"
                value={intimationDate}
                onChange={(e) => setIntimationDate(e.target.value)}
              />
            </div>
            <div className="crop-nav__field">
              <label htmlFor="entry-followup">Follow-up due date (optional)</label>
              <input
                id="entry-followup"
                type="date"
                className="crop-nav__input"
                value={followUpDueDate}
                onChange={(e) => setFollowUpDueDate(e.target.value)}
              />
            </div>
            <div className="crop-nav__field">
              <label htmlFor="entry-area">Approx. area in hectares (optional)</label>
              <input
                id="entry-area"
                type="number"
                step="0.01"
                min="0"
                max="500"
                className="crop-nav__input"
                value={approxAreaHa}
                onChange={(e) => setApproxAreaHa(e.target.value)}
              />
            </div>
            <div className="crop-nav__field">
              <label htmlFor="entry-iu">Coarse Insurance Unit label (optional)</label>
              <input
                id="entry-iu"
                type="text"
                className="crop-nav__input"
                placeholder="e.g., Sample Gram Panchayat"
                value={insuranceUnitLabel}
                onChange={(e) => setInsuranceUnitLabel(e.target.value)}
              />
            </div>
            <div className="crop-nav__field">
              <label htmlFor="entry-ack">Partial/masked docket note (optional)</label>
              <input
                id="entry-ack"
                type="text"
                className="crop-nav__input"
                placeholder="e.g., KRPH-XXXX"
                value={acknowledgementRef}
                onChange={(e) => setAcknowledgementRef(e.target.value)}
              />
            </div>
          </div>
          <div className="crop-nav__field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="entry-notes">Notes (auto-redacted before save)</label>
            <textarea
              id="entry-notes"
              className="crop-nav__textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Record officer office, assessment notice date, or next step..."
            />
          </div>
          {errors.length > 0 && (
            <div className="crop-nav__banner crop-nav__banner--conflict" role="alert">
              {errors.join(' ')}
            </div>
          )}
          {feedback && (
            <div className="crop-nav__banner crop-nav__banner--guardrail" role="status">
              {feedback}
            </div>
          )}
          <div className="crop-nav__btn-row" style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="crop-nav__btn">
              Add local entry
            </button>
          </div>
        </form>
      </section>

      <section className="crop-nav__card" aria-labelledby="saved-entries-heading">
        <h2 id="saved-entries-heading">Saved local entries ({entries.length})</h2>
        {entries.length === 0 ? (
          <EmptyState
            title="No local timeline entries saved yet"
            message="Add a masked local entry above to track your claim event and assessment steps offline."
            provenanceNote="Local entries are always tagged User-Entered (not officially confirmed)."
          />
        ) : (
          <div className="crop-nav__grid">
            {entries.map((e) => (
              <article key={e.id} className="crop-nav__card">
                <div className="crop-nav__badges">
                  <span className="crop-nav__badge">{e.maskedRef}</span>
                  <span className="crop-nav__badge">{e.provenance}</span>
                  <span className="crop-nav__badge">Officially confirmed: No</span>
                </div>
                <p>
                  <strong>{e.eventDate}</strong> · {e.stateCode} · {e.eventTypeId} · Stage:{' '}
                  {e.stageId}
                </p>
                {e.insuranceUnitLabel && <p>IU: {e.insuranceUnitLabel}</p>}
                {e.acknowledgementRef && <p>Ref note: {e.acknowledgementRef}</p>}
                {e.notes && <p>{e.notes}</p>}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="crop-nav__card" aria-labelledby="export-heading">
        <h2 id="export-heading">Redacted summary & safe export</h2>
        <pre className="crop-nav__pre">{previewText}</pre>
        <div className="crop-nav__btn-row crop-nav__no-print" style={{ marginTop: '0.75rem' }}>
          <button
            type="button"
            className="crop-nav__btn crop-nav__btn--secondary"
            onClick={() =>
              triggerDownload(
                'crop-insurance-claim-navigator.json',
                exportAsJson({ plan, entries, communityReports }),
                'application/json;charset=utf-8',
              )
            }
          >
            Export JSON
          </button>
          <button
            type="button"
            className="crop-nav__btn crop-nav__btn--secondary"
            onClick={() =>
              triggerDownload(
                'crop-insurance-claim-timeline.csv',
                exportAsCsv(entries),
                'text/csv;charset=utf-8',
              )
            }
          >
            Export CSV (formula-safe)
          </button>
          <button
            type="button"
            className="crop-nav__btn crop-nav__btn--secondary"
            onClick={() =>
              triggerDownload(
                'crop-insurance-claim-summary.txt',
                exportAsText({ plan, entries, communityReports }),
                'text/plain;charset=utf-8',
              )
            }
          >
            Export TXT
          </button>
          <button
            type="button"
            className="crop-nav__btn crop-nav__btn--danger"
            onClick={onClearAll}
          >
            Clear all local data
          </button>
        </div>
      </section>

      <section className="crop-nav__card" aria-labelledby="companion-heading">
        <h2 id="companion-heading">Related Civic Help Setu tools</h2>
        <ul>
          {COMPANION_TOOL_LINKS.map((item) => (
            <li key={item.to} style={{ marginBottom: '0.4rem' }}>
              <Link to={item.to}>
                <strong>{item.title}</strong>
              </Link>{' '}
              — {item.description}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
