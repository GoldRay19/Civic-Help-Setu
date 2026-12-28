import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_TIERS,
  CORRECTION_TYPES,
  GLOSSARY_ITEMS,
  STATUS_DECODER,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  filterSources,
  getFollowUpMilestones,
  summarizeSourceHealth,
} from './engine.js';

export function StatusBadge({ state = 'unverified', label, isDemo = false }) {
  const safeState = ['verified', 'outdated', 'incomplete', 'conflicting', 'unavailable', 'unverified'].includes(state)
    ? state
    : 'unverified';
  const text = label || safeState.toUpperCase();
  return (
    <span className="npn-toolbar__group" style={{ gap: '0.35rem' }}>
      <span className={`npn-badge npn-badge--${safeState}`}>[{text}]</span>
      {isDemo && <span className="npn-badge npn-badge--demo">[ILLUSTRATIVE]</span>}
    </span>
  );
}

export function ProvenanceBox({ sources = [], referenceDate }) {
  if (!sources.length) return null;
  return (
    <div className="npn-provenance">
      <strong>Official source provenance</strong> (checked against reference date {referenceDate}):
      <ul className="npn-list" style={{ marginTop: '0.45rem' }}>
        {sources.map((src) => (
          <li key={src.id} className="npn-list__item">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span>
                <strong>{src.title}</strong> — {src.authority}
              </span>
              <StatusBadge state={src.effectiveState} label={src.badgeLabel} isDemo={src.isDemo} />
            </div>
            <div style={{ marginTop: '0.25rem' }}>
              Geography: {src.geography} · Version: {src.ruleVersion} · Last verified: {src.lastVerifiedAt}
              {src.safeUrl ? (
                <>
                  {' '}
                  ·{' '}
                  <a href={src.safeUrl} target="_blank" rel="noopener noreferrer">
                    Open official source
                  </a>
                </>
              ) : (
                ' · Link unavailable'
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TimeWindowCheckPanel({
  copy,
  eventDate,
  startTime,
  endTime,
  onChangeField,
  onEvaluate,
  onClear,
  result,
  submitted,
}) {
  return (
    <section className="npn-card" aria-labelledby="npn-time-heading">
      <h2 id="npn-time-heading">{copy.timePanel.heading}</h2>
      <p>{copy.timePanel.description}</p>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onEvaluate();
        }}
      >
        <div className="npn-grid npn-grid--3">
          <div className="npn-field">
            <label htmlFor="npn-event-date">{copy.timePanel.eventDateLabel}</label>
            <input
              id="npn-event-date"
              type="date"
              value={eventDate}
              onChange={(event) => onChangeField('eventDate', event.target.value)}
              aria-invalid={Boolean(result?.fieldErrors?.eventDate)}
              aria-describedby={result?.fieldErrors?.eventDate ? 'npn-err-date' : undefined}
            />
            {result?.fieldErrors?.eventDate && (
              <span id="npn-err-date" className="npn-field__error" role="alert">
                {result.fieldErrors.eventDate}
              </span>
            )}
          </div>
          <div className="npn-field">
            <label htmlFor="npn-start-time">{copy.timePanel.startTimeLabel}</label>
            <input
              id="npn-start-time"
              type="text"
              inputMode="numeric"
              placeholder="22:15"
              value={startTime}
              onChange={(event) => onChangeField('startTime', event.target.value)}
              aria-invalid={Boolean(result?.fieldErrors?.startTime)}
              aria-describedby={result?.fieldErrors?.startTime ? 'npn-err-start' : undefined}
            />
            {result?.fieldErrors?.startTime && (
              <span id="npn-err-start" className="npn-field__error" role="alert">
                {result.fieldErrors.startTime}
              </span>
            )}
          </div>
          <div className="npn-field">
            <label htmlFor="npn-end-time">{copy.timePanel.endTimeLabel}</label>
            <input
              id="npn-end-time"
              type="text"
              inputMode="numeric"
              placeholder="23:30 or 24:00"
              value={endTime}
              onChange={(event) => onChangeField('endTime', event.target.value)}
              aria-invalid={Boolean(result?.fieldErrors?.endTime)}
              aria-describedby={result?.fieldErrors?.endTime ? 'npn-err-end' : undefined}
            />
            {result?.fieldErrors?.endTime && (
              <span id="npn-err-end" className="npn-field__error" role="alert">
                {result.fieldErrors.endTime}
              </span>
            )}
          </div>
        </div>
        <div className="npn-actions">
          <button type="submit" className="npn-btn">
            {copy.timePanel.checkButton}
          </button>
          <button type="button" className="npn-btn npn-btn--secondary" onClick={onClear}>
            {copy.timePanel.clearButton}
          </button>
        </div>
      </form>

      {submitted && result && !result.ok && (
        <div className="npn-banner npn-banner--warning" role="alert" style={{ marginTop: '1rem' }}>
          <strong>Check your inputs:</strong> {result.errors.join(' ')}
        </div>
      )}

      {result && result.ok && (
        <div className="npn-banner npn-banner--success" role="status" aria-live="polite" style={{ marginTop: '1rem' }}>
          <strong>{result.label}</strong>
          <ul style={{ margin: '0.45rem 0 0', paddingLeft: '1.2rem' }}>
            {result.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          <p style={{ margin: '0.5rem 0 0', fontSize: '0.88rem' }}>
            No live permission database is connected. Always inspect the written permit and latest State/district order.
          </p>
        </div>
      )}
    </section>
  );
}

export function EvidenceChecklistPanel({
  checklist,
  checkedIds,
  onToggle,
  personalNote,
  onChangeNote,
  privacyNotice,
}) {
  const checkedSet = new Set(checkedIds);
  const completedCount = checklist.filter((item) => checkedSet.has(item.id)).length;

  return (
    <section className="npn-card" aria-labelledby="npn-checklist-heading">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
        <h2 id="npn-checklist-heading">Evidence & Permission Checklist</h2>
        <span className="npn-badge npn-badge--incomplete">
          {completedCount} / {checklist.length} completed
        </span>
      </div>
      <p>{privacyNotice}</p>
      <ul className="npn-checklist">
        {checklist.map((item) => (
          <li key={item.id} className="npn-checklist__item">
            <label className="npn-checklist__label">
              <input
                type="checkbox"
                checked={checkedSet.has(item.id)}
                onChange={() => onToggle(item.id)}
              />
              <span>
                <strong>{item.label}</strong>
                {item.priority === 'high' && (
                  <>
                    {' '}
                    <span className="npn-badge npn-badge--outdated">HIGH PRIORITY</span>
                  </>
                )}
                <br />
                <small>{item.reason}</small>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="npn-field" style={{ marginTop: '1rem' }}>
        <label htmlFor="npn-personal-note">
          Optional neutral note (redacted automatically before save/export — no names or uploads)
        </label>
        <textarea
          id="npn-personal-note"
          maxLength={500}
          value={personalNote}
          onChange={(event) => onChangeNote(event.target.value)}
          placeholder="Example: Recurring generator noise observed after 22:30 on two weekdays."
        />
      </div>
    </section>
  );
}

export function FollowUpTrackerPanel({
  observationDate,
  onChangeDate,
  processStages,
}) {
  const milestonesResult = useMemo(
    () => (observationDate ? getFollowUpMilestones(observationDate) : null),
    [observationDate],
  );

  return (
    <section className="npn-card" aria-labelledby="npn-followup-heading">
      <h2 id="npn-followup-heading">Follow-Up Planner (Non-Binding)</h2>
      <p>
        These prompts help you track your own follow-ups offline. They are <strong>not</strong> statutory deadlines and do not connect to any live government status portal.
      </p>

      <div className="npn-field" style={{ maxWidth: '300px', marginBottom: '1rem' }}>
        <label htmlFor="npn-observation-date">Observation or filing date (YYYY-MM-DD)</label>
        <input
          id="npn-observation-date"
          type="date"
          value={observationDate}
          onChange={(event) => onChangeDate(event.target.value)}
          aria-invalid={Boolean(milestonesResult && !milestonesResult.ok)}
        />
        {milestonesResult && !milestonesResult.ok && (
          <span className="npn-field__error" role="alert">
            {milestonesResult.error}
          </span>
        )}
      </div>

      {milestonesResult?.ok && (
        <div className="npn-banner" role="status" aria-live="polite">
          <strong>{milestonesResult.note}</strong>
          <ul className="npn-list" style={{ marginTop: '0.6rem' }}>
            {milestonesResult.milestones.map((m) => (
              <li key={m.id} className="npn-list__item">
                <strong>
                  Day +{m.dayOffset} ({m.targetDate}): {m.label}
                </strong>
                <div>{m.action}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3 style={{ marginTop: '1.25rem' }}>Workflow stages</h3>
      <ol className="npn-list">
        {processStages.map((stage) => (
          <li key={stage.id} className="npn-list__item">
            <strong>{stage.title}</strong>
            <div>{stage.detail}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function EscalationPanel({ escalationSteps, recommendedChannel }) {
  return (
    <section className="npn-card" aria-labelledby="npn-escalation-heading">
      <h2 id="npn-escalation-heading">Escalation Ladder & Authority Routing</h2>
      <div className="npn-banner">
        <strong>Suggested starting channel:</strong> {recommendedChannel}
      </div>
      <ol className="npn-list">
        {escalationSteps.map((step) => (
          <li key={step.step} className="npn-list__item">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
              <strong>
                Step {step.step}: {step.level} — {step.authority}
              </strong>
              {step.source && (
                <StatusBadge
                  state={step.source.effectiveState}
                  label={step.source.badgeLabel}
                  isDemo={step.source.isDemo}
                />
              )}
            </div>
            <div style={{ marginTop: '0.3rem' }}>{step.when}</div>
            {step.source?.safeUrl && (
              <div style={{ marginTop: '0.25rem', fontSize: '0.88rem' }}>
                Source: {step.source.authority} (verified {step.source.lastVerifiedAt}) ·{' '}
                <a href={step.source.safeUrl} target="_blank" rel="noopener noreferrer">
                  Visit official portal
                </a>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourcesPanel({ referenceDate, copy }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');

  const health = useMemo(() => summarizeSourceHealth(referenceDate), [referenceDate]);
  const rows = useMemo(
    () =>
      filterSources({
        query,
        statusFilter,
        tierFilter,
        referenceDate,
      }),
    [query, statusFilter, tierFilter, referenceDate],
  );

  const clearFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setTierFilter('all');
  };

  return (
    <section className="npn-card" aria-labelledby="npn-sources-heading">
      <h2 id="npn-sources-heading">Official Source Directory & Freshness Health</h2>
      <div className="npn-metrics">
        <div className="npn-metric">
          <div className="npn-metric__label">Total indexed</div>
          <div className="npn-metric__value">{health.total}</div>
        </div>
        <div className="npn-metric">
          <div className="npn-metric__label">Verified (&le;180d)</div>
          <div className="npn-metric__value">{health.verified}</div>
        </div>
        <div className="npn-metric">
          <div className="npn-metric__label">Outdated (&gt;180d)</div>
          <div className="npn-metric__value">{health.outdated}</div>
        </div>
        <div className="npn-metric">
          <div className="npn-metric__label">Incomplete / Conflict / Unavailable</div>
          <div className="npn-metric__value">
            {health.incomplete + health.conflicting + health.unavailable}
          </div>
        </div>
      </div>

      <div className="npn-grid npn-grid--3" style={{ marginBottom: '1rem' }}>
        <div className="npn-field">
          <label htmlFor="npn-src-search">Search sources</label>
          <input
            id="npn-src-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. Goa, CPCB, 2017, conflict"
          />
        </div>
        <div className="npn-field">
          <label htmlFor="npn-src-status">Freshness status</label>
          <select
            id="npn-src-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="outdated">Outdated (&gt;180d)</option>
            <option value="incomplete">Incomplete</option>
            <option value="conflicting">Conflicting</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <div className="npn-field">
          <label htmlFor="npn-src-tier">Authority tier</label>
          <select
            id="npn-src-tier"
            value={tierFilter}
            onChange={(event) => setTierFilter(event.target.value)}
          >
            <option value="all">All tiers</option>
            {AUTHORITY_TIERS.map((tier) => (
              <option key={tier.id} value={tier.id}>
                {tier.shortLabel}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={copy.states.emptyTitle}
          message={copy.states.emptyMessage}
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <ul className="npn-list">
          {rows.map((src) => (
            <li key={src.id} className="npn-list__item">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                <strong>{src.title}</strong>
                <StatusBadge state={src.effectiveState} label={src.badgeLabel} isDemo={src.isDemo} />
              </div>
              <div style={{ marginTop: '0.25rem' }}>{src.coverageNote}</div>
              <div style={{ marginTop: '0.25rem', fontSize: '0.86rem' }}>
                Authority: {src.authority} · Geography: {src.geography} · Version: {src.ruleVersion} · Last verified: {src.lastVerifiedAt}
                {src.safeUrl && (
                  <>
                    {' '}
                    ·{' '}
                    <a href={src.safeUrl} target="_blank" rel="noopener noreferrer">
                      Official link
                    </a>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CorrectionReportPanel({ referenceDate }) {
  const [issueType, setIssueType] = useState('outdated_url');
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const next = buildCorrectionReportDraft(
      { issueType, geography, officialUrl, summary },
      referenceDate,
    );
    setResult(next);
  };

  return (
    <section className="npn-card" aria-labelledby="npn-correction-heading">
      <h2 id="npn-correction-heading">Report a Source or Rule Correction (Local Draft)</h2>
      <p>
        This generates a <strong>local, unsent JSON draft</strong> only. Nothing is transmitted from your browser. Do not include personal data, phone numbers, names, or live complaint references.
      </p>
      <form noValidate onSubmit={handleSubmit}>
        <div className="npn-grid npn-grid--2">
          <div className="npn-field">
            <label htmlFor="npn-corr-type">Issue type</label>
            <select
              id="npn-corr-type"
              value={issueType}
              onChange={(event) => setIssueType(event.target.value)}
            >
              {CORRECTION_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="npn-field">
            <label htmlFor="npn-corr-geo">Affected State / UT / District</label>
            <input
              id="npn-corr-geo"
              type="text"
              value={geography}
              onChange={(event) => setGeography(event.target.value)}
              placeholder="e.g. Maharashtra — Pune"
              aria-invalid={Boolean(result?.fieldErrors?.geography)}
            />
            {result?.fieldErrors?.geography && (
              <span className="npn-field__error" role="alert">
                {result.fieldErrors.geography}
              </span>
            )}
          </div>
        </div>
        <div className="npn-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="npn-corr-url">Optional official HTTPS .gov.in / .nic.in URL</label>
          <input
            id="npn-corr-url"
            type="url"
            value={officialUrl}
            onChange={(event) => setOfficialUrl(event.target.value)}
            placeholder="https://cpcb.nic.in/"
            aria-invalid={Boolean(result?.fieldErrors?.officialUrl)}
          />
          {result?.fieldErrors?.officialUrl && (
            <span className="npn-field__error" role="alert">
              {result.fieldErrors.officialUrl}
            </span>
          )}
        </div>
        <div className="npn-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="npn-corr-summary">Summary of correction (15–1000 characters, no personal data)</label>
          <textarea
            id="npn-corr-summary"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            aria-invalid={Boolean(result?.fieldErrors?.summary)}
          />
          {result?.fieldErrors?.summary && (
            <span className="npn-field__error" role="alert">
              {result.fieldErrors.summary}
            </span>
          )}
        </div>
        <div className="npn-actions">
          <button type="submit" className="npn-btn">
            Generate local correction draft
          </button>
        </div>
      </form>

      {result && !result.ok && (
        <div className="npn-banner npn-banner--warning" role="alert" style={{ marginTop: '1rem' }}>
          <strong>Draft not generated:</strong> {result.errors.join(' ')}
        </div>
      )}

      {result?.ok && result.draft && (
        <div className="npn-banner npn-banner--success" role="status" aria-live="polite" style={{ marginTop: '1rem' }}>
          <strong>Local draft ready (not sent).</strong> {result.draft.deliveryNote}
          <pre className="npn-code" style={{ marginTop: '0.6rem' }}>
            {JSON.stringify(result.draft, null, 2)}
          </pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="npn-card" aria-labelledby="npn-glossary-heading">
      <h2 id="npn-glossary-heading">Plain-Language Glossary & Status Badges</h2>
      <h3>Terms</h3>
      <dl className="npn-list">
        {GLOSSARY_ITEMS.map((item) => (
          <div key={item.term} className="npn-list__item">
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd style={{ margin: '0.25rem 0 0' }}>{item.definition}</dd>
          </div>
        ))}
      </dl>

      <h3 style={{ marginTop: '1.25rem' }}>Status badge meanings</h3>
      <ul className="npn-list">
        {STATUS_DECODER.map((item) => (
          <li key={item.badge} className="npn-list__item">
            <strong>[{item.badge}]</strong> — {item.meaning}
          </li>
        ))}
      </ul>
    </section>
  );
}
