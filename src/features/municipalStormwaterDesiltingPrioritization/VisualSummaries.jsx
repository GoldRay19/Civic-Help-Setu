/**
 * @file VisualSummaries.jsx
 * @description Accessible visual summary charts with semantic role="img" labels
 * and toggleable HTML data tables for screen-reader and print parity (#5794).
 */

import { useState } from 'react';

function BarGroup({ title, subtitle, rows, maxVal }) {
  const safeMax = Math.max(1, maxVal);
  const summaryLabel = `${title}: ${rows.map((r) => `${r.label} ${r.value}`).join(', ')}`;

  return (
    <div className="msw-summary-card">
      <h4 className="msw-summary-card__title">{title}</h4>
      {subtitle && <p className="msw-muted msw-small">{subtitle}</p>}
      <div className="msw-bar-chart" role="img" aria-label={summaryLabel}>
        {rows.map((row) => {
          const pct = Math.round((row.value / safeMax) * 100);
          return (
            <div className="msw-bar-row" key={row.key}>
              <span className="msw-bar-row__label">{row.label}</span>
              <span className="msw-bar-row__track" aria-hidden="true">
                <span
                  className={`msw-bar-row__fill msw-bar-row__fill--${row.tone}`}
                  style={{ width: `${row.value > 0 ? Math.max(4, pct) : 0}%` }}
                />
              </span>
              <span className="msw-bar-row__value">{row.value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function VisualSummaries({ metrics }) {
  const [showDataTable, setShowDataTable] = useState(false);

  if (!metrics) return null;

  const priorityRows = [
    { key: 'critical', label: 'Critical (75–100)', value: metrics.priorityCounts.critical || 0, tone: 'danger' },
    { key: 'high', label: 'High (55–74)', value: metrics.priorityCounts.high || 0, tone: 'warn' },
    { key: 'medium', label: 'Medium (35–54)', value: metrics.priorityCounts.medium || 0, tone: 'accent' },
    { key: 'low', label: 'Low (0–34)', value: metrics.priorityCounts.low || 0, tone: 'ok' },
    {
      key: 'insufficient_data',
      label: 'Insufficient Data (Not Ranked)',
      value: metrics.priorityCounts.insufficient_data || 0,
      tone: 'neutral',
    },
  ];

  const freshnessRows = [
    { key: 'verified', label: 'Verified (≤30d)', value: metrics.freshnessCounts.verified || 0, tone: 'ok' },
    { key: 'aging', label: 'Aging (31–180d)', value: metrics.freshnessCounts.aging || 0, tone: 'warn' },
    { key: 'stale', label: 'Stale (>180d)', value: metrics.freshnessCounts.stale || 0, tone: 'danger' },
    { key: 'conflicting', label: 'Conflicting / Overlap', value: metrics.freshnessCounts.conflicting || 0, tone: 'danger' },
    { key: 'incomplete', label: 'Incomplete Metadata', value: metrics.freshnessCounts.incomplete || 0, tone: 'warn' },
    { key: 'unavailable', label: 'Unavailable Source', value: metrics.freshnessCounts.unavailable || 0, tone: 'neutral' },
  ];

  const maxPriority = Math.max(1, ...priorityRows.map((r) => r.value));
  const maxFreshness = Math.max(1, ...freshnessRows.map((r) => r.value));

  return (
    <section className="msw-panel" aria-labelledby="msw-visual-summary-heading">
      <div className="msw-panel__header">
        <div>
          <h3 id="msw-visual-summary-heading">Accessible Visual Summary of Indexed Records</h3>
          <p className="msw-muted msw-small">
            Reflects the currently filtered records ({metrics.total} total · {metrics.rankableCount} rankable ·{' '}
            {metrics.unrankableCount} insufficient data · {metrics.incompleteCount} incomplete metadata).
          </p>
        </div>
        <button
          type="button"
          className="msw-btn msw-btn--secondary"
          onClick={() => setShowDataTable((prev) => !prev)}
          aria-expanded={showDataTable}
        >
          {showDataTable ? 'Hide Data Table View' : 'Show Data Table View'}
        </button>
      </div>

      <div className="msw-kpi-grid">
        <div className="msw-kpi">
          <span className="msw-kpi__label">Filtered Records</span>
          <strong className="msw-kpi__value">{metrics.total}</strong>
        </div>
        <div className="msw-kpi">
          <span className="msw-kpi__label">Rankable (All 5 Inputs)</span>
          <strong className="msw-kpi__value">{metrics.rankableCount}</strong>
        </div>
        <div className="msw-kpi">
          <span className="msw-kpi__label">Unranked / Missing Data</span>
          <strong className="msw-kpi__value">{metrics.unrankableCount}</strong>
        </div>
        <div className="msw-kpi">
          <span className="msw-kpi__label">Conflicting / Stale / Unavailable</span>
          <strong className="msw-kpi__value">
            {(metrics.freshnessCounts.conflicting || 0) +
              (metrics.freshnessCounts.stale || 0) +
              (metrics.freshnessCounts.unavailable || 0)}
          </strong>
        </div>
      </div>

      <div className="msw-summary-grid">
        <BarGroup
          title="Priority Tiers (Illustrative Model)"
          subtitle="Catchments missing required official inputs stay unranked."
          rows={priorityRows}
          maxVal={maxPriority}
        />
        <BarGroup
          title="Source Freshness & Integrity"
          subtitle="Explicit conflict, incomplete, and unavailable flags override age."
          rows={freshnessRows}
          maxVal={maxFreshness}
        />
      </div>

      {showDataTable && (
        <div className="msw-table-wrap">
          <table className="msw-table">
            <caption>Tabular alternative for stormwater visual summary metrics</caption>
            <thead>
              <tr>
                <th scope="col">Dimension</th>
                <th scope="col">Category</th>
                <th scope="col">Record Count</th>
              </tr>
            </thead>
            <tbody>
              {priorityRows.map((row) => (
                <tr key={`tbl-p-${row.key}`}>
                  <td>Priority Tier</td>
                  <td>{row.label}</td>
                  <td>{row.value}</td>
                </tr>
              ))}
              {freshnessRows.map((row) => (
                <tr key={`tbl-f-${row.key}`}>
                  <td>Freshness</td>
                  <td>{row.label}</td>
                  <td>{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
