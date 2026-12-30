/**
 * @file VisualSummaries.jsx
 * @description Accessible CSS/SVG visual summaries paired with semantic screen-reader
 * tables for indexed public records (NOT live stock levels or performance rankings).
 */

import { useMemo } from 'react';
import { computeSummaryMetrics } from './engine.js';

const FRESHNESS_LABELS = {
  verified: 'Verified (≤30d)',
  aging: 'Aging (31–180d)',
  stale: 'Stale (>180d)',
  incomplete: 'Incomplete metadata',
  conflicting: 'Conflicting sources',
  unavailable: 'Unavailable',
};

const LIFECYCLE_LABELS = {
  active: 'Active notices',
  superseded: 'Superseded (replaced)',
  withdrawn: 'Withdrawn (do not rely)',
};

export default function VisualSummaries({ records = [], documents = [] }) {
  const metrics = useMemo(() => computeSummaryMetrics(records, documents), [records, documents]);
  const maxFreshness = Math.max(1, ...metrics.byFreshness.map((f) => f.count));
  const maxState = Math.max(1, ...metrics.byState.map((s) => s.count));
  const maxLifecycle = Math.max(1, ...metrics.byLifecycle.map((l) => l.count));

  return (
    <section className="spds-card" aria-labelledby="spds-summary-heading">
      <div className="spds-section-head">
        <div>
          <h3 id="spds-summary-heading">Accessible Visual Summary of Indexed Records</h3>
          <p className="spds-muted">
            Counts below reflect reference entries in this local catalog only — NOT live grain stock levels or state performance scores.
          </p>
        </div>
      </div>

      <div className="spds-kpi-grid" role="list" aria-label="Catalog overview counts">
        <div className="spds-kpi" role="listitem">
          <span className="spds-kpi__value">{metrics.totalRecords}</span>
          <span className="spds-kpi__label">Indexed entries</span>
        </div>
        <div className="spds-kpi spds-kpi--warn" role="listitem">
          <span className="spds-kpi__value">{metrics.warningCount}</span>
          <span className="spds-kpi__label">Need caution / re-check</span>
        </div>
        <div className="spds-kpi spds-kpi--muted" role="listitem">
          <span className="spds-kpi__value">{metrics.incompleteCount}</span>
          <span className="spds-kpi__label">Incomplete / unavailable fields</span>
        </div>
      </div>

      <div className="spds-summary-grid">
        <div className="spds-chart-box">
          <h4>By Verification Freshness</h4>
          <ul
            className="spds-bar-list"
            role="img"
            aria-label={`Records by freshness: ${metrics.byFreshness
              .map((f) => `${FRESHNESS_LABELS[f.key] || f.key} ${f.count}`)
              .join(', ')}`}
          >
            {metrics.byFreshness.map((item) => (
              <li key={item.key} className="spds-bar-row">
                <span className="spds-bar-row__label">{FRESHNESS_LABELS[item.key] || item.key}</span>
                <span className="spds-bar-track" aria-hidden="true">
                  <span
                    className={`spds-bar-fill spds-bar-fill--${item.key}`}
                    style={{ width: `${Math.round((item.count / maxFreshness) * 100)}%` }}
                  />
                </span>
                <span className="spds-bar-row__value">{item.count}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="spds-chart-box">
          <h4>By State / UT Authority (Catalog Entries)</h4>
          {metrics.byState.length === 0 ? (
            <p className="spds-muted">No matching records for the current filter.</p>
          ) : (
            <ul
              className="spds-bar-list"
              role="img"
              aria-label={`Records by state: ${metrics.byState.map((s) => `${s.state} ${s.count}`).join(', ')}`}
            >
              {metrics.byState.map((item) => (
                <li key={item.state} className="spds-bar-row">
                  <span className="spds-bar-row__label">{item.state}</span>
                  <span className="spds-bar-track" aria-hidden="true">
                    <span
                      className="spds-bar-fill spds-bar-fill--state"
                      style={{ width: `${Math.round((item.count / maxState) * 100)}%` }}
                    />
                  </span>
                  <span className="spds-bar-row__value">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="spds-chart-box">
          <h4>Notice Lifecycle Status</h4>
          <ul
            className="spds-bar-list"
            role="img"
            aria-label={`Notices by lifecycle: ${metrics.byLifecycle
              .map((l) => `${LIFECYCLE_LABELS[l.key] || l.key} ${l.count}`)
              .join(', ')}`}
          >
            {metrics.byLifecycle.map((item) => (
              <li key={item.key} className="spds-bar-row">
                <span className="spds-bar-row__label">{LIFECYCLE_LABELS[item.key] || item.key}</span>
                <span className="spds-bar-track" aria-hidden="true">
                  <span
                    className={`spds-bar-fill spds-bar-fill--${item.key}`}
                    style={{ width: `${Math.round((item.count / maxLifecycle) * 100)}%` }}
                  />
                </span>
                <span className="spds-bar-row__value">{item.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <details className="spds-table-disclosure">
        <summary>View accessible data table alternative</summary>
        <div className="spds-table-wrap">
          <table className="spds-table">
            <caption>Summary counts of indexed public records by verification freshness</caption>
            <thead>
              <tr>
                <th scope="col">Freshness Category</th>
                <th scope="col">Record Count</th>
              </tr>
            </thead>
            <tbody>
              {metrics.byFreshness.map((f) => (
                <tr key={f.key}>
                  <td>{FRESHNESS_LABELS[f.key] || f.key}</td>
                  <td>{f.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
