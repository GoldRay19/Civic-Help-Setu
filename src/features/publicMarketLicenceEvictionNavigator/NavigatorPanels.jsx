/**
 * @file NavigatorPanels.jsx
 * @description Reusable, accessible sub-panels for the Public Market Licence
 * Renewal and Eviction Grievance Navigator (#7333).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  GLOSSARY_TERMS,
  GUIDE_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { filterSources, getSourceById } from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { validateCorrectionReport } from './schema.js';

function FreshnessBadge({ state = 'unavailable' }) {
  const safeState = ['verified', 'outdated', 'conflicting', 'incomplete', 'unavailable'].includes(
    state
  )
    ? state
    : 'unavailable';
  return <span className={`pmn-badge pmn-badge--${safeState}`}>[{safeState.toUpperCase()}]</span>;
}

function OfficialLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span>Unavailable official link</span>;
  return (
    <a className="pmn-link" href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe}
    </a>
  );
}

export function ProvenanceBox({ sources = [], heading = 'Point-of-Use Provenance & Official Sources' }) {
  if (!Array.isArray(sources) || sources.length === 0) return null;
  return (
    <aside className="pmn-provenance" aria-label={heading}>
      <strong>{heading}</strong>
      <p className="pmn-hint">
        Catalog updated: {GUIDE_META.catalogUpdatedAt}. Verify live circulars directly on each official
        portal — no live API is connected.
      </p>
      <ul className="pmn-provenance__list">
        {sources.map((source) => {
          const state = source.freshness?.effectiveState || source.freshnessState;
          return (
            <li key={source.id}>
              <FreshnessBadge state={state} /> <strong>{source.title}</strong> —{' '}
              {source.geography} | Last verified: <span>{source.lastVerifiedAt}</span> |{' '}
              <OfficialLink url={source.sourceUrl} label="Official portal" />
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

export function DocumentChecklistPanel({ checklist, onToggleDoc, pathway }) {
  return (
    <section className="pmn-panel" aria-labelledby="pmn-docs-heading">
      <div className="pmn-panel__header">
        <h2 id="pmn-docs-heading" className="pmn-panel__title">
          Evidence &amp; Document Checklist
        </h2>
        <span className="pmn-badge pmn-badge--incomplete">
          {checklist.completedCount}/{checklist.totalCount} Ready ({checklist.completionPercent}%)
        </span>
      </div>
      <p className="pmn-hint">
        Mandatory items ready: {checklist.mandatoryCompleted}/{checklist.mandatoryCount}. Do NOT upload
        identity documents or stall scans — this checklist stays purely offline in your browser.
      </p>
      <div
        className="pmn-progress"
        role="progressbar"
        aria-valuenow={checklist.completionPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Document checklist completion"
      >
        <div
          className="pmn-progress__fill"
          style={{ width: `${checklist.completionPercent}%` }}
        />
      </div>
      <ul className="pmn-checklist">
        {checklist.items.map((item) => {
          const inputId = `pmn-doc-${item.id}`;
          return (
            <li key={item.id} className="pmn-checklist__item">
              <label className="pmn-check-label" htmlFor={inputId}>
                <input
                  id={inputId}
                  type="checkbox"
                  className="pmn-checkbox"
                  checked={item.checked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>
                  {item.label}{' '}
                  {item.mandatory ? (
                    <span className="pmn-badge pmn-badge--outdated">Core</span>
                  ) : (
                    <span className="pmn-badge pmn-badge--unavailable">If applicable</span>
                  )}
                </span>
              </label>
              <p className="pmn-hint">{item.evidenceTip}</p>
              {item.source && (
                <p className="pmn-hint">
                  Source: <OfficialLink url={item.source.sourceUrl} label={item.source.authority} />{' '}
                  (Verified {item.source.lastVerifiedAt})
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <ProvenanceBox sources={pathway.sources.slice(0, 3)} heading="Checklist Basis" />
    </section>
  );
}

export function NoticeAndTimelinePanel({
  noticeType,
  noticeDate,
  responseDeadlineDate,
  onNoticeDateChange,
  onDeadlineChange,
  timeline,
  pathway,
}) {
  const statusTone =
    timeline.status === 'invalid_input' || timeline.status === 'expired_deadline'
      ? 'error'
      : timeline.status === 'urgent_window' || timeline.status === 'undated_notice'
        ? 'warning'
        : 'info';

  return (
    <section className="pmn-panel" aria-labelledby="pmn-notice-heading">
      <div className="pmn-panel__header">
        <h2 id="pmn-notice-heading" className="pmn-panel__title">
          Notice Guidance &amp; Response Timeline
        </h2>
        <span className="pmn-badge pmn-badge--unavailable">NOT LIVE STATUS</span>
      </div>
      <div className="pmn-alert pmn-alert--info">
        <strong>Selected notice type:</strong> {noticeType.label}
        <br />
        {noticeType.guidance}
      </div>
      <div className="pmn-grid">
        <div className="pmn-field">
          <label htmlFor="pmn-notice-date">Notice issue date (optional, YYYY-MM-DD)</label>
          <input
            id="pmn-notice-date"
            type="date"
            className="pmn-input"
            value={noticeDate}
            onChange={(e) => onNoticeDateChange(e.target.value)}
            aria-invalid={timeline.status === 'invalid_input'}
          />
          <p className="pmn-hint">Leave blank if the notice is verbal or undated.</p>
        </div>
        <div className="pmn-field">
          <label htmlFor="pmn-deadline-date">Printed response / hearing deadline (YYYY-MM-DD)</label>
          <input
            id="pmn-deadline-date"
            type="date"
            className="pmn-input"
            value={responseDeadlineDate}
            onChange={(e) => onDeadlineChange(e.target.value)}
            aria-invalid={timeline.status === 'invalid_input'}
          />
          <p className="pmn-hint">We never guess statutory notice days — copy only what is printed.</p>
        </div>
      </div>

      {timeline.errors.length > 0 && (
        <div className="pmn-alert pmn-alert--error" role="alert">
          <strong>Please fix these date errors:</strong>
          <ul>
            {timeline.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div
        className={`pmn-alert pmn-alert--${statusTone}`}
        role={statusTone === 'error' && timeline.errors.length === 0 ? 'alert' : 'status'}
        aria-live="polite"
      >
        <strong>Timeline check ({timeline.status.replaceAll('_', ' ')}):</strong> {timeline.summary}
        {(timeline.daysElapsedSinceNotice !== null || timeline.windowDays !== null) && (
          <p className="pmn-hint">
            {timeline.daysElapsedSinceNotice !== null
              ? `Days since notice: ${timeline.daysElapsedSinceNotice}. `
              : ''}
            {timeline.windowDays !== null ? `Printed response window: ${timeline.windowDays} day(s).` : ''}
          </p>
        )}
      </div>

      <ProvenanceBox sources={pathway.sources} heading="Notice Authority Sources" />
    </section>
  );
}

export function FeeAndAllotmentPanel({
  previousFee,
  demandedFee,
  hasCircularCitation,
  onPreviousFeeChange,
  onDemandedFeeChange,
  onCircularChange,
  feeAssessment,
  pathway,
}) {
  const tone =
    feeAssessment.status === 'invalid_input'
      ? 'error'
      : feeAssessment.status === 'dispute_priority_high' || feeAssessment.flags.length > 0
        ? 'warning'
        : 'info';

  return (
    <section className="pmn-panel" aria-labelledby="pmn-fees-heading">
      <div className="pmn-panel__header">
        <h2 id="pmn-fees-heading" className="pmn-panel__title">
          Fee Dispute Comparison &amp; Allotment Record Check
        </h2>
        <FreshnessBadge state={pathway.jurisdiction.coverageStatus} />
      </div>

      <div className="pmn-alert pmn-alert--warning">
        <strong>Fee schedule boundary:</strong> {pathway.feeStatusMessage}
      </div>

      <div className="pmn-grid">
        <div className="pmn-field">
          <label htmlFor="pmn-prev-fee">Previous paid fee (INR, numbers only)</label>
          <input
            id="pmn-prev-fee"
            type="text"
            inputMode="decimal"
            className="pmn-input"
            placeholder="e.g. 1200"
            value={previousFee}
            onChange={(e) => onPreviousFeeChange(e.target.value)}
            aria-invalid={feeAssessment.status === 'invalid_input'}
          />
        </div>
        <div className="pmn-field">
          <label htmlFor="pmn-demanded-fee">Current demanded amount (INR, numbers only)</label>
          <input
            id="pmn-demanded-fee"
            type="text"
            inputMode="decimal"
            className="pmn-input"
            placeholder="e.g. 2400"
            value={demandedFee}
            onChange={(e) => onDemandedFeeChange(e.target.value)}
            aria-invalid={feeAssessment.status === 'invalid_input'}
          />
        </div>
        <div className="pmn-field">
          <label htmlFor="pmn-circular-cited">Does the demand cite an official circular/order?</label>
          <select
            id="pmn-circular-cited"
            className="pmn-select"
            value={hasCircularCitation}
            onChange={(e) => onCircularChange(e.target.value)}
          >
            <option value="unknown">Not sure / not checked yet</option>
            <option value="yes">Yes — order number and date printed</option>
            <option value="no">No — no circular or resolution cited</option>
          </select>
        </div>
      </div>

      {feeAssessment.errors.length > 0 && (
        <div className="pmn-alert pmn-alert--error" role="alert">
          <strong>Fix fee input errors:</strong>
          <ul>
            {feeAssessment.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className={`pmn-alert pmn-alert--${tone}`} role="status" aria-live="polite">
        <strong>Comparison result:</strong> {feeAssessment.summary}
      </div>

      <h3>Allotment Record Verification Tips</h3>
      <ul>
        <li>Confirm the allottee name, stall category, permitted trade, and area on the official ledger.</li>
        <li>Distinguish licence fee / tehbazari / ground rent from trade or health licence charges.</li>
        <li>
          If records are missing or unposted, file a certified-copy request or RTI application through{' '}
          <OfficialLink
            url={getSourceById(pathway.jurisdiction.recordsSourceId)?.sourceUrl}
            label={getSourceById(pathway.jurisdiction.recordsSourceId)?.title}
          />
          .
        </li>
      </ul>

      <ProvenanceBox sources={pathway.sources} heading="Fee & Records Sources" />
    </section>
  );
}

export function EscalationPanel({ ladder, pathway }) {
  return (
    <section className="pmn-panel" aria-labelledby="pmn-escalation-heading">
      <div className="pmn-panel__header">
        <h2 id="pmn-escalation-heading" className="pmn-panel__title">
          Appeal &amp; Grievance Escalation Ladder
        </h2>
        <span className="pmn-badge pmn-badge--incomplete">{pathway.marketType.label}</span>
      </div>
      <p className="pmn-hint">
        Steps are informational only and do not guarantee outcomes or suspend active eviction orders.
        Keep stamped inward receipts and docket numbers privately — do not paste personal identifiers here.
      </p>
      <ol className="pmn-step-list">
        {ladder.map((step) => (
          <li key={step.id} className="pmn-step-card">
            <strong>
              Level {step.level}: {step.role}
            </strong>
            <p>{step.action}</p>
            <p className="pmn-hint">
              <strong>Timeline note:</strong> {step.timelineNote}
            </p>
            {step.source && (
              <p className="pmn-hint">
                <FreshnessBadge state={step.source.freshnessState} />{' '}
                <OfficialLink url={step.source.sourceUrl} label={step.source.title} /> (Verified{' '}
                {step.source.lastVerifiedAt})
              </p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourcesPanel({ emptyTitle, emptyMessage, asOfDate }) {
  const [query, setQuery] = useState('');
  const [freshness, setFreshness] = useState('all');
  const [category, setCategory] = useState('all');

  const filtered = useMemo(
    () => filterSources({ sources: OFFICIAL_SOURCES, freshness, category, query, asOfDate }),
    [freshness, category, query, asOfDate]
  );

  const categories = useMemo(
    () => Array.from(new Set(OFFICIAL_SOURCES.map((s) => s.category))).sort(),
    []
  );

  return (
    <section className="pmn-panel" aria-labelledby="pmn-sources-heading">
      <div className="pmn-panel__header">
        <h2 id="pmn-sources-heading" className="pmn-panel__title">
          Official Source Register
        </h2>
        <span className="pmn-badge pmn-badge--verified">
          {filtered.length} of {OFFICIAL_SOURCES.length} shown
        </span>
      </div>
      <div className="pmn-grid">
        <div className="pmn-field">
          <label htmlFor="pmn-source-search">Search sources</label>
          <input
            id="pmn-source-search"
            type="search"
            className="pmn-input"
            placeholder="e.g. Delhi, APMC, RTI, eviction"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="pmn-field">
          <label htmlFor="pmn-source-freshness">Freshness status</label>
          <select
            id="pmn-source-freshness"
            className="pmn-select"
            value={freshness}
            onChange={(e) => setFreshness(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="outdated">Outdated (&gt;180 days)</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <div className="pmn-field">
          <label htmlFor="pmn-source-category">Category</label>
          <select
            id="pmn-source-category"
            className="pmn-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          message={emptyMessage}
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setFreshness('all');
            setCategory('all');
          }}
        />
      ) : (
        <ul className="pmn-step-list">
          {filtered.map((source) => (
            <li key={source.id} className="pmn-step-card">
              <div className="pmn-panel__header">
                <strong>{source.title}</strong>
                <FreshnessBadge state={source.freshness.effectiveState} />
              </div>
              <p className="pmn-hint">
                <strong>Authority:</strong> {source.authority} | <strong>Jurisdiction:</strong>{' '}
                {source.geography} | <strong>Last verified:</strong> {source.lastVerifiedAt}
              </p>
              <p>{source.coverageNote}</p>
              <OfficialLink url={source.sourceUrl} label={source.sourceUrl} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [geography, setGeography] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const checked = validateCorrectionReport({ issueType, geography, sourceUrl, summary });
    setResult(checked);
  };

  return (
    <section className="pmn-panel" aria-labelledby="pmn-correction-heading">
      <div className="pmn-panel__header">
        <h2 id="pmn-correction-heading" className="pmn-panel__title">
          Flag an Outdated, Conflicting, or Missing Rule
        </h2>
        <span className="pmn-badge pmn-badge--incomplete">Local Draft Only</span>
      </div>
      <p className="pmn-hint">
        This form validates a local correction note that you can review before sharing on a repository
        issue. Nothing is transmitted from this page. Do NOT include phone numbers, Aadhaar/PAN, stall
        numbers, or names.
      </p>
      <form onSubmit={handleSubmit} noValidate>
        <div className="pmn-grid">
          <div className="pmn-field">
            <label htmlFor="pmn-corr-type">Issue type</label>
            <select
              id="pmn-corr-type"
              className="pmn-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="pmn-field">
            <label htmlFor="pmn-corr-geo">State / UT / City / Market body</label>
            <input
              id="pmn-corr-geo"
              type="text"
              className="pmn-input"
              placeholder="e.g. Pune Municipal Corporation"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
            />
          </div>
          <div className="pmn-field">
            <label htmlFor="pmn-corr-url">Official HTTPS .gov.in / .nic.in link (optional)</label>
            <input
              id="pmn-corr-url"
              type="url"
              className="pmn-input"
              placeholder="https://example.gov.in/"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
            />
          </div>
        </div>
        <div className="pmn-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="pmn-corr-summary">Summary of discrepancy (min 15 characters)</label>
          <textarea
            id="pmn-corr-summary"
            rows={4}
            className="pmn-textarea"
            placeholder="Describe which circular/deadline/link is outdated or conflicting..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </div>
        <div className="pmn-actions">
          <button type="submit" className="pmn-btn">
            Validate Local Correction Note
          </button>
        </div>
      </form>

      {result && !result.valid && (
        <div className="pmn-alert pmn-alert--error" role="alert">
          <strong>Could not validate draft:</strong>
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.valid && (
        <div className="pmn-alert pmn-alert--success" role="status" aria-live="polite">
          <strong>Validated local draft ready!</strong> No personal identifiers were detected and no
          data was sent externally. Copy this note into a public source-update issue manually if
          desired:
          <p>
            <code>
              [{result.sanitized.issueType}] {result.sanitized.geography} — {result.sanitized.summary}
            </code>
          </p>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="pmn-panel" aria-labelledby="pmn-glossary-heading">
      <div className="pmn-panel__header">
        <h2 id="pmn-glossary-heading" className="pmn-panel__title">
          Plain-Language Market &amp; Eviction Glossary
        </h2>
      </div>
      <dl className="pmn-step-list">
        {GLOSSARY_TERMS.map((item) => {
          const source = getSourceById(item.sourceId);
          return (
            <div key={item.term} className="pmn-step-card">
              <dt>
                <strong>{item.term}</strong>
              </dt>
              <dd style={{ margin: '0.35rem 0 0' }}>
                {item.definition}
                {source && (
                  <p className="pmn-hint">
                    Reference: <OfficialLink url={source.sourceUrl} label={source.authority} />{' '}
                    (Verified {source.lastVerifiedAt})
                  </p>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
