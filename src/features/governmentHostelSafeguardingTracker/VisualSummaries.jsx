/**
 * @file VisualSummaries.jsx
 * @description Accessible horizontal bar summaries paired with semantic HTML
 * table alternatives. Never relies on color alone and explicitly counts
 * records whose official numeric totals are unavailable (null).
 */

import { formatFindingCategoryLabel } from './translations.js';

function SummaryBarGroup({ heading, caption, rows, labelFn, toneFn }) {
  const maxVal = Math.max(1, ...rows.map((r) => r.count));
  const summaryId = `ghst-sum-${heading.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <section className="ghst-subpanel" aria-labelledby={summaryId}>
      <h4 id={summaryId} className="ghst-card-subtitle">{heading}</h4>
      {rows.length === 0 ? (
        <p className="ghst-muted">No published items for the current filter selection.</p>
      ) : (
        <>
          <ul className="ghst-bar-list">
            {rows.map((row) => {
              const label = labelFn(row.key);
              const pct = Math.round((row.count / maxVal) * 100);
              const tone = toneFn ? toneFn(row.key) : 'neutral';
              return (
                <li key={row.key} className="ghst-bar-row">
                  <div className="ghst-bar-meta">
                    <span className="ghst-bar-label">{label}</span>
                    <span className="ghst-bar-count">{row.count}</span>
                  </div>
                  <div
                    className="ghst-bar-track"
                    role="img"
                    aria-label={`${label}: ${row.count}`}
                  >
                    <div
                      className={`ghst-bar-fill ghst-bar-fill--${tone}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <details className="ghst-table-disclosure">
            <summary>View data table ({heading})</summary>
            <div className="ghst-table-wrap">
              <table className="ghst-table">
                <caption>{caption}</caption>
                <thead>
                  <tr>
                    <th scope="col">Category</th>
                    <th scope="col">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key}>
                      <td>{labelFn(row.key)}</td>
                      <td>{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

const STATUS_TONES = {
  verified_current: 'ok',
  aging: 'warn',
  stale: 'danger',
  conflicting: 'danger',
  withdrawn: 'danger',
  incomplete: 'warn',
  unavailable: 'neutral',
  superseded: 'neutral',
};

const STAGE_TONES = {
  closed_per_notice: 'ok',
  in_progress: 'warn',
  verification_pending: 'warn',
  open: 'danger',
  unavailable: 'neutral',
};

export default function VisualSummaries({ summary, copy, language }) {
  return (
    <section className="ghst-card" aria-labelledby="ghst-visual-summaries-heading">
      <div className="ghst-stack-sm">
        <div>
          <h3 id="ghst-visual-summaries-heading" className="ghst-section-title">
            {copy.summariesTitle}
          </h3>
          <p className="ghst-muted">{copy.summariesNote}</p>
        </div>

        <div className="ghst-kpi-grid">
          <div className="ghst-kpi">
            <span className="ghst-kpi__value">{summary.totalRecords}</span>
            <span className="ghst-kpi__label">Matching Records</span>
          </div>
          <div className="ghst-kpi">
            <span className="ghst-kpi__value">{summary.publishedOpenFindingsTotal}</span>
            <span className="ghst-kpi__label">Published Open Findings (excl. null)</span>
          </div>
          <div className="ghst-kpi">
            <span className="ghst-kpi__value">{summary.publishedClosedActionsTotal}</span>
            <span className="ghst-kpi__label">Closed Per Notice (excl. null)</span>
          </div>
          <div className="ghst-kpi ghst-kpi--warn">
            <span className="ghst-kpi__value">{summary.recordsWithUnavailableCounts}</span>
            <span className="ghst-kpi__label">Records With Unavailable Counts</span>
          </div>
        </div>

        <div className="ghst-summary-grid">
          <SummaryBarGroup
            heading="Records by Data Quality / Freshness"
            caption="Counts of matching hostel records grouped by verified freshness or data-quality status."
            rows={summary.byStatus}
            labelFn={(key) => copy.statusLabels[key] || key}
            toneFn={(key) => STATUS_TONES[key] || 'neutral'}
          />
          <SummaryBarGroup
            heading="Findings by Category"
            caption="Counts of documented inspection findings grouped by safeguarding category."
            rows={summary.byFindingCategory}
            labelFn={(key) => formatFindingCategoryLabel(key, language)}
          />
          <SummaryBarGroup
            heading="Corrective Action Stages"
            caption="Counts of inspection findings grouped by published corrective action stage."
            rows={summary.byActionStage}
            labelFn={(key) => copy.actionStageLabels[key] || key}
            toneFn={(key) => STAGE_TONES[key] || 'neutral'}
          />
        </div>
      </div>
    </section>
  );
}
