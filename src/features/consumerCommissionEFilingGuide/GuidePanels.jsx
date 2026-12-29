import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  FEE_SLABS_RULE_7,
  GLOSSARY_TERMS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildCorrectionDraft,
  evaluateSourceStatus,
  filterSources,
  getSourceById,
  getSourceHealthSummary,
} from './engine.js';
import { ALLOWED_CORRECTION_TYPES } from './schema.js';

export function StatusBadge({ state, label, isDemo = false }) {
  const safeState = ['verified', 'outdated', 'incomplete', 'conflicting', 'unavailable', 'unverified'].includes(state)
    ? state
    : 'unverified';
  return (
    <span style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap' }}>
      <span className={`ccg-badge ccg-badge--${safeState}`}>{label}</span>
      {isDemo && <span className="ccg-badge ccg-badge--demo">[ILLUSTRATIVE]</span>}
    </span>
  );
}

export function ProvenanceBox({ sources = [], referenceDate }) {
  if (!sources.length) return null;
  return (
    <div className="ccg-provenance" aria-label="Source provenance">
      <strong>Linked official sources & verification dates:</strong>
      <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.15rem' }}>
        {sources.map((src) => {
          const ev = evaluateSourceStatus(src, referenceDate);
          return (
            <li key={src.id} style={{ marginBottom: '0.3rem' }}>
              <StatusBadge state={ev.effectiveState} label={ev.badge} isDemo={ev.isDemo} />{' '}
              <strong>{src.title}</strong> — {src.authority} ({src.geography}) · Last verified:{' '}
              <code>{src.lastVerifiedAt}</code>
              {ev.safeUrl && (
                <>
                  {' '}
                  ·{' '}
                  <a href={ev.safeUrl} target="_blank" rel="noopener noreferrer">
                    Official link
                  </a>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function FeeScheduleTable({ activeSlabId = '' }) {
  return (
    <div className="ccg-table-wrap">
      <table className="ccg-table">
        <caption>Rule 7 Complaint Filing Fee Schedule (Consideration Paid — 2020 Rules)</caption>
        <thead>
          <tr>
            <th scope="col">Value of goods/services paid</th>
            <th scope="col">Filing fee</th>
          </tr>
        </thead>
        <tbody>
          {FEE_SLABS_RULE_7.map((slab) => (
            <tr
              key={slab.id}
              className={activeSlabId === slab.id ? 'ccg-table__row--active' : undefined}
            >
              <td>{slab.label}</td>
              <td>{slab.feeLabel}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EvidenceChecklistPanel({
  checklist,
  checkedIds,
  onToggle,
  personalNote,
  onChangeNote,
  privacyNotice,
  referenceDate,
}) {
  const checkedSet = new Set(checkedIds);
  const completedCount = checklist.filter((item) => checkedSet.has(item.id)).length;
  const linkedSources = useMemo(() => {
    const ids = [...new Set(checklist.map((item) => item.sourceId))];
    return ids.map((id) => getSourceById(id)).filter(Boolean);
  }, [checklist]);

  return (
    <section className="ccg-card" aria-labelledby="ccg-checklist-heading">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
        <h2 id="ccg-checklist-heading">Evidence & Document Preparation Checklist</h2>
        <span className="ccg-badge ccg-badge--verified">
          {completedCount} / {checklist.length} ready
        </span>
      </div>
      <div className="ccg-banner" role="note">
        <strong>Privacy & no-upload notice:</strong> {privacyNotice}
      </div>
      <ul className="ccg-checklist">
        {checklist.map((item) => {
          const src = getSourceById(item.sourceId);
          return (
            <li key={item.id} className="ccg-checklist__item">
              <label className="ccg-checklist__label">
                <input
                  type="checkbox"
                  checked={checkedSet.has(item.id)}
                  onChange={() => onToggle(item.id)}
                />
                <span>
                  <strong>{item.title}</strong>{' '}
                  <span className="ccg-badge ccg-badge--unverified">
                    {item.required ? 'CORE' : 'CONDITIONAL'}
                  </span>
                  <br />
                  <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary, #475569)' }}>
                    {item.detail}
                    {src ? ` · Source: ${src.authority} (verified ${src.lastVerifiedAt})` : ''}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="ccg-field" style={{ marginTop: '1rem' }}>
        <label htmlFor="ccg-personal-note">Optional preparation note (auto-redacted before save/export)</label>
        <textarea
          id="ccg-personal-note"
          value={personalNote}
          onChange={(event) => onChangeNote(event.target.value)}
          placeholder="Example: Confirm whether bench requires 3 physical sets after e-Jagriti scrutiny."
          maxLength={500}
        />
      </div>
      <ProvenanceBox sources={linkedSources} referenceDate={referenceDate} />
    </section>
  );
}

export function EFilingStepsPanel({ steps, portalNote, referenceDate }) {
  const linkedSources = useMemo(() => {
    const ids = [...new Set(steps.map((step) => step.sourceId))];
    return ids.map((id) => getSourceById(id)).filter(Boolean);
  }, [steps]);

  return (
    <section className="ccg-card" aria-labelledby="ccg-efiling-heading">
      <h2 id="ccg-efiling-heading">Step-by-Step E-Filing Guide (e-Jagriti)</h2>
      <div className="ccg-banner" role="note">
        <strong>Jurisdiction portal note:</strong> {portalNote}
      </div>
      <ol className="ccg-list">
        {steps.map((step) => {
          const src = getSourceById(step.sourceId);
          const ev = src ? evaluateSourceStatus(src, referenceDate) : null;
          return (
            <li key={step.step} className="ccg-list__item">
              <strong>
                Step {step.step}: {step.title}
              </strong>
              <p style={{ margin: '0.35rem 0 0' }}>{step.detail}</p>
              {src && ev && (
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.84rem', color: 'var(--text-secondary, #475569)' }}>
                  <StatusBadge state={ev.effectiveState} label={ev.badge} isDemo={ev.isDemo} />{' '}
                  {src.authority} · Verified: <code>{src.lastVerifiedAt}</code>
                  {ev.safeUrl && (
                    <>
                      {' '}
                      ·{' '}
                      <a href={ev.safeUrl} target="_blank" rel="noopener noreferrer">
                        {ev.safeUrl}
                      </a>
                    </>
                  )}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <ProvenanceBox sources={linkedSources} referenceDate={referenceDate} />
    </section>
  );
}

export function TimelinesPanel({
  causeOfActionDate,
  admissionDate,
  noticeReceivedDate,
  orderDate,
  requiresTesting,
  onChangeField,
  onEvaluate,
  onClear,
  result,
  submitted,
  referenceDate,
}) {
  const cpaSource = getSourceById('src-cpa-2019-doca');
  return (
    <section className="ccg-card" aria-labelledby="ccg-timelines-heading">
      <h2 id="ccg-timelines-heading">Notices, Limitation & Appeal Deadline Estimator</h2>
      <p style={{ marginTop: 0, color: 'var(--text-secondary, #475569)' }}>
        Estimate non-binding statutory milestones under the Consumer Protection Act, 2019 (Sections 38, 41, 51, 67, and 69). Always verify exact filing cutoffs and certified-copy rules directly with the Commission registry or qualified counsel.
      </p>
      <div className="ccg-grid ccg-grid--2">
        <div className="ccg-field">
          <label htmlFor="ccg-cause-date">Cause-of-action date (YYYY-MM-DD)</label>
          <input
            id="ccg-cause-date"
            type="date"
            value={causeOfActionDate}
            onChange={(event) => onChangeField('causeOfActionDate', event.target.value)}
            aria-invalid={Boolean(submitted && result?.fieldErrors?.causeOfActionDate)}
          />
          {submitted && result?.fieldErrors?.causeOfActionDate && (
            <span className="ccg-field__error" role="alert">
              {result.fieldErrors.causeOfActionDate}
            </span>
          )}
        </div>
        <div className="ccg-field">
          <label htmlFor="ccg-admission-date">Complaint admission date (optional)</label>
          <input
            id="ccg-admission-date"
            type="date"
            value={admissionDate}
            onChange={(event) => onChangeField('admissionDate', event.target.value)}
            aria-invalid={Boolean(submitted && result?.fieldErrors?.admissionDate)}
          />
          {submitted && result?.fieldErrors?.admissionDate && (
            <span className="ccg-field__error" role="alert">
              {result.fieldErrors.admissionDate}
            </span>
          )}
        </div>
        <div className="ccg-field">
          <label htmlFor="ccg-notice-date">Notice receipt date by opposite party (optional)</label>
          <input
            id="ccg-notice-date"
            type="date"
            value={noticeReceivedDate}
            onChange={(event) => onChangeField('noticeReceivedDate', event.target.value)}
            aria-invalid={Boolean(submitted && result?.fieldErrors?.noticeReceivedDate)}
          />
          {submitted && result?.fieldErrors?.noticeReceivedDate && (
            <span className="ccg-field__error" role="alert">
              {result.fieldErrors.noticeReceivedDate}
            </span>
          )}
        </div>
        <div className="ccg-field">
          <label htmlFor="ccg-order-date">Commission final order date (optional)</label>
          <input
            id="ccg-order-date"
            type="date"
            value={orderDate}
            onChange={(event) => onChangeField('orderDate', event.target.value)}
            aria-invalid={Boolean(submitted && result?.fieldErrors?.orderDate)}
          />
          {submitted && result?.fieldErrors?.orderDate && (
            <span className="ccg-field__error" role="alert">
              {result.fieldErrors.orderDate}
            </span>
          )}
        </div>
      </div>
      <label className="ccg-checklist__label" style={{ marginTop: '0.65rem' }}>
        <input
          type="checkbox"
          checked={requiresTesting}
          onChange={(event) => onChangeField('requiresTesting', event.target.checked)}
        />
        <span>Goods require lab analysis / commodity testing (5-month disposal target instead of 3 months)</span>
      </label>
      <div className="ccg-actions">
        <button type="button" className="ccg-btn" onClick={onEvaluate}>
          Estimate milestones
        </button>
        <button type="button" className="ccg-btn ccg-btn--secondary" onClick={onClear}>
          Clear dates
        </button>
      </div>

      {submitted && result && !result.ok && (
        <div className="ccg-banner ccg-banner--warning" role="alert" style={{ marginTop: '0.9rem' }}>
          {result.errors.join(' ')}
        </div>
      )}

      {submitted && result && result.ok && (
        <div style={{ marginTop: '1rem' }} role="status" aria-live="polite">
          <div className="ccg-banner ccg-banner--success">
            Estimated <strong>{result.milestones.length}</strong> informational milestone(s) as of{' '}
            <code>{referenceDate}</code>. These dates are NOT official registry deadlines.
          </div>
          <ul className="ccg-list">
            {result.milestones.map((ms) => (
              <li key={ms.id} className="ccg-list__item">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <strong>{ms.label}</strong>
                  <span
                    className={`ccg-badge ccg-badge--${
                      ms.status === 'expired' ? 'expired' : ms.status === 'soon' ? 'soon' : 'open'
                    }`}
                  >
                    {ms.date}
                    {ms.status === 'expired' ? ' · PAST' : ms.status === 'soon' ? ' · SOON' : ''}
                  </span>
                </div>
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem' }}>{ms.note}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {cpaSource && <ProvenanceBox sources={[cpaSource]} referenceDate={referenceDate} />}
    </section>
  );
}

export function CaseProgressPanel({ stages, referenceDate }) {
  const linkedSources = useMemo(() => {
    const ids = [...new Set(stages.map((s) => s.sourceId))];
    return ids.map((id) => getSourceById(id)).filter(Boolean);
  }, [stages]);

  return (
    <section className="ccg-card" aria-labelledby="ccg-progress-heading">
      <h2 id="ccg-progress-heading">Case Progress Stage Decoder & Follow-Up</h2>
      <div className="ccg-banner ccg-banner--warning" role="note">
        <strong>No live case-status integration:</strong> This guide cannot fetch live status from e-Jagriti or NCDRC. Never enter private case/docket numbers here. Use the decoder below to understand typical statuses you see on the official portal.
      </div>
      <ol className="ccg-list">
        {stages.map((stage) => (
          <li key={stage.id} className="ccg-list__item">
            <strong>{stage.label}</strong>
            <p style={{ margin: '0.35rem 0' }}>{stage.meaning}</p>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary, #334155)' }}>
              <strong>Next step:</strong> {stage.nextAction} · <strong>Verify on:</strong> {stage.verifyOn}
            </p>
          </li>
        ))}
      </ol>
      <ProvenanceBox sources={linkedSources} referenceDate={referenceDate} />
    </section>
  );
}

export function SourcesPanel({ referenceDate, copy }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');

  const summary = useMemo(
    () => getSourceHealthSummary(OFFICIAL_SOURCES, referenceDate),
    [referenceDate],
  );
  const filtered = useMemo(
    () => filterSources({ query, status: statusFilter, kind: kindFilter, referenceDate }),
    [query, statusFilter, kindFilter, referenceDate],
  );

  const clearFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setKindFilter('all');
  };

  return (
    <section className="ccg-card" aria-labelledby="ccg-sources-heading">
      <h2 id="ccg-sources-heading">Official Sources & Freshness Registry</h2>
      <div className="ccg-metrics">
        <div className="ccg-metric">
          <div className="ccg-metric__label">Verified (&le;180 days)</div>
          <div className="ccg-metric__value">{summary.verified}</div>
        </div>
        <div className="ccg-metric">
          <div className="ccg-metric__label">Outdated (&gt;180 days)</div>
          <div className="ccg-metric__value">{summary.outdated}</div>
        </div>
        <div className="ccg-metric">
          <div className="ccg-metric__label">Conflict / Incomplete</div>
          <div className="ccg-metric__value">{summary.conflicting + summary.incomplete}</div>
        </div>
        <div className="ccg-metric">
          <div className="ccg-metric__label">Unavailable / Demo</div>
          <div className="ccg-metric__value">{summary.unavailable} / {summary.illustrative}</div>
        </div>
      </div>

      <div className="ccg-grid ccg-grid--3" style={{ marginBottom: '1rem' }}>
        <div className="ccg-field">
          <label htmlFor="ccg-src-search">Search sources</label>
          <input
            id="ccg-src-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. e-Jagriti, Rule 7, Uttar Pradesh"
          />
        </div>
        <div className="ccg-field">
          <label htmlFor="ccg-src-status">Freshness status</label>
          <select
            id="ccg-src-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="outdated">Outdated</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <div className="ccg-field">
          <label htmlFor="ccg-src-kind">Record type</label>
          <select
            id="ccg-src-kind"
            value={kindFilter}
            onChange={(event) => setKindFilter(event.target.value)}
          >
            <option value="all">Official & illustrative</option>
            <option value="official_reference">Official reference only</option>
            <option value="illustrative_demo">Illustrative demo only</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={copy.states.emptyTitle}
          message={copy.states.emptyMessage}
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <ul className="ccg-list">
          {filtered.map((entry) => (
            <li key={entry.id} className="ccg-list__item">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                <strong>{entry.title}</strong>
                <StatusBadge
                  state={entry.evaluation.effectiveState}
                  label={entry.evaluation.badge}
                  isDemo={entry.evaluation.isDemo}
                />
              </div>
              <p style={{ margin: '0.35rem 0' }}>{entry.summary}</p>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary, #475569)' }}>
                {entry.authority} · {entry.geography} · {entry.ruleVersion} · Last verified:{' '}
                <code>{entry.lastVerifiedAt}</code>
                {entry.evaluation.ageDays !== null ? ` (${entry.evaluation.ageDays} days old as of ${referenceDate})` : ''}
                {entry.evaluation.safeUrl && (
                  <>
                    {' '}
                    ·{' '}
                    <a href={entry.evaluation.safeUrl} target="_blank" rel="noopener noreferrer">
                      Open official source
                    </a>
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CorrectionReportPanel({ referenceDate }) {
  const [issueType, setIssueType] = useState(ALLOWED_CORRECTION_TYPES[0]);
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [outcome, setOutcome] = useState(null);

  const handleGenerate = () => {
    const res = buildCorrectionDraft(
      { issueType, geography, officialUrl, summary },
      referenceDate,
    );
    setOutcome(res);
  };

  return (
    <section className="ccg-card" aria-labelledby="ccg-correction-heading">
      <h2 id="ccg-correction-heading">Report an Outdated Rule, Fee, or Link (Local Draft)</h2>
      <p style={{ marginTop: 0, color: 'var(--text-secondary, #475569)' }}>
        Generates a local, unsent JSON draft that you can review before sharing in a repository issue or pull request. Do not include personal names, phone numbers, invoices, or case numbers.
      </p>
      <div className="ccg-grid ccg-grid--2">
        <div className="ccg-field">
          <label htmlFor="ccg-corr-type">Issue category</label>
          <select
            id="ccg-corr-type"
            value={issueType}
            onChange={(event) => setIssueType(event.target.value)}
          >
            <option value="outdated_url">Outdated / broken official URL</option>
            <option value="fee_schedule_change">Fee schedule change</option>
            <option value="jurisdiction_rule_update">Jurisdiction / pecuniary rule update</option>
            <option value="conflicting_guidance">Conflicting official circulars</option>
            <option value="accessibility_issue">Accessibility issue</option>
            <option value="privacy_concern">Privacy concern</option>
          </select>
        </div>
        <div className="ccg-field">
          <label htmlFor="ccg-corr-geo">Affected State / UT / Commission</label>
          <input
            id="ccg-corr-geo"
            type="text"
            value={geography}
            onChange={(event) => setGeography(event.target.value)}
            placeholder="e.g. Maharashtra SCDRC"
          />
        </div>
      </div>
      <div className="ccg-field" style={{ marginTop: '0.75rem' }}>
        <label htmlFor="ccg-corr-url">Optional HTTPS .gov.in / .nic.in reference URL</label>
        <input
          id="ccg-corr-url"
          type="url"
          value={officialUrl}
          onChange={(event) => setOfficialUrl(event.target.value)}
          placeholder="https://e-jagriti.gov.in/"
        />
      </div>
      <div className="ccg-field" style={{ marginTop: '0.75rem' }}>
        <label htmlFor="ccg-corr-summary">Summary of correction (15–1000 characters, no personal data)</label>
        <textarea
          id="ccg-corr-summary"
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          placeholder="Describe which rule, fee slab, or link changed and its official publication date."
        />
      </div>
      <div className="ccg-actions">
        <button type="button" className="ccg-btn" onClick={handleGenerate}>
          Generate local correction draft
        </button>
      </div>

      {outcome && !outcome.ok && (
        <div className="ccg-banner ccg-banner--warning" role="alert" style={{ marginTop: '0.85rem' }}>
          {outcome.errors.join(' ')}
        </div>
      )}

      {outcome && outcome.ok && outcome.draft && (
        <div style={{ marginTop: '0.85rem' }} role="status" aria-live="polite">
          <div className="ccg-banner ccg-banner--success">
            Local draft ready (not sent). Copy and attach to a GitHub issue/PR updating{' '}
            <code>catalog.js</code>.
          </div>
          <pre className="ccg-code">{JSON.stringify(outcome.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="ccg-card" aria-labelledby="ccg-glossary-heading">
      <h2 id="ccg-glossary-heading">Plain-Language Consumer Commission Glossary</h2>
      <dl style={{ margin: 0, display: 'grid', gap: '0.75rem' }}>
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="ccg-list__item">
            <dt style={{ fontWeight: 700 }}>{item.term}</dt>
            <dd style={{ margin: '0.3rem 0 0', color: 'var(--text-secondary, #334155)' }}>
              {item.definition}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
